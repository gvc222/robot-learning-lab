// Control Tower, advanced: computed-torque control and impedance control for the two-link arm of the Machine Shop.
// Pure Python, no numpy. Fills the two "planned" Control Tower lessons (MIT 2.12 ch 7 and 9, NYU 9).
import { ARM, GRAV_SOLUTION, MORE_MACH } from './lessons12.js';

const defined = (body) => `<div class="card" style="margin:8px 0"><b>Already defined for you</b>: ${body}</div>`;

export const COURSES_CTL = [
  { id: 'ctl2', title: 'Advanced control: computed torque and impedance', blurb: 'Use the arm model to make a robot behave like a simple system, or like a spring you can push on.' },
];

// The arm model from the Machine Shop (mass matrix, Coriolis, forward dynamics), as ready-made code.
const DYN = `def inv2(M):
    det = M[0][0] * M[1][1] - M[0][1] * M[1][0]
    return [[M[1][1] / det, -M[0][1] / det], [-M[1][0] / det, M[0][0] / det]]

` + MORE_MACH.find((l) => l.id === 'mech_dynamics').solution;

// The "real" arm: integrates the true equations of motion, holding the motor torque constant over each step.
const PLANT = `def plant_step(x, tau, dt, f_ext=(0.0, 0.0)):
    # x = [q1, q2, qd1, qd2]; f_ext is an outside force on the hand (N), turned into joint torques by J transpose
    J = jacobian(x[:2])
    t = [tau[j] + J[0][j] * f_ext[0] + J[1][j] * f_ext[1] for j in range(2)]
    def f(s):
        a = accel(s[:2], s[2:], t)
        return [s[2], s[3], a[0], a[1]]
    k1 = f(x)
    k2 = f([a + dt / 2 * b for a, b in zip(x, k1)])
    k3 = f([a + dt / 2 * b for a, b in zip(x, k2)])
    k4 = f([a + dt * b for a, b in zip(x, k3)])
    return [a + dt / 6 * (b + 2 * c + 2 * d + e) for a, b, c, d, e in zip(x, k1, k2, k3, k4)]
`;

export const MORE_CTL = [
  {
    id: 'ctl_computed', course: 'ctl2', title: 'Computed-torque control',
    text: `<p>A PD controller treats every joint as if it were alone, with a gain you tune by hand. But you just wrote the arm's equations of motion, <code>M(q)·q̈ + C(q,q̇)·q̇ + G(q) = τ</code>, and they say exactly which torque produces which acceleration. So choose the acceleration you want, and compute the torque that gives it. This is <b>computed-torque control</b> (also called inverse-dynamics control).</p>
<p>Pick the acceleration from the tracking error <code>e = q_des − q</code>:</p>
<p class="mono">a = q̈_des + kd·ė + kp·e</p>
<p>and command</p>
<p class="mono">τ = M(q)·a + C(q, q̇)·q̇ + G(q)</p>
<p>Plug that into the equations of motion and the arm's own dynamics cancel exactly: <code>q̈ = a</code>, so <code>ë + kd·ė + kp·e = 0</code>. Every joint now behaves like an independent, linear second-order system, in <b>every pose</b>, with the same gains: <code>kp = ωn²</code> and <code>kd = 2ωn</code> is critically damped with natural frequency ωn. A PD controller on a real arm cannot do that, because the inertia the gains act on changes by 4× between folded and stretched.</p>
<p>The catch: it is only as good as the model. Wrong masses, friction or a payload you did not model leave an error the cancellation does not remove (the quiz asks about this). That is why real systems add an integral term or an estimate of the error.</p>
${defined('the Machine Shop arm (<code>mass_matrix</code>, <code>coriolis</code>, <code>gravity_torques</code>, <code>accel</code>, <code>jacobian</code>, <code>fk</code>), <code>plant_step(x, tau, dt)</code> (the simulated real arm, state <code>x = [q1, q2, qd1, qd2]</code>), <code>traj(t)</code> (a swinging reference <code>(q, qd, qdd)</code>), <code>track(kp, kd)</code> (runs your controller on it for 3 s and returns the RMS error), and <code>settle(q_goal, kp, kd)</code> (starts 0.1 rad off the goal and returns the joint errors after 0.5 s).')}
<p><b>Your task</b>: write <code>computed_torque(q, qd, q_des, qd_des, qdd_des, kp, kd)</code> and return the two joint torques.</p>`,
    pre: ARM + GRAV_SOLUTION + '\n' + DYN + '\n' + PLANT + `
def traj(t):
    w = 4.0
    q = [0.6 + 0.5 * math.sin(w * t), 0.8 - 0.6 * math.sin(w * t + 0.5)]
    qd = [0.5 * w * math.cos(w * t), -0.6 * w * math.cos(w * t + 0.5)]
    qdd = [-0.5 * w * w * math.sin(w * t), 0.6 * w * w * math.sin(w * t + 0.5)]
    return q, qd, qdd

def track(kp, kd, T=3.0, dt=0.002):
    q0, qd0, _ = traj(0.0)
    x = list(q0) + list(qd0)
    se, n = 0.0, 0
    for k in range(int(T / dt)):
        t = k * dt
        qs, qds, qdds = traj(t)
        tau = computed_torque(x[:2], x[2:], qs, qds, qdds, kp, kd)
        x = plant_step(x, tau, dt)
        if t > 0.5:
            se += sum((qs[i] - x[i]) ** 2 for i in range(2))
            n += 1
    return math.sqrt(se / n)

def settle(q_goal, kp, kd, T=0.5, dt=0.002):
    x = [q_goal[0] + 0.1, q_goal[1] - 0.1, 0.0, 0.0]
    for _ in range(int(T / dt)):
        tau = computed_torque(x[:2], x[2:], q_goal, [0.0, 0.0], [0.0, 0.0], kp, kd)
        x = plant_step(x, tau, dt)
    return [abs(q_goal[i] - x[i]) for i in range(2)]
`,
    starter: `def computed_torque(q, qd, q_des, qd_des, qdd_des, kp, kd):
    e = [q_des[i] - q[i] for i in range(2)]
    ed = [qd_des[i] - qd[i] for i in range(2)]
    a = ...                    # the acceleration you want: qdd_des + kd * ed + kp * e (per joint)
    M = mass_matrix(q)
    c = coriolis(q, qd)
    g = gravity_torques(q)
    return [..., ...]          # M a + c + g
`,
    solution: `def computed_torque(q, qd, q_des, qd_des, qdd_des, kp, kd):
    e = [q_des[i] - q[i] for i in range(2)]
    ed = [qd_des[i] - qd[i] for i in range(2)]
    a = [qdd_des[i] + kd * ed[i] + kp * e[i] for i in range(2)]
    M = mass_matrix(q)
    c = coriolis(q, qd)
    g = gravity_torques(q)
    return [sum(M[i][j] * a[j] for j in range(2)) + c[i] + g[i] for i in range(2)]
`,
    hint: '<code>a = [qdd_des[i] + kd * ed[i] + kp * e[i] for i in range(2)]</code>, then each torque is the row of <code>M</code> times <code>a</code>, plus <code>c[i] + g[i]</code>: <code>sum(M[i][j] * a[j] for j in range(2)) + c[i] + g[i]</code>.',
    tests: [
      ['on target and still, it only holds the arm up', `q = [0.5, 0.9]\nt = computed_torque(q, [0.0, 0.0], q, [0.0, 0.0], [0.0, 0.0], 100.0, 20.0)\ng = gravity_torques(q)\nassert abs(t[0] - g[0]) < 1e-9 and abs(t[1] - g[1]) < 1e-9, "no error and no motion wanted: torque should equal gravity %r, got %r" % (g, t)`],
      ['a wanted acceleration costs mass times acceleration', `q = [0.5, 0.9]\nM = mass_matrix(q)\nt = computed_torque(q, [0.0, 0.0], q, [0.0, 0.0], [1.0, 2.0], 100.0, 20.0)\ng = gravity_torques(q)\nwant = [M[0][0] * 1.0 + M[0][1] * 2.0 + g[0], M[1][0] * 1.0 + M[1][1] * 2.0 + g[1]]\nassert abs(t[0] - want[0]) < 1e-9 and abs(t[1] - want[1]) < 1e-9, "expected %r, got %r" % (want, t)`],
      ['it cancels the Coriolis forces', `q = [0.5, 0.9]\nqd = [2.0, -3.0]\nt = computed_torque(q, qd, q, qd, [0.0, 0.0], 100.0, 20.0)\nc, g = coriolis(q, qd), gravity_torques(q)\nassert abs(t[0] - c[0] - g[0]) < 1e-9 and abs(t[1] - c[1] - g[1]) < 1e-9, "moving at the wanted speed with no error: torque should be C qd + G, got %r" % (t,)`],
      ['the same gains give the same response in every pose', `a = settle([0.3, 1.5], 100.0, 20.0)\nb = settle([0.9, 0.3], 100.0, 20.0)\nprint("error after 0.5 s from 0.1 rad off, folded pose:", [round(v, 4) for v in a], " stretched pose:", [round(v, 4) for v in b], " (a critically damped 10 rad/s system leaves 0.0040)")\nfor v in a + b:\n    assert 0.003 < v < 0.005, "critically damped with wn = 10 should leave about 0.004 rad after 0.5 s, got %.4f" % v`],
      ['it tracks a fast swinging reference', `err = track(400.0, 40.0)\nprint("RMS tracking error: %.4f rad" % err)\nassert err < 0.01, "RMS error %.4f rad, it should be below 0.01" % err`],
    ],
  },
  {
    id: 'ctl_impedance', course: 'ctl2', title: 'Impedance control: a spring you can push on',
    text: `<p>Computed torque makes the arm go to a position <i>no matter what</i>. That is exactly wrong when the hand touches something: the arm will crush a cup, fight a person guiding it, or break a plug it pushes into a socket slightly off. For contact you want the opposite: the robot should act like a <b>spring and a damper</b> attached to the target, so that being pushed gives a bounded, predictable force.</p>
<p><b>Impedance control</b> does that in the space where contact happens, the hand. Pretend a virtual spring of stiffness <code>K</code> (N/m) and a damper <code>D</code> (N·s/m) connect the hand to the target <code>x_des</code>:</p>
<p class="mono">F = K·(x_des − x) − D·v     (x = hand position, v = J·q̇)</p>
<p>Then turn the hand force into motor torques with the statics lesson's <code>τ = Jᵀ F</code>, and add gravity compensation so the arm's own weight does not sag the spring:</p>
<p class="mono">τ = Jᵀ F + G(q)</p>
<p>Now the arm behaves like a mass on a spring: push the hand with a force <code>F_ext</code> and it settles <code>F_ext / K</code> away from the target, no more. Pick a small <code>K</code> for something soft and safe (hand-guiding, wiping a table), a large one for precision. The damper <code>D</code> stops it from ringing. A rule of thumb for no overshoot: <code>D ≈ 2·√(K·m)</code>, with <code>m</code> the effective mass at the hand (about 0.3 kg for this arm).</p>
<p>Its cousin, <b>admittance control</b>, runs the other way round: measure the force with a sensor, and move the hand as a virtual mass-damper would. It fits stiff, position-controlled robots (most industrial arms, and most hobby servos). Impedance control fits robots whose joints can be commanded by torque.</p>
${defined('the arm, <code>fk</code>, <code>jacobian</code>, <code>gravity_torques</code>, <code>plant_step(x, tau, dt, f_ext)</code> (the simulated arm; <code>f_ext</code> is an outside force on the hand in N), and <code>hold(q0, K, D, F_ext, T=3.0)</code>, which runs your controller to hold the hand at its starting point while <code>F_ext</code> pushes on it, and returns <code>(how far the hand moved, final joint speeds)</code>.')}
<p><b>Your task</b>: write <code>impedance_torque(q, qd, x_des, K, D)</code>, returning the two joint torques. <code>x_des</code> is the target hand position <code>(x, y)</code>.</p>`,
    pre: ARM + GRAV_SOLUTION + '\n' + DYN + '\n' + PLANT + `
def hold(q0, K, D, F_ext, T=3.0, dt=0.002):
    x_des = fk(q0)
    x = list(q0) + [0.0, 0.0]
    for _ in range(int(T / dt)):
        tau = impedance_torque(x[:2], x[2:], x_des, K, D)
        x = plant_step(x, tau, dt, F_ext)
    p = fk(x[:2])
    return [p[0] - x_des[0], p[1] - x_des[1]], x[2:]
`,
    starter: `def impedance_torque(q, qd, x_des, K, D):
    J = jacobian(q)
    x = fk(q)
    v = [J[i][0] * qd[0] + J[i][1] * qd[1] for i in range(2)]      # hand velocity
    F = [..., ...]             # the virtual spring and damper: K * (x_des - x) - D * v, for x and y
    g = gravity_torques(q)
    return [..., ...]          # J transpose times F, plus gravity
`,
    solution: `def impedance_torque(q, qd, x_des, K, D):
    J = jacobian(q)
    x = fk(q)
    v = [J[i][0] * qd[0] + J[i][1] * qd[1] for i in range(2)]
    F = [K * (x_des[i] - x[i]) - D * v[i] for i in range(2)]
    g = gravity_torques(q)
    return [J[0][j] * F[0] + J[1][j] * F[1] + g[j] for j in range(2)]
`,
    hint: '<code>F = [K * (x_des[i] - x[i]) - D * v[i] for i in range(2)]</code>; the transpose picks column <code>j</code> of J: <code>J[0][j] * F[0] + J[1][j] * F[1] + g[j]</code>.',
    tests: [
      ['at the target and still, it only holds the arm up', `q = [0.6, 1.2]\nt = impedance_torque(q, [0.0, 0.0], fk(q), 300.0, 10.0)\ng = gravity_torques(q)\nassert abs(t[0] - g[0]) < 1e-9 and abs(t[1] - g[1]) < 1e-9, "torque should equal gravity %r, got %r" % (g, t)`],
      ['pulled off target, the spring pulls back', `q = [0.6, 1.2]\nx0 = fk(q)\nx_des = (x0[0] + 0.01, x0[1])\nt = impedance_torque(q, [0.0, 0.0], x_des, 300.0, 10.0)\ng, J = gravity_torques(q), jacobian(q)\nF = [300.0 * 0.01, 0.0]\nwant = [J[0][j] * F[0] + J[1][j] * F[1] + g[j] for j in range(2)]\nassert abs(t[0] - want[0]) < 1e-9 and abs(t[1] - want[1]) < 1e-9, "target 1 cm away should give a 3 N pull towards it: expected %r, got %r" % (want, t)`],
      ['the damper opposes motion', `q = [0.6, 1.2]\nJ = jacobian(q)\nqd = [1.0, 0.5]\nv = [J[0][0] * qd[0] + J[0][1] * qd[1], J[1][0] * qd[0] + J[1][1] * qd[1]]\nt = impedance_torque(q, qd, fk(q), 300.0, 10.0)\ng = gravity_torques(q)\nextra = [t[0] - g[0], t[1] - g[1]]\npower = extra[0] * qd[0] + extra[1] * qd[1]\nassert power < 0, "the damper should take energy out: the extra torque times the joint speed should be negative, got %.4f" % power\nassert abs(power + 10.0 * (v[0] ** 2 + v[1] ** 2)) < 1e-9, "its power should be -D |v|^2"`],
      ['a push moves the hand F / K and no more', `for K in (100.0, 400.0):\n    d, speed = hold([0.6, 1.2], K, 2 * (K * 0.3) ** 0.5, (0.0, -2.0))\n    print("K = %4.0f N/m, pushed down with 2 N: the hand moved %.2f cm (expected %.2f cm)" % (K, d[1] * 100, -200.0 / K))\n    assert abs(d[1] + 2.0 / K) < 0.05 * (2.0 / K), "should settle %.4f m below the target, got %.4f" % (2.0 / K, d[1])\n    assert abs(d[0]) < 1e-4, "a purely vertical push should not move the hand sideways"\n    assert abs(speed[0]) + abs(speed[1]) < 1e-3, "it should have come to rest"`],
      ['stiffer means less give', `soft, _ = hold([0.6, 1.2], 100.0, 11.0, (1.5, -1.0))\nstiff, _ = hold([0.6, 1.2], 1000.0, 35.0, (1.5, -1.0))\nn = lambda d: (d[0] ** 2 + d[1] ** 2) ** 0.5\nassert n(stiff) * 5 < n(soft), "10x the stiffness should give about a tenth of the give: %.4f m vs %.4f m" % (n(soft), n(stiff))`],
    ],
  },
  {
    id: 'ctl_real', course: 'ctl2', title: 'Choosing a controller', kind: 'quiz',
    text: `<p>You now have a whole ladder of controllers for the same arm, and a robot engineer's job is to pick the rung:</p>
<ul><li><b>PD with gravity compensation</b>: simple, forgiving of a bad model, but the response depends on the pose.</li><li><b>Computed torque</b>: uniform, fast tracking when the model is good; needs accurate mass, inertia and friction.</li><li><b>Impedance</b>: when the hand touches the world and you care how hard it pushes.</li><li><b>Optimal control / MPC</b> (the Optimization Foundry): when limits matter or the task needs planning ahead.</li><li><b>Learned policies</b> (the Imitation Island): when the task cannot be written as a cost or a trajectory, such as folding laundry. Most of them still output <i>targets</i> (joint angles, hand poses) for a low-level controller like the ones here to follow.</li></ul>
<p>In practice these layer: a policy at 10 Hz sends hand targets, an impedance or computed-torque loop at 500 Hz to 1 kHz turns them into motor torques, and the motor driver runs a current loop faster still.</p>`,
    quiz: [
      { q: 'Computed torque makes q̈ = a exactly. What does that need to be true?', options: ['The model (M, C, G) matches the real arm and the torque is applied as commanded', 'The gains are very large', 'The arm is never moving'], answer: 0 },
      { q: 'You add a 0.2 kg payload to the hand that the model does not know about. What happens to a computed-torque controller?', options: ['It leaves a tracking error, because the cancellation is no longer exact', 'Nothing, the feedback terms remove it completely', 'It becomes unstable at once'], answer: 0 },
      { q: 'You want a robot to wipe a table gently without pressing hard. Which fits best?', options: ['Impedance control with a low stiffness', 'Computed torque with high gains', 'Open-loop playback of a recorded trajectory'], answer: 0 },
      { q: 'In impedance control the hand is pushed with 4 N and K = 200 N/m. Where does it settle?', options: ['2 cm from the target', '4 cm from the target', '0.5 cm from the target'], answer: 0 },
      { q: 'Why does impedance control add the gravity term G(q) to the torque?', options: ['So the arm’s weight does not sag the virtual spring, and the hand rests at the target', 'To make the spring stiffer', 'It makes the damper work'], answer: 0 },
      { q: 'A hobby servo only accepts a target angle. Which idea fits it best?', options: ['Admittance control: measure the force and move the target like a virtual mass-damper', 'Computed torque, since it sets joint torques directly', 'Impedance control with torque commands'], answer: 0 },
    ],
  },
];
