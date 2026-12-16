// Play-screen painting for the spot-the-difference desk scene.
//
// Layout idea: a kraft case folder lies on a wooden desk. The original and
// the suspect copy are taped onto it as evidence photographs, linked by a
// length of red string. Above them sit the case title, a large counter of
// differences still hiding, the case clock and the score; below them are
// the evidence pips, combo readout and the control buttons.
//
// Determinism note: backdrop decoration is generated from a seeded RNG and
// every animated detail reads one shared clock (see animTime), so the two
// photographs always move in lock-step and frozen screenshot scenes render
// the identical frame every time.

import {
  W, H, PANEL, INK, PAPER, PAPER_DARK, DESK, RED, RED_BRIGHT, TEAL, GOLD, CREAM,
  FONT_TITLE, FONT_UI, FONT_HAND,
} from './config.js';
import { drawElement } from './elements.js';
import { remaining } from './state.js';
import { makeRng, hashSeed } from './random.js';
import { isMuted } from './audio.js';

/* ------------------------------------------------------------------ */
/* Small canvas helpers                                                */
/* ------------------------------------------------------------------ */

// Rounded rectangle, optionally filled. Stroking is left to the caller so
// border colour/width can be set between path creation and stroke.
function box(ctx, x, y, w, h, radius, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

function outlineBox(ctx, x, y, w, h, radius, stroke, width) {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.stroke();
}

// All UI text is vertically centred on its y coordinate.
function label(ctx, str, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function disc(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ring(ctx, x, y, r, stroke, width) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

function ellipseFill(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

// Soft radial light pool, optionally squashed into an ellipse. The gradient
// is built in un-squashed space and the path clips it to the ellipse shape,
// matching how lamp light spreads across a ground plane.
function lightPool(ctx, x, y, radius, squashY, inner, outer) {
  const grad = ctx.createRadialGradient(x, y, squashY > 0 ? 4 : 0, x, y, radius);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  if (squashY > 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, radius, squashY, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Blend two '#rrggbb' colours; f = 0 gives a, f = 1 gives b.
function blend(a, b, f) {
  const channel = (hex, i) => parseInt(hex.slice(i, i + 2), 16);
  const mixed = [1, 3, 5].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * f));
  return `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
}

// 0..1 triangle-free pulse used for twinkles: peaks when sin is at its top.
const twinkle = (phase) => 0.5 + 0.5 * Math.sin(phase);

/* ------------------------------------------------------------------ */
/* Footer controls (geometry shared with the input hit-testing)        */
/* ------------------------------------------------------------------ */

export function footerButtons(g) {
  const rowY = 612;
  const height = 44;
  return [
    {
      id: 'hint', x: 26, y: rowY, w: 168, h: height,
      label: `HINT  (${g.hintsLeft})`, sub: 'H key · -75 pts',
      disabled: g.hintsLeft <= 0,
    },
    {
      id: 'magnifier', x: 208, y: rowY, w: 196, h: height,
      label: g.magnifier ? 'MAGNIFIER: ON' : 'MAGNIFIER',
      sub: 'hover to zoom · M', active: g.magnifier,
    },
    { id: 'pause', x: 418, y: rowY, w: 128, h: height, label: 'PAUSE', sub: 'P key' },
    { id: 'map', x: 560, y: rowY, w: 150, h: height, label: 'CASE FILES', sub: 'all 8 cases' },
    {
      id: 'mute', x: 1126, y: rowY, w: 128, h: height,
      label: isMuted() ? 'SOUND: OFF' : 'SOUND: ON', sub: 'S key',
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Desk and case folder                                                */
/* ------------------------------------------------------------------ */

export function drawDesk(ctx, g) {
  // Desk surface: warm vertical gradient with a few wavy grain lines.
  const deskGrad = ctx.createLinearGradient(0, 0, 0, H);
  deskGrad.addColorStop(0, '#5a4230');
  deskGrad.addColorStop(1, DESK);
  ctx.fillStyle = deskGrad;
  ctx.fillRect(0, 0, W, H);

  const grain = makeRng(7);
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const y = 40 + i * 104 + grain.range(-8, 8);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.3, y + grain.range(-6, 6), W * 0.7, y + grain.range(-6, 6), W, y);
    ctx.stroke();
  }

  // The folder itself, lifted off the desk by a soft shadow.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  box(ctx, 14, 12, W - 28, H - 24, 14, PAPER);
  ctx.restore();
  outlineBox(ctx, 14, 12, W - 28, H - 24, 14, PAPER_DARK, 2);

  // Folder tab with the bureau name.
  box(ctx, 44, 12, 300, 30, 8, PAPER_DARK);
  label(ctx, 'DOUBLE TAKE · BUREAU OF VISUAL EVIDENCE', 58, 28, `bold 14px ${FONT_UI}`, INK);

  // Coffee ring stain near the bottom edge.
  ring(ctx, 640, 692, 26, 'rgba(122,79,48,0.28)', 5);
  ring(ctx, 640, 692, 20, 'rgba(122,79,48,0.2)', 3);
}

/* ------------------------------------------------------------------ */
/* Scene backdrop (one panel's painted background)                     */
/* ------------------------------------------------------------------ */

// The single animation clock for both photographs and the magnifier.
// Screenshot mode freezes the game, and pinning t here makes those frames
// reproducible; during play it simply follows the game clock.
export const animTime = (g) => (g.frozen ? 37.3 : g.time);

const DAYTIME_KINDS = new Set(['water', 'meadow', 'snow', 'sakura']);

// Thin high cloud streaks that drift slowly sideways.
function paintCirrus(ctx, rng, t) {
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 5; i++) {
    const cx = rng.range(40, PANEL.w - 40);
    const cy = rng.range(24, 120);
    const rx = rng.range(46, 86);
    const ry = rng.range(4, 7);
    ctx.beginPath();
    ctx.ellipse(cx + Math.sin(t * 0.1 + i * 2.1) * 8, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Space-station sky: coloured nebula washes plus the far docking ring.
function paintOrbitSky(ctx) {
  const nebulae = [
    [150, 90, 150, 'rgba(120,80,200,0.20)'],
    [470, 60, 130, 'rgba(60,140,220,0.16)'],
    [330, 190, 170, 'rgba(220,90,160,0.10)'],
  ];
  for (const [nx, ny, nr, col] of nebulae) {
    const grad = ctx.createRadialGradient(nx, ny, 0, nx, ny, nr);
    grad.addColorStop(0, col);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(nx - nr, ny - nr, nr * 2, nr * 2);
  }
  // Two passes over the same arc: a broad faint band, then a bright core.
  for (const [stroke, width] of [['rgba(150,165,210,0.4)', 7], ['rgba(210,225,255,0.35)', 2]]) {
    ctx.beginPath();
    ctx.ellipse(300, 150, 330, 74, -0.1, Math.PI * 1.08, Math.PI * 1.92);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

// Underwater atmosphere: slanted god rays, rising bubbles/plankton and a
// bright shimmer where the surface would be.
function paintReefWater(ctx, rng, t) {
  for (let i = 0; i < 5; i++) {
    const rx = 60 + i * 118 + Math.sin(t * 0.24 + i * 1.7) * 12;
    const grad = ctx.createLinearGradient(rx, 0, rx + 90, PANEL.h);
    grad.addColorStop(0, 'rgba(220,250,255,0.30)');
    grad.addColorStop(1, 'rgba(220,250,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx + 44, 0);
    ctx.lineTo(rx + 150, PANEL.h);
    ctx.lineTo(rx + 78, PANEL.h);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 42; i++) {
    const bx = (rng.range(0, PANEL.w) + Math.sin(t * 0.5 + i * 2.3) * 9 + PANEL.w) % PANEL.w;
    const by = PANEL.h - ((rng.range(0, PANEL.h) + t * (7 + (i % 4) * 3.4)) % PANEL.h);
    ring(ctx, bx, by, 1.1 + (i % 3) * 0.9, `rgba(230,250,255,${0.4 + (i % 4) * 0.12})`, 1.3);
  }
  const surface = ctx.createLinearGradient(0, 0, 0, 54);
  surface.addColorStop(0, 'rgba(240,255,255,0.55)');
  surface.addColorStop(1, 'rgba(240,255,255,0)');
  ctx.fillStyle = surface;
  ctx.fillRect(0, 0, PANEL.w, 54);
}

// One hazy ridge silhouette: a chain of shallow quadratic humps.
function paintRidge(ctx, rng, gy, baseY, amp, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, gy + 4);
  ctx.lineTo(0, baseY);
  for (let x = 0; x <= PANEL.w; x += 50) {
    ctx.quadraticCurveTo(
      x + 25, baseY - amp - rng.range(0, amp * 0.8),
      x + 50, baseY - rng.range(0, amp * 0.45),
    );
  }
  ctx.lineTo(PANEL.w, gy + 4);
  ctx.closePath();
  ctx.fill();
}

// Far-shore skyline for harbour/street cases; a tree line for the rest
// (the station deck gets neither).
function paintSkyline(ctx, rng, level) {
  const gy = level.groundY;
  const silhouette = blend(level.far, '#2e2a4e', 0.34);
  ctx.fillStyle = silhouette;

  if (level.groundKind === 'water' || level.groundKind === 'street') {
    let x = -8;
    while (x < PANEL.w) {
      const bw = rng.range(30, 58);
      const bh = rng.range(20, 52);
      ctx.fillRect(x, gy - bh, bw, bh + 4);
      // Pitched roof.
      ctx.beginPath();
      ctx.moveTo(x - 3, gy - bh);
      ctx.lineTo(x + bw / 2, gy - bh - rng.range(9, 17));
      ctx.lineTo(x + bw + 3, gy - bh);
      ctx.closePath();
      ctx.fill();
      if (level.groundKind === 'street') {
        // Lit windows, randomly skipped.
        ctx.fillStyle = 'rgba(255,214,110,0.85)';
        for (let wy = gy - bh + 8; wy < gy - 6; wy += 12) {
          for (let wx = x + 6; wx < x + bw - 6; wx += 12) {
            if (rng.chance(0.55)) ctx.fillRect(wx, wy, 5, 6.5);
          }
        }
        ctx.fillStyle = silhouette;
      }
      x += bw + rng.range(2, 10);
    }
    return;
  }

  if (level.groundKind !== 'deck') {
    for (let x = 6; x < PANEL.w; x += rng.range(20, 34)) {
      const r = rng.range(11, 21);
      disc(ctx, x, gy - r * 0.55, r, silhouette);
      ctx.fillRect(x - 2, gy - r * 0.6, 4, r * 0.7);
    }
  }
}

/* ---- ground planes, one painter per case kind ---- */

function paintHarbour(ctx, rng, level, t) {
  const gy = level.groundY;
  const water = ctx.createLinearGradient(0, gy, 0, PANEL.h);
  water.addColorStop(0, '#57a3b5');
  water.addColorStop(0.35, '#3e8296');
  water.addColorStop(1, '#27586e');
  ctx.fillStyle = water;
  ctx.fillRect(0, gy, PANEL.w, PANEL.h - gy);

  // Sun-glitter path widening toward the viewer.
  const glitter = ctx.createLinearGradient(430, gy, 560, PANEL.h);
  glitter.addColorStop(0, 'rgba(255,214,140,0.4)');
  glitter.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = glitter;
  ctx.beginPath();
  ctx.moveTo(468, gy);
  ctx.lineTo(556, gy);
  ctx.lineTo(600, PANEL.h);
  ctx.lineTo(420, PANEL.h);
  ctx.closePath();
  ctx.fill();

  // Twinkling sparkle dashes.
  ctx.lineCap = 'round';
  for (let i = 0; i < 44; i++) {
    const x = rng.range(8, PANEL.w - 44);
    const y = rng.range(gy + 12, PANEL.h - 10);
    const len = rng.range(13, 32);
    const tw = 0.35 + 0.65 * twinkle(t * 2.2 + i * 1.93);
    ctx.strokeStyle = `rgba(255,243,214,${0.55 * tw})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  // Small wave arcs.
  ctx.strokeStyle = 'rgba(190,230,240,0.4)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const x = rng.range(10, PANEL.w - 60);
    const y = rng.range(gy + 16, PANEL.h - 12);
    ctx.beginPath();
    ctx.arc(x + 14, y, 14, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }

  // Dock planks along the shore with a foam line underneath.
  ctx.fillStyle = '#96683f';
  ctx.fillRect(0, gy + 15, PANEL.w, 13);
  ctx.fillStyle = '#7d5433';
  ctx.fillRect(0, gy + 24, PANEL.w, 4);
  ctx.strokeStyle = 'rgba(58,42,28,0.55)';
  ctx.lineWidth = 2;
  for (let x = 24; x < PANEL.w; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, gy + 15);
    ctx.lineTo(x, gy + 28);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(0, gy + 29, PANEL.w, 2.4);
}

function paintMeadow(ctx, rng, level, t) {
  const gy = level.groundY;
  const grass = ctx.createLinearGradient(0, gy, 0, PANEL.h);
  grass.addColorStop(0, blend(level.ground, '#ffffff', 0.14));
  grass.addColorStop(1, blend(level.ground, '#2e5e34', 0.3));
  ctx.fillStyle = grass;
  ctx.fillRect(0, gy, PANEL.w, PANEL.h - gy);

  // Mown-light patches and one shaded band.
  ellipseFill(ctx, 150, gy + 52, 190, 30, 'rgba(255,255,255,0.13)');
  ellipseFill(ctx, 470, gy + 88, 215, 34, 'rgba(255,255,255,0.13)');
  ellipseFill(ctx, 320, gy + 30, 230, 24, 'rgba(46,94,52,0.2)');

  // Winding stone path: broad pale stroke, then a dashed centre seam.
  const pathCurve = () => {
    ctx.beginPath();
    ctx.moveTo(60, PANEL.h);
    ctx.bezierCurveTo(200, gy + 68, 380, gy + 42, 540, PANEL.h - 6);
    ctx.stroke();
  };
  ctx.strokeStyle = '#e8d5a8';
  ctx.lineWidth = 27;
  ctx.lineCap = 'round';
  pathCurve();
  ctx.strokeStyle = 'rgba(170,140,88,0.55)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([9, 11]);
  pathCurve();
  ctx.setLineDash([]);

  // Swaying grass tufts, two blades each.
  ctx.strokeStyle = blend(level.ground, '#2e5e34', 0.42);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x = rng.range(6, PANEL.w - 6);
    const y = rng.range(gy + 14, PANEL.h - 4);
    const sway = Math.sin(t * 1.9 + i * 1.37) * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - 2, y - 6, x - 4.5 + sway, y - 10);
    ctx.moveTo(x + 3, y);
    ctx.quadraticCurveTo(x + 3.5, y - 7, x + 5 + sway, y - 11.5);
    ctx.stroke();
  }

  // Wildflower dots.
  const petalTints = ['#ffffff', '#ffd9e8', '#fff3b0'];
  for (let i = 0; i < 34; i++) {
    const x = rng.range(6, PANEL.w - 6);
    const y = rng.range(gy + 16, PANEL.h - 6);
    disc(ctx, x, y, 1.9, petalTints[i % 3]);
  }

  if (level.groundKind !== 'sakura') return;

  // Fallen-petal carpet.
  const carpetTints = [
    'rgba(247,195,212,0.85)', 'rgba(255,238,244,0.9)', 'rgba(232,140,160,0.7)',
  ];
  for (let i = 0; i < 90; i++) {
    const px = rng.range(4, PANEL.w - 4);
    const py = rng.range(gy + 12, PANEL.h - 4);
    const rot = rng.range(0, 3.1);
    const rx = rng.range(2.6, 4.6);
    const ry = rng.range(1.5, 2.4);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ellipseFill(ctx, 0, 0, rx, ry, carpetTints[i % 3]);
    ctx.restore();
  }
  // Warm glow where the stone lanterns stand.
  for (const px of [216, 392]) {
    lightPool(ctx, px, gy + 78, 74, 26, 'rgba(255,214,140,0.34)', 'rgba(255,214,140,0)');
  }
}

function paintReefFloor(ctx, rng, level, t) {
  const gy = level.groundY;
  // Rippled sand with a wavy top edge.
  const sand = ctx.createLinearGradient(0, gy, 0, PANEL.h);
  sand.addColorStop(0, '#f2e3b0');
  sand.addColorStop(1, '#cdb276');
  ctx.fillStyle = sand;
  ctx.beginPath();
  ctx.moveTo(0, gy + 14);
  for (let x = 0; x <= PANEL.w; x += 60) {
    ctx.quadraticCurveTo(x + 30, gy - 4 + rng.range(0, 12), x + 60, gy + 10 + rng.range(0, 8));
  }
  ctx.lineTo(PANEL.w, PANEL.h);
  ctx.lineTo(0, PANEL.h);
  ctx.closePath();
  ctx.fill();

  // Caustic light webbing, shimmering on the shared clock.
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = rng.range(6, PANEL.w - 60);
    const y = rng.range(gy + 22, PANEL.h - 8);
    const tw = 0.4 + 0.6 * twinkle(t * 1.8 + i * 2.1);
    ctx.strokeStyle = `rgba(255,252,230,${0.55 * tw})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 18, y - 5, x + 38, y);
    ctx.quadraticCurveTo(x + 52, y + 4, x + 66, y - 1);
    ctx.stroke();
  }

  // Sand speckles.
  for (let i = 0; i < 40; i++) {
    const x = rng.range(4, PANEL.w - 4);
    const y = rng.range(gy + 18, PANEL.h - 4);
    const r = rng.range(1.2, 2.6);
    disc(ctx, x, y, r, i % 2 ? 'rgba(255,244,200,0.8)' : 'rgba(180,150,90,0.5)');
  }
}

function paintStreet(ctx, rng, level, t) {
  const gy = level.groundY;
  const cobbleBase = ctx.createLinearGradient(0, gy, 0, PANEL.h);
  cobbleBase.addColorStop(0, '#584672');
  cobbleBase.addColorStop(1, '#372b4e');
  ctx.fillStyle = cobbleBase;
  ctx.fillRect(0, gy, PANEL.w, PANEL.h - gy);

  // Cobblestone rows growing toward the viewer.
  for (let row = 0; row < 5; row++) {
    const y = gy + 16 + row * 21;
    const h = 9 + row * 2.2;
    for (let x = -10 + (row % 2) * 22; x < PANEL.w; x += 46) {
      ellipseFill(
        ctx, x + 21, y, 20, h * 0.52,
        row % 2 ? 'rgba(255,233,200,0.07)' : 'rgba(20,14,40,0.16)',
      );
      ctx.beginPath();
      ctx.ellipse(x + 21, y, 20, h * 0.52, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(20,14,40,0.3)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  // Light spilling from the market stalls.
  for (const px of [110, 250, 400, 520]) {
    lightPool(ctx, px, gy + 66, 86, 30, 'rgba(255,190,100,0.30)', 'rgba(255,190,100,0)');
  }

  // Two sagging strings of glowing bulbs.
  const bulbTints = ['#ffd76e', '#ff9d76', '#9de6ff'];
  for (const [y0, sag] of [[92, 36], [172, 32]]) {
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.quadraticCurveTo(PANEL.w / 2, y0 + sag * 2, PANEL.w, y0);
    ctx.strokeStyle = 'rgba(16,12,36,0.85)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    for (let i = 1; i < 14; i++) {
      const u = i / 14;
      const x = PANEL.w * u;
      // Point on the quadratic wire at parameter u.
      const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * (y0 + sag * 2) + u * u * y0;
      const tw = 0.6 + 0.4 * Math.sin(t * 3.1 + i * 2.3 + y0);
      lightPool(ctx, x, y + 6, 13, 0, `rgba(255,214,110,${0.55 * tw})`, 'rgba(255,214,110,0)');
      disc(ctx, x, y + 6, 3.8, bulbTints[i % 3]);
    }
  }
}

function paintSnowfield(ctx, rng, level, t) {
  const gy = level.groundY;
  const snow = ctx.createLinearGradient(0, gy, 0, PANEL.h);
  snow.addColorStop(0, '#f7fbff');
  snow.addColorStop(1, '#d9e8f6');
  ctx.fillStyle = snow;
  ctx.fillRect(0, gy, PANEL.w, PANEL.h - gy);

  // Drifts: a blue-shadow ellipse with a brighter cap offset up-left.
  for (let i = 0; i < 9; i++) {
    const x = rng.range(30, PANEL.w - 30);
    const y = rng.range(gy + 18, PANEL.h - 12);
    ellipseFill(ctx, x, y, rng.range(52, 112), rng.range(10, 18), 'rgba(185,212,238,0.5)');
    ellipseFill(ctx, x - 8, y - 4, rng.range(34, 70), rng.range(6, 10), 'rgba(255,255,255,0.85)');
  }

  // Footprints wandering through camp.
  for (let i = 0; i < 12; i++) {
    const x = 70 + i * 40;
    const y = gy + 78 + Math.sin(i * 0.9) * 13 + (i % 2) * 7;
    ctx.beginPath();
    ctx.ellipse(x, y, 6.5, 3.4, 0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(150,180,214,0.55)';
    ctx.fill();
  }

  // Falling snow wrapping around the panel on the shared clock.
  for (let i = 0; i < 56; i++) {
    const fx = (rng.range(0, PANEL.w) + Math.sin(t * 0.7 + i * 1.71) * 14 + PANEL.w) % PANEL.w;
    const fy = (rng.range(0, PANEL.h) + t * (13 + (i % 5) * 4)) % PANEL.h;
    disc(ctx, fx, fy, 1.3 + (i % 3) * 0.8, `rgba(255,255,255,${0.55 + (i % 4) * 0.11})`);
  }
}

function paintDeck(ctx, rng, level, t) {
  const gy = level.groundY;
  const deck = ctx.createLinearGradient(0, gy, 0, PANEL.h);
  deck.addColorStop(0, '#aeb4c9');
  deck.addColorStop(1, '#646b88');
  ctx.fillStyle = deck;
  ctx.fillRect(0, gy, PANEL.w, PANEL.h - gy);

  // Plate seams: slanted verticals plus two horizontals.
  ctx.strokeStyle = 'rgba(40,46,70,0.45)';
  ctx.lineWidth = 2;
  for (let x = 60; x < PANEL.w; x += 86) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x - 18, PANEL.h);
    ctx.stroke();
  }
  for (const dy of [36, 68]) {
    ctx.beginPath();
    ctx.moveTo(0, gy + dy);
    ctx.lineTo(PANEL.w, gy + dy);
    ctx.stroke();
  }

  // Pulsing guide lights alternating teal and amber.
  for (let i = 0; i < 9; i++) {
    const x = 36 + i * 66;
    const tw = twinkle(t * 3.6 + i * 0.9);
    const rgb = i % 2 ? '87,230,201' : '255,214,110';
    lightPool(ctx, x, gy + 15, 15, 0, `rgba(${rgb},${0.5 * tw})`, `rgba(${rgb},0)`);
    disc(ctx, x, gy + 15, 4.2, i % 2 ? '#57e6c9' : '#ffd76e');
  }

  // Rivets along the middle seam.
  for (let x = 24; x < PANEL.w; x += 43) {
    disc(ctx, x, gy + 52, 2.2, 'rgba(40,46,70,0.5)');
  }
}

const GROUND_PAINTERS = {
  water: paintHarbour,
  meadow: paintMeadow,
  sakura: paintMeadow,
  reef: paintReefFloor,
  street: paintStreet,
  snow: paintSnowfield,
  deck: paintDeck,
};

// Paints one panel-sized scene background in panel-local coordinates.
// Layer order matters both visually and for the seeded RNG stream: sky,
// atmosphere, ridges, skyline, then the ground plane.
export function drawSceneBackdrop(ctx, level, t = 0) {
  const rng = makeRng(hashSeed(`${level.id}-bg`));
  const gy = level.groundY;

  const sky = ctx.createLinearGradient(0, 0, 0, gy + 30);
  sky.addColorStop(0, level.sky[0]);
  sky.addColorStop(0.62, level.sky[2] || level.sky[1]);
  sky.addColorStop(1, level.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, PANEL.w, PANEL.h);

  if (DAYTIME_KINDS.has(level.groundKind)) paintCirrus(ctx, rng, t);
  if (level.groundKind === 'deck') paintOrbitSky(ctx);
  if (level.groundKind === 'reef') paintReefWater(ctx, rng, t);

  // Far ridge paler and higher, near ridge deeper.
  paintRidge(ctx, rng, gy, gy - 34, 30, blend(level.far, level.sky[1], 0.5));
  paintRidge(ctx, rng, gy, gy - 8, 20, level.far);

  paintSkyline(ctx, rng, level);

  const paintGround = GROUND_PAINTERS[level.groundKind];
  if (paintGround) paintGround(ctx, rng, level, t);
}

/* ------------------------------------------------------------------ */
/* One evidence photograph                                             */
/* ------------------------------------------------------------------ */

// Check-mark badge pinned to the top-right of a found marker's ring.
function drawCheckBadge(ctx, cx, cy) {
  disc(ctx, cx, cy, 11, TEAL);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 5, cy);
  ctx.lineTo(cx - 1.4, cy + 4);
  ctx.lineTo(cx + 5.4, cy - 4.4);
  ctx.stroke();
}

function drawFoundMarkers(ctx, g) {
  for (const m of g.markers) {
    // Pop-in: overshoot quickly, then settle back to the resting radius.
    const age = g.time - m.at;
    const pop = age < 0.28
      ? 0.6 + (age / 0.28) * 0.55
      : 1.15 - Math.min(0.15, (age - 0.28) * 0.5);
    const r = m.r * pop;
    ring(ctx, m.x, m.y, r, RED_BRIGHT, 4.5);
    ring(ctx, m.x, m.y, r + 3.5, 'rgba(255,255,255,0.75)', 1.6);
    drawCheckBadge(ctx, m.x + r * 0.72, m.y - r * 0.72);
  }
}

function drawHintPulse(ctx, g) {
  if (!g.hintPulse || g.time - g.hintPulse.at >= 2.6) return;
  const phase = (g.time - g.hintPulse.at) % 0.9;
  const r = g.hintPulse.r * (0.55 + phase * 0.6);
  ring(ctx, g.hintPulse.x, g.hintPulse.y, r, `rgba(217,164,65,${0.95 - phase})`, 5);
  disc(ctx, g.hintPulse.x, g.hintPulse.y, 7, GOLD);
}

function drawPanel(ctx, g, panelX, elements, caption, captionColor) {
  const { y, w, h } = PANEL;

  // White photo border with shadow.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  box(ctx, panelX - 8, y - 8, w + 16, h + 16, 6, '#fdfaf2');
  ctx.restore();

  // Scene contents, clipped to the photograph.
  ctx.save();
  ctx.beginPath();
  ctx.rect(panelX, y, w, h);
  ctx.clip();
  ctx.translate(panelX, y);
  const t = animTime(g);
  drawSceneBackdrop(ctx, g.caseData.level, t);
  for (const el of elements) drawElement(ctx, el, t);

  // Photograph vignette: warm centre, soft dark corners.
  const vignette = ctx.createRadialGradient(w / 2, h * 0.42, h * 0.34, w / 2, h * 0.52, h * 0.86);
  vignette.addColorStop(0, 'rgba(255,240,214,0.07)');
  vignette.addColorStop(0.72, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(43,30,58,0.20)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  drawFoundMarkers(ctx, g);
  drawHintPulse(ctx, g);
  ctx.restore();

  // Tape strips over the top corners.
  ctx.fillStyle = 'rgba(240,220,160,0.85)';
  for (const [tx, rot] of [[panelX - 6, -0.6], [panelX + w - 52, 0.6]]) {
    ctx.save();
    ctx.translate(tx + 29, y - 14 + 9);
    ctx.rotate(rot);
    ctx.fillRect(-29, -9, 58, 18);
    ctx.restore();
  }

  // Evidence caption tab inside the top-right of the photo.
  box(ctx, panelX + w - 202, y + 12, 190, 30, 5, captionColor);
  label(ctx, caption, panelX + w - 107, y + 27, `bold 13.5px ${FONT_UI}`, CREAM, 'center');
}

/* ------------------------------------------------------------------ */
/* Header: case title, remaining counter, clock, score, red string     */
/* ------------------------------------------------------------------ */

function drawRemainingCounter(ctx, g) {
  const left = remaining(g);
  const cx = W / 2;
  box(ctx, cx - 132, 44, 264, 62, 12, INK);
  // Magnifier glyph.
  ring(ctx, cx - 96, 70, 15, GOLD, 5);
  ctx.beginPath();
  ctx.moveTo(cx - 85, 81);
  ctx.lineTo(cx - 72, 94);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.stroke();
  label(ctx, `${left}`, cx - 38, 76, `bold 46px ${FONT_TITLE}`, CREAM, 'center');
  label(ctx, left === 1 ? 'DIFFERENCE' : 'DIFFERENCES', cx + 52, 64, `bold 16.5px ${FONT_UI}`, GOLD, 'center');
  label(ctx, 'STILL HIDING', cx + 52, 88, `bold 16.5px ${FONT_UI}`, GOLD, 'center');
}

function drawClockAndScore(ctx, g) {
  const clock = Math.max(0, Math.ceil(g.clock));
  const mm = String(Math.floor(clock / 60));
  const ss = String(clock % 60).padStart(2, '0');
  const urgent = clock <= 30 && g.screen === 'play';
  const flashing = urgent && Math.floor(g.time * 2) % 2 === 0;

  box(ctx, 968, 44, 132, 62, 12, flashing ? RED : '#fff8ea');
  outlineBox(ctx, 968, 44, 132, 62, 12, urgent ? RED : PAPER_DARK, 2);
  label(ctx, 'CASE CLOCK', 1034, 58, `bold 11.5px ${FONT_UI}`, urgent ? CREAM : '#8a6b4a', 'center');
  label(ctx, `${mm}:${ss}`, 1034, 86, `bold 30px ${FONT_TITLE}`, urgent ? '#fff' : INK, 'center');

  box(ctx, 1112, 44, 124, 62, 12, '#fff8ea');
  outlineBox(ctx, 1112, 44, 124, 62, 12, PAPER_DARK, 2);
  label(ctx, 'SCORE', 1174, 58, `bold 11.5px ${FONT_UI}`, '#8a6b4a', 'center');
  label(ctx, `${g.score}`, 1174, 86, `bold 30px ${FONT_TITLE}`, TEAL, 'center');
}

function drawRedString(ctx) {
  const leftPin = PANEL.leftX + PANEL.w / 2;
  const rightPin = PANEL.rightX + PANEL.w / 2;
  ctx.beginPath();
  ctx.moveTo(leftPin, PANEL.y - 4);
  ctx.quadraticCurveTo(W / 2, PANEL.y + 16, rightPin, PANEL.y - 4);
  ctx.strokeStyle = RED;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  for (const px of [leftPin, rightPin]) {
    disc(ctx, px, PANEL.y - 4, 6, RED_BRIGHT);
    disc(ctx, px - 2, PANEL.y - 6, 2, 'rgba(255,255,255,0.8)');
  }
}

function drawHeader(ctx, g) {
  const level = g.caseData.level;
  label(ctx, level.name, 44, 66, `bold 30px ${FONT_TITLE}`, INK);
  label(ctx, `${level.place} — ${level.blurb}`, 44, 94, `italic 15.5px ${FONT_TITLE}`, '#6e5138');
  drawRemainingCounter(ctx, g);
  drawClockAndScore(ctx, g);
  drawRedString(ctx);
}

/* ------------------------------------------------------------------ */
/* Footer: evidence pips, combo, message, buttons                      */
/* ------------------------------------------------------------------ */

function drawEvidencePips(ctx, g) {
  const total = g.caseData.total;
  label(ctx, 'EVIDENCE', 44, 600, `bold 12.5px ${FONT_UI}`, '#8a6b4a');
  for (let i = 0; i < total; i++) {
    const x = 138 + i * 30;
    const found = i < g.foundCount;
    disc(ctx, x, 600, 11, found ? TEAL : '#fff8ea');
    ring(ctx, x, 600, 11, found ? TEAL : PAPER_DARK, 2);
    if (found) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 5, 600);
      ctx.lineTo(x - 1.4, 604);
      ctx.lineTo(x + 5.4, 595.6);
      ctx.stroke();
    } else {
      label(ctx, '?', x, 601, `bold 13px ${FONT_UI}`, '#b39b72', 'center');
    }
  }
}

function drawCombo(ctx, g) {
  if (g.combo < 1 || g.comboLeft <= 0) return;
  const x = 138 + g.caseData.total * 30 + 22;
  label(ctx, `COMBO x${g.combo}`, x, 600, `bold 19px ${FONT_TITLE}`, RED);
  // Combo timer bar (6 seconds at full).
  box(ctx, x + 108, 596, 84, 7, 3, '#e8d9b8');
  box(ctx, x + 108, 596, 84 * Math.max(0, g.comboLeft / 6), 7, 3, RED_BRIGHT);
  // Streak stars: every third consecutive find earns a free hint.
  const filled = g.combo % 3 === 0 ? 3 : g.combo % 3;
  for (let i = 0; i < 3; i++) {
    const sx = x + 212 + i * 20;
    disc(ctx, sx, 600, 7.5, i < filled ? GOLD : '#fff8ea');
    ring(ctx, sx, 600, 7.5, GOLD, 2);
    if (i < filled) label(ctx, '★', sx, 601, `bold 10px ${FONT_UI}`, '#fff', 'center');
  }
  label(ctx, '3 = +1 hint', x + 278, 600, `bold 12.5px ${FONT_UI}`, '#8a6b4a');
}

function drawFooterButtons(ctx, g) {
  for (const b of footerButtons(g)) {
    const hover = g.mouse.x >= b.x && g.mouse.x <= b.x + b.w
      && g.mouse.y >= b.y && g.mouse.y <= b.y + b.h;
    const fill = b.disabled ? '#d8c9a8' : b.active ? TEAL : hover ? '#fff3da' : '#fff8ea';
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.25)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    box(ctx, b.x, b.y, b.w, b.h, 10, fill);
    ctx.restore();
    outlineBox(ctx, b.x, b.y, b.w, b.h, 10, b.active ? TEAL : PAPER_DARK, 2);
    label(
      ctx, b.label, b.x + b.w / 2, b.y + 17, `bold 16.5px ${FONT_UI}`,
      b.disabled ? '#a08c66' : b.active ? CREAM : INK, 'center',
    );
    label(
      ctx, b.sub, b.x + b.w / 2, b.y + 35, `12px ${FONT_UI}`,
      b.disabled ? '#b3a07c' : b.active ? '#cfe8e2' : '#8a6b4a', 'center',
    );
  }
}

function drawFooter(ctx, g) {
  drawEvidencePips(ctx, g);
  drawCombo(ctx, g);
  // Transient handwritten note on the folder.
  if (g.time - g.messageAt < 4.5 && g.message) {
    label(ctx, g.message, 848, 600, `italic bold 17px ${FONT_HAND}`, '#5e4630', 'center');
  }
  drawFooterButtons(ctx, g);
  label(
    ctx, 'Click a difference in either photograph · wrong clicks cost 5 seconds',
    W / 2, 684, `13.5px ${FONT_UI}`, '#8a6b4a', 'center',
  );
}

/* ------------------------------------------------------------------ */
/* Magnifier lens                                                      */
/* ------------------------------------------------------------------ */

function drawMagnifier(ctx, g) {
  if (!g.magnifier || g.screen !== 'play') return;
  const { x, y } = g.mouse;
  const overLeft = x >= PANEL.leftX && x <= PANEL.leftX + PANEL.w;
  const overRight = x >= PANEL.rightX && x <= PANEL.rightX + PANEL.w;
  if ((!overLeft && !overRight) || y < PANEL.y || y > PANEL.y + PANEL.h) return;

  const panelX = overLeft ? PANEL.leftX : PANEL.rightX;
  const elements = overLeft ? g.caseData.elements : g.caseData.copyElements;
  const R = 92;
  const zoom = 1.9;
  const t = animTime(g);

  // Re-render the same scene, scaled up around the cursor, clipped to the lens.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#fff';
  ctx.fillRect(x - R, y - R, R * 2, R * 2);
  ctx.translate(x, y);
  ctx.scale(zoom, zoom);
  ctx.translate(-(x - panelX), -(y - PANEL.y));
  drawSceneBackdrop(ctx, g.caseData.level, t);
  for (const el of elements) drawElement(ctx, el, t);
  for (const m of g.markers) {
    ring(ctx, m.x, m.y, m.r, RED_BRIGHT, 4.5 / zoom + 2);
  }
  ctx.restore();

  // Brass rim, glass highlight and handle.
  ring(ctx, x, y, R, '#8a6b2f', 7);
  ring(ctx, x, y, R - 5, 'rgba(255,255,255,0.5)', 2);
  ctx.beginPath();
  ctx.moveTo(x + R * 0.68, y + R * 0.68);
  ctx.lineTo(x + R * 1.18, y + R * 1.18);
  ctx.strokeStyle = '#6b4a26';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.stroke();
}

/* ------------------------------------------------------------------ */
/* Whole play screen                                                   */
/* ------------------------------------------------------------------ */

export function drawPlay(ctx, g) {
  drawDesk(ctx, g);

  ctx.save();
  if (g.shake > 0) {
    const s = g.shake * 14;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawPanel(ctx, g, PANEL.leftX, g.caseData.elements, 'EXHIBIT A · ORIGINAL', TEAL);
  drawPanel(ctx, g, PANEL.rightX, g.caseData.copyElements, 'EXHIBIT B · SUSPECT COPY', RED);

  // Miss marks live in stage coordinates (only the clicked panel shows one)
  // and fade out over just under a second.
  for (const m of g.missMarks) {
    const age = g.time - m.at;
    if (age > 0.9) continue;
    ctx.save();
    ctx.globalAlpha = 1 - age / 0.9;
    ctx.strokeStyle = RED_BRIGHT;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const r = 13;
    ctx.beginPath();
    ctx.moveTo(m.sx - r, m.sy - r);
    ctx.lineTo(m.sx + r, m.sy + r);
    ctx.moveTo(m.sx + r, m.sy - r);
    ctx.lineTo(m.sx - r, m.sy + r);
    ctx.stroke();
    ctx.restore();
  }

  drawHeader(ctx, g);
  drawFooter(ctx, g);
  ctx.restore();

  drawMagnifier(ctx, g);

  // Floating score text drifting upward as it fades.
  for (const f of g.floaters) {
    const age = g.time - f.at;
    if (age > 1.3) continue;
    ctx.save();
    ctx.globalAlpha = 1 - age / 1.3;
    label(ctx, f.text, f.x, f.y - age * 44, `bold 21px ${FONT_TITLE}`, f.color, 'center');
    ctx.restore();
  }
}
