// The academy map: every lesson lives in exactly one zone (a region on the map). Courses stay as the
// ordered learning paths inside the lessons files; zones group lessons by *topic* across courses, so the
// map reads like a college syllabus for robot learning. `planned` lessons are gaps found by comparing with
// two reference syllabi (NYU Robot Intelligence 2022, MIT 2.12 Intro to Robotics 2005) and are not built yet.
// x/y are first-guess map positions in percent of the map; `to` draws the suggested trail between zones.
//
// Ids of lessons are in lessons*.js. test: tests/zones.test.mjs keeps this file honest.

export const ZONES = [
  { id: 'basecamp', name: 'Base Camp', icon: '⛺', color: '#4fd08a', x: 8, y: 78, to: ['kinematics'],
    blurb: 'What a robot is, and how to describe one with numbers.',
    lessons: ['state', 'radians'],
    planned: [{ id: 'p_anatomy', title: 'Anatomy of a robot: links, joints, actuators, sensors, controller', ref: 'NYU 1–2 · MIT ch 1' }] },

  { id: 'kinematics', name: 'Kinematics Quarter', icon: '📐', color: '#6ab0ff', x: 24, y: 58, to: ['machine', 'control', 'sensing'],
    blurb: 'Where is the hand? How do joints map to motion? Rotations, forward and inverse kinematics, the Jacobian.',
    lessons: ['rotations', 'fk', 'ik', 'jacobian', 'singularity', 'diffdrive', 'bicycle'],
    planned: [{ id: 'p_numik', title: 'Numerical inverse kinematics: damped least squares', ref: 'NYU 7 · MIT ch 5' }] },

  { id: 'machine', name: 'Machine Shop', icon: '⚙️', color: '#ff9d3c', x: 22, y: 30, to: ['control'],
    blurb: 'Motors, gears, forces and the equations of motion: why a real arm sags, and what the servo is doing.',
    lessons: ['servo'],
    planned: [
      { id: 'p_motors', title: 'Actuators and drive systems: motors, gear ratios, torque and speed', ref: 'MIT ch 2' },
      { id: 'p_mechanisms', title: 'Mechanisms: linkages, transmissions, backlash', ref: 'MIT ch 3' },
      { id: 'p_statics', title: 'Statics: joint torques from a hand force (Jacobian transpose)', ref: 'MIT ch 6' },
      { id: 'p_dynamics', title: 'Dynamics: equations of motion for a two-link arm, gravity and inertia', ref: 'NYU 8 · MIT ch 7' },
    ] },

  { id: 'control', name: 'Control Tower', icon: '🗼', color: '#b79cff', x: 42, y: 22, to: ['optimization', 'sensing'],
    blurb: 'Feedback: P, PD, PID, feed-forward, whole-arm control, timing, and how to push on the world.',
    lessons: ['ctlloop', 'pcontrol', 'pd', 'pid', 'armctl', 'trajtime', 'proj_basics'],
    planned: [
      { id: 'p_computedtorque', title: 'Computed-torque control: cancel the dynamics, then PD', ref: 'MIT ch 7 · NYU 9' },
      { id: 'p_impedance', title: 'Force and compliance control: impedance and admittance', ref: 'MIT ch 9' },
    ] },

  { id: 'optimization', name: 'Optimization Foundry', icon: '🔥', color: '#ff6b6b', x: 58, y: 40, to: ['planning', 'imitation'],
    blurb: 'Gradient descent, optimal control and trajectory optimization: the math behind most modern planners and policies.',
    lessons: [],
    planned: [
      { id: 'p_gradient', title: 'Optimization on-ramp: gradient descent and least squares', ref: 'NYU 6' },
      { id: 'p_lqr', title: 'LQR: the best linear controller, in 20 lines', ref: 'NYU 10' },
      { id: 'p_ilqr', title: 'iLQR and DDP: LQR for nonlinear robots', ref: 'NYU 11' },
      { id: 'p_trajopt', title: 'Trajectory optimization: plans as optimization problems', ref: 'NYU 19–20' },
      { id: 'p_mpc', title: 'Model predictive control: replan every step', ref: 'NYU 21' },
    ] },

  { id: 'sensing', name: 'Sensing Observatory', icon: '🔭', color: '#5ad1d1', x: 42, y: 58, to: ['planning'],
    blurb: 'Noisy measurements, filters, cameras, depth and vision: how a robot estimates what is true.',
    lessons: ['kalman', 'lidarmap', 'intrinsics', 'extrinsics', 'pointcloud', 'cv_conv', 'cv_knn', 'cv_linear', 'cv_autograd', 'cv_shapes', 'cv_detect', 'cv_concepts', 'proj_vision'],
    planned: [
      { id: 'p_bayes', title: 'Noisy measurements and Bayes’ rule: a histogram filter', ref: 'NYU 12' },
      { id: 'p_ekf', title: 'Extended Kalman filter for a nonlinear robot', ref: 'NYU 13' },
      { id: 'p_particle', title: 'Particle filter: localize in a known map', ref: 'NYU 14' },
    ] },

  { id: 'planning', name: 'Navigation Harbor', icon: '⚓', color: '#4aa3df', x: 60, y: 70, to: ['dock'],
    blurb: 'Plan a path, build a map, find yourself in it: A*, RRT, SLAM and a delivery robot.',
    lessons: ['mobileintro', 'astar', 'rrt', 'slam', 'slamintro', 'slam_pose', 'slam_icp', 'slam_edge', 'slam_optimize', 'slam_loops', 'slam_real', 'delivery', 'proj_mobile'],
    planned: [{ id: 'p_cspace', title: 'Configuration space: turning a robot into a point', ref: 'NYU 16' }] },

  { id: 'imitation', name: 'Imitation Studio', icon: '🎬', color: '#f2d95c', x: 74, y: 28, to: ['arcade', 'dome'],
    blurb: 'Learn from demonstrations: collect, clean, label and train. Behaviour cloning to flow matching, plus language and human video.',
    lessons: ['bc', 'flow', 'proj_learn', 'annotate', 'language', 'ego', 'stats', 'export', 'wam', 'dexgrasp', 'proj_data'],
    planned: [] },

  { id: 'arcade', name: 'Reinforcement Arcade', icon: '🕹️', color: '#e58bd0', x: 90, y: 44, to: ['dome'],
    blurb: 'Rewards, Q-learning, policy search and humanoids that learn to walk.',
    lessons: ['reward', 'qlearn', 'hillclimb', 'rewardmodel', 'rlfinetune', 'humanoid', 'proj_rl', 'legged'],
    planned: [{ id: 'p_pg', title: 'Policy gradients (REINFORCE) on a robot task', ref: 'NYU 23' }] },

  { id: 'dome', name: 'Sim Dome', icon: '🧪', color: '#8d97a8', x: 82, y: 66, to: ['dock'],
    blurb: 'Build worlds, randomize them, run the full scene-to-policy pipeline and close the sim-to-real gap.',
    lessons: ['mjcf', 'waypoints', 'domainrand', 'proj_sim', 'scenegen', 'collectdata', 'trainloop', 'runpolicy', 'offlineeval', 'onlineeval', 'pipelinelocal'],
    planned: [] },

  { id: 'dock', name: 'Builder’s Dock', icon: '🛠️', color: '#c9a36a', x: 76, y: 88, to: ['frontier'],
    blurb: 'Real hardware and real deployment: the SO-101, digital twins, ROS 2 and robots that work a full shift.',
    lessons: ['so101parts', 'so101motors', 'so101assembly', 'so101calib', 'leaderteleop', 'proj_hardware',
      'twincapture', 'twinmesh', 'twininertia', 'twinfriction', 'twinvalidate', 'proj_twin',
      'deployintro', 'deployrecover', 'deploysmooth', 'deploydata', 'proj_deploy',
      'ros2', 'ros2code', 'proj_core2'],
    planned: [] },

  { id: 'frontier', name: 'Frontier Lab', icon: '🚀', color: '#ff9d3c', x: 92, y: 88, to: [],
    blurb: 'Read the newest papers hands-on: the CoRL 2026 review club.',
    lessons: ['diffusion', 'supermimic', 'flora', 'audit', 'robottt', 'play2perfect', 'grail', 'disco'],
    planned: [] },
];

export const zoneOf = (lessonId) => ZONES.find((z) => z.lessons.includes(lessonId))?.id ?? null;
export const plannedCount = () => ZONES.reduce((n, z) => n + z.planned.length, 0);

// How far through a zone someone is. `next` is the first lesson in the zone they have not finished (null if none).
export function zoneProgress(zone, done) {
  const n = zone.lessons.filter((id) => done[id]).length;
  return { done: n, total: zone.lessons.length, planned: zone.planned.length, next: zone.lessons.find((id) => !done[id]) ?? null };
}
