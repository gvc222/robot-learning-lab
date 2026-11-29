// Gamepad teleoperation: turn a browser Gamepad (standard mapping) into the same
// 3-axis action the keyboard produces. Pure functions, so they are unit-tested in Node.
//
//   left stick     move in the table plane (up = away from you, right = right)
//   right stick Y  up / down  (RT / LT also work: RT up, LT down)
//   A / ✕          toggle the gripper
//   X / □  or Start   record / save
//   B / ○          cancel
export const DEADZONE = 0.15;

// Ignore stick drift, then rescale so the output still reaches ±1 at full tilt.
export function deadzone(v, dz = DEADZONE) {
  const m = Math.abs(v);
  if (!Number.isFinite(v) || m <= dz) return 0;
  return Math.sign(v) * Math.min(1, (m - dz) / (1 - dz));
}

const pressed = (pad, i) => !!pad.buttons?.[i]?.pressed;
const trigger = (pad, i) => pad.buttons?.[i]?.value || 0;

// Returns the movement action plus which buttons were *just* pressed (edge-triggered
// against `prevButtons`, an array of booleans that the caller keeps between frames).
export function readPad(pad, prevButtons = []) {
  if (!pad) return null;
  const axes = pad.axes || [];
  const a = [
    deadzone(axes[1] || 0),                                  // left stick Y: up (negative) = away = -x
    deadzone(axes[0] || 0),                                  // left stick X: right = +y
    deadzone(-(axes[3] || 0)) + trigger(pad, 7) - trigger(pad, 6), // right stick up / RT up, LT down
  ].map((v) => Math.max(-1, Math.min(1, v)));
  const now = [0, 1, 2, 9].map((i) => pressed(pad, i));
  const edge = (k) => now[k] && !prevButtons[k];
  return {
    a,
    grip: edge(0),
    record: edge(2) || edge(3),
    cancel: edge(1),
    buttons: now,
  };
}

// The first connected gamepad, or null.
export function firstPad(nav = typeof navigator !== 'undefined' ? navigator : null) {
  const pads = nav?.getGamepads ? nav.getGamepads() : [];
  for (const p of pads || []) if (p && p.connected) return p;
  return null;
}
