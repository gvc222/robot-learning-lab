// SLAM course: poses, scan matching (ICP), pose-graph optimization, loop closure. Pure Python, no numpy.
// Follows the "Mobile robots & delivery" course, whose single SLAM lesson only spreads the closing error linearly.
const L = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
const defined = (body) => `<div class="card" style="margin:8px 0"><b>Already defined for you</b>: ${body}</div>`;

export const COURSES_SLAM = [
  { id: 'slam', title: 'SLAM: scan matching, pose graphs, loop closure', blurb: 'Build the two halves of a SLAM system from scratch: an ICP front end and a pose-graph back end, then reject false loop closures.' },
];

// ── shared Python building blocks (each lesson's `pre` pastes what it needs) ──
const WRAP = `import math
def wrap(a):
    return math.atan2(math.sin(a), math.cos(a))
`;
const POSE = `def compose(a, b):
    c, s = math.cos(a[2]), math.sin(a[2])
    return (a[0] + c * b[0] - s * b[1], a[1] + s * b[0] + c * b[1], wrap(a[2] + b[2]))

def inverse(a):
    c, s = math.cos(a[2]), math.sin(a[2])
    return (-(c * a[0] + s * a[1]), -(-s * a[0] + c * a[1]), wrap(-a[2]))

def relative(a, b):
    return compose(inverse(a), b)
`;
const EDGE = `def edge_error(xi, xj, z):
    p = relative(xi, xj)
    return [p[0] - z[0], p[1] - z[1], wrap(p[2] - z[2])]

def jacobians(xi, xj):
    # derivatives of relative(xi, xj) with respect to xi (A) and xj (B), both 3x3
    c, s = math.cos(xi[2]), math.sin(xi[2])
    dx, dy = xj[0] - xi[0], xj[1] - xi[1]
    A = [[-c, -s, -s * dx + c * dy], [s, -c, -c * dx - s * dy], [0.0, 0.0, -1.0]]
    B = [[c, s, 0.0], [-s, c, 0.0], [0.0, 0.0, 1.0]]
    return A, B
`;
const LINALG = `def solve(A, b):
    # Gaussian elimination with partial pivoting: returns x with A x = b
    n = len(b)
    M = [row[:] + [b[i]] for i, row in enumerate(A)]
    for k in range(n):
        p = max(range(k, n), key=lambda r: abs(M[r][k]))
        M[k], M[p] = M[p], M[k]
        for r in range(k + 1, n):
            f = M[r][k] / M[k][k]
            if f:
                for c in range(k, n + 1):
                    M[r][c] -= f * M[k][c]
    x = [0.0] * n
    for k in range(n - 1, -1, -1):
        x[k] = (M[k][n] - sum(M[k][c] * x[c] for c in range(k + 1, n))) / M[k][k]
    return x

def mul_t(A, B):
    # A transposed times B, for 3x3 matrices
    return [[sum(A[k][i] * B[k][j] for k in range(3)) for j in range(3)] for i in range(3)]

def mul_tv(A, v):
    # A transposed times a 3-vector
    return [sum(A[k][i] * v[k] for k in range(3)) for i in range(3)]

def add_block(H, r, c, M, w):
    # H[r:r+3, c:c+3] += w * M
    for i in range(3):
        for j in range(3):
            H[r + i][c + j] += w * M[i][j]

def add_vec(b, r, v, w):
    # b[r:r+3] += w * v
    for i in range(3):
        b[r + i] += w * v[i]

def chain(odom):
    # dead reckoning: compose the relative motions one after another, starting at the origin
    poses = [(0.0, 0.0, 0.0)]
    for u in odom:
        poses.append(compose(poses[-1], u))
    return poses

def ate(est, gt):
    # absolute trajectory error: root-mean-square position error against the ground truth, in metres
    return math.sqrt(sum((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 for a, b in zip(est, gt)) / len(gt))
`;
const SOLVER = `def build_system(poses, edges):
    n = len(poses)
    H = [[0.0] * (3 * n) for _ in range(3 * n)]
    b = [0.0] * (3 * n)
    for (i, j, z, w) in edges:
        e = edge_error(poses[i], poses[j], z)
        A, B = jacobians(poses[i], poses[j])
        add_block(H, 3 * i, 3 * i, mul_t(A, A), w)
        add_block(H, 3 * i, 3 * j, mul_t(A, B), w)
        add_block(H, 3 * j, 3 * i, mul_t(B, A), w)
        add_block(H, 3 * j, 3 * j, mul_t(B, B), w)
        add_vec(b, 3 * i, mul_tv(A, e), w)
        add_vec(b, 3 * j, mul_tv(B, e), w)
    for k in range(3):
        H[k][k] += 1e6
    return H, b

def optimize(poses, edges, iters=8):
    for _ in range(iters):
        H, b = build_system(poses, edges)
        dx = solve(H, [-v for v in b])
        poses = [(p[0] + dx[3 * k], p[1] + dx[3 * k + 1], wrap(p[2] + dx[3 * k + 2])) for k, p in enumerate(poses)]
    return poses
`;
// a 4 m square driven once, with slightly wrong wheels (steady heading drift, noisy step lengths)
const SQUARE = `import random
def make_square(seed=3, side_steps=20, step=0.2):
    rnd = random.Random(seed)
    truth, odom = [], []
    for s in range(4):
        for k in range(side_steps):
            turn = math.pi / 2 if (k == 0 and s > 0) else 0.0
            truth.append((step, 0.0, turn))
            odom.append((step * (1 + rnd.gauss(0.0, 0.01)), rnd.gauss(0.0, 0.01) * step, turn + 0.006 + rnd.gauss(0.0, 0.004)))
    return truth, odom
`;
// 1.25 laps of the same square at 0.4 m per step: the last 10 steps retrace the first 10
const RUN = `import random
def make_run(seed=5, steps=50, step=0.4, side=10):
    rnd = random.Random(seed)
    truth, odom = [], []
    for k in range(steps):
        turn = math.pi / 2 if (k % side == 0 and k > 0) else 0.0
        truth.append((step, 0.0, turn))
        odom.append((step * (1 + rnd.gauss(0.01, 0.01)), rnd.gauss(0.0, 0.004), turn + 0.01 + rnd.gauss(0.0, 0.01)))
    return truth, odom
`;
// a room made of walls plus a box edge, sampled every \`step\` metres
const ROOM = `def walls(step):
    pts = []
    n = lambda length: int(round(length / step))
    for i in range(n(4.0) + 1): pts.append((i * step, 0.0))
    for i in range(1, n(3.0) + 1): pts.append((4.0, i * step))
    for i in range(1, n(2.0) + 1): pts.append((4.0 - i * step, 3.0))
    for i in range(1, n(1.5) + 1): pts.append((0.0, i * step))
    for i in range(n(0.5) + 1): pts.append((1.5 + i * step, 1.0 + i * step))
    return pts

def apply(T, pts):
    c, s = math.cos(T[2]), math.sin(T[2])
    return [(c * x - s * y + T[0], s * x + c * y + T[1]) for x, y in pts]

def match(src, dst):
    # for every source point, the closest destination point
    return [min(dst, key=lambda q: (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2) for p in src]
`;

export const MORE_SLAM = [
  {
    id: 'slamintro', course: 'slam', title: 'What SLAM actually computes', kind: 'quiz',
    text: `<p>The mobile-robots course gave you the pieces: odometry that drifts, a Kalman filter, an occupancy grid. <b>SLAM</b> asks for the hard part, getting the pose <i>and</i> the map without GPS and without a map to start from. A map needs poses (to know where each scan was taken), and a pose needs a map (to know where you are). Each depends on the other.</p>
<p>Modern systems split the work in two:</p>
<ul><li><b>Front end</b>: turns raw sensor data into <i>relative</i> constraints. “Between scan 41 and scan 42 the robot moved 0.2 m forward and turned 1°” (scan matching, or visual feature tracking). It also spots <b>loop closures</b>: “this view looks like scan 7”.</li><li><b>Back end</b>: collects every constraint into a <b>pose graph</b> (nodes are robot poses, edges are measured relative motions) and finds the set of poses that disagrees least with all of them: a nonlinear least-squares problem.</li></ul>
<p>In this course you build one of each from scratch, in plain Python: the pose math, <b>ICP</b> scan matching (front end), a <b>Gauss-Newton pose-graph optimizer</b> (back end), and the check that stops a <b>false loop closure</b> from wrecking your map. The real systems (${L('https://github.com/SteveMacenski/slam_toolbox', 'slam_toolbox')}, ${L('https://github.com/cartographer-project/cartographer', 'Cartographer')}, ${L('https://github.com/UZ-SLAMLab/ORB_SLAM3', 'ORB-SLAM3')}) are these same ideas with sparse linear algebra, robust costs and many engineering details.</p>`,
    quiz: [
      { q: 'What is a node in a pose graph?', options: ['A lidar beam', 'One robot pose at one moment', 'A wall in the map'], answer: 1 },
      { q: 'What does an edge in the graph store?', options: ['A measured relative motion between two poses', 'The distance to the goal', 'A wheel speed'], answer: 0 },
      { q: 'Which part of a SLAM system notices “I have been here before”?', options: ['Back end', 'Front end', 'The motor controller'], answer: 1 },
      { q: 'Why does dead reckoning alone not give a usable map?', options: ['Errors add up with distance and are never corrected', 'Wheels cannot measure distance', 'It needs a GPU'], answer: 0 },
    ],
  },
  {
    id: 'slam_pose', course: 'slam', title: 'Poses: compose, invert, relative',
    text: `<p>Everything in SLAM is built from one operation. A <b>pose</b> is <code>(x, y, θ)</code>: where a robot is, and which way it faces. A <b>relative motion</b> <code>(dx, dy, dθ)</code> is described in the robot's <i>own</i> frame: “1 m forward, 0.2 m to the left, turn 10°”.</p>
<p><b>compose(a, b)</b> applies motion <code>b</code> starting from pose <code>a</code>. You have to rotate <code>b</code>'s offset into <code>a</code>'s heading first:</p>
<p class="mono">x = a.x + cos(a.θ)·b.x − sin(a.θ)·b.y<br>y = a.y + sin(a.θ)·b.x + cos(a.θ)·b.y<br>θ = a.θ + b.θ</p>
<p><b>inverse(a)</b> is the pose that undoes <code>a</code>, so <code>compose(a, inverse(a))</code> is the origin. <b>relative(a, b)</b> answers “how do I get from pose <code>a</code> to pose <code>b</code>?”, which is <code>compose(inverse(a), b)</code>. It is the thing an edge in a pose graph measures.</p>
${defined('<code>math</code> and <code>wrap(angle)</code>, which maps any angle into (−π, π]. Always wrap headings: 3.1 rad and −3.1 rad are only 0.083 rad apart.')}
<p><b>Your task</b>: write <code>compose</code>, <code>inverse</code> and <code>relative</code>. For the inverse, the translation is the old translation rotated by <code>−θ</code> and negated.</p>`,
    pre: WRAP,
    starter: `def compose(a, b):
    c, s = math.cos(a[2]), math.sin(a[2])
    return (a[0] + ..., a[1] + ..., wrap(a[2] + b[2]))

def inverse(a):
    c, s = math.cos(a[2]), math.sin(a[2])
    return (..., ..., wrap(-a[2]))

def relative(a, b):
    return ...
`,
    solution: `def compose(a, b):
    c, s = math.cos(a[2]), math.sin(a[2])
    return (a[0] + c * b[0] - s * b[1], a[1] + s * b[0] + c * b[1], wrap(a[2] + b[2]))

def inverse(a):
    c, s = math.cos(a[2]), math.sin(a[2])
    return (-(c * a[0] + s * a[1]), -(-s * a[0] + c * a[1]), wrap(-a[2]))

def relative(a, b):
    return compose(inverse(a), b)
`,
    hint: 'compose: <code>c * b[0] - s * b[1]</code> and <code>s * b[0] + c * b[1]</code>. inverse: x = <code>-(c * a[0] + s * a[1])</code>, y = <code>-(-s * a[0] + c * a[1])</code>. relative: <code>compose(inverse(a), b)</code>.',
    tests: [
      ['moving from the origin does not rotate the motion', `p = compose((0, 0, 0), (1, 2, 0.5))\nassert abs(p[0] - 1) < 1e-9 and abs(p[1] - 2) < 1e-9 and abs(p[2] - 0.5) < 1e-9, "got %r" % (p,)`],
      ['the motion is rotated into the robot heading', `p = compose((1, 0, math.pi / 2), (1, 0, 0))\nassert abs(p[0] - 1) < 1e-9 and abs(p[1] - 1) < 1e-9 and abs(p[2] - math.pi / 2) < 1e-9, "facing +y, 1 m forward should land at (1, 1), got %r" % (p,)`],
      ['headings are wrapped', `p = compose((0, 0, 3.0), (0, 0, 3.0))\nassert abs(p[2] - (6.0 - 2 * math.pi)) < 1e-9, "6 rad should wrap to %.3f, got %r" % (6.0 - 2 * math.pi, p[2])`],
      ['a pose composed with its inverse is the origin', `for a in [(1.0, 2.0, 0.7), (-3.0, 0.5, -2.5), (0.2, -0.4, 3.0)]:\n    o = compose(a, inverse(a))\n    assert abs(o[0]) < 1e-9 and abs(o[1]) < 1e-9 and abs(o[2]) < 1e-9, "compose(a, inverse(a)) should be (0, 0, 0), got %r for a = %r" % (o, a)`],
      ['relative undoes compose', `a, b = (1.0, 2.0, 0.7), (0.5, -0.2, 0.3)\nr = relative(a, compose(a, b))\nassert all(abs(u - v) < 1e-9 for u, v in zip(r, b)), "relative(a, compose(a, b)) should give b back, got %r" % (r,)`],
      ['relative is how b looks from a', `r = relative((2, 1, math.pi / 2), (2, 3, math.pi / 2))\nassert abs(r[0] - 2) < 1e-9 and abs(r[1]) < 1e-9 and abs(r[2]) < 1e-9, "b is 2 m straight ahead of a, got %r" % (r,)`],
    ],
  },
  {
    id: 'slam_icp', course: 'slam', title: 'Front end: scan matching with ICP', viz: 'icplab',
    text: `<p>How does a robot measure “between these two scans I moved 0.2 m forward”? It lines the scans up. <b>ICP</b> (iterative closest point) is the classic way, and it is just two steps repeated:</p>
<ol><li><b>Match</b>: for every point of the new scan, find the closest point of the reference.</li><li><b>Align</b>: find the rotation and shift that best lays each point on its match, apply it, and go back to 1.</li></ol>
<p>Step 2 has a closed-form answer when you know the pairs. Subtract each cloud's centroid, then the best rotation is <code>θ = atan2(Σ (aₓ·b_y − a_y·bₓ), Σ (aₓ·bₓ + a_y·b_y))</code>, summed over the centred pairs <code>a</code> (source) and <code>b</code> (destination). The shift is then whatever moves the rotated source centroid onto the destination centroid.</p>
${defined('<code>apply(T, pts)</code> moves points by a pose, <code>match(src, dst)</code> returns the closest destination point for every source point, plus <code>compose</code>. <code>coarse</code> is a new scan (a point every 10 cm, seen from where the robot now stands), <code>dense</code> is the reference map (a point every 2 cm), both of the same room.')}
<p><b>Your task</b>: write <code>best_transform(src, dst)</code> for <i>known</i> pairs (<code>src[i]</code> belongs with <code>dst[i]</code>), returning <code>(tx, ty, θ)</code> such that rotating each source point by θ and adding <code>(tx, ty)</code> lands on its partner. Then write <code>icp(src, dst, iters)</code>: match, find the step, accumulate it into <code>T</code> with <code>compose(step, T)</code>, repeat. It returns the pose of the robot in the map. ICP gets close, not exact, and it can get stuck if the scans start too far apart; that is why a front end gives its answer an uncertainty and why a back end needs loop closures.</p>`,
    pre: WRAP + `def compose(a, b):
    c, s = math.cos(a[2]), math.sin(a[2])
    return (a[0] + c * b[0] - s * b[1], a[1] + s * b[0] + c * b[1], wrap(a[2] + b[2]))

def inverse(a):
    c, s = math.cos(a[2]), math.sin(a[2])
    return (-(c * a[0] + s * a[1]), -(-s * a[0] + c * a[1]), wrap(-a[2]))
` + ROOM + `dense = walls(0.02)
coarse = walls(0.1)
TRUE_POSE = (0.35, -0.25, 0.20)
scan = apply(inverse(TRUE_POSE), coarse)   # what the lidar sees from TRUE_POSE, in the robot's own frame
`,
    starter: `def best_transform(src, dst):
    n = len(src)
    cs = (sum(p[0] for p in src) / n, sum(p[1] for p in src) / n)
    cd = (sum(p[0] for p in dst) / n, sum(p[1] for p in dst) / n)
    dot = cross = 0.0
    for p, q in zip(src, dst):
        ax, ay = p[0] - cs[0], p[1] - cs[1]
        bx, by = q[0] - cd[0], q[1] - cd[1]
        dot += ...
        cross += ...
    th = math.atan2(cross, dot)
    c, s = math.cos(th), math.sin(th)
    # shift that puts the rotated source centroid on the destination centroid
    return (cd[0] - ..., cd[1] - ..., th)

def icp(src, dst, iters=30):
    T = (0.0, 0.0, 0.0)
    for _ in range(iters):
        moved = apply(T, src)
        pairs = match(moved, dst)
        step = ...
        T = ...
    return T
`,
    solution: `def best_transform(src, dst):
    n = len(src)
    cs = (sum(p[0] for p in src) / n, sum(p[1] for p in src) / n)
    cd = (sum(p[0] for p in dst) / n, sum(p[1] for p in dst) / n)
    dot = cross = 0.0
    for p, q in zip(src, dst):
        ax, ay = p[0] - cs[0], p[1] - cs[1]
        bx, by = q[0] - cd[0], q[1] - cd[1]
        dot += ax * bx + ay * by
        cross += ax * by - ay * bx
    th = math.atan2(cross, dot)
    c, s = math.cos(th), math.sin(th)
    return (cd[0] - (c * cs[0] - s * cs[1]), cd[1] - (s * cs[0] + c * cs[1]), th)

def icp(src, dst, iters=30):
    T = (0.0, 0.0, 0.0)
    for _ in range(iters):
        moved = apply(T, src)
        pairs = match(moved, dst)
        step = best_transform(moved, pairs)
        T = compose(step, T)
    return T
`,
    hint: 'dot: <code>ax * bx + ay * by</code>, cross: <code>ax * by - ay * bx</code>. Shift: <code>cd[0] - (c * cs[0] - s * cs[1])</code> and <code>cd[1] - (s * cs[0] + c * cs[1])</code>. In icp: <code>step = best_transform(moved, pairs)</code> and <code>T = compose(step, T)</code>.',
    tests: [
      ['known pairs: a pure shift is recovered', `src = [(0, 0), (1, 0), (0, 2), (3, 1)]\nT = best_transform(src, [(x + 0.5, y - 1.0) for x, y in src])\nassert abs(T[0] - 0.5) < 1e-9 and abs(T[1] + 1.0) < 1e-9 and abs(T[2]) < 1e-9, "got %r" % (T,)`],
      ['known pairs: rotation and shift are recovered', `src = [(0, 0), (1, 0), (0, 2), (3, 1), (2, -1)]\nTt = (0.3, -0.2, 0.6)\nT = best_transform(src, apply(Tt, src))\nassert all(abs(u - v) < 1e-9 for u, v in zip(T, Tt)), "wanted %r, got %r" % (Tt, T)`],
      ['identical clouds give the identity', `T = best_transform(coarse, coarse)\nassert all(abs(v) < 1e-9 for v in T), "got %r" % (T,)`],
      ['ICP lines the scan up with the map', `T = icp(scan, dense)\nerr = math.hypot(T[0] - TRUE_POSE[0], T[1] - TRUE_POSE[1])\nassert err < 0.03, "position off by %.3f m (wanted under 0.03), got %r" % (err, T)\nassert abs(wrap(T[2] - TRUE_POSE[2])) < 0.02, "heading off by %.3f rad, got %r" % (abs(wrap(T[2] - TRUE_POSE[2])), T)`],
      ['ICP survives 1 cm of sensor noise', `import random\nrnd = random.Random(2)\nnoisy = [(x + rnd.gauss(0, 0.01), y + rnd.gauss(0, 0.01)) for x, y in scan]\nT = icp(noisy, dense)\nerr = math.hypot(T[0] - TRUE_POSE[0], T[1] - TRUE_POSE[1])\nassert err < 0.04 and abs(wrap(T[2] - TRUE_POSE[2])) < 0.03, "with noise: off by %.3f m, got %r" % (err, T)`],
      ['more iterations do not make it worse', `e = lambda T: math.hypot(T[0] - TRUE_POSE[0], T[1] - TRUE_POSE[1])\nassert e(icp(scan, dense, 30)) <= e(icp(scan, dense, 1)), "30 iterations should be at least as close as 1"\nassert e(icp(scan, dense, 1)) > 0.1, "one step should not be enough from this far away"`],
    ],
  },
  {
    id: 'slam_edge', course: 'slam', title: 'The error of one edge',
    text: `<p>Now the back end. Say the front end told us: “pose <code>j</code> is at <code>z</code> as seen from pose <code>i</code>” (an <b>edge</b>). Our current guess for the poses says something slightly different. The <b>residual</b> of that edge is the difference:</p>
<p class="mono">e = relative(xᵢ, xⱼ) − z</p>
<p>Zero means the guess agrees with the measurement. The optimizer's whole job is to pick every pose so that all residuals together are as small as possible (the sum of their squares, each weighted by how much you trust that edge).</p>
<p>One trap: the angle part. If the guess says the heading difference is +3.1 rad and the measurement says −3.1, the plain subtraction is 6.2 rad, but the real disagreement is only 0.083 rad. <b>Wrap the angle error.</b> Skip this and the optimizer will spin the robot by almost a full turn to "fix" a tiny error.</p>
${defined('everything from the pose lesson: <code>compose</code>, <code>inverse</code>, <code>relative</code>, <code>wrap</code>, and <code>jacobians(xi, xj)</code>, which returns the two 3×3 derivative matrices of <code>relative(xi, xj)</code> that you will need in the next lesson.')}
<p><b>Your task</b>: write <code>edge_error(xi, xj, z)</code> returning <code>[ex, ey, eθ]</code>.</p>`,
    pre: WRAP + POSE + `def jacobians(xi, xj):
    c, s = math.cos(xi[2]), math.sin(xi[2])
    dx, dy = xj[0] - xi[0], xj[1] - xi[1]
    A = [[-c, -s, -s * dx + c * dy], [s, -c, -c * dx - s * dy], [0.0, 0.0, -1.0]]
    B = [[c, s, 0.0], [-s, c, 0.0], [0.0, 0.0, 1.0]]
    return A, B
`,
    starter: `def edge_error(xi, xj, z):
    p = relative(xi, xj)
    return [..., ..., ...]
`,
    solution: `def edge_error(xi, xj, z):
    p = relative(xi, xj)
    return [p[0] - z[0], p[1] - z[1], wrap(p[2] - z[2])]
`,
    hint: 'The first two are plain differences, <code>p[0] - z[0]</code> and <code>p[1] - z[1]</code>. The third needs <code>wrap(p[2] - z[2])</code>.',
    tests: [
      ['no error when the guess matches the measurement', `xi, xj = (1.0, 2.0, 0.4), (3.0, 2.5, 1.0)\ne = edge_error(xi, xj, relative(xi, xj))\nassert all(abs(v) < 1e-9 for v in e), "got %r" % (e,)`],
      ['the error is the difference in the robot frame', `e = edge_error((0, 0, 0), (1.0, 0, 0), (0.8, 0.1, 0.0))\nassert abs(e[0] - 0.2) < 1e-9 and abs(e[1] + 0.1) < 1e-9 and abs(e[2]) < 1e-9, "got %r" % (e,)`],
      ['a heading error across the +π/−π seam is small', `e = edge_error((0, 0, 3.1), (0, 0, -3.1), (0, 0, 0.0))\nassert abs(e[2] - (2 * math.pi - 6.2)) < 1e-9, "the heading error should be %.3f, got %r" % (2 * math.pi - 6.2, e[2])`],
      ['it agrees with the jacobians you are given', `xi, xj, z = (0.5, -0.3, 0.8), (1.7, 0.4, 1.3), (1.0, 0.5, 0.3)\nA, B = jacobians(xi, xj)\nh = 1e-6\nfor col in range(3):\n    xp = list(xj); xp[col] += h\n    e0, e1 = edge_error(xi, xj, z), edge_error(xi, tuple(xp), z)\n    for row in range(3):\n        d = (e1[row] - e0[row]) / h\n        assert abs(d - B[row][col]) < 1e-4, "d error[%d] / d xj[%d] is %.4f numerically but the jacobian says %.4f" % (row, col, d, B[row][col])`],
    ],
  },
  {
    id: 'slam_optimize', course: 'slam', title: 'Back end: optimize the pose graph',
    text: `<p>Here is the whole back end. We want poses <code>x</code> minimizing <code>Σ w · eᵀe</code> over all edges. That is nonlinear (rotations), so <b>Gauss-Newton</b> solves it by pretending it is linear around the current guess, solving, and repeating:</p>
<ol><li>For each edge, compute its residual <code>e</code> and its two Jacobians <code>A</code> (with respect to pose <code>i</code>) and <code>B</code> (pose <code>j</code>).</li><li>Add to a big matrix <code>H</code> and vector <code>b</code>: <code>H[i,i] += w AᵀA</code>, <code>H[i,j] += w AᵀB</code>, <code>H[j,i] += w BᵀA</code>, <code>H[j,j] += w BᵀB</code>, <code>b[i] += w Aᵀe</code>, <code>b[j] += w Bᵀe</code>.</li><li>Solve <code>H Δ = −b</code> and add <code>Δ</code> to every pose.</li></ol>
<p>Every edge touches only two poses, so <code>H</code> is mostly zeros. Real libraries (${L('https://gtsam.org', 'GTSAM')}, ${L('https://github.com/RainerKuemmerle/g2o', 'g2o')}, ${L('http://ceres-solver.org', 'Ceres')}) exploit that to handle hundreds of thousands of poses; here a dense solve is fine for a hundred.</p>
<p>One more detail: measurements only say how poses relate to <i>each other</i>, so the whole map could slide or spin without changing a residual. The code pins pose 0 by adding a huge number to the first 3×3 corner of <code>H</code>.</p>
${defined('<code>edge_error</code>, <code>jacobians</code>, <code>solve(A, b)</code>, the helpers <code>mul_t(A, B)</code> (AᵀB), <code>mul_tv(A, v)</code> (Aᵀv), <code>add_block(H, row, col, M, w)</code>, <code>add_vec(b, row, v, w)</code>, <code>chain(odom)</code> (dead reckoning) and <code>ate(est, truth)</code> (trajectory error in metres). <code>make_square()</code> drives a 4 m square with imperfect wheels and returns <code>(truth, odom)</code>.')}
<p><b>Your task</b>: finish <code>build_system</code> (the remaining blocks and the <code>b</code> vector for pose <code>j</code>) and the update step in <code>optimize</code>. Pose <code>k</code> lives at rows <code>3k … 3k+2</code>; wrap the heading after adding.</p>`,
    pre: WRAP + POSE + EDGE + LINALG + SQUARE,
    starter: `def build_system(poses, edges):
    n = len(poses)
    H = [[0.0] * (3 * n) for _ in range(3 * n)]
    b = [0.0] * (3 * n)
    for (i, j, z, w) in edges:
        e = edge_error(poses[i], poses[j], z)
        A, B = jacobians(poses[i], poses[j])
        add_block(H, 3 * i, 3 * i, mul_t(A, A), w)
        add_block(H, 3 * i, 3 * j, ..., w)
        add_block(H, ..., ..., mul_t(B, A), w)
        add_block(H, ..., ..., ..., w)
        add_vec(b, 3 * i, mul_tv(A, e), w)
        add_vec(b, ..., ..., w)
    for k in range(3):
        H[k][k] += 1e6      # pin pose 0 so the map cannot float away
    return H, b

def optimize(poses, edges, iters=8):
    for _ in range(iters):
        H, b = build_system(poses, edges)
        dx = solve(H, [-v for v in b])
        poses = [(p[0] + ..., p[1] + ..., wrap(p[2] + ...)) for k, p in enumerate(poses)]
    return poses
`,
    solution: `def build_system(poses, edges):
    n = len(poses)
    H = [[0.0] * (3 * n) for _ in range(3 * n)]
    b = [0.0] * (3 * n)
    for (i, j, z, w) in edges:
        e = edge_error(poses[i], poses[j], z)
        A, B = jacobians(poses[i], poses[j])
        add_block(H, 3 * i, 3 * i, mul_t(A, A), w)
        add_block(H, 3 * i, 3 * j, mul_t(A, B), w)
        add_block(H, 3 * j, 3 * i, mul_t(B, A), w)
        add_block(H, 3 * j, 3 * j, mul_t(B, B), w)
        add_vec(b, 3 * i, mul_tv(A, e), w)
        add_vec(b, 3 * j, mul_tv(B, e), w)
    for k in range(3):
        H[k][k] += 1e6
    return H, b

def optimize(poses, edges, iters=8):
    for _ in range(iters):
        H, b = build_system(poses, edges)
        dx = solve(H, [-v for v in b])
        poses = [(p[0] + dx[3 * k], p[1] + dx[3 * k + 1], wrap(p[2] + dx[3 * k + 2])) for k, p in enumerate(poses)]
    return poses
`,
    hint: 'Same pattern as the lines you are given: <code>mul_t(A, B)</code> goes at (3i, 3j), <code>mul_t(B, A)</code> at (3j, 3i), <code>mul_t(B, B)</code> at (3j, 3j), and <code>mul_tv(B, e)</code> into <code>b</code> at row 3j. Update: pose <code>k</code> moves by <code>dx[3*k]</code>, <code>dx[3*k+1]</code>, <code>dx[3*k+2]</code>.',
    tests: [
      ['H is symmetric', `poses = chain([(1.0, 0.0, 0.3), (1.0, 0.1, -0.2), (0.5, 0.0, 0.4)])\nedges = [(0, 1, (1.0, 0.0, 0.3), 1.0), (1, 2, (1.0, 0.1, -0.2), 1.0), (2, 3, (0.5, 0.0, 0.4), 2.0), (0, 3, (1.5, 1.0, 0.2), 5.0)]\nH, b = build_system(poses, edges)\nn = len(H)\nassert all(abs(H[r][c] - H[c][r]) < 1e-9 for r in range(n) for c in range(n)), "H should equal its transpose: check that the (j, i) block uses mul_t(B, A)"`],
      ['consistent edges leave the poses alone', `truth, odom = make_square()\ngt = chain(truth)\nedges = [(k, k + 1, truth[k], 1.0) for k in range(len(truth))]\nout = optimize(gt, edges)\nassert ate(out, gt) < 1e-6, "poses that already satisfy every edge should not move, they moved %.6f m" % ate(out, gt)`],
      ['a straight line shares the blame evenly', `odom = [(1.0, 0.0, 0.0)] * 3\nposes = chain(odom)\nedges = [(k, k + 1, odom[k], 1.0) for k in range(3)] + [(0, 3, (2.7, 0.0, 0.0), 1.0)]\nout = optimize(poses, edges)\nxs = [p[0] for p in out]\nwant = [0.0, 0.925, 1.85, 2.775]\nassert all(abs(a - b) < 1e-4 for a, b in zip(xs, want)), "three 1 m steps plus a loop that says 2.7 m: every step should shrink to 0.925, wanted %r, got %r" % (want, [round(v, 4) for v in xs])`],
      ['a heavier edge wins the argument', `odom = [(1.0, 0.0, 0.0)] * 3\nposes = chain(odom)\nedges = [(k, k + 1, odom[k], 1.0) for k in range(3)] + [(0, 3, (2.7, 0.0, 0.0), 1000.0)]\nout = optimize(poses, edges)\nassert abs(out[3][0] - 2.7) < 0.01, "with weight 1000 on the loop edge the end should be near 2.7, got %.4f" % out[3][0]`],
      ['closing the loop pulls the square back', `truth, odom = make_square()\ngt = chain(truth); dr = chain(odom)\nn = len(gt)\nedges = [(k, k + 1, odom[k], 1.0) for k in range(len(odom))] + [(0, n - 1, relative(gt[0], gt[-1]), 100.0)]\nout = optimize(dr, edges)\nassert ate(dr, gt) > 0.5, "dead reckoning should be off by more than 0.5 m"\nassert ate(out, gt) < 0.15, "after optimizing, the trajectory error should be under 0.15 m, got %.3f" % ate(out, gt)\nassert math.hypot(out[-1][0] - gt[-1][0], out[-1][1] - gt[-1][1]) < 0.05, "the end pose should be back where the loop says it is"`],
      ['headings stay wrapped', `truth, odom = make_square()\nn = len(truth) + 1\nedges = [(k, k + 1, odom[k], 1.0) for k in range(len(odom))] + [(0, n - 1, relative(chain(truth)[0], chain(truth)[-1]), 100.0)]\nout = optimize(chain(odom), edges)\nassert all(-math.pi <= p[2] <= math.pi for p in out), "every heading should be inside (-π, π]"`],
    ],
  },
  {
    id: 'slam_loops', course: 'slam', title: 'Rejecting a false loop closure', viz: 'slamgraph',
    text: `<p>A loop closure is the most valuable edge in SLAM and the most dangerous. One true loop removes the accumulated drift. One <b>false</b> loop (two corridors that look identical, a hallway of identical doors: <i>perceptual aliasing</i>) tells the optimizer two far-apart places are the same, and it will happily fold your map in half to agree.</p>
<p>So before an edge goes into the graph, it gets a sanity check against what the rest of the graph already believes. Dead reckoning drifts, but not <i>that</i> much: after 5 m of driving, the odometry's idea of the relative pose might be off by 30 cm, not 4 m. So: <b>accept a loop only if it disagrees with the odometry estimate by less than a margin that grows with the distance driven between the two poses</b>:</p>
<p class="mono">accept if error ≤ base + rate × path_length</p>
<p>The lab drives 1.25 laps of the square. The last 10 steps retrace the first 10, so true loops exist between poses (0, 40), (5, 45) and (10, 50). The vision system also reports two false ones: (10, 30) and (15, 35), which are on opposite sides of the square.</p>
${defined('everything from the last lesson including <code>optimize</code> and <code>ate</code>, plus <code>truth</code>, <code>odom</code>, <code>gt</code> (ground-truth poses), <code>dr</code> (dead-reckoned poses) and <code>loops</code>, a list of candidate <code>(i, j, z)</code> loop closures where <code>z</code> is the measured relative pose of <code>j</code> as seen from <code>i</code>.')}
<p><b>Your task</b>: write <code>path_length(odom, i, j)</code> (distance driven from pose <code>i</code> to pose <code>j</code>), <code>loop_error(poses, i, j, z)</code> (distance between the relative translation the poses imply and <code>z</code>'s translation), and <code>filter_loops(poses, odom, loops, base, rate)</code> returning the loops that pass the check.</p>`,
    pre: WRAP + POSE + EDGE + LINALG + SOLVER + RUN + `truth, odom = make_run()
gt = chain(truth)
dr = chain(odom)
loops = [(0, 40, relative(gt[0], gt[40])), (5, 45, relative(gt[5], gt[45])), (10, 50, relative(gt[10], gt[50])),
         (10, 30, (0.05, 0.0, 0.0)), (15, 35, (0.02, -0.03, 0.01))]
def run_slam(use):
    edges = [(k, k + 1, odom[k], 1.0) for k in range(len(odom))] + [(i, j, z, 50.0) for (i, j, z) in use]
    return optimize(dr, edges, 6)
`,
    starter: `def path_length(odom, i, j):
    return sum(... for u in odom[i:j])

def loop_error(poses, i, j, z):
    p = relative(poses[i], poses[j])
    return ...

def filter_loops(poses, odom, loops, base=0.3, rate=0.15):
    keep = []
    for (i, j, z) in loops:
        if ...:
            keep.append((i, j, z))
    return keep
`,
    solution: `def path_length(odom, i, j):
    return sum(math.hypot(u[0], u[1]) for u in odom[i:j])

def loop_error(poses, i, j, z):
    p = relative(poses[i], poses[j])
    return math.hypot(p[0] - z[0], p[1] - z[1])

def filter_loops(poses, odom, loops, base=0.3, rate=0.15):
    keep = []
    for (i, j, z) in loops:
        if loop_error(poses, i, j, z) <= base + rate * path_length(odom, i, j):
            keep.append((i, j, z))
    return keep
`,
    hint: 'Each odometry step is <code>(dx, dy, dθ)</code>, so its length is <code>math.hypot(u[0], u[1])</code>, and <code>odom[i:j]</code> are the steps between pose i and pose j. The error is <code>math.hypot(p[0] - z[0], p[1] - z[1])</code>. The test: <code>loop_error(poses, i, j, z) &lt;= base + rate * path_length(odom, i, j)</code>.',
    tests: [
      ['path_length adds up the steps between two poses', `L = path_length(odom, 0, 10)\nwant = sum(math.hypot(u[0], u[1]) for u in odom[:10])\nassert abs(L - want) < 1e-9 and 3.5 < L < 4.5, "10 steps of about 0.4 m should be about 4 m, got %r" % (L,)`],
      ['loop_error is zero when the loop agrees with the poses', `p = relative(dr[3], dr[9])\nassert loop_error(dr, 3, 9, p) < 1e-9\nassert abs(loop_error(dr, 3, 9, (p[0] + 0.5, p[1], p[2])) - 0.5) < 1e-9, "0.5 m off in x should give 0.5"`],
      ['the margin grows with the distance driven', `p = relative(dr[10], dr[12])\nz = (p[0] + 1.0, p[1], p[2])      # 1 m off, after only 0.8 m of driving\nassert filter_loops(dr, odom, [(10, 12, z)]) == [], "1 m of disagreement after 0.8 m of driving should be rejected"\nq = relative(dr[0], dr[40])\nz2 = (q[0] + 1.0, q[1], q[2])     # the same 1 m, after 16 m of driving\nassert len(filter_loops(dr, odom, [(0, 40, z2)])) == 1, "1 m of disagreement after 16 m of driving is normal drift: keep it"`],
      ['true loops stay, false loops go', `kept = {(i, j) for (i, j, z) in filter_loops(dr, odom, loops)}\nassert kept == {(0, 40), (5, 45), (10, 50)}, "kept %r, wanted the three real loops (0, 40), (5, 45), (10, 50)" % sorted(kept)`],
      ['without the check, two bad edges ruin the map', `bad = ate(run_slam(loops), gt)\nassert bad > 1.0, "with all five loops the trajectory error should blow up, got %.2f m" % bad\nprint("with every candidate loop: %.2f m" % bad)`],
      ['with the check, the loop corrects the drift', `kept = filter_loops(dr, odom, loops)\ngood = ate(run_slam(kept), gt)\nprint("dead reckoning: %.2f m   after gating + optimizing: %.2f m" % (ate(dr, gt), good))\nassert good < 0.1, "trajectory error should be under 0.1 m, got %.3f" % good\nassert good < ate(dr, gt) / 5, "it should beat dead reckoning by at least 5x"`],
    ],
  },
  {
    id: 'slam_real', course: 'slam', title: 'From this toy to a real SLAM stack', kind: 'quiz',
    text: `<p>You have now written the core of every graph-based SLAM system. What the real ones add:</p>
<ul><li><b>Sparse solvers.</b> Your <code>H</code> is almost all zeros. ${L('https://gtsam.org', 'GTSAM')}, ${L('https://github.com/RainerKuemmerle/g2o', 'g2o')} and ${L('http://ceres-solver.org', 'Ceres')} store only the blocks that exist and factor them smartly, so a graph of 100,000 poses solves in a fraction of a second. ${L('https://gtsam.org/2019/09/20/isam2-incremental.html', 'iSAM2')} even updates the solution incrementally as new edges arrive.</li><li><b>Information matrices, not scalar weights.</b> A scan match is confident across a wall and unsure along it. Each real edge carries a 3×3 covariance saying so.</li><li><b>Robust costs and switchable constraints.</b> Instead of a hard accept/reject gate, a robust cost (Huber, Cauchy) or a learned switch lets the optimizer down-weight a suspicious edge itself.</li><li><b>Better front ends.</b> Point-to-line ICP, correlative scan matching, NDT, or visual features and bundle adjustment (ORB-SLAM3); place recognition with bag-of-words or learned descriptors to propose loops in the first place.</li><li><b>Maps you can use.</b> After optimizing, the scans are re-projected through the corrected poses into an occupancy grid (the lidar-mapping lesson), which is what Nav2 plans on.</li></ul>
<p>To run the real thing on a simulated robot, the <b>Project: SLAM and navigation</b> lesson at the end of the mobile-robots course has the commands.</p>`,
    quiz: [
      { q: 'Your robot drives 200 m in a long corridor, ends where it started, and a loop closure says so. What happens to the poses in the middle when you optimize?', options: ['They are all shifted a little, each by how much its distance from the anchored start allows', 'They stay exactly where odometry put them', 'Only the last pose moves'], answer: 0 },
      { q: 'Two hallways with identical doors fool the place recognizer. What is the standard defence?', options: ['Check each candidate loop against the odometry, or use a robust cost', 'Drive faster', 'Use a bigger map'], answer: 0 },
      { q: 'Why do real back ends use sparse matrices?', options: ['Each edge links only two poses, so H is mostly zeros', 'Dense matrices are less accurate', 'Python cannot store dense matrices'], answer: 0 },
      { q: 'A scan match is sure of the distance to a wall but not of how far along the wall it is. How does a real edge express that?', options: ['With a covariance (information matrix) that is tight in one direction and loose in the other', 'It cannot', 'By dropping the edge'], answer: 0 },
      { q: 'Why does the optimizer pin pose 0?', options: ['Relative measurements cannot fix where the whole map sits, so without it the problem has no unique answer', 'To save memory', 'Because the robot starts at zero speed'], answer: 0 },
    ],
  },
];
