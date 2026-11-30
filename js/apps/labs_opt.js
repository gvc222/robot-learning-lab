// Lab bench for the optimization course: watch your own gradient descent roll down a bowl, and blow up.
import { h } from '../util.js';

const toJs = (x) => (x && x.toJs ? x.toJs({ dict_converter: Object.fromEntries }) : x);

export const LABS_OPT = {
  gdlab({ panel, ns }) {
    const W = 340, H = 300;
    const c = h('canvas', { width: W * 2, height: H * 2, style: `width:100%;max-width:${W}px;aspect-ratio:${W}/${H};background:#0a0c10;border-radius:8px;border:1px solid var(--line)` });
    const g = c.getContext('2d'); g.scale(2, 2); g.font = '11px system-ui';
    const out = h('p.dim', { style: 'font-size:12px' });
    const f = (x, y) => (x - 3) ** 2 + 10 * (y + 1) ** 2;
    // view: x in [-1, 6], y in [-3, 3]
    const X0 = -1, X1 = 6, Y0 = -3, Y1 = 3;
    const X = (x) => 12 + ((x - X0) / (X1 - X0)) * (W - 24), Y = (y) => 262 - ((y - Y0) / (Y1 - Y0)) * 246;
    const inView = (p) => p[0] >= X0 && p[0] <= X1 && p[1] >= Y0 && p[1] <= Y1;
    let descend, grad;
    try { descend = ns.get('descend'); grad = ns.get('bowl_grad'); if (!descend || !grad) throw 0; } catch { panel.append(h('p.bad', {}, 'descend() is not defined yet, so there is nothing to draw.')); return {}; }
    const draw = (lr) => {
      g.clearRect(0, 0, W, H);
      g.lineWidth = 1;
      for (const level of [0.2, 1, 3, 6, 10, 18, 30, 50]) { // ellipses (x-3)^2 + 10 (y+1)^2 = level
        g.strokeStyle = 'rgba(141,151,168,.35)'; g.beginPath();
        for (let t = 0; t <= 64; t++) { const a = (t / 64) * Math.PI * 2, px = 3 + Math.sqrt(level) * Math.cos(a), py = -1 + Math.sqrt(level / 10) * Math.sin(a); t ? g.lineTo(X(px), Y(py)) : g.moveTo(X(px), Y(py)); }
        g.stroke();
      }
      g.fillStyle = '#4fd08a'; g.beginPath(); g.arc(X(3), Y(-1), 4, 0, 7); g.fill();
      let path;
      try { path = toJs(descend(grad, [0, 0], lr, 40)).map((p) => Array.from(p)); } catch { out.textContent = 'Your descend() raised an error for this step size.'; return; }
      g.strokeStyle = '#ffb347'; g.lineWidth = 1.5; g.beginPath();
      let drawn = 0;
      path.forEach((p, i) => { if (!inView(p)) return; drawn++; i && inView(path[i - 1]) ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])); });
      g.stroke();
      g.fillStyle = '#ffb347'; for (const p of path) if (inView(p)) { g.beginPath(); g.arc(X(p[0]), Y(p[1]), 2, 0, 7); g.fill(); }
      g.fillStyle = '#8d97a8'; g.fillText('green: the bottom (3, −1) · orange: your path, 40 steps from (0, 0)', 8, 288);
      const e = path[path.length - 1], v = f(e[0], e[1]);
      out.textContent = `lr ${lr.toFixed(3)}: after 40 steps you are at (${e[0].toFixed(2)}, ${e[1].toFixed(2)}), cost ${v > 1e6 ? 'exploded' : v.toFixed(3)}.` + (drawn < path.length ? ' (Part of the path left the picture: it is bouncing out.)' : '');
    };
    const sl = h('input', { type: 'range', min: 0.01, max: 0.2, step: 0.005, value: 0.05, style: 'width:100%;max-width:340px', oninput: (ev) => draw(Number(ev.target.value)) });
    panel.append(h('div.dim', { style: 'font-size:12px' }, 'Learning rate'), sl, c, out,
      h('p.dim', { style: 'font-size:12px' }, 'The bowl is ten times steeper up and down than left and right. Above 0.05 the steep direction overshoots the bottom; above 0.1 each overshoot is bigger than the last, so it diverges while the shallow direction has barely moved.'));
    draw(0.05);
    return {};
  },

  // Replay iLQR: every accepted iteration's trajectory, the pendulum and the torque it used.
  ilqrbench({ panel, ns, py }) {
    const W = 340, H = 300;
    let frames, hist;
    try {
      const r = toJs(py.runPython('ilqr([0.0, 0.0], [0.0] * 60, goal, 30)', { globals: ns }));
      hist = Array.from(r[2]);
      frames = toJs(ns.get('TRACE')).map((f) => ({ xs: Array.from(f[0], (p) => Array.from(p)), us: Array.from(f[1]) }));
      if (!frames.length) throw 0;
    } catch { panel.append(h('p.bad', {}, 'ilqr() raised an error (is backward() finished?), so there is nothing to replay yet.')); return {}; }
    const c = h('canvas', { width: W * 2, height: H * 2, style: `width:100%;max-width:${W}px;aspect-ratio:${W}/${H};background:#0a0c10;border-radius:8px;border:1px solid var(--line)` });
    const g = c.getContext('2d'); g.scale(2, 2); g.font = '11px system-ui';
    const cx = 95, cy = 105, Lr = 70, N = frames[0].us.length;
    let k = frames.length - 1, t = N, timer = null;
    const bob = (th) => [cx + Lr * Math.sin(th), cy + Lr * Math.cos(th)];
    const draw = () => {
      const f = frames[k];
      g.clearRect(0, 0, W, H);
      g.setLineDash([3, 3]); g.strokeStyle = '#4fd08a'; g.beginPath(); g.arc(cx, cy - Lr, 9, 0, 7); g.stroke(); g.setLineDash([]);
      g.fillStyle = 'rgba(255,179,71,.22)';
      for (let i = 0; i <= N; i += 4) { const [bx, by] = bob(f.xs[i][0]); g.beginPath(); g.arc(bx, by, 5, 0, 7); g.fill(); }
      const [bx, by] = bob(f.xs[t][0]);
      g.strokeStyle = '#e8ecf3'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(bx, by); g.stroke();
      g.fillStyle = '#ffb347'; g.beginPath(); g.arc(bx, by, 9, 0, 7); g.fill();
      g.fillStyle = '#8d97a8'; g.beginPath(); g.arc(cx, cy, 3, 0, 7); g.fill();
      // torque (top right)
      const umax = Math.max(1, ...frames.map((q) => Math.max(...q.us.map(Math.abs))));
      const bx0 = 200, bw = 125, by0 = 30, bh = 150;
      g.strokeStyle = '#2a3140'; g.lineWidth = 1; g.strokeRect(bx0, by0, bw, bh);
      g.beginPath(); g.moveTo(bx0, by0 + bh / 2); g.lineTo(bx0 + bw, by0 + bh / 2); g.stroke();
      g.strokeStyle = '#6ab0ff'; g.lineWidth = 1.5; g.beginPath();
      f.us.forEach((u, i) => { const x = bx0 + (i / (N - 1)) * bw, y = by0 + bh / 2 - (u / umax) * (bh / 2 - 4); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
      g.fillStyle = '#8d97a8'; g.fillText('torque (peak ' + Math.max(...f.us.map(Math.abs)).toFixed(0) + ')', bx0, by0 - 6);
      // angle over time (bottom)
      const px = 20, pw = 300, py0 = 205, ph = 70, lo = -0.5, hi = 4.0, Yy = (a) => py0 + ph - ((a - lo) / (hi - lo)) * ph;
      g.strokeStyle = '#2a3140'; g.strokeRect(px, py0, pw, ph);
      g.setLineDash([3, 3]); g.strokeStyle = '#4fd08a'; g.beginPath(); g.moveTo(px, Yy(Math.PI)); g.lineTo(px + pw, Yy(Math.PI)); g.stroke(); g.setLineDash([]);
      g.strokeStyle = '#ffb347'; g.lineWidth = 1.5; g.beginPath();
      f.xs.forEach((p, i) => { const x = px + (i / N) * pw, y = Yy(Math.max(lo, Math.min(hi, p[0]))); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.moveTo(px + (t / N) * pw, py0); g.lineTo(px + (t / N) * pw, py0 + ph); g.stroke();
      g.fillStyle = '#8d97a8'; g.fillText('angle over 3 s (green: upright)', px, py0 - 5);
      g.fillText('iteration ' + k + ' · cost ' + Math.round(hist[Math.min(k, hist.length - 1)]) + ' · faint dots: the swing, every 0.2 s', 8, 294);
    };
    const note = h('p.dim', { style: 'font-size:12px' });
    const upd = () => { const f = frames[k]; note.textContent = `Iteration ${k}: the pendulum ends at ${f.xs[N][0].toFixed(2)} rad (upright is ${Math.PI.toFixed(2)}).`; };
    const stop = () => { if (timer) { clearInterval(timer); timer = null; play.textContent = '▶ Play'; } };
    const play = h('button.ghost', { onclick: () => { if (timer) return stop(); t = 0; play.textContent = '■ Stop'; timer = setInterval(() => { t++; if (t >= N) { t = N; stop(); } draw(); }, 50); } }, '▶ Play');
    const sl = h('input', { type: 'range', min: 0, max: frames.length - 1, value: k, style: 'width:100%;max-width:340px', oninput: (ev) => { stop(); k = Number(ev.target.value); t = N; draw(); upd(); } });
    panel.append(h('div.dim', { style: 'font-size:12px' }, 'iLQR iteration'), sl, c, h('div', { style: 'margin-top:6px' }, play), note,
      h('p.dim', { style: 'font-size:12px' }, 'Iteration 0 is the zero-torque guess: the pendulum just hangs. Each later iteration is one backward pass plus one forward pass with the line search. Watch the first few swings grow, then the cost settle.'));
    draw(); upd();
    return { cleanup: stop };
  },

  // MPC against one open-loop plan, through wind. Drag WIND and UMAX above (live knobs).
  mpcbench({ panel, ns, py }) {
    const W = 340, H = 300, T = 80;
    let mpc, open;
    try {
      const r = toJs(ns.get('run_mpc')(py.toPy([3.0, 0.0]), T));
      mpc = { xs: Array.from(r[0], (p) => Array.from(p)), us: Array.from(r[1]) };
      open = toJs(py.runPython(`def _open_trace(x0=[3.0, 0.0], steps=${T}):
    us = plan(list(x0), [0.0] * steps, 300)
    x = list(x0)
    xs = [x]
    for u in us:
        x = step(x, u, WIND)
        xs.append(x)
    return xs
_open_trace()`, { globals: ns })).map((p) => Array.from(p));
    } catch { panel.append(h('p.bad', {}, 'run_mpc() raised an error, so there is nothing to draw yet.')); return {}; }
    const wind = Number(ns.get('WIND')), umax = Number(ns.get('UMAX'));
    const c = h('canvas', { width: W * 2, height: H * 2, style: `width:100%;max-width:${W}px;aspect-ratio:${W}/${H};background:#0a0c10;border-radius:8px;border:1px solid var(--line)` });
    const g = c.getContext('2d'); g.scale(2, 2); g.font = '11px system-ui';
    const px = 24, pw = 300;
    const box = (y0, hh) => { g.strokeStyle = '#2a3140'; g.lineWidth = 1; g.strokeRect(px, y0, pw, hh); };
    const line = (arr, col, y0, hh, lo, hi, dash = []) => { g.strokeStyle = col; g.lineWidth = 2; g.setLineDash(dash); g.beginPath(); arr.forEach((v, i) => { const x = px + (i / (arr.length - 1)) * pw, y = y0 + hh - ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * hh; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.setLineDash([]); };
    // position
    let y0 = 28, hh = 160, lo = -4, hi = 4;
    box(y0, hh);
    g.strokeStyle = '#4fd08a'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(px, y0 + hh / 2); g.lineTo(px + pw, y0 + hh / 2); g.stroke(); g.setLineDash([]);
    line(open.map((p) => p[0]), '#ff9d3c', y0, hh, lo, hi);
    line(mpc.xs.map((p) => p[0]), '#4fd08a', y0, hh, lo, hi);
    g.fillStyle = '#8d97a8'; g.fillText('position (m): green MPC · orange open-loop · dashed: target', px, y0 - 8);
    g.fillText('+4', 4, y0 + 8); g.fillText('−4', 4, y0 + hh);
    // push
    y0 = 218; hh = 60; box(y0, hh);
    const lim = Math.max(umax, 1) * 1.1;
    g.strokeStyle = '#ff6b6b'; g.setLineDash([3, 3]);
    for (const s of [1, -1]) { const y = y0 + hh / 2 - (s * umax / lim) * (hh / 2); g.beginPath(); g.moveTo(px, y); g.lineTo(px + pw, y); g.stroke(); }
    g.setLineDash([]);
    line(mpc.us, '#4fd08a', y0, hh, -lim, lim);
    g.fillStyle = '#8d97a8'; g.fillText('MPC push (red: the motor limit ±' + umax.toFixed(1) + ')', px, y0 - 6);
    const e1 = Math.abs(mpc.xs[T][0]), e2 = Math.abs(open[T][0]);
    panel.append(c, h('p.dim', { style: 'font-size:12px' }, `Wind ${wind.toFixed(2)}: after 8 s MPC is ${e1.toFixed(2)} m from the target, the open-loop plan ${e2 > 4 ? 'is off the chart (' + e2.toFixed(1) + ' m)' : e2.toFixed(2) + ' m'}. Try wind 0: the open-loop plan is then perfect, and the two agree. Shrink UMAX to 0.3 with strong wind and nothing can hold the cart.`));
    return {};
  },
};
