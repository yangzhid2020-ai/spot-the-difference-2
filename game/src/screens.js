// Screens outside active play: the title folder, the case-file map, the
// end-of-case report, the how-to card and the pause overlay.
//
// Every screen publishes its clickable rectangles through a *Buttons (or
// mapCards) function, and the drawing code consumes those same rectangles,
// so what the player sees is exactly what the input layer hit-tests.

import {
  W, H, PANEL, INK, PAPER, PAPER_DARK, RED, RED_BRIGHT, TEAL, GOLD, CREAM,
  FONT_TITLE, FONT_UI, FONT_HAND, CASE_TUNING,
} from './config.js';
import { drawElement } from './elements.js';
import { buildCase, LEVELS } from './levels.js';
import { drawDesk, drawSceneBackdrop, animTime } from './render.js';

/* ------------------------------------------------------------------ */
/* Shared drawing pieces                                               */
/* ------------------------------------------------------------------ */

function box(ctx, x, y, w, h, radius, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

function boxOutline(ctx, x, y, w, h, radius, stroke, width) {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.stroke();
}

// Text is vertically centred on y throughout these screens.
function label(ctx, str, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

const pointerInside = (g, r) =>
  g.mouse.x >= r.x && g.mouse.x <= r.x + r.w
  && g.mouse.y >= r.y && g.mouse.y <= r.y + r.h;

// Large menu button. Primary buttons are solid red; secondary ones are
// paper-coloured with a border. Both lift slightly on hover via shadow.
function menuButton(ctx, g, b, primary = false) {
  const hover = pointerInside(g, b);
  const fill = primary
    ? (hover ? '#a93226' : RED)
    : (hover ? '#fff3da' : '#fff8ea');
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  box(ctx, b.x, b.y, b.w, b.h, 12, fill);
  ctx.restore();
  if (!primary) boxOutline(ctx, b.x, b.y, b.w, b.h, 12, PAPER_DARK, 2);
  label(
    ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1,
    `bold 20px ${FONT_UI}`, primary ? CREAM : INK, 'center',
  );
}

// Rubber-stamp impression: outlined rounded box with a translucent wash,
// sized to the text and tilted a few degrees.
function rubberStamp(ctx, str, x, y, color, rot = -0.14, size = 44) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.font = `bold ${size}px ${FONT_TITLE}`;
  const w = ctx.measureText(str).width + 44;
  boxOutline(ctx, -w / 2, -size * 0.72, w, size * 1.44, 10, color, 4);
  ctx.globalAlpha = 0.16;
  box(ctx, -w / 2, -size * 0.72, w, size * 1.44, 10, color);
  ctx.globalAlpha = 1;
  label(ctx, str, 0, 2, `bold ${size}px ${FONT_TITLE}`, color, 'center');
  ctx.restore();
}

// Row of three stars; `earned` of them are filled gold, the rest pale.
function starRow(ctx, x, y, earned, size = 17) {
  for (let i = 0; i < 3; i++) {
    const sx = x + i * (size * 2 + 6);
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const angle = -Math.PI / 2 + (k * Math.PI) / 5;
      const r = k % 2 === 0 ? size : size * 0.46;
      const px = sx + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = i < earned ? GOLD : '#e2d3ac';
    ctx.fill();
    ctx.strokeStyle = i < earned ? '#b57f1e' : PAPER_DARK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
}

// Dim the whole stage behind a modal card.
function dimStage(ctx, alpha) {
  ctx.fillStyle = `rgba(43,33,24,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

// Paper card with a drop shadow, used by the modal screens.
function paperCard(ctx, x, y, w, h, fill, shadowBlur, shadowOffsetY) {
  ctx.save();
  ctx.shadowColor = shadowBlur > 22 ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = shadowBlur;
  ctx.shadowOffsetY = shadowOffsetY;
  box(ctx, x, y, w, h, 14, fill);
  ctx.restore();
}

const totalStars = (g) => g.progress.stars.reduce((sum, n) => sum + n, 0);
const clockText = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/* ------------------------------------------------------------------ */
/* Scene thumbnails                                                    */
/* ------------------------------------------------------------------ */

// Each level's thumbnail scene is generated once from a fixed seed and
// cached; the backdrop/elements still animate on the shared clock.
const thumbnailCache = new Map();

function thumbnailData(levelIdx) {
  if (!thumbnailCache.has(levelIdx)) {
    thumbnailCache.set(levelIdx, buildCase(levelIdx, 4242));
  }
  return thumbnailCache.get(levelIdx);
}

function drawThumbnail(ctx, levelIdx, x, y, w, h, t = 0) {
  const data = thumbnailData(levelIdx);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(w / PANEL.w, h / PANEL.h);
  drawSceneBackdrop(ctx, data.level, t);
  for (const el of data.elements) drawElement(ctx, el, t);
  ctx.restore();
  boxOutline(ctx, x, y, w, h, 8, PAPER_DARK, 2);
}

// A tilted evidence photograph: white border, shadow, thumbnail inside.
// (cx, cy) is the rotation centre; the photo's top-left sits at (x, y).
function tiltedPhoto(ctx, g, levelIdx, x, y, w, h, cx, cy, rot, borderPad, borderH) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.translate(-(cx - x), -(cy - y));
  ctx.shadowColor = borderPad > 7 ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.32)';
  ctx.shadowBlur = borderPad > 7 ? 16 : 14;
  ctx.shadowOffsetY = borderPad > 7 ? 6 : 5;
  box(ctx, x - borderPad, y - borderPad, w + borderPad * 2, borderH, 6, '#fdfaf2');
  ctx.shadowBlur = 0;
  drawThumbnail(ctx, levelIdx, x, y, w, h, animTime(g));
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Title screen                                                        */
/* ------------------------------------------------------------------ */

export function titleButtons() {
  return [
    { id: 'play', x: W / 2 - 170, y: 520, w: 340, h: 62, label: 'OPEN THE CASE FILES' },
    { id: 'howto', x: W / 2 - 170, y: 596, w: 340, h: 46, label: 'HOW TO INVESTIGATE' },
  ];
}

function drawFeatureChips(ctx) {
  const chips = [
    '60+ objects per scene',
    '7 kinds of forgery',
    'hints & magnifier',
    'combos & star ratings',
  ];
  let chipX = W / 2 - 430;
  for (const chip of chips) {
    ctx.font = `bold 15px ${FONT_UI}`;
    const w = ctx.measureText(chip).width + 34;
    box(ctx, chipX, 448, w, 34, 17, '#fff8ea');
    boxOutline(ctx, chipX, 448, w, 34, 17, PAPER_DARK, 1.8);
    ctx.beginPath();
    ctx.arc(chipX + 16, 465, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = RED_BRIGHT;
    ctx.fill();
    label(ctx, chip, chipX + 28, 466, `bold 15px ${FONT_UI}`, INK);
    chipX += w + 16;
  }
}

export function drawTitle(ctx, g) {
  drawDesk(ctx, g);

  // Two evidence photos peeking out from behind the title block.
  tiltedPhoto(ctx, g, 0, 92, 150, 380, 300, 92 + 190, 300, -0.05, 8, 316);
  tiltedPhoto(ctx, g, 3, W - 92 - 380, 150, 380, 300, W - 92 - 380 + 190, 300, 0.045, 8, 316);

  label(ctx, 'THE BUREAU OF VISUAL EVIDENCE PRESENTS', W / 2, 128, `bold 16px ${FONT_UI}`, '#8a6b4a', 'center');
  label(ctx, 'DOUBLE TAKE', W / 2, 196, `bold 96px ${FONT_TITLE}`, INK, 'center');
  label(ctx, '— C A S E   F I L E S —', W / 2, 252, `bold 26px ${FONT_TITLE}`, RED, 'center');
  rubberStamp(ctx, '6 CASES', W / 2 + 252, 168, TEAL, 0.16, 30);

  const pitch = [
    'Two photographs. One is lying.',
    'Spot every difference before the case clock runs out —',
    'harbor dawns, a sakura shrine festival, a coral city under the sea.',
  ];
  pitch.forEach((line, i) => {
    label(ctx, line, W / 2, 330 + i * 34, `italic 21px ${FONT_TITLE}`, '#5e4630', 'center');
  });

  drawFeatureChips(ctx);

  const [play, howto] = titleButtons();
  menuButton(ctx, g, play, true);
  menuButton(ctx, g, howto);

  const stars = totalStars(g);
  if (stars > 0) {
    label(
      ctx,
      `Your record: ${stars} of 24 stars · ${g.progress.unlocked} cases unlocked`,
      W / 2, 676, `italic 16px ${FONT_TITLE}`, '#6e5138', 'center',
    );
  }

  if (g.showHowto) drawHowto(ctx, g);
}

/* ------------------------------------------------------------------ */
/* How-to card (modal over the title)                                  */
/* ------------------------------------------------------------------ */

export function howtoButtons() {
  return [{ id: 'close-howto', x: W / 2 - 110, y: 556, w: 220, h: 50, label: 'UNDERSTOOD' }];
}

function drawHowto(ctx, g) {
  dimStage(ctx, 0.55);
  paperCard(ctx, W / 2 - 360, 92, 720, 536, PAPER, 26, 10);
  label(ctx, 'HOW TO INVESTIGATE', W / 2, 140, `bold 32px ${FONT_TITLE}`, INK, 'center');

  const steps = [
    'Compare Exhibit A and Exhibit B. Click a difference in either photograph.',
    'Forgeries vanish, swap colour, shift, mirror, resize, re-letter — or appear.',
    'Wrong clicks cost 40 points and 5 seconds. Fast finds build a combo.',
    'Stuck? H spends a hint. Three finds in a row earn a free one.',
    'Clear a case to unlock the next. Accuracy and speed earn up to 3 stars.',
  ];
  steps.forEach((step, i) => {
    const y = 206 + i * 62;
    ctx.beginPath();
    ctx.arc(W / 2 - 300, y, 19, 0, Math.PI * 2);
    ctx.fillStyle = RED;
    ctx.fill();
    label(ctx, `${i + 1}`, W / 2 - 300, y + 1, `bold 19px ${FONT_TITLE}`, CREAM, 'center');
    label(ctx, step, W / 2 - 262, y, `17.5px ${FONT_UI}`, INK);
  });

  menuButton(ctx, g, howtoButtons()[0], true);
}

/* ------------------------------------------------------------------ */
/* Case-file map                                                       */
/* ------------------------------------------------------------------ */

export function mapCards(g) {
  const cards = [];
  for (let i = 0; i < LEVELS.length; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    cards.push({
      id: `case-${i}`,
      levelIdx: i,
      x: 40 + col * 304,
      y: 146 + row * 262,
      w: 282,
      h: 238,
      locked: i >= g.progress.unlocked,
    });
  }
  return cards;
}

export function mapButtons() {
  return [{ id: 'title', x: 44, y: 44, w: 150, h: 44, label: '← TITLE' }];
}

function drawCaseCard(ctx, g, card) {
  const level = LEVELS[card.levelIdx];
  const hover = !card.locked && pointerInside(g, card);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = hover ? 20 : 10;
  ctx.shadowOffsetY = hover ? 8 : 4;
  box(ctx, card.x, card.y, card.w, card.h, 12, '#fffaf0');
  ctx.restore();
  boxOutline(ctx, card.x, card.y, card.w, card.h, 12, hover ? level.accent : PAPER_DARK, hover ? 3.4 : 2);

  drawThumbnail(ctx, card.levelIdx, card.x + 12, card.y + 12, card.w - 24, 122, animTime(g));

  if (card.locked) {
    ctx.fillStyle = 'rgba(60,48,36,0.55)';
    ctx.beginPath();
    ctx.roundRect(card.x + 12, card.y + 12, card.w - 24, 122, 8);
    ctx.fill();
    label(ctx, '🔒', card.x + card.w / 2, card.y + 74, '40px sans-serif', '#fff', 'center');
    label(
      ctx, 'SEALED — clear the previous case',
      card.x + card.w / 2, card.y + 116, `bold 14.5px ${FONT_UI}`, CREAM, 'center',
    );
  }

  label(ctx, level.name, card.x + 16, card.y + 160, `bold 17px ${FONT_TITLE}`, INK);
  const tuning = CASE_TUNING[card.levelIdx];
  label(
    ctx,
    `${tuning.diffs} differences · ${clockText(tuning.seconds)} on the clock`,
    card.x + 16, card.y + 186, `13.5px ${FONT_UI}`, '#8a6b4a',
  );

  starRow(ctx, card.x + 34, card.y + 218, g.progress.stars[card.levelIdx], 13);
  if (g.progress.best[card.levelIdx] > 0) {
    label(
      ctx, `best ${g.progress.best[card.levelIdx]}`,
      card.x + card.w - 18, card.y + 218, `bold 15px ${FONT_UI}`, TEAL, 'right',
    );
  }

  // Case-number tab overlapping the card's top edge.
  box(ctx, card.x + card.w - 86, card.y - 12, 72, 26, 6, level.accent);
  label(ctx, `No. ${card.levelIdx + 1}`, card.x + card.w - 50, card.y + 1, `bold 14px ${FONT_UI}`, CREAM, 'center');
}

export function drawMap(ctx, g) {
  drawDesk(ctx, g);
  label(ctx, 'CASE FILES', W / 2, 66, `bold 44px ${FONT_TITLE}`, INK, 'center');
  label(
    ctx, 'Eight photographs, eight forgeries. Clear one to unlock the next.',
    W / 2, 104, `italic 17px ${FONT_TITLE}`, '#6e5138', 'center',
  );
  menuButton(ctx, g, { ...mapButtons()[0], h: 44 });
  label(ctx, `${totalStars(g)} / 24 ★`, W - 150, 66, `bold 26px ${FONT_TITLE}`, GOLD, 'right');
  for (const card of mapCards(g)) drawCaseCard(ctx, g, card);
}

/* ------------------------------------------------------------------ */
/* End-of-case report (win or time up)                                 */
/* ------------------------------------------------------------------ */

export function winButtons(g) {
  const hasNext = g.levelIdx + 1 < LEVELS.length;
  const buttons = [];
  if (hasNext) {
    buttons.push({ id: 'next', x: W / 2 - 330, y: 548, w: 300, h: 58, label: 'NEXT CASE →' });
  }
  buttons.push({
    id: 'replay',
    x: hasNext ? W / 2 + 30 : W / 2 - 330,
    y: 548, w: 300, h: 58, label: 'RE-EXAMINE',
  });
  buttons.push({ id: 'map', x: W / 2 - 150, y: 622, w: 300, h: 50, label: 'CASE FILES' });
  return buttons;
}

export function drawReport(ctx, g) {
  drawDesk(ctx, g);

  // The case photograph, tilted on both sides of the report sheet.
  tiltedPhoto(ctx, g, g.levelIdx, 36, 210, 210, 240, 36 + 105, 330, -0.06, 7, 254);
  tiltedPhoto(ctx, g, g.levelIdx, W - 36 - 210, 210, 210, 240, W - 36 - 210 + 105, 330, 0.055, 7, 254);

  const s = g.winStats;
  const level = LEVELS[g.levelIdx];

  paperCard(ctx, W / 2 - 380, 64, 760, 472, '#fffaf0', 22, 8);
  boxOutline(ctx, W / 2 - 380, 64, 760, 472, 14, PAPER_DARK, 2);

  label(ctx, level.name.toUpperCase(), W / 2, 112, `bold 17px ${FONT_UI}`, '#8a6b4a', 'center');
  label(
    ctx, s.won ? 'Every forgery found.' : 'The clock beat you this time.',
    W / 2, 148, `italic 21px ${FONT_TITLE}`, '#5e4630', 'center',
  );
  rubberStamp(ctx, s.won ? 'CASE CLOSED' : 'TIME UP', W / 2, 214, s.won ? TEAL : RED, -0.1, 52);
  if (s.won) starRow(ctx, W / 2 - 66, 282, s.stars, 24);

  const rows = [
    ['Differences found', `${s.found} / ${s.total}`],
    ['Time on the case', clockText(s.elapsed)],
    ['Accuracy', `${s.accuracy}%  (${s.misses} wrong ${s.misses === 1 ? 'click' : 'clicks'})`],
    ['Best combo', `x${s.bestCombo}`],
    ['Time bonus', s.won ? `+${s.timeBonus}` : '—'],
  ];
  rows.forEach(([name, value], i) => {
    const y = 326 + i * 33;
    label(ctx, name, W / 2 - 250, y, `16.5px ${FONT_UI}`, '#6e5138');
    label(ctx, value, W / 2 + 250, y, `bold 17.5px ${FONT_UI}`, INK, 'right');
    // Dotted leader line under each row.
    ctx.strokeStyle = 'rgba(190,160,110,0.5)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.moveTo(W / 2 - 250, y + 15);
    ctx.lineTo(W / 2 + 250, y + 15);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  label(ctx, `SCORE  ${s.score}`, W / 2, 502, `bold 34px ${FONT_TITLE}`, s.won ? TEAL : INK, 'center');

  for (const b of winButtons(g)) {
    // Next case is the primary action; after a loss, replay takes that role.
    menuButton(ctx, g, b, b.id === 'next' || (!s.won && b.id === 'replay'));
  }
}

/* ------------------------------------------------------------------ */
/* Pause overlay                                                       */
/* ------------------------------------------------------------------ */

export function pauseButtons() {
  return [
    { id: 'resume', x: W / 2 - 160, y: 330, w: 320, h: 58, label: 'RESUME' },
    { id: 'restart', x: W / 2 - 160, y: 404, w: 320, h: 52, label: 'RESTART CASE' },
    { id: 'map', x: W / 2 - 160, y: 470, w: 320, h: 52, label: 'CASE FILES' },
  ];
}

export function drawPause(ctx, g) {
  dimStage(ctx, 0.6);
  paperCard(ctx, W / 2 - 240, 196, 480, 348, PAPER, 24, 10);
  rubberStamp(ctx, 'PAUSED', W / 2, 262, INK, -0.06, 40);
  label(ctx, 'The case clock is stopped.', W / 2, 308, `italic 16.5px ${FONT_TITLE}`, '#6e5138', 'center');

  const [resume, restart, map] = pauseButtons();
  menuButton(ctx, g, resume, true);
  menuButton(ctx, g, restart);
  menuButton(ctx, g, map);
}
