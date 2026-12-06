# 🦾 Robot Learning Lab

**A hands-on, beginner-friendly introduction to robotics and robot learning, played as your first week on the job at a robotics lab.**

You don't read about robot learning here. You badge in to *Boinkie’s Robot Lab*, get a board of tickets from your research lead, and do the work: write a little robot code, teleoperate an arm to collect demonstrations, clean a messy dataset by watching every episode, train a policy, and prove it on an evaluation workbench. Then you ship one on your own, against real constraints.

Everything runs in the browser. No install, no account, no backend.

> **Live site:** https://gvc222.github.io/robot-learning-lab/

## What you do

**Week 1: onboarding**

| Ticket | App | What you learn |
| --- | --- | --- |
| ROB-2 | **Academy**: Robot basics & control | Starts on real robots, not a toy arm: the SO-101 (default) and I2RT YAM from MuJoCo Menagerie, or load your own URDF/MJCF, with a slider per joint. Radians, forward kinematics (θ₁, θ₂… drawn as angle arcs, real link lengths, add links), inverse kinematics (drag the target, see both elbow solutions), then a control track: what a control loop is, P, PD (damping ratio), PID and gravity feed-forward, joint-space PD + gravity compensation on a two-link arm in MuJoCo, and how real smart servos do it (LeRobot's SO-101 servo gains). Every lesson opens with an interactive explainer before the code, and control labs have gain sliders that rerun your controller. |
| ROB-3 | **Teleop** | Drive a simulated arm with the keyboard (WASD + R/F + Space) or a gamepad (sticks to move, A to grip, X/Start to record) and record demonstrations with a task language attached. |
| ROB-4 | **Dataset** | Replay 24 episodes from the "night shift", read the metrics, keep or discard each one, get a QA report on what you missed and why it matters. |
| ROB-5 | **Train** | Nine policy architectures: the families LeRobot ships (ACT, Diffusion Policy, VQ-BeT, SmolVLA, π0, π0-FAST, π0.5) plus GR00T N1.7 and Fast-WAM. Hyper-parameters, loss curves, GPU-hours, out-of-memory errors, a diverging learning rate. |
| ROB-6 | **Eval** | One task language, several policies, same cube layouts. Change spread, visual shift, action chunk size and speed and watch who breaks. |
| ROB-7 | **Academy**: Simulation and RL (optional) | MuJoCo XML, a scripted pick, sim-to-real with domain randomization, rewards, Q-learning, random-search RL on the MuJoCo arm, reward models, RL fine-tuning. |
| ROB-8 | **Capstone** | No guide. A different robot, two task languages, one policy, and hard targets for success rate, time per trajectory, motion quality, offline error, onboard VRAM, GPU budget and operator budget. |

**Week 2: research tools**

| Ticket | App | What you learn |
| --- | --- | --- |
| ROB-9 | **World Models** | Generate synthetic robot data with a world model: snapshot the robot's camera, fine-tune either a video world model (actions inferred by an inverse dynamics model) or a world action model (frames and actions predicted together), prompt it, and review the generated rollouts for off-task behavior and physics glitches before they enter your dataset. |
| ROB-10 | **Dataset** + **Train** | Split episodes into timestamped subtasks by hand or with a FLORA-style auto-labeler (captions + 1–5 outcome scores), then train with subtask or dense captions. |
| ROB-11 | **Academy**: Data, language & human video | Write a subtask segmenter, what language buys (DeMiAn), egocentric pretraining (EgoMimic, HumanScale), Wilson intervals and how many trials an eval needs, LeRobotDataset export. |
| ROB-12 | **Eval** | Sim-to-real: change friction and mass in MuJoCo, or flip on a "real robot" with hidden calibration error and latency. Compare policies trained with and without domain randomization. Every run shows 95% intervals and a paired McNemar test. |
| ROB-13 | **Academy**: Build an SO-101 | The open-source LeRobot arm: kit and gear ratios, a virtual `lerobot-setup-motors` bench, assembly and wrist cameras, arm calibration (LeRobot's exact normalization), camera intrinsics and extrinsics checked against MuJoCo's real cameras. |
| ROB-14 | **Sandbox → Academy**: CoRL 2026 Review Club | The six CoRL 2026 award finalists (SuperMimic won Best Paper; also the benchmark audit, RoboTTT, Play2Perfect, GRAIL, DISCO) plus Diffusion Policy and FLORA. Each has a paper summary with its real numbers and a code check or reviewer quiz. |
| ROB-15 | **Dataset** | **Open a real LeRobot dataset** (v2.x/v3.0 Parquet, from a folder or the Hub) to inspect episodes, task text and joint trajectories. Export kept episodes as a zip plus `convert_to_lerobot.py`, which rebuilds them as a real `LeRobotDataset` (v3 API) to train with LeRobot or push to the Hub. |

### Week 3: twins, deployment, mobile robots, hands

| Ticket | App | What you learn |
| --- | --- | --- |
| ROB-16 | **Academy**: Digital twins | Scan (photogrammetry with COLMAP/Meshroom) or CAD (Tinkercad, Onshape, FreeCAD) a real object; fix units, holes and volume; mass and inertia into MJCF; measure friction with a tilting board that really runs in MuJoCo; visual vs collision meshes and system identification. |
| ROB-17 | **Academy**: Deployment, the coffee shift | A long-horizon cafe task in MuJoCo (cup → machine → brew → tray) with cups that really slip: write a shift that checks and regrasps (at a 35% slip rate, a script without checks serves only a few of 20 orders), blend between skills with minimum-jerk superposition, and sort real shift logs into clean / recovered / failed / bad. Points to the real ViFailback failure dataset. |
| ROB-18 | **Academy**: Mobile robots & delivery | Locomotion and the automotive autonomy stack, differential drive, the kinematic bicycle model, a Kalman filter fusing slipping odometry with GPS, occupancy-grid mapping from MuJoCo ray-cast lidar, A*, and a capstone where your pure-pursuit controller drives a wheeled robot (real wheel contacts) on three food deliveries. Mapping and localization are taught inside the course rather than as a separate SLAM prerequisite. |
| ROB-19 | **Sandbox → Hand Cam** | Webcam teleop of a dexterous hand: MediaPipe tracks 21 landmarks in the browser, they are retargeted onto MuJoCo Menagerie's 16-joint LEAP Hand, and a detector labels your grasp with its top-3 Feix GRASP taxonomy types (33 types). Log grasps with their landmarks. |
| ROB-20 | **Sandbox → Leader Arm** (optional) | Plug a real SO-101 leader arm into the laptop. Chrome/Edge talk to the Feetech STS3215 servos over the Web Serial API (1 Mbaud, torque off, READ of Present_Position at register 56), map them with your `lerobot-calibrate` file the way LeRobot's degrees mode does, and drive a simulated SO-101 (MuJoCo Menagerie). Record 30 Hz episodes with a task line; they are kept (newest 20), viewable in Dataset → Open a real LeRobot dataset → My recordings, and exportable as a LeRobot bundle. No arm? Sliders. |

Orange sticky notes from your lead (the guide popups) walk you through each ticket step by step.

### Week 4: fundamentals and real training

| Ticket | App | What you learn |
| --- | --- | --- |
| ROB-21 | **Academy**: Perception, planning & ROS 2 | 3D rotation matrices and rigid-body transforms; back-project a depth image (ray-cast from MuJoCo's camera) into a point cloud and locate a cube; the Jacobian and damped-least-squares IK tracking a moving target; RRT motion planning around obstacles; ROS 2 concepts, then two nodes written against a small `rclpy`-shaped stand-in. |
| ROB-22 | **Academy**: Train real policies | Behaviour cloning with a real neural network trained in the browser on MuJoCo demos (success on new layouts goes roughly 0/20 → 15/20 → 20/20 with 10, 20 and 40 demos); flow matching on a two-mode action distribution; a MuJoCo quadruped whose trot gait you write and improve with random search. |

**Courses added later (not tied to a story ticket):**

| Course | What you learn |
| --- | --- |
| **SLAM: scan matching, pose graphs, loop closure** | After Mobile robots. In plain Python, no numpy: compose/invert/relative poses, ICP scan matching (the front end), a Gauss-Newton pose-graph optimizer with wrapped angles and a pinned start (the back end), and a gate that rejects false loop closures by comparing them with the odometry (without it, two bad loops take the trajectory error from 0.7 m to 2.9 m; with it, it drops to 0.05 m). |
| **Robot learning interview prep** | The Interview Dojo zone. Implement from scratch what interviews ask about: DAgger (behaviour cloning on clean demos survives 0% of episodes, one round of DAgger 100%), ACT's action chunking and temporal ensembling, scaled dot-product attention with a causal mask, quaternions and the 6D rotation representation, percentile normalization and 256-bin action tokens, REINFORCE with a baseline, and PPO's clipped objective (checked against a numerical gradient). Ends with a 12-question mock interview and a four-week study plan. |
| **Advanced control: computed torque and impedance** | Control Tower, on the Machine Shop's arm model. Computed torque (cancel M, C and G so every joint obeys the same critically damped error equation in any pose; checked against the analytic response) and impedance control (a virtual spring and damper at the hand, Jᵀ F plus gravity; a push of F moves the hand F/K, checked in simulation). |
| **Machine shop: motors, statics, dynamics** | After Robot basics. In plain Python, no numpy: the DC-motor torque line and the gear ratio that gives the most torque at a target speed, gear trains and backlash (the output stops short after a reversal), joint torques from a hand force (Jᵀ F, checked by virtual work), gravity torques (checked against the slope of the potential energy), and the two-link equations of motion M q̈ + C q̇ + G = τ, checked by energy conservation. |
| **Optimization & optimal control** | Fills the Optimization Foundry zone. In plain Python, no numpy: gradient descent and least squares (watch a too-big step blow up), LQR from the Riccati recursion, finite-difference linearization, iLQR that swings a pendulum upright (the backward pass is yours), trajectory optimization that bends a path around an obstacle (checked against a numerical gradient), and MPC that replans every step to reach a target through wind it does not know about. |
| **Simulation pipeline: scene to policy** | The whole loop in MuJoCo: write a scene generator, collect trajectories with noise injection and filtering, train with a learning-rate schedule and early stopping, run the policy closed-loop with post-processing and smoothing, evaluate offline (MSE, Spearman) and online (seeded rollouts, Wilson intervals, significance), then take it local (MuJoCo, LeRobot, GPU options). |
| **Reinforcement learning, humanoid** | Design a reward for a MuJoCo humanoid and watch random search train a standing policy on it; a speed-only reward makes it lunge and fall. |
| **Computer vision (CS231n companion)** | Convolution, kNN, a softmax classifier with a numerical gradient check, a tiny autograd, CNN size/parameter/receptive-field arithmetic, IoU and non-maximum suppression, with a roadmap to the real course. |
| **A project per course** | Optional "Project" lessons with real commands for building outside the browser: PD control in MuJoCo, a randomized scene factory, Isaac Lab or Gym humanoid training, recording a LeRobot dataset, training ACT on your SO-101, a digital twin, a deployment harness, SLAM with Nav2, a ROS 2 pick pipeline, Diffusion Policy on PushT. |

Learners earn **XP, levels and course badges** with congratulations from Boinkie (confetti on course completion), and each project lesson has a **Submit your project** form (a link and a few notes) that builds a downloadable markdown portfolio. Submissions stay in the browser unless you choose “Save & share”, which opens a prefilled GitHub issue.

Lessons also have **live knobs**: drag a constant from your code (a gain, a noise level, a smoothing factor) and the lab bench re-runs.

Progress lives in the browser; **Tickets → Your progress** downloads or loads a progress file. Every lesson has a feedback button that posts to a Google Sheet once you set `FEEDBACK_URL` ([setup](docs/feedback-sheet.md)), or opens a pre-filled GitHub issue otherwise.

## What is real and what is pretend

It matters to be honest about this in a teaching tool.

**Real**

- **Physics.** The arm, gripper, cubes and bin are simulated by the official [MuJoCo](https://mujoco.org) WebAssembly build. Grasps succeed or fail because of contact and friction, not a random number, including under the eval workbench's friction and mass changes. The scene is plain MJCF ([`js/sim/scene.js`](js/sim/scene.js)) with two real MuJoCo cameras.
- **Your code.** Academy lessons run real Python (CPython via [Pyodide](https://pyodide.org)) against real tests. Several labs check your code against the simulator itself: your camera projection must land on MuJoCo's rendered cube corners, your segmenter runs on a recorded demo.
- **Teleoperation, recording, replay, metrics, statistics.** Demos are recorded at 20 Hz; duration, path length, idle time and smoothness come from the trajectory. Confidence intervals and the McNemar test are computed from the actual trials.
- **Online evaluation and RL practice rollouts.** Every trial is a full physics rollout with success detected from the simulated state.
- **The LeRobot export.** The zip and script produce a genuine LeRobotDataset.
- **Week 3 physics.** The friction incline, the coffee shift (including every slip and regrasp), the delivery robot's wheel contacts and its lidar rays are all MuJoCo. The SO-101 and LEAP Hand are MuJoCo Menagerie models (meshes decimated to keep the page light).
- **The leader-arm protocol.** Packets match Feetech's SCServo SDK byte for byte (unit-tested); a mock serial port exercises the full read loop in the e2e test. It has not been tested against a physical arm, so treat first contact as a test.
- **Hand tracking.** MediaPipe Hand Landmarker runs in your browser; the video never leaves the laptop. The model file downloads from Google's storage the first time.

**Pretend**

- **Model training in the Train app.** The Train app does not train a network (the *Train real policies* course does: a small MLP, [`js/nn.js`](js/nn.js)). [`js/models.js`](js/models.js) is a small, readable formula that turns (model, the data you kept, hyper-parameters, language, pretraining, domain randomization) into a hidden skill level and behaviour quirks. The *direction* of each effect follows a cited paper; the sizes are invented.
- **The policies.** A "trained policy" is a scripted pick-and-place controller ([`js/sim/operator.js`](js/sim/operator.js)) acting out those quirks: mis-perceiving the cube, fumbling, stalling if it learned from idle demos, shaking if it learned from shaky ones, doing the wrong task if it can't read language. Domain-randomized policies carry objects more gently, a real physical difference that helps on heavy, slippery cubes and costs time on normal ones.
- **World models and labelers.** A generated rollout is a MuJoCo rollout corrupted the way generated video fails (ignoring the prompt; objects that blink or teleport), with noisy pseudo-actions. The FLORA-style auto-labeler and the RL reward model are rule-based with realistic error rates.
- **The grasp detector** is a nearest-prototype heuristic on hand shape, with prototypes written by hand for each of the 33 Feix types. It is right on clean demo poses and noisy on real hands; it cannot see object size, which separates several Feix types.
- **The 3D printer** ([`js/printer_sim.js`](js/printer_sim.js)) is rules of thumb, not physics: the limits are a Bambu Lab P2S's (256 mm cube, 300 °C nozzle, 110 °C bed, four-spool feeder) and the filament ranges are typical datasheet values, but whether a print fails is decided by simple rules (cold or greasy bed, missing supports, PLA heat creep in a closed box, TPU in the feeder, wet filament, too fast). Every failure it shows is one that really happens.
- **The numbers on the model cards** (GPU-hours, VRAM, latency) are plausible but invented. Parameter counts and paper results quoted in lessons are real and linked.

### Side quest: the 3D printer

The **3D Printer** app in the dock is a pretend enclosed printer. Load spools into a four-slot feeder (or the external holder), set nozzle and bed temperatures, fan, speed, plate, door, supports and brim, pick a model (a calibration cube, a boat, an SO-101 gripper jaw, a tall vase), and press print. Set it up right and you get a clean print; get it wrong and you get spaghetti, a clog, warping or stringing, with a report that says why and how to fix it. Leave the AI camera on and it catches spaghetti early, as the real ones do.

## Run it locally

It is a static site. Any web server works:

```sh
git clone https://github.com/gvc222/robot-learning-lab.git
cd robot-learning-lab
python3 -m http.server 8000    # then open http://localhost:8000
```

(Opening `index.html` straight from disk will not work: browsers block ES modules and WebAssembly on `file://`.)

Progress is saved in the browser's `localStorage`. "Reset the lab" on the Tickets board wipes it.

## Project layout

```
index.html            page shell
css/style.css         all styles
js/main.js            LabOS shell: dock, window, chat, ticket watcher
js/util.js            DOM helpers, saved state, progress export/import
js/story.js           tickets, teammate messages, guide popup steps   ← edit the "job" here
js/annotate.js        subtask segmentation + FLORA-style auto-labeler
js/zip.js             tiny zip writer for the LeRobot export
js/guide.js           the step-by-step popups
js/models.js          model zoo + the pretend training formula        ← tune the "learning" here
js/sim/scene.js       MJCF: robots, cubes, bin, task languages        ← add robots and tasks here
js/sim/sim.js         MuJoCo wrapper: IK, stepping, success checks
js/sim/operator.js    scripted controller + demo/episode metrics
js/sim/viewer.js      three.js renderer for any MuJoCo model (orbit or MuJoCo cameras)
js/sim/dreams.js      generated rollouts for the World Models app
js/sim/skills.js      the coffee shift: pick/place/press skills with real slips
js/sim/mobile.js      the delivery robot, city map and ray-cast lidar
js/sim/menagerie.js   loads MuJoCo Menagerie models (SO-101, LEAP Hand) into MuJoCo's file system
js/nn.js              a tiny MLP with Adam that really trains in the browser
js/sim/bc.js          behaviour cloning: reactive expert, demo recording, training, rollouts
js/lerobot.js         read LeRobot v2.x/v3.0 datasets (Parquet) from a folder or the Hub
js/gamepad.js         gamepad → teleop action (deadzone, edge-triggered buttons)
js/sim/legged.js      MuJoCo quadruped and gait runner
js/config.js          feedback endpoint and repo URL
js/hw/feetech.js      Feetech STS3215 protocol over Web Serial (the SO-101 servos)
js/hand/grasp.js      hand landmarks → features → Feix-33 grasp type; LEAP Hand retargeting
js/course/explain.js  interactive explainers shown before each lesson's code (sliders, live MuJoCo)
js/course/zones.js       the academy map's zones: every lesson placed once, plus planned lessons for syllabus gaps
js/apps/map.js          the pixel-art Academy map (drawn in code, no image files)
js/apps/printer.js      the pretend 3D printer (drawing and animation)
js/printer_sim.js       its rules: what goes wrong for which filament and settings (unit-tested)
js/course/lessons10.js  the SLAM course (pose graph, ICP, loop closure)
js/course/lessons11.js  the optimization course (gradient descent, LQR, iLQR, trajectory optimization, MPC)
js/course/lessons12.js  the Machine Shop course (motors and gears, backlash, statics, dynamics)
js/course/lessons13.js  advanced control (computed torque, impedance) on the Machine Shop arm
js/course/lessons14.js  robot learning interview prep (the Interview Dojo)
js/course/lessons*.js Academy curriculum: 18 courses, 125 lessons (code, quiz or lab)  ← add lessons here
js/apps/labs2-10.js    interactive lab benches for the newer lessons
js/apps/*.js          one file per app (Academy, Teleop, Sandbox (Leader Arm, Hand Cam), Dataset, World Models, Train, Eval, Capstone, Tickets)
vendor/               MuJoCo WASM, three.js, Pyodide, MediaPipe, Menagerie models (checked in; see vendor/README.md)
tests/                headless checks (below)
```

No framework and no build step: plain ES modules.

## Tests

```sh
npm test                  # physics + scripted controller in Node, and a check that every guide popup still points at a real element
npm run test:calibration  # does the hidden "skill" number map to sensible success rates?
node tests/dr.test.mjs    # does domain randomization help under shifted physics (real rollouts)?
node tests/zones.test.mjs # every lesson is on the map exactly once
node tests/lerobot.test.mjs # reads the v2.1 and v3.0 Parquet fixtures (tests/fixtures; regenerate with the .py next to them)
node tests/gamepad.test.mjs # stick mapping, deadzone, button edges
node tests/hand.test.mjs  # Feix classifier (incl. rotated/noisy hands) + Feetech packets vs the SDK
node tests/starters.mjs   # every code lesson's untouched starter must fail its own tests
npm run test:e2e          # whole flow in headless Chrome via Playwright: every lesson passes
                          # (code, quizzes, the motor bench), World Models, annotation, export,
                          # RL fine-tuning, eval statistics, and the capstone is achievable
```

`test:e2e` expects Playwright and Chrome to be available; adjust the paths at the top of `tests/shot.mjs`.

## Ideas for next steps

- More robots (a bimanual setup, a mobile base) and tasks (pushing, drawers, sorting by language).
- Use the real trained network inside the Train and Eval apps (today it lives in its Academy lesson).
- Accounts and synced progress (GitHub sign-in with a hosted database), then honour-based certificates.
- Use the SO-101 Menagerie model in the main Teleop, Dataset and Eval apps, not only the Leader Arm station.
- Real-time leader-arm streaming into the Sprout/Dataset QA flow (today leader recordings are viewed and exported as their own LeRobot bundle, in the simulator's radians).
- A laundry-folding variant of the deployment course (MuJoCo flex/cloth).
- SLAM extras: point-to-line ICP, robust (Huber) edge costs instead of the hard loop gate.
- Optimization extras: SGD, momentum and Adam, direct collocation with constraints.
- Decode and play the camera videos of an opened LeRobot dataset (today the viewer shows episodes, task text and joint trajectories only).

## Credits

Physics by [MuJoCo](https://github.com/google-deepmind/mujoco) (Google DeepMind, Apache-2.0). Rendering with [three.js](https://threejs.org) (MIT). Python by [Pyodide](https://pyodide.org) (MPL-2.0). Robot models from [MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie) (SO-101 by TheRobotStudio, Apache-2.0; I2RT YAM, MIT; LEAP Hand, MIT). Hand tracking by [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache-2.0). Grasp types from Feix et al., *The GRASP Taxonomy of Human Grasp Types*, IEEE THMS 2016. SO-101 build and calibration content follows the [LeRobot SO-101 guide](https://huggingface.co/docs/lerobot/so101) and [SO-ARM100](https://github.com/TheRobotStudio/SO-ARM100). Paper summaries link to their sources on arXiv. The model families referenced (ACT, Diffusion Policy, VQ-BeT, SmolVLA, π0, π0-FAST, π0.5, GR00T, Fast-WAM) and tools (DreamGen, UVA, FLORA) belong to their authors; this project is not affiliated with them and does not run those models.

MIT licensed. See [LICENSE](LICENSE).

## Find the author

Questions, bugs, ideas, or something you built with the lab? Say hi (there is also a **👋 Say hi** button in the app):

- Website: [playtimediary.com](https://playtimediary.com)
- GitHub: [gvc222](https://github.com/gvc222)
- LinkedIn: [giannacalderon](https://www.linkedin.com/in/giannacalderon)
- Discord: `boinkie`

Contact details live in `js/config.js` (`CONTACT`).
