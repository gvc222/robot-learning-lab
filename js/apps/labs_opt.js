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
};
