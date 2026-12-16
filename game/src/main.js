// Entry point for Double Take — Case Files. Owns the canvas, scales the
// fixed 1280x720 stage into whatever window it gets, translates pointer
// positions back into stage coordinates, and drives the frame loop.
// Screens: title, case map, play (with a pause overlay), and the report.

import { W, H } from './config.js';
import { newGame, update } from './state.js';
import { drawPlay } from './render.js';
import { drawTitle, drawMap, drawReport, drawPause } from './screens.js';
import { handleClick, handleKey } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const game = newGame();

// ?shot=...&seed=N freezes the game in a staged scene for screenshots.
const query = new URLSearchParams(location.search);
const requestedShot = query.get('shot');
if (requestedShot) {
  stageShot(game, requestedShot, Number(query.get('seed')) || 1);
}

function fitCanvasToWindow() {
  const density = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * density);
  canvas.height = Math.round(window.innerHeight * density);
}
window.addEventListener('resize', fitCanvasToWindow);
fitCanvasToWindow();

// Letterbox math: biggest uniform scale that fits, centred both ways.
function stagePlacement() {
  const scale = Math.min(canvas.width / W, canvas.height / H);
  return {
    scale,
    offsetX: (canvas.width - W * scale) / 2,
    offsetY: (canvas.height - H * scale) / 2,
  };
}

function pointerInStage(clientX, clientY) {
  const box = canvas.getBoundingClientRect();
  const pixelX = (clientX - box.left) * (canvas.width / box.width);
  const pixelY = (clientY - box.top) * (canvas.height / box.height);
  const { scale, offsetX, offsetY } = stagePlacement();
  return { x: (pixelX - offsetX) / scale, y: (pixelY - offsetY) / scale };
}

canvas.addEventListener('pointermove', (event) => {
  const point = pointerInStage(event.clientX, event.clientY);
  game.mouse.x = point.x;
  game.mouse.y = point.y;
});
canvas.addEventListener('pointerdown', (event) => {
  const point = pointerInStage(event.clientX, event.clientY);
  game.mouse.x = point.x;
  game.mouse.y = point.y;
  game.mouse.down = true;
  handleClick(game, point.x, point.y);
});
window.addEventListener('pointerup', () => {
  game.mouse.down = false;
});
window.addEventListener('keydown', (event) => {
  if (event.key === ' ') event.preventDefault();
  handleKey(game, event.key);
});

let previousStamp = performance.now();
let announced = '';

function drawFrame(now) {
  const elapsed = Math.min(0.05, (now - previousStamp) / 1000);
  previousStamp = now;
  update(game, elapsed);

  const { scale, offsetX, offsetY } = stagePlacement();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#2b2118';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);

  if (game.screen === 'title') drawTitle(ctx, game);
  else if (game.screen === 'map') drawMap(ctx, game);
  else if (game.screen === 'play') {
    drawPlay(ctx, game);
    if (game.paused) drawPause(ctx, game);
  } else drawReport(ctx, game);

  // Keep the visually hidden live region in step for screen readers,
  // but only touch the DOM when the wording actually changes.
  const announcement = game.screen === 'play' && game.caseData
    ? `${game.caseData.total - game.foundCount} differences remain. Score ${game.score}.`
    : `Double Take, ${game.screen} screen.`;
  if (announcement !== announced) {
    announced = announcement;
    statusLine.textContent = announcement;
  }

  requestAnimationFrame(drawFrame);
}
requestAnimationFrame(drawFrame);

// A read-only handle so the headless smoke test can peek at live state.
window.__doubleTake = game;
