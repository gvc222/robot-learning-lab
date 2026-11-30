import { deadzone, readPad, firstPad, DEADZONE } from '../js/gamepad.js';
let bad = 0;
const check = (name, ok, extra = '') => { console.log(ok ? '  ok  ' : '  FAIL', name, ok ? '' : extra); if (!ok) bad++; };
const btn = (n, on = {}) => Array.from({ length: n }, (_, i) => ({ pressed: !!on[i], value: on[i] === true ? 1 : on[i] || 0 }));
const pad = (axes, on = {}) => ({ connected: true, axes, buttons: btn(17, on) });

check('stick drift inside the deadzone is ignored', deadzone(0.1) === 0 && deadzone(-DEADZONE) === 0);
check('full tilt reaches exactly ±1', deadzone(1) === 1 && deadzone(-1) === -1);
check('deadzone output is continuous just outside the zone', deadzone(DEADZONE + 0.01) > 0 && deadzone(DEADZONE + 0.01) < 0.05);
check('NaN is treated as no input', deadzone(NaN) === 0);

let r = readPad(pad([0, -1, 0, 0]));
check('left stick up moves away from you (-x)', r.a[0] === -1 && r.a[1] === 0 && r.a[2] === 0, JSON.stringify(r.a));
r = readPad(pad([1, 0, 0, 0]));
check('left stick right moves right (+y)', r.a[1] === 1 && r.a[0] === 0);
r = readPad(pad([0, 0, 0, -1]));
check('right stick up raises the gripper (+z)', r.a[2] === 1);
r = readPad(pad([0, 0, 0, 0], { 7: 1 }));
check('right trigger raises, left trigger lowers', r.a[2] === 1 && readPad(pad([0, 0, 0, 0], { 6: 1 })).a[2] === -1);
r = readPad(pad([0, 0, 0, -1], { 7: 1 }));
check('combined up inputs are clamped to 1', r.a[2] === 1);
r = readPad(pad([0, 0, 0, 0]));
check('a resting pad gives zero movement', r.a.every((v) => v === 0));

// edge-triggered buttons: holding A must toggle once, not every frame
let prev = [];
r = readPad(pad([0, 0, 0, 0], { 0: true }), prev);
check('A press toggles the gripper once', r.grip === true);
prev = r.buttons;
r = readPad(pad([0, 0, 0, 0], { 0: true }), prev);
check('holding A does not toggle again', r.grip === false);
r = readPad(pad([0, 0, 0, 0]), r.buttons);
r = readPad(pad([0, 0, 0, 0], { 0: true }), r.buttons);
check('releasing then pressing A toggles again', r.grip === true);
check('X and Start both record, B cancels', readPad(pad([0, 0, 0, 0], { 2: true })).record && readPad(pad([0, 0, 0, 0], { 9: true })).record && readPad(pad([0, 0, 0, 0], { 1: true })).cancel);

check('no pad gives null', readPad(null) === null);
check('missing axes/buttons do not throw', readPad({ connected: true }).a.every((v) => v === 0));
check('firstPad skips empty and disconnected slots', firstPad({ getGamepads: () => [null, { connected: false }, pad([0, 0, 0, 0])] })?.connected === true);
check('firstPad returns null with no Gamepad API', firstPad({}) === null);
console.log(bad ? `${bad} failed` : 'all good');
process.exit(bad ? 1 : 0);
