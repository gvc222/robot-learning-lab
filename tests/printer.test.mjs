import { simulate, recommended, precheck, DEFAULT_CONFIG, MODELS } from '../js/printer_sim.js';
let bad = 0;
const check = (name, ok, extra = '') => { console.log(ok ? '  ok  ' : '  FAIL', name, ok ? '' : extra); if (!ok) bad++; };
const base = (over = {}) => {
  let c = DEFAULT_CONFIG();
  c.slots[0] = 'pla-white'; c.active = 0; c.wiped = true;
  c = recommended(c);
  return { ...c, ...over };
};
const titles = (r) => r.issues.map((i) => i.title).join(' | ');

check('nothing loaded: the printer refuses', precheck(DEFAULT_CONFIG()) !== null && simulate(DEFAULT_CONFIG()).result === 'refused');
let r = simulate(base());
check('recommended PLA settings, clean plate: a clean print', r.result === 'success', titles(r));
for (const id of Object.keys(MODELS)) {
  const cfg = base({ model: id, supports: MODELS[id].support });
  r = simulate(cfg);
  check(`recommended settings print the ${id} cleanly`, r.result === 'success', titles(r));
}
r = simulate(base({ bed: 25, wiped: false, ai: false }));
check('cold bed and a greasy plate: spaghetti', r.result === 'spaghetti' && r.failAt < 0.2 && r.wasted > 0, titles(r));
r = simulate(base({ bed: 25, wiped: false, ai: true }));
check('the AI camera pauses it and saves filament', r.result === 'paused' && r.wasted < simulate(base({ bed: 25, wiped: false, ai: false })).wasted);
r = simulate(base({ model: 'gripper', supports: false, ai: false }));
check('an overhang without supports: spaghetti at the overhang', r.result === 'spaghetti' && Math.abs(r.failAt - MODELS.gripper.overhang) < 1e-9, titles(r));
r = simulate(base({ model: 'gripper', supports: true, door: 'closed', bed: 60 }));
check('long PLA print in a closed hot box: heat creep clog', r.result === 'failed' && /Heat creep/.test(titles(r)), titles(r));

let c = DEFAULT_CONFIG(); c.slots[1] = 'abs-black'; c.active = 1; c.wiped = true; c = recommended(c);
check('ABS with its recommended settings prints', simulate(c).result === 'success', titles(simulate(c)));
r = simulate({ ...c, door: 'open', model: 'gripper', supports: true, ai: false });
check('ABS, big part, door open: it warps off the plate', r.result === 'spaghetti', titles(r));

c = DEFAULT_CONFIG(); c.slots[2] = 'tpu-orange'; c.active = 2; c.wiped = true; c = recommended(c);
r = simulate(c);
check('TPU through the four-spool feeder jams', r.result === 'failed' && /feeder/.test(titles(r)), titles(r));
c = { ...c, slots: [null, null, null, null], external: 'tpu-orange', active: 'ext' };
check('TPU on the external holder prints', simulate(c).result === 'success', titles(simulate(c)));
check('TPU at Sport speed buckles', simulate({ ...c, speed: 'sport' }).result === 'failed');

c = DEFAULT_CONFIG(); c.slots[0] = 'petg-blue'; c.active = 0; c.wiped = true; c = recommended(c);
r = simulate(c);
check('wet PETG prints, but badly', r.result === 'flawed' && /Wet filament/.test(titles(r)), titles(r));
check('dried PETG prints cleanly', simulate({ ...c, dried: { 'petg-blue': true } }).result === 'success', titles(simulate({ ...c, dried: { 'petg-blue': true } })));

c = DEFAULT_CONFIG(); c.slots[3] = 'pacf-grey'; c.active = 3; c.wiped = true; c = recommended(c); c.dried = { 'pacf-grey': true };
check('PA-CF, dried, 0.4 nozzle: fine', simulate(c).result === 'success', titles(simulate(c)));
check('PA-CF in a 0.2 nozzle clogs', simulate({ ...c, nozzleSize: 0.2, layer: 0.12 }).result === 'failed');
check('a 0.28 layer on a 0.2 nozzle is flagged', /too thick/.test(titles(simulate(base({ nozzleSize: 0.2, layer: 0.28 })))));
check('a cold nozzle clogs', simulate(base({ nozzle: 170 })).result === 'failed');
check('a too-hot nozzle strings', simulate(base({ nozzle: 240 })).result === 'flawed');
check('Ludicrous speed under-extrudes', /Under-extrusion at high speed/.test(titles(simulate(base({ speed: 'ludicrous' })))));
check('no fan on the boat: droopy overhangs', /overhangs/.test(titles(simulate(base({ fan: 0 })))));
check('the issues are in print order', (() => { const is = simulate(base({ bed: 25, wiped: false, nozzle: 240, fan: 0 })).issues; return is.every((x, i) => !i || is[i - 1].at <= x.at); })());

if (bad) { console.log(bad + ' failed'); process.exit(1); } else console.log('all good');
