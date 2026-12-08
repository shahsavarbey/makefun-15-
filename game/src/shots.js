import { FIELD, STEP, MATCH } from './config.js';
import { EVENT_GOAL_HOME, EVENT_GOAL_AWAY, EVENT_END } from './world.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';

export function stageShot(name, world) {
  // Autopilot helper for shots
  function runAutopilot(state) {
    const controlledPlayer = state.players[state.controlledIndex];
    const ball = state.ball;
    const isOwner = (ball.owner === controlledPlayer);

    let moveX = 0;
    let moveY = 0;
    let sprint = false;
    let actions = 0;

    const oppGoalX = PITCH_X_RIGHT; // Right goal center for Ember
    const oppGoalY = FIELD.height / 2;

    if (!isOwner) {
      // Steer toward the ball
      const dx = ball.x - controlledPlayer.x;
      const dy = ball.y - controlledPlayer.y;
      const dist = Math.hypot(dx, dy) || 1;
      moveX = dx / dist;
      moveY = dy / dist;
      sprint = dist > 200;
    } else {
      // Dribble toward Azure goal and shoot when within 300 px; pass when defender within 45 px
      const dxToGoal = (FIELD.width - 60) - controlledPlayer.x;
      const dyToGoal = oppGoalY - controlledPlayer.y;
      const distToGoal = Math.hypot(dxToGoal, dyToGoal);

      let nearestDefDist = Infinity;
      for (let i = 5; i < 10; i++) {
        const def = state.players[i];
        const d = Math.hypot(def.x - controlledPlayer.x, def.y - controlledPlayer.y);
        if (d < nearestDefDist) {
          nearestDefDist = d;
        }
      }

      if (nearestDefDist < 45 && controlledPlayer.passCooldown <= 0) {
        actions |= 2; // ACTION_PASS
      }

      if (distToGoal <= 300 && controlledPlayer.kickCooldown <= 0) {
        actions |= 1; // ACTION_SHOOT
      }

      const steerAngle = Math.atan2(dyToGoal, dxToGoal);
      moveX = Math.cos(steerAngle);
      moveY = Math.sin(steerAngle);
      sprint = true;
    }

    return {
      move: { x: moveX, y: moveY, sprint },
      actions
    };
  }

  const PITCH_X_RIGHT = FIELD.width - 60;

  if (name === 'title') {
    world.reset();
    const steps = Math.round(2.0 / STEP);
    for (let i = 0; i < steps; i++) {
      world.step(STEP, { x: 0, y: 0, sprint: false }, 0, null);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'play') {
    world.reset();
    const steps = Math.round(14.0 / STEP);
    for (let i = 0; i < steps; i++) {
      const decision = runAutopilot(world.state);
      world.step(STEP, decision.move, decision.actions, null);
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'goal') {
    world.reset();
    const maxSteps = Math.round(60.0 / STEP);
    let goalReached = false;

    for (let i = 0; i < maxSteps; i++) {
      let decision = runAutopilot(world.state);
      // Force shoot when Ember own ball within 320 px if no goal yet
      const ctrl = world.state.players[world.state.controlledIndex];
      if (world.state.ball.owner === ctrl) {
        const dGoal = Math.hypot(PITCH_X_RIGHT - ctrl.x, (FIELD.height / 2) - ctrl.y);
        if (dGoal <= 320 && ctrl.kickCooldown <= 0) {
          decision.actions |= 1;
        }
      }

      const events = world.step(STEP, decision.move, decision.actions, null);
      if ((events & EVENT_GOAL_HOME) !== 0) {
        goalReached = true;
        break;
      }
    }

    if (!goalReached) {
      // Force goal state manually if autopilot didn't score in time
      world.state.scoreHome = 1;
      world.state.phase = 'goal';
      world.state.goalTimer = 1.6;
    }

    // Step 0.7 more seconds so the GOAL! banner is showing
    const extraSteps = Math.round(0.7 / STEP);
    for (let i = 0; i < extraSteps; i++) {
      world.step(STEP, { x: 0, y: 0, sprint: false }, 0, null);
    }

    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'fulltime') {
    world.reset();
    const maxSteps = Math.round(200.0 / STEP);
    for (let i = 0; i < maxSteps; i++) {
      if (world.state.phase === 'over') break;
      const decision = runAutopilot(world.state);
      world.step(STEP, decision.move, decision.actions, null);
    }
    return { screen: SCREEN_OVER, best: world.state.scoreHome };
  }

  world.reset();
  return { screen: SCREEN_TITLE, best: 0 };
}
