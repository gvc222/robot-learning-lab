// Reads the two fixture datasets (v2.1 / v3.0 layouts, snappy / zstd) with js/lerobot.js and checks the values.
import fs from 'node:fs'; import path from 'node:path';
import { openDataset, fmt, hubReader } from '../js/lerobot.js';
let bad = 0;
const check = (name, ok, extra = '') => { console.log(ok ? '  ok  ' : '  FAIL', name, ok ? '' : extra); if (!ok) bad++; };
const fsReader = (root) => async (p) => { const f = path.join(root, p); return fs.existsSync(f) ? new Uint8Array(fs.readFileSync(f)) : null; };
const close = (a, b) => Math.abs(a - b) < 1e-4;

check('fmt pads like Python', fmt('data/chunk-{episode_chunk:03d}/episode_{episode_index:06d}.parquet', { episode_chunk: 0, episode_index: 7 }) === 'data/chunk-000/episode_000007.parquet');

for (const [name, version] of [['lerobot_v21', 'v2.1'], ['lerobot_v30', 'v3.0']]) {
  const ds = await openDataset(fsReader(`tests/fixtures/${name}`));
  check(`${version}: info and episode list`, ds.version === version && ds.fps === 30 && ds.episodes.length === 2 && ds.episodes[0].length === 20 && ds.episodes[1].length === 14, JSON.stringify(ds.episodes));
  check(`${version}: joint names and cameras`, ds.stateNames?.length === 6 && ds.stateNames[5] === 'gripper.pos' && ds.cameras[0] === 'observation.images.front', JSON.stringify([ds.stateNames, ds.cameras]));
  check(`${version}: task text`, ds.episodes[0].task === 'Pick the cube and put it in the bin' && ds.episodes[1].task === 'Open the drawer');
  const e1 = await ds.loadEpisode(1);
  check(`${version}: episode 1 has 14 frames of 6 numbers`, e1.state.length === 14 && e1.state[0].length === 6 && e1.action.length === 14 && e1.task === 'Open the drawer', `${e1.state.length}`);
  // the generator wrote state[k](t) = 20 sin(2π (0.3 + 0.1 k) t + episode); check a few samples
  const want = (k, t, ei) => 20 * Math.sin(2 * Math.PI * (0.3 + 0.1 * k) * t + ei);
  check(`${version}: values survive the parquet round trip`, [0, 3, 5].every((k) => [0, 5, 13].every((f) => close(e1.state[f][k], want(k, f / 30, 1)))), JSON.stringify(e1.state[5]));
  check(`${version}: action is the next state`, close(e1.action[2][0], e1.state[3][0]));
  check(`${version}: timestamps are seconds`, close(e1.timestamp[3], 0.1));
  const e0 = await ds.loadEpisode(0);
  check(`${version}: episodes do not bleed into each other`, e0.state.length === 20 && close(e0.state[0][0], want(0, 0, 0)));
  let threw = false; try { await ds.loadEpisode(9); } catch { threw = true; }
  check(`${version}: unknown episode is an error`, threw);
}

let msg = ''; try { await openDataset(async () => null); } catch (e) { msg = e.message; }
check('a folder without meta/info.json says so', /meta\/info\.json/.test(msg), msg);

// Hub reader: URL shape, 404 -> null, 403 -> helpful error
const calls = [];
const rd = hubReader('user/ds', 'main', async (u) => { calls.push(u); return u.endsWith('missing') ? { status: 404, ok: false } : u.endsWith('gated') ? { status: 403, ok: false } : { status: 200, ok: true, arrayBuffer: async () => new Uint8Array([1, 2]).buffer }; });
check('hub reader builds resolve URLs', (await rd('meta/info.json'))[1] === 2 && calls[0] === 'https://huggingface.co/datasets/user/ds/resolve/main/meta/info.json');
check('hub reader maps 404 to null', (await rd('missing')) === null);
let e403 = ''; try { await rd('gated'); } catch (e) { e403 = e.message; }
check('hub reader explains 403', /private or gated/.test(e403), e403);
console.log(bad ? `${bad} failed` : 'all good'); process.exit(bad ? 1 : 0);
