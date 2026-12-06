// A pretend FDM printer (an enclosed CoreXY machine with the limits of a Bambu Lab P2S: 256 mm cube, 300 °C nozzle,
// 110 °C bed, a four-spool feeder with drying, an external spool holder, AI failure detection). Pure logic, no DOM:
// simulate(config) says what happens to a print and why. The rules are simplified rules of thumb, not physics, but
// every failure here is one that really happens.

export const BUILD_MM = 256, NOZZLE_MAX = 300, BED_MAX = 110;

// Typical ranges (rounded, from common filament datasheets). flow = max volumetric speed (mm³/s) through a 0.4 nozzle.
export const MATERIALS = {
  PLA: { name: 'PLA', nozzle: [190, 230], bed: [45, 65], fan: [60, 100], chamber: 'open', flow: 21, hygro: false, flex: false, abrasive: false, rec: { nozzle: 220, bed: 55, fan: 100, door: 'open' } },
  PETG: { name: 'PETG', nozzle: [230, 260], bed: [65, 80], fan: [20, 60], chamber: 'either', flow: 13, hygro: true, flex: false, abrasive: false, rec: { nozzle: 250, bed: 70, fan: 40, door: 'closed' } },
  ABS: { name: 'ABS', nozzle: [240, 280], bed: [90, 105], fan: [0, 40], chamber: 'closed', flow: 20, hygro: false, flex: false, abrasive: false, rec: { nozzle: 260, bed: 100, fan: 20, door: 'closed' } },
  TPU: { name: 'TPU 95A', nozzle: [210, 240], bed: [30, 60], fan: [50, 100], chamber: 'either', flow: 3.5, hygro: true, flex: true, abrasive: false, rec: { nozzle: 225, bed: 40, fan: 70, door: 'open' } },
  PACF: { name: 'PA-CF (nylon + carbon fibre)', nozzle: [260, 290], bed: [80, 100], fan: [0, 30], chamber: 'closed', flow: 8, hygro: true, flex: false, abrasive: true, rec: { nozzle: 280, bed: 100, fan: 0, door: 'closed' } },
};

// The shelf of spools you can load. wet: left out of the dry box for weeks.
export const SPOOLS = [
  { id: 'pla-white', mat: 'PLA', color: '#e9ecef', label: 'PLA white' },
  { id: 'pla-red', mat: 'PLA', color: '#e5484d', label: 'PLA red' },
  { id: 'petg-blue', mat: 'PETG', color: '#3d8bfd', label: 'PETG blue (left out for a month)', wet: true },
  { id: 'abs-black', mat: 'ABS', color: '#3a3f48', label: 'ABS black' },
  { id: 'tpu-orange', mat: 'TPU', color: '#ff9d3c', label: 'TPU orange (flexible)' },
  { id: 'pacf-grey', mat: 'PACF', color: '#6b7280', label: 'PA-CF grey (left out for a month)', wet: true },
];

// What you can print. shape(t) gives [left, right] of the silhouette at height fraction t, in fractions of the
// plate width centred on 0. overhang: height fraction where unsupported material starts. footprint: how big the
// first layer is (bigger warps more, sticks less per edge).
export const MODELS = {
  cube: { name: 'Calibration cube', height: 20, minutes: 14, grams: 7, footprint: 'small', support: false, overhang: null,
    shape: () => [-0.08, 0.08] },
  boat: { name: 'Benchmark boat', height: 48, minutes: 32, grams: 14, footprint: 'small', support: false, overhang: 0.35,
    shape: (t) => t < 0.45 ? [-0.2 + 0.06 * (0.45 - t), 0.2 + 0.07 * t] : t < 0.85 ? [-0.12, 0.08] : [-0.02, 0.03] },
  gripper: { name: 'SO-101 gripper jaw', height: 70, minutes: 95, grams: 38, footprint: 'large', support: true, overhang: 0.55,
    shape: (t) => t < 0.55 ? [-0.3, 0.12] : [-0.3, 0.34] },
  vase: { name: 'Tall vase', height: 150, minutes: 120, grams: 45, footprint: 'small', support: false, overhang: null, tall: true,
    shape: (t) => { const w = 0.09 + 0.05 * Math.sin(Math.PI * t * 1.5); return [-w, w]; } },
};

export const SPEEDS = { silent: 0.5, standard: 1.0, sport: 1.24, ludicrous: 1.66 };
export const PLATES = { textured: 'Textured PEI', smooth: 'Smooth PEI', supertack: 'Cool Plate SuperTack' };

export const DEFAULT_CONFIG = () => ({
  slots: [null, null, null, null], external: null, active: null,       // active: 0..3 or 'ext'
  nozzle: 220, bed: 55, fan: 100, speed: 'standard', layer: 0.2, nozzleSize: 0.4,
  plate: 'textured', glue: false, wiped: false, brim: false, door: 'closed', supports: false, ai: true,
  model: 'boat', dried: {},
});

export function activeSpool(cfg) {
  const id = cfg.active === 'ext' ? cfg.external : cfg.active == null ? null : cfg.slots[cfg.active];
  return id ? SPOOLS.find((s) => s.id === id) || null : null;
}

// Apply a filament's recommended settings, as the slicer preset would.
export function recommended(cfg) {
  const s = activeSpool(cfg);
  if (!s) return cfg;
  const r = MATERIALS[s.mat].rec;
  return { ...cfg, nozzle: r.nozzle, bed: r.bed, fan: r.fan, door: r.door };
}

// Problems that stop you pressing print at all (the printer or slicer would refuse).
export function precheck(cfg) {
  const s = activeSpool(cfg);
  if (!s) return 'Load a spool and pick which one to print with.';
  if (cfg.nozzle > NOZZLE_MAX || cfg.bed > BED_MAX) return 'That is beyond what this printer can heat to.';
  if (cfg.nozzle < 150) return 'The nozzle is cold: the extruder will refuse to push filament below 150 °C (cold-extrusion protection).';
  return null;
}

// What happens. Returns { result, failAt, issues, minutes, grams, wasted }.
// result: 'success' | 'flawed' | 'spaghetti' | 'paused' | 'failed' | 'refused'
// failAt: height fraction where a fatal problem starts (null if none).
// issues: [{ kind: 'fatal' | 'defect' | 'tip', at, title, why, fix }]
export function simulate(cfg) {
  const msg = precheck(cfg);
  if (msg) return { result: 'refused', failAt: null, issues: [{ kind: 'fatal', at: 0, title: 'Cannot start', why: msg, fix: '' }], minutes: 0, grams: 0, wasted: 0 };
  const spool = activeSpool(cfg), m = MATERIALS[spool.mat], model = MODELS[cfg.model];
  const issues = [];
  const add = (kind, at, title, why, fix) => issues.push({ kind, at, title, why, fix, spaghetti: false });
  const spag = (at, title, why, fix) => issues.push({ kind: 'fatal', at, title, why, fix, spaghetti: true });
  const wet = spool.wet && !cfg.dried[spool.id];
  const large = model.footprint === 'large';
  const closed = cfg.door === 'closed';

  // ── feeding and the hot end ──
  if (m.flex && cfg.active !== 'ext')
    add('fatal', 0.02, 'Flexible filament jammed in the feeder', 'TPU is soft: pushed through the long tubes and gears of the four-spool feeder it buckles and tangles.', 'Hang TPU on the external spool holder and feed it from there.');
  if (m.abrasive && cfg.nozzleSize < 0.4)
    add('fatal', 0.15, 'Carbon fibres clogged the 0.2 mm nozzle', 'Fibre-filled filament needs room: fibres bunch up in a tiny nozzle and block it.', 'Use a 0.4 mm (or bigger) hardened nozzle for CF filaments.');
  if (cfg.layer > 0.7 * cfg.nozzleSize + 1e-9)
    add('defect', 0.1, 'Layers too thick for the nozzle', `A ${cfg.layer} mm layer from a ${cfg.nozzleSize} mm nozzle squashes too little: layers barely bond and the part splits apart.`, `Keep the layer height under about 70 % of the nozzle size (${(0.7 * cfg.nozzleSize).toFixed(2)} mm here).`);
  if (cfg.nozzle < m.nozzle[0] - 15)
    add('fatal', 0.05, 'Nozzle too cold: the extruder skipped and the nozzle clogged', `${m.name} needs ${m.nozzle[0]}–${m.nozzle[1]} °C. At ${cfg.nozzle} °C it does not melt fast enough; the extruder gear grinds the filament and nothing comes out.`, `Set the nozzle to about ${m.rec.nozzle} °C.`);
  else if (cfg.nozzle < m.nozzle[0])
    add('defect', 0.2, 'Under-extrusion: weak, gappy walls', `${cfg.nozzle} °C is below ${m.name}'s range (${m.nozzle[0]}–${m.nozzle[1]} °C), so less plastic flows than the slicer asks for.`, `Raise the nozzle to about ${m.rec.nozzle} °C.`);
  if (cfg.nozzle > m.nozzle[1] + 15)
    add('defect', 0.3, 'Overheated: heavy stringing, blobs and discoloured plastic', `${cfg.nozzle} °C is far above ${m.name}'s range; it oozes while travelling and can start to degrade.`, `Lower the nozzle to about ${m.rec.nozzle} °C.`);
  else if (cfg.nozzle > m.nozzle[1])
    add('defect', 0.3, 'Stringing between parts of the model', `A little hotter than ${m.name} likes (${m.nozzle[0]}–${m.nozzle[1]} °C): it oozes during travel moves.`, `Lower the nozzle by 10–20 °C.`);
  if (wet)
    add('defect', 0.15, 'Wet filament: popping, bubbles, stringing and weak parts', `${m.name} soaks up moisture from the air. The water boils in the nozzle, leaving bubbles and a rough, brittle part.`, 'Dry the spool first (the feeder can dry it), and store it with desiccant.');

  // ── speed ──
  const demand = 0.8 * SPEEDS[cfg.speed];   // the slicer profile runs at about 80 % of the filament's max flow in Standard mode
  if (m.flex && SPEEDS[cfg.speed] > 1)
    add('fatal', 0.25, 'TPU buckled in the extruder at high speed', 'Flexible filament cannot be pushed fast: it squirms out of the drive gears instead of going into the nozzle.', 'Print TPU in Silent or Standard mode.');
  else if (demand > 1.15)
    add('defect', 0.2, 'Under-extrusion at high speed', `Ludicrous mode asks for more molten plastic per second than the hot end can melt for ${m.name}.`, 'Slow down (Standard or Sport), or raise the temperature a little.');
  if (model.tall && SPEEDS[cfg.speed] > 1.2)
    add('defect', 0.7, 'Wobble and ringing on the tall, thin model', 'Fast moves shake a tall, narrow part on the bed; the top layers wobble.', 'Print tall thin parts slower, or add a brim for a wider base.');

  // ── heat creep: PLA in a hot, closed box ──
  if (spool.mat === 'PLA' && closed && cfg.bed >= 55 && model.minutes >= 60)
    add('fatal', 0.55, 'Heat creep clogged the hot end', 'PLA softens around 60 °C. With the door closed and a hot bed, the chamber warms up over a long print; PLA softens above the melt zone, jams, and the nozzle starts printing air.', 'Open the door (or the top lid) for PLA, especially on long prints.');

  // ── first layer and adhesion ──
  let stick = 1.0;
  const why = [];
  if (cfg.bed < m.bed[0] - 10) { stick -= 0.55; why.push(`the bed (${cfg.bed} °C) is far too cold for ${m.name} (${m.bed[0]}–${m.bed[1]} °C)`); }
  else if (cfg.bed < m.bed[0]) { stick -= 0.25; why.push(`the bed is a bit cold for ${m.name}`); }
  if (!cfg.wiped) { stick -= 0.3; why.push('fingerprint oil on the plate'); }
  if (cfg.plate === 'supertack' && cfg.bed > 70) { stick -= 0.2; why.push('the Cool Plate is meant for low bed temperatures'); }
  if (!closed && m.chamber === 'closed') { stick -= large ? 0.45 : 0.25; why.push(`${m.name} shrinks as it cools, and with the door open a draft cools it unevenly`); }
  if (m.fan[1] < 50 && cfg.fan > m.fan[1] + 20) { stick -= 0.2; why.push(`the part fan (${cfg.fan} %) cools ${m.name} too fast`); }
  if (large) { stick -= 0.15; why.push('a large footprint pulls harder at its corners'); }
  if (cfg.brim) stick += 0.2;
  if (cfg.glue) stick += 0.1;
  if (stick < 0.35)
    spag(large ? 0.2 : 0.08, 'The part came off the plate: spaghetti', `It lost grip because ${why.join(', ')}. Once loose, the nozzle drags it around and everything after is extruded into thin air.`, fixAdhesion(m, cfg));
  else if (stick < 0.6 && large && !closed && m.chamber === 'closed')
    spag(0.35, 'A warped corner was knocked loose: spaghetti', `The corners curled up because ${why.join(', ')}. A curled corner sticks up into the nozzle's path; the nozzle hits it and knocks the whole part off the plate.`, fixAdhesion(m, cfg));
  else if (stick < 0.6)
    add('defect', 0.15, 'Warped corners', `The corners lifted because ${why.join(', ')}.`, fixAdhesion(m, cfg));
  if (cfg.bed > m.bed[1] + 10)
    add('defect', 0.02, 'Elephant’s foot', `A bed at ${cfg.bed} °C keeps the first layers soft, so they bulge out under the weight above.`, `Lower the bed to about ${m.rec.bed} °C.`);
  if (cfg.plate === 'smooth' && spool.mat === 'PETG' && !cfg.glue)
    add('defect', 0.0, 'PETG welded itself to the smooth plate', 'PETG sticks to smooth PEI so well that removing the part can tear chunks out of the plate.', 'Use glue stick as a release layer, or the textured plate.');
  if (spool.mat === 'ABS' && cfg.fan > 50)
    add('defect', 0.45, 'Layers split apart', 'Strong cooling makes each ABS layer too cold to fuse with the next one.', 'Use 0–30 % fan for ABS.');

  // ── overhangs ──
  if (model.overhang != null && model.support && !cfg.supports)
    spag(model.overhang, 'Printing in mid-air: spaghetti at the overhang', `The ${model.name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())} has a part that sticks out over nothing. Without supports the first lines there have nothing to land on, droop, and pile up as a tangle.`, 'Turn on supports (tree supports are easy to remove).');
  else if (model.overhang != null && cfg.fan < m.fan[0])
    add('defect', model.overhang, 'Droopy, curled overhangs', `Overhangs need the part fan to freeze each line quickly; ${cfg.fan} % is not enough for ${m.name}.`, `Raise the part fan to about ${m.rec.fan} %.`);

  if (!cfg.wiped && stick >= 0.6) add('tip', 0, 'Wipe the plate with isopropyl alcohol', 'Fingerprints are the most common cause of first-layer failures.', 'Wipe it before important prints.');

  issues.sort((a, b) => a.at - b.at || (b.spaghetti === true) - (a.spaghetti === true));
  const fatal = issues.find((i) => i.kind === 'fatal');
  const minutes = Math.round(model.minutes * (0.2 / cfg.layer) / Math.max(0.6, Math.min(SPEEDS[cfg.speed], 1.5)));
  let result = fatal ? (fatal.spaghetti ? 'spaghetti' : 'failed') : issues.some((i) => i.kind === 'defect') ? 'flawed' : 'success';
  if (result === 'spaghetti' && cfg.ai) result = 'paused';
  const failAt = fatal ? fatal.at : null;
  // Spaghetti keeps going (and wasting) until the AI camera notices or the job ends.
  const wasted = result === 'spaghetti' ? Math.round(model.grams * (1 - failAt) * 1.2) : result === 'paused' ? Math.round(model.grams * 0.05) : 0;
  return { result, failAt, issues, minutes, grams: model.grams, wasted };
}

function fixAdhesion(m, cfg) {
  const f = [];
  if (!cfg.wiped) f.push('wipe the plate with isopropyl alcohol');
  if (cfg.bed < m.bed[0]) f.push(`set the bed to about ${m.rec.bed} °C`);
  if (m.chamber === 'closed' && cfg.door !== 'closed') f.push('close the door so the chamber stays warm');
  if (m.fan[1] < 50 && cfg.fan > m.fan[1]) f.push(`turn the part fan down to ${m.rec.fan} %`);
  if (!cfg.brim) f.push('add a brim');
  if (!cfg.glue) f.push('a thin layer of glue stick helps');
  return f.length ? f[0][0].toUpperCase() + f.join('; ').slice(1) + '.' : 'Check the bed temperature and plate.';
}
