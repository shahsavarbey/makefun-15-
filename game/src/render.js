// Drawing only for EMBER CUP: the world's state and the current screen in, pixels out.
// Imports from './config.js': FIELD, PITCH, MATCH, BALL, PLAYER, GOALKEEPER, TEAMS, FORMATION, PALETTE, FONT.

import { FIELD, PITCH, MATCH, BALL, PLAYER, GOALKEEPER, TEAMS, FORMATION, PALETTE, FONT } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  let viewScale = 1;
  let viewOffsetX = 0;
  let viewOffsetY = 0;

  // Font cache for text rendering (same pattern as kit starter's render.js)
  const fontCache = new Map();
  function getFont(size) {
    let f = fontCache.get(size);
    if (!f) {
      f = `${size}px ${FONT}`;
      fontCache.set(size, f);
    }
    return f;
  }

  function text(str, x, y, size, color, align = 'left', baseline = 'alphabetic') {
    ctx.save();
    ctx.font = getFont(size);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  // Cached labels for numbers (score and clock)
  const numberCache = new Map();
  function getCachedNumberLabel(val, formatFn) {
    const key = val + (formatFn.toString().includes(':') ? ':clock' : ':score');
    let cached = numberCache.get(key);
    if (!cached) {
      cached = formatFn(val);
      numberCache.set(key, cached);
    }
    return cached;
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const winW = window.innerWidth;
    const winH = window.innerHeight;

    canvas.width = Math.round(winW * dpr);
    canvas.height = Math.round(winH * dpr);

    canvas.style.width = winW + 'px';
    canvas.style.height = winH + 'px';

    ctx.resetTransform();
    ctx.scale(dpr, dpr);

    const scaleX = winW / FIELD.width;
    const scaleY = winH / FIELD.height;
    viewScale = Math.min(scaleX, scaleY);

    const renderW = FIELD.width * viewScale;
    const renderH = FIELD.height * viewScale;

    viewOffsetX = (winW - renderW) / 2;
    viewOffsetY = (winH - renderH) / 2;
  }

  window.addEventListener('resize', resize);
  resize();

  function drawPitch(state) {
    // Backdrop / grass background
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Mown stripes: alternating PALETTE.grassA / grassB vertical bands, 8 of them across PITCH
    const stripeWidth = PITCH.width / 8;
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + i * stripeWidth, PITCH.y, stripeWidth, PITCH.height);
    }

    ctx.save();
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = PITCH.lineWidth;
    ctx.fillStyle = PALETTE.line;

    // Boundary line
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);

    // Halfway line
    const midX = PITCH.x + PITCH.width / 2;
    ctx.beginPath();
    ctx.moveTo(midX, PITCH.y);
    ctx.lineTo(midX, PITCH.y + PITCH.height);
    ctx.stroke();

    // Centre circle and spot
    const centerY = PITCH.y + PITCH.height / 2;
    ctx.beginPath();
    ctx.arc(midX, centerY, PITCH.centerRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(midX, centerY, 6, 0, Math.PI * 2);
    ctx.fill();

    // Penalty boxes (170x300 centred on each goal)
    const boxW = 170;
    const boxH = 300;
    const boxY = centerY - boxH / 2;
    // Left penalty box
    ctx.strokeRect(PITCH.x, boxY, boxW, boxH);
    // Right penalty box
    ctx.strokeRect(PITCH.x + PITCH.width - boxW, boxY, boxW, boxH);

    // Goal areas (90x180)
    const areaW = 90;
    const areaH = 180;
    const areaY = centerY - areaH / 2;
    // Left goal area
    ctx.strokeRect(PITCH.x, areaY, areaW, areaH);
    // Right goal area
    ctx.strokeRect(PITCH.x + PITCH.width - areaW, areaY, areaW, areaH);

    // Corner arcs (radius 20)
    const cornerR = 20;
    // Top-left
    ctx.beginPath();
    ctx.arc(PITCH.x, PITCH.y, cornerR, 0, Math.PI / 2);
    ctx.stroke();
    // Bottom-left
    ctx.beginPath();
    ctx.arc(PITCH.x, PITCH.y + PITCH.height, cornerR, -Math.PI / 2, 0);
    ctx.stroke();
    // Top-right
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width, PITCH.y, cornerR, Math.PI / 2, Math.PI);
    ctx.stroke();
    // Bottom-right
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width, PITCH.y + PITCH.height, cornerR, Math.PI, (3 * Math.PI) / 2);
    ctx.stroke();

    // Two goals as white frames (PALETTE.goal) with a net hatch (thin diagonal lines) extending PITCH.goalDepth outside the pitch
    ctx.strokeStyle = PALETTE.goal;
    ctx.lineWidth = 4;
    const goalHalfW = PITCH.goalWidth / 2;
    const goalTop = centerY - goalHalfW;

    // Left goal frame & net
    ctx.strokeRect(PITCH.x - PITCH.goalDepth, goalTop, PITCH.goalDepth, PITCH.goalWidth);
    drawNet(PITCH.x - PITCH.goalDepth, goalTop, PITCH.goalDepth, PITCH.goalWidth);

    // Right goal frame & net
    ctx.strokeRect(PITCH.x + PITCH.width, goalTop, PITCH.goalDepth, PITCH.goalWidth);
    drawNet(PITCH.x + PITCH.width, goalTop, PITCH.goalDepth, PITCH.goalWidth);

    ctx.restore();
  }

  function drawNet(x, y, w, h) {
    ctx.save();
    ctx.strokeStyle = 'rgba(242, 247, 242, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    // Diagonal hatch lines
    const stepSize = 12;
    for (let d = -h; d < w + h; d += stepSize) {
      ctx.moveTo(x + Math.max(0, d), y + Math.max(0, -d));
      ctx.lineTo(x + Math.min(w, d + h), y + Math.min(h, h + d));
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawBallAndShadow(ball) {
    // Ball shadow
    ctx.save();
    ctx.fillStyle = PALETTE.ballShadow;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 6, BALL.radius * 1.1, BALL.radius * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Ball
    ctx.save();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#222222';
    ctx.stroke();

    // Black pentagon dot in centre
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayers(state) {
    // Ball's shadow and ball are drawn above players or specifically ordered:
    // "The ball's shadow is an ellipse at the ball's position (PALETTE.ballShadow) before the ball itself."
    // "The ball is a white circle with a black pentagon dot and a subtle shadow, drawn above the players."
    
    // Draw players
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      const isGk = (p.index === 0);
      const radius = isGk ? GOALKEEPER.radius : PLAYER.radius;
      const teamConfig = p.team === 0 ? TEAMS.home : TEAMS.away;

      ctx.save();

      // Shirt fill
      ctx.fillStyle = teamConfig.shirt;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();

      // Shorts-coloured ring at the bottom
      ctx.strokeStyle = teamConfig.shorts;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius - 2, 0, Math.PI);
      ctx.stroke();

      // Outline / border
      ctx.lineWidth = 2;
      ctx.strokeStyle = teamConfig.shorts;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.stroke();

      // White number (goalkeeper 1, others 2-5)
      const numStr = isGk ? '1' : String(p.index + 1);
      ctx.fillStyle = '#ffffff';
      ctx.font = getFont(isGk ? 13 : 14);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(numStr, p.x, p.y);

      // Thin trim-coloured ring for human-controlled player plus small downward triangle marker above them
      if (p.controlled && p.team === 0) {
        ctx.strokeStyle = teamConfig.trim;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius + 4, 0, Math.PI * 2);
        ctx.stroke();

        // Downward triangle marker above
        ctx.fillStyle = teamConfig.trim;
        ctx.beginPath();
        const triY = p.y - radius - 8;
        ctx.moveTo(p.x, triY + 8);
        ctx.lineTo(p.x - 6, triY);
        ctx.lineTo(p.x + 6, triY);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    // Ball shadow and ball drawn above players
    drawBallAndShadow(state.ball);
  }

  function drawHud(state) {
    ctx.save();

    // Top bar background/glow optional, clean text layout
    const homeName = TEAMS.home.name.toUpperCase();
    const awayName = TEAMS.away.name.toUpperCase();

    // Left: 'EMBER' in home red with home score in big digits
    text(homeName, 60, 36, 20, PALETTE.red, 'left', 'middle');
    const homeScoreStr = getCachedNumberLabel(state.scoreHome, (n) => String(n));
    text(homeScoreStr, 140, 36, 32, PALETTE.text, 'left', 'middle');

    // Right: 'AZURE' in away blue with away score
    text(awayName, FIELD.width - 60, 36, 20, PALETTE.blue, 'right', 'middle');
    const awayScoreStr = getCachedNumberLabel(state.scoreAway, (n) => String(n));
    text(awayScoreStr, FIELD.width - 140, 36, 32, PALETTE.text, 'right', 'middle');

    // Centre: match clock as MM:SS (counting down from 01:30) with 'FIRST TO 5' beneath it in small muted text
    const clockSecs = Math.max(0, Math.ceil(state.clock));
    const mins = Math.floor(clockSecs / 60);
    const secs = clockSecs % 60;
    const clockStr = getCachedNumberLabel(clockSecs, (s) => {
      const m = Math.floor(s / 60);
      const sec = s % 60;
      return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    });

    const clockColor = clockSecs <= 10 && clockSecs > 0 ? PALETTE.gold : PALETTE.text;
    text(clockStr, FIELD.width / 2, 28, 28, clockColor, 'center', 'middle');
    text('FIRST TO 5', FIELD.width / 2, 52, 11, PALETTE.muted, 'center', 'middle');

    // Small 'GOAL!' banner (gold, 54 px) appears centred while state.phase === 'goal'
    if (state.phase === 'goal') {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 12;
      text('GOAL!', FIELD.width / 2, FIELD.height / 2 - 80, 54, PALETTE.gold, 'center', 'middle');
      ctx.restore();
    }

    ctx.restore();
  }

  function drawPanel(title, lines, prompt) {
    ctx.save();

    // Panel dimensions & positioning (width 600, top 134, line 34, bottom 70)
    const panelW = 600;
    const panelX = (FIELD.width - panelW) / 2;
    const panelTop = 134;

    // Calculate total height based on title, lines, and prompt
    // Kit starter panel kit proportions:
    // title 48px, line spacing 34px, prompt 24px gold, bottom padding 70px
    const titleH = 48;
    const lineH = 34;
    const promptH = 24;
    const paddingY = 40;
    const totalH = paddingY * 2 + titleH + 16 + lines.length * lineH + 24 + promptH;

    // Background
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(panelX, panelTop, panelW, totalH);

    // 2 px gold border
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.gold;
    ctx.strokeRect(panelX, panelTop, panelW, totalH);

    let curY = panelTop + paddingY + titleH / 2;
    // Title
    text(title, FIELD.width / 2, curY, 48, PALETTE.text, 'center', 'middle');

    curY += titleH / 2 + 24;

    // Lines
    for (let i = 0; i < lines.length; i++) {
      text(lines[i], FIELD.width / 2, curY, 20, PALETTE.muted, 'center', 'middle');
      curY += lineH;
    }

    curY += 12;

    // Prompt
    text(prompt, FIELD.width / 2, curY, 24, PALETTE.gold, 'center', 'middle');

    ctx.restore();
  }

  function draw(state, screen, best) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);

    if (screen === SCREEN_TITLE) {
      // Paint the pitch with a kick-off formation behind a dim overlay
      drawPitch(state);
      // Draw players in formation/state
      for (let i = 0; i < state.players.length; i++) {
        const p = state.players[i];
        const isGk = (p.index === 0);
        const radius = isGk ? GOALKEEPER.radius : PLAYER.radius;
        const teamConfig = p.team === 0 ? TEAMS.home : TEAMS.away;

        ctx.save();
        ctx.fillStyle = teamConfig.shirt;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = teamConfig.shorts;
        ctx.stroke();
        ctx.restore();
      }
      drawBallAndShadow(state.ball);

      // Dim overlay
      ctx.fillStyle = 'rgba(13, 26, 18, 0.75)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);

      // Panel titled 'EMBER CUP'
      const bestLine = `Best result: ${best} goals`;
      const lines = [
        '5-a-side arcade soccer. First to 5 goals, or most goals in 90 seconds.',
        'Move with WASD or arrows. Space shoot, X pass, Shift sprint.',
        'Click to pass toward the pointer. P pauses.',
        bestLine
      ];
      drawPanel('EMBER CUP', lines, 'Press Space or click to kick off');

    } else if (screen === SCREEN_PLAY) {
      drawPitch(state);
      drawPlayers(state);
      drawHud(state);

    } else if (screen === SCREEN_PAUSED) {
      drawPitch(state);
      drawPlayers(state);
      drawHud(state);

      // Dim overlay
      ctx.fillStyle = 'rgba(13, 26, 18, 0.7)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);

      drawPanel('Paused', ['The match will wait for you.'], 'Press P to resume');

    } else if (screen === SCREEN_OVER) {
      drawPitch(state);
      drawPlayers(state);
      drawHud(state);

      // Dim overlay
      ctx.fillStyle = 'rgba(13, 26, 18, 0.82)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);

      let winnerLine = 'A draw — honours even!';
      if (state.winner === 'home') {
        winnerLine = 'Ember take the cup!';
      } else if (state.winner === 'away') {
        winnerLine = 'Azure take the cup!';
      }

      const scoreText = `EMBER ${state.scoreHome} — ${state.scoreAway} AZURE`;
      const bestLine = `Best result: ${best} goals`;

      const lines = [scoreText, winnerLine, bestLine];
      drawPanel('Full Time', lines, 'Press Space or click to play again');
    }
  }

  return { draw, resize };
}
