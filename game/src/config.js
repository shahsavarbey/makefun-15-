// The single place that holds every tuning constant for EMBER CUP, an original 5-a-side arcade soccer game (top-down pitch, Ember reds vs Azure blues, you control the Ember player nearest the ball; first to 5 goals or 90 seconds wins the match).

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const PITCH = { x: 60, y: 60, width: 1160, height: 600, goalWidth: 180, goalDepth: 34, lineWidth: 4, centerRadius: 90 };
export const MATCH = { seconds: 90, winGoals: 5 };
export const BALL = { radius: 11, friction: 0.92, maxSpeed: 900, shotPower: 780, passPower: 520, kickPower: 620, trapRadius: 26 };
export const PLAYER = { radius: 17, speed: 260, sprint: 340, accel: 2400, tackleRadius: 30, kickCooldown: 0.35, passCooldown: 0.3 };
export const GOALKEEPER = { radius: 18, speed: 300, dive: 420, lineOffset: 26 };
export const AI = { chaseRadius: 320, supportDistance: 150, reaction: 0.12, passChance: 0.6 };
export const TEAMS = {
  home: { name: 'Ember', shirt: '#e8532f', shorts: '#7a1f0d', sock: '#e8532f', trim: '#ffd166' },
  away: { name: 'Azure', shirt: '#2f7fe8', shorts: '#0d2f7a', sock: '#2f7fe8', trim: '#bfe3ff' }
};
export const FORMATION = {
  home: [
    { x: 110, y: 360 },
    { x: 330, y: 200 },
    { x: 330, y: 520 },
    { x: 560, y: 360 },
    { x: 800, y: 360 }
  ],
  away: [
    { x: 1170, y: 360 },
    { x: 950, y: 200 },
    { x: 950, y: 520 },
    { x: 720, y: 360 },
    { x: 480, y: 360 }
  ]
};
export const PALETTE = {
  backdrop: '#0d1a12',
  grassA: '#2f8f4e',
  grassB: '#2a8447',
  line: '#f2f7f2',
  goal: '#e8eef2',
  ball: '#f8f8f8',
  ballShadow: 'rgba(0,0,0,0.35)',
  panel: '#101c16',
  text: '#f2f7f2',
  muted: '#9fb8a8',
  gold: '#ffd166',
  red: '#e8532f',
  blue: '#2f7fe8'
};
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'ember-cup.best';
