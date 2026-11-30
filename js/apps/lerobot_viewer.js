// Inspect a real LeRobotDataset (folder or Hugging Face Hub): episodes, task text, joint trajectories, actions.
// Read-only and in memory only: nothing is added to your own episodes, QA or training data.
import { h, fill, state, toast } from '../util.js';
import { openDataset, folderReader, hubReader, recordingsDataset, recordingsBundle } from '../lerobot.js';
import { makeZip } from '../zip.js';
import { CONVERT_PY } from '../convert_py.js';

const COLORS = ['#6ab0ff', '#ff9d3c', '#4fd08a', '#b79cff', '#ff6b6b', '#f2d95c', '#5ad1d1', '#e58bd0'];

export function openLeRobotViewer(host, onClose) {
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  const box = h('.lr-overlay', { style: 'position:absolute;inset:0;background:var(--bg,#0f1218);z-index:5;display:flex;flex-direction:column;overflow:auto' });
  const close = () => { box.remove(); onClose?.(); };
  const status = h('.dim', { style: 'font-size:12px;margin-top:6px' });
  const picker = h('input', { type: 'file', webkitdirectory: true, multiple: true, id: 'lr-folder', style: 'display:block;margin:6px 0' });
  const repo = h('input', { type: 'text', id: 'lr-repo', placeholder: 'lerobot/svla_so101_pickplace', style: 'width:100%' });
  const body = h('div', { style: 'padding:14px;flex:1' });

  async function load(read, label) {
    status.textContent = 'reading dataset…';
    try { show(await openDataset(read), label); } catch (e) { status.textContent = e.message || String(e); status.className = 'bad'; }
  }
  picker.onchange = () => picker.files.length && load(folderReader(picker.files), (picker.files[0].webkitRelativePath || '').split('/')[0] || 'folder');
  const hubBtn = h('button', { id: 'lr-hub', onclick: () => { const r = repo.value.trim(); if (/^[\w.-]+\/[\w.-]+$/.test(r)) load(hubReader(r), r); else { status.textContent = 'Use the form user/dataset-name.'; status.className = 'bad'; } } }, 'Open from the Hub');

  const mine = state.seen.leaderEps || [];
  const mineBtn = mine.length ? h('button', { id: 'lr-mine', style: 'margin-bottom:10px', onclick: () => show(recordingsDataset(mine, mine[0].joints), 'My leader-arm recordings', mine) }, `My leader-arm recordings (${mine.length})`) : null;
  fill(body,
    h('h2', { style: 'margin:0 0 6px' }, 'Open a real LeRobot dataset'),
    mineBtn,
    h('p.dim', { style: 'font-size:13px' }, 'Reads v2.x and v3.0 datasets (Parquet). You see the episodes, the task language and every joint trajectory. Camera videos are listed but not decoded here.'),
    h('label', {}, 'A dataset folder on your computer (the one with meta/ and data/)', picker),
    h('label', {}, 'Or a dataset on the Hugging Face Hub', repo), hubBtn, status);
  box.append(h('.row', { style: 'padding:10px 14px;border-bottom:1px solid var(--line)' }, h('b', {}, '📂 LeRobot dataset'), h('span.spacer'), h('button.small.ghost', { id: 'lr-close', onclick: close }, 'Close')), body);
  host.append(box);

  function show(ds, label, recs = null) {
    let cur = null, frame = 0, showAction = false;
    const canvas = h('canvas', { style: 'width:100%;height:240px;background:#0a0c10;border-radius:8px;border:1px solid var(--line)' });
    const scrub = h('input', { type: 'range', min: 0, max: 1, value: 0, id: 'lr-scrub', style: 'width:100%', oninput: (e) => { frame = +e.target.value; draw(); } });
    const values = h('#lr-values.mono', { style: 'font-size:12px;margin-top:8px' });
    const info = h('#lr-info.dim', { style: 'font-size:12px' });
    const list = h('.eplist', { style: 'max-height:60vh;overflow:auto' });
    const names = () => (ds.stateNames && ds.stateNames.length ? ds.stateNames : cur.state[0].map((_, i) => `dim ${i}`));

    function draw() {
      if (!cur) return;
      const dpr = devicePixelRatio || 1, W = canvas.clientWidth || 600, H = 240;
      canvas.width = W * dpr; canvas.height = H * dpr;
      const g = canvas.getContext('2d'); g.scale(dpr, dpr); g.font = '11px system-ui';
      const series = showAction ? cur.action : cur.state, n = series.length, D = n ? series[0].length : 0;
      let lo = Infinity, hi = -Infinity;
      for (const r of series) for (const v of r) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (!(hi > lo)) { lo -= 1; hi += 1; }
      const X = (i) => 8 + (n > 1 ? i / (n - 1) : 0) * (W - 16), Y = (v) => H - 14 - ((v - lo) / (hi - lo)) * (H - 28);
      for (let d = 0; d < D; d++) {
        g.strokeStyle = COLORS[d % COLORS.length]; g.lineWidth = 1.5; g.beginPath();
        series.forEach((r, i) => (i ? g.lineTo(X(i), Y(r[d])) : g.moveTo(X(i), Y(r[d])))); g.stroke();
      }
      g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(frame), 6); g.lineTo(X(frame), H - 6); g.stroke();
      g.fillStyle = '#8d97a8'; g.fillText(`${hi.toFixed(1)}`, 10, 12); g.fillText(`${lo.toFixed(1)}`, 10, H - 4);
      scrub.value = frame;
      const nm = names();
      fill(values, series[frame]?.map((v, d) => h('span', { style: `display:inline-block;margin:0 12px 2px 0;color:${COLORS[d % COLORS.length]}` }, `${nm[d] ?? d}: ${v.toFixed(2)}`)) || []);
      info.textContent = `frame ${frame + 1}/${n} · ${(cur.timestamp[frame] ?? frame / ds.fps).toFixed(2)} s · ${ds.fps} fps`;
    }
    async function select(ep) {
      status.textContent = `loading episode ${ep.index}…`;
      try { cur = await ds.loadEpisode(ep.index); } catch (e) { status.textContent = e.message; status.className = 'bad'; return; }
      status.textContent = ''; frame = 0; scrub.max = Math.max(0, cur.state.length - 1);
      fill(list, ...ds.episodes.map((e) => h('button' + (e.index === ep.index ? '.sel' : ''), { 'data-ep': e.index, onclick: () => select(e) },
        h('span', {}, `episode ${e.index} `, h('span.dim', {}, e.task || '')), h('span.dim', {}, `${e.length}`))));
      $task.textContent = cur.task ? `“${cur.task}”` : 'no task text';
      draw();
    }
    const $task = h('.lang', {}, '—');
    const exportBtn = recs ? h('button.small.ghost', { id: 'lr-export', onclick: () => {
      const repoId = `${(state.name || 'me').toLowerCase().replace(/\W+/g, '') || 'me'}/leader-recordings`;
      const blob = makeZip(recordingsBundle(recs, recs[0].joints, repoId, CONVERT_PY));
      const a = h('a', { href: URL.createObjectURL(blob), download: `${repoId.replace(/\W+/g, '_')}.zip` }); document.body.append(a); a.click(); a.remove();
      toast(`Exported ${recs.length} recordings. Unzip and run convert_to_lerobot.py to make a real LeRobotDataset.`);
    } }, '⬇ Export as LeRobot bundle') : null;
    const toggle = h('button.small.ghost', { id: 'lr-toggle', onclick: () => { showAction = !showAction; toggle.textContent = showAction ? 'Showing action' : 'Showing state'; draw(); } }, 'Showing state');
    fill(body,
      h('.row', { style: 'margin-bottom:8px;flex-wrap:wrap' }, h('b', { id: 'lr-title' }, label), h('span.chip', {}, ds.version), ds.robotType ? h('span.chip', {}, ds.robotType) : null,
        h('span.chip', {}, `${ds.episodes.length} episodes`), h('span.chip', {}, `${ds.fps} fps`), ds.cameras.length ? h('span.chip', { title: ds.cameras.join(', ') }, `${ds.cameras.length} camera${ds.cameras.length > 1 ? 's' : ''} (video not shown)`) : null),
      h('div', { style: 'display:grid;grid-template-columns:minmax(150px,230px) 1fr;gap:14px' },
        h('div', {}, list),
        h('div', {}, $task, canvas, scrub, h('.row', { style: 'margin-top:6px' }, info, h('span.spacer'), exportBtn, toggle), values)),
      status);
    window.addEventListener('resize', draw, { passive: true });
    select(ds.episodes[0]);
  }
  return close;
}
