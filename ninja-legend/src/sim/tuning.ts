/** Every gameplay number in one place. Distances in pixels, speeds in px/s, durations in 60 Hz ticks. */
export const TICK = 1 / 60;
export const TILE = 40;

export const BODY = { gravity: 2000, maxFall: 900, slopeSnap: 20, stepUp: 18 } as const;

export const PLAYER = {
  w: 26, h: 66, crouchH: 36,
  run: 330, crouch: 130, carry: 170,
  accel: 3600, airAccel: 2200,
  jump: 760, jumpCut: 0.45, coyote: 6, buffer: 6,
  wallSlide: 160, wallJumpX: 380, wallJumpY: 700, wallLock: 8,
  climbX: 170, climbLock: 4,
  roll: 560, rollTicks: 22, rollCooldown: 12,
  slashTicks: 7, slashCooldown: 20, slashReach: 92, slashHalfAngle: 1.05, slashImpulse: 480, lunge: 860,
  throwCooldown: 18, throwSpeed: 1050, bombSpeed: 760, darts: 3, bombs: 2,
  focusDrain: 1 / 60, focusCharge: 1 / 360, focusScale: 0.25,
  interact: 56, hookReach: 300, hookSpeed: 950,
} as const;

export const NOISE = {
  step: 150, stepEvery: 18, land: 190, landSpeed: 620, roll: 90, slash: 70, glass: 260,
  bomb: 380, shot: 620, door: 90, kick: 300, shout: 480, body: 110,
} as const;

export const SIGHT = {
  halfAngle: 0.5, lit: 480, dark: 84, litLevel: 0.3,
  fillNear: 1 / 14, fillFar: 1 / 44, drain: 1 / 90, suspicious: 0.35,
} as const;

export const GUARD = {
  w: 30, h: 70, walk: 80, investigate: 130, chase: 215, brute: 270,
  lookTicks: 130, waitTicks: 70, alarmTicks: 600, reach: 50,
  windup: { lookout: 26, brute: 20, shield: 32, shooter: 38, boss: 34 },
  recover: 34, fling: 380, flingUp: 330, float: 0.5, bullet: 900, react: 24, loseTicks: 150, tolerance: 14, level: 60,
} as const;

/** The master of the last room. `open` is how long he can be cut after each mistake. */
export const BOSS = {
  lives: 3, blades: 3, spread: 0.17, blade: 620,
  dash: 940, dashTicks: 44, past: 150, touch: 30,
  windup: { dash: 36, throw: 34, ambush: 30 },
  open: { dash: 52, parry: 58, stun: 80, throw: 26 },
  rest: 20, near: 420, vanish: 80, blink: 34, behind: 150, room: 100, answer: 12, push: 480, fallTicks: 100, walk: 140, still: 36000,
} as const;

export const LAMP = { range: 460, halfAngle: 0.52 } as const;
export const LANTERN = { range: 300, halfAngle: 0.42 } as const;
export const ALERT_SIGHT = { halfAngle: 1, dark: 200, sense: 70 } as const;

export const DOOR = { w: 12, tall: 2, kickDepth: 100 } as const;
export const HAZARD = { half: 4 } as const;
export const BULLET = { radius: 6, deflect: 1.3 } as const;

export const GROUPS = { rewindTicks: 360 } as const;
