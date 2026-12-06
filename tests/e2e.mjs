import fs from 'fs';
// End-to-end walk through the whole lab in headless Chrome.  Run: node tests/e2e.mjs
import { open, server } from './shot.mjs';
const shots = process.env.SHOTS || '/tmp';
const { browser, page, errors } = await open();
const log = (...a) => console.log(...a);
let failed = 0; const check = (name, ok, extra = '') => { log(ok ? '  ok  ' : '  FAIL', name, extra); if (!ok) failed++; };
const app = (id) => page.evaluate((i) => window.lab.openApp(i), id);
// click via the DOM so a guide popup sitting on top of a button cannot block the test
const press = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel);

await page.fill('#modal input', 'Tester'); await page.click('#modal button');
await page.evaluate(() => { lab.state.guideOff = false; });

log('Dock');
for (const id of ['dataset', 'train', 'academy', 'sandbox']) {
  await page.click(`#dock [data-app="${id}"]`); await page.waitForTimeout(200);
  const active = await page.evaluate(() => [...document.querySelectorAll('#dock button.active')].map((b) => b.dataset.app));
  check(`clicking ${id} highlights exactly one dock icon`, active.length === 1 && active[0] === id, active.join(','));
}
log('Academy');
await app('academy');
const lessons = await page.evaluate(async () => (await import('./js/apps/academy.js')).ORDERED.map((l) => ({ id: l.id, title: l.title, kind: l.kind || (l.lang === 'xml' ? 'xml' : 'py'), quiz: l.quiz?.map((q) => q.answer) || null })));
const openLesson = (title) => page.evaluate(async (t) => {
  const { ORDERED } = await import('./js/apps/academy.js'); const l = ORDERED.find((x) => x.title === t);
  lab.state.seen.openCourses[l.course] = true; lab.openApp('tickets'); lab.openApp('academy');
  [...document.querySelectorAll('.lesson-nav button')].find((b) => b.textContent.includes(t)).click();
}, title);
for (const l of lessons) {
  await openLesson(l.title);
  if (l.kind === 'quiz') {
    for (const [qi, a] of l.quiz.entries()) {
      const wrong = a === 0 ? 1 : 0;
      await page.click(`.quiz-opt[data-q="${qi}"][data-o="${wrong}"]`);
      await page.click(`.quiz-opt[data-q="${qi}"][data-o="${a}"]`);
    }
  } else if (l.kind === 'read') { // explainers and projects: just mark as done
    await page.click('#mark-read');
  } else if (l.kind === 'lab') { // the SO-101 motor bench
    await page.click('button:has-text("Run lerobot-find-port")'); await page.click('button:has-text("Unplug USB")');
    await page.click('button:text-is("Press Enter")'); // nothing connected -> error
    // all cables start plugged in: pressing Enter with six motors on the bus must be refused
    await page.click('button:text-is("Press Enter")');
    for (const k of [5, 4, 3, 2, 1, 0]) {   // gripper first … shoulder_pan last (chain index 0 = shoulder_pan)
      await page.locator(`[data-motor="${k}"]`).dispatchEvent('click');
      for (const c of [k, k + 1]) {
        if (c < 1 || c > 5) continue;
        const cut = await page.locator(`[data-cable="${c}"]`).textContent();
        if (cut.includes('click to unplug')) await page.locator(`[data-cable="${c}"]`).dispatchEvent('click');
      }
      await page.click('button:text-is("Press Enter")');
    }
  } else {
    if (l.id === 'fk') { // the untouched starter must fail politely, not crash
      await page.click('#run-tests'); await page.waitForFunction(() => document.querySelector('#run-tests').textContent === 'Run tests' && document.querySelector('.test'), null, { timeout: 90000 });
      check('starter code fails with a readable message', await page.locator('.test.fail').count() > 0);
    }
    const sol = await page.evaluate(async (id) => (await import('./js/apps/academy.js')).ORDERED.find((x) => x.id === id).solution, l.id);
    await page.evaluate((c) => lab.setCode(c), sol);
    await page.click('#run-tests');
    await page.waitForFunction(() => document.querySelector('#run-tests').textContent === 'Run tests' && document.querySelector('.test'), null, { timeout: 240000 });
    const fails = await page.locator('.test.fail').allTextContents();
    if (fails.length) log('   ', l.id, fails.join(' | '));
  }
  const passed = await page.evaluate((id) => !!lab.state.course.done[id], l.id);
  check(`lesson ${l.id} (${l.kind}) passes`, passed);
  if (l.id === 'slam_icp') {
    await page.waitForFunction(() => document.querySelector('input[type=range]'), null, { timeout: 60000 });
    await page.evaluate(() => { const r = document.querySelector('input[type=range]'); r.value = r.max; r.dispatchEvent(new Event('input')); });
    const txt = await page.evaluate(() => [...document.querySelectorAll('p.dim')].map((p) => p.textContent).join(' '));
    const m = txt.match(/position error ([0-9.]+) m/);
    check('the ICP lab converges on the last frame', !!m && Number(m[1]) < 0.03, txt.slice(0, 160));
    await page.screenshot({ path: `${shots}/academy-slam_icp.png` });
  }
  if (l.id === 'slam_loops') {
    await page.waitForTimeout(800);
    const drew = await page.evaluate(() => { const c = document.querySelector('canvas'); return !!c && !document.querySelector('.bad') && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0); });
    check('the loop-closure lab draws the trajectories', drew);
    await page.screenshot({ path: `${shots}/academy-slam_loops.png` });
  }
  if (['ik', 'mjcf', 'hillclimb', 'domainrand', 'segment', 'annotate', 'intrinsics', 'extrinsics', 'diffusion', 'supermimic', 'disco', 'so101motors', 'audit'].includes(l.id)) { await page.waitForTimeout(600); await page.screenshot({ path: `${shots}/academy-${l.id}.png` }); }
}

log('3D printer');
await app('printer');
await page.waitForSelector('#pr-canvas', { timeout: 10000 });
await page.selectOption('#pr-slot0', 'pla-white');
await page.selectOption('#pr-active', '0');
await press('#pr-rec');
await page.evaluate(() => { const c = document.querySelector('#pr-wiped'); if (!c.checked) c.click(); });
await page.selectOption('#pr-model', 'cube');
await press('#pr-print'); await press('#pr-skip');
await page.waitForFunction(() => document.querySelector('#pr-canvas').dataset.result, null, { timeout: 30000 });
check('a well set up PLA print comes out clean', await page.evaluate(() => document.querySelector('#pr-canvas').dataset.result) === 'success');
await page.fill('#pr-bed', '0'); await page.dispatchEvent('#pr-bed', 'input');
await page.evaluate(() => { const c = document.querySelector('#pr-wiped'); if (c.checked) c.click(); const a = document.querySelector('#pr-ai'); if (!a.checked) a.click(); document.querySelector('#pr-canvas').dataset.result = ''; });
await press('#pr-print'); await press('#pr-skip');
await page.waitForFunction(() => document.querySelector('#pr-canvas').dataset.result, null, { timeout: 30000 });
check('a cold, greasy bed makes spaghetti and the AI camera pauses it', await page.evaluate(() => document.querySelector('#pr-canvas').dataset.result) === 'paused');
check('the report explains why and how to fix it', await page.locator('#pr-report').innerText().then((t) => /came off the plate/.test(t) && /Fix:/.test(t)));
await page.screenshot({ path: `${shots}/printer.png` });

log('Academy map');
await app('map');
await page.waitForSelector('.pxmap-spot', { timeout: 10000 });
check('the map has a spot for every zone', await page.locator('.pxmap-spot').count() === 13);
await page.hover('[data-zone="kinematics"]');
check('hovering a zone shows its name and your progress', await page.locator('.pxmap-tip').innerText().then((t) => /Kinematics Quarter/.test(t) && /\d+\/\d+ lessons done/.test(t)));
await page.hover('[data-zone="optimization"]');
check('a zone with lessons and a planned one shows both', await page.locator('.pxmap-tip').innerText().then((t) => /Optimization Foundry/.test(t) && /\d+\/7 lessons done/.test(t) && /1 planned/.test(t)));
await page.click('[data-zone="kinematics"]');
check('clicking a zone lists its lessons and planned ones', await page.locator('[data-lesson="fk"]').count() === 1 && await page.locator('[data-planned="p_numik"]').count() === 1 && /Kinematics Quarter/.test(await page.locator('#map-zone-name').innerText()));
check('the map canvas is painted', await page.evaluate(() => { const c = document.querySelector('.pxmap-canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n > c.width * c.height * 0.9; }));
await page.evaluate(() => { document.querySelector('#app').scrollTop = 0; }); await page.hover('[data-zone="planning"]'); await page.waitForTimeout(400);
await page.screenshot({ path: `${shots}/map.png` });
await page.click('[data-lesson="ik"]');
await page.waitForFunction(() => document.querySelector('#win-title')?.textContent === 'Academy', null, { timeout: 10000 });
check('clicking a lesson opens it in the Academy', await page.evaluate(() => lab.state.seen.lastLesson === 'ik') && await page.locator('body').innerText().then((t) => /Inverse kinematics/.test(t)));

log('Teleop');
await app('teleop');
await page.waitForFunction(() => document.querySelector('#t-status')?.textContent.includes('not recording'), null, { timeout: 30000 });
await page.keyboard.press('Enter');
for (const k of ['w', 'd', 'f']) { await page.keyboard.down(k); await page.waitForTimeout(500); await page.keyboard.up(k); }
await page.keyboard.press('Space'); await page.waitForTimeout(300);
await page.screenshot({ path: `${shots}/teleop.png` });
await page.keyboard.press('Enter'); await page.waitForTimeout(300);
check('a keyboard demo was recorded', await page.evaluate(async () => (await import('./js/util.js')).episodes.filter((e) => e.source === 'you').length) === 1);
// gamepad: fake a controller, push the left stick, and the end effector must move
await page.evaluate(() => {
  window.__pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  navigator.getGamepads = () => [window.__pad];
});
await page.waitForFunction(() => !document.querySelector('#t-pad').hidden, null, { timeout: 5000 });
check('a connected gamepad shows its chip', true);
await page.evaluate(() => { __pad.axes = [0, -1, 0, 0]; });
await page.waitForTimeout(600);
await page.evaluate(() => { __pad.axes = [0, 0, 0, 0]; __pad.buttons[0] = { pressed: true, value: 1 }; });
await page.waitForTimeout(200);
check('gamepad A closes the gripper', await page.evaluate(() => document.querySelector('#t-grip').textContent.includes('closed')));
await page.evaluate(() => { __pad.buttons[0] = { pressed: false, value: 0 }; __pad.buttons[1] = { pressed: true, value: 1 }; });
await page.waitForTimeout(200);
await page.evaluate(() => { __pad.buttons[1] = { pressed: false, value: 0 }; navigator.getGamepads = () => []; });
check('gamepad B cancels and the chip hides when it is unplugged', await page.evaluate(() => document.querySelector('#t-grip').textContent.includes('open')) && await page.waitForFunction(() => document.querySelector('#t-pad').hidden, null, { timeout: 5000 }).then(() => true));
// stand in for a human: three clean demos through the same physics
await page.evaluate(async () => {
  const { episodes, save, newId } = await import('./js/util.js');
  const { Sim, loadMujoco, rng, sampleLayout } = await import('./js/sim/sim.js');
  const { Rollout, DEMO_KINDS } = await import('./js/sim/operator.js');
  const mj = await loadMujoco(); episodes.length = 0;
  window.demo = (robot, task, n) => { const sim = new Sim(mj, robot); for (let i = 0; i < n; i++) { const rand = rng(900 + i + episodes.length); sim.reset(sampleLayout(rand)); const r = new Rollout(sim, task, DEMO_KINDS.good.profile, rand); while (!r.step()); episodes.push({ ...r.result(), id: newId('you'), source: 'you', robot, label: 'keep' }); } sim.dispose(); save(true); };
  window.demo('sprout', 'red_bin', 3);
});
await page.waitForTimeout(400);
check('ROB-3 closes after 3 successful demos', await page.evaluate(() => !!lab.state.tickets['ROB-3']));

log('Dataset');
await app('dataset');
await page.waitForTimeout(1500); await press('#gen-btn');
await page.waitForFunction(() => document.querySelectorAll('.eplist button').length >= 27, null, { timeout: 120000 });
const labelAll = () => page.evaluate(async () => { const { episodes, save } = await import('./js/util.js'); const { isKeeper } = await import('./js/models.js'); let wrong = 0; for (const e of episodes) if (!e.label) { e.label = isKeeper(e) ? 'keep' : 'discard'; if (wrong++ < 2) e.label = 'keep'; } save(true); return episodes.map((e) => e.kind + ':' + e.metrics.success).join(' '); });
await page.waitForTimeout(1200); await page.screenshot({ path: `${shots}/dataset.png` });
await page.keyboard.press('k'); await page.keyboard.press('x');
// open a real LeRobot dataset (v3.0 fixture with zstd Parquet) from a folder
const epsBefore = await page.evaluate(async () => (await import('./js/util.js')).episodes.length);
await press('#open-lerobot');
await page.setInputFiles('#lr-folder', 'tests/fixtures/lerobot_v30');
await page.waitForFunction(() => document.querySelector('#lr-title') && document.querySelectorAll('[data-ep]').length === 2, null, { timeout: 30000 });
check('a real LeRobot dataset opens with its episodes', await page.locator('.lr-overlay').innerText().then((t) => /v3\.0/.test(t) && /2 episodes/.test(t) && /Pick the cube/.test(t) && /30 fps/.test(t)));
await page.evaluate(() => { const r = document.querySelector('#lr-scrub'); r.value = 5; r.dispatchEvent(new Event('input')); });
check('joint values are shown for the playhead', await page.locator('#lr-values').innerText().then((t) => /gripper\.pos: -?\d/.test(t) && /shoulder_pan\.pos/.test(t)));
await page.click('[data-ep="1"]'); await page.waitForFunction(() => /Open the drawer/.test(document.querySelector('.lr-overlay').innerText), null, { timeout: 10000 });
check('episode 2 has its own task text and length', await page.locator('#lr-info').innerText().then((t) => /frame 1\/14/.test(t)));
check('the chart is drawn', await page.evaluate(() => { const c = document.querySelector('.lr-overlay canvas'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0); }));
await page.screenshot({ path: `${shots}/lerobot-viewer.png` });
await press('#lr-close');
check('importing leaves your own episodes untouched', await page.evaluate(async () => (await import('./js/util.js')).episodes.length) === epsBefore);
log('   kinds:', await labelAll());
await app('tickets'); await app('dataset'); await page.waitForTimeout(1500);
await press('#qa-btn');
check('QA report opens', await page.locator('#modal h2').textContent().then((t) => /QA report/.test(t)));
await page.screenshot({ path: `${shots}/qa.png` });
await page.click('#modal button');

log('Train');
await app('train'); await page.screenshot({ path: `${shots}/train0.png` });
await press('#train-btn');
await page.waitForFunction(() => lab.state.policies.some((p) => !p.baseline), null, { timeout: 30000 });
await page.screenshot({ path: `${shots}/train.png` });
log('   policies:', JSON.stringify(await page.evaluate(() => lab.state.policies.map((p) => [p.name, p.skill, p.valErr, p.gpuHours]))));
check('baseline policy was added', await page.evaluate(() => lab.state.policies.some((p) => p.baseline)));

log('Eval');
await app('eval'); await page.waitForTimeout(1500);
for (let i = 0; i < 2; i++) await page.click(`#eval-policies input >> nth=${i}`);
await page.selectOption('#eval-params select >> nth=1', '4');
await press('#eval-run'); await page.waitForTimeout(5000); await page.screenshot({ path: `${shots}/eval-running.png` });
await page.waitForFunction(() => lab.state.evals.length >= 1, null, { timeout: 300000 });
await page.screenshot({ path: `${shots}/eval.png` });
log('   rows:', JSON.stringify(await page.evaluate(() => lab.state.evals[0].rows.map((r) => [r.name, r.success, +r.time.toFixed(1), Math.round(r.smooth)]))));
check('ROB-6 closes', await page.evaluate(() => !!lab.state.tickets['ROB-6']));

log('Week 2: World Models');
await page.evaluate(() => { lab.state.guideOff = true; });
await app('dreams'); await page.waitForFunction(() => document.querySelector('#w-status')?.textContent.includes('live'), null, { timeout: 30000 });
await page.click('#w-snap'); await page.click('#w-snap');
await page.selectOption('#w-wm select', 'video_lora');
const tuneBtn = page.locator('#w-wm button');
check('LoRA fine-tune needs enough real demos', await tuneBtn.count() === 1);
await tuneBtn.click();
await page.fill('#w-prompt', 'put the red cube in the bin');
await press('#w-go');
await page.waitForFunction(() => document.querySelectorAll('#w-list .card').length >= 8, null, { timeout: 60000 });
await page.waitForTimeout(1500); await page.screenshot({ path: `${shots}/dreams.png` });
const dreamKinds = await page.evaluate(() => [...document.querySelectorAll('#w-list .card')].length);
// keep everything, like a careless reviewer (the report should then flag the broken ones)
await page.evaluate(() => document.querySelectorAll('#w-list .card').forEach((c) => [...c.querySelectorAll('button')].find((b) => b.textContent === 'Keep').click()));
await press('#w-commit');
await page.waitForSelector('#modal:not([hidden]) h2');
log('   ', await page.locator('#modal h2').textContent(), '|', await page.locator('#modal p').first().textContent());
await page.click('#modal button');
const dreamsIn = await page.evaluate(async () => (await import('./js/util.js')).episodes.filter((e) => e.source === 'dream').map((e) => e.kind));
log('    dream kinds:', JSON.stringify(dreamsIn));
check('dreams were added to the dataset', dreamsIn.length === dreamKinds);

log('Week 2: annotate, train with language, RL, export');
await app('dataset'); await page.waitForTimeout(1200);
await press('#auto-btn'); await page.waitForTimeout(300);
const annotated = await page.evaluate(async () => (await import('./js/util.js')).episodes.filter((e) => e.robot === 'sprout' && e.subtasks?.length).length);
check('auto-labeler annotated episodes', annotated > 20, annotated);
await page.keyboard.press('b');
await page.screenshot({ path: `${shots}/dataset-annot.png` });
const dl = page.waitForEvent('download');
await press('#export-btn'); await page.click('#modal label.check input'); // no images, keep it fast
await page.click('#modal button:not(.ghost)');
const file = await dl; const zipPath = `${shots}/export.zip`; await file.saveAs(zipPath);
check('LeRobot export downloads a zip', (await import('node:fs')).statSync(zipPath).size > 10000);
await app('train'); await page.waitForTimeout(300);
await page.click('#model-pick label:has-text("SmolVLA") input');
await page.selectOption('#lang-level select', 'subtask');
await press('#train-btn');
await page.waitForFunction(() => lab.state.policies.filter((p) => !p.baseline).length >= 2, null, { timeout: 30000 });
check('ROB-10 closes after training with subtask captions', await page.evaluate(() => { lab.openApp('tickets'); return !!lab.state.tickets['ROB-10']; }));
await app('train'); await page.waitForTimeout(300);
await press('#rl-btn');
await page.waitForFunction(() => lab.state.seen.rlDone, null, { timeout: 60000 });
await page.screenshot({ path: `${shots}/train-rl.png` });
check('RL fine-tuning ran', await page.evaluate(() => lab.state.policies.some((p) => p.rl)));

log('Week 2: eval with references, physics and stats');
await app('eval'); await page.waitForTimeout(1200);
await press('#load-refs');
await page.evaluate(() => { const f = lab.state.seen.evalForm; f.picks = lab.state.policies.filter((p) => ['lab/act-ref', 'lab/pi05-ref', 'lab/vqbet-ref'].includes(p.name)).map((p) => p.id); f.watch = 0; f.trials = 10; f.friction = 0.5; f.mass = 2.2; lab.openApp('tickets'); lab.openApp('eval'); });
await page.waitForTimeout(1200); await press('#eval-run');
await page.waitForFunction(() => lab.state.evals.at(-1)?.rows.length === 3, null, { timeout: 300000 });
await page.waitForTimeout(500); await page.screenshot({ path: `${shots}/eval-stats.png` });
log('    physics-shift rows:', JSON.stringify(await page.evaluate(() => lab.state.evals.at(-1).rows.map((r) => [r.name, r.ok + '/' + r.n]))));
check('McNemar verdict is shown', await page.locator('text=McNemar').count() > 0);

log('Capstone (is it achievable?)');
await page.evaluate(() => { lab.state.guideOff = true; }); await page.waitForTimeout(700);
await app('brief'); await page.click('text=Start the project');
const cap = await page.evaluate(async () => {
  const { state, episodes, save, newId } = await import('./js/util.js');
  const { loadMujoco, rng, sampleLayout, Sim } = await import('./js/sim/sim.js');
  const { generateDemos } = await import('./js/apps/dataset.js');
  const { isKeeper, datasetStats, trainPolicy, MODELS, rolloutSetup } = await import('./js/models.js');
  const { Rollout } = await import('./js/sim/operator.js');
  const { capstoneStatus } = await import('./js/apps/brief.js');
  const mj = await loadMujoco(), tasks = ['blue_bin', 'stack'];
  window.demo('longarm', 'blue_bin', 2); window.demo('longarm', 'stack', 2);
  for (const t of tasks) for (let k = 0; k < 2; k++) { await generateDemos(mj, 'longarm', t, 12); state.opsHours += 2; }
  for (const e of episodes) if (!e.label) e.label = isKeeper(e) ? 'keep' : 'discard';
  const out = {};
  for (const modelId of ['act', 'smolvla', 'pi05']) {
    const m = MODELS[modelId], cfg = { steps: m.stepsNeeded * 2, lr: m.lrBest, batch: 8, gpu: 'rtx4090', lora: modelId === 'pi05' };
    const res = trainPolicy(modelId, cfg, datasetStats(episodes, 'longarm', tasks), tasks, 3);
    const pol = { ...res, curve: null, id: newId('pol'), name: 'cap/' + modelId, robot: 'longarm' };
    state.policies.push(pol); state.gpuHours += res.gpuHours;
    const sim = new Sim(mj, 'longarm'), p = { spread: 1.2, visual: false, chunk: 10, speed: 1 };
    for (const task of tasks) {
      const row = { policyId: pol.id, name: pol.name, ok: 0, n: 0, time: 0, smooth: 0 };
      for (let i = 0; i < 20; i++) { sim.reset(sampleLayout(rng(5000 + i * 101), 1.2)); const rand = rng(31 + i * 17); const s = rolloutSetup(pol, task, p, rand); const r = new Rollout(sim, task, s.profile, rand, { record: false, actTask: s.actTask }); while (!r.step()); const mm = r.result().metrics; row.n++; row.ok += mm.success; row.time += mm.duration / 20; row.smooth += mm.smooth / 20; }
      row.success = row.ok / row.n;
      state.evals.push({ id: newId('eval'), task, trials: 20, spread: 1.2, chunk: 10, speed: 1, rows: [row], t: 0 });
      out[modelId + ':' + task] = [res.skill[task].toFixed(2), row.success, row.time.toFixed(1), Math.round(row.smooth), res.valErr, res.gpuHours, res.vram];
    }
    sim.dispose();
  }
  save(true);
  const st = capstoneStatus();
  return { out, best: st.best.pol.name, checks: st.best.checks.map((c) => c[2]), global: st.global.map((g) => [g[1], g[2]]), done: st.done };
});
log('  ', JSON.stringify(cap, null, 1).replace(/\n\s+/g, ' '));
check('capstone can be completed (with SmolVLA)', cap.done && cap.best === 'cap/smolvla');
await page.waitForTimeout(500); await page.screenshot({ path: `${shots}/capstone.png` });
await app('tickets'); await page.screenshot({ path: `${shots}/tickets.png` });

log('Leader Arm (mock SO-101 on a fake serial port)');
await page.evaluate(() => {
  // Emulates six STS3215 servos: answers READ (0x02) of Present_Position and acknowledges WRITE (0x03).
  const pos = { 1: 2147, 2: 1500, 3: 2600, 4: 2300, 5: 2047, 6: 2600 };
  let push;
  const readable = new ReadableStream({ start(c) { push = (b) => c.enqueue(b); } });
  const writable = new WritableStream({ write(b) {
    const id = b[2], inst = b[4];
    const params = inst === 2 ? [pos[id] & 0xff, pos[id] >> 8] : [];
    const len = params.length + 2; let sum = id + len; for (const x of params) sum += x;
    push(Uint8Array.from([0xff, 0xff, id, len, 0, ...params, ~sum & 0xff]));
  } });
  const port = { open: async () => {}, close: async () => {}, readable, writable };
  Object.defineProperty(navigator, 'serial', { value: { requestPort: async () => port }, configurable: true });
});
await app('sandbox');
check('sandbox hub lists hand cam, leader arm and the CoRL club', await page.locator('#sb-handcam').count() === 1 && await page.locator('#sb-leader').count() === 1 && await page.locator('#sb-corl').count() === 1);
await app('leader');
await page.waitForFunction(() => document.querySelector('#l-status')?.textContent === 'sliders', null, { timeout: 60000 });
await page.click('#l-connect');
await page.waitForFunction(() => /2147/.test(document.querySelector('.side.right table')?.textContent || ''), null, { timeout: 10000 });
const panDeg = await page.evaluate(() => [...document.querySelectorAll('.side.right table tr')][1].children[2].textContent);
check('leader arm read over serial and mapped to degrees', panDeg === '9°', panDeg);
await page.fill('#l-task', 'Stack the red block'); await page.waitForTimeout(150);
await page.click('#l-recbtn'); await page.waitForTimeout(700); await page.click('#l-recbtn');
check('leader episode recorded', await page.locator('#l-dl').isVisible());
check('the recording is kept with its task text', await page.evaluate(() => { const e = lab.state.seen.leaderEps; return e?.length === 1 && e[0].task === 'Stack the red block' && e[0].frames.length > 5; }));
await page.screenshot({ path: `${shots}/leader.png` });
await page.click('#l-connect');
// the recording shows up in the Dataset app's LeRobot viewer and exports as a bundle
await app('dataset'); await page.waitForTimeout(800);
await page.click('#open-lerobot'); await page.click('#lr-mine');
await page.waitForFunction(() => document.querySelector('#lr-title') && document.querySelectorAll('[data-ep]').length === 1, null, { timeout: 15000 });
check('leader recordings open in the dataset viewer', await page.locator('.lr-overlay').innerText().then((t) => /My leader-arm recordings/.test(t) && /Stack the red block/.test(t) && /gripper: /.test(t)));
const [bundle] = await Promise.all([page.waitForEvent('download'), page.click('#lr-export')]);
check('the recordings export as a LeRobot bundle zip', /leader-recordings\.zip$|leader_recordings\.zip$/.test(bundle.suggestedFilename()), bundle.suggestedFilename());
await page.screenshot({ path: `${shots}/leader-recordings.png` });
await page.click('#lr-close');

log('Hand Cam (demo poses)');
await app('handcam');
await page.waitForFunction(() => document.querySelector('#hc-status')?.textContent.startsWith('LEAP'), null, { timeout: 60000 });
let handOk = 0;
for (const i of [0, 8, 15, 19, 29]) {
  await page.selectOption('#hc-demo', String(i)); await page.waitForTimeout(250);
  const top = await page.locator('#hc-result b').first().textContent();
  if (Number(top) === i + 1) handOk++;
}
check('grasp detector labels demo poses', handOk === 5, `${handOk}/5`);
await page.click('#hc-logbtn');
check('grasp logged', /Download log/.test(await page.textContent('#hc-log')));
await page.screenshot({ path: `${shots}/handcam.png` });

log('Progress file and feedback');
await app('tickets');
const [pf] = await Promise.all([page.waitForEvent('download'), page.click('#export-progress')]);
const pj = JSON.parse(fs.readFileSync(await pf.path(), 'utf8'));
check('progress file has state, episodes and a summary', pj.app === 'robot-learning-lab' && pj.state.course && Array.isArray(pj.episodes) && pj.summary.lessons_total > 60, JSON.stringify(pj.summary));
await openLesson('Degrees to radians'); await page.click('#feedback-btn'); await page.fill('#fb-text', 'test note');
check('feedback dialog opens', await page.locator('#fb-send').isVisible());
await page.click('#modal button.ghost >> text=Cancel');

const real = errors.filter((e) => !/google|favicon/.test(e));
check('no console or page errors', real.length === 0, real.slice(0, 5).join('\n'));
await browser.close(); server.close();
if (failed) { console.error(`${failed} check(s) failed`); process.exit(1); }
console.log('all good');
