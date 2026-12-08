import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_KICK, EVENT_GOAL_HOME, EVENT_GOAL_AWAY, EVENT_END, EVENT_SAVE } from './world.js';
import { ACTION_SHOOT, ACTION_PASS, ACTION_PAUSE, ACTION_CONFIRM, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game');
  const statusEl = document.getElementById('status');

  function announce(msg) {
    if (statusEl) {
      statusEl.textContent = '';
      setTimeout(() => {
        statusEl.textContent = msg;
      }, 50);
    }
  }

  // Read URL parameters
  const params = new URLSearchParams(window.location.search);
  const seedParam = params.get('seed');
  const seed = seedParam !== null ? parseInt(seedParam, 10) : 1337;
  const shotParam = params.get('shot');

  const random = createRandom(seed);
  const world = createWorld(random);
  const input = createInput(canvas);
  const audio = createAudio();
  const renderer = createRenderer(canvas);

  let screen = SCREEN_TITLE;
  let best = 0;

  try {
    const saved = localStorage.getItem(BEST_KEY);
    if (saved !== null) {
      best = parseInt(saved, 10) || 0;
    }
  } catch (e) {}

  function saveBest(score) {
    if (score > best) {
      best = score;
      try {
        localStorage.setItem(BEST_KEY, String(best));
      } catch (e) {}
    }
  }

  // Track Shift key for sprint
  let sprintHeld = false;
  window.addEventListener('keydown', (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      sprintHeld = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      sprintHeld = false;
    }
  });

  // Visibility change pause
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Game paused.');
    }
  });

  function startGame() {
    world.reset();
    audio.whistle(1);
    screen = SCREEN_PLAY;
    announce('Playing. Ember versus Azure.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.whistle(3);
    saveBest(world.state.scoreHome);
    announce(`Full time. Ember ${world.state.scoreHome}, Azure ${world.state.scoreAway}.`);
  }

  // Handle ?shot= mode
  if (shotParam) {
    const shotResult = stageShot(shotParam, world);
    screen = shotResult.screen;
    best = shotResult.best;

    // Paint twice and set window.__shotReady
    renderer.draw(world.state, screen, best);
    requestAnimationFrame(() => {
      renderer.draw(world.state, screen, best);
      window.__shotReady = true;
    });
    return;
  }

  let lastTime = performance.now();
  let accumulator = 0;

  function loop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
    lastTime = timestamp;

    accumulator += dt;
    while (accumulator >= STEP) {
      // Input and update
      const dir = input.direction();
      const move = { x: dir.x, y: dir.y, sprint: sprintHeld };
      const actions = input.takeActions();
      const passTarget = input.passTarget();

      // Check pause / confirm actions
      if ((actions & ACTION_PAUSE) !== 0) {
        if (screen === SCREEN_PLAY) {
          screen = SCREEN_PAUSED;
          audio.click();
          announce('Game paused.');
        } else if (screen === SCREEN_PAUSED) {
          screen = SCREEN_PLAY;
          audio.click();
          announce('Game resumed.');
        }
      }

      if ((actions & ACTION_CONFIRM) !== 0) {
        if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
          startGame();
        } else if (screen === SCREEN_PAUSED) {
          screen = SCREEN_PLAY;
          audio.click();
          announce('Game resumed.');
        }
      }

      // Also allow clicking canvas or pressing space/enter on title/over screens
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        if ((actions & ACTION_SHOOT) !== 0 || (actions & ACTION_CONFIRM) !== 0) {
          startGame();
        }
      } else if (screen === SCREEN_PLAY) {
        const events = world.step(STEP, move, actions, passTarget);

        if ((events & EVENT_GOAL_HOME) !== 0) {
          audio.goal();
          audio.whistle(2);
          announce('Goal for Ember!');
        } else if ((events & EVENT_GOAL_AWAY) !== 0) {
          audio.whistle(2);
          announce('Goal for Azure.');
        } else if ((events & EVENT_KICK) !== 0) {
          audio.kick();
        } else if ((events & EVENT_SAVE) !== 0) {
          audio.click();
        }

        if ((events & EVENT_END) !== 0) {
          endGame();
        }
      }

      accumulator -= STEP;
    }

    renderer.draw(world.state, screen, best);
    requestAnimationFrame(loop);
  }

  // Initial draw
  renderer.draw(world.state, screen, best);
  requestAnimationFrame((ts) => {
    lastTime = ts;
    requestAnimationFrame(loop);
  });
});
