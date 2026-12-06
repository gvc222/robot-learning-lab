# Syllabus coverage

Two public courses are used **as a reference only** to check that the Academy covers a college-level robot learning syllabus. Nothing is copied from them; this page maps their topics to our lessons and lists the gaps.

- NYU, *Robot Intelligence* (Spring 2022): [syllabus](https://nyu-robot-learning.github.io/robot-intel-class/syllabus/), 25 classes in six parts.
- MIT 2.12, *Introduction to Robotics* (Fall 2005): [lecture notes](https://ocw.mit.edu/courses/2-12-introduction-to-robotics-fall-2005/pages/lecture-notes/), eight chapters (chapter 8 is not posted).

Status: ✅ covered, 🟡 partly, ❌ gap. Gaps have a placeholder in `js/course/zones.js` (`planned`). Zones are the regions of the academy map.

## NYU Robot Intelligence

| Class | Topic | Status | Where |
| --- | --- | --- | --- |
| 1 | What a robot is, anatomy, role of intelligence | 🟡 | Base Camp (`state`); anatomy lesson planned |
| 2 | Links, joints, actuators; modeling | 🟡 | Base Camp |
| 3 | Rotations, translations, homogeneous transforms | ✅ | Kinematics: `rotations` |
| 4 | Positions to velocities | ✅ | Kinematics: `jacobian` |
| 5 | Forward kinematics (arms and mobile robots) | ✅ | Kinematics: `fk`, `diffdrive`, `bicycle` |
| 6 | Optimization (SGD and variants) | 🟡 | Optimization Foundry: `opt_gradient` (gradient descent, least squares); SGD, momentum and Adam not covered |
| 7 | Inverse kinematics | 🟡 | Kinematics: `ik` (numerical IK planned) |
| 8 | Soft intro to dynamics; the Jacobian | ✅ | `jacobian`; Machine Shop: `mech_dynamics` |
| 9 | P, PD and PID control | ✅ | Control Tower |
| 10 | LQR | ✅ | Optimization Foundry: `opt_lqr` |
| 11 | iLQR and DDP | ✅ | Optimization Foundry: `opt_linearize`, `opt_ilqr` (iLQR; DDP's second-order dynamics terms not covered) |
| 12 | Noisy measurements, Bayes' rule | ❌ | Sensing Observatory: histogram filter |
| 13 | Kalman and extended Kalman filters | 🟡 | `kalman` (linear); EKF planned |
| 14 | Localization and mapping | ✅ | `lidarmap`, SLAM course; particle filter planned |
| 16 | Planning, configuration spaces | 🟡 | `rrt`; configuration space lesson planned |
| 17 | A* | ✅ | Navigation Harbor: `astar` |
| 18 | Sampling-based planning (RRT) | ✅ | `rrt` |
| 19 | Making plans executable | ✅ | `trajtime`; `opt_trajopt` |
| 20 | Trajectory generation as optimization | 🟡 | `opt_trajopt` (path optimization) and `opt_ilqr` (shooting); direct collocation planned |
| 21 | Model predictive control | ✅ | Optimization Foundry: `opt_mpc` |
| 22 | Imitation learning | ✅ | Imitation Studio |
| 23 | Policy gradients | ✅ | Interview Dojo: `iq_pg` (REINFORCE with a baseline), `iq_ppo` (PPO's clipped objective) |
| 24 | Sim-to-real | ✅ | Sim Dome |
| 25 | Computer vision for robotics | ✅ | Sensing Observatory (CS231n companion, depth to point cloud) |

## MIT 2.12 Introduction to Robotics

| Chapter | Topic | Status | Where |
| --- | --- | --- | --- |
| 1 | Introduction | 🟡 | Base Camp |
| 2 | Actuators and drive systems | ✅ | Machine Shop: `mech_motors` (DC motor line, gear ratio, best ratio, reflected inertia); `servo` |
| 3 | Robot mechanisms | 🟡 | Machine Shop: `mech_mechanisms` (gear trains, backlash); linkages and cams not covered |
| 4 | Planar kinematics | ✅ | Kinematics |
| 5 | Differential motion | ✅ | Kinematics: `jacobian`, `singularity` |
| 6 | Statics | ✅ | Machine Shop: `mech_statics` (Jᵀ F, gravity torques, holding a payload) |
| 7 | Dynamics | ✅ | Machine Shop: `mech_dynamics` (M, C, G, simulation, energy check); Control Tower: `ctl_computed` (computed torque) |
| 9 | Force and compliance control | ✅ | Control Tower: `ctl_impedance` (impedance in the lesson, admittance in the text) |

## What our Academy has that these two do not

Real hardware (SO-101 build, calibration, leader arm), digital twins, deployment, data pipelines and LeRobot, world models, humanoid RL, scene-to-policy pipelines, SLAM from scratch, and a recent-papers lab. The weak side is now classical mechanics (motors, statics, dynamics) and probabilistic estimation, which is where the planned lessons go.

## Gap list, in the order I would build it

1. ~~Optimization Foundry~~ built: gradient descent, LQR, iLQR, trajectory optimization, MPC (7 lessons). Direct collocation is still planned.
2. ~~Machine Shop~~ built: motors and gears, backlash, statics, dynamics (5 lessons with the quiz). Unlocks computed-torque and impedance control, which are next in the Control Tower.
3. **Sensing**: Bayes filter, EKF, particle filter.
4. ~~Control~~ built: computed torque and impedance (3 lessons with the quiz).
5. **Small ones**: anatomy, numerical IK, configuration space. (Policy gradients and PPO are now in the Interview Dojo.)

## Beyond the syllabi: interview prep

The Interview Dojo zone is not from either syllabus. It collects what robot learning interviews ask you to explain or implement: covariate shift and DAgger, ACT's action chunking and temporal ensembling, attention, quaternions and the 6D rotation, VLA action tokenization, REINFORCE and PPO, plus a mock interview and a study plan.
