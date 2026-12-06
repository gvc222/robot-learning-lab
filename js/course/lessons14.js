// Robot learning interview prep: the ideas that robot learning interviews (research internships, ML engineer and
// research engineer roles) ask you to explain or implement from scratch. Pure Python, no numpy, so you cannot hide
// behind a library call. Fills the Interview Dojo zone on the map.
const L = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
const defined = (body) => `<div class="card" style="margin:8px 0"><b>Already defined for you</b>: ${body}</div>`;
const asked = (q) => `<div class="card" style="margin:8px 0;border-left:3px solid #f2d95c"><b>How it comes up in interviews</b>: ${q}</div>`;

export const COURSES_IQ = [
  { id: 'interview', title: 'Robot learning interview prep', blurb: 'DAgger, action chunking, attention, rotations, action tokens, policy gradients and PPO: implement each from scratch, then a mock interview and a study plan.' },
];

export const MORE_IQ = [
  {
    id: 'iq_dagger', course: 'interview', title: 'Covariate shift and DAgger',
    text: `<p>Behaviour cloning trains on the states the <i>expert</i> visited. At test time the policy runs on the states <i>it</i> visits, and the two are not the same: the policy makes a small mistake, lands somewhere the expert never went, has no idea what to do there, and the mistakes snowball. This is <b>covariate shift</b> (the input distribution changes between training and deployment), and it is the single most asked-about failure of imitation learning.</p>
<p>The classic result (Ross &amp; Bagnell): if the cloned policy makes a mistake with probability ε per step, the expected cost over a horizon of <code>T</code> steps can grow like <code>ε·T²</code>, not <code>ε·T</code>, because each mistake puts you off-distribution for the rest of the episode.</p>
<p>The fix is to collect data <i>where the policy actually goes</i>. ${L('https://arxiv.org/abs/1011.0686', 'DAgger')} (Dataset Aggregation) loops:</p>
<ol><li>Train a policy on all data so far.</li><li>Run <b>the learner</b> (not the expert) for a few episodes and record every state it visits.</li><li>Ask the expert what it <i>would</i> have done in each of those states, and add those (state, expert action) pairs to the data.</li><li>Repeat.</li></ol>
<p>On a real robot, “ask the expert” is a human taking over or correcting the robot. That is what human-in-the-loop methods (HG-DAgger, HIL-SERL, intervention-based data collection) do, and why a recovery demonstration is worth more than another clean one.</p>
<p>The toy: a cart drives along a lane while a steady drift pushes it sideways. The state is the sideways offset <code>y</code>; leave <code>|y| &gt; 1</code> and you crash. The expert steers <code>−y − drift</code>. Its demonstrations are clean (a careful operator), so they only ever show the very centre of the lane. The learned policy is a lookup table over 0.1-wide cells of <code>y</code>, and it returns 0 (no steering) in any cell it has never seen. Like every real policy it is a little imperfect, modelled as a small random error on each action.</p>
${defined('<code>expert(y)</code>, <code>fit(data)</code> (builds the lookup table from a list of <code>(y, action)</code> pairs), <code>act(table, y)</code>, <code>rollout(policy, seed)</code> (runs a policy, a function of <code>y</code>, with the deployment noise and returns <code>(visited_states, survived)</code>), <code>demos(n)</code> (n clean expert demonstrations as <code>(y, action)</code> pairs), and <code>success(table)</code> (survival rate over 200 test episodes).')}
<p><b>Your task</b>: write <code>dagger(data, iters, episodes)</code>. Each iteration: fit a table on the data, run <code>episodes</code> rollouts of <b>that table</b> (use seed <code>it * 100 + e</code> for iteration <code>it</code>, episode <code>e</code>), label every visited state with the expert, add them to the data. Return <code>(final_table, data)</code>, where the final table is fit on all the data. Do not change the list you were given.</p>
${asked('“Why does behaviour cloning fail even with lots of data, and what would you do about it?” Expect to name covariate shift and compounding error, describe DAgger in a few sentences, and say why it is awkward on a real robot (the expert must label states live, or take over).')}`,
    pre: `import random
DRIFT, NOISE, LIMIT, CELL, T = 0.1, 0.05, 1.0, 0.1, 100

def expert(y):
    return max(-1.0, min(1.0, -y - DRIFT))

def cell(y):
    return round(y / CELL)

def fit(data):
    sums = {}
    for y, a in data:
        s = sums.setdefault(cell(y), [0.0, 0])
        s[0] += a
        s[1] += 1
    return {c: s[0] / s[1] for c, s in sums.items()}

def act(table, y):
    return table.get(cell(y), 0.0)      # a cell it has never seen: no steering

def rollout(policy, seed, noise=NOISE):
    rng = random.Random(seed)
    y, ys = 0.0, []
    for _ in range(T):
        ys.append(y)
        y = y + policy(y) + DRIFT + rng.gauss(0, noise)
        if abs(y) > LIMIT:
            return ys, False
    return ys, True

def demos(n):
    data = []
    for i in range(n):
        ys, _ = rollout(expert, 5000 + i, noise=0.01)     # a careful operator: clean demonstrations
        data += [(y, expert(y)) for y in ys]
    return data

def success(table, n=200):
    return sum(rollout(lambda y: act(table, y), 10 ** 6 + i)[1] for i in range(n)) / n
`,
    starter: `def dagger(data, iters, episodes):
    data = list(data)                   # a copy: never change the caller's list
    for it in range(iters):
        table = ...                     # 1. fit on everything so far
        for e in range(episodes):
            ys, _ = ...                 # 2. run THE LEARNER (act(table, y)) with seed it * 100 + e
            data += ...                 # 3. label every visited state with the expert
    return fit(data), data
`,
    solution: `def dagger(data, iters, episodes):
    data = list(data)
    for it in range(iters):
        table = fit(data)
        for e in range(episodes):
            ys, _ = rollout(lambda y: act(table, y), it * 100 + e)
            data += [(y, expert(y)) for y in ys]
    return fit(data), data
`,
    hint: '<code>table = fit(data)</code>; the learner is <code>lambda y: act(table, y)</code>, so <code>ys, _ = rollout(lambda y: act(table, y), it * 100 + e)</code>; the labels are <code>[(y, expert(y)) for y in ys]</code>.',
    tests: [
      ['behaviour cloning on clean demos fails, and more of them does not help', `print("BC on 20 demos: %.0f%% survive, on 200 demos: %.0f%%" % (100 * success(fit(demos(20))), 100 * success(fit(demos(200)))))\nassert success(fit(demos(200))) < 0.2`],
      ['DAgger keeps your data and adds to it', `D = demos(20)\nn0 = len(D)\ntable, data = dagger(D, 2, 5)\nassert len(D) == n0, "dagger changed the list it was given"\nassert data[:n0] == D, "the original demonstrations should still be at the start of the data"\nassert len(data) > n0 + 10, "two iterations of 5 rollouts should add visited states"`],
      ['the new labels come from the expert', `D = demos(20)\ntable, data = dagger(D, 2, 5)\nbad = [(y, a) for y, a in data if abs(a - expert(y)) > 1e-12]\nassert not bad, "every action in the data should be what the expert would do in that state; found %d that are not, e.g. %r" % (len(bad), bad[0])`],
      ['the new states are where the learner went', `D = demos(20)\ntable, data = dagger(D, 1, 5)\nbc = fit(D)\nwant = []\nfor e in range(5):\n    ys, _ = rollout(lambda y: act(bc, y), e)\n    want += ys\ngot = [y for y, _ in data[len(D):]]\nassert got == want, "iteration 0 should roll out the table fit on the demos, with seeds 0..4"`],
      ['one round of DAgger fixes it', `D = demos(20)\ntable, data = dagger(D, 1, 10)\nbc = success(fit(D))\nda = success(table)\nprint("BC %.0f%%  ->  DAgger after one round %.0f%%, with %d labelled states" % (100 * bc, 100 * da, len(data) - len(D)))\nassert da > 0.95, "DAgger should survive almost every episode, got %.0f%%" % (100 * da)`],
    ],
  },
  {
    id: 'iq_chunking', course: 'interview', title: 'Action chunking and temporal ensembling (ACT)',
    text: `<p>${L('https://arxiv.org/abs/2304.13705', 'ACT')} (Action Chunking with Transformers, the policy behind ALOHA and the default LeRobot policy for the SO-101) made two simple ideas famous.</p>
<p><b>Action chunking.</b> Instead of one action per observation, the policy predicts a <b>chunk</b> of the next <code>K</code> actions. Execute <code>k ≤ K</code> of them, then ask again. Two reasons it helps: the policy makes <code>k</code> times fewer decisions per episode, so the compounding error from the last lesson has fewer chances to start; and human demonstrations contain pauses and hesitations that a one-step policy cannot explain from the current image alone, but a chunk can.</p>
<p><b>Temporal ensembling.</b> Running a chunk open-loop makes motion jerky at every boundary. ACT instead queries the policy <i>every</i> step anyway. At time <code>t</code> there are then several predictions for the same action: from the chunk issued at <code>t</code>, at <code>t−1</code>, and so on. Average them with weights <code>wᵢ = exp(−m·i)</code>, where <code>i = 0</code> is the <b>oldest</b> prediction (ACT's convention: it trusts the earlier, more committed plan a little more, which smooths the motion). <code>m</code> controls how fast the weights fall; <code>m = 0</code> is a plain mean.</p>
<p>Diffusion Policy and π0 also predict chunks; they usually execute part of each chunk open-loop instead of ensembling, and recent work (real-time chunking) blends the next chunk into the current one instead.</p>
${defined('<code>TRUE(t)</code>, the smooth motion the policy is trying to produce, and <code>policy(t)</code>, which returns a chunk of <code>K = 10</code> predicted actions for times <code>t, t+1, …, t+9</code> (each prediction is the true value plus a little noise, as from a real network), plus <code>jitter(actions)</code> (sum of squared step-to-step changes).')}
<p><b>Your task</b></p><ol><li><code>run_chunked(policy, T, k)</code>: query at <code>t = 0</code>, execute the first <code>k</code> actions of the chunk, query again at <code>t = k</code>, and so on until <code>T</code> actions are executed. Return <code>(actions, number_of_queries)</code>.</li><li><code>temporal_ensemble(chunks, t, m)</code>: <code>chunks</code> is a dict from issue time to chunk. Collect every prediction for time <code>t</code> (a chunk issued at <code>s ≤ t</code> covers <code>t</code> if <code>t − s &lt; len(chunk)</code>), oldest first, and return their weighted average.</li></ol>
${asked('“Why does ACT predict chunks? What is temporal ensembling and what does it trade off?” Also: “your policy runs at 30 Hz but inference takes 100 ms, what do you do?” (execute part of a chunk while the next one is computed).')}`,
    pre: `import math, random
K = 10

def TRUE(t):
    return math.sin(0.03 * t)

def policy(t):
    rng = random.Random(t)
    return [TRUE(t + j) + rng.gauss(0, 0.05) for j in range(K)]

def jitter(actions):
    return sum((b - a) ** 2 for a, b in zip(actions, actions[1:]))

def run_ensembled(policy, T, m):
    chunks, actions = {}, []
    for t in range(T):
        chunks[t] = policy(t)
        actions.append(temporal_ensemble(chunks, t, m))
    return actions
`,
    starter: `def run_chunked(policy, T, k):
    actions, queries, t = [], 0, 0
    while len(actions) < T:
        chunk = ...                 # ask the policy at time t
        queries += 1
        for a in ...:               # the first k actions of the chunk
            if len(actions) < T:
                actions.append(a)
        t += k
    return actions, queries

def temporal_ensemble(chunks, t, m):
    preds = []                      # predictions for time t, oldest first
    for s in sorted(chunks):
        if s <= t and t - s < len(chunks[s]):
            preds.append(...)       # the entry of chunk s that is meant for time t
    w = [math.exp(-m * i) for i in range(len(preds))]
    return ...                      # the weighted average
`,
    solution: `def run_chunked(policy, T, k):
    actions, queries, t = [], 0, 0
    while len(actions) < T:
        chunk = policy(t)
        queries += 1
        for a in chunk[:k]:
            if len(actions) < T:
                actions.append(a)
        t += k
    return actions, queries

def temporal_ensemble(chunks, t, m):
    preds = []
    for s in sorted(chunks):
        if s <= t and t - s < len(chunks[s]):
            preds.append(chunks[s][t - s])
    w = [math.exp(-m * i) for i in range(len(preds))]
    return sum(wi * p for wi, p in zip(w, preds)) / sum(w)
`,
    hint: 'The chunk is <code>policy(t)</code> and you execute <code>chunk[:k]</code>. In the ensemble, chunk <code>s</code> predicted time <code>t</code> at index <code>t - s</code>, so append <code>chunks[s][t - s]</code>; return <code>sum(wi * p for wi, p in zip(w, preds)) / sum(w)</code>.',
    tests: [
      ['chunking makes k times fewer decisions', `a, q = run_chunked(policy, 100, 10)\nassert len(a) == 100 and q == 10, "100 steps with k = 10 should take 10 queries, got %d actions and %d queries" % (len(a), q)\na, q = run_chunked(policy, 100, 1)\nassert q == 100\na, q = run_chunked(policy, 25, 10)\nassert len(a) == 25 and q == 3, "25 steps with k = 10: 3 queries, and stop at exactly 25 actions"`],
      ['it executes the chunks in order', `a, q = run_chunked(policy, 30, 5)\nwant = policy(0)[:5] + policy(5)[:5] + policy(10)[:5] + policy(15)[:5] + policy(20)[:5] + policy(25)[:5]\nassert a == want, "actions should be the first 5 of the chunks issued at t = 0, 5, 10, ..."`],
      ['m = 0 is a plain mean of every prediction for time t', `chunks = {0: [1.0, 2.0, 3.0], 1: [4.0, 5.0, 6.0], 2: [7.0, 8.0, 9.0]}\nv = temporal_ensemble(chunks, 2, 0.0)\nassert abs(v - (3.0 + 5.0 + 7.0) / 3) < 1e-12, "time 2 was predicted as 3, 5 and 7: the mean is 5, got %r" % v\nassert abs(temporal_ensemble(chunks, 0, 0.0) - 1.0) < 1e-12, "time 0 has a single prediction"`],
      ['the oldest prediction gets the most weight', `chunks = {0: [0.0, 0.0, 0.0], 1: [9.0, 9.0, 9.0], 2: [9.0, 9.0, 9.0]}\nv = temporal_ensemble(chunks, 2, 1.0)\nw = [1.0, math.exp(-1), math.exp(-2)]\nwant = (0.0 * w[0] + 9.0 * w[1] + 9.0 * w[2]) / sum(w)\nassert abs(v - want) < 1e-12, "with m = 1 the oldest (0.0) has weight 1, the others e^-1 and e^-2: expected %.4f, got %.4f" % (want, v)`],
      ['ensembling smooths the motion', `step = [policy(t)[0] for t in range(100)]\nens = run_ensembled(policy, 100, 0.1)\nchunked, _ = run_chunked(policy, 100, 10)\nerr = lambda xs: (sum((x - TRUE(t)) ** 2 for t, x in enumerate(xs)) / len(xs)) ** 0.5\nprint("jitter: one action per step %.3f, chunks of 10 %.3f, temporal ensemble %.3f" % (jitter(step), jitter(chunked), jitter(ens)))\nprint("error from the true motion: %.3f, %.3f, %.3f" % (err(step), err(chunked), err(ens)))\nassert jitter(ens) < 0.3 * jitter(step), "the ensemble should be much smoother than acting on each new prediction"\nassert err(ens) < err(step), "and closer to the true motion"`],
    ],
  },
  {
    id: 'iq_attention', course: 'interview', title: 'Attention from scratch',
    text: `<p>Almost every modern robot policy has a transformer in it: ACT's encoder and decoder, the action expert of π0, every vision-language-action model. Its core is one operation, <b>scaled dot-product attention</b>, and “write attention from scratch” is a common coding question.</p>
<p>Each of <code>n</code> queries looks at <code>m</code> keys and takes a weighted average of the matching values:</p>
<p class="mono">scores[i][j] = (Q[i] · K[j]) / √d      weights[i] = softmax(scores[i])      out[i] = Σⱼ weights[i][j] · V[j]</p>
<p><code>d</code> is the length of each query and key. Dividing by <code>√d</code> keeps the scores from growing with the dimension; without it the softmax saturates to one-hot and the gradients vanish.</p>
<p>Two details interviewers look for:</p>
<ul><li><b>A numerically stable softmax.</b> <code>exp(1000)</code> overflows. Subtract the largest score first: <code>softmax(x) = softmax(x − max(x))</code>, the same answer with no overflow.</li><li><b>Masking.</b> A <b>causal</b> mask lets position <code>i</code> attend only to positions <code>j ≤ i</code> (how a model generating action tokens one by one is trained). Masked scores are set to minus infinity before the softmax, so their weight is exactly 0.</li></ul>
<p>In a real layer, <code>Q</code>, <code>K</code> and <code>V</code> come from the same tokens (self-attention) or from different ones (cross-attention, like ACT's decoder looking at image features) through three learned matrices, and several attention “heads” run side by side. That is a few lines on top of what you write here.</p>
<p><b>Your task</b></p><ol><li><code>softmax(xs)</code>, stable for huge inputs; entries equal to <code>-math.inf</code> must get weight 0.</li><li><code>attention(Q, K, V, causal=False)</code>: lists of rows in, list of output rows out.</li></ol>
${asked('“Implement attention.” Then follow-ups: why divide by √d, what is the cost in sequence length (n·m, quadratic for self-attention), what changes for cross-attention, how does a causal mask work, what are positional encodings for (attention alone does not know the order: the last test shows it).')}`,
    pre: `import math\n`,
    starter: `def softmax(xs):
    top = ...                       # the largest entry
    exps = [math.exp(x - top) for x in xs]
    total = sum(exps)
    return ...

def attention(Q, K, V, causal=False):
    d = len(Q[0])
    out = []
    for i, q in enumerate(Q):
        scores = []
        for j, k in enumerate(K):
            if causal and j > i:
                scores.append(-math.inf)
            else:
                scores.append(...)  # dot product of q and k, divided by sqrt(d)
        w = softmax(scores)
        out.append(...)             # the weighted sum of the rows of V, one number per column
    return out
`,
    solution: `def softmax(xs):
    top = max(xs)
    exps = [math.exp(x - top) for x in xs]
    total = sum(exps)
    return [e / total for e in exps]

def attention(Q, K, V, causal=False):
    d = len(Q[0])
    out = []
    for i, q in enumerate(Q):
        scores = []
        for j, k in enumerate(K):
            if causal and j > i:
                scores.append(-math.inf)
            else:
                scores.append(sum(a * b for a, b in zip(q, k)) / math.sqrt(d))
        w = softmax(scores)
        out.append([sum(w[j] * V[j][c] for j in range(len(V))) for c in range(len(V[0]))])
    return out
`,
    hint: '<code>top = max(xs)</code> and return <code>[e / total for e in exps]</code> (<code>math.exp(-math.inf)</code> is 0, so masks just work). The score is <code>sum(a * b for a, b in zip(q, k)) / math.sqrt(d)</code>; the output row is <code>[sum(w[j] * V[j][c] for j in range(len(V))) for c in range(len(V[0]))]</code>.',
    tests: [
      ['softmax sums to one and survives huge numbers', `s = softmax([1000.0, 1000.0, 999.0])\nassert abs(sum(s) - 1) < 1e-12 and abs(s[0] - s[1]) < 1e-12 and s[2] < s[0], "got %r" % s\nassert softmax([0.0, -math.inf]) == [1.0, 0.0], "a masked entry gets weight exactly 0"`],
      ['identical keys give the mean of the values', `out = attention([[1.0, 2.0]], [[0.5, 0.5]] * 3, [[1.0, 0.0], [2.0, 3.0], [3.0, 6.0]])\nassert all(abs(a - b) < 1e-12 for a, b in zip(out[0], [2.0, 3.0])), "all keys equal: each value gets 1/3, expected [2, 3], got %r" % out[0]`],
      ['a strongly matching key wins', `out = attention([[10.0, 0.0]], [[10.0, 0.0], [-10.0, 0.0], [0.0, 10.0]], [[1.0], [2.0], [3.0]])\nassert abs(out[0][0] - 1.0) < 1e-6, "the first key matches the query by far, the output should be its value 1.0, got %r" % out[0]`],
      ['the scores are divided by the square root of d', `q, k = [[1.0, 1.0, 1.0, 1.0]], [[1.0, 1.0, 1.0, 1.0], [0.0, 0.0, 0.0, 0.0]]\nout = attention(q, k, [[1.0], [0.0]])\nwant = math.exp(2.0) / (math.exp(2.0) + 1.0)\nassert abs(out[0][0] - want) < 1e-12, "scores should be 4/sqrt(4) = 2 and 0, giving %.4f, got %.4f" % (want, out[0][0])`],
      ['a causal mask hides the future', `import random\nrng = random.Random(1)\nX = [[rng.uniform(-1, 1) for _ in range(4)] for _ in range(5)]\nout = attention(X, X, X, causal=True)\nassert all(abs(a - b) < 1e-12 for a, b in zip(out[0], X[0])), "position 0 can only see itself"\nX2 = [row[:] for row in X]\nX2[4] = [9.0, 9.0, 9.0, 9.0]\nout2 = attention(X2, X2, X2, causal=True)\nfor i in range(4):\n    assert all(abs(a - b) < 1e-12 for a, b in zip(out[i], out2[i])), "changing the last token changed output %d: the mask leaks the future" % i`],
      ['attention alone does not know the order', `import random\nrng = random.Random(2)\nQ = [[rng.uniform(-1, 1) for _ in range(3)] for _ in range(2)]\nK = [[rng.uniform(-1, 1) for _ in range(3)] for _ in range(4)]\nV = [[rng.uniform(-1, 1) for _ in range(2)] for _ in range(4)]\np = [2, 0, 3, 1]\na = attention(Q, K, V)\nb = attention(Q, [K[i] for i in p], [V[i] for i in p])\nassert all(abs(x - y) < 1e-12 for r, s in zip(a, b) for x, y in zip(r, s)), "shuffling the key/value pairs together should not change anything"\nprint("shuffled keys and values, same output: that is why transformers add positional encodings")`],
    ],
  },
  {
    id: 'iq_rot6d', course: 'interview', title: 'Quaternions and the 6D rotation',
    text: `<p>A robot learning stack passes rotations around everywhere: end-effector poses in the dataset, the policy's output, the camera's pose. There are four common ways to write one down, and interviews like to ask which to use where.</p>
<ul><li><b>Euler angles</b> (roll, pitch, yaw): easy to read, but they hit <b>gimbal lock</b> (at pitch ±90° two angles do the same thing) and they jump from +180° to −180°. A network asked to output them must learn a discontinuous function.</li><li><b>Rotation matrix</b>: 9 numbers with 6 constraints (orthonormal, determinant +1). Composing is a matrix product. A network's raw 9 outputs will not satisfy the constraints.</li><li><b>Quaternion</b> <code>q = [w, x, y, z]</code> with <code>|q| = 1</code>: compact and smooth, the standard for storing orientations and for interpolation (slerp). Composing is the quaternion product. But <code>q</code> and <code>−q</code> are the <i>same</i> rotation (a double cover), so a dataset can contain both and a regression loss gets confused.</li><li><b>The 6D representation</b> (${L('https://arxiv.org/abs/1812.07035', 'Zhou et al., 2019')}): output the first two columns of the matrix, 6 numbers, and repair them with Gram–Schmidt: normalize the first, remove its component from the second and normalize, take the cross product for the third. Every 6 numbers give a valid rotation and the mapping is continuous, which is why many policies (Diffusion Policy among them) predict rotations this way.</li></ul>
<p>Formulas you will need. The product <code>a ⊗ b</code> of quaternions (rotate by <code>b</code>, then by <code>a</code>):</p>
<p class="mono">w = a_w b_w − a_x b_x − a_y b_y − a_z b_z<br>x = a_w b_x + a_x b_w + a_y b_z − a_z b_y<br>y = a_w b_y − a_x b_z + a_y b_w + a_z b_x<br>z = a_w b_z + a_x b_y − a_y b_x + a_z b_w</p>
<p>And the matrix of a unit quaternion:</p>
<p class="mono">[[1−2(y²+z²), 2(xy−wz), 2(xz+wy)],<br> [2(xy+wz), 1−2(x²+z²), 2(yz−wx)],<br> [2(xz−wy), 2(yz+wx), 1−2(x²+y²)]]</p>
${defined('<code>quat_from_axis_angle(axis, angle)</code>, <code>rodrigues(axis, angle)</code> (the same rotation as a matrix, computed another way), <code>matmul(A, B)</code>, <code>det3(M)</code>, <code>dot</code>, <code>cross</code>, <code>normalize</code>.')}
<p><b>Your task</b></p><ol><li><code>quat_mul(a, b)</code>.</li><li><code>quat_to_matrix(q)</code>: normalize <code>q</code> first, so a slightly-off network output still gives a rotation.</li><li><code>rot6d_to_matrix(v)</code>: <code>v[0:3]</code> and <code>v[3:6]</code> are the two raw columns; return the 3×3 matrix (a list of rows) whose columns are <code>b1, b2, b3</code>.</li></ol>
${asked('“Your policy predicts the gripper orientation. What representation do you use and why?” Good answers mention the Euler discontinuity, the quaternion sign ambiguity (and fixing it, e.g. forcing w ≥ 0), and the 6D representation; plus “how do you measure the error between two rotations?” (the angle of R₁ᵀR₂).')}`,
    pre: `import math

def dot(a, b):
    return sum(x * y for x, y in zip(a, b))

def cross(a, b):
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

def normalize(v):
    n = math.sqrt(dot(v, v))
    return [x / n for x in v]

def matmul(A, B):
    return [[sum(A[i][k] * B[k][j] for k in range(3)) for j in range(3)] for i in range(3)]

def det3(M):
    return dot(M[0], cross(M[1], M[2]))

def quat_from_axis_angle(axis, angle):
    ax = normalize(axis)
    s = math.sin(angle / 2)
    return [math.cos(angle / 2), ax[0] * s, ax[1] * s, ax[2] * s]

def rodrigues(axis, angle):
    x, y, z = normalize(axis)
    c, s, C = math.cos(angle), math.sin(angle), 1 - math.cos(angle)
    return [[c + x * x * C, x * y * C - z * s, x * z * C + y * s],
            [y * x * C + z * s, c + y * y * C, y * z * C - x * s],
            [z * x * C - y * s, z * y * C + x * s, c + z * z * C]]

def close(A, B, tol=1e-9):
    return all(abs(A[i][j] - B[i][j]) < tol for i in range(3) for j in range(3))
`,
    starter: `def quat_mul(a, b):
    aw, ax, ay, az = a
    bw, bx, by, bz = b
    return [...,
            ...,
            ...,
            ...]

def quat_to_matrix(q):
    w, x, y, z = ...                # normalize q first
    return [[..., ..., ...],
            [..., ..., ...],
            [..., ..., ...]]

def rot6d_to_matrix(v):
    a1, a2 = v[0:3], v[3:6]
    b1 = ...                        # normalize a1
    b2 = ...                        # remove the b1 part of a2, then normalize
    b3 = ...                        # perpendicular to both
    return [[b1[i], b2[i], b3[i]] for i in range(3)]     # b1, b2, b3 are the columns
`,
    solution: `def quat_mul(a, b):
    aw, ax, ay, az = a
    bw, bx, by, bz = b
    return [aw * bw - ax * bx - ay * by - az * bz,
            aw * bx + ax * bw + ay * bz - az * by,
            aw * by - ax * bz + ay * bw + az * bx,
            aw * bz + ax * by - ay * bx + az * bw]

def quat_to_matrix(q):
    w, x, y, z = normalize(q)
    return [[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
            [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
            [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]]

def rot6d_to_matrix(v):
    a1, a2 = v[0:3], v[3:6]
    b1 = normalize(a1)
    b2 = normalize([a - dot(b1, a2) * b for a, b in zip(a2, b1)])
    b3 = cross(b1, b2)
    return [[b1[i], b2[i], b3[i]] for i in range(3)]
`,
    hint: 'Copy the product and matrix formulas from the text term by term. For Gram–Schmidt: <code>b2 = normalize([a - dot(b1, a2) * b for a, b in zip(a2, b1)])</code> and <code>b3 = cross(b1, b2)</code>.',
    tests: [
      ['the quaternion matrix matches Rodrigues', `for axis, ang in (([0, 0, 1], 0.7), ([1, 2, -1], 2.1), ([0.3, -0.5, 0.8], -1.2)):\n    R = quat_to_matrix(quat_from_axis_angle(axis, ang))\n    assert close(R, rodrigues(axis, ang)), "axis %r angle %.1f: your matrix differs from Rodrigues" % (axis, ang)`],
      ['multiplying quaternions composes rotations', `a, b = quat_from_axis_angle([1, 0, 0], 0.9), quat_from_axis_angle([0, 1, 1], -0.4)\nassert close(quat_to_matrix(quat_mul(a, b)), matmul(quat_to_matrix(a), quat_to_matrix(b))), "R(a ⊗ b) should equal R(a) R(b)"\nassert not close(quat_to_matrix(quat_mul(a, b)), quat_to_matrix(quat_mul(b, a))), "and the order matters"`],
      ['q and -q are the same rotation', `q = quat_from_axis_angle([0.2, 0.9, -0.3], 1.4)\nassert close(quat_to_matrix(q), quat_to_matrix([-v for v in q])), "the double cover: q and -q should give the same matrix"\nassert close(quat_to_matrix([3 * v for v in q]), quat_to_matrix(q)), "an unnormalized quaternion should be normalized first"`],
      ['any 6 numbers give a proper rotation', `import random\nrng = random.Random(4)\nfor _ in range(20):\n    R = rot6d_to_matrix([rng.uniform(-2, 2) for _ in range(6)])\n    RtR = matmul([list(r) for r in zip(*R)], R)\n    assert close(RtR, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 1e-9), "columns should be orthonormal"\n    assert abs(det3(R) - 1) < 1e-9, "determinant should be +1 (a rotation, not a reflection), got %.3f" % det3(R)`],
      ['a rotation survives the round trip through 6D', `R = rodrigues([1, -1, 2], 2.5)\nv = [R[0][0], R[1][0], R[2][0], R[0][1], R[1][1], R[2][1]]\nassert close(rot6d_to_matrix(v), R), "the first two columns should give back the same matrix"\nprint("6 numbers in, a valid rotation out: that is what a network can safely predict")`],
    ],
  },
  {
    id: 'iq_tokens', course: 'interview', title: 'Normalizing and tokenizing actions (VLAs)',
    text: `<p>A vision-language-action model (${L('https://arxiv.org/abs/2307.15818', 'RT-2')}, ${L('https://arxiv.org/abs/2406.09246', 'OpenVLA')}) is a language model that outputs actions as <b>tokens</b>. A token is an integer, so continuous actions have to be turned into integers and back. The standard recipe has two steps, and both come up in interviews and in debugging real models.</p>
<p><b>1 · Normalize each action dimension to [−1, 1].</b> Joint angles in radians, gripper widths in metres and velocities live on different scales. The obvious choice, the min and max of the data, is fragile: one glitch frame (a teleop spike, a sensor error) stretches the range and wastes resolution on values that never occur. So use the <b>1st and 99th percentiles</b> as the bounds and clip anything outside them:</p>
<p class="mono">a_norm = clip(2·(a − lo)/(hi − lo) − 1, −1, 1)</p>
<p><b>2 · Bin into tokens.</b> Split [−1, 1] into <code>N</code> equal bins (256 in RT-2 and OpenVLA) and use the bin index as the token. To decode, take the <b>centre</b> of the bin, then undo the normalization. The rounding error is at most half a bin, in normalized units <code>1/N</code>.</p>
<p>Normalization statistics are part of the model: training on one set and deploying with another (a different dataset, a recalibrated arm) silently breaks a policy, one of the most common real bugs. Newer tokenizers such as FAST (from Physical Intelligence) compress a whole action chunk with a discrete cosine transform before tokenizing, because smooth motions need far fewer tokens than one per action per step.</p>
${defined('<code>quantile(values, p)</code> (linear interpolation, <code>p</code> in [0, 1]).')}
<p><b>Your task</b></p><ol><li><code>fit_bounds(values)</code>: <code>(lo, hi)</code>, the 1st and 99th percentiles of one action dimension.</li><li><code>normalize(a, lo, hi)</code> and <code>unnormalize(x, lo, hi)</code>.</li><li><code>tokenize(x, n_bins=256)</code>: an integer from 0 to <code>n_bins − 1</code> for <code>x</code> in [−1, 1] (1.0 goes in the last bin), and <code>detokenize(tok, n_bins=256)</code>: the bin centre.</li></ol>
${asked('“How does OpenVLA output continuous actions?” “Your policy works in simulation and twitches on the real robot: what do you check?” (normalization statistics and units are near the top of the list), and “what are the downsides of binning?” (resolution, and the loss treats bin 127 and 128 as unrelated as bin 0 and 255).')}`,
    pre: `def quantile(values, p):
    s = sorted(values)
    pos = p * (len(s) - 1)
    i = int(pos)
    if i + 1 >= len(s):
        return s[-1]
    return s[i] + (pos - i) * (s[i + 1] - s[i])
`,
    starter: `def fit_bounds(values):
    return ..., ...                     # the 1st and 99th percentiles

def normalize(a, lo, hi):
    x = ...                             # map lo -> -1 and hi -> +1
    return ...                          # then clip to [-1, 1]

def unnormalize(x, lo, hi):
    return ...

def tokenize(x, n_bins=256):
    i = ...                             # which of the n_bins equal bins of [-1, 1] holds x
    return max(0, min(n_bins - 1, i))

def detokenize(tok, n_bins=256):
    return ...                          # the centre of bin tok
`,
    solution: `def fit_bounds(values):
    return quantile(values, 0.01), quantile(values, 0.99)

def normalize(a, lo, hi):
    x = 2 * (a - lo) / (hi - lo) - 1
    return max(-1.0, min(1.0, x))

def unnormalize(x, lo, hi):
    return lo + (x + 1) / 2 * (hi - lo)

def tokenize(x, n_bins=256):
    i = int((x + 1) / 2 * n_bins)
    return max(0, min(n_bins - 1, i))

def detokenize(tok, n_bins=256):
    return -1 + (tok + 0.5) * 2 / n_bins
`,
    hint: 'Bounds: <code>quantile(values, 0.01), quantile(values, 0.99)</code>. The bin is <code>int((x + 1) / 2 * n_bins)</code>; its centre is <code>-1 + (tok + 0.5) * 2 / n_bins</code>. <code>unnormalize</code> is <code>lo + (x + 1) / 2 * (hi - lo)</code>.',
    tests: [
      ['normalize maps the bounds to -1 and 1 and clips the rest', `assert normalize(2.0, 2.0, 6.0) == -1 and normalize(6.0, 2.0, 6.0) == 1 and normalize(4.0, 2.0, 6.0) == 0\nassert normalize(100.0, 2.0, 6.0) == 1 and normalize(-5.0, 2.0, 6.0) == -1, "values outside the bounds should clip"\nassert abs(unnormalize(normalize(3.3, 2.0, 6.0), 2.0, 6.0) - 3.3) < 1e-12`],
      ['tokens cover 0..255 and decode to the bin centre', `assert tokenize(-1.0) == 0 and tokenize(1.0) == 255 and tokenize(0.0) == 128, "got %d, %d, %d" % (tokenize(-1.0), tokenize(1.0), tokenize(0.0))\nassert abs(detokenize(0) - (-1 + 1 / 256)) < 1e-12 and abs(detokenize(255) - (1 - 1 / 256)) < 1e-12\nfor t in (0, 17, 128, 255):\n    assert tokenize(detokenize(t)) == t, "decoding then encoding token %d should give it back" % t`],
      ['the round trip error is at most half a bin', `import random\nrng = random.Random(7)\nworst = max(abs(detokenize(tokenize(x)) - x) for x in [rng.uniform(-1, 1) for _ in range(2000)])\nassert worst <= 1 / 256 + 1e-12, "worst error %.5f, half a bin is %.5f" % (worst, 1 / 256)`],
      ['percentile bounds ignore a glitch, min/max does not', `import random\nrng = random.Random(3)\nvals = [rng.gauss(0.0, 0.2) for _ in range(5000)] + [25.0]          # one teleop glitch\nlo, hi = fit_bounds(vals)\nassert -0.6 < lo < -0.3 and 0.3 < hi < 0.6, "the 1%/99% bounds should sit near +-0.47, got %.2f, %.2f" % (lo, hi)\ndef err(lo, hi):\n    return sum(abs(unnormalize(detokenize(tokenize(normalize(v, lo, hi))), lo, hi) - v) for v in vals[:5000]) / 5000\ne_q, e_mm = err(lo, hi), err(min(vals), max(vals))\nprint("mean round-trip error on normal actions: percentile bounds %.4f, min/max bounds %.4f" % (e_q, e_mm))\nassert e_mm > 10 * e_q, "with min/max bounds the glitch should waste most of the bins"`],
    ],
  },
  {
    id: 'iq_pg', course: 'interview', title: 'Policy gradients (REINFORCE)',
    text: `<p>Q-learning (in the RL course) learns a value for every action, which does not work when the action is a continuous motor command. <b>Policy gradient</b> methods instead adjust the policy's parameters directly, in the direction that makes high-reward actions more likely. They are the basis of PPO, which trains most simulated locomotion policies, and of RL fine-tuning for robot foundation models.</p>
<p>A stochastic policy <code>π_θ(a | s)</code> picks actions at random. The <b>policy gradient theorem</b> says</p>
<p class="mono">∇J(θ) = E[ ∇ log π_θ(a | s) · (R − b) ]</p>
<p>Sample actions, and push up the log-probability of each one in proportion to how much better than average its reward was. <code>b</code> is a <b>baseline</b>: it does not change the expected gradient (because <code>E[∇ log π] = 0</code>) but it can cut the variance a lot. Without it, if every reward is positive, every sampled action is pushed up, and only the differences in the push carry information.</p>
<p>The task: a joint has to move to twice the target it is shown (the right answer, which the policy does not know, is <code>a = 2s</code>). The policy is a Gaussian, <code>a ~ N(μ, σ²)</code> with <code>μ = θ₀·s + θ₁</code> and a fixed <code>σ</code>. For a Gaussian,</p>
<p class="mono">∇_μ log π = (a − μ) / σ²,  so  ∇_θ log π = (a − μ)/σ² · [s, 1]</p>
<p>The reward is <code>10 − (a − 2s)²</code>, always positive, as rewards often are.</p>
${defined('<code>SIGMA</code>, <code>reward(s, a)</code>, <code>mean(theta, s)</code>, <code>log_prob(theta, s, a)</code>, <code>batch(theta, n, rng)</code> (n samples <code>(s, a, r)</code> from the current policy) and <code>train(iters, n, lr, baseline)</code>, which does gradient <b>ascent</b> with your <code>pg_grad</code>.')}
<p><b>Your task</b></p><ol><li><code>grad_log_prob(theta, s, a)</code>: the two-element gradient above.</li><li><code>pg_grad(theta, samples, baseline=True)</code>: the average of <code>∇ log π · (r − b)</code> over the samples, with <code>b</code> the mean reward of the batch (or 0 when <code>baseline</code> is false).</li></ol>
${asked('“Derive the policy gradient” (the log-derivative trick), “why use a baseline / an advantage?”, “why is REINFORCE so sample-inefficient?” (one gradient step per batch of fresh rollouts, high variance), and “on-policy vs off-policy”.')}`,
    pre: `import math, random
SIGMA = 0.3

def reward(s, a):
    return 10 - (a - 2 * s) ** 2

def mean(theta, s):
    return theta[0] * s + theta[1]

def log_prob(theta, s, a):
    m = mean(theta, s)
    return -0.5 * ((a - m) / SIGMA) ** 2 - math.log(SIGMA * math.sqrt(2 * math.pi))

def batch(theta, n, rng):
    out = []
    for _ in range(n):
        s = rng.uniform(-1, 1)
        a = rng.gauss(mean(theta, s), SIGMA)
        out.append((s, a, reward(s, a)))
    return out

def train(iters, n, lr, baseline=True, seed=0):
    rng = random.Random(seed)
    theta = [0.0, 1.0]
    for _ in range(iters):
        g = pg_grad(theta, batch(theta, n, rng), baseline)
        theta = [t + lr * gi for t, gi in zip(theta, g)]
    return theta
`,
    starter: `def grad_log_prob(theta, s, a):
    k = ...                         # (a - mean) / SIGMA**2
    return [..., ...]               # times [s, 1]

def pg_grad(theta, samples, baseline=True):
    b = ...                         # mean reward of the batch, or 0.0 without a baseline
    g = [0.0, 0.0]
    for s, a, r in samples:
        gl = grad_log_prob(theta, s, a)
        for i in range(2):
            g[i] += ...             # (r - b) * gl[i], averaged over the batch
    return g
`,
    solution: `def grad_log_prob(theta, s, a):
    k = (a - mean(theta, s)) / SIGMA ** 2
    return [k * s, k]

def pg_grad(theta, samples, baseline=True):
    b = sum(r for _, _, r in samples) / len(samples) if baseline else 0.0
    g = [0.0, 0.0]
    for s, a, r in samples:
        gl = grad_log_prob(theta, s, a)
        for i in range(2):
            g[i] += (r - b) * gl[i] / len(samples)
    return g
`,
    hint: '<code>k = (a - mean(theta, s)) / SIGMA ** 2</code> and return <code>[k * s, k]</code>. The baseline is <code>sum(r for _, _, r in samples) / len(samples)</code>; add <code>(r - b) * gl[i] / len(samples)</code>.',
    tests: [
      ['the log-probability gradient matches a numerical one', `theta, s, a, h = [0.7, -0.2], 0.4, 0.9, 1e-6\ng = grad_log_prob(theta, s, a)\nfor i in range(2):\n    tp, tm = list(theta), list(theta)\n    tp[i] += h; tm[i] -= h\n    num = (log_prob(tp, s, a) - log_prob(tm, s, a)) / (2 * h)\n    assert abs(g[i] - num) < 1e-5, "component %d: numerical %.5f, yours %.5f" % (i, num, g[i])`],
      ['the baseline is the batch mean reward', `samples = [(0.5, 1.0, 9.0), (-0.5, 0.0, 7.0)]\ntheta = [0.0, 0.0]\ng = pg_grad(theta, samples)\nb = 8.0\nwant = [sum((r - b) * grad_log_prob(theta, s, a)[i] for s, a, r in samples) / 2 for i in range(2)]\nassert all(abs(x - y) < 1e-9 for x, y in zip(g, want)), "expected %r, got %r" % (want, g)\ng0 = pg_grad(theta, samples, baseline=False)\nwant0 = [sum(r * grad_log_prob(theta, s, a)[i] for s, a, r in samples) / 2 for i in range(2)]\nassert all(abs(x - y) < 1e-9 for x, y in zip(g0, want0)), "without a baseline b = 0"`],
      ['a baseline cuts the variance', `rng = random.Random(5)\ntheta = [0.0, 1.0]\nvar = {}\nfor bl in (True, False):\n    gs = [pg_grad(theta, batch(theta, 32, rng), bl)[0] for _ in range(300)]\n    m = sum(gs) / len(gs)\n    var[bl] = sum((g - m) ** 2 for g in gs) / len(gs)\nprint("variance of the gradient estimate: with baseline %.1f, without %.1f" % (var[True], var[False]))\nassert var[False] > 2 * var[True]`],
      ['REINFORCE learns a = 2s', `theta = train(300, 64, 0.03)\nprint("learned mean = %.3f * s + %.3f  (the best is 2 s + 0)" % (theta[0], theta[1]))\nassert abs(theta[0] - 2) < 0.15 and abs(theta[1]) < 0.1, "got %r" % (theta,)`],
    ],
  },
  {
    id: 'iq_ppo', course: 'interview', title: 'PPO and its clipped objective',
    text: `<p>REINFORCE throws away its batch after one small step: reusing old samples for many steps would follow a gradient that is only valid near the policy that collected them, and the policy can run off a cliff. <b>${L('https://arxiv.org/abs/1707.06347', 'PPO')}</b> (Proximal Policy Optimization) reuses each batch for several epochs, safely, with one trick.</p>
<p>Let <code>r = π_new(a|s) / π_old(a|s)</code> be how much more likely the new policy makes a sampled action than the policy that collected it, and <code>A</code> the action's advantage (reward minus baseline, often normalized). PPO maximizes, averaged over the batch,</p>
<p class="mono">L = min( r·A , clip(r, 1−ε, 1+ε)·A )</p>
<p>Read it case by case. If <code>A &gt; 0</code> (a good action), raising <code>r</code> helps, but only up to <code>1+ε</code>: beyond that the clipped term is smaller, the min picks it, and it is flat, so the gradient for that sample is <b>zero</b>. If <code>A &lt; 0</code>, lowering <code>r</code> helps only down to <code>1−ε</code>. Each sample stops pulling once the policy has moved “enough” for it. The <code>min</code> also means the objective is never optimistic: when moving the other way makes things worse, the unclipped term counts in full.</p>
<p>The gradient of <code>r·A</code> is <code>r·A·∇ log π_new</code> (the same log-derivative trick as REINFORCE, with the ratio in front). For each sample it is that, or 0 if the sample is clipped.</p>
${defined('everything from the REINFORCE lesson, and <code>drift(clip, lr, epochs)</code>: collects one batch, runs <code>epochs</code> steps of gradient ascent on it with your <code>ppo_grad</code> (or with clipping turned off), and returns the mean <code>|log r|</code>, how far the new policy has moved from the one that collected the data.')}
<p><b>Your task</b></p><ol><li><code>ppo_term(r, A, eps)</code>: one sample's contribution to <code>L</code>.</li><li><code>ppo_grad(theta, samples, old_logp, adv, eps, clip=True)</code>: the gradient of the mean of <code>L</code>; skip clipped samples (when <code>A &gt; 0</code> and <code>r &gt; 1+ε</code>, or <code>A &lt; 0</code> and <code>r &lt; 1−ε</code>). With <code>clip=False</code>, skip none.</li></ol>
${asked('“Explain the PPO objective” is close to guaranteed for RL roles. Know the two cases of the clip, what ε is (usually 0.1–0.2), what GAE and the value function add, and why PPO is popular in massively parallel simulation (Isaac Lab, MuJoCo Playground) for legged robots.')}`,
    pre: `import math, random
SIGMA = 0.3

def reward(s, a):
    return 10 - (a - 2 * s) ** 2

def mean(theta, s):
    return theta[0] * s + theta[1]

def log_prob(theta, s, a):
    m = mean(theta, s)
    return -0.5 * ((a - m) / SIGMA) ** 2 - math.log(SIGMA * math.sqrt(2 * math.pi))

def grad_log_prob(theta, s, a):
    k = (a - mean(theta, s)) / SIGMA ** 2
    return [k * s, k]

def batch(theta, n, rng):
    out = []
    for _ in range(n):
        s = rng.uniform(-1, 1)
        a = rng.gauss(mean(theta, s), SIGMA)
        out.append((s, a, reward(s, a)))
    return out

def objective(theta, samples, old_logp, adv, eps):
    return sum(ppo_term(math.exp(log_prob(theta, s, a) - lo), A, eps) for (s, a, _), lo, A in zip(samples, old_logp, adv)) / len(samples)

def drift(clip, lr, epochs, eps=0.2, seed=3):
    rng = random.Random(seed)
    theta = [0.0, 1.0]
    samples = batch(theta, 64, rng)
    b = sum(r for _, _, r in samples) / len(samples)
    adv = [r - b for _, _, r in samples]
    sd = (sum(x * x for x in adv) / len(adv)) ** 0.5
    adv = [x / sd for x in adv]
    old = [log_prob(theta, s, a) for s, a, _ in samples]
    for _ in range(epochs):
        g = ppo_grad(theta, samples, old, adv, eps, clip)
        theta = [t + lr * gi for t, gi in zip(theta, g)]
    return sum(abs(log_prob(theta, s, a) - lo) for (s, a, _), lo in zip(samples, old)) / len(samples)
`,
    starter: `def ppo_term(r, A, eps):
    clipped = ...                   # r limited to [1 - eps, 1 + eps]
    return ...                      # the smaller of r * A and clipped * A

def ppo_grad(theta, samples, old_logp, adv, eps, clip=True):
    g = [0.0, 0.0]
    for (s, a, _), lo, A in zip(samples, old_logp, adv):
        r = math.exp(log_prob(theta, s, a) - lo)
        if clip and (...):          # this sample is clipped: no gradient
            continue
        gl = grad_log_prob(theta, s, a)
        for i in range(2):
            g[i] += ...             # r * A * gl[i], averaged over the batch
    return g
`,
    solution: `def ppo_term(r, A, eps):
    clipped = max(1 - eps, min(1 + eps, r))
    return min(r * A, clipped * A)

def ppo_grad(theta, samples, old_logp, adv, eps, clip=True):
    g = [0.0, 0.0]
    for (s, a, _), lo, A in zip(samples, old_logp, adv):
        r = math.exp(log_prob(theta, s, a) - lo)
        if clip and ((A > 0 and r > 1 + eps) or (A < 0 and r < 1 - eps)):
            continue
        gl = grad_log_prob(theta, s, a)
        for i in range(2):
            g[i] += r * A * gl[i] / len(samples)
    return g
`,
    hint: '<code>clipped = max(1 - eps, min(1 + eps, r))</code>; return <code>min(r * A, clipped * A)</code>. Skip when <code>(A &gt; 0 and r &gt; 1 + eps) or (A &lt; 0 and r &lt; 1 - eps)</code>; add <code>r * A * gl[i] / len(samples)</code>.',
    tests: [
      ['a good action is only rewarded up to 1 + eps', `assert abs(ppo_term(1.1, 2.0, 0.2) - 2.2) < 1e-12, "inside the clip range it is r * A"\nassert abs(ppo_term(1.5, 2.0, 0.2) - 2.4) < 1e-12, "beyond 1.2 a good action earns no more: 1.2 * 2 = 2.4"\nassert abs(ppo_term(0.5, 2.0, 0.2) - 1.0) < 1e-12, "making a good action less likely is counted in full (the min is pessimistic)"`],
      ['a bad action is only punished down to 1 - eps', `assert abs(ppo_term(0.5, -2.0, 0.2) - (-1.6)) < 1e-12, "below 0.8 there is nothing more to gain: 0.8 * -2"\nassert abs(ppo_term(1.5, -2.0, 0.2) - (-3.0)) < 1e-12, "making a bad action more likely is counted in full"`],
      ['the gradient matches a numerical one, clipped samples included', `rng = random.Random(1)\nold_theta = [0.0, 1.0]\nsamples = batch(old_theta, 40, rng)\nold = [log_prob(old_theta, s, a) for s, a, _ in samples]\nadv = [rng.uniform(-1, 1) for _ in samples]\ntheta, h = [0.35, 0.8], 1e-7\ng = ppo_grad(theta, samples, old, adv, 0.2)\nfor i in range(2):\n    tp, tm = list(theta), list(theta)\n    tp[i] += h; tm[i] -= h\n    num = (objective(tp, samples, old, adv, 0.2) - objective(tm, samples, old, adv, 0.2)) / (2 * h)\n    assert abs(g[i] - num) < 1e-4, "component %d: numerical %.5f, yours %.5f" % (i, num, g[i])\nn_clip = sum(1 for (s, a, _), lo, A in zip(samples, old, adv) if (A > 0 and math.exp(log_prob(theta, s, a) - lo) > 1.2) or (A < 0 and math.exp(log_prob(theta, s, a) - lo) < 0.8))\nassert n_clip > 0, "(the test point should have some clipped samples)"`],
      ['with clipping off, every sample counts', `rng = random.Random(2)\ntheta = [0.0, 1.0]\nsamples = batch(theta, 10, rng)\nold = [log_prob([0.5, 0.5], s, a) for s, a, _ in samples]\nadv = [1.0] * 10\ng = ppo_grad(theta, samples, old, adv, 0.2, clip=False)\nwant = [sum(math.exp(log_prob(theta, s, a) - lo) * grad_log_prob(theta, s, a)[i] for (s, a, _), lo in zip(samples, old)) / 10 for i in range(2)]\nassert all(abs(x - y) < 1e-9 for x, y in zip(g, want)), "expected %r, got %r" % (want, g)`],
      ['clipping keeps the policy near the data', `c, u = drift(True, 0.02, 20), drift(False, 0.02, 20)\nprint("after 20 epochs on one batch, mean |log ratio|: clipped %.3f, unclipped %.3f" % (c, u))\nassert c < 0.5 * u, "the clipped update should stay much closer to the policy that collected the data"`],
    ],
  },
  {
    id: 'iq_mock', course: 'interview', title: 'Mock interview: robot learning concepts', kind: 'quiz',
    text: `<p>Questions in the style of a robot learning phone screen. For each one, try to answer out loud in two or three sentences <i>before</i> you look at the options: in a real interview there are no options, and how clearly you explain is most of the grade. Several reach back to earlier courses on the map.</p>`,
    quiz: [
      { q: 'A BC policy trained on 500 clean demos succeeds 30% of the time. The robot often drifts slightly, then freezes or flails. Most likely cause?', options: ['Covariate shift: it reaches states the demos never covered; add recovery data or corrections (DAgger-style)', 'Too few training epochs', 'The learning rate is too low'], answer: 0 },
      { q: 'Demonstrators pass an obstacle on the left half the time and on the right half the time. An MSE-trained policy drives into it. Why, and what fixes it?', options: ['MSE regresses to the mean of the two modes; use a generative action head (diffusion, flow matching) or discrete tokens', 'The obstacle is not in the images; add a camera', 'The model is too small; add layers'], answer: 0 },
      { q: 'Your policy runs at 30 Hz but inference takes 100 ms. What is the standard approach?', options: ['Predict action chunks and execute part of one while the next is being computed', 'Lower the control rate to 10 Hz and accept jerky motion', 'Only run the policy when the robot stops'], answer: 0 },
      { q: 'You report 9/10 successes for your method vs 7/10 for the baseline. What should a reviewer say?', options: ['With 10 trials the confidence intervals overlap heavily; run more trials (and the same scenes for both) before claiming a gain', 'That is a 29% relative improvement, a clear win', 'Report the best of three runs instead'], answer: 0 },
      { q: 'A policy is great in simulation and twitches on the real robot. Which do you check first?', options: ['Action/observation normalization statistics, units and frames, and control rate/latency', 'Retrain with a bigger model', 'Collect more simulation data'], answer: 0 },
      { q: 'Why might you predict the gripper rotation as 6 numbers instead of a quaternion?', options: ['The 6D representation is continuous and every output is a valid rotation; quaternions have the q/−q ambiguity', 'Quaternions cannot represent all rotations', 'Six numbers use less memory'], answer: 0 },
      { q: 'What is the main job of the clip in PPO?', options: ['It stops each sample pulling once the new policy has moved more than ε away from the one that collected the data, so a batch can be reused safely', 'It limits the size of the actions', 'It clips the rewards to [−1, 1]'], answer: 0 },
      { q: 'What does a vision-language-action model need from the action side that a language model does not have?', options: ['A way to map continuous actions to tokens and back (binning with normalization, or a learned/compressed tokenizer), or a continuous action head', 'A bigger vocabulary of words', 'Nothing, robots understand text actions directly'], answer: 0 },
      { q: 'Your offline validation loss keeps falling but real success rate stopped improving long ago. What is the takeaway?', options: ['Offline action error is a weak proxy for success; pick checkpoints with rollouts, and look at where the failures happen', 'Keep training until the loss is zero', 'The success measurement must be wrong'], answer: 0 },
      { q: 'Why does domain randomization help sim-to-real transfer?', options: ['The policy learns to work across a spread of physics and visuals wide enough that the real world looks like one more sample', 'It makes the simulator exactly match reality', 'It speeds up simulation'], answer: 0 },
      { q: 'You have one week of robot time and a new task. How do you spend it?', options: ['A small pilot: collect a few dozen demos, train a known baseline (e.g. ACT), evaluate on fixed scenes, then spend the rest collecting data where it fails', 'Collect demos all week, train once at the end', 'Design a new architecture first, then collect data'], answer: 0 },
      { q: 'In computed-torque control, an unmodelled payload in the gripper causes what?', options: ['A tracking error, because the dynamics are no longer cancelled exactly; add integral action or estimate the payload', 'Nothing, feedback removes it completely', 'Instant instability'], answer: 0 },
    ],
  },
  {
    id: 'iq_plan', course: 'interview', kind: 'read', title: 'How to prepare: a robot learning interview plan',
    text: `<p>A robot learning interview loop (research internships, research engineer and ML engineer roles at robotics companies and labs) usually has some mix of these rounds. This map covers the concepts. Here is how to turn it into interview readiness, and what it does <i>not</i> cover.</p>
<p><b>1 · Coding.</b> Usually general Python (data structures, a medium algorithm problem), sometimes ML coding: “implement attention / a training loop / k-means / a Kalman filter.” Practice: redo these lessons <b>without the starter code</b>, on a blank page, in under 20 minutes each: Attention, DAgger, Kalman filter (Navigation Harbor), ICP (SLAM), backprop (Computer vision). Then redo two of them in <b>PyTorch</b>, because this site is plain Python on purpose and most jobs expect tensor fluency (shapes, batching, <code>einsum</code>, autograd).</p>
<p><b>2 · ML and robot learning fundamentals.</b> Explain out loud: covariate shift and DAgger, multimodality and why diffusion/flow heads exist, action chunking, how VLAs output actions, normalization, rotation representations, policy gradients and PPO, sim-to-real and domain randomization, evaluation statistics. The mock interview lesson is a warm-up; record yourself answering, then check the lesson.</p>
<p><b>3 · System design (“how would you build…”).</b> For example: <i>“Design the data and training pipeline for a robot that folds towels in 100 homes.”</i> Strong answers cover task definition and success criteria, data collection (teleop rig, operator training, throughput, QA), dataset format and metadata, the policy and why, evaluation (fixed scenes, enough trials, intervals), deployment and failure data flowing back. This is where an operations background is an advantage: having run real data-collection programs, you can talk about operator throughput, QA rejection rates and data diversity with numbers most candidates do not have. Practise turning that experience into a clear 30-minute design.</p>
<p><b>4 · Project and paper discussion.</b> Expect to be grilled on your own projects: what you tried, what failed, how you measured it. The strongest single preparation is <b>one end-to-end project on real hardware</b>: collect demos on an SO-101, train ACT or Diffusion Policy with LeRobot, evaluate with fixed scenes and Wilson intervals, then improve it with targeted recovery data and show the before and after. The Builder's Dock and the Imitation Studio walk through those steps. For papers, the CoRL Review Club format (claim, evidence, does it hold?) is exactly how to read them.</p>
<p><b>Papers worth knowing well enough to explain</b>: DAgger (Ross et al.), ${L('https://arxiv.org/abs/2304.13705', 'ACT')}, ${L('https://arxiv.org/abs/2303.04137', 'Diffusion Policy')}, ${L('https://arxiv.org/abs/2307.15818', 'RT-2')}, ${L('https://arxiv.org/abs/2406.09246', 'OpenVLA')}, ${L('https://arxiv.org/abs/2410.24164', 'π0')}, ${L('https://arxiv.org/abs/1707.06347', 'PPO')}, and the 6D rotation paper (${L('https://arxiv.org/abs/1812.07035', 'Zhou et al.')}). For each: the problem, the one key idea, the main limitation.</p>
<p><b>What this map does not cover</b>: deep learning engineering at scale (GPU training, mixed precision, distributed data loading), modern vision backbones beyond the CS231n companion, and general coding-interview practice. Use a coding-practice site for the latter, a few problems a week.</p>
<p><b>A four-week rhythm</b>: week 1, the Interview Dojo lessons plus the Kalman and SLAM lessons from scratch; week 2, PyTorch re-implementations and the mock interview; week 3, the SO-101 project's first baseline and evaluation; week 4, system design practice (out loud, timed) and a written project summary with numbers.</p>`,
  },
];
