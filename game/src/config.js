// Every tuning number, colour and piece of geometry in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** The pitch rectangle, inside the stands. Goals sit on its left/right edges. */
export const PITCH = { x: 96, y: 92, width: 1088, height: 536 };
export const GOAL = { mouth: 150, depth: 26 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Match length: two halves of this many seconds. */
export const HALF_SECONDS = 60;
/** Seconds the goal banner stays up before the next kickoff. */
export const GOAL_PAUSE = 2.6;
/** Seconds the half-time card stays up. */
export const HALF_PAUSE = 3.0;

export const BALL = {
  radius: 7,
  friction: 0.985, // velocity kept per step (60/s)
  maxSpeed: 900,
  dribbleOffset: 20, // ball sits this far ahead of the carrier
  controlRadius: 18, // a player this close to a loose ball takes it
  stealCooldown: 0.3, // seconds after a pass/shot before control can change
};

export const PLAYER = {
  radius: 14,
  walkSpeed: 225,
  sprintSpeed: 335,
  accel: 2600,
  // Stamina: sprint drains, walking recovers. Below the floor you cannot sprint.
  staminaMax: 100,
  staminaDrain: 30,
  staminaRegen: 18,
  staminaFloor: 22,
  // A carrier holds the ball a little tighter than a chaser.
  tackleRadius: 17,
};

export const PASS = { speed: 520, lead: 0.35 };
export const SHOOT = { minSpeed: 560, maxSpeed: 880, range: 300 };

/** Seconds between AI decisions per player (the sim still steps at 60/s). */
export const AI_TICK = 0.12;

export const TEAMS = {
  home: {
    name: 'Kampung Kites',
    short: 'KIT',
    kit: '#e5484d', // red shirts
    trim: '#ffffff',
    skin: '#f2c89b',
    attackDir: 1, // attacks the right-hand goal
  },
  away: {
    name: 'Harbor Herons',
    short: 'HER',
    kit: '#2563eb', // blue shirts
    trim: '#dbeafe',
    skin: '#8d6e63',
    attackDir: -1, // attacks the left-hand goal
  },
};

/** Formation slots as fractions across the pitch (0 = own goal, 1 = enemy goal),
 *  and across its height (0 = top, 1 = bottom). Mirrored by attack direction. */
export const FORMATION = [
  { x: 0.04, y: 0.50, role: 'GK' },
  { x: 0.30, y: 0.22, role: 'DF' },
  { x: 0.30, y: 0.78, role: 'DF' },
  { x: 0.58, y: 0.35, role: 'MF' },
  { x: 0.58, y: 0.65, role: 'FW' },
];

export const PALETTE = {
  stand: '#1c2733',
  standLine: '#2b3a4a',
  pitch: '#3f9e4d',
  pitchAlt: '#379347',
  pitchLine: '#e8f5e9',
  hud: '#101820',
  hudText: '#f4f7f5',
  hudMuted: '#9fb3a8',
  ball: '#f8fafc',
  ballShadow: 'rgba(0,0,0,0.35)',
  text: '#f4f7f5',
  gold: '#f2c94c',
  banner: 'rgba(16,24,32,0.82)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
