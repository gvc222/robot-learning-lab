// Lab bench for the SLAM course: see what a false loop closure does to the map.
import { h } from '../util.js';

const toJs = (x) => (x && x.toJs ? x.toJs({ dict_converter: Object.fromEntries }) : x);
const poses = (x) => toJs(x).map((p) => Array.from(p));

export const LABS_SLAM = {
  slamgraph({ panel, ns }) {
    const W = 340, H = 300;
    const c = h('canvas', { width: W * 2, height: H * 2, style: `width:100%;max-width:${W}px;aspect-ratio:${W}/${H};background:#0a0c10;border-radius:8px;border:1px solid var(--line)` });
    const g = c.getContext('2d'); g.scale(2, 2); g.font = '11px system-ui';
    let gt, dr, loops, kept, ungated, gated, ate;
    try {
      gt = poses(ns.get('gt')); dr = poses(ns.get('dr'));
      loops = toJs(ns.get('loops')).map((l) => [l[0], l[1]]);
      kept = toJs(ns.get('filter_loops')(ns.get('dr'), ns.get('odom'), ns.get('loops'))).map((l) => [l[0], l[1]]);
      const run = ns.get('run_slam');
      ungated = poses(run(ns.get('loops'))); gated = poses(run(ns.get('filter_loops')(ns.get('dr'), ns.get('odom'), ns.get('loops'))));
      ate = ns.get('ate');
    } catch { panel.append(h('p.bad', {}, 'filter_loops() or the optimizer raised an error, so there is nothing to draw yet.')); return {}; }
    const all = [...gt, ...dr, ...ungated, ...gated];
    const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const S = Math.min(300 / (x1 - x0 || 1), 235 / (y1 - y0 || 1));
    const X = (x) => 20 + (x - x0) * S, Y = (y) => 262 - (y - y0) * S;
    const path = (P, col, w = 2, dash = []) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); g.stroke(); g.setLineDash([]); };
    const isKept = (i, j) => kept.some((k) => k[0] === i && k[1] === j);
    let show = 'gated';
    const draw = () => {
      g.clearRect(0, 0, W, H);
      path(gt, '#4a5366', 6);
      path(dr, '#ff6b6b', 1.5);
      const P = show === 'gated' ? gated : ungated;
      path(P, show === 'gated' ? '#4fd08a' : '#ffb347', 2);
      for (const [i, j] of loops) {
        const used = show === 'all' || isKept(i, j);
        g.strokeStyle = isKept(i, j) ? '#4fd08a' : '#ff6b6b'; g.lineWidth = 1; g.setLineDash(used ? [] : [3, 3]); g.globalAlpha = used ? 0.9 : 0.6;
        g.beginPath(); g.moveTo(X(dr[i][0]), Y(dr[i][1])); g.lineTo(X(dr[j][0]), Y(dr[j][1])); g.stroke();
      }
      g.setLineDash([]); g.globalAlpha = 1;
      g.fillStyle = '#8d97a8';
      g.fillText('thick grey: truth · red: dead reckoning · ' + (show === 'gated' ? 'green: gated + optimized' : 'orange: every loop trusted'), 8, 288);
    };
    const btn = (id, label) => h('button.ghost', { onclick: () => { show = id; draw(); } }, label);
    panel.append(c, h('div', { style: 'margin-top:6px;display:flex;gap:6px' }, btn('gated', 'With the check'), btn('all', 'Trust every loop')));
    draw();
    panel.append(h('p.dim', { style: 'font-size:12px' }, `Dead reckoning: ${Number(ate(ns.get('dr'), ns.get('gt'))).toFixed(2)} m off. Trusting all five loops: ${Number(ate(ungated.map((p) => p), gt)).toFixed(2)} m. With the check: ${Number(ate(gated, gt)).toFixed(2)} m. Dashed red lines are the loops the check threw out.`));
    return {};
  },
};
