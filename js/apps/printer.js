// 3D Printer: a pretend enclosed FDM printer (limits of a Bambu Lab P2S). Load spools into the four-slot feeder or
// the external holder, set up the slicer, press print, and watch it work, or turn into spaghetti. The rules of what
// goes wrong live in js/printer_sim.js; this file only draws and animates.
import { h, fill, state, save, toast } from '../util.js';
import { MATERIALS, SPOOLS, MODELS, SPEEDS, PLATES, DEFAULT_CONFIG, activeSpool, recommended, simulate, BUILD_MM } from '../printer_sim.js';

const W = 360, H = 400;
const PLATE_X = 70, PLATE_W = 220, CX = PLATE_X + PLATE_W / 2, NOZZLE_Y = 104;
const PX_PER_MM = PLATE_W / BUILD_MM;
const PLATE_COLOR = { textured: '#b9935a', smooth: '#2b2f36', supertack: '#5b7fa6' };

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export default {
  id: 'printer', icon: '🖨️', title: '3D Printer',
  mount(el) {
    const st = state.seen.printer ||= { cfg: DEFAULT_CONFIG(), prints: 0, good: 0, spaghetti: 0 };
    const cfg = st.cfg = { ...DEFAULT_CONFIG(), ...st.cfg };
    let alive = true, raf = 0, run = null, drying = null;
    const persist = () => save();

    // ── controls ──
    const spoolOpts = (val) => [h('option', { value: '' }, '(empty)'), ...SPOOLS.map((s) => h('option', { value: s.id, selected: s.id === val }, s.label))];
    const sel = (id, opts, val, on) => { const e = h('select', { id, style: 'flex:1;width:auto;min-width:0', onchange: (ev) => on(ev.target.value) }, opts.map(([v, t]) => h('option', { value: v, selected: String(v) === String(val) }, t))); return e; };
    const num = (id, label, min, max, step, key, unit) => {
      const out = h('b.mono', {}, cfg[key] + unit);
      const inp = h('input', { id, type: 'range', min, max, step, value: cfg[key], style: 'flex:1', oninput: (e) => { cfg[key] = +e.target.value; out.textContent = cfg[key] + unit; changed(); } });
      return h('label.row', { style: 'gap:8px;align-items:center;margin:4px 0' }, h('span', { style: 'min-width:92px' }, label), inp, out);
    };
    const tick = (id, label, key, on = (v) => v, off = (v) => v) => h('label.row', { style: 'gap:6px;align-items:center;margin:3px 0;font-size:13px;color:var(--text)' },
      h('input', { id, type: 'checkbox', checked: on(cfg[key]) === true || cfg[key] === true, onchange: (e) => { cfg[key] = off(e.target.checked); changed(); } }), label);

    const slotsBox = h('div'), activeBox = h('div'), settingsBox = h('div'), report = h('div#pr-report', { style: 'margin-top:10px' });
    const renderSlots = () => {
      fill(slotsBox, ...[0, 1, 2, 3].map((i) => {
        const s = SPOOLS.find((x) => x.id === cfg.slots[i]);
        const wet = s && s.wet && !cfg.dried[s.id];
        return h('.row', { style: 'gap:6px;align-items:center;margin:3px 0' },
          h('span', { style: `width:14px;height:14px;border-radius:50%;background:${s ? s.color : 'transparent'};border:1px solid var(--line);flex:none` }),
          h('span.dim', { style: 'min-width:44px;font-size:12px' }, `Slot ${i + 1}`),
          h('select', { id: `pr-slot${i}`, style: 'flex:1', onchange: (e) => { cfg.slots[i] = e.target.value || null; if (cfg.slots[i] && cfg.active == null) cfg.active = i; changed(true); } }, spoolOpts(cfg.slots[i])),
          wet ? h('button.ghost.pr-dry', { 'data-spool': s.id, title: 'Dry this spool in the feeder', onclick: () => dry(s.id) }, drying === s.id ? 'Drying…' : '💧 Dry') : s && s.wet ? h('span.good', { style: 'font-size:12px' }, 'dried') : null);
      }), h('.row', { style: 'gap:6px;align-items:center;margin:8px 0 3px' },
        h('span', { style: 'font-size:12px;min-width:64px', class: 'dim' }, 'External'),
        h('select', { id: 'pr-ext', style: 'flex:1', onchange: (e) => { cfg.external = e.target.value || null; if (cfg.external && cfg.active == null) cfg.active = 'ext'; changed(true); } }, spoolOpts(cfg.external))));
      const opts = [[0, 'Slot 1'], [1, 'Slot 2'], [2, 'Slot 3'], [3, 'Slot 4'], ['ext', 'External spool']].map(([v, t]) => {
        const id = v === 'ext' ? cfg.external : cfg.slots[v]; const s = SPOOLS.find((x) => x.id === id);
        return [v, `${t}${s ? ' · ' + s.label.replace(/ \(.*\)/, '') : ' · empty'}`];
      });
      fill(activeBox, h('label.row', { style: 'gap:8px;align-items:center;margin:6px 0 0' }, h('span', { style: 'min-width:92px' }, 'Print with'),
        sel('pr-active', [['', '(choose)'], ...opts], cfg.active ?? '', (v) => { cfg.active = v === '' ? null : v === 'ext' ? 'ext' : +v; changed(true); })));
    };
    const dry = (id) => {
      if (drying) return;
      drying = id; renderSlots();
      setTimeout(() => { if (!alive) return; cfg.dried[id] = true; drying = null; toast('💧 Spool dried (in real life: 8–12 hours with the feeder’s heater and venting).'); changed(true); }, 1500);
    };
    const renderSettings = () => {
      const s = activeSpool(cfg), m = s && MATERIALS[s.mat];
      fill(settingsBox,
        h('.row', { style: 'gap:8px;align-items:center;flex-wrap:wrap;margin:4px 0 6px' },
          h('button.ghost#pr-rec', { disabled: !s, onclick: () => { Object.assign(cfg, recommended(cfg)); changed(true); } }, s ? `Use the ${m.name} preset` : 'Load a spool for presets'),
          m ? h('span.dim', { style: 'font-size:12px' }, `${m.name}: nozzle ${m.nozzle[0]}–${m.nozzle[1]} °C · bed ${m.bed[0]}–${m.bed[1]} °C · fan ${m.fan[0]}–${m.fan[1]} %`) : null),
        num('pr-nozzle', 'Nozzle temp', 150, 300, 5, 'nozzle', ' °C'),
        num('pr-bed', 'Bed temp', 0, 110, 5, 'bed', ' °C'),
        num('pr-fan', 'Part fan', 0, 100, 10, 'fan', ' %'),
        h('label.row', { style: 'gap:8px;align-items:center;margin:4px 0' }, h('span', { style: 'min-width:92px' }, 'Speed mode'),
          sel('pr-speed', Object.keys(SPEEDS).map((k) => [k, k[0].toUpperCase() + k.slice(1)]), cfg.speed, (v) => { cfg.speed = v; changed(); })),
        h('label.row', { style: 'gap:8px;align-items:center;margin:4px 0' }, h('span', { style: 'min-width:92px' }, 'Layer height'),
          sel('pr-layer', [0.08, 0.12, 0.16, 0.2, 0.24, 0.28].map((v) => [v, v + ' mm']), cfg.layer, (v) => { cfg.layer = +v; changed(); }),
          h('span', { style: 'min-width:50px;text-align:right' }, 'Nozzle'),
          sel('pr-nsize', [0.2, 0.4, 0.6].map((v) => [v, v + ' mm']), cfg.nozzleSize, (v) => { cfg.nozzleSize = +v; changed(); })),
        h('label.row', { style: 'gap:8px;align-items:center;margin:4px 0' }, h('span', { style: 'min-width:92px' }, 'Build plate'),
          sel('pr-plate', Object.entries(PLATES), cfg.plate, (v) => { cfg.plate = v; changed(true); })),
        h('label.row', { style: 'gap:8px;align-items:center;margin:4px 0' }, h('span', { style: 'min-width:92px' }, 'Model'),
          sel('pr-model', Object.entries(MODELS).map(([k, v]) => [k, `${v.name} (${v.height} mm)`]), cfg.model, (v) => { cfg.model = v; changed(true); })),
        h('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:0 12px;margin-top:6px' },
          tick('pr-wiped', 'Plate wiped with alcohol', 'wiped'),
          tick('pr-glue', 'Glue stick on the plate', 'glue'),
          tick('pr-brim', 'Brim', 'brim'),
          tick('pr-supports', 'Supports', 'supports'),
          tick('pr-door', 'Door closed', 'door', (v) => v === 'closed', (c) => (c ? 'closed' : 'open')),
          tick('pr-ai', 'AI spaghetti detection', 'ai')));
    };
    const changed = (rerender = false) => { persist(); if (rerender) { renderSlots(); renderSettings(); } if (!run) draw(); };

    // ── drawing ──
    const canvas = h('canvas#pr-canvas', { width: W * 2, height: H * 2, style: `width:100%;max-width:${W}px;aspect-ratio:${W}/${H};background:#0a0c10;border-radius:10px;border:1px solid var(--line);display:block` });
    const g = canvas.getContext('2d'); g.scale(2, 2);
    const R = (c, x, y, w, hh) => { g.fillStyle = c; g.fillRect(x, y, w, hh); };

    const silhouette = (model, hpx, totalPx, bedY, color, dx = 0, tilt = 0) => {
      g.save();
      if (tilt) { g.translate(CX + dx, bedY); g.rotate(tilt); g.translate(-CX - dx, -bedY); }
      for (let y = 0; y < hpx; y++) {
        const [l, r] = model.shape(y / totalPx);
        const x0 = CX + dx + l * PLATE_W, x1 = CX + dx + r * PLATE_W;
        R(y % 3 === 0 ? shade(color, -18) : color, x0, bedY - y - 1, x1 - x0, 1);
      }
      g.restore();
    };
    const supportsFor = (model, totalPx, bedY, upto) => {
      if (!cfg.supports || model.overhang == null || !model.support) return;
      const base = model.shape(0), top = model.shape(model.overhang + 0.01);
      const ohY = model.overhang * totalPx, hpx = Math.min(upto, ohY);
      g.strokeStyle = 'rgba(230,230,230,.55)'; g.lineWidth = 1;
      for (let x = CX + base[1] * PLATE_W + 6; x < CX + top[1] * PLATE_W - 2; x += 7) { g.beginPath(); g.moveTo(x, bedY); g.lineTo(x, bedY - hpx); g.stroke(); }
    };
    const shade = (hex, d) => { const n = parseInt(hex.slice(1), 16); const c = (v) => Math.max(0, Math.min(255, v + d)); return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`; };

    function frame(view) {
      // view: { phase, hpx, toolX, nozzleT, bedT, progress, strands, detached, banner, status }
      const model = MODELS[cfg.model], spool = activeSpool(cfg), color = spool ? spool.color : '#888';
      const totalPx = model.height * PX_PER_MM;
      g.clearRect(0, 0, W, H);
      // body
      R('#2a2f37', 14, 46, W - 28, H - 62); R('#1f242b', 14, 46, W - 28, 8);
      R('#0d1014', 34, 66, W - 68, H - 118);
      // feeder on top
      R('#242a33', 60, 8, 240, 34); R('#1a1e25', 64, 12, 232, 26);
      [0, 1, 2, 3].forEach((i) => { const s = SPOOLS.find((x) => x.id === cfg.slots[i]); const x = 90 + i * 60;
        g.fillStyle = s ? s.color : '#2e3542'; g.beginPath(); g.arc(x, 25, 10, 0, 7); g.fill(); g.fillStyle = '#1a1e25'; g.beginPath(); g.arc(x, 25, 3.5, 0, 7); g.fill();
        if (cfg.active === i) { g.strokeStyle = '#ff9d3c'; g.lineWidth = 2; g.beginPath(); g.arc(x, 25, 13, 0, 7); g.stroke(); } });
      // external spool on the side
      const ext = SPOOLS.find((x) => x.id === cfg.external);
      R('#2a2f37', W - 14, 120, 4, 40);
      if (ext) { g.fillStyle = ext.color; g.beginPath(); g.arc(W - 6, 140, 10, 0, 7); g.fill(); if (cfg.active === 'ext') { g.strokeStyle = '#ff9d3c'; g.lineWidth = 2; g.beginPath(); g.arc(W - 6, 140, 13, 0, 7); g.stroke(); } }
      // Z rods and gantry
      R('#3a414c', 52, 70, 3, H - 126); R('#3a414c', W - 55, 70, 3, H - 126);
      R('#4a525e', 40, NOZZLE_Y - 34, W - 80, 6);
      // bed
      const bedY = NOZZLE_Y + 2 + view.hpx;
      R('#3a414c', PLATE_X - 14, bedY + 6, PLATE_W + 28, 8);
      R(PLATE_COLOR[cfg.plate], PLATE_X, bedY, PLATE_W, 6);
      if (cfg.glue) R('rgba(255,255,255,.18)', CX - 60, bedY, 120, 2);
      // part
      if (view.hpx > 0) {
        supportsFor(model, totalPx, bedY, view.partPx);
        silhouette(model, view.partPx, totalPx, bedY, color, view.detached ? 26 : 0, view.detached ? 0.18 : 0);
        if (cfg.brim && !view.detached) { const [l, r] = model.shape(0); R(shade(color, -30), CX + l * PLATE_W - 6, bedY - 1, (r - l) * PLATE_W + 12, 1); }
      }
      // warped corners and strings at the end of a flawed print
      if (view.marks?.warp) { const [l, r] = model.shape(0); R('#0d1014', CX + l * PLATE_W, bedY - 2, 6, 2); R('#0d1014', CX + r * PLATE_W - 6, bedY - 2, 6, 2); }
      if (view.marks?.strings) { g.strokeStyle = color; g.lineWidth = 0.5; const r0 = rng(3); for (let i = 0; i < 9; i++) { const y = bedY - view.partPx * (0.3 + 0.6 * r0()); const [l, r] = model.shape((bedY - y) / totalPx); g.beginPath(); g.moveTo(CX + l * PLATE_W, y); g.quadraticCurveTo(CX + (l + r) / 2 * PLATE_W, y + 4, CX + r * PLATE_W + 10 * r0(), y + 2); g.stroke(); } }
      // spaghetti
      if (view.strands?.length) { g.strokeStyle = color; g.lineWidth = 1.3; g.lineJoin = 'round';
        for (const s of view.strands) { g.beginPath(); s.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); } }
      // toolhead
      const tx = view.toolX;
      R('#d8dce3', tx - 15, NOZZLE_Y - 30, 30, 22); R('#b3b9c3', tx - 15, NOZZLE_Y - 30, 30, 4);
      R(view.nozzleT > 150 ? '#ff6b3c' : '#8a6a3a', tx - 4, NOZZLE_Y - 8, 8, 5);
      g.fillStyle = view.nozzleT > 150 ? '#ff9d3c' : '#a88a5a'; g.beginPath(); g.moveTo(tx - 3, NOZZLE_Y - 3); g.lineTo(tx + 3, NOZZLE_Y - 3); g.lineTo(tx, NOZZLE_Y + 1); g.fill();
      if (cfg.fan > 0 && view.phase === 'print') { g.fillStyle = 'rgba(106,176,255,.5)'; for (let i = 0; i < 3; i++) R('rgba(106,176,255,.45)', tx + 17 + i * 4, NOZZLE_Y - 10 + ((view.t * 40 + i * 5) % 8), 2, 1); }
      // glass door
      if (cfg.door === 'closed') { R('rgba(150,190,230,.07)', 34, 66, W - 68, H - 118); g.strokeStyle = 'rgba(200,220,240,.25)'; g.lineWidth = 1; g.strokeRect(34.5, 66.5, W - 69, H - 119); g.beginPath(); g.moveTo(60, 80); g.lineTo(90, 70); g.stroke(); }
      else { g.fillStyle = 'rgba(150,190,230,.12)'; g.beginPath(); g.moveTo(W - 34, 66); g.lineTo(W - 8, 80); g.lineTo(W - 8, H - 66); g.lineTo(W - 34, H - 52); g.fill(); }
      // screen
      R('#0f1318', 24, H - 44, 150, 26);
      g.fillStyle = '#c9d1dc'; g.font = '10px ui-monospace, monospace';
      g.fillText(`N ${Math.round(view.nozzleT)}°  B ${Math.round(view.bedT)}°`, 30, H - 34);
      g.fillStyle = '#8d97a8'; g.fillText(view.status || 'Idle', 30, H - 23);
      g.fillStyle = '#8d97a8'; g.font = '11px system-ui'; g.fillText(spool ? `${spool.label.replace(/ \(.*\)/, '')} · ${model.name}` : 'No filament selected', 186, H - 27);
      // banner
      if (view.banner) { const [txt, col] = view.banner; R(col, 34, 70, W - 68, 22); g.fillStyle = '#10131a'; g.font = 'bold 12px system-ui'; g.fillText(txt, 42, 85); }
    }
    const idleView = () => ({ phase: 'idle', hpx: 0, partPx: 0, toolX: CX, nozzleT: 25, bedT: 25, t: 0, status: 'Idle' });
    function draw() { frame(run ? run.view : st.lastView || idleView()); }

    // ── printing ──
    const printBtn = h('button#pr-print', { onclick: () => start() }, '▶ Print');
    const skipBtn = h('button.ghost#pr-skip', { onclick: () => { if (run) run.skip = true; }, disabled: true }, 'Skip to the end');
    const resetBtn = h('button.ghost', { onclick: () => { if (run) return; st.lastView = null; fill(report); draw(); } }, 'Clear the plate');

    function start() {
      if (run) return;
      const sim = simulate(cfg);
      if (sim.result === 'refused') { fill(report, h('p.bad', {}, sim.issues[0].why)); return; }
      const model = MODELS[cfg.model], totalPx = model.height * PX_PER_MM;
      const r0 = rng(cfg.model.length * 97 + Math.round(cfg.nozzle) + cfg.bed);
      run = { sim, t: 0, skip: false, strands: [], view: { ...idleView(), phase: 'heat' }, aiAt: null };
      printBtn.disabled = true; skipBtn.disabled = false; fill(report, h('p.dim', {}, 'Printing…'));
      const T_HEAT = 1.4, T_LEVEL = 0.8, T_PRINT = 6.5;
      let last = performance.now();
      const step = (now) => {
        if (!alive) return;
        let dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (run.skip) dt = 0.05;
        const v = run.view; run.t += dt; v.t = run.t;
        const t = run.t;
        if (t < T_HEAT) { const k = t / T_HEAT; v.phase = 'heat'; v.nozzleT = 25 + (cfg.nozzle - 25) * k; v.bedT = 25 + (cfg.bed - 25) * k; v.status = `Heating… ${Math.round(v.nozzleT)}/${cfg.nozzle} °C`; v.toolX = CX; }
        else if (t < T_HEAT + T_LEVEL) { v.phase = 'level'; v.nozzleT = cfg.nozzle; v.bedT = cfg.bed; v.status = 'Auto bed levelling'; v.toolX = PLATE_X + 20 + ((t - T_HEAT) / T_LEVEL) * (PLATE_W - 40); }
        else {
          v.phase = 'print';
          const p = Math.min(1, (t - T_HEAT - T_LEVEL) / T_PRINT);           // job progress (height fraction the printer thinks it is at)
          const fail = sim.failAt;
          v.hpx = p * totalPx;
          v.partPx = fail == null ? v.hpx : Math.min(v.hpx, fail * totalPx);
          const row = model.shape(Math.min(0.999, v.partPx / totalPx));
          const l = CX + row[0] * PLATE_W, r = CX + row[1] * PLATE_W, ph = (t * 3.1) % 2;
          v.toolX = l + (ph < 1 ? ph : 2 - ph) * (r - l);
          v.status = `Printing ${Math.round(p * 100)} %`;
          const failing = fail != null && p >= fail;
          if (failing && sim.issues.find((i) => i.kind === 'fatal').spaghetti) {
            v.detached = fail < 0.3 && sim.issues.find((i) => i.kind === 'fatal').title.includes('came off');
            // grow the tangle at the nozzle, falling onto whatever is below
            const top = NOZZLE_Y + 2 + v.hpx - v.partPx;       // the top of what was printed (the bed keeps sinking)
            for (let k = 0; k < 3; k++) {
              if (!run.cur || r0() < 0.05) { run.cur = [[v.toolX, NOZZLE_Y]]; run.strands.push(run.cur); }
              const [px, py] = run.cur[run.cur.length - 1];
              const a = r0() * Math.PI * 2, len = 3 + r0() * 6;
              run.cur.push([Math.max(PLATE_X - 10, Math.min(PLATE_X + PLATE_W + 10, px * 0.85 + v.toolX * 0.15 + Math.cos(a) * len)), Math.min(top - 2, py + Math.sin(a) * len * 0.6 + 1.2)]);
            }
            // the tangle sags onto the part and spills over its sides
            for (const s of run.strands) for (const pt of s) pt[1] = Math.min(pt[1] + 0.35, top - 2 - ((pt[0] * 7) % 11));
            v.strands = run.strands;
            if (cfg.ai && run.aiAt == null) run.aiAt = t + 1.2;
            v.status = cfg.ai ? 'Something is wrong…' : `Printing ${Math.round(p * 100)} %`;
          } else if (failing) {
            v.status = 'Printing air…';
          }
          const done = p >= 1 || (run.aiAt != null && t >= run.aiAt);
          if (done) return finish();
        }
        draw();
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }
    function finish() {
      const { sim, view: v } = run;
      const titles = sim.issues.map((i) => i.title).join(' ');
      v.marks = { warp: /Warped/.test(titles), strings: /[Ss]tring|Wet/.test(titles) };
      v.banner = { success: ['Print complete', '#4fd08a'], flawed: ['Print complete, with problems', '#f2d95c'], spaghetti: ['Spaghetti! The printer kept going…', '#ff6b6b'], paused: ['AI camera: spaghetti detected · paused', '#ff6b6b'], failed: ['Print failed', '#ff6b6b'] }[sim.result];
      v.status = sim.result === 'paused' ? 'Paused' : sim.result === 'failed' ? 'Stopped' : 'Finished';
      st.lastView = { ...v, strands: v.strands ? v.strands.map((s) => s.map((p) => [...p])) : [] };
      st.prints++; if (sim.result === 'success') st.good++; if (sim.result === 'spaghetti' || sim.result === 'paused') st.spaghetti++;
      save();
      canvas.dataset.result = sim.result;
      run = null; printBtn.disabled = false; skipBtn.disabled = true;
      draw(); showReport(sim);
      if (sim.result === 'success' && st.good === 1) toast('🎉 First clean print!');
    }
    function showReport(sim) {
      const head = {
        success: ['✅ Clean print.', 'good'], flawed: ['⚠️ It finished, but look closely.', ''], spaghetti: ['🍝 Spaghetti.', 'bad'],
        paused: ['🍝 Spaghetti, caught early by the AI camera.', 'bad'], failed: ['⛔ The print failed.', 'bad'],
      }[sim.result];
      const icon = { fatal: '⛔', defect: '⚠️', tip: '💡' };
      fill(report, h('div', { 'data-result': sim.result },
        h('p', { class: head[1], style: 'font-weight:600;margin:0 0 4px' }, head[0]),
        h('p.dim', { style: 'font-size:12px;margin:0 0 8px' }, `About ${sim.minutes} min and ${sim.grams} g of filament for a full print.` +
          (sim.result === 'spaghetti' ? ` Roughly ${sim.wasted} g became spaghetti before the job ended.` : sim.result === 'paused' ? ` The camera paused it after a few layers: about ${sim.wasted} g wasted instead of ${Math.round(sim.grams * (1 - sim.failAt) * 1.2)} g.` : '')),
        ...sim.issues.map((i) => h('.card', { style: 'margin:6px 0;padding:8px 10px' },
          h('b', {}, `${icon[i.kind]} ${i.title}`), h('p', { style: 'margin:3px 0;font-size:13px' }, i.why), i.fix ? h('p.dim', { style: 'margin:0;font-size:12.5px' }, 'Fix: ' + i.fix) : null)),
        sim.result === 'paused' ? h('p.dim', { style: 'font-size:12px' }, 'The printer’s camera runs a small vision model that spots spaghetti: a robot-learning problem in miniature (collect images of failures, label them, train a detector).') : null,
        h('p.dim', { style: 'font-size:12px;margin-top:8px' }, `Your prints: ${st.prints} · clean ${st.good} · spaghetti ${st.spaghetti}`)));
    }

    renderSlots(); renderSettings();
    el.append(h('.mainc.pad', { style: 'gap:10px' },
      h('h2', {}, '🖨️ 3D Printer'),
      h('p.dim', { style: 'margin:0' }, 'A pretend enclosed printer with the limits of a Bambu Lab P2S: 256 mm cube, 300 °C nozzle, 110 °C bed, a four-spool feeder that can dry filament, and an AI camera. Load a spool, set it up, and print. Get it wrong and you get spaghetti, as in real life. (Simplified rules of thumb, not a physics simulation.)'),
      h('.row', { style: 'gap:16px;align-items:flex-start;flex-wrap:wrap' },
        h('div', { style: 'flex:1 1 320px;max-width:380px' }, canvas,
          h('.row', { style: 'gap:8px;margin-top:8px;flex-wrap:wrap' }, printBtn, skipBtn, resetBtn), report),
        h('div', { style: 'flex:1 1 320px;min-width:280px' },
          h('.card', {}, h('h3', { style: 'margin:0 0 6px' }, 'Filament'), slotsBox, activeBox),
          h('.card', { style: 'margin-top:10px' }, h('h3', { style: 'margin:0 0 6px' }, 'Slicer and printer setup'), settingsBox)))));
    draw();
    if (st.lastView && st.lastView.banner) canvas.dataset.result = '';
    return () => { alive = false; cancelAnimationFrame(raf); };
  },
};
