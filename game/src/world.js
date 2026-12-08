import { FIELD, STEP, PITCH, MATCH, BALL, PLAYER, GOALKEEPER, AI, FORMATION } from './config.js';

export const EVENT_KICK = 1;
export const EVENT_GOAL_HOME = 2;
export const EVENT_GOAL_AWAY = 4;
export const EVENT_END = 8;
export const EVENT_SAVE = 16;

export function createWorld(random) {
  // Players: 10 total (home first: index 0-4, away: index 5-9)
  // Each player: { team, index, x, y, vx, vy, fx, fy, kickCooldown, passCooldown, controlled, tackleTimer, aiTimer }
  const players = [];
  for (let i = 0; i < 10; i++) {
    const team = i < 5 ? 0 : 1;
    const localIndex = i % 5;
    const spot = team === 0 ? FORMATION.home[localIndex] : FORMATION.away[localIndex];
    players.push({
      team,
      index: localIndex,
      x: spot.x,
      y: spot.y,
      vx: 0,
      vy: 0,
      fx: team === 0 ? 1 : -1,
      fy: 0,
      kickCooldown: 0,
      passCooldown: 0,
      controlled: false,
      tackleTimer: 0,
      aiTimer: random() * AI.reaction
    });
  }

  const ball = {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    vx: 0,
    vy: 0,
    owner: null,
    lastTouch: null
  };

  const state = {
    players,
    ball,
    scoreHome: 0,
    scoreAway: 0,
    clock: MATCH.seconds,
    phase: 'kickoff', // 'kickoff' | 'play' | 'goal' | 'over'
    goalTimer: 0.8,
    winner: null, // null | 'home' | 'away' | 'draw'
    controlledIndex: 4, // home forward index (4 in localIndex)
    time: 0
  };

  let nearestHysteresisCandidate = 4;
  let nearestHysteresisTimer = 0;

  function kickoff(team) {
    // team: 0 for home, 1 for away
    for (let i = 0; i < 10; i++) {
      const p = players[i];
      const spot = p.team === 0 ? FORMATION.home[p.index] : FORMATION.away[p.index];
      p.x = spot.x;
      p.y = spot.y;
      p.vx = 0;
      p.vy = 0;
      p.fx = p.team === 0 ? 1 : -1;
      p.fy = 0;
      p.kickCooldown = 0;
      p.passCooldown = 0;
      p.tackleTimer = 0;
      p.aiTimer = random() * AI.reaction;
    }

    ball.x = FIELD.width / 2;
    ball.y = FIELD.height / 2;
    ball.vx = 0;
    ball.vy = 0;
    
    // forward of the kicking-off team (index 4)
    const kickerIndex = team === 0 ? 4 : 9;
    ball.owner = players[kickerIndex];
    ball.lastTouch = players[kickerIndex];

    state.phase = 'kickoff';
    state.goalTimer = 0.8;
    
    if (team === 0) {
      state.controlledIndex = 4;
    } else {
      // If away kicks off, home controlled remains 4 (or nearest)
      state.controlledIndex = 4;
    }
    players[state.controlledIndex].controlled = true;
    for (let i = 0; i < 5; i++) {
      players[i].controlled = (i === state.controlledIndex);
    }
  }

  function reset() {
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.clock = MATCH.seconds;
    state.winner = null;
    state.time = 0;
    kickoff(0);
  }

  function step(dt, move, actions, passTarget) {
    state.time += dt;
    let events = 0;

    // Cooldowns tick down
    for (let i = 0; i < 10; i++) {
      const p = players[i];
      if (p.kickCooldown > 0) p.kickCooldown = Math.max(0, p.kickCooldown - dt);
      if (p.passCooldown > 0) p.passCooldown = Math.max(0, p.passCooldown - dt);
      if (p.tackleTimer > 0) p.tackleTimer = Math.max(0, p.tackleTimer - dt);
      if (p.aiTimer > 0) p.aiTimer = Math.max(0, p.aiTimer - dt);
    }

    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      // Ball frozen in net, players hold
      if (ball.owner) {
        ball.x = ball.owner.x + ball.owner.fx * 20;
        ball.y = ball.owner.y + ball.owner.fy * 20;
      }
      if (state.goalTimer <= 0) {
        if (state.scoreHome >= MATCH.winGoals || state.scoreAway >= MATCH.winGoals || state.clock <= 0) {
          state.phase = 'over';
          if (state.scoreHome > state.scoreAway) state.winner = 'home';
          else if (state.scoreAway > state.scoreHome) state.winner = 'away';
          else state.winner = 'draw';
          events |= EVENT_END;
        } else {
          // kickoff by the team that conceded
          // wait, rule says: "if a team has reached MATCH.winGoals or clock <= 0, end the match..., else kickoff(the team that conceded)."
          // Conceded team = if scoreHome increased, away conceded? Or if home scored, away kicks off?
          // Standard soccer: team that conceded goals kicks off. Let's store or determine who conceded.
          // Wait, we can track who conceded or determine based on last goal. But wait, lastTouch or score changes?
          // Let's check which team conceded. If home scored (EVENT_GOAL_HOME), away conceded, so away kicks off (team 1). If away scored, home kicks off (team 0).
          // Wait, let's record conceding team when goal happens.
          kickoff(lastConcedingTeam);
        }
      }
      return events;
    }

    if (state.phase === 'over') {
      return events;
    }

    if (state.phase === 'kickoff') {
      state.goalTimer -= dt;
      // Ball stays with its owner and players hold formation
      if (ball.owner) {
        ball.x = ball.owner.x + ball.owner.fx * 20;
        ball.y = ball.owner.y + ball.owner.fy * 20;
      }
      if (state.goalTimer <= 0) {
        state.phase = 'play';
      }
      return events;
    }

    // Phase 'play'
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'over';
      if (state.scoreHome > state.scoreAway) state.winner = 'home';
      else if (state.scoreAway > state.scoreHome) state.winner = 'away';
      else state.winner = 'draw';
      events |= EVENT_END;
      return events;
    }

    // --- Human control assignment with hysteresis ---
    // Reassign control each step to the home outfield player nearest the ball (indices 1-4, excluding gk index 0)
    // but never switch while the ball is owned by the current controlled player, and add a 0.4 s hysteresis: only switch if the new nearest has been nearer for 0.4 s.
    let currentControlled = players[5 + state.controlledIndex]; // Wait! Home outfield players are indices 1 to 4 in players array! (Team 0, localIndex 1-4).
    // Let's verify player indices: home team is indices 0 to 4. Index 0 is goalkeeper, indices 1-4 are outfield players.
    // So home outfield players are players[1], players[2], players[3], players[4].
    let nearestOutfield = 1;
    let minDist = Infinity;
    for (let i = 1; i <= 4; i++) {
      const p = players[i];
      const dist = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (dist < minDist) {
        minDist = dist;
        nearestOutfield = i;
      }
    }

    const currentCtrlPlayer = players[state.controlledIndex];
    if (ball.owner !== currentCtrlPlayer) {
      if (nearestOutfield !== nearestHysteresisCandidate) {
        nearestHysteresisCandidate = nearestOutfield;
        nearestHysteresisTimer = 0.4;
      } else {
        nearestHysteresisTimer -= dt;
        if (nearestHysteresisTimer <= 0 && nearestHysteresisCandidate !== state.controlledIndex) {
          state.controlledIndex = nearestHysteresisCandidate;
        }
      }
    }

    for (let i = 0; i < 10; i++) {
      players[i].controlled = (i === state.controlledIndex);
    }
    const controlledPlayer = players[state.controlledIndex];

    // --- Human movement ---
    const speed = move.sprint ? PLAYER.sprint : PLAYER.speed;
    const isOwner = (ball.owner === controlledPlayer);
    const moveSpeed = isOwner ? PLAYER.speed * 0.85 : speed;

    if (move.x !== 0 || move.y !== 0) {
      const len = Math.hypot(move.x, move.y);
      const nx = move.x / len;
      const ny = move.y / len;
      controlledPlayer.vx = nx * moveSpeed;
      controlledPlayer.vy = ny * moveSpeed;
      controlledPlayer.fx = nx;
      controlledPlayer.fy = ny;
    } else {
      controlledPlayer.vx = 0;
      controlledPlayer.vy = 0;
    }

    controlledPlayer.x += controlledPlayer.vx * dt;
    controlledPlayer.y += controlledPlayer.vy * dt;

    // Clamp controlled player within pitch (or slightly inside)
    clampPlayer(controlledPlayer);

    // --- Shooting & Passing for human ---
    if (isOwner) {
      if (actions && actions.shoot && controlledPlayer.kickCooldown <= 0) {
        // Launch toward opponent goal centre (home attacks right goal at x: FIELD.width - PITCH.x, y: FIELD.height / 2)
        const targetX = FIELD.width - PITCH.x;
        const targetY = FIELD.height / 2 + (move.y * 60);
        const angle = Math.atan2(targetY - controlledPlayer.y, targetX - controlledPlayer.x);
        ball.vx = Math.cos(angle) * BALL.shotPower;
        ball.vy = Math.sin(angle) * BALL.shotPower;
        ball.owner = null;
        ball.lastTouch = controlledPlayer;
        controlledPlayer.kickCooldown = PLAYER.kickCooldown;
        events |= EVENT_KICK;
      } else if (actions && actions.pass && controlledPlayer.passCooldown <= 0) {
        // Pass to nearest home teammate in passTarget direction or facing direction
        let bestTeammate = null;
        let bestScore = -Infinity;
        for (let i = 0; i < 5; i++) {
          const tm = players[i];
          if (tm === controlledPlayer) continue;
          const dx = tm.x - controlledPlayer.x;
          const dy = tm.y - controlledPlayer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 10 || dist > 600) continue;
          
          let dirX = controlledPlayer.fx;
          let dirY = controlledPlayer.fy;
          if (passTarget && (passTarget.x !== 0 || passTarget.y !== 0)) {
            const tLen = Math.hypot(passTarget.x, passTarget.y);
            dirX = passTarget.x / tLen;
            dirY = passTarget.y / tLen;
          }
          const dot = (dx / dist) * dirX + (dy / dist) * dirY;
          const score = dot * 100 - dist * 0.1;
          if (score > bestScore) {
            bestScore = score;
            bestTeammate = tm;
          }
        }

        if (bestTeammate) {
          // Pass toward a lead point ahead of the receiver
          const leadX = bestTeammate.x + bestTeammate.vx * 0.3;
          const leadY = bestTeammate.y + bestTeammate.vy * 0.3;
          const angle = Math.atan2(leadY - controlledPlayer.y, leadX - controlledPlayer.x);
          ball.vx = Math.cos(angle) * BALL.passPower;
          ball.vy = Math.sin(angle) * BALL.passPower;
          ball.owner = null;
          ball.lastTouch = controlledPlayer;
          controlledPlayer.kickCooldown = PLAYER.kickCooldown;
          controlledPlayer.passCooldown = PLAYER.passCooldown;
          events |= EVENT_KICK;
        }
      }
    }

    // --- AI Updates for all other players ---
    for (let i = 0; i < 10; i++) {
      if (i === state.controlledIndex) continue; // skip human controlled player
      const p = players[i];
      updateAI(p, dt, random);
    }

    // --- Ball Owner Movement & Dribble ---
    if (ball.owner) {
      ball.x = ball.owner.x + ball.owner.fx * 20;
      ball.y = ball.owner.y + ball.owner.fy * 20;
      ball.vx = 0;
      ball.vy = 0;
      ball.lastTouch = ball.owner;
    } else {
      // Free ball movement
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.vx *= Math.pow(BALL.friction, dt * 60);
      ball.vy *= Math.pow(BALL.friction, dt * 60);

      // Check trap radius by any player
      for (let i = 0; i < 10; i++) {
        const p = players[i];
        const dist = Math.hypot(p.x - ball.x, p.y - ball.y);
        if (dist <= BALL.trapRadius) {
          ball.owner = p;
          ball.lastTouch = p;
          break;
        }
      }
    }

    // --- Tackling & Goalkeeper saves ---
    if (ball.owner) {
      const owner = ball.owner;
      for (let i = 0; i < 10; i++) {
        const p = players[i];
        if (p.team === owner.team) continue;
        const dist = Math.hypot(p.x - ball.x, p.y - ball.y);
        if (dist <= PLAYER.tackleRadius && p.tackleTimer <= 0) {
          // Check if moving toward owner/ball
          const toBallX = ball.x - p.x;
          const toBallY = ball.y - p.y;
          const dot = p.vx * toBallX + p.vy * toBallY;
          if (dot > 0) {
            ball.owner = p;
            ball.lastTouch = p;
            p.tackleTimer = 0.5;
            break;
          }
        }
      }
    } else {
      // Goalkeeper catch / dive
      for (let i = 0; i < 10; i++) {
        const p = players[i];
        if (p.index === 0) { // Goalkeeper
          const dist = Math.hypot(p.x - ball.x, p.y - ball.y);
          if (dist <= GOALKEEPER.dive) {
            // Check if ball moving toward their goal
            const isHomeGk = (p.team === 0);
            // Home goal is left (x = PITCH.x), away goal is right (x = PITCH.x + PITCH.width)
            const movingTowardsGoal = isHomeGk ? (ball.vx < 0) : (ball.vx > 0);
            if (movingTowardsGoal || dist < 40) {
              ball.owner = p;
              ball.lastTouch = p;
              ball.vx = 0;
              ball.vy = 0;
              events |= EVENT_SAVE;
              break;
            }
          }
        }
      }
    }

    // --- Pitch Walls & Goals ---
    // Pitch boundaries: PITCH.x to PITCH.x + PITCH.width, PITCH.y to PITCH.y + PITCH.height
    const leftX = PITCH.x;
    const rightX = PITCH.x + PITCH.width;
    const topY = PITCH.y;
    const bottomY = PITCH.y + PITCH.height;

    const goalHalfWidth = PITCH.goalWidth / 2;
    const centerY = FIELD.height / 2;
    const goalTop = centerY - goalHalfWidth;
    const goalBottom = centerY + goalHalfWidth;

    if (!ball.owner) {
      // Top wall
      if (ball.y - BALL.radius <= topY) {
        ball.y = topY + BALL.radius;
        ball.vy = -ball.vy * 0.6;
      }
      // Bottom wall
      if (ball.y + BALL.radius >= bottomY) {
        ball.y = bottomY - BALL.radius;
        ball.vy = -ball.vy * 0.6;
      }

      // Left end (Away goal is at left: x = leftX)
      if (ball.x - BALL.radius <= leftX) {
        if (ball.y >= goalTop && ball.y <= goalBottom) {
          // Goal for Away! (Home conceded)
          state.scoreAway++;
          events |= EVENT_GOAL_AWAY;
          state.phase = 'goal';
          state.goalTimer = 1.6;
          lastConcedingTeam = 0; // Home conceded, so home kicks off next
        } else {
          ball.x = leftX + BALL.radius;
          ball.vx = -ball.vx * 0.6;
        }
      }

      // Right end (Home goal is at right: x = rightX)
      if (ball.x + BALL.radius >= rightX) {
        if (ball.y >= goalTop && ball.y <= goalBottom) {
          // Goal for Home! (Away conceded)
          state.scoreHome++;
          events |= EVENT_GOAL_HOME;
          state.phase = 'goal';
          state.goalTimer = 1.6;
          lastConcedingTeam = 1; // Away conceded, so away kicks off next
        } else {
          ball.x = rightX - BALL.radius;
          ball.vx = -ball.vx * 0.6;
        }
      }
    }

    return events;
  }

  let lastConcedingTeam = 1;

  function updateAI(p, dt, random) {
    const isGk = (p.index === 0);
    const teamOwnsBall = (ball.owner && ball.owner.team === p.team);
    const oppOwnsBall = (ball.owner && ball.owner.team !== p.team);
    const ballFree = !ball.owner;

    if (p.aiTimer <= 0) {
      p.aiTimer = AI.reaction + random() * 0.05;

      if (isGk) {
        // Goalkeeper AI
        // hold their line at GOALKEEPER.lineOffset from their goal, tracking the ball's y (clamped to goal mouth), and rush out to loose ball within 120 px.
        const goalX = p.team === 0 ? PITCH.x + GOALKEEPER.lineOffset : PITCH.x + PITCH.width - GOALKEEPER.lineOffset;
        const goalTop = FIELD.height / 2 - PITCH.goalWidth / 2;
        const goalBottom = FIELD.height / 2 + PITCH.goalWidth / 2;
        const targetY = Math.max(goalTop, Math.min(goalBottom, ball.y));

        const distToBall = Math.hypot(ball.x - p.x, ball.y - p.y);
        let targetX = goalX;
        let tY = targetY;

        if (ballFree && distToBall <= 120) {
          targetX = ball.x;
          tY = ball.y;
        }

        const angle = Math.atan2(tY - p.y, targetX - p.x);
        const dist = Math.hypot(targetX - p.x, tY - p.y);
        if (dist > 5) {
          p.vx = Math.cos(angle) * GOALKEEPER.speed;
          p.vy = Math.sin(angle) * GOALKEEPER.speed;
          p.fx = Math.cos(angle);
          p.fy = Math.sin(angle);
        } else {
          p.vx = 0;
          p.vy = 0;
        }
      } else {
        // Outfield AI
        if (ball.owner === p) {
          // AI is ball owner: dribble toward opponent goal (steer around nearest defender by 40 px) and shoot when within 320 px of goal and shooting lane open (no defender within 60 px of line to goal centre)
          const oppGoalX = p.team === 0 ? PITCH.x + PITCH.width : PITCH.x;
          const oppGoalY = FIELD.height / 2;
          
          // Check nearest defender
          let nearestDef = null;
          let minDist = Infinity;
          for (let j = 0; j < 10; j++) {
            const opp = players[j];
            if (opp.team === p.team) continue;
            const d = Math.hypot(opp.x - p.x, opp.y - p.y);
            if (d < minDist) {
              minDist = d;
              nearestDef = opp;
            }
          }

          let steerX = oppGoalX;
          let steerY = oppGoalY;
          if (nearestDef && minDist < 120) {
            // steer around nearest defender by 40 px perpendicular
            const toDefX = nearestDef.x - p.x;
            const toDefY = nearestDef.y - p.y;
            const perpX = -toDefY;
            const perpY = toDefX;
            const pLen = Math.hypot(perpX, perpY) || 1;
            steerX = nearestDef.x + (perpX / pLen) * 40;
            steerY = nearestDef.y + (perpY / pLen) * 40;
          }

          const angle = Math.atan2(steerY - p.y, steerX - p.x);
          p.vx = Math.cos(angle) * PLAYER.speed * 0.85;
          p.vy = Math.sin(angle) * PLAYER.speed * 0.85;
          p.fx = Math.cos(angle);
          p.fy = Math.sin(angle);

          // Check shot: within 320 px of goal and shooting lane open (no defender within 60 px of line to goal centre)
          const distToGoal = Math.hypot(oppGoalX - p.x, oppGoalY - p.y);
          if (distToGoal <= 320 && p.kickCooldown <= 0) {
            // Check shooting lane
            let laneBlocked = false;
            for (let j = 0; j < 10; j++) {
              const opp = players[j];
              if (opp.team === p.team) continue;
              // distance from opp to line segment (p to goal)
              const dLine = distToSegment(opp, p, { x: oppGoalX, y: oppGoalY });
              if (dLine < 60) {
                laneBlocked = true;
                break;
              }
            }

            if (!laneBlocked) {
              const shotAngle = Math.atan2(oppGoalY - p.y, oppGoalX - p.x);
              ball.vx = Math.cos(shotAngle) * BALL.shotPower;
              ball.vy = Math.sin(shotAngle) * BALL.shotPower;
              ball.owner = null;
              ball.lastTouch = p;
              p.kickCooldown = PLAYER.kickCooldown;
            } else if (p.passCooldown <= 0 && random() < AI.passChance) {
              // AI pass if defender within 50 px and teammate more open
              let bestTm = null;
              let bestScore = -Infinity;
              for (let j = 0; j < 5; j++) {
                const tm = players[p.team * 5 + j];
                if (tm === p) continue;
                const d = Math.hypot(tm.x - p.x, tm.y - p.y);
                if (d < 50 || d > 500) continue;
                const score = -d; // closer or better positioned
                if (score > bestScore) {
                  bestScore = score;
                  bestTm = tm;
                }
              }
              if (bestTm && minDist < 50) {
                const passAngle = Math.atan2(bestTm.y - p.y, bestTm.x - p.x);
                ball.vx = Math.cos(passAngle) * BALL.passPower;
                ball.vy = Math.sin(passAngle) * BALL.passPower;
                ball.owner = null;
                ball.lastTouch = p;
                p.kickCooldown = PLAYER.kickCooldown;
                p.passCooldown = PLAYER.passCooldown;
              }
            }
          }
        } else if (teamOwnsBall) {
          // Teammates move to support spots (their FORMATION spot shifted 150 px toward the ball)
          const spot = p.team === 0 ? FORMATION.home[p.index] : FORMATION.away[p.index];
          const toBallX = ball.x - spot.x;
          const toBallY = ball.y - spot.y;
          const tbLen = Math.hypot(toBallX, toBallY) || 1;
          const targetX = spot.x + (toBallX / tbLen) * 150;
          const targetY = spot.y + (toBallY / tbLen) * 150;

          moveToward(p, targetX, targetY, PLAYER.speed * 0.92);
        } else if (oppOwnsBall) {
          // Nearest two players chase ball carrier (intercept point 20 px ahead), rest fall back toward own goal by 100 px
          // Find if this player is one of the nearest two of their team to the ball carrier
          const carrier = ball.owner;
          let teamRanks = [];
          for (let j = 1; j < 5; j++) {
            const tm = players[p.team * 5 + j];
            const d = Math.hypot(tm.x - ball.x, tm.y - ball.y);
            teamRanks.push({ player: tm, dist: d });
          }
          teamRanks.sort((a, b) => a.dist - b.dist);
          const isChaser = teamRanks[0].player === p || teamRanks[1].player === p;

          if (isChaser) {
            const interceptX = carrier.x + carrier.vx * 0.2;
            const interceptY = carrier.y + carrier.vy * 0.2;
            moveToward(p, interceptX, interceptY, PLAYER.speed * 0.92);
          } else {
            const ownGoalX = p.team === 0 ? PITCH.x : PITCH.x + PITCH.width;
            const spot = p.team === 0 ? FORMATION.home[p.index] : FORMATION.away[p.index];
            const targetX = spot.x + (ownGoalX > spot.x ? 100 : -100);
            moveToward(p, targetX, spot.y, PLAYER.speed * 0.92);
          }
        } else if (ballFree) {
          // Nearest player of each team runs to it
          let nearestTeamPlayer = null;
          let minD = Infinity;
          for (let j = 0; j < 5; j++) {
            const tm = players[p.team * 5 + j];
            if (tm.index === 0) continue; // exclude GK from general ball chase unless close
            const d = Math.hypot(tm.x - ball.x, tm.y - ball.y);
            if (d < minD) {
              minD = d;
              nearestTeamPlayer = tm;
            }
          }

          if (nearestTeamPlayer === p) {
            moveToward(p, ball.x, ball.y, PLAYER.speed * 0.92);
          } else {
            const spot = p.team === 0 ? FORMATION.home[p.index] : FORMATION.away[p.index];
            moveToward(p, spot.x, spot.y, PLAYER.speed * 0.92);
          }
        }
      }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampPlayer(p);
  }

  function moveToward(p, tx, ty, speed) {
    const angle = Math.atan2(ty - p.y, tx - p.x);
    const dist = Math.hypot(tx - p.x, ty - p.y);
    if (dist > 6) {
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.fx = Math.cos(angle);
      p.fy = Math.sin(angle);
    } else {
      p.vx = 0;
      p.vy = 0;
    }
  }

  function clampPlayer(p) {
    const margin = PLAYER.radius;
    const minX = PITCH.x + margin;
    const maxX = PITCH.x + PITCH.width - margin;
    const minY = PITCH.y + margin;
    const maxY = PITCH.y + PITCH.height - margin;

    if (p.x < minX) p.x = minX;
    if (p.x > maxX) p.x = maxX;
    if (p.y < minY) p.y = minY;
    if (p.y > maxY) p.y = maxY;
  }

  function distSegmentSq(p, a, b) {
    const l2 = (b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y);
    if (l2 === 0) return (p.x - a.x) * (p.x - a.x) + (p.y - a.y) * (p.y - a.y);
    let t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    return (p.x - (a.x + t * (b.x - a.x))) * (p.x - (a.x + t * (b.x - a.x))) +
           (p.y - (a.y + t * (b.y - a.y))) * (p.y - (a.y + t * (b.y - a.y)));
  }

  function distToSegment(p, a, b) {
    return Math.sqrt(distSegmentSq(p, a, b));
  }

  // Initial state setup
  reset();

  return { state, reset, step, kickoff };
}
