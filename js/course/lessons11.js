// Optimization course: gradient descent, LQR, iLQR, trajectory optimization, MPC. Pure Python, no numpy.
// Fills the "Optimization Foundry" zone (NYU Robot Intelligence 6, 10, 11, 19-21). Every lesson builds on the last:
// a gradient step, then the best linear controller, then the same idea along a nonlinear trajectory, then plans as
// optimization problems, then replanning every step.
const L = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
const defined = (body) => `<div class="card" style="margin:8px 0"><b>Already defined for you</b>: ${body}</div>`;

export const COURSES_OPT = [
  { id: 'opt', title: 'Optimization & optimal control', blurb: 'From one gradient step to LQR, iLQR, trajectory optimization and model predictive control, all in plain Python.' },
];

// ── shared Python building blocks ──
const MATS = `def mm(A, B):
    return [[sum(A[i][k] * B[k][j] for k in range(len(B))) for j in range(len(B[0]))] for i in range(len(A))]

def mt(A):
    return [list(r) for r in zip(*A)]

def madd(A, B):
    return [[a + b for a, b in zip(r, s)] for r, s in zip(A, B)]

def msub(A, B):
    return [[a - b for a, b in zip(r, s)] for r, s in zip(A, B)]

def mvec(A, v):
    return [sum(a * b for a, b in zip(r, v)) for r in A]
`;
const PEND = `import math
G, DAMP, DT = 9.81, 0.1, 0.05

def pend(x, u):
    # x = [angle, speed]; angle 0 is hanging straight down, pi is upright; u is a motor torque
    th, w = x
    return [th + DT * w, w + DT * (-G * math.sin(th) - DAMP * w + u)]
`;
const LINEARIZE = `def linearize(f, x, u, h=1e-5):
    n = len(x)
    A = [[0.0] * n for _ in range(n)]
    B = [[0.0] for _ in range(n)]
    for j in range(n):
        xp, xm = list(x), list(x)
        xp[j] += h
        xm[j] -= h
        fp, fm = f(xp, u), f(xm, u)
        for i in range(n):
            A[i][j] = (fp[i] - fm[i]) / (2 * h)
    fp, fm = f(x, u + h), f(x, u - h)
    for i in range(n):
        B[i][0] = (fp[i] - fm[i]) / (2 * h)
    return A, B
`;

export const MORE_OPT = [
  {
    id: 'opt_gradient', course: 'opt', title: 'Gradient descent and least squares', viz: 'gdlab',
    text: `<p>Almost everything a robot “learns” or “plans” is an <b>optimization problem</b>: pick numbers that make a cost as small as possible. Joint angles that put the hand on a target (inverse kinematics), network weights that imitate a demonstration, poses that agree with a lidar scan: each one is “minimize some <code>f(x)</code>”.</p>
<p>The simplest tool is <b>gradient descent</b>. The gradient of <code>f</code> points uphill, so take a small step the other way and repeat:</p>
<p class="mono">x ← x − lr · ∇f(x)</p>
<p>The step size <code>lr</code> (learning rate) matters a lot. Too small and you crawl. Too big and you overshoot the bottom and bounce further away each time. The test below makes you watch that happen on a bowl that is steep one way and shallow the other, the shape that makes training hard in practice.</p>
<p>Second job: <b>least squares</b>. Fit a line <code>y ≈ m·x + b</code> to data by minimizing the mean squared error <code>(1/n) Σ (m·x + b − y)²</code>. Its gradient is <code>[ (2/n) Σ err·x , (2/n) Σ err ]</code> where <code>err = m·x + b − y</code>. You will not need a formula for the answer, only the gradient and your <code>descend</code>.</p>
${defined('<code>bowl_grad(p)</code>, the gradient of <code>(x−3)² + 10(y+1)²</code> (its lowest point is (3, −1)), and a small data set <code>xs</code>, <code>ys</code> lying on the line y = 2x + 1.')}
<p><b>Your task</b></p><ol><li><code>descend(grad, start, lr, steps)</code>: return the list of every point visited, starting with <code>start</code>.</li><li><code>line_grad(w, xs, ys)</code>: the gradient of the mean squared error with respect to <code>w = [m, b]</code>.</li></ol>`,
    pre: `def bowl_grad(p):
    return [2 * (p[0] - 3), 20 * (p[1] + 1)]

xs = [0, 1, 2, 3, 4]
ys = [1, 3, 5, 7, 9]
`,
    starter: `def descend(grad, start, lr, steps):
    p = list(start)
    path = [list(p)]
    for _ in range(steps):
        g = grad(p)
        p = ...            # one step against the gradient, for every coordinate
        path.append(list(p))
    return path

def line_grad(w, xs, ys):
    m, b = w
    n = len(xs)
    dm = db = 0.0
    for x, y in zip(xs, ys):
        err = ...          # prediction minus truth
        dm += ...
        db += ...
    return [dm, db]
`,
    solution: `def descend(grad, start, lr, steps):
    p = list(start)
    path = [list(p)]
    for _ in range(steps):
        g = grad(p)
        p = [a - lr * c for a, c in zip(p, g)]
        path.append(list(p))
    return path

def line_grad(w, xs, ys):
    m, b = w
    n = len(xs)
    dm = db = 0.0
    for x, y in zip(xs, ys):
        err = m * x + b - y
        dm += 2 * err * x / n
        db += 2 * err / n
    return [dm, db]
`,
    hint: 'The step is <code>[a - lr * c for a, c in zip(p, g)]</code>. For the line: <code>err = m * x + b - y</code>, then <code>dm += 2 * err * x / n</code> and <code>db += 2 * err / n</code>.',
    tests: [
      ['one step goes against the gradient', `path = descend(lambda p: [2 * p[0]], [1.0], 0.1, 1)\nassert len(path) == 2 and abs(path[1][0] - 0.8) < 1e-9, "x = 1 with gradient 2 and lr 0.1 should move to 0.8, got %r" % (path,)`],
      ['the path starts at the start and has steps + 1 points', `path = descend(bowl_grad, [0.0, 0.0], 0.05, 10)\nassert len(path) == 11 and path[0] == [0.0, 0.0], "got %d points, first %r" % (len(path), path[0])`],
      ['it rolls to the bottom of the bowl', `end = descend(bowl_grad, [0.0, 0.0], 0.05, 200)[-1]\nassert abs(end[0] - 3) < 1e-3 and abs(end[1] + 1) < 1e-3, "ended at %r, the bottom is (3, -1)" % (end,)`],
      ['a step that is too big blows up', `end = descend(bowl_grad, [0.0, 0.0], 0.15, 20)[-1]\nassert abs(end[1]) > 100, "with lr = 0.15 the steep direction should overshoot more each step, got %r" % (end,)\nprint("lr 0.05 ->", [round(v, 3) for v in descend(bowl_grad, [0.0, 0.0], 0.05, 200)[-1]], "  lr 0.15 ->", [round(v) for v in end])`],
      ['line_grad matches a numerical derivative', `def mse(w):\n    return sum((w[0] * x + w[1] - y) ** 2 for x, y in zip(xs, ys)) / len(xs)\nw, h = [0.7, -0.3], 1e-6\ng = line_grad(w, xs, ys)\nfor i in range(2):\n    wp, wm = list(w), list(w)\n    wp[i] += h; wm[i] -= h\n    num = (mse(wp) - mse(wm)) / (2 * h)\n    assert abs(g[i] - num) < 1e-4, "d/d w[%d] should be %.4f, you have %.4f" % (i, num, g[i])`],
      ['descending on it recovers y = 2x + 1', `m, b = descend(lambda w: line_grad(w, xs, ys), [0.0, 0.0], 0.05, 1500)[-1]\nassert abs(m - 2) < 0.01 and abs(b - 1) < 0.01, "found m = %.3f, b = %.3f" % (m, b)`],
      ['on noisy data it matches the closed-form answer', `x2 = [0, 1, 2, 3, 4, 5]\ny2 = [1.2, 2.7, 5.3, 6.8, 9.1, 10.9]\nn = len(x2)\nmx, my = sum(x2) / n, sum(y2) / n\nm_star = sum((a - mx) * (c - my) for a, c in zip(x2, y2)) / sum((a - mx) ** 2 for a in x2)\nb_star = my - m_star * mx\nm, b = descend(lambda w: line_grad(w, x2, y2), [0.0, 0.0], 0.02, 4000)[-1]\nassert abs(m - m_star) < 0.01 and abs(b - b_star) < 0.02, "descent: (%.3f, %.3f), exact: (%.3f, %.3f)" % (m, b, m_star, b_star)`],
    ],
  },
  {
    id: 'opt_lqr', course: 'opt', title: 'LQR: the best linear controller',
    text: `<p>PID needs hand-tuning. If you know the robot's dynamics and they are (close to) linear, <b>LQR</b> computes the best feedback gain for you. The setup:</p>
<p class="mono">x[k+1] = A·x[k] + B·u[k]     cost = Σ ( xᵀQx + R·u² )</p>
<p><code>x</code> is the state (here a cart's position and speed), <code>u</code> is the push. <code>Q</code> says how much you hate being away from zero, <code>R</code> says how much you hate pushing hard. The answer is a plain state-feedback law <code>u = −K·x</code>, and <code>K</code> comes from a loop that runs backward in time, the <b>Riccati recursion</b>:</p>
<ol><li><code>P = Q</code> (the cost-to-go at the end)</li><li>repeat: <code>S = R + BᵀPB</code> (a number), <code>K = BᵀPA / S</code>, <code>P = Q + Aᵀ·P·(A − B·K)</code></li></ol>
<p>After a few hundred rounds <code>P</code> and <code>K</code> stop changing. That <code>K</code> is the controller, and with it the closed loop is stable whenever the system can be controlled at all.</p>
<p>The cart here is a double integrator: <code>x = [position, speed]</code>, a push changes the speed, the speed changes the position (time step 0.1 s). Raise <code>R</code> and the controller gets lazy and gentle; lower it and it shoves hard to get there quickly. That single knob replaces most of the PD tuning you did earlier.</p>
${defined('the matrix helpers <code>mm(A, B)</code> (product), <code>mt(A)</code> (transpose), <code>madd</code>, <code>msub</code>, the cart <code>A</code>, <code>B</code>, and <code>simulate(A, B, K, x0, steps)</code>, which returns the list of states and the list of pushes when you apply <code>u = −K·x</code>.')}
<p><b>Your task</b>: write <code>lqr_gain(A, B, Q, R, iters=500)</code> returning <code>K</code> as a 1×2 matrix <code>[[k1, k2]]</code>.</p>`,
    pre: MATS + `DT = 0.1
A = [[1.0, DT], [0.0, 1.0]]
B = [[0.5 * DT * DT], [DT]]

def simulate(A, B, K, x0, steps):
    x, xs, us = list(x0), [list(x0)], []
    for _ in range(steps):
        u = -(K[0][0] * x[0] + K[0][1] * x[1])
        x = [A[0][0] * x[0] + A[0][1] * x[1] + B[0][0] * u, A[1][0] * x[0] + A[1][1] * x[1] + B[1][0] * u]
        xs.append(x)
        us.append(u)
    return xs, us
`,
    starter: `def lqr_gain(A, B, Q, R, iters=500):
    P = [row[:] for row in Q]
    for _ in range(iters):
        BtP = mm(mt(B), P)
        S = ...                  # R + Bᵀ P B, a single number
        K = ...                  # (Bᵀ P A) / S: a 1x2 matrix [[k1, k2]]
        Acl = msub(A, mm(B, K))
        P = ...                  # Q + Aᵀ P Acl
    return K
`,
    solution: `def lqr_gain(A, B, Q, R, iters=500):
    P = [row[:] for row in Q]
    for _ in range(iters):
        BtP = mm(mt(B), P)
        S = R + mm(BtP, B)[0][0]
        K = [[v / S for v in row] for row in mm(BtP, A)]
        Acl = msub(A, mm(B, K))
        P = madd(Q, mm(mm(mt(A), P), Acl))
    return K
`,
    hint: '<code>BtP</code> is already <code>BᵀP</code>. So <code>S = R + mm(BtP, B)[0][0]</code>, <code>K = [[v / S for v in row] for row in mm(BtP, A)]</code> and <code>P = madd(Q, mm(mm(mt(A), P), Acl))</code>.',
    tests: [
      ['the gain for R = 1 is the known answer', `K = lqr_gain(A, B, [[1.0, 0.0], [0.0, 0.1]], 1.0)\nassert len(K) == 1 and len(K[0]) == 2, "K should be a 1x2 matrix, got %r" % (K,)\nassert abs(K[0][0] - 0.9301) < 2e-3 and abs(K[0][1] - 1.3953) < 2e-3, "K should be about [0.930, 1.395], got [%.3f, %.3f]" % (K[0][0], K[0][1])`],
      ['the gain for a cheap push (R = 0.1) is bigger', `K = lqr_gain(A, B, [[1.0, 0.0], [0.0, 0.1]], 0.1)\nassert abs(K[0][0] - 2.7623) < 3e-3 and abs(K[0][1] - 2.5075) < 3e-3, "K should be about [2.762, 2.508], got [%.3f, %.3f]" % (K[0][0], K[0][1])`],
      ['it drives the cart to rest', `K = lqr_gain(A, B, [[1.0, 0.0], [0.0, 0.1]], 1.0)\nxs, us = simulate(A, B, K, [1.0, 0.0], 100)\nassert abs(xs[-1][0]) < 0.01 and abs(xs[-1][1]) < 0.01, "after 10 s the cart is at %r, it should be at rest at 0" % (xs[-1],)`],
      ['the closed loop is stable', `K = lqr_gain(A, B, [[1.0, 0.0], [0.0, 0.1]], 1.0)\nM = msub(A, mm(B, K))\ntr = M[0][0] + M[1][1]\ndet = M[0][0] * M[1][1] - M[0][1] * M[1][0]\nassert abs(det) < 1 and abs(tr) < 1 + det, "A − BK has an eigenvalue outside the unit circle (trace %.3f, det %.3f)" % (tr, det)`],
      ['R trades effort against speed', `Q = [[1.0, 0.0], [0.0, 0.1]]\nres = {}\nfor R in (0.1, 10.0):\n    K = lqr_gain(A, B, Q, R)\n    xs, us = simulate(A, B, K, [1.0, 0.0], 100)\n    peak = max(abs(u) for u in us)\n    settle = next(i for i in range(len(xs)) if all(abs(x[0]) < 0.05 for x in xs[i:]))\n    res[R] = (peak, settle)\nprint("R = 0.1: peak push %.2f, settled after %d steps   R = 10: peak push %.2f, settled after %d steps" % (res[0.1] + res[10.0]))\nassert res[0.1][0] > res[10.0][0], "a cheap push should be used harder"\nassert res[0.1][1] < res[10.0][1], "and the cart should settle sooner"`],
    ],
  },
  {
    id: 'opt_linearize', course: 'opt', title: 'Linearize a nonlinear robot',
    text: `<p>LQR assumes <code>x[k+1] = A·x + B·u</code>. A real robot is not like that: a pendulum's torque from gravity is <code>−g·sin θ</code>, not a straight line. The fix is a trick you already used in the Jacobian lesson: close to a point, any smooth function looks linear. So we <b>linearize</b> the dynamics <code>x[k+1] = f(x[k], u[k])</code> at a state and input:</p>
<p class="mono">f(x + δx, u + δu) ≈ f(x, u) + A·δx + B·δu</p>
<p><code>A</code> is the matrix of derivatives of <code>f</code> with respect to the state (<code>A[i][j] = ∂fᵢ/∂xⱼ</code>) and <code>B</code> the derivatives with respect to the input. You do not have to differentiate by hand: nudge one variable up and down by a tiny <code>h</code> and see how <code>f</code> changes. The <b>central difference</b> <code>(f(x+h) − f(x−h)) / 2h</code> is much more accurate than a one-sided one.</p>
<p>This is the one building block iLQR needs, and it works on any simulator you can call as a function, even one you cannot differentiate analytically.</p>
${defined('the pendulum <code>pend(x, u)</code>: <code>x = [angle, speed]</code>, angle 0 is hanging down, π is upright, time step 0.05 s.')}
<p><b>Your task</b>: write <code>linearize(f, x, u, h=1e-5)</code> returning <code>(A, B)</code>, where <code>A</code> is n×n and <code>B</code> is n×1 (a list of one-element lists).</p>`,
    pre: PEND,
    starter: `def linearize(f, x, u, h=1e-5):
    n = len(x)
    A = [[0.0] * n for _ in range(n)]
    B = [[0.0] for _ in range(n)]
    for j in range(n):
        xp, xm = list(x), list(x)
        xp[j] += h
        xm[j] -= h
        fp, fm = f(xp, u), f(xm, u)
        for i in range(n):
            A[i][j] = ...        # central difference of output i with respect to state j
    fp, fm = f(x, u + h), f(x, u - h)
    for i in range(n):
        B[i][0] = ...            # the same, nudging the input
    return A, B
`,
    solution: LINEARIZE,
    hint: 'A central difference is <code>(fp[i] - fm[i]) / (2 * h)</code>. The same expression works for <code>B</code>, because there <code>fp</code> and <code>fm</code> came from nudging <code>u</code>.',
    tests: [
      ['it matches the pendulum derivatives', `th = 0.7\nA, B = linearize(pend, [th, -0.4], 0.3)\nwant_A = [[1.0, DT], [-DT * G * math.cos(th), 1 - DT * DAMP]]\nfor i in range(2):\n    for j in range(2):\n        assert abs(A[i][j] - want_A[i][j]) < 1e-5, "A[%d][%d] should be %.5f, got %.5f" % (i, j, want_A[i][j], A[i][j])\nassert abs(B[0][0]) < 1e-6 and abs(B[1][0] - DT) < 1e-6, "B should be [[0], [%.2f]], got %r" % (DT, B)`],
      ['hanging down it is a simple damped spring, upright it is unstable', `A0, _ = linearize(pend, [0.0, 0.0], 0.0)\nAp, _ = linearize(pend, [math.pi, 0.0], 0.0)\nassert A0[1][0] < 0, "at the bottom gravity pulls back: A[1][0] should be negative, got %.3f" % A0[1][0]\nassert Ap[1][0] > 0, "at the top gravity pushes away: A[1][0] should be positive, got %.3f" % Ap[1][0]`],
      ['it works on any function, with any size', `f = lambda x, u: [x[0] * x[1] + u, x[0] ** 2, 3 * x[2] - u]\nA, B = linearize(f, [2.0, 3.0, 1.0], 0.5)\nwant = [[3.0, 2.0, 0.0], [4.0, 0.0, 0.0], [0.0, 0.0, 3.0]]\nfor i in range(3):\n    for j in range(3):\n        assert abs(A[i][j] - want[i][j]) < 1e-4, "A[%d][%d] should be %.1f, got %.4f" % (i, j, want[i][j], A[i][j])\nassert abs(B[0][0] - 1) < 1e-4 and abs(B[1][0]) < 1e-4 and abs(B[2][0] + 1) < 1e-4, "B should be [[1], [0], [-1]], got %r" % (B,)`],
      ['it leaves the state you give it alone', `x = [0.5, 0.2]\nlinearize(pend, x, 0.1)\nassert x == [0.5, 0.2], "linearize changed x to %r" % (x,)`],
    ],
  },
  {
    id: 'opt_ilqr', course: 'opt', title: 'iLQR: LQR along a trajectory', viz: 'ilqrbench',
    text: `<p>Now put the two ideas together. To swing a pendulum <i>up</i>, the robot has to move far from any single linearization point. <b>iLQR</b> (iterative LQR) handles that by repeating three steps:</p>
<ol><li><b>Roll out</b> the current guess of inputs through the real (nonlinear) model to get a trajectory.</li><li><b>Backward pass</b>: linearize the model at every point of that trajectory and run an LQR-style recursion backward in time. You get, for each step <code>k</code>, an input correction <code>k[k]</code> (feed-forward) and a feedback gain <code>K[k]</code>.</li><li><b>Forward pass</b>: roll out again applying <code>u = u_old + α·k + K·(x − x_old)</code>, shrinking <code>α</code> until the real cost actually goes down. Repeat.</li></ol>
<p>Your job is the backward pass; the rollout, the forward pass with its line search and the cost are given. Going backward from the end, keep the cost-to-go as a gradient <code>Vx</code> and a curvature <code>Vxx</code> (both start from the final cost). For each step:</p>
<p class="mono">Qx = Q(x−goal) + AᵀVx<br>Qu = R·u + BᵀVx<br>Quu = R + BᵀVxx B<br>Qux = BᵀVxx A</p>
<p>Then the feed-forward is <code>k = −Qu / Quu</code> and the feedback is <code>K = −Qux / Quu</code>. (If this looks like the Riccati recursion from the last lesson, it is exactly that, plus a gradient term for the part that is not zero because we are not at the goal.) The update of <code>Vx</code> and <code>Vxx</code> for the next step back is given in the starter.</p>
${defined('the matrix helpers, <code>pend</code>, <code>linearize</code> from the last lesson, the costs <code>Qm</code>, <code>Qf</code> (state and final state, with <code>Qf</code> much bigger) and <code>R</code>, the target <code>goal</code> (upright), <code>rollout</code>, <code>cost</code>, and <code>ilqr(x0, us, goal, iters)</code>, which calls your <code>backward</code> and returns <code>(xs, us, history_of_costs)</code>.')}
<p><b>Your task</b>: fill in the four marked lines of <code>backward(xs, us, As, Bs, goal)</code>, which returns the lists <code>ks</code> (numbers) and <code>Ks</code> (each a list of 2 numbers).</p>`,
    pre: MATS + PEND + LINEARIZE + `Qm = [[1.0, 0.0], [0.0, 0.1]]
Qf = [[100.0, 0.0], [0.0, 10.0]]
R = 0.01
goal = [math.pi, 0.0]

def rollout(x0, us):
    xs = [list(x0)]
    for u in us:
        xs.append(pend(xs[-1], u))
    return xs

def cost(xs, us, goal):
    c = 0.0
    for x, u in zip(xs[:-1], us):
        d = [x[0] - goal[0], x[1] - goal[1]]
        c += d[0] * d[0] * Qm[0][0] + d[1] * d[1] * Qm[1][1] + R * u * u
    d = [xs[-1][0] - goal[0], xs[-1][1] - goal[1]]
    return c + d[0] * d[0] * Qf[0][0] + d[1] * d[1] * Qf[1][1]

TRACE = []   # every accepted trajectory, so the lab bench can replay the iterations

def ilqr(x0, us, goal, iters=30):
    xs = rollout(x0, us)
    J = cost(xs, us, goal)
    hist = [J]
    TRACE.clear()
    TRACE.append((xs, list(us)))
    for _ in range(iters):
        lin = [linearize(pend, xs[k], us[k]) for k in range(len(us))]
        ks, Ks = backward(xs, us, [l[0] for l in lin], [l[1] for l in lin], goal)
        alpha, ok = 1.0, False
        while alpha > 1e-4:
            x, nu, nx = list(x0), [], [list(x0)]
            for k in range(len(us)):
                u = us[k] + alpha * ks[k] + sum(Ks[k][i] * (x[i] - xs[k][i]) for i in range(2))
                x = pend(x, u)
                nu.append(u)
                nx.append(x)
            Jn = cost(nx, nu, goal)
            if Jn < J:
                ok = True
                break
            alpha /= 2
        if not ok:
            break
        xs, us, J = nx, nu, Jn
        hist.append(J)
        TRACE.append((xs, us))
    return xs, us, hist
`,
    starter: `def backward(xs, us, As, Bs, goal):
    N = len(us)
    d = [xs[N][0] - goal[0], xs[N][1] - goal[1]]
    Vx = mvec(Qf, d)                    # gradient of the cost-to-go at the end
    Vxx = [row[:] for row in Qf]        # curvature of the cost-to-go at the end
    ks, Ks = [0.0] * N, [None] * N
    for k in range(N - 1, -1, -1):
        A, B = As[k], Bs[k]
        d = [xs[k][0] - goal[0], xs[k][1] - goal[1]]
        At = mt(A)
        Qx = ...                        # Q d + Aᵀ Vx            (a list of 2 numbers)
        Qu = ...                        # R u + Bᵀ Vx            (a number)
        VB = mm(Vxx, B)
        Quu = ...                       # R + Bᵀ Vxx B           (a number)
        Qux = ...                       # Bᵀ Vxx A               (a list of 2 numbers)
        Qxx = madd(Qm, mm(mm(At, Vxx), A))
        kk = -Qu / Quu
        K = [-v / Quu for v in Qux]
        # the cost-to-go one step earlier (given)
        Vx = [Qx[i] + K[i] * Quu * kk + K[i] * Qu + Qux[i] * kk for i in range(2)]
        Vxx = [[Qxx[i][j] + K[i] * Quu * K[j] + K[i] * Qux[j] + Qux[i] * K[j] for j in range(2)] for i in range(2)]
        ks[k], Ks[k] = kk, K
    return ks, Ks
`,
    solution: `def backward(xs, us, As, Bs, goal):
    N = len(us)
    d = [xs[N][0] - goal[0], xs[N][1] - goal[1]]
    Vx = mvec(Qf, d)
    Vxx = [row[:] for row in Qf]
    ks, Ks = [0.0] * N, [None] * N
    for k in range(N - 1, -1, -1):
        A, B = As[k], Bs[k]
        d = [xs[k][0] - goal[0], xs[k][1] - goal[1]]
        At = mt(A)
        Qx = [a + c for a, c in zip(mvec(Qm, d), mvec(At, Vx))]
        Qu = R * us[k] + sum(B[i][0] * Vx[i] for i in range(2))
        VB = mm(Vxx, B)
        Quu = R + sum(B[i][0] * VB[i][0] for i in range(2))
        Qux = mm(mt(VB), A)[0]
        Qxx = madd(Qm, mm(mm(At, Vxx), A))
        kk = -Qu / Quu
        K = [-v / Quu for v in Qux]
        Vx = [Qx[i] + K[i] * Quu * kk + K[i] * Qu + Qux[i] * kk for i in range(2)]
        Vxx = [[Qxx[i][j] + K[i] * Quu * K[j] + K[i] * Qux[j] + Qux[i] * K[j] for j in range(2)] for i in range(2)]
        ks[k], Ks[k] = kk, K
    return ks, Ks
`,
    hint: '<code>Qx = [a + c for a, c in zip(mvec(Qm, d), mvec(At, Vx))]</code>; <code>Qu = R * us[k] + sum(B[i][0] * Vx[i] for i in range(2))</code>; <code>Quu = R + sum(B[i][0] * VB[i][0] for i in range(2))</code> (<code>VB</code> is <code>Vxx·B</code>); <code>Qux = mm(mt(VB), A)[0]</code>.',
    tests: [
      ['on a linear system the feedback is the LQR gain', `Al = [[1.0, 0.1], [0.0, 1.0]]\nBl = [[0.005], [0.1]]\nN = 300\nks, Ks = backward([[0.0, 0.0]] * (N + 1), [0.0] * N, [Al] * N, [Bl] * N, [0.0, 0.0])\nP = [row[:] for row in Qm]\nfor _ in range(1000):\n    BtP = mm(mt(Bl), P)\n    S = R + mm(BtP, Bl)[0][0]\n    K = [[v / S for v in row] for row in mm(BtP, Al)]\n    P = madd(Qm, mm(mm(mt(Al), P), msub(Al, mm(Bl, K))))\nassert abs(Ks[0][0] + K[0][0]) < 0.02 * abs(K[0][0]) and abs(Ks[0][1] + K[0][1]) < 0.02 * abs(K[0][1]), "feedback should be minus the LQR gain %r, got %r" % ([round(v, 3) for v in K[0]], [round(v, 3) for v in Ks[0]])`],
      ['nothing to fix means no correction', `Al = [[1.0, 0.1], [0.0, 1.0]]\nBl = [[0.005], [0.1]]\nks, Ks = backward([[0.0, 0.0]] * 11, [0.0] * 10, [Al] * 10, [Bl] * 10, [0.0, 0.0])\nassert all(abs(v) < 1e-9 for v in ks), "at the goal with zero input the feed-forward should be 0, got %r" % (ks[:3],)`],
      ['every iteration lowers the real cost', `xs, us, hist = ilqr([0.0, 0.0], [0.0] * 60, goal, 30)\nassert len(hist) > 3, "the line search kept rejecting your step (only %d accepted iterations): is the gradient the right sign?" % (len(hist) - 1)\nassert all(b <= a + 1e-9 for a, b in zip(hist, hist[1:])), "the cost went up at some iteration"\nprint("cost per iteration:", [round(v) for v in hist])`],
      ['it swings the pendulum up and holds it', `xs, us, hist = ilqr([0.0, 0.0], [0.0] * 60, goal, 30)\nth, w = xs[-1]\nassert abs(th - math.pi) < 0.05 and abs(w) < 0.2, "after 3 s the pendulum is at angle %.2f with speed %.2f, it should be upright (%.2f) and still" % (th, w, math.pi)\nassert hist[-1] < hist[0] / 5, "the cost should drop at least 5x, got %.0f -> %.0f" % (hist[0], hist[-1])\nprint("peak torque %.1f" % max(abs(u) for u in us))`],
    ],
  },
  {
    id: 'opt_trajopt', course: 'opt', title: 'Trajectory optimization: plans are solutions',
    text: `<p>A <b>trajectory optimization</b> treats the plan itself as the unknown. Instead of searching a tree of moves (RRT) you write down what a good plan looks like as a cost, then run gradient descent on <i>all the waypoints at once</i>. This is the idea behind CHOMP and TrajOpt, and it is what iLQR did in the dynamics space.</p>
<p>Here the plan is a path of 21 waypoints from a start to a goal. The cost has two parts:</p>
<ul><li><b>Shortness</b>: the sum of squared segment lengths. Every segment pulls its two end points together.</li><li><b>Obstacle penalty</b>: for a waypoint closer than <code>RAD + MARGIN</code> to the obstacle centre <code>C</code>, pay <code>W · (RAD + MARGIN − distance)²</code>. It pushes the waypoint straight away from the centre.</li></ul>
<p>The start and goal must not move, so their gradient is zero. Everything else is just the gradient step from lesson one, but over 40 numbers instead of 2. Watch what happens: a straight line that cuts through the obstacle bends smoothly around it, with no search and no sampling.</p>
<p>The price of this approach: it finds a <i>local</i> minimum. Start with a path that goes through the middle of a big obstacle and it may just as happily push left as right. Real systems start from several initial paths, or from a sampling planner's answer.</p>
${defined('<code>C</code>, <code>RAD</code>, <code>MARGIN</code>, <code>W</code>, <code>cost(path)</code>, <code>straight(start, goal, n)</code> (an evenly spaced path), and <code>optimize(path, lr, steps)</code>, which repeats <code>path[i] −= lr · path_grad(path)[i]</code>.')}
<p><b>Your task</b>: write <code>path_grad(path)</code>: the gradient of <code>cost(path)</code> with respect to every waypoint, as a list of <code>[gx, gy]</code>. Check yourself with a numerical derivative.</p>`,
    pre: `import math
C, RAD, MARGIN, W = (0.55, 0.4), 0.2, 0.1, 20.0

def cost(path):
    c = 0.0
    for i in range(len(path) - 1):
        c += (path[i + 1][0] - path[i][0]) ** 2 + (path[i + 1][1] - path[i][1]) ** 2
    for p in path:
        pen = max(0.0, RAD + MARGIN - math.hypot(p[0] - C[0], p[1] - C[1]))
        c += W * pen * pen
    return c

def straight(start, goal, n):
    return [[start[0] + (goal[0] - start[0]) * i / (n - 1), start[1] + (goal[1] - start[1]) * i / (n - 1)] for i in range(n)]

def optimize(path, lr, steps):
    p = [list(q) for q in path]
    for _ in range(steps):
        g = path_grad(p)
        p = [[a - lr * c for a, c in zip(q, r)] for q, r in zip(p, g)]
    return p

def clearance(path):
    return min(math.hypot(p[0] - C[0], p[1] - C[1]) for p in path)
`,
    starter: `def path_grad(path):
    n = len(path)
    g = [[0.0, 0.0] for _ in range(n)]
    # 1. shortness: each segment pulls its two ends together
    for i in range(n - 1):
        for k in range(2):
            d = 2 * (path[i + 1][k] - path[i][k])
            g[i + 1][k] += ...
            g[i][k] -= ...
    # 2. the obstacle pushes any waypoint that is too close straight away from its centre
    for i, p in enumerate(path):
        dx, dy = p[0] - C[0], p[1] - C[1]
        dist = math.hypot(dx, dy)
        pen = RAD + MARGIN - dist
        if pen > 0 and dist > 1e-9:
            g[i][0] += ...
            g[i][1] += ...
    # 3. the start and the goal never move
    g[0] = ...
    g[-1] = ...
    return g
`,
    solution: `def path_grad(path):
    n = len(path)
    g = [[0.0, 0.0] for _ in range(n)]
    for i in range(n - 1):
        for k in range(2):
            d = 2 * (path[i + 1][k] - path[i][k])
            g[i + 1][k] += d
            g[i][k] -= d
    for i, p in enumerate(path):
        dx, dy = p[0] - C[0], p[1] - C[1]
        dist = math.hypot(dx, dy)
        pen = RAD + MARGIN - dist
        if pen > 0 and dist > 1e-9:
            g[i][0] += W * 2 * pen * (-dx / dist)
            g[i][1] += W * 2 * pen * (-dy / dist)
    g[0] = [0.0, 0.0]
    g[-1] = [0.0, 0.0]
    return g
`,
    hint: 'A segment’s squared length is <code>(b − a)²</code> in each coordinate, so it adds <code>+2(b − a)</code> to the gradient of <code>b</code> and <code>−2(b − a)</code> to the gradient of <code>a</code>. For the obstacle: <code>W·pen²</code> has derivative <code>2·W·pen</code> with respect to <code>pen</code>, and <code>pen = RAD + MARGIN − dist</code> shrinks as the point moves away, so multiply by <code>−dx/dist</code> and <code>−dy/dist</code>.',
    tests: [
      ['the gradient matches a numerical derivative', `import random\nrandom.seed(3)\npath = straight((0.0, 0.0), (1.0, 0.9), 21)\npath = [[a + random.uniform(-0.06, 0.06) * (0 < i < 20), c + random.uniform(-0.06, 0.06) * (0 < i < 20)] for i, (a, c) in enumerate(path)]\ng = path_grad(path)\nh, worst = 1e-6, 0.0\nfor i in range(1, 20):\n    for k in range(2):\n        pp = [list(q) for q in path]; pm = [list(q) for q in path]\n        pp[i][k] += h; pm[i][k] -= h\n        num = (cost(pp) - cost(pm)) / (2 * h)\n        worst = max(worst, abs(num - g[i][k]))\n        assert abs(num - g[i][k]) < 1e-4, "waypoint %d, coordinate %d: numerical %.5f, yours %.5f" % (i, k, num, g[i][k])`],
      ['the start and the goal do not move', `path = straight((0.0, 0.0), (1.0, 0.9), 21)\ng = path_grad(path)\nassert g[0] == [0.0, 0.0] and g[-1] == [0.0, 0.0], "end points need a zero gradient, got %r and %r" % (g[0], g[-1])\nout = optimize(path, 0.02, 50)\nassert out[0] == [0.0, 0.0] and out[-1] == [1.0, 0.9], "the optimizer moved an end point"`],
      ['the straight line hits the obstacle, the optimized path goes around', `path = straight((0.0, 0.0), (1.0, 0.9), 21)\nassert clearance(path) < RAD, "the straight line should cut into the obstacle"\nout = optimize(path, 0.02, 300)\nprint("clearance before %.2f, after %.2f (the obstacle radius is %.2f, margin %.2f)" % (clearance(path), clearance(out), RAD, MARGIN))\nassert clearance(out) > RAD + MARGIN - 0.03, "the path still comes within %.2f of the obstacle centre" % clearance(out)`],
      ['and the detour stays short', `path = straight((0.0, 0.0), (1.0, 0.9), 21)\nout = optimize(path, 0.02, 300)\nlength = sum(math.hypot(out[i + 1][0] - out[i][0], out[i + 1][1] - out[i][1]) for i in range(20))\nstraight_len = math.hypot(1.0, 0.9)\nassert cost(out) < cost(path) / 10, "the cost should fall a lot, %.2f -> %.2f" % (cost(path), cost(out))\nassert length < 1.2 * straight_len, "the path is %.2f long, a straight line is %.2f" % (length, straight_len)`],
    ],
  },
  {
    id: 'opt_mpc', course: 'opt', title: 'Model predictive control: replan every step', viz: 'mpcbench', knobs: [{ name: 'WIND', min: -1, max: 1, step: 0.05 }, { name: 'UMAX', min: 0.2, max: 3, step: 0.1 }],
    text: `<p>A plan made once and executed blindly is <b>open loop</b>. The real world pushes back (wind, friction, a slipping wheel) and the error only grows. <b>Model predictive control</b> (MPC) fixes that with a simple loop, run at every control step:</p>
<ol><li>Measure the real state.</li><li>Optimize a short plan of <code>H</code> inputs from there, with a model of the robot.</li><li>Apply only the <b>first</b> input.</li><li>Throw the rest away and go back to 1.</li></ol>
<p>Because it replans from the measured state each time, errors never get a chance to pile up, and because the plan is an optimization it can honor limits such as “the motor cannot push harder than 1”. Here the cart from the LQR lesson has to get to 0 with a push limited to ±1, while an unknown wind pushes it. The planner's model <b>does not know about the wind</b>, and it still copes.</p>
<p>One practical trick: the plan from the last step is nearly right for the next step, so start the optimizer from it (shifted by one) instead of from zero. This <b>warm start</b> lets a few gradient steps per control step be enough.</p>
${defined('<code>step(x, u, wind)</code> (the real cart), <code>plan(x0, us, iters=40)</code> (optimizes <code>H = 15</code> inputs with a limit of ±<code>UMAX</code> by projected gradient descent, using a model without wind), <code>WIND</code>, and <code>open_loop(x0, steps)</code>, which plans once and then runs the whole plan through the real, windy cart.')}
<p><b>Your task</b></p><ol><li><code>shift(us)</code>: drop the first input, keep the rest, add a <code>0.0</code> at the end.</li><li><code>run_mpc(x0, steps)</code>: the loop above, applying each first input to the real system. Return <code>(xs, used)</code>, the list of states (including the first) and the list of inputs applied.</li></ol>`,
    pre: `DT, WIND, UMAX, H = 0.1, -0.4, 1.0, 15

def step(x, u, wind=0.0):
    a = u + wind
    return [x[0] + DT * x[1] + 0.5 * DT * DT * a, x[1] + DT * a]

def clamp(u):
    return max(-UMAX, min(UMAX, u))

def rollout_cost(x0, us):
    x, c = list(x0), 0.0
    for u in us:
        x = step(x, u)      # the planner's model: no wind
        c += x[0] ** 2 + 0.1 * x[1] ** 2 + 0.05 * u * u
    return c + 10 * (x[0] ** 2 + x[1] ** 2)

def plan(x0, us, iters=40):
    lr = 4.5 / len(us) ** 2
    us = list(us)
    for _ in range(iters):
        base, g = rollout_cost(x0, us), []
        for i in range(len(us)):
            up = list(us)
            up[i] += 1e-4
            g.append((rollout_cost(x0, up) - base) / 1e-4)
        us = [clamp(u - lr * gi) for u, gi in zip(us, g)]
    return us

def open_loop(x0, steps):
    us = plan(x0, [0.0] * steps, 300)
    x = list(x0)
    for u in us:
        x = step(x, u, WIND)
    return x
`,
    starter: `def shift(us):
    return ...        # drop the first input, keep the rest, add 0.0 at the end

def run_mpc(x0, steps):
    x = list(x0)
    us = [0.0] * H
    xs, used = [x], []
    for _ in range(steps):
        us = plan(x, us)
        u = ...                   # only the first input of the plan is applied
        used.append(u)
        x = step(x, u, WIND)      # the REAL system, with the wind the planner does not know about
        xs.append(x)
        us = ...                  # warm start for the next step
    return xs, used
`,
    solution: `def shift(us):
    return us[1:] + [0.0]

def run_mpc(x0, steps):
    x = list(x0)
    us = [0.0] * H
    xs, used = [x], []
    for _ in range(steps):
        us = plan(x, us)
        u = us[0]
        used.append(u)
        x = step(x, u, WIND)
        xs.append(x)
        us = shift(us)
    return xs, used
`,
    hint: '<code>us[1:] + [0.0]</code> drops the first element and appends a zero. In the loop, <code>u = us[0]</code> and then <code>us = shift(us)</code>.',
    tests: [
      ['shift drops the first input and pads with zero', `assert shift([1.0, 2.0, 3.0]) == [2.0, 3.0, 0.0], "got %r" % (shift([1.0, 2.0, 3.0]),)`],
      ['it brings the cart to the target despite the wind', `xs, used = run_mpc([3.0, 0.0], 80)\nassert len(xs) == 81 and len(used) == 80, "expected 81 states and 80 inputs, got %d and %d" % (len(xs), len(used))\nassert abs(xs[-1][0]) < 0.3 and abs(xs[-1][1]) < 0.1, "ended at position %.2f, speed %.2f, it should be near 0" % (xs[-1][0], xs[-1][1])`],
      ['it never pushes harder than the motor can', `xs, used = run_mpc([3.0, 0.0], 80)\nassert max(abs(u) for u in used) <= UMAX + 1e-9, "peak push %.2f, the limit is %.1f" % (max(abs(u) for u in used), UMAX)`],
      ['replanning beats one open-loop plan by a mile', `xs, used = run_mpc([3.0, 0.0], 80)\nopen_end = open_loop([3.0, 0.0], 80)\nprint("MPC ends %.2f m from the target, the open-loop plan %.2f m" % (abs(xs[-1][0]), abs(open_end[0])))\nassert abs(xs[-1][0]) * 10 < abs(open_end[0]), "MPC should end at least 10x closer than open loop"`],
      ['each plan starts from the last one, shifted', `calls = []\nreal_plan = plan\ndef spy(x0, us, iters=40):\n    out = real_plan(x0, us, iters)\n    calls.append((list(us), list(out)))\n    return out\nplan = spy\ntry:\n    run_mpc([3.0, 0.0], 3)\nfinally:\n    plan = real_plan\nassert len(calls) == 3, "plan() should run once per step, it ran %d times" % len(calls)\nassert calls[1][0] == shift(calls[0][1]), "the second plan should start from the first plan shifted by one step (warm start)"`],
    ],
  },
  {
    id: 'opt_real', course: 'opt', title: 'From these toys to real optimizers', kind: 'quiz',
    text: `<p>You have now built, in plain Python, the pieces of every modern planner and controller. What the real ones add:</p>
<ul><li><b>Exact gradients, fast.</b> We differentiated by nudging inputs. Real tools use automatic differentiation (${L('https://www.casadi.org', 'CASADI')}, ${L('https://drake.mit.edu', 'Drake')}, ${L('https://jax.readthedocs.io', 'JAX')}), which is exact and far cheaper, and many simulators now expose analytic derivatives.</li><li><b>Constraints as first-class citizens.</b> Our obstacle was a soft penalty and our torque limit a clamp. Real solvers (${L('https://osqp.org', 'OSQP')}, ${L('https://github.com/acados/acados', 'acados')}, IPOPT, SNOPT) handle hard equality and inequality constraints properly, and use second-order information so they need tens of iterations, not thousands.</li><li><b>Shooting vs collocation.</b> iLQR is a <i>shooting</i> method: the inputs are the unknowns and the states follow from the dynamics. <i>Direct collocation</i> makes the states unknowns too and enforces the dynamics as constraints, which copes better with long horizons and bad guesses.</li><li><b>Sampling-based MPC.</b> When dynamics have contact and no good gradient, methods like MPPI and ${L('https://github.com/google-deepmind/mujoco_mpc', 'MuJoCo MPC')} try thousands of random input sequences and average the best ones.</li><li><b>Learned pieces.</b> Today's robot policies often replace the optimizer with a network trained on data (the imitation zone), or use learned dynamics or value functions inside an MPC loop.</li></ul>
<p>The next stop for planning that mixes search and optimization is the Navigation Harbor zone, and for policies that skip the model entirely, the Imitation Island.</p>`,
    quiz: [
      { q: 'Gradient descent on a bowl that is steep in one direction and shallow in the other bounces around when the learning rate is large. What is the standard fix?', options: ['A smaller learning rate, or a method that uses curvature (momentum, Adam, Newton)', 'Run it for fewer steps', 'Start from a bigger number'], answer: 0 },
      { q: 'You double R in your LQR cost. What happens to the controller?', options: ['It pushes more gently and takes longer to settle', 'It pushes harder and settles sooner', 'Nothing, R only matters at the end'], answer: 0 },
      { q: 'Why does iLQR linearize the dynamics again at every iteration?', options: ['Because the trajectory changed, and a linear model is only accurate near the points it was built at', 'Because linearizing is cheap', 'Because LQR cannot use the same A twice'], answer: 0 },
      { q: 'A trajectory optimizer that starts from a straight line through a big obstacle may go around either side, or get stuck. Why?', options: ['It is gradient descent on a non-convex cost, so it finds a local minimum near where it started', 'The obstacle is too large', 'Optimizers cannot handle obstacles'], answer: 0 },
      { q: 'MPC computes a plan for 15 steps but only applies the first input. Why not apply all 15?', options: ['The model is imperfect, so replanning from the measured state corrects the errors before they build up', 'The later inputs are always worse', 'The motor cannot take more than one command'], answer: 0 },
      { q: 'What does a real MPC solver offer that clamping the plan does not?', options: ['Hard constraints on states and inputs that the plan is guaranteed to satisfy, solved with fast second-order methods', 'It runs without a model', 'It never needs a cost'], answer: 0 },
    ],
  },
];
