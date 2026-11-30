// The Academy map: a pixel-art overworld. Every zone (js/course/zones.js) is a building you can hover and click.
// All art is drawn in code on a 256x160 canvas that is scaled up without smoothing, so there are no image files.
import { h, fill, state, save } from '../util.js';
import { LESSONS, COURSES } from '../course/lessons.js';
import { ZONES, zoneOf, zoneProgress } from '../course/zones.js';

const W = 256, H = 160;
const title = Object.fromEntries(LESSONS.map((l) => [l.id, l.title]));
const course = Object.fromEntries(LESSONS.map((l) => [l.id, l.course]));

// ── tiny drawing kit ──
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const shade = (hex, f) => '#' + rgb(hex).map((v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f))).toString(16).padStart(2, '0')).join('');
const R = (g, c, x, y, w = 1, hh = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, hh); };
const bits = (g, rows, x, y, c) => rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') R(g, c, x + i, y + j); }));
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const EMBLEM = {
  kinematics: ['#......', '##.....', '#.#....', '#..#...', '#...#..', '#....#.', '#######'],
  machine: ['..#.#..', '.#####.', '##...##', '.#...#.', '##...##', '.#####.', '..#.#..'],
  planning: ['..###..', '...#...', '.#####.', '...#...', '#..#..#', '.##.##.', '..###..'],
  imitation: ['#######', '#.#.#.#', '#######', '#.....#', '#.....#', '#.....#', '#######'],
  arcade: ['...##..', '...##..', '....#..', '....#..', '.#####.', '#######', '.#####.'],
  dock: ['#######', '#.#.#.#', '#..#..#', '#.#.#.#', '#..#..#', '#.#.#.#', '#######'],
};
const KIND = { basecamp: 'tent', control: 'tower', sensing: 'dome', dome: 'dome', frontier: 'rocket', optimization: 'forge' };
const TREE = ['..###..', '.#####.', '#######', '#######', '.#####.', '...#...', '...#...'];
const LAKE = { x: 160, y: 138, rx: 40, ry: 14 };
const inLake = (x, y, pad = 0) => ((x - LAKE.x) / (LAKE.rx + pad)) ** 2 + ((y - LAKE.y) / (LAKE.ry + pad)) ** 2 <= 1;

const pos = (z) => ({ x: Math.round(z.x * 2.56), y: Math.round(z.y * 1.6) });

// Everything that never moves: grass, lake, trails, trees. Drawn once.
function paintTerrain(g) {
  const rand = rng(7);
  const greens = ['#3f8f4a', '#479a52', '#3a8745'];
  for (let ty = 0; ty < H; ty += 4) for (let tx = 0; tx < W; tx += 4) R(g, greens[Math.floor(rand() * 3)], tx, ty, 4, 4);
  for (let i = 0; i < 260; i++) R(g, '#2f7a3c', Math.floor(rand() * W), Math.floor(rand() * H), 1, 1);
  const mask = new Uint8Array(W * H);
  const mark = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const xx = x + i, yy = y + j; if (xx >= 0 && yy >= 0 && xx < W && yy < H) mask[yy * W + xx] = 1; } };
  // lake and shore
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (inLake(x, y, 3)) R(g, '#e5d08a', x, y);
    if (inLake(x, y)) R(g, (x + y) % 7 === 0 ? '#4a8ce0' : '#3a7bd5', x, y);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inLake(x, y, 4)) mark(x, y, 0);
  // trails
  const pts = ZONES.map(pos), at = Object.fromEntries(ZONES.map((z, i) => [z.id, pts[i]]));
  for (const z of ZONES) for (const to of z.to) {
    const a = at[z.id], b = at[to]; let x0 = a.x, y0 = a.y + 8; const x1 = b.x, y1 = b.y + 8;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx + dy;
    for (;;) {
      const bridge = inLake(x0, y0, 1);
      R(g, bridge ? '#8a5a2b' : '#b58e55', x0 - 1, y0 - 1, 3, 3);
      R(g, bridge ? '#a8743a' : '#c9a36a', x0, y0, 2, 2);
      mark(x0, y0, 3);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  for (const p of pts) mark(p.x, p.y, 15);
  // decorations
  const trees = [];
  for (let i = 0; i < 420 && trees.length < 95; i++) {
    const x = 4 + Math.floor(rand() * (W - 8)), y = 6 + Math.floor(rand() * (H - 8));
    if (mask[y * W + x] || mask[Math.max(0, y - 7) * W + x]) continue;
    if (trees.some((t) => Math.abs(t.x - x) < 6 && Math.abs(t.y - y) < 5)) continue;
    trees.push({ x, y });
  }
  for (let i = 0; i < 70; i++) { const x = Math.floor(rand() * W), y = Math.floor(rand() * H); if (!mask[y * W + x]) R(g, ['#f2d95c', '#ff9db5', '#ffffff'][i % 3], x, y); }
  trees.sort((a, b) => a.y - b.y).forEach((t, i) => {
    const c = i % 3 ? '#1f6b34' : '#2a8a45';
    R(g, '#00000030', t.x - 3, t.y + 1, 7, 2);
    bits(g, TREE.slice(0, 5), t.x - 3, t.y - 7, c); bits(g, TREE.slice(5), t.x - 3, t.y - 2, '#6b4a2b'); R(g, shade(c, 0.25), t.x - 2, t.y - 6, 2, 1);
  });
}

// One building. `t` is the animation clock in seconds, `lift` raises it a pixel on hover.
function paintZone(g, z, t, st) {
  const { x: X, y: Y0 } = pos(z), Y = Y0 - st.lift, kind = KIND[z.id] || 'house', c = st.dim ? '#7a8394' : z.color;
  R(g, '#00000040', X - 12, Y0 + 7, 24, 3);
  if (kind === 'tent') {
    for (let r = 0; r < 14; r++) { R(g, r % 4 < 2 ? c : shade(c, 0.35), X - r, Y - 8 + r, 2 * r + 1, 1); }
    for (let r = 0; r < 14; r++) R(g, shade(c, -0.3), X + Math.floor(r / 2), Y - 8 + r, Math.ceil(r / 2) + 1, 1);
    R(g, '#2b2f3a', X - 2, Y + 1, 5, 5); R(g, '#2b2f3a', X - 1, Y - 2, 3, 3);
    R(g, '#6b4a2b', X, Y - 15, 1, 8); R(g, '#ff6b6b', X + 1, Y - 15, 4 + Math.round(Math.sin(t * 4)), 3);
  } else if (kind === 'tower') {
    R(g, '#c9c2b0', X - 6, Y - 14, 12, 22); R(g, '#a89d7e', X + 3, Y - 14, 3, 22); R(g, '#a89d7e', X - 6, Y + 7, 12, 1);
    for (let i = 0; i < 4; i++) R(g, '#c9c2b0', X - 7 + i * 4, Y - 17, 3, 3);
    R(g, c, X - 5, Y - 21, 10, 4); R(g, shade(c, -0.3), X + 1, Y - 21, 4, 4);
    R(g, '#2b2f3a', X - 1, Y - 9, 2, 5); R(g, '#2b2f3a', X - 2, Y + 2, 4, 6);
    R(g, '#6b4a2b', X, Y - 27, 1, 6); R(g, Math.floor(t * 2) % 2 ? '#ff6b6b' : '#7a2a2a', X - 1, Y - 28, 3, 2);
  } else if (kind === 'dome') {
    R(g, '#d9d3c4', X - 11, Y, 22, 8); R(g, '#a89d7e', X + 7, Y, 4, 8); R(g, '#2b2f3a', X - 2, Y + 2, 4, 6);
    for (let r = 0; r <= 10; r++) { const w = Math.round(Math.sqrt(100 - r * r)); R(g, r < 4 ? shade(c, 0.25) : c, X - w, Y - r, 2 * w + 1, 1); R(g, shade(c, -0.3), X + Math.floor(w * 0.45), Y - r, Math.ceil(w * 0.55) + 1, 1); }
    R(g, '#2b2f3a', X - 1, Y - 10, 3, 7);
    if (z.id === 'dome') { R(g, '#ffffff', X - 7, Y - 5, 1, 1); R(g, '#ffffff', X + 5, Y - 7, 1, 1); } else { R(g, '#8d97a8', X + 3, Y - 12 - Math.round(Math.sin(t) * 0), 5, 2); R(g, '#8d97a8', X + 6, Y - 14, 4, 2); }
  } else if (kind === 'rocket') {
    R(g, '#8d97a8', X - 11, Y + 7, 22, 3); R(g, '#a8b0bf', X - 11, Y + 7, 22, 1);
    R(g, '#f1f1f1', X - 3, Y - 12, 7, 19); R(g, '#c9ccd6', X + 2, Y - 12, 2, 19);
    R(g, c, X - 2, Y - 17, 5, 5); R(g, c, X - 1, Y - 20, 3, 3); R(g, c, X, Y - 22, 1, 2);
    R(g, c, X - 6, Y + 1, 3, 6); R(g, c, X + 4, Y + 1, 3, 6); R(g, '#6ab0ff', X - 1, Y - 8, 3, 3);
    const f = 3 + Math.floor((Math.sin(t * 18) + 1) * 1.5); R(g, '#ff9d3c', X - 2, Y + 7, 5, f); R(g, '#f2d95c', X - 1, Y + 7, 3, Math.max(1, f - 2));
  } else {
    if (z.id === 'dock') { R(g, '#6b4a2b', X - 15, Y + 7, 30, 3); for (let i = 0; i < 10; i++) R(g, '#8a5a2b', X - 14 + i * 3, Y + 7, 1, 3); R(g, '#4a3320', X - 14, Y + 10, 2, 3); R(g, '#4a3320', X + 12, Y + 10, 2, 3); }
    R(g, '#e8dfc8', X - 9, Y - 4, 18, 12); R(g, '#cfc5a8', X + 6, Y - 4, 3, 12); R(g, '#a89d7e', X - 9, Y + 7, 18, 1);
    for (let r = 0; r < 8; r++) { const half = 5 + r; R(g, c, X - half, Y - 12 + r, 2 * half, 1); R(g, shade(c, -0.3), X + Math.floor(half / 2), Y - 12 + r, half - Math.floor(half / 2), 1); }
    R(g, shade(c, -0.45), X - 12, Y - 4, 24, 1);
    R(g, '#6b4a2b', X - 2, Y + 2, 4, 6); R(g, '#9fd0ff', X - 7, Y - 1, 3, 3);
    if (EMBLEM[z.id]) bits(g, EMBLEM[z.id], X + 2, Y - 3, st.dim ? '#aab' : '#ffffff');
    if (z.id === 'machine' || z.id === 'optimization') {
      R(g, '#a89d7e', X + 6, Y - 18, 4, 9);
      if (z.id === 'machine') for (let i = 0; i < 3; i++) { const p = (t * 0.6 + i / 3) % 1; R(g, '#d8dde8', X + 7 + Math.round(Math.sin((p + i) * 6)), Y - 19 - Math.round(p * 12), 3 - Math.floor(p * 2), 3 - Math.floor(p * 2)); }
      else { const f = Math.floor(t * 9 + z.x) % 3; R(g, '#ff6b6b', X + 6, Y - 21 - f % 2, 4, 3 + f % 2); R(g, '#f2d95c', X + 7, Y - 20 - f % 2, 2, 2); }
    }
  }
  // progress bar and badges
  const p = st.progress, bw = 20, bx = X - 10, by = Y0 + 11;
  R(g, '#14171d', bx - 1, by - 1, bw + 2, 5); R(g, '#3d4656', bx, by, bw, 3);
  if (p.total) R(g, p.done === p.total ? '#f2d95c' : z.color, bx, by, Math.round(bw * p.done / p.total), 3);
  if (p.total && p.done === p.total) bits(g, ['..#..', '.###.', '#####', '.###.', '.#.#.'], X - 2, Y0 - 31, '#f2d95c');
  if (!p.total) { // under construction
    R(g, '#6b4a2b', X - 9, Y0 - 2, 2, 10); R(g, '#6b4a2b', X + 7, Y0 - 2, 2, 10);
    for (let i = 0; i < 18; i++) R(g, Math.floor(i / 3) % 2 ? '#14171d' : '#f2a33c', X - 9 + i, Y0 - 3, 1, 5);
  }
}

function paintPlayer(g, x, y, t) {
  const b = Math.round(Math.sin(t * 5) * 0.6 + 0.6);
  R(g, '#00000050', x - 2, y + 7, 6, 1);
  R(g, '#f2c7a1', x - 1, y - 3 - b, 4, 3); R(g, '#3a2a1e', x - 1, y - 4 - b, 4, 1); R(g, '#14171d', x, y - 2 - b, 1, 1); R(g, '#14171d', x + 2, y - 2 - b, 1, 1);
  R(g, '#e5484d', x - 1, y - b, 4, 4); R(g, '#2b4a8c', x - 1, y + 4 - b, 2, 3 + b); R(g, '#2b4a8c', x + 1, y + 4 - b, 2, 3 + b);
}

export default {
  id: 'map', icon: '🗺️', title: 'Map',
  mount(el, { openApp } = {}) {
    let alive = true, raf, last = 0, clock = 0, hover = null, sel = null;
    const done = state.course.done;
    const prog = () => Object.fromEntries(ZONES.map((z) => [z.id, zoneProgress(z, done)]));
    const totals = () => { const all = LESSONS.length, n = LESSONS.filter((l) => done[l.id]).length; return { all, n }; };

    const canvas = h('canvas', { width: W, height: H, class: 'pxmap-canvas', 'aria-hidden': 'true' });
    const g = canvas.getContext('2d'); g.imageSmoothingEnabled = false;
    const terrain = document.createElement('canvas'); terrain.width = W; terrain.height = H;
    paintTerrain(terrain.getContext('2d'));
    const tip = h('.pxmap-tip', { hidden: true });
    const panel = h('.pxmap-panel', { id: 'map-panel' });
    const head = h('.pxmap-head');
    const where = zoneOf(state.seen.lastLesson);

    const spots = ZONES.map((z) => {
      const p = pos(z);
      const btn = h('button.pxmap-spot', {
        'data-zone': z.id, style: `left:${(p.x / W * 100).toFixed(2)}%;top:${((p.y - 4) / H * 100).toFixed(2)}%`, 'aria-label': z.name,
        onmouseenter: () => setHover(z.id), onmouseleave: () => setHover(null), onfocus: () => setHover(z.id), onblur: () => setHover(null),
        onclick: () => choose(z.id),
      });
      return btn;
    });
    const labels = ZONES.map((z) => { const p = pos(z); return h('.pxmap-label', { style: `left:${(p.x / W * 100).toFixed(2)}%;top:${((p.y + 15) / H * 100).toFixed(2)}%` }, `${z.icon} ${z.name}`); });

    function setHover(id) {
      hover = id;
      if (!id) { tip.hidden = true; return; }
      const z = ZONES.find((q) => q.id === id), p = prog()[id], pp = pos(z);
      fill(tip, h('b', {}, `${z.icon} ${z.name}`), h('div', {}, z.blurb),
        h('div.pxmap-tipmeta', {}, p.total ? `${p.done}/${p.total} lessons done` : 'Under construction', p.planned ? ` · ${p.planned} planned` : ''));
      tip.style.left = `${Math.min(70, Math.max(2, pp.x / W * 100 - 14)).toFixed(1)}%`;
      tip.style.top = `${pp.y / H * 100 > 55 ? Math.max(1, pp.y / H * 100 - 38) : pp.y / H * 100 + 14}%`;
      tip.hidden = false;
    }
    function jump(id) {
      state.seen.lastLesson = id; (state.seen.openCourses ||= {})[course[id]] = true; save();
      openApp?.('academy');
    }
    function choose(id) {
      sel = id; renderPanel();
      panel.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
    }
    function renderPanel() {
      if (!sel) { fill(panel, h('p.dim', {}, 'Hover a building to peek inside. Click it to see its lessons. The little traveller shows where you left off.')); return; }
      const z = ZONES.find((q) => q.id === sel), p = prog()[sel];
      const nextId = p.next, first = z.lessons[0];
      fill(panel,
        h('.row', { style: 'flex-wrap:wrap;gap:8px' }, h('h2', { style: 'margin:0', id: 'map-zone-name' }, `${z.icon} ${z.name}`),
          h('span.chip', {}, p.total ? `${p.done}/${p.total} done` : 'under construction'), p.planned ? h('span.chip', {}, `${p.planned} planned`) : null, h('span.spacer'),
          p.total ? h('button#map-go', { onclick: () => jump(nextId || first) }, p.done === p.total ? 'Review' : p.done ? 'Continue' : 'Start here') : null),
        h('p', { style: 'margin:6px 0 10px' }, z.blurb),
        z.lessons.length ? h('.pxmap-list', {}, z.lessons.map((id) => h('button.pxmap-lesson' + (done[id] ? '.done' : ''), { 'data-lesson': id, onclick: () => jump(id) },
          h('span', { class: done[id] ? 'good' : 'dim' }, done[id] ? '✓' : '○'), ' ', title[id], h('span.dim', { style: 'margin-left:auto;font-size:11px' }, COURSES.find((c) => c.id === course[id])?.title.split(/[:(]/)[0].trim() || '')))) : null,
        z.planned.length ? h('div', {}, h('h4', { style: 'margin:12px 0 4px' }, '🚧 Coming to this zone'),
          ...z.planned.map((q) => h('.pxmap-planned', { 'data-planned': q.id }, h('span', {}, q.title), h('span.chip', {}, q.ref)))) : null);
    }
    function renderHead() {
      const t = totals();
      fill(head, h('h2', { style: 'margin:0' }, 'Academy map'), h('span.chip', {}, `${t.n}/${t.all} lessons`), h('span.chip', {}, `${ZONES.length} zones`),
        h('span.dim', { style: 'font-size:12px' }, 'Hover for a peek, click to explore. Tab and Enter work too.'));
    }

    el.append(h('.pxmap-page', {}, head, h('.pxmap-stage', {}, canvas, ...labels, ...spots, tip), panel));
    renderHead(); renderPanel();

    function frame(now) {
      if (!alive) return; raf = requestAnimationFrame(frame);
      if (now - last < 1000 / 15) return; clock += (now - last) / 1000 || 0; last = now;
      const progress = prog(), t = clock;
      g.drawImage(terrain, 0, 0);
      // lake shimmer and clouds
      for (let i = 0; i < 14; i++) { const x = LAKE.x - 34 + ((i * 29 + Math.floor(t * 6)) % 68), y = LAKE.y - 10 + ((i * 7) % 21); if (inLake(x, y, -3)) R(g, '#cfe6ff', x, y, 3, 1); }
      for (let i = 0; i < 3; i++) { const cx = ((t * 3 + i * 95) % (W + 60)) - 30, cy = 10 + i * 28; R(g, '#ffffff55', cx, cy, 22, 4); R(g, '#ffffff55', cx + 5, cy - 2, 12, 3); }
      const order = [...ZONES].sort((a, b) => pos(a).y - pos(b).y);
      for (const z of order) {
        const hot = hover === z.id || sel === z.id;
        if (hot) { const p = pos(z); R(g, '#ffffff22', p.x - 16, p.y - 20, 32, 34); }
        paintZone(g, z, t, { lift: hover === z.id ? 1 : 0, progress: progress[z.id], dim: !progress[z.id].total });
        if (sel === z.id) { const p = pos(z); const o = Math.floor(t * 4) % 2; R(g, '#f2d95c', p.x - 18 - o, p.y - 22 - o, 4, 1); R(g, '#f2d95c', p.x + 14 + o, p.y - 22 - o, 4, 1); R(g, '#f2d95c', p.x - 18 - o, p.y + 13 + o, 4, 1); R(g, '#f2d95c', p.x + 14 + o, p.y + 13 + o, 4, 1); }
      }
      const w = ZONES.find((z) => z.id === where);
      if (w) { const p = pos(w); paintPlayer(g, p.x + 15, p.y + 3, t); }
    }
    raf = requestAnimationFrame(frame);
    window.lab && (window.lab.mapState = () => ({ hover, sel }));
    return () => { alive = false; cancelAnimationFrame(raf); };
  },
};
