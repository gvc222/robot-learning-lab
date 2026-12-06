// Machine Shop course: motors and gears, backlash, statics (joint torques), and the equations of motion of a
// two-link arm. Pure Python, no numpy. Fills the Machine Shop zone (MIT 2.12 ch 2, 3, 6, 7; NYU 8).
// Every lesson is checked against something independent: a number you can compute by hand, a numerical
// derivative, virtual work, or conservation of energy.
const defined = (body) => `<div class="card" style="margin:8px 0"><b>Already defined for you</b>: ${body}</div>`;

export const COURSES_MACH = [
  { id: 'machine', title: 'Machine shop: motors, statics, dynamics', blurb: 'Why a real arm sags and what the motor needs: gear ratios, backlash, joint torques from a force, and the equations of motion.' },
];

// A planar two-link arm, with rough SO-101-like numbers (link lengths from the kinematics lessons; masses are round
// numbers for the exercise, not measurements).
export const ARM = `import math
L1, L2 = 0.116, 0.135        # link lengths (m)
M1, M2 = 0.20, 0.15          # link masses (kg), centre of mass in the middle of each link
LC1, LC2 = L1 / 2, L2 / 2
I1, I2 = M1 * L1 ** 2 / 12, M2 * L2 ** 2 / 12    # inertia of a uniform rod about its centre
GRAV = 9.81

def fk(q):
    # q = [shoulder, elbow], measured from the horizontal; returns the hand position (x, y)
    return (L1 * math.cos(q[0]) + L2 * math.cos(q[0] + q[1]), L1 * math.sin(q[0]) + L2 * math.sin(q[0] + q[1]))

def jacobian(q):
    s1, c1 = math.sin(q[0]), math.cos(q[0])
    s12, c12 = math.sin(q[0] + q[1]), math.cos(q[0] + q[1])
    return [[-L1 * s1 - L2 * s12, -L2 * s12], [L1 * c1 + L2 * c12, L2 * c12]]

def potential(q):
    # gravitational potential energy of both links
    return GRAV * (M1 * LC1 * math.sin(q[0]) + M2 * (L1 * math.sin(q[0]) + LC2 * math.sin(q[0] + q[1])))
`;
export const GRAV_SOLUTION = `def gravity_torques(q):
    c1, c12 = math.cos(q[0]), math.cos(q[0] + q[1])
    return [GRAV * ((M1 * LC1 + M2 * L1) * c1 + M2 * LC2 * c12), GRAV * M2 * LC2 * c12]
`;

export const MORE_MACH = [
  {
    id: 'mech_motors', course: 'machine', title: 'Motors and gear ratios',
    text: `<p>A small DC motor spins fast and pushes weakly. A robot joint needs the opposite: slow and strong. A <b>gearbox</b> with ratio <code>N</code> trades one for the other: the output turns <code>N</code> times slower with <code>N</code> times the torque, minus some loss (efficiency <code>η</code>).</p>
<p class="mono">output torque = N · η · motor torque     output speed = motor speed / N</p>
<p>The motor's own torque is not constant. A DC motor makes its full <b>stall torque</b> when it is held still and none at its <b>free speed</b>, with a straight line in between: <code>τ(ω) = stall · (1 − ω / ω_free)</code>. So if you ask the joint to move at speed <code>w_out</code>, the motor has to turn at <code>N · w_out</code>, and the faster that is, the less torque is left.</p>
<p>That makes the choice of <code>N</code> a trade-off. Too small, and you never get enough torque. Too large, and the motor is already near its free speed at the speed you want, so it has nothing left to push with. There is a best ratio for each target speed, and in the last test you will find it by looking, then see it equals <code>ω_free / (2 · w_out)</code>.</p>
<p>One more cost of gearing: inertia. The motor's rotor feels the load's inertia divided by <code>N²</code>, which is why a high ratio makes a heavy arm feel light to the motor (and why it is hard to back-drive).</p>
<p><b>Your task</b></p><ol><li><code>motor_torque(w, stall, w_free)</code>: the straight line, never below 0.</li><li><code>output_torque(N, w_out, stall, w_free, eff)</code>: torque at the gearbox output while it turns at <code>w_out</code>.</li><li><code>best_ratio(w_out, stall, w_free, eff, n_max=500)</code>: the whole number <code>N</code> from 1 to <code>n_max</code> that gives the most output torque.</li><li><code>reflected_inertia(J_motor, J_load, N)</code>: what the motor feels.</li></ol>
<p>The numbers in the tests are illustrative: a small motor with 0.1 N·m of stall torque and 600 rad/s free speed, 80 % efficient.</p>`,
    pre: '',
    starter: `def motor_torque(w, stall, w_free):
    return ...                # stall * (1 - w / w_free), but never below 0

def output_torque(N, w_out, stall, w_free, eff):
    w_motor = ...             # the motor turns N times faster than the output
    return ...                # N * eff * the motor's torque at that speed

def best_ratio(w_out, stall, w_free, eff, n_max=500):
    best_N, best_tau = 1, -1.0
    for N in range(1, n_max + 1):
        tau = ...
        if tau > best_tau:
            best_N, best_tau = N, tau
    return best_N

def reflected_inertia(J_motor, J_load, N):
    return ...                # the load's inertia counts 1 / N**2
`,
    solution: `def motor_torque(w, stall, w_free):
    return max(0.0, stall * (1 - w / w_free))

def output_torque(N, w_out, stall, w_free, eff):
    w_motor = N * w_out
    return N * eff * motor_torque(w_motor, stall, w_free)

def best_ratio(w_out, stall, w_free, eff, n_max=500):
    best_N, best_tau = 1, -1.0
    for N in range(1, n_max + 1):
        tau = output_torque(N, w_out, stall, w_free, eff)
        if tau > best_tau:
            best_N, best_tau = N, tau
    return best_N

def reflected_inertia(J_motor, J_load, N):
    return J_motor + J_load / N ** 2
`,
    hint: '<code>max(0.0, stall * (1 - w / w_free))</code>. The motor speed is <code>N * w_out</code>. In <code>best_ratio</code> call your own <code>output_torque</code>. The motor feels <code>J_motor + J_load / N ** 2</code>.',
    tests: [
      ['the motor torque falls in a straight line', `assert abs(motor_torque(0, 0.1, 600) - 0.1) < 1e-9, "at standstill it should be the stall torque"\nassert abs(motor_torque(300, 0.1, 600) - 0.05) < 1e-9, "halfway to free speed it should be half"\nassert motor_torque(600, 0.1, 600) == 0 and motor_torque(900, 0.1, 600) == 0, "at and beyond free speed there is no torque (never negative)"`],
      ['gears multiply torque (and cost some)', `t = output_torque(10, 5, 0.1, 600, 0.8)\nassert abs(t - 0.73333) < 1e-4, "N = 10 at 5 rad/s: the motor turns at 50 rad/s and makes 0.0917 N·m, times 10 times 0.8 is 0.733, got %.4f" % t\nassert abs(output_torque(10, 0, 0.1, 600, 0.8) - 0.8) < 1e-9, "at standstill: N · eff · stall = 0.8"`],
      ['the best ratio is a compromise', `n = best_ratio(5, 0.1, 600, 0.8)\nprint("best ratio at 5 rad/s:", n, " torque:", round(output_torque(n, 5, 0.1, 600, 0.8), 3), "N·m (N = 10 gives", round(output_torque(10, 5, 0.1, 600, 0.8), 3), ", N = 200 gives", round(output_torque(200, 5, 0.1, 600, 0.8), 3), ")")\nassert output_torque(n, 5, 0.1, 600, 0.8) > output_torque(10, 5, 0.1, 600, 0.8), "it should beat N = 10"\nassert output_torque(n, 5, 0.1, 600, 0.8) > output_torque(200, 5, 0.1, 600, 0.8), "and N = 200, where the motor is spinning past its free speed"`],
      ['it equals free speed / (2 · output speed)', `for w_out in (2, 5, 10):\n    n = best_ratio(w_out, 0.1, 600, 0.8)\n    want = 600 / (2 * w_out)\n    assert abs(n - want) <= 1, "at %d rad/s the best ratio should be about %.0f, got %d" % (w_out, want, n)\nassert best_ratio(10, 0.1, 600, 0.8) < best_ratio(5, 0.1, 600, 0.8), "a faster joint wants a lower ratio"`],
      ['the motor feels the load divided by N squared', `assert abs(reflected_inertia(1e-5, 0.04, 100) - (1e-5 + 4e-6)) < 1e-12, "got %r" % reflected_inertia(1e-5, 0.04, 100)\nassert reflected_inertia(1e-5, 0.04, 200) < reflected_inertia(1e-5, 0.04, 100)`],
    ],
  },
  {
    id: 'mech_mechanisms', course: 'machine', title: 'Gear trains and backlash',
    text: `<p>One gearbox stage rarely gives enough ratio, so robots chain them. Each <b>stage</b> is a small gear (the driver, <code>d</code> teeth) turning a bigger one (the driven, <code>D</code> teeth) and multiplies the ratio by <code>D / d</code>. Two stages of 4:1 and 3:1 give 12:1. Every external mesh also <b>reverses the direction</b> of rotation, so an odd number of stages flips it.</p>
<p>The price of every mesh is <b>backlash</b>: a little slack between the teeth, so that when the input reverses, the output sits still until the slack is taken up. Picture pushing a gear one way, then the other: the output only follows once the input has moved <code>play</code> backward. The consequence for a robot: when a joint approaches a position from the other side it ends up short by about half the play, and a position controller sees the error but cannot fix it, because the motor encoder says it has arrived.</p>
<p>The standard model is a dead zone: keep the output <code>y</code>; if the input is more than <code>play / 2</code> ahead of <code>y</code>, the output is dragged to <code>x − play / 2</code>; if it is more than <code>play / 2</code> behind, to <code>x + play / 2</code>; otherwise it does not move at all.</p>
<p>This is why precise robot arms use low-backlash drives (harmonic drives, cycloidal reducers) or measure the <i>output</i> angle, and why cheap hobby servos wobble when you push on them.</p>
<p><b>Your task</b></p><ol><li><code>train_ratio(stages)</code> for a list of <code>(driver_teeth, driven_teeth)</code>: return <code>(ratio, direction)</code>, where <code>ratio</code> is input turns per output turn and <code>direction</code> is <code>+1</code> if the output turns the same way as the input, <code>-1</code> if opposite.</li><li><code>backlash(xs, play)</code>: given the list of input positions, return the list of output positions. The output starts where the input starts.</li></ol>`,
    pre: '',
    starter: `def train_ratio(stages):
    ratio = 1.0
    for driver, driven in stages:
        ratio *= ...                 # each stage multiplies by driven / driver
    direction = ...                  # every stage reverses the direction: (-1) ** number of stages
    return ratio, direction

def backlash(xs, play):
    y = xs[0]
    out = []
    for x in xs:
        if x - y > play / 2:
            y = ...                  # dragged along from behind
        elif y - x > play / 2:
            y = ...                  # dragged along from the other side
        out.append(y)
    return out
`,
    solution: `def train_ratio(stages):
    ratio = 1.0
    for driver, driven in stages:
        ratio *= driven / driver
    direction = (-1) ** len(stages)
    return ratio, direction

def backlash(xs, play):
    y = xs[0]
    out = []
    for x in xs:
        if x - y > play / 2:
            y = x - play / 2
        elif y - x > play / 2:
            y = x + play / 2
        out.append(y)
    return out
`,
    hint: 'A stage multiplies by <code>driven / driver</code>. The direction is <code>(-1) ** len(stages)</code>. When the input pulls ahead the output sits half a play behind it: <code>y = x - play / 2</code>; from the other side <code>y = x + play / 2</code>.',
    tests: [
      ['ratios multiply', `r, d = train_ratio([(10, 40), (12, 36)])\nassert abs(r - 12) < 1e-9, "4 x 3 should be 12, got %r" % r`],
      ['each stage flips the direction', `assert train_ratio([(10, 40)])[1] == -1, "one stage reverses the direction"\nassert train_ratio([(10, 40), (12, 36)])[1] == 1, "two stages restore it"\nassert train_ratio([])[0] == 1.0 and train_ratio([])[1] == 1, "no stages: direct drive"`],
      ['inside the play, the output does not move', `ys = backlash([0.0, 0.1, 0.2, 0.3, 0.4, 0.5], 1.0)\nassert all(abs(v) < 1e-9 for v in ys), "the input moved less than half the play (0.5), the output should stay at 0, got %r" % ys`],
      ['going up, the output trails half the play behind', `xs = [i * 0.1 for i in range(21)]\nys = backlash(xs, 0.4)\nassert abs(ys[-1] - 1.8) < 1e-9, "after moving up to 2.0 with play 0.4 the output should be at 1.8, got %r" % ys[-1]`],
      ['after reversing, it stops short on the other side', `up = [i * 0.1 for i in range(21)]\nxs = up + up[::-1]\nys = backlash(xs, 0.4)\nprint("the input comes back to", xs[-1], "but the output is at", round(ys[-1], 3), "(up there it was at", round(ys[20], 3), ")")\nassert abs(ys[-1] - 0.2) < 1e-9, "coming back to 0 the output should be 0.2 (half the play) above it, got %r" % ys[-1]\nassert abs(ys[20] - ys[-1] - 1.6) < 1e-9, "from top to bottom the output travels 2.0 minus the full play"`],
    ],
  },
  {
    id: 'mech_statics', course: 'machine', title: 'Statics: joint torques from a force',
    text: `<p><b>Statics</b> asks: the arm is not moving; what torque must each motor supply? Two things load the joints: a force on the hand (pushing on a table, holding a payload) and the arm's own weight.</p>
<p><b>A force on the hand.</b> You already know the Jacobian maps joint speeds to hand velocity: <code>v = J·q̇</code>. By conservation of power (virtual work), the power the hand force <code>F</code> receives, <code>F·v</code>, equals the power the joints put in, <code>τ·q̇</code>. So <code>τ·q̇ = F·(J q̇)</code> for every <code>q̇</code>, which gives the lovely result</p>
<p class="mono">τ = Jᵀ F</p>
<p>The <b>transpose</b> of the Jacobian turns hand forces into joint torques. Fully stretched out horizontally and pushing down 1 N, the shoulder carries the whole arm length as a lever (<code>(L1 + L2) · 1 N·m</code> per N), the elbow only the forearm.</p>
<p><b>Gravity.</b> Each link's weight acts at its centre of mass. A joint's gravity torque is how fast the potential energy changes with that joint angle, <code>∂U/∂q</code>. For this arm that works out to</p>
<p class="mono">τ₁ = g((m₁l_c1 + m₂L₁)·cos q₁ + m₂l_c2·cos(q₁+q₂))<br>τ₂ = g·m₂l_c2·cos(q₁+q₂)</p>
<p>Notice it is biggest when the arm is horizontal (cosine = 1) and zero when it points straight up. That is the sag you see when a servo's torque is turned off, and what the “gravity feed-forward” term in the control lessons cancels.</p>
${defined('the SO-101-like numbers <code>L1</code>, <code>L2</code>, <code>M1</code>, <code>M2</code>, <code>LC1</code>, <code>LC2</code>, <code>GRAV</code> and <code>fk(q)</code>, <code>jacobian(q)</code> (2×2: rows are hand x and y, columns the two joints), and <code>potential(q)</code>, the weight energy. Angles are measured from the horizontal.')}
<p><b>Your task</b></p><ol><li><code>joint_torques(q, F)</code>: <code>Jᵀ F</code> as <code>[τ1, τ2]</code>.</li><li><code>gravity_torques(q)</code>: the torques that hold the arm up against its own weight.</li><li><code>hold_torques(q, F_ext)</code>: what the motors must supply to keep the hand still while the world pushes on it with force <code>F_ext</code> (the weight of a payload is <code>[0, −m·g]</code>). In equilibrium, <code>τ_motor + Jᵀ F_ext = gravity_torques</code>.</li></ol>`,
    pre: ARM,
    starter: `def joint_torques(q, F):
    J = jacobian(q)
    return [..., ...]            # tau[j] = sum over i of J[i][j] * F[i]   (the transpose)

def gravity_torques(q):
    c1, c12 = math.cos(q[0]), math.cos(q[0] + q[1])
    tau1 = ...                   # GRAV * ((M1*LC1 + M2*L1) * c1 + M2*LC2 * c12)
    tau2 = ...                   # GRAV * M2 * LC2 * c12
    return [tau1, tau2]

def hold_torques(q, F_ext):
    g = gravity_torques(q)
    t = joint_torques(q, F_ext)
    return [..., ...]            # gravity minus the torque the world's force makes
`,
    solution: `def joint_torques(q, F):
    J = jacobian(q)
    return [sum(J[i][j] * F[i] for i in range(2)) for j in range(2)]

def gravity_torques(q):
    c1, c12 = math.cos(q[0]), math.cos(q[0] + q[1])
    tau1 = GRAV * ((M1 * LC1 + M2 * L1) * c1 + M2 * LC2 * c12)
    tau2 = GRAV * M2 * LC2 * c12
    return [tau1, tau2]

def hold_torques(q, F_ext):
    g = gravity_torques(q)
    t = joint_torques(q, F_ext)
    return [g[0] - t[0], g[1] - t[1]]
`,
    hint: 'For the transpose, column <code>j</code> of J dotted with F: <code>sum(J[i][j] * F[i] for i in range(2))</code>. For holding: <code>g[k] - t[k]</code>.',
    tests: [
      ['pushing down at full stretch', `t = joint_torques([0.0, 0.0], [0.0, -1.0])\nassert abs(t[0] + (L1 + L2)) < 1e-9 and abs(t[1] + L2) < 1e-9, "arm straight out, 1 N down: shoulder %.3f, elbow %.3f, expected %.3f and %.3f" % (t[0], t[1], -(L1 + L2), -L2)`],
      ['virtual work: joint power equals hand power', `q, qd, F = [0.4, 0.9], [0.7, -1.1], [0.8, -0.3]\neps = 1e-6\np0, p1 = fk(q), fk([q[0] + eps * qd[0], q[1] + eps * qd[1]])\nv = [(p1[0] - p0[0]) / eps, (p1[1] - p0[1]) / eps]\nt = joint_torques(q, F)\nlhs = t[0] * qd[0] + t[1] * qd[1]\nrhs = F[0] * v[0] + F[1] * v[1]\nassert abs(lhs - rhs) < 1e-5, "tau . qdot = %.6f but F . v = %.6f" % (lhs, rhs)`],
      ['gravity torque is the slope of the potential energy', `for q in ([0.0, 0.0], [0.5, 1.0], [1.2, -0.7], [-0.4, 0.3]):\n    g = gravity_torques(q)\n    for i in range(2):\n        qp, qm = list(q), list(q)\n        qp[i] += 1e-6; qm[i] -= 1e-6\n        num = (potential(qp) - potential(qm)) / 2e-6\n        assert abs(g[i] - num) < 1e-6, "at %r, joint %d: slope of the energy is %.5f, you have %.5f" % (q, i, num, g[i])`],
      ['pointing straight up costs nothing, straight out costs most', `up = gravity_torques([math.pi / 2, 0.0])\nout = gravity_torques([0.0, 0.0])\nassert abs(up[0]) < 1e-9 and abs(up[1]) < 1e-9, "upright the weight is carried by the structure, got %r" % up\nassert out[0] > gravity_torques([0.8, 0.0])[0] > 0, "horizontal should be the worst case"\nprint("holding the arm out needs %.3f N·m at the shoulder, %.3f at the elbow" % (out[0], out[1]))`],
      ['holding a payload adds exactly the payload’s lever', `m = 0.25\nfor q in ([0.0, 0.0], [0.6, 0.4], [1.0, -0.5]):\n    extra = [a - b for a, b in zip(hold_torques(q, [0.0, -m * GRAV]), gravity_torques(q))]\n    for i in range(2):\n        qp, qm = list(q), list(q)\n        qp[i] += 1e-6; qm[i] -= 1e-6\n        num = m * GRAV * (fk(qp)[1] - fk(qm)[1]) / 2e-6\n        assert abs(extra[i] - num) < 1e-5, "joint %d extra torque should be %.4f (weight times the hand height slope), got %.4f" % (i, num, extra[i])\nassert hold_torques([0.3, 0.3], [0.0, 0.0]) == gravity_torques([0.3, 0.3]), "no outside force: just gravity"`],
    ],
  },
  {
    id: 'mech_dynamics', course: 'machine', title: 'Dynamics: the equations of motion',
    text: `<p>Statics held the arm still. <b>Dynamics</b> says how it moves when the torques are not balanced. For an arm with joint angles <code>q</code>, the equations of motion are one matrix equation</p>
<p class="mono">M(q)·q̈ + C(q, q̇)·q̇ + G(q) = τ</p>
<ul><li><b>M(q)</b> is the <b>mass matrix</b>: how hard it is to accelerate each joint. It depends on the pose: stretched out, the arm has far more inertia about the shoulder than folded up. It is symmetric, and the off-diagonal terms say that accelerating the shoulder also needs torque at the elbow.</li><li><b>C(q, q̇)·q̇</b> collects the <b>Coriolis and centrifugal</b> terms: forces that exist only because things are moving. Swing the shoulder and the forearm wants to fly outward.</li><li><b>G(q)</b> is gravity, from the last lesson.</li><li><b>τ</b> is what the motors supply.</li></ul>
<p>For a two-link arm with the link masses at the middle of each link (<code>I</code> is the inertia about the centre), define three constants</p>
<p class="mono">a₁ = I₁ + I₂ + m₁l_c1² + m₂(L₁² + l_c2²)<br>a₂ = m₂ L₁ l_c2<br>a₃ = I₂ + m₂ l_c2²</p>
<p>and then</p>
<p class="mono">M = [[a₁ + 2a₂cos q₂, a₃ + a₂cos q₂], [a₃ + a₂cos q₂, a₃]]<br>C·q̇ = [−h(2 q̇₁q̇₂ + q̇₂²), h·q̇₁²]  with h = a₂ sin q₂</p>
<p>To simulate, solve for the acceleration: <code>q̈ = M⁻¹ (τ − C·q̇ − G)</code>, then integrate. How do you know you got the formulas right? <b>Energy.</b> If no motor pushes, nothing is lost, so kinetic plus potential energy must stay constant while the arm swings. A wrong Coriolis term breaks that at once, and the test below uses it.</p>
${defined('everything from the statics lesson including <code>gravity_torques(q)</code>, <code>potential(q)</code> and the inertias <code>I1</code>, <code>I2</code>; <code>inv2(M)</code> (inverse of a 2×2), and <code>simulate(q, qd, tau, T, dt)</code> (4th-order Runge-Kutta, calls your <code>accel</code> and returns the list of states <code>[q1, q2, qd1, qd2]</code>).')}
<p><b>Your task</b>: <code>mass_matrix(q)</code>, <code>coriolis(q, qd)</code> (the vector <code>C·q̇</code>), and <code>accel(q, qd, tau)</code>.</p>`,
    pre: ARM + GRAV_SOLUTION + `
def inv2(M):
    det = M[0][0] * M[1][1] - M[0][1] * M[1][0]
    return [[M[1][1] / det, -M[0][1] / det], [-M[1][0] / det, M[0][0] / det]]

def simulate(q, qd, tau, T, dt):
    def f(s):
        a = accel(s[:2], s[2:], tau)
        return [s[2], s[3], a[0], a[1]]
    x = list(q) + list(qd)
    out = [x]
    for _ in range(int(round(T / dt))):
        k1 = f(x)
        k2 = f([a + dt / 2 * b for a, b in zip(x, k1)])
        k3 = f([a + dt / 2 * b for a, b in zip(x, k2)])
        k4 = f([a + dt * b for a, b in zip(x, k3)])
        x = [a + dt / 6 * (b + 2 * c + 2 * d + e) for a, b, c, d, e in zip(x, k1, k2, k3, k4)]
        out.append(x)
    return out

def energy(x):
    M = mass_matrix(x[:2])
    qd = x[2:]
    kinetic = 0.5 * (qd[0] * (M[0][0] * qd[0] + M[0][1] * qd[1]) + qd[1] * (M[1][0] * qd[0] + M[1][1] * qd[1]))
    return kinetic + potential(x[:2])
`,
    starter: `def mass_matrix(q):
    a1 = ...                     # I1 + I2 + M1*LC1**2 + M2*(L1**2 + LC2**2)
    a2 = ...                     # M2 * L1 * LC2
    a3 = ...                     # I2 + M2 * LC2**2
    c2 = math.cos(q[1])
    return [[..., ...], [..., ...]]

def coriolis(q, qd):
    h = ...                      # a2 * sin(q2)
    return [..., ...]

def accel(q, qd, tau):
    M = mass_matrix(q)
    c = coriolis(q, qd)
    g = gravity_torques(q)
    rhs = [..., ...]             # tau - C qd - G
    Mi = inv2(M)
    return [..., ...]            # M^-1 times rhs
`,
    solution: `def mass_matrix(q):
    a1 = I1 + I2 + M1 * LC1 ** 2 + M2 * (L1 ** 2 + LC2 ** 2)
    a2 = M2 * L1 * LC2
    a3 = I2 + M2 * LC2 ** 2
    c2 = math.cos(q[1])
    return [[a1 + 2 * a2 * c2, a3 + a2 * c2], [a3 + a2 * c2, a3]]

def coriolis(q, qd):
    h = M2 * L1 * LC2 * math.sin(q[1])
    return [-h * (2 * qd[0] * qd[1] + qd[1] ** 2), h * qd[0] ** 2]

def accel(q, qd, tau):
    M = mass_matrix(q)
    c = coriolis(q, qd)
    g = gravity_torques(q)
    rhs = [tau[0] - c[0] - g[0], tau[1] - c[1] - g[1]]
    Mi = inv2(M)
    return [Mi[0][0] * rhs[0] + Mi[0][1] * rhs[1], Mi[1][0] * rhs[0] + Mi[1][1] * rhs[1]]
`,
    hint: '<code>a1 = I1 + I2 + M1 * LC1 ** 2 + M2 * (L1 ** 2 + LC2 ** 2)</code>, <code>a2 = M2 * L1 * LC2</code>, <code>a3 = I2 + M2 * LC2 ** 2</code>. The acceleration is <code>[Mi[0][0]*rhs[0] + Mi[0][1]*rhs[1], Mi[1][0]*rhs[0] + Mi[1][1]*rhs[1]]</code>.',
    tests: [
      ['the mass matrix is symmetric and positive definite', `for q in ([0.0, 0.0], [0.5, 1.2], [1.0, -2.0]):\n    M = mass_matrix(q)\n    assert abs(M[0][1] - M[1][0]) < 1e-12, "M should be symmetric at %r" % (q,)\n    assert M[0][0] > 0 and M[0][0] * M[1][1] - M[0][1] ** 2 > 0, "M should be positive definite at %r" % (q,)`],
      ['stretched out, the shoulder is harder to turn', `out, folded = mass_matrix([0.0, 0.0])[0][0], mass_matrix([0.0, math.pi - 0.1])[0][0]\nassert out > 2 * folded, "inertia about the shoulder: %.5f stretched, %.5f folded; stretched should be much bigger" % (out, folded)`],
      ['holding the gravity torque, nothing accelerates', `q = [0.4, 0.7]\na = accel(q, [0.0, 0.0], gravity_torques(q))\nassert abs(a[0]) < 1e-9 and abs(a[1]) < 1e-9, "with torque = gravity and no speed the acceleration should be 0, got %r" % (a,)`],
      ['with the motors off the arm falls', `a = accel([0.0, 0.0], [0.0, 0.0], [0.0, 0.0])\nassert a[0] < -10, "a light arm falls fast: expected a big negative shoulder acceleration, got %.1f" % a[0]`],
      ['energy is conserved when nothing pushes', `traj = simulate([0.5, 0.8], [1.0, -2.0], [0.0, 0.0], 1.0, 0.002)\nE0 = energy(traj[0])\ndrift = max(abs(energy(x) - E0) for x in traj)\nprint("energy %.4f J, largest drift over 1 s: %.2e J" % (E0, drift))\nassert drift < 1e-4, "energy drifted by %.4f J; that means M, the Coriolis terms and gravity do not agree with each other" % drift`],
      ['and it really swings', `traj = simulate([0.5, 0.8], [1.0, -2.0], [0.0, 0.0], 1.0, 0.002)\nspan = max(x[0] for x in traj) - min(x[0] for x in traj)\nassert span > 0.5, "the shoulder should swing through more than 0.5 rad, got %.2f" % span`],
    ],
  },
  {
    id: 'mech_real', course: 'machine', title: 'From a two-link arm to a real robot', kind: 'quiz',
    text: `<p>You have written, for a two-link arm, the same three objects every robot arm model is built from: <code>M(q)</code>, <code>C(q, q̇)q̇</code> and <code>G(q)</code>. Real stacks do the same thing for 6, 7 or 30 joints, in three ways you will meet:</p>
<ul><li><b>Algorithms, not formulas.</b> Nobody writes the matrices by hand for a 7-joint arm. Simulators such as MuJoCo and libraries such as Pinocchio compute <code>M</code> and the bias terms with recursive algorithms (composite rigid body, recursive Newton-Euler) that take the robot description file (URDF or MJCF) as input and cost time proportional to the number of joints.</li><li><b>Parameters you have to find.</b> Link masses, centres of mass and inertias come from the CAD model, or from <b>system identification</b>: move the arm along rich trajectories, record torques, solve a least-squares problem (the first lesson of the optimization course).</li><li><b>Things the model leaves out.</b> Friction in the gears, backlash, motor electrical dynamics, flexible links and cables. The gap between the model and the real arm is a big part of the reality gap in the simulation course.</li></ul>
<p>What you can do with the model: simulate (this lesson), control (<b>computed-torque control</b> cancels the dynamics so the arm behaves like a simple system), plan (iLQR in the optimization course used a pendulum model exactly like this one), and understand why a joint motor should be sized for the worst pose (arm out), not the average.</p>`,
    quiz: [
      { q: 'A gearbox has ratio 50 and 80 % efficiency. The motor makes 0.05 N·m. What torque comes out (ignoring speed effects)?', options: ['2.0 N·m', '0.8 N·m', '50 N·m'], answer: 0 },
      { q: 'You double the gear ratio and the load inertia stays the same. What happens to the inertia the motor feels?', options: ['It drops to a quarter', 'It halves', 'It doubles'], answer: 0 },
      { q: 'Why does a robot with backlash in a joint miss a target it approaches from one direction but not the other?', options: ['The output stops short by about half the play after a reversal, and the motor encoder cannot see it', 'The motor loses power when it reverses', 'The Jacobian changes sign'], answer: 0 },
      { q: 'τ = Jᵀ F says the shoulder torque grows when the arm reaches out. Why?', options: ['The Jacobian entries grow with the lever arm, so the same force makes a bigger torque', 'The motors get weaker when hot', 'Gravity is stronger far from the base'], answer: 0 },
      { q: 'You simulate a swinging arm with no friction and no motor, and its total energy slowly grows. What is the most likely cause?', options: ['The mass matrix, Coriolis term or gravity term is slightly wrong, or the time step is too big', 'The robot is generating energy', 'Energy is not conserved for arms'], answer: 0 },
      { q: 'Which pose usually needs the biggest holding torque at the shoulder?', options: ['Arm stretched out horizontally', 'Arm pointing straight up', 'Arm folded against the base'], answer: 0 },
    ],
  },
];
