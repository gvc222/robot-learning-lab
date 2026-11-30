// Read a LeRobotDataset (v2.x or v3.0 layout) from any byte source: a folder the user picked, or the Hugging Face Hub.
// `read(path)` must resolve to a Uint8Array (or ArrayBuffer) for a dataset-relative path, or null when the file does not exist.
import { parquetReadObjects, compressors } from '../vendor/hyparquet/hyparquet.js';

const dec = new TextDecoder();
const num = (v) => (typeof v === 'bigint' ? Number(v) : v);
const vec = (v) => Array.from(v, num);
const buf = (b) => (b instanceof ArrayBuffer ? b : b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));

// "data/chunk-{episode_chunk:03d}/episode_{episode_index:06d}.parquet" + {episode_chunk: 0, episode_index: 7}
export function fmt(template, vars) {
  return template.replace(/\{(\w+)(?::0?(\d+)d)?\}/g, (_, k, w) => (k in vars ? String(vars[k]).padStart(Number(w) || 0, '0') : `{${k}}`));
}

async function table(bytes) {
  return parquetReadObjects({ file: buf(bytes), compressors });
}
const jsonl = (bytes) => dec.decode(bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes).split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
const featureNames = (f) => { const n = f?.names; return Array.isArray(n) ? n : n && typeof n === 'object' ? Object.values(n).flat() : null; };

export async function openDataset(read) {
  const infoBytes = await read('meta/info.json');
  if (!infoBytes) throw new Error('No meta/info.json: this does not look like a LeRobot dataset folder.');
  const info = JSON.parse(dec.decode(infoBytes instanceof ArrayBuffer ? new Uint8Array(infoBytes) : infoBytes));
  const v3 = String(info.codebase_version || '').startsWith('v3');
  const fps = info.fps || 30, chunkSize = info.chunks_size || 1000;

  // task text by task_index
  const tasks = {};
  if (v3) {
    const t = await read('meta/tasks.parquet');
    if (t) for (const r of await table(t)) tasks[num(r.task_index)] = r.task ?? r.__index_level_0__ ?? Object.values(r).find((v) => typeof v === 'string') ?? '';
  } else {
    const t = await read('meta/tasks.jsonl');
    if (t) for (const r of jsonl(t)) tasks[r.task_index] = r.task;
  }

  const files = new Map();   // v3: parsed data files, keyed by path
  const dataFile = async (path) => {
    if (!files.has(path)) files.set(path, (async () => { const b = await read(path); if (!b) throw new Error(`Missing ${path}`); return table(b); })());
    return files.get(path);
  };

  // episode list (cheap: metadata only)
  let eps = [];
  if (v3) {
    for (let chunk = 0; chunk < 50; chunk++) {
      let any = false;
      for (let file = 0; file < 1000; file++) {
        const b = await read(`meta/episodes/chunk-${String(chunk).padStart(3, '0')}/file-${String(file).padStart(3, '0')}.parquet`);
        if (!b) break;
        any = true;
        for (const r of await table(b)) eps.push({
          index: num(r.episode_index), length: num(r.length ?? (num(r.dataset_to_index) - num(r.dataset_from_index))),
          task: Array.isArray(r.tasks) ? r.tasks[0] : r.tasks,
          path: fmt(info.data_path || 'data/chunk-{chunk_index:03d}/file-{file_index:03d}.parquet', { chunk_index: num(r['data/chunk_index'] ?? 0), file_index: num(r['data/file_index'] ?? 0) }),
        });
      }
      if (!any) break;
    }
  } else {
    const m = await read('meta/episodes.jsonl');
    if (!m) throw new Error('No meta/episodes.jsonl.');
    eps = jsonl(m).map((r) => ({
      index: r.episode_index, length: r.length, task: Array.isArray(r.tasks) ? r.tasks[0] : r.tasks,
      path: fmt(info.data_path || 'data/chunk-{episode_chunk:03d}/episode_{episode_index:06d}.parquet', { episode_chunk: Math.floor(r.episode_index / chunkSize), episode_index: r.episode_index }),
    }));
  }
  if (!eps.length) throw new Error('This dataset lists no episodes.');
  eps.sort((a, b) => a.index - b.index);

  return {
    info, fps, version: info.codebase_version || 'unknown', robotType: info.robot_type || null,
    stateNames: featureNames(info.features?.['observation.state']), actionNames: featureNames(info.features?.action),
    cameras: Object.entries(info.features || {}).filter(([, f]) => f.dtype === 'video' || f.dtype === 'image').map(([k]) => k),
    episodes: eps,
    // Full time series for one episode: { state: number[][], action: number[][], timestamp: number[] }
    async loadEpisode(index) {
      const ep = eps.find((e) => e.index === index);
      if (!ep) throw new Error(`No episode ${index}`);
      const rows = (await dataFile(ep.path)).filter((r) => num(r.episode_index) === index);
      rows.sort((a, b) => num(a.frame_index) - num(b.frame_index));
      const task = ep.task ?? (rows.length ? tasks[num(rows[0].task_index)] : '') ?? '';
      return {
        index, task, fps,
        state: rows.map((r) => vec(r['observation.state'] ?? [])), action: rows.map((r) => vec(r.action ?? [])),
        timestamp: rows.map((r) => num(r.timestamp)),
      };
    },
  };
}

// Fetch from the Hugging Face Hub (resolve URLs allow cross-origin reads). `repo` is "user/name".
export function hubReader(repo, rev = 'main', fetchFn = (...a) => fetch(...a)) {
  return async (path) => {
    const r = await fetchFn(`https://huggingface.co/datasets/${repo}/resolve/${rev}/${path}`);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`Hub returned ${r.status} for ${path}${r.status === 401 || r.status === 403 ? ' (private or gated dataset?)' : ''}`);
    return new Uint8Array(await r.arrayBuffer());
  };
}

// A folder chosen with <input type=file webkitdirectory>: match by path suffix so the picked folder name does not matter.
export function folderReader(fileList) {
  const byPath = new Map();
  for (const f of fileList) byPath.set((f.webkitRelativePath || f.name).split('/').slice(1).join('/'), f);
  return async (path) => { const f = byPath.get(path); return f ? new Uint8Array(await f.arrayBuffer()) : null; };
}

// ── Leader-arm recordings (made in the Leader Arm app) presented like a dataset, and exported as a bundle ──
export function recordingsDataset(recs, joints) {
  const eps = recs.map((r, i) => ({ index: i, length: r.frames.length, task: r.task || '' }));
  return {
    info: {}, fps: recs[0]?.fps || 30, version: 'recorded', robotType: 'so101_follower', stateNames: joints, actionNames: joints, cameras: [], episodes: eps,
    async loadEpisode(i) {
      const r = recs[i]; if (!r) throw new Error(`No recording ${i}`);
      return { index: i, task: r.task || '', fps: r.fps, state: r.frames.map((f) => f['observation.state'].slice()), action: r.frames.map((f) => f.action.slice()), timestamp: r.frames.map((f) => f.t) };
    },
  };
}

// Same layout as the Dataset app's export, so convert_to_lerobot.py rebuilds it unchanged. Units are the simulator's: radians, gripper 0-1.
export function recordingsBundle(recs, joints, repoId, convertPy) {
  const fps = recs[0]?.fps || 30, files = [];
  const feat = (names) => ({ dtype: 'float32', shape: [names.length], names });
  recs.forEach((r, i) => files.push({
    name: `data/episode_${String(i).padStart(6, '0')}.json`,
    data: JSON.stringify(r.frames.map((f, k) => ({ frame_index: k, timestamp: f.t, task: r.task || '', 'observation.state': f['observation.state'], action: f.action }))),
  }));
  files.push({ name: 'meta/episodes.jsonl', data: recs.map((r, i) => JSON.stringify({ episode_index: i, id: r.id ?? null, task: r.task || '', length: r.frames.length, source: r.source || 'leader', subtasks: [] })).join('\n') + '\n' });
  files.push({ name: 'meta/info.json', data: JSON.stringify({ repo_id: repoId, fps, robot_type: 'so101_follower', total_episodes: recs.length, features: { 'observation.state': feat(joints), action: feat(joints) }, source: 'Robot Learning Lab, Leader Arm station (simulated follower; radians, gripper 0-1)' }, null, 2) });
  files.push({ name: 'convert_to_lerobot.py', data: convertPy });
  files.push({ name: 'README.md', data: `# ${repoId}\n\n${recs.length} leader-arm episodes recorded in Robot Learning Lab.\n\nJoint values are in the simulator's units (radians; gripper 0-1), not the degrees a real lerobot-record run stores.\n\n\`\`\`bash\npip install lerobot\npython convert_to_lerobot.py --repo-id ${repoId}\n\`\`\`\n` });
  return files;
}
