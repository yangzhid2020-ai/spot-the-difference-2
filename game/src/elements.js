// Element painters for the spot-the-difference evidence photos.
//
// Every drawable thing is described by a plain record:
//   { kind, x, y, s, c, c2, flip, text, snow?, alpha? }
// (x, y) anchors the drawing — ground-standing kinds sit on their feet,
// floating kinds are centred on the point. Both panels render the same
// list; the suspect panel first mutates a handful of records.
//
// Look: flat anime cel shading. Each shape gets its base colour, one
// hard shadow tone pushed toward indigo, a warm highlight and a dark
// ink outline. Faces use oversized glossy eyes and blush marks.
//
// Motion: each element carries an animation phase derived only from its
// kind and anchor y. Mutations move x, rescale, recolour or flip — they
// never touch y — so the two panels stay frame-locked and movement can
// never betray which copy was tampered with.

const OUTLINE = 'rgba(48,36,58,0.88)';

// ---------- colour helpers ----------

function parseHex(hex) {
  if (typeof hex !== 'string' || hex[0] !== '#') return null;
  let body = hex.slice(1);
  if (body.length === 3) body = [...body].map((ch) => ch + ch).join('');
  const value = parseInt(body, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function blend(from, to, frac) {
  const a = parseHex(from);
  const b = parseHex(to);
  if (!a || !b) return from;
  const mixed = a.map((v, i) => Math.round(v + (b[i] - v) * frac));
  return `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
}

// tone(hex, f): f > 1 warms toward cream, f < 1 cools toward indigo.
function tone(hex, f) {
  if (f >= 1) return blend(hex, '#fff6e8', Math.min(0.5, (f - 1) * 1.7));
  return blend(hex, '#37325e', Math.min(0.58, (1 - f) * 1.55));
}
const celS = (hex) => tone(hex, 0.76); // standard cel shadow
const celL = (hex) => tone(hex, 1.2); // standard cel highlight

// ---------- primitive shapes ----------
// Each takes the 2d context `g`, geometry, a fill (null = none) and an
// optional outline width `ow` in the same units as the geometry.

function paintPath(g, fill, ow) {
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (ow) {
    g.strokeStyle = OUTLINE;
    g.lineWidth = ow;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.stroke();
  }
}

function dot(g, x, y, r, fill, ow = 0) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  paintPath(g, fill, ow);
}

function oval(g, x, y, rx, ry, fill, rot = 0, ow = 0) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  paintPath(g, fill, ow);
}

function box(g, x, y, w, h, fill) {
  if (fill) g.fillStyle = fill;
  g.fillRect(x, y, w, h);
}

function rbox(g, x, y, w, h, r, fill, ow = 0) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  paintPath(g, fill, ow);
}

function tri(g, x1, y1, x2, y2, x3, y3, fill, ow = 0) {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.lineTo(x3, y3);
  g.closePath();
  paintPath(g, fill, ow);
}

function shape(g, pts, fill, ow = 0) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  paintPath(g, fill, ow);
}

function seg(g, x1, y1, x2, y2, stroke, w) {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.strokeStyle = stroke;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.stroke();
}

function bend(g, x1, y1, cx, cy, x2, y2, stroke, w) {
  g.beginPath();
  g.moveTo(x1, y1);
  g.quadraticCurveTo(cx, cy, x2, y2);
  g.strokeStyle = stroke;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.stroke();
}

// Radial fade used behind suns, moons, lanterns and lamps.
function halo(g, x, y, r, color, alpha = 0.4) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  const rgb = parseHex(color);
  const base = rgb ? `${rgb[0]},${rgb[1]},${rgb[2]}` : '255,214,110';
  grad.addColorStop(0, `rgba(${base},${alpha})`);
  grad.addColorStop(1, `rgba(${base},0)`);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

// ---------- shared face / atmosphere bits ----------

// Big glossy anime eye; `blink` swaps it for a closed happy arc.
function animeEye(g, x, y, s, iris, blink = false) {
  if (blink) {
    g.beginPath();
    g.arc(x, y - 1.4 * s, 3.4 * s, Math.PI * 1.12, Math.PI * 1.88);
    g.strokeStyle = OUTLINE;
    g.lineWidth = 1.9 * s;
    g.lineCap = 'round';
    g.stroke();
    return;
  }
  oval(g, x, y, 3.3 * s, 4.6 * s, '#ffffff');
  oval(g, x, y + 0.7 * s, 2.5 * s, 3.7 * s, iris);
  oval(g, x, y + 1.1 * s, 1.25 * s, 2.1 * s, '#241a30');
  dot(g, x - 0.9 * s, y - 1.3 * s, 1.05 * s, '#ffffff');
  dot(g, x + 1.1 * s, y + 2.2 * s, 0.55 * s, 'rgba(255,255,255,0.9)');
  g.beginPath();
  g.arc(x, y - 0.6 * s, 3.7 * s, Math.PI * 1.08, Math.PI * 1.94);
  g.strokeStyle = OUTLINE;
  g.lineWidth = 2.1 * s;
  g.lineCap = 'round';
  g.stroke();
}

function cheek(g, x, y, s) {
  oval(g, x, y, 3.6 * s, 1.9 * s, 'rgba(244,130,150,0.55)');
}

// Three steam/smoke puffs rising and fading on a loop.
function smoke(g, x, y, s, t, ph, color = '255,252,248') {
  for (let i = 0; i < 3; i++) {
    const f = (((t * 0.16 + ph * 0.13 + i / 3) % 1) + 1) % 1;
    const px = x + Math.sin(f * 5 + ph) * 5 * s + f * 9 * s;
    const py = y - f * 34 * s;
    const r = (3.4 + f * 6.5) * s;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.fillStyle = `rgba(${color},${0.5 * (1 - f)})`;
    g.fill();
    g.beginPath();
    g.arc(px + r * 0.55, py + r * 0.25, r * 0.7, 0, Math.PI * 2);
    g.fillStyle = `rgba(${color},${0.4 * (1 - f)})`;
    g.fill();
  }
}

const isBlink = (t, ph) => (t * 0.31 + ph * 0.17) % 1 < 0.035;

const HAIR_TONES = ['#5a3a2a', '#33283e', '#8a5a38', '#c96f4a', '#e3b778', '#6e4a7a', '#3e5e8a'];
const pickHair = (ph) => HAIR_TONES[Math.floor(ph * 10) % HAIR_TONES.length];

// ---------- sky ----------

function drawSun(g, el) {
  const { x, y, s, c, t, ph } = el;
  halo(g, x, y, 58 * s, c, 0.5 + 0.08 * Math.sin(t * 1.6 + ph));
  // slowly turning triangular rays, alternating lengths
  g.save();
  g.translate(x, y);
  g.rotate(t * 0.07 + ph);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const inner = 25 * s;
    const outer = (i % 2 ? 34 : 40) * s;
    tri(g,
      Math.cos(a - 0.13) * inner, Math.sin(a - 0.13) * inner,
      Math.cos(a + 0.13) * inner, Math.sin(a + 0.13) * inner,
      Math.cos(a) * outer, Math.sin(a) * outer,
      tone(c, 1.08));
  }
  g.restore();
  dot(g, x, y, 23 * s, c, 2.4 * s);
  g.save();
  g.beginPath();
  g.arc(x, y, 23 * s, 0, Math.PI * 2);
  g.clip();
  oval(g, x + 13 * s, y + 12 * s, 17 * s, 15 * s, celS(c));
  oval(g, x - 9 * s, y - 11 * s, 10 * s, 6.5 * s, 'rgba(255,255,255,0.5)', -0.5);
  g.restore();
  const blink = isBlink(t, ph);
  animeEye(g, x - 7.5 * s, y - 2 * s, s * 0.95, '#8a4a12', blink);
  animeEye(g, x + 7.5 * s, y - 2 * s, s * 0.95, '#8a4a12', blink);
  cheek(g, x - 13 * s, y + 5 * s, s);
  cheek(g, x + 13 * s, y + 5 * s, s);
  g.beginPath();
  g.arc(x, y + 4.5 * s, 5.5 * s, Math.PI * 0.15, Math.PI * 0.85);
  g.strokeStyle = OUTLINE;
  g.lineWidth = 2 * s;
  g.lineCap = 'round';
  g.stroke();
}

function drawMoon(g, el) {
  const { x, y, s, c, t, ph } = el;
  halo(g, x, y, 52 * s, c, 0.42 + 0.07 * Math.sin(t * 1.3 + ph));
  // crescent: outer arc minus an offset inner arc
  g.beginPath();
  g.arc(x, y, 25 * s, Math.PI * 0.42, Math.PI * 1.58, false);
  g.arc(x + 13 * s, y - 5 * s, 20.5 * s, Math.PI * 1.42, Math.PI * 0.58, true);
  g.closePath();
  g.fillStyle = c;
  g.fill();
  g.strokeStyle = OUTLINE;
  g.lineWidth = 2.2 * s;
  g.lineJoin = 'round';
  g.stroke();
  dot(g, x - 13 * s, y + 8 * s, 3.6 * s, tone(c, 0.84));
  dot(g, x - 7 * s, y - 12 * s, 2.7 * s, tone(c, 0.84));
  dot(g, x - 17 * s, y - 3 * s, 2.2 * s, tone(c, 0.88));
  // sleepy closed eye and a small smile
  g.beginPath();
  g.arc(x - 9 * s, y - 2 * s, 3.6 * s, Math.PI * 1.1, Math.PI * 1.9);
  g.strokeStyle = OUTLINE;
  g.lineWidth = 2 * s;
  g.lineCap = 'round';
  g.stroke();
  g.beginPath();
  g.arc(x - 6 * s, y + 6 * s, 3.4 * s, Math.PI * 0.2, Math.PI * 0.8);
  g.stroke();
  cheek(g, x - 14 * s, y + 4 * s, s * 0.9);
}

function drawCloud(g, el) {
  const { x, y, s, c } = el;
  const underTone = blend(c, '#a9bfe0', 0.55);
  const lobes = [[-26, 2, 16], [-8, -9, 21], [13, -12, 23], [30, -2, 15]];
  for (const [dx, dy, r] of lobes) dot(g, x + dx * s, y + dy * s, r * s, c);
  rbox(g, x - 42 * s, y - 4 * s, 84 * s, 15 * s, 7 * s, c);
  // flat shaded underside, clipped to the puff silhouette
  g.save();
  g.beginPath();
  for (const [dx, dy, r] of lobes) {
    g.moveTo(x + (dx + r) * s, y + dy * s);
    g.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
  }
  g.roundRect(x - 42 * s, y - 4 * s, 84 * s, 15 * s, 7 * s);
  g.clip();
  box(g, x - 46 * s, y + 3.5 * s, 92 * s, 12 * s, underTone);
  oval(g, x - 12 * s, y - 18 * s, 17 * s, 7 * s, 'rgba(255,255,255,0.75)', -0.25);
  g.restore();
  g.beginPath();
  g.moveTo(x - 40 * s, y + 9 * s);
  g.quadraticCurveTo(x, y + 14.5 * s, x + 40 * s, y + 9 * s);
  g.strokeStyle = 'rgba(120,140,180,0.55)';
  g.lineWidth = 2 * s;
  g.lineCap = 'round';
  g.stroke();
}

function drawBird(g, el) {
  const { x, y, s, c, t, ph } = el;
  const wingBeat = Math.sin(t * 7 + ph * 3);
  // far wing first, behind everything
  g.beginPath();
  g.moveTo(x - 1 * s, y - 2 * s);
  g.quadraticCurveTo(x - 9 * s, y - (9 + wingBeat * 5) * s, x - 17 * s, y - (7 + wingBeat * 7) * s);
  g.quadraticCurveTo(x - 8 * s, y - 1 * s, x + 1 * s, y + 1.5 * s);
  g.closePath();
  paintPath(g, tone(c, 0.88), 1.7 * s);
  shape(g, [[x - 6.5 * s, y + 0.5 * s], [x - 14.5 * s, y - 3 * s], [x - 13.5 * s, y + 3.6 * s]], tone(c, 0.8), 1.6 * s);
  oval(g, x, y + 1 * s, 8 * s, 5.2 * s, c, -0.12, 1.9 * s);
  oval(g, x + 1.6 * s, y + 3.2 * s, 5.6 * s, 3 * s, blend(c, '#ffffff', 0.72), -0.12);
  dot(g, x + 7.6 * s, y - 2.8 * s, 3.9 * s, tone(c, 1.05), 1.7 * s);
  tri(g, x + 11 * s, y - 3.8 * s, x + 16.5 * s, y - 2 * s, x + 11 * s, y - 0.8 * s, '#f2a03d', 1.3 * s);
  dot(g, x + 8.4 * s, y - 3.6 * s, 1.15 * s, '#241a30');
  dot(g, x + 8.85 * s, y - 4.05 * s, 0.45 * s, '#fff');
  cheek(g, x + 6.4 * s, y - 0.6 * s, s * 0.62);
  // near wing with a feather crease
  g.beginPath();
  g.moveTo(x + 1.5 * s, y - 2.5 * s);
  g.quadraticCurveTo(x - 5 * s, y - (11 + wingBeat * 6) * s, x - 13.5 * s, y - (9 + wingBeat * 8) * s);
  g.quadraticCurveTo(x - 5 * s, y - 2 * s, x + 2.5 * s, y + 1.5 * s);
  g.closePath();
  paintPath(g, tone(c, 1.08), 1.8 * s);
  g.beginPath();
  g.moveTo(x - 1 * s, y - 4 * s);
  g.quadraticCurveTo(x - 5.5 * s, y - (8.5 + wingBeat * 5) * s, x - 10.5 * s, y - (7.5 + wingBeat * 6.5) * s);
  g.strokeStyle = tone(c, 0.84);
  g.lineWidth = 1.6 * s;
  g.lineCap = 'round';
  g.stroke();
}

function drawStar(g, el) {
  const { x, y, s, c, t, ph } = el;
  const twinkle = 0.82 + 0.3 * (0.5 + 0.5 * Math.sin(t * 3.2 + ph * 4));
  const rs = s * twinkle;
  halo(g, x, y, 17 * rs, c, 0.35 * twinkle);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = (i % 2 === 0 ? 11 : 4.8) * rs;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  paintPath(g, c, 1.7 * rs);
  g.save();
  g.clip();
  shape(g, [[x, y - 11 * rs], [x + 11 * rs, y + 8 * rs], [x, y + 8 * rs]], celS(c));
  g.restore();
  dot(g, x - 2.6 * rs, y - 3.4 * rs, 1.5 * rs, 'rgba(255,255,255,0.85)');
}

// ---------- landscape ----------

function drawMountain(g, el) {
  const { x, y, s, c, c2 } = el;
  shape(g, [[x - 98 * s, y], [x - 34 * s, y - 66 * s], [x, y - 120 * s], [x + 40 * s, y - 62 * s], [x + 98 * s, y]], c, 2.4 * s);
  shape(g, [[x, y - 120 * s], [x + 40 * s, y - 62 * s], [x + 98 * s, y], [x + 16 * s, y]], celS(c));
  bend(g, x - 34 * s, y - 66 * s, x - 20 * s, y - 44 * s, x - 30 * s, y - 18 * s, tone(c, 0.86), 2.4 * s);
  bend(g, x + 40 * s, y - 62 * s, x + 30 * s, y - 40 * s, x + 42 * s, y - 16 * s, tone(c, 0.66), 2.4 * s);
  for (const [dx, dy] of [[-58, -34], [-44, -22], [-70, -18], [58, -28], [72, -16]]) {
    tri(g, x + (dx - 4) * s, y + dy * s, x + (dx + 4) * s, y + dy * s, x + dx * s, y + (dy - 10) * s, tone(c, 0.7));
  }
  const snowCap = [[-26, -88], [-13, -101], [0, -120], [14, -100], [26, -87], [14, -93], [4, -85], [-6, -95], [-15, -86]];
  shape(g, snowCap.map(([dx, dy]) => [x + dx * s, y + dy * s]), c2 || '#ffffff', 2 * s);
  shape(g, [[x, y - 120 * s], [x + 14 * s, y - 100 * s], [x + 26 * s, y - 87 * s], [x + 14 * s, y - 93 * s], [x + 4 * s, y - 85 * s], [x, y - 96 * s]],
    blend(c2 || '#ffffff', '#a9c6e8', 0.5));
}

function drawPine(g, el) {
  const { x, y, s, c, t, ph } = el;
  const sway = Math.sin(t * 1.15 + ph) * 1.6 * s;
  shape(g, [[x - 4.5 * s, y], [x - 2.5 * s, y - 20 * s], [x + 2.5 * s, y - 20 * s], [x + 4.5 * s, y]], '#7a4f30', 1.8 * s);
  const layers = [[27, -10, -46], [21, -34, -68], [14.5, -56, -90]];
  layers.forEach(([w, yb, yt], i) => {
    const tx = x + sway * (i + 1) * 0.55;
    const layerTone = i === 2 ? tone(c, 1.1) : i === 1 ? c : tone(c, 0.9);
    g.beginPath();
    g.moveTo(tx - w * s, y + yb * s);
    g.quadraticCurveTo(tx - w * 0.55 * s, y + (yb - 7) * s, tx - w * 0.34 * s, y + (yb - 15) * s);
    g.lineTo(tx, y + yt * s);
    g.lineTo(tx + w * 0.34 * s, y + (yb - 15) * s);
    g.quadraticCurveTo(tx + w * 0.55 * s, y + (yb - 7) * s, tx + w * s, y + yb * s);
    g.quadraticCurveTo(tx + w * 0.5 * s, y + (yb + 4.5) * s, tx, y + (yb + 1.5) * s);
    g.quadraticCurveTo(tx - w * 0.5 * s, y + (yb + 4.5) * s, tx - w * s, y + yb * s);
    g.closePath();
    paintPath(g, layerTone, 2.1 * s);
    g.save();
    g.clip();
    shape(g, [[tx, y + yt * s], [tx + w * s, y + yb * s], [tx + 2 * s, y + (yb + 4) * s]], celS(layerTone));
    g.restore();
    if (el.snow) {
      oval(g, tx - w * 0.42 * s, y + (yb - 3) * s, w * 0.34 * s, 3.6 * s, '#ffffff');
      oval(g, tx + w * 0.3 * s, y + (yb - 9) * s, w * 0.26 * s, 3 * s, '#eef6fd');
    }
  });
  if (el.snow) {
    tri(g, x + sway * 1.65 - 6.5 * s, y - 78 * s, x + sway * 1.65 + 6.5 * s, y - 78 * s, x + sway * 1.65, y - 90 * s, '#ffffff');
  }
  dot(g, x - 13 * s, y - 26 * s, 2.1 * s, '#a9713f');
  dot(g, x + 15 * s, y - 44 * s, 2.1 * s, '#a9713f');
}

function drawTree(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const sway = Math.sin(t * 1.05 + ph) * 2 * s;
  shape(g, [[x - 6 * s, y], [x - 3 * s, y - 36 * s], [x + 3 * s, y - 36 * s], [x + 6 * s, y]], '#7a4f30', 2 * s);
  bend(g, x - 1 * s, y - 8 * s, x - 3 * s, y - 20 * s, x - 1.5 * s, y - 32 * s, '#5e3b22', 1.8 * s);
  seg(g, x, y - 28 * s, x - 17 * s + sway, y - 44 * s, '#7a4f30', 5 * s);
  seg(g, x, y - 30 * s, x + 16 * s + sway, y - 46 * s, '#7a4f30', 5 * s);
  const fruitTone = c2 || '#e4574d';
  const canopy = [[-21, -52, 19], [21, -52, 19], [-11, -68, 20], [12, -69, 19], [0, -58, 22]];
  for (const [dx, dy, r] of canopy) {
    const cxp = x + dx * s + sway;
    const cyp = y + dy * s;
    dot(g, cxp, cyp, r * s, c, 2.2 * s);
    g.save();
    g.beginPath();
    g.arc(cxp, cyp, r * s, 0, Math.PI * 2);
    g.clip();
    oval(g, cxp + r * 0.45 * s, cyp + r * 0.55 * s, r * 0.85 * s, r * 0.62 * s, celS(c));
    oval(g, cxp - r * 0.38 * s, cyp - r * 0.45 * s, r * 0.42 * s, r * 0.26 * s, celL(c), -0.5);
    g.restore();
  }
  g.strokeStyle = tone(c, 0.82);
  g.lineWidth = 1.7 * s;
  g.lineCap = 'round';
  for (const [dx, dy] of [[-26, -58], [-6, -76], [16, -60], [26, -46], [-14, -44], [4, -50]]) {
    g.beginPath();
    g.arc(x + dx * s + sway, y + dy * s, 3.4 * s, Math.PI * 0.15, Math.PI * 0.75);
    g.stroke();
  }
  for (const [dx, dy] of [[-24, -46], [-8, -64], [14, -72], [24, -54], [2, -44], [-16, -74]]) {
    dot(g, x + dx * s + sway, y + dy * s, 3.4 * s, fruitTone, 1.5 * s);
    dot(g, x + (dx - 1.1) * s + sway, y + (dy - 1.2) * s, 1.1 * s, 'rgba(255,255,255,0.85)');
  }
  // a single leaf drifts down on a loop
  const f = (((t * 0.09 + ph * 0.21) % 1) + 1) % 1;
  const lx = x + (18 + f * 34) * s + Math.sin(f * 9 + ph) * 6 * s;
  const ly = y + (-62 + f * 58) * s;
  g.save();
  g.translate(lx, ly);
  g.rotate(f * 7 + ph);
  oval(g, 0, 0, 4.6 * s, 2.4 * s, tone(c, 1.14), 0, 1.2 * s);
  g.restore();
}

function drawBush(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const sway = Math.sin(t * 1.3 + ph) * 1.2 * s;
  for (const [dx, dy, r] of [[-16, -10, 13.5], [16, -10, 13.5], [0, -17, 16.5]]) {
    const cxp = x + dx * s + sway;
    const cyp = y + dy * s;
    dot(g, cxp, cyp, r * s, c, 2.1 * s);
    g.save();
    g.beginPath();
    g.arc(cxp, cyp, r * s, 0, Math.PI * 2);
    g.clip();
    oval(g, cxp + r * 0.4 * s, cyp + r * 0.55 * s, r * 0.85 * s, r * 0.6 * s, celS(c));
    oval(g, cxp - r * 0.4 * s, cyp - r * 0.42 * s, r * 0.4 * s, r * 0.24 * s, celL(c), -0.5);
    g.restore();
  }
  const berryTone = c2 || '#f6c453';
  for (const [dx, dy] of [[-12, -20], [9, -13], [1, -27], [-4, -9], [17, -22]]) {
    dot(g, x + dx * s + sway, y + dy * s, 2.9 * s, berryTone, 1.3 * s);
    dot(g, x + (dx - 0.9) * s + sway, y + (dy - 1) * s, 0.9 * s, 'rgba(255,255,255,0.9)');
  }
}

function drawFlower(g, el) {
  const { x, y, s, c, t, ph } = el;
  const sway = Math.sin(t * 1.8 + ph * 2) * 2.6 * s;
  bend(g, x, y, x + sway * 0.3, y - 9 * s, x + sway, y - 17 * s, '#3e7d44', 2.6 * s);
  oval(g, x - 5.5 * s, y - 7 * s, 5.4 * s, 2.5 * s, '#4c9953', -0.6, 1.4 * s);
  oval(g, x + 5.5 * s, y - 10 * s, 5 * s, 2.3 * s, '#57a75e', 0.55, 1.4 * s);
  const hx = x + sway;
  const hy = y - 21 * s;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2 + Math.sin(t * 1.8 + ph * 2) * 0.06;
    const px = hx + Math.cos(a) * 6.4 * s;
    const py = hy + Math.sin(a) * 6.4 * s;
    oval(g, px, py, 5.2 * s, 4 * s, i % 2 ? tone(c, 0.92) : c, a, 1.6 * s);
    oval(g, px - 1.4 * s, py - 1.6 * s, 2.2 * s, 1.4 * s, celL(c), a - 0.4);
  }
  dot(g, hx, hy, 4.3 * s, '#f6c453', 1.6 * s);
  dot(g, hx - 1.4 * s, hy - 1.2 * s, 0.9 * s, '#c98a2d');
  dot(g, hx + 1.5 * s, hy + 0.8 * s, 0.9 * s, '#c98a2d');
  dot(g, hx + 0.2 * s, hy + 2 * s, 0.8 * s, '#c98a2d');
}

// ---------- buildings & boats ----------

function drawHouse(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  rbox(g, x + 15 * s, y - 84 * s, 12 * s, 24 * s, 2 * s, tone(c, 0.72), 2 * s);
  box(g, x + 13.5 * s, y - 87 * s, 15 * s, 5 * s, tone(c, 0.6));
  smoke(g, x + 21 * s, y - 90 * s, s, t, ph);
  // walls: side shadow plus a stone footing strip
  rbox(g, x - 34 * s, y - 52 * s, 68 * s, 52 * s, 3 * s, c, 2.4 * s);
  g.save();
  g.beginPath();
  g.roundRect(x - 34 * s, y - 52 * s, 68 * s, 52 * s, 3 * s);
  g.clip();
  box(g, x + 17 * s, y - 52 * s, 17 * s, 52 * s, celS(c));
  box(g, x - 34 * s, y - 9 * s, 68 * s, 9 * s, tone(c, 0.8));
  g.strokeStyle = tone(c, 0.68);
  g.lineWidth = 1.5 * s;
  for (const dx of [-22, -6, 10, 26]) seg(g, x + dx * s, y - 9 * s, x + dx * s, y, tone(c, 0.68), 1.5 * s);
  g.restore();
  // roof with rows of tile arcs
  shape(g, [[x - 43 * s, y - 49 * s], [x, y - 88 * s], [x + 43 * s, y - 49 * s], [x + 36 * s, y - 44 * s], [x - 36 * s, y - 44 * s]], c2, 2.4 * s);
  g.save();
  g.beginPath();
  g.moveTo(x - 43 * s, y - 49 * s);
  g.lineTo(x, y - 88 * s);
  g.lineTo(x + 43 * s, y - 49 * s);
  g.lineTo(x + 36 * s, y - 44 * s);
  g.lineTo(x - 36 * s, y - 44 * s);
  g.closePath();
  g.clip();
  shape(g, [[x, y - 88 * s], [x + 43 * s, y - 49 * s], [x + 36 * s, y - 44 * s], [x, y - 44 * s]], celS(c2));
  g.strokeStyle = tone(c2, 0.82);
  g.lineWidth = 1.8 * s;
  for (let i = 1; i <= 3; i++) {
    const yy = y - (88 - i * 10.5) * s;
    const half = i * 10.5 * s;
    g.beginPath();
    g.moveTo(x - half, yy);
    g.lineTo(x + half, yy);
    g.stroke();
    for (let dx = -half + 7 * s; dx < half; dx += 13 * s) {
      g.beginPath();
      g.arc(x + dx, yy, 5.5 * s, 0, Math.PI);
      g.stroke();
    }
  }
  g.restore();
  seg(g, x - 4 * s, y - 87 * s, x + 4 * s, y - 87 * s, celL(c2), 3.4 * s);
  dot(g, x, y - 63 * s, 6.4 * s, '#ffe9a8', 2.2 * s);
  seg(g, x - 6 * s, y - 63 * s, x + 6 * s, y - 63 * s, tone(c, 0.65), 1.8 * s);
  seg(g, x, y - 69 * s, x, y - 57 * s, tone(c, 0.65), 1.8 * s);
  for (const dx of [-27, 13]) {
    rbox(g, x + dx * s, y - 43 * s, 15 * s, 16 * s, 2.5 * s, '#ffe9a8', 2.2 * s);
    shape(g, [[x + (dx + 2) * s, y - 27 * s], [x + (dx + 8) * s, y - 43 * s], [x + (dx + 12) * s, y - 43 * s], [x + (dx + 6) * s, y - 27 * s]],
      'rgba(255,255,255,0.55)');
    seg(g, x + (dx + 7.5) * s, y - 43 * s, x + (dx + 7.5) * s, y - 27 * s, tone(c, 0.65), 1.8 * s);
    rbox(g, x + (dx - 1.5) * s, y - 27 * s, 18 * s, 5.5 * s, 2 * s, '#8a5a38', 1.6 * s);
    dot(g, x + (dx + 2.5) * s, y - 28.5 * s, 2.6 * s, '#e88ca0');
    dot(g, x + (dx + 8) * s, y - 29.5 * s, 2.6 * s, '#e4574d');
    dot(g, x + (dx + 13) * s, y - 28.5 * s, 2.6 * s, '#f6c453');
  }
  // arched front door
  rbox(g, x - 8.5 * s, y - 35 * s, 17 * s, 35 * s, 8 * s, tone(c2, 0.82), 2.2 * s);
  g.save();
  g.beginPath();
  g.roundRect(x - 8.5 * s, y - 35 * s, 17 * s, 35 * s, 8 * s);
  g.clip();
  box(g, x + 2 * s, y - 35 * s, 7 * s, 35 * s, celS(tone(c2, 0.82)));
  seg(g, x - 3 * s, y - 33 * s, x - 3 * s, y - 2 * s, tone(c2, 0.66), 1.6 * s);
  g.restore();
  dot(g, x + 4.6 * s, y - 17 * s, 2 * s, '#f6c453', 1.2 * s);
  oval(g, x, y - 1.5 * s, 13 * s, 3 * s, tone(c, 0.78));
}

function drawShop(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  rbox(g, x - 40 * s, y - 78 * s, 80 * s, 78 * s, 3 * s, c, 2.4 * s);
  g.save();
  g.beginPath();
  g.roundRect(x - 40 * s, y - 78 * s, 80 * s, 78 * s, 3 * s);
  g.clip();
  box(g, x + 22 * s, y - 78 * s, 18 * s, 78 * s, celS(c));
  g.strokeStyle = tone(c, 0.88);
  g.lineWidth = 1.4 * s;
  for (const yy of [-70, -58, -20, -9]) seg(g, x - 40 * s, y + yy * s, x + 40 * s, y + yy * s, tone(c, 0.88), 1.4 * s);
  g.restore();
  // signboard with optional lettering
  rbox(g, x - 45 * s, y - 90 * s, 90 * s, 15 * s, 4 * s, tone(c, 0.78), 2.2 * s);
  box(g, x - 45 * s, y - 90 * s, 90 * s, 4.5 * s, celL(tone(c, 0.78)));
  if (el.text) {
    g.fillStyle = '#3a2a1c';
    g.font = `bold ${13.5 * s}px Georgia, serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(el.text, x, y - 82 * s);
  }
  // striped awning, scalloped edge, slight breathing lift
  const lift = Math.sin(t * 1.6 + ph) * 1.1 * s;
  for (let i = 0; i < 6; i++) {
    const ax = x - 43 * s + i * 14.4 * s;
    const stripeTone = i % 2 ? '#fdf6e3' : c2;
    shape(g, [[ax, y - 63 * s], [ax + 14.4 * s, y - 63 * s], [ax + 11.5 * s, y - 47 * s + lift], [ax + 3 * s, y - 47 * s + lift]],
      stripeTone, 1.7 * s);
    g.save();
    g.beginPath();
    g.moveTo(ax, y - 63 * s);
    g.lineTo(ax + 14.4 * s, y - 63 * s);
    g.lineTo(ax + 11.5 * s, y - 47 * s + lift);
    g.lineTo(ax + 3 * s, y - 47 * s + lift);
    g.closePath();
    g.clip();
    box(g, ax + 8.5 * s, y - 64 * s, 6 * s, 19 * s, celS(stripeTone));
    g.restore();
    dot(g, ax + 7.2 * s, y - 47 * s + lift, 4.6 * s, stripeTone, 1.6 * s);
  }
  // display window: shelf of goods behind glass shine
  rbox(g, x - 35 * s, y - 41 * s, 31 * s, 28 * s, 3 * s, '#cfeaf2', 2.2 * s);
  g.save();
  g.beginPath();
  g.roundRect(x - 35 * s, y - 41 * s, 31 * s, 28 * s, 3 * s);
  g.clip();
  box(g, x - 35 * s, y - 24 * s, 31 * s, 3 * s, tone(c, 0.7));
  dot(g, x - 27 * s, y - 29 * s, 4.4 * s, '#e4574d');
  dot(g, x - 18 * s, y - 29.5 * s, 4.4 * s, '#f2a03d');
  dot(g, x - 10 * s, y - 29 * s, 4.4 * s, '#57a75e');
  rbox(g, x - 30 * s, y - 21 * s, 9 * s, 8 * s, 1.5 * s, '#f6c453');
  rbox(g, x - 17 * s, y - 21 * s, 9 * s, 8 * s, 1.5 * s, '#e88ca0');
  shape(g, [[x - 33 * s, y - 13 * s], [x - 22 * s, y - 41 * s], [x - 15 * s, y - 41 * s], [x - 26 * s, y - 13 * s]],
    'rgba(255,255,255,0.5)');
  g.restore();
  rbox(g, x + 10 * s, y - 41 * s, 21 * s, 41 * s, 3.5 * s, tone(c2, 0.78), 2.2 * s);
  rbox(g, x + 14 * s, y - 37 * s, 13 * s, 15 * s, 2.5 * s, '#ffe9a8', 1.8 * s);
  dot(g, x + 26.5 * s, y - 18 * s, 2 * s, '#f6c453', 1.2 * s);
  // lantern hanging by the door, swinging
  const sway = Math.sin(t * 1.9 + ph) * 0.14;
  g.save();
  g.translate(x + 36 * s, y - 62 * s);
  g.rotate(sway);
  seg(g, 0, 0, 0, 7 * s, OUTLINE, 1.8 * s);
  halo(g, 0, 15 * s, 17 * s, '#ffd76e', 0.45);
  oval(g, 0, 15 * s, 6.4 * s, 8 * s, '#ffd76e', 0, 1.8 * s);
  oval(g, -2 * s, 12.5 * s, 2 * s, 3.4 * s, 'rgba(255,255,255,0.8)');
  g.restore();
  dot(g, x - 27 * s, y - 68 * s, 5 * s, '#ffe9a8', 1.8 * s);
  dot(g, x + 27 * s, y - 68 * s, 5 * s, '#ffe9a8', 1.8 * s);
}

function drawLighthouse(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  oval(g, x - 17 * s, y - 3 * s, 15 * s, 6.5 * s, '#8d93a8', 0, 1.8 * s);
  oval(g, x + 16 * s, y - 2.5 * s, 13 * s, 5.5 * s, '#7d84a0', 0, 1.8 * s);
  oval(g, x - 20 * s, y - 6 * s, 7 * s, 3.4 * s, '#a7adc2');
  const tower = [[x - 20 * s, y], [x - 13 * s, y - 118 * s], [x + 13 * s, y - 118 * s], [x + 20 * s, y]];
  shape(g, tower, c, 2.4 * s);
  g.save();
  g.beginPath();
  g.moveTo(tower[0][0], tower[0][1]);
  for (const p of tower.slice(1)) g.lineTo(p[0], p[1]);
  g.closePath();
  g.clip();
  box(g, x - 22 * s, y - 40 * s, 44 * s, 21 * s, c2);
  box(g, x - 22 * s, y - 80 * s, 44 * s, 21 * s, c2);
  box(g, x - 22 * s, y - 114 * s, 44 * s, 13 * s, c2);
  box(g, x + 5 * s, y - 118 * s, 17 * s, 118 * s, 'rgba(55,50,94,0.28)');
  box(g, x - 19 * s, y - 118 * s, 6 * s, 118 * s, 'rgba(255,255,255,0.4)');
  g.restore();
  rbox(g, x - 17 * s, y - 127 * s, 34 * s, 9 * s, 2.5 * s, '#3a3f52', 2 * s);
  g.strokeStyle = '#3a3f52';
  g.lineWidth = 1.8 * s;
  for (let dx = -15; dx <= 15; dx += 5) seg(g, x + dx * s, y - 127 * s, x + dx * s, y - 134 * s, '#3a3f52', 1.8 * s);
  seg(g, x - 16 * s, y - 134 * s, x + 16 * s, y - 134 * s, '#3a3f52', 2 * s);
  halo(g, x, y - 143 * s, 34 * s, '#ffd76e', 0.4 + 0.14 * Math.sin(t * 1.8 + ph));
  rbox(g, x - 11.5 * s, y - 152 * s, 23 * s, 18 * s, 3 * s, '#ffe9a8', 2.2 * s);
  dot(g, x, y - 143 * s, 5.4 * s, '#fff7cf');
  seg(g, x - 11.5 * s, y - 143 * s, x + 11.5 * s, y - 143 * s, '#3a3f52', 1.8 * s);
  shape(g, [[x - 15.5 * s, y - 151 * s], [x + 15.5 * s, y - 151 * s], [x, y - 168 * s]], c2, 2.2 * s);
  shape(g, [[x, y - 168 * s], [x + 15.5 * s, y - 151 * s], [x, y - 151 * s]], celS(c2));
  dot(g, x, y - 169 * s, 2.8 * s, '#f6c453', 1.4 * s);
  rbox(g, x - 6.5 * s, y - 27 * s, 13 * s, 27 * s, 6 * s, '#3a3f52', 2 * s);
  dot(g, x + 3.4 * s, y - 13 * s, 1.8 * s, '#f6c453');
  rbox(g, x - 4.5 * s, y - 68 * s, 9 * s, 12 * s, 3 * s, '#3a3f52', 1.8 * s);
  dot(g, x, y - 64 * s, 2.2 * s, '#ffe9a8');
}

function drawSailboat(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  g.save();
  g.globalAlpha = 0.3;
  oval(g, x, y + 5 * s, 30 * s, 4.5 * s, tone(c2, 0.9));
  g.restore();
  shape(g, [[x - 35 * s, y - 15 * s], [x + 35 * s, y - 15 * s], [x + 24 * s, y + 1 * s], [x - 24 * s, y + 1 * s]], c, 2.4 * s);
  g.save();
  g.beginPath();
  g.moveTo(x - 35 * s, y - 15 * s);
  g.lineTo(x + 35 * s, y - 15 * s);
  g.lineTo(x + 24 * s, y + 1 * s);
  g.lineTo(x - 24 * s, y + 1 * s);
  g.closePath();
  g.clip();
  box(g, x + 8 * s, y - 16 * s, 28 * s, 18 * s, celS(c));
  box(g, x - 36 * s, y - 19 * s, 72 * s, 5.5 * s, tone(c, 0.78));
  g.restore();
  seg(g, x, y - 16 * s, x, y - 80 * s, '#6b4630', 3.6 * s);
  const billow = (6 + Math.sin(t * 1.5 + ph) * 2.2) * s;
  g.beginPath();
  g.moveTo(x + 3 * s, y - 78 * s);
  g.quadraticCurveTo(x + 24 * s + billow, y - 50 * s, x + 31 * s, y - 20 * s);
  g.lineTo(x + 3 * s, y - 20 * s);
  g.closePath();
  paintPath(g, c2, 2.2 * s);
  g.save();
  g.clip();
  shape(g, [[x + 18 * s, y - 78 * s], [x + 34 * s, y - 20 * s], [x + 18 * s, y - 20 * s]], celS(c2));
  g.restore();
  g.beginPath();
  g.moveTo(x - 3 * s, y - 71 * s);
  g.quadraticCurveTo(x - 18 * s - billow * 0.7, y - 46 * s, x - 25 * s, y - 20 * s);
  g.lineTo(x - 3 * s, y - 20 * s);
  g.closePath();
  paintPath(g, tone(c2, 0.94), 2.2 * s);
  const flutter = Math.sin(t * 6 + ph * 2) * 2.4 * s;
  shape(g, [[x, y - 80 * s], [x + 15 * s, y - 76.5 * s + flutter], [x, y - 71 * s]], '#e4574d', 1.6 * s);
  for (const dx of [-13, 1, 15]) {
    dot(g, x + dx * s, y - 8 * s, 3.6 * s, '#fdf6e3', 1.7 * s);
    dot(g, x + (dx - 1) * s, y - 9.2 * s, 1.1 * s, '#bfe3ea');
  }
  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineWidth = 2.2 * s;
  g.lineCap = 'round';
  for (const [dx, w] of [[-30, 13], [22, 15]]) {
    g.beginPath();
    g.arc(x + dx * s, y + 3.5 * s, w * s * 0.5, Math.PI * 1.08, Math.PI * 1.72);
    g.stroke();
  }
}

function drawBoat(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  g.save();
  g.globalAlpha = 0.3;
  oval(g, x, y + 5 * s, 32 * s, 4.5 * s, tone(c, 0.95));
  g.restore();
  shape(g, [[x - 39 * s, y - 17 * s], [x + 39 * s, y - 17 * s], [x + 27 * s, y + 1 * s], [x - 27 * s, y + 1 * s]], c, 2.4 * s);
  g.save();
  g.beginPath();
  g.moveTo(x - 39 * s, y - 17 * s);
  g.lineTo(x + 39 * s, y - 17 * s);
  g.lineTo(x + 27 * s, y + 1 * s);
  g.lineTo(x - 27 * s, y + 1 * s);
  g.closePath();
  g.clip();
  box(g, x + 10 * s, y - 18 * s, 30 * s, 20 * s, celS(c));
  box(g, x - 40 * s, y - 20.5 * s, 80 * s, 5 * s, celL(c));
  g.restore();
  rbox(g, x - 17 * s, y - 36 * s, 31 * s, 19 * s, 3 * s, c2, 2.2 * s);
  g.save();
  g.beginPath();
  g.roundRect(x - 17 * s, y - 36 * s, 31 * s, 19 * s, 3 * s);
  g.clip();
  box(g, x + 5 * s, y - 36 * s, 9 * s, 19 * s, celS(c2));
  g.restore();
  shape(g, [[x - 20 * s, y - 35 * s], [x + 17 * s, y - 35 * s], [x - 1 * s, y - 48 * s]], tone(c2, 0.8), 2.2 * s);
  shape(g, [[x - 1 * s, y - 48 * s], [x + 17 * s, y - 35 * s], [x - 1 * s, y - 35 * s]], celS(tone(c2, 0.8)));
  for (const dx of [-12, 2]) {
    rbox(g, x + dx * s, y - 32 * s, 9.5 * s, 9.5 * s, 2 * s, '#ffe9a8', 1.9 * s);
    shape(g, [[x + (dx + 1) * s, y - 22.5 * s], [x + (dx + 5.5) * s, y - 32 * s], [x + (dx + 8) * s, y - 32 * s], [x + (dx + 3.5) * s, y - 22.5 * s]],
      'rgba(255,255,255,0.55)');
  }
  rbox(g, x + 20 * s, y - 42 * s, 8 * s, 25 * s, 2 * s, tone(c, 0.74), 2 * s);
  box(g, x + 20 * s, y - 42 * s, 8 * s, 5 * s, '#3a3f52');
  smoke(g, x + 24 * s, y - 45 * s, s * 0.9, t, ph);
  dot(g, x - 24 * s, y - 9 * s, 3.4 * s, '#fdf6e3', 1.6 * s);
  dot(g, x + 24 * s, y - 9 * s, 3.4 * s, '#fdf6e3', 1.6 * s);
  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineWidth = 2.2 * s;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(x - 34 * s, y + 3.5 * s, 7 * s, Math.PI * 1.08, Math.PI * 1.72);
  g.stroke();
  g.beginPath();
  g.arc(x + 30 * s, y + 3.5 * s, 8 * s, Math.PI * 1.08, Math.PI * 1.72);
  g.stroke();
}

// ---------- people & animals ----------

function drawPerson(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const skin = el.skin || '#ffd9b8';
  const hair = pickHair(ph);
  const bob = Math.sin(t * 2.1 + ph) * 0.9 * s;
  const waving = Math.floor(ph * 10) % 2 === 0;
  seg(g, x - 4.5 * s, y - 20 * s, x - 6.5 * s, y - 3 * s, tone(c2, 0.86), 6.4 * s);
  seg(g, x + 4.5 * s, y - 20 * s, x + 7.5 * s, y - 3 * s, tone(c2, 0.78), 6.4 * s);
  oval(g, x - 7.5 * s, y - 2 * s, 5.4 * s, 3 * s, '#4a3626', 0, 1.5 * s);
  oval(g, x + 8.5 * s, y - 2 * s, 5.4 * s, 3 * s, '#4a3626', 0, 1.5 * s);
  const by = y + bob;
  const swing = Math.sin(t * 2.1 + ph) * 2 * s;
  seg(g, x - 8 * s, by - 40 * s, x - 15 * s, by - 25 * s + swing, celS(c), 6 * s);
  dot(g, x - 15.5 * s, by - 24 * s + swing, 3.4 * s, skin, 1.4 * s);
  rbox(g, x - 10 * s, by - 45 * s, 20 * s, 27 * s, 7 * s, c, 2.3 * s);
  g.save();
  g.beginPath();
  g.roundRect(x - 10 * s, by - 45 * s, 20 * s, 27 * s, 7 * s);
  g.clip();
  box(g, x + 3.5 * s, by - 45 * s, 7 * s, 27 * s, celS(c));
  box(g, x - 10 * s, by - 23 * s, 20 * s, 4.6 * s, tone(c2, 0.8));
  g.restore();
  shape(g, [[x - 5.5 * s, by - 45 * s], [x + 5.5 * s, by - 45 * s], [x, by - 38.5 * s]], '#fdf6e3', 1.6 * s);
  dot(g, x, by - 34 * s, 1.5 * s, tone(c, 0.65));
  dot(g, x, by - 28.5 * s, 1.5 * s, tone(c, 0.65));
  rbox(g, x - 3 * s, by - 23.4 * s, 6 * s, 5.4 * s, 1.4 * s, '#f6c453', 1.4 * s);
  if (waving) {
    const wa = Math.sin(t * 5.2 + ph) * 4.5 * s;
    seg(g, x + 8 * s, by - 41 * s, x + 16 * s, by - 54 * s, c, 6 * s);
    seg(g, x + 16 * s, by - 54 * s, x + 19 * s + wa, by - 64 * s, skin, 4.6 * s);
    dot(g, x + 19.5 * s + wa, by - 65 * s, 3.6 * s, skin, 1.4 * s);
  } else {
    seg(g, x + 8 * s, by - 40 * s, x + 15.5 * s, by - 26 * s - swing, c, 6 * s);
    dot(g, x + 16 * s, by - 25 * s - swing, 3.4 * s, skin, 1.4 * s);
  }
  const hy = by - 57 * s;
  dot(g, x, hy, 12.5 * s, skin, 2.3 * s);
  g.save();
  g.beginPath();
  g.arc(x, hy, 12.5 * s, 0, Math.PI * 2);
  g.clip();
  oval(g, x + 9 * s, hy + 7 * s, 8 * s, 9 * s, blend(skin, '#e8a87c', 0.45));
  g.restore();
  for (const side of [-1, 1]) {
    shape(g, [
      [x + side * 12 * s, hy - 6 * s], [x + side * 14.5 * s, hy + 3 * s],
      [x + side * 11 * s, hy + 1 * s], [x + side * 13 * s, hy + 10 * s],
      [x + side * 9.5 * s, hy + 6 * s], [x + side * 10.5 * s, hy - 3 * s],
    ], hair, 1.7 * s);
  }
  for (const dx of [-8, -3, 2.5, 8]) {
    shape(g, [[x + (dx - 3) * s, hy - 9.5 * s], [x + (dx + 3) * s, hy - 9.5 * s], [x + dx * s, hy - 3.5 * s]], hair);
  }
  const blink = isBlink(t, ph);
  animeEye(g, x - 4.8 * s, hy + 1 * s, s * 1.05, '#4a3a6e', blink);
  animeEye(g, x + 4.8 * s, hy + 1 * s, s * 1.05, '#4a3a6e', blink);
  bend(g, x - 8 * s, hy - 5.5 * s, x - 4.8 * s, hy - 7.4 * s, x - 1.8 * s, hy - 5.8 * s, hair, 1.7 * s);
  bend(g, x + 1.8 * s, hy - 5.8 * s, x + 4.8 * s, hy - 7.4 * s, x + 8 * s, hy - 5.5 * s, hair, 1.7 * s);
  seg(g, x + 0.6 * s, hy + 4.6 * s, x - 0.4 * s, hy + 6.4 * s, blend(skin, '#c98a5e', 0.7), 1.5 * s);
  g.beginPath();
  g.arc(x, hy + 7.4 * s, 3.4 * s, Math.PI * 0.18, Math.PI * 0.82);
  g.strokeStyle = '#a8543f';
  g.lineWidth = 1.9 * s;
  g.lineCap = 'round';
  g.stroke();
  cheek(g, x - 8.6 * s, hy + 5.6 * s, s * 1.05);
  cheek(g, x + 8.6 * s, hy + 5.6 * s, s * 1.05);
  // hat dome, band and brim
  g.beginPath();
  g.arc(x, hy - 8.5 * s, 10.5 * s, Math.PI, 0);
  g.closePath();
  paintPath(g, c2, 2.2 * s);
  g.save();
  g.beginPath();
  g.arc(x, hy - 8.5 * s, 10.5 * s, Math.PI, 0);
  g.closePath();
  g.clip();
  box(g, x + 3 * s, hy - 20 * s, 8 * s, 12 * s, celS(c2));
  box(g, x - 11 * s, hy - 12.5 * s, 22 * s, 4 * s, tone(c2, 0.72));
  oval(g, x - 4.5 * s, hy - 15.5 * s, 4.6 * s, 2.6 * s, celL(c2), -0.5);
  g.restore();
  oval(g, x, hy - 8.5 * s, 15.5 * s, 4.2 * s, tone(c2, 0.92), 0, 2.1 * s);
  oval(g, x + 6 * s, hy - 7.6 * s, 9 * s, 2.6 * s, celS(tone(c2, 0.92)));
}

function drawCat(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const wag = Math.sin(t * 3.4 + ph * 2) * 0.35;
  g.save();
  g.translate(x - 15 * s, y - 11 * s);
  g.rotate(wag);
  g.beginPath();
  g.arc(-4 * s, -6 * s, 11 * s, Math.PI * 0.75, Math.PI * 1.95);
  g.strokeStyle = c;
  g.lineWidth = 5.4 * s;
  g.lineCap = 'round';
  g.stroke();
  g.beginPath();
  g.arc(-4 * s, -6 * s, 11 * s, Math.PI * 1.62, Math.PI * 1.95);
  g.strokeStyle = tone(c, 0.78);
  g.lineWidth = 5.4 * s;
  g.stroke();
  g.restore();
  oval(g, x, y - 10 * s, 16.5 * s, 10.5 * s, c, 0, 2.2 * s);
  g.save();
  g.beginPath();
  g.ellipse(x, y - 10 * s, 16.5 * s, 10.5 * s, 0, 0, Math.PI * 2);
  g.clip();
  oval(g, x + 9 * s, y - 4 * s, 12 * s, 8 * s, celS(c));
  oval(g, x - 2 * s, y - 6.5 * s, 9 * s, 5.5 * s, celL(c));
  g.restore();
  g.strokeStyle = tone(c, 0.76);
  g.lineWidth = 2.8 * s;
  g.lineCap = 'round';
  for (const dx of [-7, 0, 7]) {
    g.beginPath();
    g.arc(x + dx * s, y - 15 * s, 4.6 * s, Math.PI * 1.15, Math.PI * 1.85);
    g.stroke();
  }
  seg(g, x - 9 * s, y - 5 * s, x - 9 * s, y - 1 * s, c, 5.4 * s);
  seg(g, x + 9 * s, y - 5 * s, x + 9 * s, y - 1 * s, tone(c, 0.92), 5.4 * s);
  oval(g, x - 9 * s, y - 1.4 * s, 4.4 * s, 2.4 * s, celL(c));
  oval(g, x + 9 * s, y - 1.4 * s, 4.4 * s, 2.4 * s, celL(c));
  const hx = x + 15 * s;
  const hy = y - 20 * s + Math.sin(t * 2.3 + ph) * 0.8 * s;
  tri(g, hx - 8 * s, hy - 5 * s, hx - 6 * s, hy - 15 * s, hx - 1 * s, hy - 8 * s, c, 2 * s);
  tri(g, hx + 2 * s, hy - 8 * s, hx + 7 * s, hy - 15 * s, hx + 9 * s, hy - 4 * s, c, 2 * s);
  tri(g, hx - 6.2 * s, hy - 7 * s, hx - 5.2 * s, hy - 12.4 * s, hx - 2.2 * s, hy - 8 * s, '#f2a7b8');
  tri(g, hx + 4 * s, hy - 8 * s, hx + 6.6 * s, hy - 12.4 * s, hx + 7.4 * s, hy - 6 * s, '#f2a7b8');
  dot(g, hx, hy, 10 * s, c, 2.2 * s);
  g.save();
  g.beginPath();
  g.arc(hx, hy, 10 * s, 0, Math.PI * 2);
  g.clip();
  oval(g, hx + 7 * s, hy + 5 * s, 7 * s, 7 * s, celS(c));
  oval(g, hx, hy + 6.5 * s, 6.4 * s, 4.6 * s, celL(c));
  g.restore();
  const blink = isBlink(t, ph + 0.4);
  animeEye(g, hx - 3.8 * s, hy - 1 * s, s * 0.92, '#2e7d52', blink);
  animeEye(g, hx + 3.8 * s, hy - 1 * s, s * 0.92, '#2e7d52', blink);
  tri(g, hx - 1.8 * s, hy + 3.4 * s, hx + 1.8 * s, hy + 3.4 * s, hx, hy + 5.6 * s, c2 || '#e88ca0');
  g.beginPath();
  g.arc(hx - 2 * s, hy + 5.4 * s, 2.1 * s, Math.PI * 0.1, Math.PI * 0.9);
  g.strokeStyle = OUTLINE;
  g.lineWidth = 1.5 * s;
  g.stroke();
  g.beginPath();
  g.arc(hx + 2 * s, hy + 5.4 * s, 2.1 * s, Math.PI * 0.1, Math.PI * 0.9);
  g.stroke();
  cheek(g, hx - 7.4 * s, hy + 3.6 * s, s * 0.85);
  cheek(g, hx + 7.4 * s, hy + 3.6 * s, s * 0.85);
  g.strokeStyle = 'rgba(70,55,80,0.65)';
  g.lineWidth = 1.3 * s;
  g.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (const dy of [2.6, 5]) {
      seg(g, hx + side * 6.5 * s, hy + dy * s, hx + side * 13.5 * s, hy + (dy - 1.2) * s, 'rgba(70,55,80,0.65)', 1.3 * s);
    }
  }
}

function drawDog(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const wag = Math.sin(t * 6.5 + ph * 2) * 0.4;
  g.save();
  g.translate(x - 18 * s, y - 18 * s);
  g.rotate(-0.5 + wag);
  seg(g, 0, 0, -11 * s, -8 * s, c, 5.4 * s);
  dot(g, -11.5 * s, -8.5 * s, 3.4 * s, celL(c));
  g.restore();
  seg(g, x - 13 * s, y - 8 * s, x - 13 * s, y - 1.5 * s, tone(c, 0.92), 6 * s);
  seg(g, x + 13 * s, y - 8 * s, x + 13 * s, y - 1.5 * s, c, 6 * s);
  oval(g, x - 13 * s, y - 1.6 * s, 5 * s, 2.7 * s, celL(c));
  oval(g, x + 13 * s, y - 1.6 * s, 5 * s, 2.7 * s, celL(c));
  oval(g, x, y - 15 * s, 19.5 * s, 11.5 * s, c, 0, 2.2 * s);
  g.save();
  g.beginPath();
  g.ellipse(x, y - 15 * s, 19.5 * s, 11.5 * s, 0, 0, Math.PI * 2);
  g.clip();
  oval(g, x + 11 * s, y - 8 * s, 14 * s, 9 * s, celS(c));
  oval(g, x - 4 * s, y - 10 * s, 11 * s, 6 * s, celL(c));
  dot(g, x - 6 * s, y - 19 * s, 6.4 * s, c2 || tone(c, 0.8));
  g.restore();
  const hx = x + 19 * s;
  const hy = y - 26 * s + Math.sin(t * 2.6 + ph) * 0.9 * s;
  oval(g, hx - 6 * s, hy - 1 * s, 5.4 * s, 11 * s, tone(c, 0.7), 0.4 + Math.sin(t * 2.6 + ph) * 0.06, 2 * s);
  dot(g, hx, hy, 10.5 * s, c, 2.2 * s);
  g.save();
  g.beginPath();
  g.arc(hx, hy, 10.5 * s, 0, Math.PI * 2);
  g.clip();
  oval(g, hx + 7.5 * s, hy + 5.5 * s, 7.5 * s, 7.5 * s, celS(c));
  dot(g, hx - 3 * s, hy - 7.5 * s, 5 * s, c2 || tone(c, 0.8));
  g.restore();
  oval(g, hx + 8 * s, hy + 4.4 * s, 7 * s, 5.2 * s, celL(c), 0, 1.9 * s);
  oval(g, hx + 13.6 * s, hy + 2.2 * s, 3 * s, 2.5 * s, '#33283e');
  dot(g, hx + 12.7 * s, hy + 1.4 * s, 0.9 * s, 'rgba(255,255,255,0.9)');
  g.beginPath();
  g.arc(hx + 7.5 * s, hy + 6.4 * s, 3.6 * s, Math.PI * 0.05, Math.PI * 0.95);
  g.closePath();
  paintPath(g, '#7a3b47', 1.5 * s);
  oval(g, hx + 8.6 * s, hy + 10.6 * s, 2.7 * s, 3.6 * s, '#f28ba8', 0.15, 1.4 * s);
  const blink = isBlink(t, ph + 0.7);
  animeEye(g, hx - 1.5 * s, hy - 2.6 * s, s * 0.95, '#5a3a2a', blink);
  animeEye(g, hx + 6.4 * s, hy - 2.6 * s, s * 0.95, '#5a3a2a', blink);
  cheek(g, hx - 6.4 * s, hy + 3.4 * s, s * 0.85);
  g.beginPath();
  g.arc(hx - 4 * s, hy + 7 * s, 8.5 * s, Math.PI * 0.25, Math.PI * 0.95);
  g.strokeStyle = '#c0392b';
  g.lineWidth = 4.4 * s;
  g.lineCap = 'round';
  g.stroke();
  dot(g, hx - 1 * s, hy + 15.5 * s, 2.7 * s, '#f6c453', 1.4 * s);
}

// ---------- street props ----------

function drawLamp(g, el) {
  const { x, y, s, c, t, ph } = el;
  oval(g, x, y - 1.5 * s, 10 * s, 3.4 * s, '#3a3f52', 0, 1.8 * s);
  seg(g, x, y - 2 * s, x, y - 62 * s, '#3a3f52', 4.6 * s);
  seg(g, x - 1.4 * s, y - 4 * s, x - 1.4 * s, y - 60 * s, '#5a6076', 1.7 * s);
  dot(g, x, y - 34 * s, 3.6 * s, '#4a5064', 1.6 * s);
  const flicker = 0.42 + 0.1 * Math.sin(t * 7 + ph * 5) * Math.sin(t * 1.3 + ph);
  halo(g, x, y - 72 * s, 36 * s, c, flicker);
  shape(g, [[x - 10 * s, y - 62 * s], [x + 10 * s, y - 62 * s], [x + 7.5 * s, y - 80 * s], [x - 7.5 * s, y - 80 * s]],
    blend(c, '#ffffff', 0.25), 2.1 * s);
  g.save();
  g.beginPath();
  g.moveTo(x - 10 * s, y - 62 * s);
  g.lineTo(x + 10 * s, y - 62 * s);
  g.lineTo(x + 7.5 * s, y - 80 * s);
  g.lineTo(x - 7.5 * s, y - 80 * s);
  g.closePath();
  g.clip();
  box(g, x + 2.5 * s, y - 81 * s, 8 * s, 20 * s, 'rgba(217,164,65,0.45)');
  dot(g, x, y - 71 * s, 4.6 * s, '#fff7cf');
  g.restore();
  seg(g, x, y - 80 * s, x, y - 62 * s, '#3a3f52', 1.8 * s);
  shape(g, [[x - 13 * s, y - 79 * s], [x + 13 * s, y - 79 * s], [x, y - 92 * s]], '#3a3f52', 2.1 * s);
  shape(g, [[x, y - 92 * s], [x + 13 * s, y - 79 * s], [x, y - 79 * s]], '#2c3040');
  dot(g, x, y - 93.5 * s, 2.6 * s, '#d9a441', 1.3 * s);
}

function drawSign(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  seg(g, x - 3 * s, y, x - 3 * s, y - 42 * s, '#6b4630', 5.4 * s);
  seg(g, x + 14 * s, y, x + 14 * s, y - 42 * s, '#5e3b22', 5 * s);
  const sway = Math.sin(t * 1.7 + ph) * 0.02;
  g.save();
  g.translate(x + 5 * s, y - 66 * s);
  g.rotate(sway);
  rbox(g, -36 * s, -2 * s, 72 * s, 30 * s, 5 * s, c, 2.4 * s);
  g.save();
  g.beginPath();
  g.roundRect(-36 * s, -2 * s, 72 * s, 30 * s, 5 * s);
  g.clip();
  box(g, 14 * s, -2 * s, 22 * s, 30 * s, celS(c));
  box(g, -36 * s, -2 * s, 72 * s, 5 * s, celL(c));
  g.restore();
  g.strokeStyle = tone(c, 0.66);
  g.lineWidth = 2 * s;
  g.beginPath();
  g.roundRect(-31.5 * s, 2.5 * s, 63 * s, 21 * s, 3.5 * s);
  g.stroke();
  dot(g, -29 * s, 4 * s, 1.9 * s, '#8a6b4a');
  dot(g, 29 * s, 4 * s, 1.9 * s, '#8a6b4a');
  g.fillStyle = c2 || '#3a2a1c';
  g.font = `bold ${15 * s}px Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(el.text || 'SHOP', 0, 13.5 * s);
  g.restore();
}

function drawStall(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  rbox(g, x - 39 * s, y - 35 * s, 78 * s, 35 * s, 3 * s, '#9a6a42', 2.3 * s);
  g.save();
  g.beginPath();
  g.roundRect(x - 39 * s, y - 35 * s, 78 * s, 35 * s, 3 * s);
  g.clip();
  box(g, x + 16 * s, y - 35 * s, 23 * s, 35 * s, '#7d5433');
  g.strokeStyle = 'rgba(90,58,34,0.55)';
  g.lineWidth = 1.6 * s;
  for (const dx of [-26, -13, 0, 13, 26]) seg(g, x + dx * s, y - 35 * s, x + dx * s, y, 'rgba(90,58,34,0.55)', 1.6 * s);
  g.restore();
  rbox(g, x - 43 * s, y - 42 * s, 86 * s, 9 * s, 3 * s, '#6b4630', 2.1 * s);
  seg(g, x - 37 * s, y - 42 * s, x - 37 * s, y - 80 * s, '#6b4630', 4.4 * s);
  seg(g, x + 37 * s, y - 42 * s, x + 37 * s, y - 80 * s, '#5e3b22', 4.4 * s);
  const lift = Math.sin(t * 1.8 + ph) * 1.2 * s;
  for (let i = 0; i < 6; i++) {
    const ax = x - 46 * s + i * 15.4 * s;
    const stripeTone = i % 2 ? '#fdf6e3' : c;
    shape(g, [[ax, y - 94 * s], [ax + 15.4 * s, y - 94 * s], [ax + 18.5 * s, y - 75 * s + lift], [ax - 3 * s, y - 75 * s + lift]],
      stripeTone, 1.8 * s);
    g.save();
    g.beginPath();
    g.moveTo(ax, y - 94 * s);
    g.lineTo(ax + 15.4 * s, y - 94 * s);
    g.lineTo(ax + 18.5 * s, y - 75 * s + lift);
    g.lineTo(ax - 3 * s, y - 75 * s + lift);
    g.closePath();
    g.clip();
    box(g, ax + 9 * s, y - 95 * s, 10 * s, 22 * s, celS(stripeTone));
    g.restore();
    dot(g, ax + 7.7 * s, y - 75 * s + lift, 4.8 * s, stripeTone, 1.6 * s);
  }
  for (const dx of [-30, 30]) {
    const sway = Math.sin(t * 2 + ph + dx) * 0.16;
    g.save();
    g.translate(x + dx * s, y - 74 * s);
    g.rotate(sway);
    seg(g, 0, 0, 0, 6 * s, OUTLINE, 1.6 * s);
    halo(g, 0, 12 * s, 15 * s, '#ffd76e', 0.5);
    oval(g, 0, 12 * s, 5.6 * s, 6.8 * s, '#e4574d', 0, 1.7 * s);
    oval(g, -1.8 * s, 9.8 * s, 1.8 * s, 3 * s, 'rgba(255,255,255,0.75)');
    g.restore();
  }
  const goodsTones = [c2 || '#e4574d', '#f2a03d', '#57a75e'];
  goodsTones.forEach((goodsTone, gi) => {
    const gx = x - 27 * s + gi * 27 * s;
    for (const [dx, dy] of [[-7, -46], [7, -46], [-3.5, -53], [4, -53], [0, -59]]) {
      dot(g, gx + dx * s, y + dy * s, 5.6 * s, goodsTone, 1.7 * s);
      dot(g, gx + (dx - 1.8) * s, y + (dy - 2) * s, 1.6 * s, 'rgba(255,255,255,0.85)');
    }
    rbox(g, gx - 13 * s, y - 44 * s, 26 * s, 6 * s, 2 * s, '#8a5a38', 1.6 * s);
  });
  smoke(g, x - 27 * s, y - 64 * s, s * 0.8, t, ph + 2);
  if (el.text) {
    g.fillStyle = '#fdf6e3';
    g.font = `bold ${12.5 * s}px Georgia, serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(el.text, x, y - 17 * s);
  }
}

function drawLantern(g, el) {
  const { x, y, s, c, t, ph } = el;
  seg(g, x, y - 36 * s, x, y - 25 * s, '#3a2a1c', 2.2 * s);
  halo(g, x, y, 38 * s, c, 0.5 + 0.1 * Math.sin(t * 2.4 + ph * 3));
  oval(g, x, y, 15.5 * s, 19.5 * s, c, 0, 2.2 * s);
  g.save();
  g.beginPath();
  g.ellipse(x, y, 15.5 * s, 19.5 * s, 0, 0, Math.PI * 2);
  g.clip();
  box(g, x + 5 * s, y - 20 * s, 11 * s, 40 * s, celS(c));
  oval(g, x - 6 * s, y - 6 * s, 5.5 * s, 10 * s, 'rgba(255,255,255,0.55)', -0.25);
  g.strokeStyle = tone(c, 0.74);
  g.lineWidth = 1.7 * s;
  for (const dx of [-10, -5, 0, 5, 10]) {
    g.beginPath();
    g.ellipse(x, y, Math.abs(dx) * s + 2.4 * s, 19.5 * s, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
  dot(g, x, y, 5.6 * s, 'rgba(253,246,227,0.92)', 1.5 * s);
  dot(g, x, y, 2.6 * s, tone(c, 0.72));
  rbox(g, x - 7.5 * s, y - 24.5 * s, 15 * s, 5.5 * s, 2 * s, '#d9a441', 1.8 * s);
  rbox(g, x - 7.5 * s, y + 19 * s, 15 * s, 5.5 * s, 2 * s, '#d9a441', 1.8 * s);
  const sway = Math.sin(t * 2.2 + ph * 2) * 2.6 * s;
  bend(g, x, y + 24.5 * s, x + sway * 0.4, y + 30 * s, x + sway, y + 37 * s, '#c0392b', 3 * s);
  dot(g, x + sway, y + 38 * s, 2.2 * s, '#e4574d');
}

function drawBalloon(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  oval(g, x, y - 47 * s, 25 * s, 30 * s, c, 0, 2.4 * s);
  g.save();
  g.beginPath();
  g.ellipse(x, y - 47 * s, 25 * s, 30 * s, 0, 0, Math.PI * 2);
  g.clip();
  box(g, x - 9.5 * s, y - 79 * s, 19 * s, 66 * s, c2 || '#fdf6e3');
  box(g, x + 12 * s, y - 79 * s, 14 * s, 66 * s, 'rgba(55,50,94,0.3)');
  g.strokeStyle = tone(c, 0.8);
  g.lineWidth = 1.8 * s;
  for (const dx of [-17, -9.5, 9.5, 17]) {
    g.beginPath();
    g.ellipse(x, y - 47 * s, Math.abs(dx) * s, 30 * s, 0, 0, Math.PI * 2);
    g.stroke();
  }
  oval(g, x - 11 * s, y - 60 * s, 6.5 * s, 11 * s, 'rgba(255,255,255,0.55)', -0.4);
  g.restore();
  shape(g, [[x - 10 * s, y - 20 * s], [x + 10 * s, y - 20 * s], [x + 6 * s, y - 12 * s], [x - 6 * s, y - 12 * s]], tone(c, 0.82), 1.9 * s);
  seg(g, x - 9 * s, y - 14 * s, x - 8 * s, y - 4 * s, '#6b4630', 1.9 * s);
  seg(g, x + 9 * s, y - 14 * s, x + 8 * s, y - 4 * s, '#6b4630', 1.9 * s);
  const flame = 0.8 + 0.35 * Math.sin(t * 9 + ph * 4);
  shape(g, [[x - 3.4 * s, y - 6 * s], [x + 3.4 * s, y - 6 * s], [x, y - 6 * s - 9 * s * flame]], '#f2a03d');
  rbox(g, x - 11.5 * s, y - 6 * s, 23 * s, 15 * s, 3.5 * s, '#9a6a42', 2.1 * s);
  g.strokeStyle = 'rgba(90,58,34,0.6)';
  g.lineWidth = 1.6 * s;
  seg(g, x - 11.5 * s, y - 1 * s, x + 11.5 * s, y - 1 * s, 'rgba(90,58,34,0.6)', 1.6 * s);
  seg(g, x - 11.5 * s, y + 4 * s, x + 11.5 * s, y + 4 * s, 'rgba(90,58,34,0.6)', 1.6 * s);
  dot(g, x + 3 * s, y - 9 * s, 4.6 * s, '#ffd9b8', 1.6 * s);
  g.beginPath();
  g.arc(x + 3 * s, y - 10.5 * s, 4.6 * s, Math.PI, 0);
  g.closePath();
  g.fillStyle = pickHair(ph);
  g.fill();
  dot(g, x + 1.6 * s, y - 8.6 * s, 0.8 * s, '#241a30');
  dot(g, x + 4.6 * s, y - 8.6 * s, 0.8 * s, '#241a30');
}

function drawSnowman(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  dot(g, x, y - 20 * s, 21.5 * s, '#ffffff', 2.3 * s);
  g.save();
  g.beginPath();
  g.arc(x, y - 20 * s, 21.5 * s, 0, Math.PI * 2);
  g.clip();
  oval(g, x + 12 * s, y - 10 * s, 15 * s, 13 * s, '#c9dcf2');
  oval(g, x - 9 * s, y - 30 * s, 9 * s, 5.5 * s, '#ffffff');
  g.restore();
  const hy = y - 53 * s + Math.sin(t * 1.9 + ph) * 0.7 * s;
  dot(g, x, hy, 15 * s, '#ffffff', 2.3 * s);
  g.save();
  g.beginPath();
  g.arc(x, hy, 15 * s, 0, Math.PI * 2);
  g.clip();
  oval(g, x + 9 * s, hy + 7 * s, 10 * s, 9 * s, '#c9dcf2');
  g.restore();
  rbox(g, x - 9.5 * s, hy - 34 * s, 19 * s, 18 * s, 2.5 * s, '#2c3e50', 2.1 * s);
  box(g, x + 2 * s, hy - 34 * s, 7.5 * s, 18 * s, '#1d2a3a');
  box(g, x - 9.5 * s, hy - 21 * s, 19 * s, 4.6 * s, c2 || '#c0392b');
  oval(g, x, hy - 16.5 * s, 14.5 * s, 3.8 * s, '#2c3e50', 0, 2 * s);
  const blink = isBlink(t, ph + 0.2);
  animeEye(g, x - 5 * s, hy - 2.5 * s, s * 0.9, '#2c4a6e', blink);
  animeEye(g, x + 5 * s, hy - 2.5 * s, s * 0.9, '#2c4a6e', blink);
  shape(g, [[x - 1 * s, hy + 1.5 * s], [x + 17 * s, hy + 4.5 * s], [x - 1 * s, hy + 6 * s]], '#e67e22', 1.7 * s);
  seg(g, x + 4 * s, hy + 2.8 * s, x + 5 * s, hy + 5 * s, '#c95f16', 1.5 * s);
  g.beginPath();
  g.arc(x - 1 * s, hy + 6.5 * s, 4.6 * s, Math.PI * 0.25, Math.PI * 0.85);
  g.strokeStyle = OUTLINE;
  g.lineWidth = 1.8 * s;
  g.lineCap = 'round';
  g.stroke();
  cheek(g, x - 9.6 * s, hy + 4.6 * s, s);
  cheek(g, x + 9.6 * s, hy + 4.6 * s, s);
  const wave = Math.sin(t * 3.6 + ph) * 3 * s;
  seg(g, x - 17 * s, y - 36 * s, x - 33 * s, y - 50 * s + wave, '#6b4630', 3.8 * s);
  seg(g, x - 29 * s, y - 46 * s + wave * 0.8, x - 36 * s, y - 54 * s + wave, '#6b4630', 2.6 * s);
  seg(g, x + 17 * s, y - 36 * s, x + 32 * s, y - 46 * s, '#6b4630', 3.8 * s);
  seg(g, x + 28 * s, y - 43 * s, x + 34 * s, y - 51 * s, '#6b4630', 2.6 * s);
  dot(g, x, y - 29 * s, 2.4 * s, '#2c3e50');
  dot(g, x, y - 19 * s, 2.4 * s, '#2c3e50');
  dot(g, x, y - 9.5 * s, 2.4 * s, '#2c3e50');
  rbox(g, x - 13 * s, hy + 11 * s, 26 * s, 7.5 * s, 3.5 * s, c || '#c0392b', 2 * s);
  box(g, x + 3 * s, hy + 11 * s, 10 * s, 7.5 * s, celS(c || '#c0392b'));
  const flutter = Math.sin(t * 3 + ph) * 2.6 * s;
  shape(g, [[x + 7 * s, hy + 17 * s], [x + 14.5 * s, hy + 17 * s], [x + 15.5 * s + flutter, hy + 34 * s], [x + 8 * s + flutter, hy + 34 * s]],
    c || '#c0392b', 1.9 * s);
  seg(g, x + 8.6 * s + flutter, hy + 29 * s, x + 15 * s + flutter, hy + 29 * s, tone(c || '#c0392b', 0.75), 2.2 * s);
}

function drawTent(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  shape(g, [[x - 44 * s, y], [x, y - 54 * s], [x + 44 * s, y]], c, 2.4 * s);
  shape(g, [[x, y - 54 * s], [x + 44 * s, y], [x + 13 * s, y]], celS(c));
  g.strokeStyle = tone(c, 0.84);
  g.lineWidth = 1.8 * s;
  seg(g, x - 30 * s, y - 18 * s, x + 30 * s, y - 18 * s, tone(c, 0.84), 1.8 * s);
  seg(g, x - 16 * s, y - 36 * s, x + 16 * s, y - 36 * s, tone(c, 0.84), 1.8 * s);
  halo(g, x, y - 14 * s, 24 * s, '#ffd76e', 0.35);
  shape(g, [[x - 14 * s, y], [x, y - 36 * s], [x + 14 * s, y]], c2 || '#3a2a1c', 2.1 * s);
  shape(g, [[x - 8 * s, y], [x, y - 27 * s], [x + 8 * s, y]], '#ffd76e');
  shape(g, [[x, y - 27 * s], [x + 8 * s, y], [x, y]], '#f2a03d');
  seg(g, x, y - 54 * s, x, y - 63 * s, '#6b4630', 2.6 * s);
  const flutter = Math.sin(t * 6.5 + ph * 2) * 2.6 * s;
  shape(g, [[x, y - 63 * s], [x + 16 * s, y - 59.5 * s + flutter], [x, y - 55 * s]], '#e4574d', 1.6 * s);
  seg(g, x - 44 * s, y - 2 * s, x - 56 * s, y + 2 * s, 'rgba(90,80,90,0.7)', 1.7 * s);
  seg(g, x + 44 * s, y - 2 * s, x + 56 * s, y + 2 * s, 'rgba(90,80,90,0.7)', 1.7 * s);
  dot(g, x - 56 * s, y + 2 * s, 2.2 * s, '#8a8f98');
  dot(g, x + 56 * s, y + 2 * s, 2.2 * s, '#8a8f98');
}

// ---------- space & sea ----------

function drawRocket(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const ry = y + Math.sin(t * 2.2 + ph) * 1.6 * s;
  smoke(g, x, ry + 12 * s, s * 1.05, t, ph, '226,232,244');
  shape(g, [[x - 14 * s, ry - 36 * s], [x - 31 * s, ry - 5 * s], [x - 13 * s, ry - 9 * s]], c2, 2.2 * s);
  shape(g, [[x + 14 * s, ry - 36 * s], [x + 31 * s, ry - 5 * s], [x + 13 * s, ry - 9 * s]], celS(c2), 2.2 * s);
  oval(g, x, ry - 53 * s, 17.5 * s, 45 * s, c, 0, 2.4 * s);
  g.save();
  g.beginPath();
  g.ellipse(x, ry - 53 * s, 17.5 * s, 45 * s, 0, 0, Math.PI * 2);
  g.clip();
  box(g, x + 6 * s, ry - 100 * s, 12 * s, 96 * s, celS(c));
  box(g, x - 17.5 * s, ry - 32 * s, 35 * s, 7.5 * s, c2);
  box(g, x - 17.5 * s, ry - 32 * s, 35 * s, 2.6 * s, celL(c2));
  oval(g, x - 9 * s, ry - 74 * s, 5 * s, 13 * s, 'rgba(255,255,255,0.65)', -0.2);
  g.restore();
  shape(g, [[x - 15.5 * s, ry - 79 * s], [x, ry - 106 * s], [x + 15.5 * s, ry - 79 * s]], c2, 2.2 * s);
  shape(g, [[x, ry - 106 * s], [x + 15.5 * s, ry - 79 * s], [x, ry - 79 * s]], celS(c2));
  dot(g, x, ry - 63 * s, 9.5 * s, '#bfe3ea', 3 * s);
  dot(g, x, ry - 62 * s, 5.6 * s, '#ffd9b8');
  g.beginPath();
  g.arc(x, ry - 64.5 * s, 5.6 * s, Math.PI, 0);
  g.closePath();
  g.fillStyle = pickHair(ph);
  g.fill();
  dot(g, x - 2 * s, ry - 61.4 * s, 0.95 * s, '#241a30');
  dot(g, x + 2 * s, ry - 61.4 * s, 0.95 * s, '#241a30');
  cheek(g, x - 4 * s, ry - 59.4 * s, s * 0.6);
  cheek(g, x + 4 * s, ry - 59.4 * s, s * 0.6);
  shape(g, [[x - 7 * s, ry - 70 * s], [x - 2 * s, ry - 70 * s], [x - 6 * s, ry - 57 * s], [x - 9 * s, ry - 57 * s]],
    'rgba(255,255,255,0.55)');
  const flameLen = 1 + 0.22 * Math.sin(t * 11 + ph * 4) + 0.1 * Math.sin(t * 23 + ph);
  shape(g, [[x - 9.5 * s, ry - 9 * s], [x + 9.5 * s, ry - 9 * s], [x, ry + 19 * s * flameLen]], '#f2a03d', 1.9 * s);
  shape(g, [[x - 5.5 * s, ry - 9 * s], [x + 5.5 * s, ry - 9 * s], [x, ry + 10 * s * flameLen]], '#ffd76e');
  shape(g, [[x - 2.6 * s, ry - 9 * s], [x + 2.6 * s, ry - 9 * s], [x, ry + 3.5 * s * flameLen]], '#fff7cf');
}

function drawPlanet(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  halo(g, x, y, 46 * s, c, 0.32);
  dot(g, x, y, 26.5 * s, c, 2.4 * s);
  g.save();
  g.beginPath();
  g.arc(x, y, 26.5 * s, 0, Math.PI * 2);
  g.clip();
  const drift = Math.sin(t * 0.35 + ph) * 4 * s;
  oval(g, x - 6 * s + drift, y - 13 * s, 24 * s, 6 * s, tone(c, 0.88));
  oval(g, x + 4 * s - drift, y + 3 * s, 26 * s, 6.4 * s, tone(c, 1.14));
  oval(g, x - 2 * s + drift * 0.6, y + 15 * s, 22 * s, 5.4 * s, tone(c, 0.9));
  dot(g, x + 11 * s, y - 3 * s, 6.4 * s, tone(c, 0.74));
  dot(g, x + 9.4 * s, y - 5 * s, 2.2 * s, celL(c));
  oval(g, x + 14 * s, y + 12 * s, 14 * s, 16 * s, 'rgba(40,36,84,0.32)');
  oval(g, x - 12 * s, y - 14 * s, 10 * s, 6 * s, 'rgba(255,255,255,0.5)', -0.5);
  g.restore();
  // ring drawn as a back arc then a front arc so it wraps the globe
  g.beginPath();
  g.ellipse(x, y + 4 * s, 45 * s, 11.5 * s, -0.18, Math.PI * 1.02, Math.PI * 1.98);
  g.strokeStyle = tone(c2 || '#d9a441', 0.86);
  g.lineWidth = 5.4 * s;
  g.lineCap = 'round';
  g.stroke();
  g.beginPath();
  g.ellipse(x, y + 4 * s, 45 * s, 11.5 * s, -0.18, Math.PI * 0.02, Math.PI * 0.98);
  g.strokeStyle = c2 || '#d9a441';
  g.lineWidth = 5.4 * s;
  g.stroke();
  g.beginPath();
  g.ellipse(x, y + 4 * s, 38 * s, 9 * s, -0.18, Math.PI * 0.05, Math.PI * 0.95);
  g.strokeStyle = celL(c2 || '#d9a441');
  g.lineWidth = 2.2 * s;
  g.stroke();
  const orbitA = t * 0.55 + ph * 2;
  const mx = x + Math.cos(orbitA) * 52 * s;
  const my = y + Math.sin(orbitA) * 15 * s - 6 * s;
  dot(g, mx, my, 4.6 * s, '#e8e2d5', 1.6 * s);
  dot(g, mx - 1.4 * s, my - 1 * s, 1.3 * s, '#c9c2b2');
}

function drawRobot(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const bob = Math.sin(t * 2.4 + ph) * 1.1 * s;
  seg(g, x - 6.5 * s, y - 14 * s, x - 6.5 * s, y - 3 * s, tone(c, 0.72), 6.6 * s);
  seg(g, x + 6.5 * s, y - 14 * s, x + 6.5 * s, y - 3 * s, tone(c, 0.66), 6.6 * s);
  oval(g, x - 6.5 * s, y - 2.2 * s, 6 * s, 3.2 * s, tone(c, 0.6), 0, 1.7 * s);
  oval(g, x + 6.5 * s, y - 2.2 * s, 6 * s, 3.2 * s, tone(c, 0.6), 0, 1.7 * s);
  const by = y + bob;
  seg(g, x - 15 * s, by - 38 * s, x - 24 * s, by - 23 * s, tone(c, 0.84), 6.4 * s);
  dot(g, x - 24.5 * s, by - 21.5 * s, 4.8 * s, tone(c, 0.68), 1.8 * s);
  const wa = Math.sin(t * 5 + ph) * 3.6 * s;
  seg(g, x + 15 * s, by - 38 * s, x + 23 * s, by - 50 * s, tone(c, 0.84), 6.4 * s);
  seg(g, x + 23 * s, by - 50 * s, x + 26 * s + wa, by - 60 * s, tone(c, 0.78), 5.6 * s);
  dot(g, x + 26.5 * s + wa, by - 61.5 * s, 4.8 * s, tone(c, 0.68), 1.8 * s);
  rbox(g, x - 15.5 * s, by - 45 * s, 31 * s, 33 * s, 7 * s, c, 2.4 * s);
  g.save();
  g.beginPath();
  g.roundRect(x - 15.5 * s, by - 45 * s, 31 * s, 33 * s, 7 * s);
  g.clip();
  box(g, x + 6 * s, by - 45 * s, 10 * s, 33 * s, celS(c));
  box(g, x - 15.5 * s, by - 45 * s, 31 * s, 5 * s, celL(c));
  g.restore();
  const pulse = 1 + 0.13 * Math.sin(t * 3.6 + ph);
  halo(g, x, by - 32 * s, 13 * s * pulse, c2 || '#f6c453', 0.55);
  dot(g, x, by - 32 * s, 6.4 * s * pulse, c2 || '#f6c453', 2 * s);
  dot(g, x - 2 * s, by - 34.4 * s, 1.9 * s, 'rgba(255,255,255,0.9)');
  rbox(g, x - 10 * s, by - 21 * s, 20 * s, 4 * s, 2 * s, tone(c, 0.7));
  dot(g, x - 6 * s, by - 19 * s, 1.4 * s, '#57e6c9');
  dot(g, x, by - 19 * s, 1.4 * s, '#e4574d');
  dot(g, x + 6 * s, by - 19 * s, 1.4 * s, '#f6c453');
  rbox(g, x - 14.5 * s, by - 71 * s, 29 * s, 25 * s, 7 * s, tone(c, 1.08), 2.4 * s);
  rbox(g, x - 11.5 * s, by - 68 * s, 23 * s, 19 * s, 5 * s, '#232a44');
  if (isBlink(t, ph + 0.55)) {
    seg(g, x - 8.5 * s, by - 59 * s, x - 3.5 * s, by - 59 * s, '#57e6c9', 2.4 * s);
    seg(g, x + 3.5 * s, by - 59 * s, x + 8.5 * s, by - 59 * s, '#57e6c9', 2.4 * s);
  } else {
    oval(g, x - 6 * s, by - 59.5 * s, 2.9 * s, 4 * s, '#57e6c9');
    oval(g, x + 6 * s, by - 59.5 * s, 2.9 * s, 4 * s, '#57e6c9');
    dot(g, x - 6.9 * s, by - 61.2 * s, 1 * s, '#ffffff');
    dot(g, x + 5.1 * s, by - 61.2 * s, 1 * s, '#ffffff');
  }
  g.beginPath();
  g.arc(x, by - 54.5 * s, 3.6 * s, Math.PI * 0.15, Math.PI * 0.85);
  g.strokeStyle = '#57e6c9';
  g.lineWidth = 2.1 * s;
  g.lineCap = 'round';
  g.stroke();
  oval(g, x - 9 * s, by - 54.5 * s, 2.6 * s, 1.6 * s, 'rgba(244,130,150,0.6)');
  oval(g, x + 9 * s, by - 54.5 * s, 2.6 * s, 1.6 * s, 'rgba(244,130,150,0.6)');
  rbox(g, x - 18 * s, by - 64 * s, 4.4 * s, 11 * s, 2 * s, tone(c, 0.78), 1.8 * s);
  rbox(g, x + 13.6 * s, by - 64 * s, 4.4 * s, 11 * s, 2 * s, tone(c, 0.72), 1.8 * s);
  seg(g, x, by - 71 * s, x, by - 81 * s, tone(c, 0.72), 2.8 * s);
  halo(g, x, by - 84.5 * s, 11 * s, c2 || '#e4574d', 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(t * 4 + ph)));
  dot(g, x, by - 84.5 * s, 3.9 * s, c2 || '#e4574d', 1.7 * s);
  dot(g, x - 1.3 * s, by - 85.8 * s, 1.1 * s, 'rgba(255,255,255,0.9)');
}

function drawAlien(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const by = y + Math.sin(t * 2.6 + ph) * 1.6 * s;
  oval(g, x, by - 13 * s, 11.5 * s, 15.5 * s, tone(c, 0.92), 0, 2.2 * s);
  g.save();
  g.beginPath();
  g.ellipse(x, by - 13 * s, 11.5 * s, 15.5 * s, 0, 0, Math.PI * 2);
  g.clip();
  oval(g, x + 6.5 * s, by - 6 * s, 8 * s, 11 * s, celS(tone(c, 0.92)));
  oval(g, x, by - 9 * s, 6.4 * s, 9 * s, celL(c));
  g.restore();
  dot(g, x, by - 15 * s, 4.2 * s, c2 || '#f6c453', 1.7 * s);
  dot(g, x - 1.4 * s, by - 16.6 * s, 1.2 * s, 'rgba(255,255,255,0.9)');
  const wa = Math.sin(t * 4.6 + ph) * 3.4 * s;
  seg(g, x - 10 * s, by - 22 * s, x - 19 * s, by - 11 * s, c, 4.8 * s);
  dot(g, x - 19.5 * s, by - 10 * s, 3.8 * s, c, 1.6 * s);
  seg(g, x + 10 * s, by - 22 * s, x + 18 * s, by - 32 * s, c, 4.8 * s);
  seg(g, x + 18 * s, by - 32 * s, x + 21 * s + wa, by - 41 * s, c, 4.2 * s);
  dot(g, x + 21.5 * s + wa, by - 42 * s, 3.8 * s, c, 1.6 * s);
  const hy = by - 47 * s;
  oval(g, x, hy, 17.5 * s, 20.5 * s, c, 0, 2.4 * s);
  g.save();
  g.beginPath();
  g.ellipse(x, hy, 17.5 * s, 20.5 * s, 0, 0, Math.PI * 2);
  g.clip();
  oval(g, x + 11 * s, hy + 9 * s, 12 * s, 15 * s, celS(c));
  oval(g, x - 8 * s, hy - 12 * s, 8 * s, 6 * s, celL(c), -0.5);
  g.restore();
  const blink = isBlink(t, ph + 0.85);
  for (const side of [-1, 1]) {
    const ex = x + side * 7.4 * s;
    const ey = hy - 1 * s;
    if (blink) {
      g.beginPath();
      g.arc(ex, ey - 2 * s, 4.6 * s, Math.PI * 1.1, Math.PI * 1.9);
      g.strokeStyle = OUTLINE;
      g.lineWidth = 2.4 * s;
      g.lineCap = 'round';
      g.stroke();
    } else {
      oval(g, ex, ey, 5 * s, 7.6 * s, '#16281c', side * -0.32, 1.9 * s);
      oval(g, ex - 1.4 * s, ey - 2.8 * s, 1.9 * s, 2.9 * s, 'rgba(160,240,200,0.85)', side * -0.32);
      dot(g, ex + 1.8 * s, ey + 3.4 * s, 1.1 * s, 'rgba(255,255,255,0.9)');
    }
  }
  g.beginPath();
  g.arc(x, hy + 9.5 * s, 4.6 * s, Math.PI * 0.2, Math.PI * 0.8);
  g.strokeStyle = tone(c, 0.58);
  g.lineWidth = 2 * s;
  g.lineCap = 'round';
  g.stroke();
  cheek(g, x - 12.4 * s, hy + 7.6 * s, s * 1.1);
  cheek(g, x + 12.4 * s, hy + 7.6 * s, s * 1.1);
  for (const side of [-1, 1]) {
    const sway = Math.sin(t * 2.8 + ph + side) * 2 * s;
    bend(g, x + side * 7 * s, hy - 18 * s, x + side * 12 * s, hy - 26 * s,
      x + side * 13 * s + sway, hy - 31 * s, tone(c, 0.8), 2.6 * s);
    halo(g, x + side * 13 * s + sway, hy - 32.5 * s, 9 * s, c2 || '#f6c453', 0.5);
    dot(g, x + side * 13 * s + sway, hy - 32.5 * s, 3.4 * s, c2 || '#f6c453', 1.6 * s);
  }
}

function drawFish(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const wig = Math.sin(t * 6 + ph * 3) * 3.4 * s;
  shape(g, [[x - 16 * s, y], [x - 31 * s, y - 12 * s + wig], [x - 27 * s, y + wig * 0.4], [x - 31 * s, y + 12 * s + wig]],
    tone(c, 0.86), 2 * s);
  oval(g, x, y, 20.5 * s, 11.5 * s, c, 0, 2.2 * s);
  g.save();
  g.beginPath();
  g.ellipse(x, y, 20.5 * s, 11.5 * s, 0, 0, Math.PI * 2);
  g.clip();
  oval(g, x + 2 * s, y + 7.5 * s, 17 * s, 7 * s, celL(c));
  oval(g, x - 12 * s, y - 6 * s, 11 * s, 7 * s, celS(c));
  g.strokeStyle = tone(c, 0.84);
  g.lineWidth = 1.7 * s;
  for (const [dx, dy] of [[-12, -4], [-5, -6], [2, -5], [-9, 2], [-2, 1], [5, 2]]) {
    g.beginPath();
    g.arc(x + dx * s, y + dy * s, 4.2 * s, Math.PI * 1.1, Math.PI * 1.9);
    g.stroke();
  }
  g.restore();
  shape(g, [[x - 4 * s, y - 9.5 * s], [x + 5 * s, y - 18 * s], [x + 10 * s, y - 8.5 * s]], c2 || tone(c, 0.8), 1.9 * s);
  const finFlap = Math.sin(t * 6 + ph * 3 + 1) * 2 * s;
  oval(g, x + 3 * s, y + 5 * s + finFlap * 0.4, 6.4 * s, 3.4 * s, c2 || tone(c, 0.84), 0.6, 1.7 * s);
  animeEye(g, x + 11.5 * s, y - 3 * s, s * 0.95, '#2c4a6e', isBlink(t, ph + 0.3));
  g.beginPath();
  g.arc(x + 16.5 * s, y + 2.4 * s, 3 * s, Math.PI * 0.15, Math.PI * 0.8);
  g.strokeStyle = tone(c, 0.62);
  g.lineWidth = 1.8 * s;
  g.lineCap = 'round';
  g.stroke();
  cheek(g, x + 8.6 * s, y + 3.4 * s, s * 0.85);
  g.beginPath();
  g.arc(x + 5.5 * s, y, 7.5 * s, -1.05, 1.05);
  g.strokeStyle = tone(c, 0.7);
  g.lineWidth = 2.1 * s;
  g.stroke();
  for (let i = 0; i < 3; i++) {
    const f = (((t * 0.22 + ph * 0.19 + i / 3) % 1) + 1) % 1;
    const bx = x + (19 + Math.sin(f * 7 + ph) * 3) * s;
    const byy = y - (4 + f * 30) * s;
    g.beginPath();
    g.arc(bx, byy, (1.8 + f * 2.2) * s, 0, Math.PI * 2);
    g.strokeStyle = `rgba(230,248,255,${0.85 * (1 - f)})`;
    g.lineWidth = 1.6 * s;
    g.stroke();
    dot(g, bx - 1 * s, byy - 1.2 * s, 0.8 * s, `rgba(255,255,255,${0.9 * (1 - f)})`);
  }
}

function drawWave(g, el) {
  const { x, y, s, c, t, ph } = el;
  const bob = Math.sin(t * 1.9 + ph * 2) * 1.8 * s;
  g.strokeStyle = c;
  g.lineCap = 'round';
  g.lineWidth = 3.6 * s;
  g.beginPath();
  g.arc(x - 17 * s, y + bob, 10.5 * s, Math.PI * 1.02, Math.PI * 1.98);
  g.arc(x + 3 * s, y + bob, 12.5 * s, Math.PI * 1.02, Math.PI * 1.98);
  g.arc(x + 22 * s, y + bob, 8.5 * s, Math.PI * 1.02, Math.PI * 1.98);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.lineWidth = 2.6 * s;
  g.beginPath();
  g.arc(x + 3 * s, y + bob, 12.5 * s, Math.PI * 1.28, Math.PI * 1.62);
  g.stroke();
  g.beginPath();
  g.arc(x - 17 * s, y + bob, 10.5 * s, Math.PI * 1.3, Math.PI * 1.58);
  g.stroke();
  dot(g, x + 14 * s, y - 9 * s + bob, 1.7 * s, 'rgba(255,255,255,0.85)');
  dot(g, x - 8 * s, y - 11 * s + bob, 1.4 * s, 'rgba(255,255,255,0.8)');
}

function drawFence(g, el) {
  const { x, y, s, c } = el;
  box(g, x - 47 * s, y - 27 * s, 94 * s, 5.5 * s, tone(c, 0.9));
  box(g, x - 47 * s, y - 14.5 * s, 94 * s, 5.5 * s, tone(c, 0.9));
  for (let i = 0; i < 6; i++) {
    const fx = x - 45 * s + i * 17.6 * s;
    const picketTone = i % 2 ? tone(c, 0.96) : c;
    shape(g, [[fx, y], [fx, y - 34 * s], [fx + 5.2 * s, y - 41 * s], [fx + 10.4 * s, y - 34 * s], [fx + 10.4 * s, y]], picketTone, 1.9 * s);
    box(g, fx + 6.4 * s, y - 34 * s, 4 * s, 34 * s, celS(picketTone));
    seg(g, fx + 2.6 * s, y - 30 * s, fx + 2.6 * s, y - 6 * s, tone(picketTone, 0.88), 1.5 * s);
    dot(g, fx + 5.2 * s, y - 24.5 * s, 1.4 * s, tone(c, 0.66));
    dot(g, fx + 5.2 * s, y - 11.8 * s, 1.4 * s, tone(c, 0.66));
  }
}

// ---------- big animals ----------

function drawGiraffe(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const spotTone = c2 || '#b5762f';
  seg(g, x - 14 * s, y - 34 * s, x - 14 * s, y - 2 * s, c, 7 * s);
  seg(g, x + 14 * s, y - 34 * s, x + 14 * s, y - 2 * s, tone(c, 0.94), 7 * s);
  oval(g, x - 14 * s, y - 1.8 * s, 5.4 * s, 3 * s, tone(c, 0.78));
  oval(g, x + 14 * s, y - 1.8 * s, 5.4 * s, 3 * s, tone(c, 0.78));
  const swish = Math.sin(t * 2.8 + ph) * 4 * s;
  bend(g, x - 25 * s, y - 48 * s, x - 33 * s + swish * 0.5, y - 36 * s, x - 31 * s + swish, y - 24 * s, c, 3.8 * s);
  dot(g, x - 31 * s + swish, y - 21.5 * s, 4 * s, spotTone, 1.6 * s);
  oval(g, x, y - 43 * s, 26.5 * s, 15.5 * s, c, 0, 2.3 * s);
  g.save();
  g.beginPath();
  g.ellipse(x, y - 43 * s, 26.5 * s, 15.5 * s, 0, 0, Math.PI * 2);
  g.clip();
  oval(g, x + 12 * s, y - 34 * s, 18 * s, 11 * s, celS(c));
  oval(g, x - 6 * s, y - 36 * s, 15 * s, 8 * s, celL(c));
  g.restore();
  const nod = Math.sin(t * 1.7 + ph) * 1.8 * s;
  shape(g, [[x + 15 * s, y - 50 * s], [x + 33 * s + nod, y - 98 * s], [x + 45 * s + nod, y - 94 * s], [x + 28 * s, y - 41 * s]], c, 2.3 * s);
  g.save();
  g.beginPath();
  g.moveTo(x + 15 * s, y - 50 * s);
  g.lineTo(x + 33 * s + nod, y - 98 * s);
  g.lineTo(x + 45 * s + nod, y - 94 * s);
  g.lineTo(x + 28 * s, y - 41 * s);
  g.closePath();
  g.clip();
  shape(g, [[x + 33 * s + nod, y - 98 * s], [x + 45 * s + nod, y - 94 * s], [x + 34 * s, y - 41 * s]], celS(c));
  g.restore();
  for (let i = 0; i < 5; i++) {
    const f = i / 4;
    const mx = x + (17 + f * 15) * s + nod * f;
    const my = y + (-54 - f * 40) * s;
    tri(g, mx - 3.4 * s, my + 3 * s, mx + 2.6 * s, my - 4.5 * s, mx - 6.4 * s, my - 5.5 * s, spotTone);
  }
  for (const [dx, dy, r] of [[-13, -47, 5], [1, -38, 4.4], [12, -51, 4.8], [-21, -37, 3.8], [27, -68, 4.2], [33, -84, 3.8]]) {
    oval(g, x + dx * s + (dy < -60 ? nod * 0.7 : 0), y + dy * s, r * s, r * 0.78 * s, spotTone, 0.4);
  }
  const hx = x + 45 * s + nod;
  const hy = y - 98 * s;
  oval(g, hx - 9 * s, hy - 4 * s, 6.4 * s, 3.6 * s, c, -0.7, 1.9 * s);
  oval(g, hx - 9 * s, hy - 4 * s, 3.6 * s, 1.9 * s, '#f2a7b8', -0.7);
  seg(g, hx - 6 * s, hy - 9 * s, hx - 8 * s, hy - 18 * s, tone(c, 0.84), 3.8 * s);
  seg(g, hx + 2 * s, hy - 10 * s, hx + 2 * s, hy - 19 * s, tone(c, 0.84), 3.8 * s);
  dot(g, hx - 8 * s, hy - 19.5 * s, 3.8 * s, spotTone, 1.7 * s);
  dot(g, hx + 2 * s, hy - 20.5 * s, 3.8 * s, spotTone, 1.7 * s);
  oval(g, hx, hy, 12.5 * s, 8.6 * s, c, 0.28, 2.2 * s);
  oval(g, hx + 8.5 * s, hy + 4.6 * s, 6.4 * s, 4.8 * s, celL(c), 0.28, 1.8 * s);
  dot(g, hx + 12.6 * s, hy + 3.4 * s, 1.7 * s, '#8a5a38');
  g.beginPath();
  g.arc(hx + 8 * s, hy + 6.4 * s, 3.2 * s, Math.PI * 0.1, Math.PI * 0.8);
  g.strokeStyle = OUTLINE;
  g.lineWidth = 1.7 * s;
  g.lineCap = 'round';
  g.stroke();
  animeEye(g, hx - 1 * s, hy - 3 * s, s * 1.0, '#5a3a2a', isBlink(t, ph + 0.15));
  seg(g, hx - 4.6 * s, hy - 6.4 * s, hx - 7 * s, hy - 8.4 * s, OUTLINE, 1.8 * s);
  cheek(g, hx - 6.4 * s, hy + 3.4 * s, s * 0.95);
}

function drawElephant(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  seg(g, x - 20 * s, y - 30 * s, x - 20 * s, y - 2 * s, tone(c, 0.92), 12 * s);
  seg(g, x + 18 * s, y - 30 * s, x + 18 * s, y - 2 * s, c, 12 * s);
  oval(g, x - 20 * s, y - 2.4 * s, 8.4 * s, 3.6 * s, tone(c, 0.84));
  oval(g, x + 18 * s, y - 2.4 * s, 8.4 * s, 3.6 * s, tone(c, 0.84));
  for (const dx of [-24, -19, 14, 19]) dot(g, x + dx * s, y - 3.4 * s, 1.9 * s, '#fdf6e3');
  const swish = Math.sin(t * 3 + ph) * 3.4 * s;
  bend(g, x - 33 * s, y - 52 * s, x - 40 * s + swish * 0.5, y - 40 * s, x - 38 * s + swish, y - 29 * s, tone(c, 0.86), 3.8 * s);
  dot(g, x - 38 * s + swish, y - 27 * s, 3.4 * s, tone(c, 0.72));
  oval(g, x, y - 45 * s, 34.5 * s, 24.5 * s, c, 0, 2.4 * s);
  g.save();
  g.beginPath();
  g.ellipse(x, y - 45 * s, 34.5 * s, 24.5 * s, 0, 0, Math.PI * 2);
  g.clip();
  oval(g, x + 15 * s, y - 32 * s, 24 * s, 16 * s, celS(c));
  oval(g, x - 12 * s, y - 56 * s, 17 * s, 9 * s, celL(c), -0.3);
  g.restore();
  rbox(g, x - 15 * s, y - 73 * s, 30 * s, 13 * s, 4.5 * s, c2 || '#c0392b', 2.1 * s);
  box(g, x + 4 * s, y - 73 * s, 11 * s, 13 * s, celS(c2 || '#c0392b'));
  for (let dx = -12; dx <= 12; dx += 6) {
    tri(g, x + (dx - 2.4) * s, y - 60.5 * s, x + (dx + 2.4) * s, y - 60.5 * s, x + dx * s, y - 55.5 * s, '#f6c453');
  }
  dot(g, x, y - 66.5 * s, 3.6 * s, '#f6c453', 1.5 * s);
  const hx = x + 34 * s;
  const hy = y - 55 * s + Math.sin(t * 1.8 + ph) * 1.1 * s;
  const earFlap = Math.sin(t * 2.2 + ph) * 0.1;
  oval(g, hx - 9 * s, hy + 1 * s, 12 * s, 16 * s, tone(c, 0.86), 0.22 + earFlap, 2.2 * s);
  oval(g, hx - 9 * s, hy + 2 * s, 7.4 * s, 11 * s, blend(c, '#f2a7b8', 0.45), 0.22 + earFlap);
  dot(g, hx, hy, 17.5 * s, c, 2.4 * s);
  g.save();
  g.beginPath();
  g.arc(hx, hy, 17.5 * s, 0, Math.PI * 2);
  g.clip();
  oval(g, hx + 10 * s, hy + 9 * s, 12 * s, 12 * s, celS(c));
  oval(g, hx - 7 * s, hy - 10 * s, 8 * s, 5 * s, celL(c), -0.5);
  g.restore();
  const trunkSway = Math.sin(t * 1.9 + ph) * 3 * s;
  g.beginPath();
  g.moveTo(hx + 13 * s, hy + 2 * s);
  g.quadraticCurveTo(hx + 24 * s + trunkSway * 0.5, hy + 16 * s, hx + 17 * s + trunkSway, hy + 30 * s);
  g.strokeStyle = c;
  g.lineWidth = 9 * s;
  g.lineCap = 'round';
  g.stroke();
  g.beginPath();
  g.moveTo(hx + 15.5 * s, hy + 4 * s);
  g.quadraticCurveTo(hx + 25 * s + trunkSway * 0.5, hy + 16 * s, hx + 19 * s + trunkSway, hy + 28 * s);
  g.strokeStyle = celS(c);
  g.lineWidth = 3.6 * s;
  g.stroke();
  dot(g, hx + 17 * s + trunkSway, hy + 30.5 * s, 4.2 * s, tone(c, 0.94), 1.8 * s);
  shape(g, [[hx + 11 * s, hy + 10 * s], [hx + 24 * s, hy + 19 * s], [hx + 10 * s, hy + 17 * s]], '#fdf6e3', 1.8 * s);
  animeEye(g, hx + 4 * s, hy - 4 * s, s * 1.0, '#33283e', isBlink(t, ph + 0.45));
  cheek(g, hx - 3 * s, hy + 4.6 * s, s);
}

function drawMonkey(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const faceTone = c2 || '#e8c39a';
  const curl = Math.sin(t * 2.6 + ph) * 0.22;
  g.save();
  g.translate(x - 13 * s, y - 24 * s);
  g.rotate(curl);
  g.beginPath();
  g.arc(-8 * s, -7 * s, 12.5 * s, Math.PI * 0.55, Math.PI * 2.05);
  g.strokeStyle = c;
  g.lineWidth = 5 * s;
  g.lineCap = 'round';
  g.stroke();
  g.restore();
  oval(g, x, y - 20 * s, 14.5 * s, 17.5 * s, c, 0, 2.2 * s);
  oval(g, x, y - 16.5 * s, 9.5 * s, 11.5 * s, faceTone, 0, 1.8 * s);
  oval(g, x + 3.5 * s, y - 11 * s, 6 * s, 7.5 * s, tone(faceTone, 0.92));
  oval(g, x - 10 * s, y - 2.6 * s, 6.4 * s, 3.4 * s, tone(c, 0.9), 0.3, 1.7 * s);
  oval(g, x + 10 * s, y - 2.6 * s, 6.4 * s, 3.4 * s, tone(c, 0.9), -0.3, 1.7 * s);
  seg(g, x - 12 * s, y - 28 * s, x - 22 * s, y - 14 * s, c, 6 * s);
  dot(g, x - 22.5 * s, y - 13 * s, 4 * s, faceTone, 1.6 * s);
  const wa = Math.sin(t * 3.8 + ph) * 2.6 * s;
  seg(g, x + 12 * s, y - 28 * s, x + 20 * s, y - 38 * s + wa * 0.4, c, 6 * s);
  dot(g, x + 20.5 * s, y - 39 * s + wa * 0.4, 4 * s, faceTone, 1.6 * s);
  g.save();
  g.translate(x + 23 * s, y - 44 * s + wa * 0.4);
  g.rotate(0.5 + Math.sin(t * 3.8 + ph) * 0.12);
  g.beginPath();
  g.arc(0, 0, 8.5 * s, Math.PI * 0.15, Math.PI * 0.95);
  g.strokeStyle = '#f6c453';
  g.lineWidth = 5.4 * s;
  g.lineCap = 'round';
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 8.5 * s, Math.PI * 0.3, Math.PI * 0.8);
  g.strokeStyle = '#e0a83a';
  g.lineWidth = 2 * s;
  g.stroke();
  g.restore();
  const hy = y - 47 * s + Math.sin(t * 2.4 + ph) * 0.9 * s;
  dot(g, x - 13.5 * s, hy, 6.4 * s, c, 2 * s);
  dot(g, x + 13.5 * s, hy, 6.4 * s, c, 2 * s);
  dot(g, x - 13.5 * s, hy, 3.4 * s, '#f2a7b8');
  dot(g, x + 13.5 * s, hy, 3.4 * s, '#f2a7b8');
  dot(g, x, hy, 13.5 * s, c, 2.3 * s);
  g.save();
  g.beginPath();
  g.arc(x, hy, 13.5 * s, 0, Math.PI * 2);
  g.clip();
  oval(g, x + 8 * s, hy + 7 * s, 9 * s, 9 * s, celS(c));
  g.restore();
  for (const dx of [-4.5, 0, 4.5]) {
    shape(g, [[x + (dx - 2.6) * s, hy - 11.5 * s], [x + (dx + 2.6) * s, hy - 11.5 * s], [x + dx * s, hy - 17.5 * s]], tone(c, 0.86), 1.6 * s);
  }
  oval(g, x, hy + 3.4 * s, 10 * s, 8.6 * s, faceTone, 0, 1.8 * s);
  const blink = isBlink(t, ph + 0.6);
  animeEye(g, x - 4.4 * s, hy - 2.4 * s, s * 1.0, '#4a2f22', blink);
  animeEye(g, x + 4.4 * s, hy - 2.4 * s, s * 1.0, '#4a2f22', blink);
  oval(g, x, hy + 5.6 * s, 5.2 * s, 3.6 * s, tone(faceTone, 0.94));
  dot(g, x - 1.8 * s, hy + 4.4 * s, 0.95 * s, tone(faceTone, 0.72));
  dot(g, x + 1.8 * s, hy + 4.4 * s, 0.95 * s, tone(faceTone, 0.72));
  g.beginPath();
  g.arc(x, hy + 6.6 * s, 3.8 * s, Math.PI * 0.15, Math.PI * 0.85);
  g.strokeStyle = OUTLINE;
  g.lineWidth = 1.8 * s;
  g.lineCap = 'round';
  g.stroke();
  cheek(g, x - 8.6 * s, hy + 3.6 * s, s * 0.95);
  cheek(g, x + 8.6 * s, hy + 3.6 * s, s * 0.95);
}

function drawPenguin(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const sway = Math.sin(t * 2.6 + ph) * 0.05;
  g.save();
  g.translate(x, y);
  g.rotate(sway);
  g.translate(-x, -y);
  oval(g, x - 7.5 * s, y - 2 * s, 7.4 * s, 3.2 * s, '#e67e22', 0, 1.7 * s);
  oval(g, x + 7.5 * s, y - 2 * s, 7.4 * s, 3.2 * s, '#d96f1a', 0, 1.7 * s);
  oval(g, x, y - 27 * s, 17.5 * s, 26.5 * s, c, 0, 2.4 * s);
  g.save();
  g.beginPath();
  g.ellipse(x, y - 27 * s, 17.5 * s, 26.5 * s, 0, 0, Math.PI * 2);
  g.clip();
  oval(g, x + 10 * s, y - 16 * s, 12 * s, 19 * s, celS(c));
  oval(g, x - 9 * s, y - 42 * s, 8 * s, 10 * s, tone(c, 1.14), -0.4);
  g.restore();
  oval(g, x, y - 20.5 * s, 11.8 * s, 19.5 * s, '#ffffff', 0, 1.9 * s);
  oval(g, x + 4.5 * s, y - 12 * s, 7.4 * s, 11 * s, '#dcebf7');
  const wa = Math.sin(t * 4.4 + ph) * 0.3;
  oval(g, x - 17.5 * s, y - 29 * s, 5.4 * s, 14.5 * s, tone(c, 0.92), 0.38, 2 * s);
  g.save();
  g.translate(x + 15 * s, y - 40 * s);
  g.rotate(-0.9 + wa);
  oval(g, 3 * s, 8 * s, 5.2 * s, 13.5 * s, tone(c, 0.88), 0, 2 * s);
  g.restore();
  const blink = isBlink(t, ph + 0.1);
  animeEye(g, x - 5.6 * s, y - 45 * s, s * 1.05, '#2c4a6e', blink);
  animeEye(g, x + 5.6 * s, y - 45 * s, s * 1.05, '#2c4a6e', blink);
  shape(g, [[x - 4.4 * s, y - 41 * s], [x + 4.4 * s, y - 41 * s], [x, y - 35.6 * s]], '#e67e22', 1.8 * s);
  shape(g, [[x, y - 41 * s], [x + 4.4 * s, y - 41 * s], [x, y - 35.6 * s]], '#c95f16');
  cheek(g, x - 10.6 * s, y - 39.6 * s, s * 1.05);
  cheek(g, x + 10.6 * s, y - 39.6 * s, s * 1.05);
  rbox(g, x - 11.5 * s, y - 37 * s, 23 * s, 6.8 * s, 3.4 * s, c2 || '#c0392b', 2 * s);
  box(g, x + 3 * s, y - 37 * s, 8.5 * s, 6.8 * s, celS(c2 || '#c0392b'));
  const flutter = Math.sin(t * 3.2 + ph) * 2.4 * s;
  shape(g, [[x + 6 * s, y - 31 * s], [x + 13 * s, y - 31 * s], [x + 14 * s + flutter, y - 16 * s], [x + 7 * s + flutter, y - 16 * s]],
    c2 || '#c0392b', 1.9 * s);
  seg(g, x + 7.6 * s + flutter, y - 20.5 * s, x + 13.6 * s + flutter, y - 20.5 * s, tone(c2 || '#c0392b', 0.75), 2.2 * s);
  g.restore();
}

// ---------- fairground & garden props ----------

function drawKite(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  shape(g, [[x, y - 35 * s], [x + 23 * s, y], [x, y + 41 * s], [x - 23 * s, y]], c, 2.3 * s);
  shape(g, [[x, y - 35 * s], [x + 23 * s, y], [x, y]], c2 || '#fdf6e3', 1.9 * s);
  shape(g, [[x, y], [x - 23 * s, y], [x, y + 41 * s]], tone(c, 0.86), 1.9 * s);
  shape(g, [[x, y], [x + 23 * s, y], [x, y + 41 * s]], celS(c));
  seg(g, x, y - 35 * s, x, y + 41 * s, tone(c, 0.7), 1.8 * s);
  seg(g, x - 23 * s, y, x + 23 * s, y, tone(c, 0.7), 1.8 * s);
  dot(g, x, y - 12 * s, 4.6 * s, '#fdf6e3', 1.7 * s);
  dot(g, x - 1.4 * s, y - 13.4 * s, 1.3 * s, 'rgba(255,255,255,0.9)');
  const sway = Math.sin(t * 2.4 + ph) * 5 * s;
  g.beginPath();
  g.moveTo(x, y + 41 * s);
  g.quadraticCurveTo(x + 15 * s + sway, y + 62 * s, x - 3 * s + sway * 1.4, y + 86 * s);
  g.strokeStyle = 'rgba(80,70,90,0.8)';
  g.lineWidth = 1.9 * s;
  g.stroke();
  [[9, 54], [4, 70], [-2, 83]].forEach(([dx, dy], i) => {
    const bx = x + dx * s + sway * (0.6 + i * 0.35);
    const byy = y + dy * s;
    const rot = Math.sin(t * 3.4 + ph + i) * 0.35;
    g.save();
    g.translate(bx, byy);
    g.rotate(rot);
    shape(g, [[-7 * s, -3.4 * s], [0, 0], [-7 * s, 3.4 * s]], i % 2 ? c : (c2 || '#f6c453'), 1.5 * s);
    shape(g, [[7 * s, -3.4 * s], [0, 0], [7 * s, 3.4 * s]], i % 2 ? tone(c, 0.88) : tone(c2 || '#f6c453', 0.9), 1.5 * s);
    dot(g, 0, 0, 1.9 * s, '#fdf6e3', 1.2 * s);
    g.restore();
  });
}

function drawUmbrella(g, el) {
  const { x, y, s, c, c2 } = el;
  seg(g, x, y, x, y - 60 * s, '#6b4630', 3.8 * s);
  g.beginPath();
  g.arc(x - 4.4 * s, y - 3 * s, 4.4 * s, 0, Math.PI * 1.1);
  g.strokeStyle = '#6b4630';
  g.lineWidth = 3.4 * s;
  g.lineCap = 'round';
  g.stroke();
  const panels = 6;
  for (let i = 0; i < panels; i++) {
    const a0 = Math.PI + (i / panels) * Math.PI;
    const a1 = Math.PI + ((i + 1) / panels) * Math.PI;
    const panelTone = i % 2 ? (c2 || '#fdf6e3') : c;
    g.beginPath();
    g.moveTo(x, y - 57 * s);
    g.arc(x, y - 57 * s, 39 * s, a0, a1);
    g.quadraticCurveTo(
      x + Math.cos((a0 + a1) / 2) * 33 * s, y - 57 * s + Math.sin((a0 + a1) / 2) * 33 * s - 4.5 * s,
      x + Math.cos(a0) * 39 * s, y - 57 * s + Math.sin(a0) * 39 * s);
    g.closePath();
    paintPath(g, panelTone, 2 * s);
    if (i >= 4) {
      g.save();
      g.clip();
      box(g, x + 16 * s, y - 98 * s, 24 * s, 44 * s, 'rgba(55,50,94,0.22)');
      g.restore();
    }
  }
  oval(g, x - 17 * s, y - 82 * s, 10 * s, 5 * s, 'rgba(255,255,255,0.5)', -0.55);
  seg(g, x, y - 95 * s, x, y - 104 * s, '#6b4630', 3.2 * s);
  dot(g, x, y - 105.5 * s, 2.8 * s, '#f6c453', 1.4 * s);
}

function drawBench(g, el) {
  const { x, y, s, c } = el;
  for (const side of [-1, 1]) {
    const lx = x + side * 29 * s;
    seg(g, lx, y - 40 * s, lx, y - 2 * s, '#3a3f52', 5 * s);
    seg(g, lx, y - 19 * s, lx + side * 7 * s, y - 19 * s, '#3a3f52', 4.4 * s);
    g.beginPath();
    g.arc(lx + side * 6 * s, y - 24 * s, 5 * s, 0, Math.PI * 2);
    g.strokeStyle = '#3a3f52';
    g.lineWidth = 3.4 * s;
    g.stroke();
    oval(g, lx, y - 1.6 * s, 6 * s, 2.6 * s, '#3a3f52');
  }
  for (const [yy, h] of [[-40, 6.4], [-30, 6.4], [-19.5, 7.5]]) {
    rbox(g, x - 35 * s, y + yy * s, 70 * s, h * s, 3 * s, c, 2 * s);
    box(g, x + 12 * s, y + yy * s, 23 * s, h * s, celS(c));
    seg(g, x - 30 * s, y + (yy + h * 0.38) * s, x + 30 * s, y + (yy + h * 0.38) * s, tone(c, 0.86), 1.5 * s);
  }
}

function drawBarrel(g, el) {
  const { x, y, s, c } = el;
  g.beginPath();
  g.moveTo(x - 13 * s, y - 38 * s);
  g.quadraticCurveTo(x - 18.5 * s, y - 19 * s, x - 13 * s, y);
  g.lineTo(x + 13 * s, y);
  g.quadraticCurveTo(x + 18.5 * s, y - 19 * s, x + 13 * s, y - 38 * s);
  g.closePath();
  paintPath(g, c, 2.2 * s);
  g.save();
  g.clip();
  box(g, x + 5 * s, y - 39 * s, 14 * s, 40 * s, celS(c));
  g.strokeStyle = tone(c, 0.84);
  g.lineWidth = 1.7 * s;
  for (const dx of [-8, -2.5, 3]) {
    g.beginPath();
    g.moveTo(x + dx * s, y - 38 * s);
    g.quadraticCurveTo(x + (dx - 2.6) * s, y - 19 * s, x + dx * s, y);
    g.stroke();
  }
  box(g, x - 19 * s, y - 31 * s, 38 * s, 4.8 * s, '#4a5064');
  box(g, x - 19 * s, y - 12.5 * s, 38 * s, 4.8 * s, '#4a5064');
  box(g, x - 19 * s, y - 31 * s, 38 * s, 1.8 * s, '#7d84a0');
  box(g, x - 19 * s, y - 12.5 * s, 38 * s, 1.8 * s, '#7d84a0');
  g.restore();
  oval(g, x, y - 38 * s, 13.5 * s, 4.6 * s, celL(c), 0, 2 * s);
  oval(g, x, y - 38 * s, 8.5 * s, 2.8 * s, tone(c, 0.92));
}

function drawCrate(g, el) {
  const { x, y, s, c } = el;
  rbox(g, x - 19.5 * s, y - 35 * s, 39 * s, 35 * s, 2.5 * s, c, 2.3 * s);
  g.save();
  g.beginPath();
  g.roundRect(x - 19.5 * s, y - 35 * s, 39 * s, 35 * s, 2.5 * s);
  g.clip();
  box(g, x + 7 * s, y - 35 * s, 13 * s, 35 * s, celS(c));
  g.strokeStyle = tone(c, 0.84);
  g.lineWidth = 1.6 * s;
  for (const yy of [-26, -17, -8]) seg(g, x - 19.5 * s, y + yy * s, x + 19.5 * s, y + yy * s, tone(c, 0.84), 1.6 * s);
  g.restore();
  g.strokeStyle = tone(c, 0.7);
  g.lineWidth = 3.4 * s;
  g.lineCap = 'round';
  g.strokeRect(x - 16.5 * s, y - 32 * s, 33 * s, 29 * s);
  seg(g, x - 16.5 * s, y - 32 * s, x + 16.5 * s, y - 3 * s, tone(c, 0.76), 3.2 * s);
  seg(g, x + 16.5 * s, y - 32 * s, x - 16.5 * s, y - 3 * s, tone(c, 0.76), 3.2 * s);
  for (const [dx, dy] of [[-16.5, -32], [16.5, -32], [-16.5, -3], [16.5, -3]]) {
    dot(g, x + dx * s, y + dy * s, 1.7 * s, tone(c, 0.58));
  }
}

function drawSnowball(g, el) {
  const { x, y, s, t, ph } = el;
  for (const [dx, dy, r, ballTone] of [[-16, -13, 14.5, '#ffffff'], [14, -11, 12.5, '#f2f7fd'], [0, -25, 11.5, '#ffffff']]) {
    dot(g, x + dx * s, y + dy * s, r * s, ballTone, 2.1 * s);
    g.save();
    g.beginPath();
    g.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
    g.clip();
    oval(g, x + (dx + r * 0.45) * s, y + (dy + r * 0.5) * s, r * 0.8 * s, r * 0.62 * s, '#c9dcf2');
    oval(g, x + (dx - r * 0.38) * s, y + (dy - r * 0.44) * s, r * 0.42 * s, r * 0.26 * s, '#ffffff', -0.5);
    g.restore();
  }
  for (const [dx, dy, f] of [[-20, -22, 0], [4, -33, 0.4], [18, -18, 0.75]]) {
    const twinkle = 0.5 + 0.5 * Math.sin(t * 3.4 + ph * 3 + f * 6.28);
    const r = (2.6 + twinkle * 2.4) * s;
    g.strokeStyle = `rgba(255,255,255,${0.45 + twinkle * 0.55})`;
    g.lineWidth = 1.7 * s;
    g.lineCap = 'round';
    seg(g, x + dx * s - r, y + dy * s, x + dx * s + r, y + dy * s, g.strokeStyle, 1.7 * s);
    seg(g, x + dx * s, y + dy * s - r, x + dx * s, y + dy * s + r, g.strokeStyle, 1.7 * s);
  }
}

function drawIgloo(g, el) {
  const { x, y, s, c, t, ph } = el;
  const baseTone = c || '#eef6fb';
  g.beginPath();
  g.arc(x, y, 47 * s, Math.PI, 0);
  g.closePath();
  paintPath(g, baseTone, 2.4 * s);
  g.save();
  g.beginPath();
  g.arc(x, y, 47 * s, Math.PI, 0);
  g.closePath();
  g.clip();
  oval(g, x + 26 * s, y - 12 * s, 30 * s, 34 * s, '#c9dcf2');
  oval(g, x - 20 * s, y - 34 * s, 17 * s, 9 * s, '#ffffff', -0.5);
  g.strokeStyle = 'rgba(120,160,200,0.6)';
  g.lineWidth = 2 * s;
  for (const r of [47, 35, 23]) {
    g.beginPath();
    g.arc(x, y, r * s, Math.PI, 0);
    g.stroke();
  }
  for (const dx of [-34, -17, 0, 17, 34]) {
    const top = Math.sqrt(Math.max(0, 47 * 47 - dx * dx));
    seg(g, x + dx * s, y - top * s, x + dx * s, y, 'rgba(120,160,200,0.45)', 1.9 * s);
  }
  g.restore();
  halo(g, x + 19 * s, y - 8 * s, 20 * s, '#ffd76e', 0.4);
  g.beginPath();
  g.arc(x + 19 * s, y, 15.5 * s, Math.PI, 0);
  g.closePath();
  paintPath(g, '#d7e9f6', 2.2 * s);
  g.beginPath();
  g.arc(x + 19 * s, y, 9.5 * s, Math.PI, 0);
  g.closePath();
  paintPath(g, '#5d7d94', 1.9 * s);
  oval(g, x + 19 * s, y - 4 * s, 6 * s, 4.4 * s, '#ffd76e');
  const twinkle = 0.5 + 0.5 * Math.sin(t * 3 + ph * 3);
  dot(g, x - 26 * s, y - 30 * s, (1.4 + twinkle) * s, `rgba(255,255,255,${0.5 + twinkle * 0.5})`);
  dot(g, x + 8 * s, y - 42 * s, (1.1 + twinkle * 0.8) * s, `rgba(255,255,255,${0.45 + twinkle * 0.5})`);
}

function drawDome(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  g.beginPath();
  g.arc(x, y, 53 * s, Math.PI, 0);
  g.closePath();
  paintPath(g, c, 2.4 * s);
  g.save();
  g.beginPath();
  g.arc(x, y, 53 * s, Math.PI, 0);
  g.closePath();
  g.clip();
  oval(g, x + 28 * s, y - 14 * s, 32 * s, 38 * s, celS(c));
  shape(g, [[x - 40 * s, y], [x - 14 * s, y - 53 * s], [x - 2 * s, y - 53 * s], [x - 26 * s, y]],
    'rgba(255,255,255,0.4)');
  shape(g, [[x - 20 * s, y], [x - 4 * s, y - 50 * s], [x + 2 * s, y - 50 * s], [x - 13 * s, y]],
    'rgba(255,255,255,0.28)');
  g.strokeStyle = tone(c, 0.78);
  g.lineWidth = 2.3 * s;
  for (const dx of [-37, -18.5, 0, 18.5, 37]) {
    g.beginPath();
    g.ellipse(x, y, Math.abs(dx) * s + 4 * s, 53 * s, 0, Math.PI, 0);
    g.stroke();
  }
  g.beginPath();
  g.ellipse(x, y - 27 * s, 47 * s, 10.5 * s, 0, 0, Math.PI * 2);
  g.stroke();
  g.restore();
  rbox(g, x - 12.5 * s, y - 35 * s, 25 * s, 35 * s, 11 * s, c2 || '#3a4a5a', 2.3 * s);
  rbox(g, x - 7.5 * s, y - 30 * s, 15 * s, 13 * s, 5 * s, '#ffe9a8', 1.9 * s);
  dot(g, x + 6.4 * s, y - 15 * s, 2.4 * s, '#f6c453', 1.4 * s);
  for (const dx of [-31, 31]) {
    halo(g, x + dx * s, y - 26 * s, 13 * s, '#ffd76e', 0.45);
    dot(g, x + dx * s, y - 26 * s, 6.4 * s, '#ffe9a8', 2.1 * s);
    dot(g, x + (dx - 2) * s, y - 28.4 * s, 1.8 * s, 'rgba(255,255,255,0.9)');
  }
  seg(g, x, y - 53 * s, x, y - 67 * s, tone(c, 0.7), 3.2 * s);
  halo(g, x, y - 70.5 * s, 11 * s, '#e4574d', 0.3 + 0.3 * (0.5 + 0.5 * Math.sin(t * 4.2 + ph)));
  dot(g, x, y - 70.5 * s, 3.9 * s, '#e4574d', 1.8 * s);
  rbox(g, x - 55 * s, y - 5 * s, 110 * s, 6 * s, 3 * s, tone(c, 0.72), 1.9 * s);
}

function drawDish(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  shape(g, [[x - 9 * s, y], [x - 3 * s, y - 30 * s], [x + 3 * s, y - 30 * s], [x + 9 * s, y]], tone(c, 0.76), 2 * s);
  oval(g, x, y - 1.8 * s, 13 * s, 3.6 * s, tone(c, 0.66), 0, 1.8 * s);
  g.save();
  g.translate(x, y - 44 * s);
  g.rotate(-0.42);
  g.beginPath();
  g.ellipse(0, 0, 31 * s, 13.5 * s, 0, 0, Math.PI * 2);
  paintPath(g, c, 2.3 * s);
  g.save();
  g.clip();
  oval(g, 12 * s, 5 * s, 22 * s, 10 * s, celS(c));
  oval(g, -12 * s, -5 * s, 14 * s, 6 * s, celL(c), -0.3);
  g.strokeStyle = tone(c, 0.82);
  g.lineWidth = 1.8 * s;
  g.beginPath();
  g.ellipse(0, 0, 21 * s, 8.6 * s, 0, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.ellipse(0, 0, 11 * s, 4.4 * s, 0, 0, Math.PI * 2);
  g.stroke();
  g.restore();
  dot(g, 0, 0, 3.4 * s, tone(c, 0.72), 1.6 * s);
  g.restore();
  seg(g, x, y - 44 * s, x + 21 * s, y - 67 * s, tone(c, 0.8), 3.2 * s);
  halo(g, x + 23 * s, y - 69 * s, 12 * s, c2 || '#e4574d', 0.4 + 0.25 * Math.sin(t * 3.4 + ph));
  dot(g, x + 23 * s, y - 69 * s, 4.6 * s, c2 || '#e4574d', 1.8 * s);
  for (let i = 0; i < 3; i++) {
    const f = (((t * 0.4 + ph * 0.23 + i / 3) % 1) + 1) % 1;
    g.beginPath();
    g.arc(x + 23 * s, y - 69 * s, (7 + f * 17) * s, -1.25, 0.35);
    g.strokeStyle = `rgba(255,150,140,${0.75 * (1 - f)})`;
    g.lineWidth = 2.5 * s;
    g.lineCap = 'round';
    g.stroke();
  }
}

function drawFlag(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  oval(g, x, y - 1.8 * s, 9 * s, 3.2 * s, '#8a8f98', 0, 1.7 * s);
  seg(g, x, y - 2 * s, x, y - 76 * s, '#9aa0ac', 3.8 * s);
  seg(g, x - 1.2 * s, y - 4 * s, x - 1.2 * s, y - 74 * s, '#c6ccd6', 1.5 * s);
  dot(g, x, y - 78.5 * s, 3.6 * s, '#d9a441', 1.6 * s);
  const w1 = Math.sin(t * 5.4 + ph * 2) * 3.2 * s;
  const w2 = Math.sin(t * 5.4 + ph * 2 + 1.1) * 4.6 * s;
  g.beginPath();
  g.moveTo(x, y - 75 * s);
  g.quadraticCurveTo(x + 20 * s, y - 73 * s + w1, x + 40 * s, y - 67 * s + w2);
  g.quadraticCurveTo(x + 20 * s, y - 61 * s + w1, x, y - 56 * s);
  g.closePath();
  paintPath(g, c, 2.1 * s);
  g.save();
  g.clip();
  box(g, x + 24 * s, y - 80 * s, 18 * s, 28 * s, celS(c));
  g.restore();
  dot(g, x + 14 * s, y - 65.5 * s + w1 * 0.55, 5 * s, c2 || '#fdf6e3', 1.7 * s);
  dot(g, x + 12.6 * s, y - 67 * s + w1 * 0.55, 1.5 * s, 'rgba(255,255,255,0.9)');
}

// ---------- landmarks ----------

function drawFerris(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const cy = y - 80 * s;
  seg(g, x, cy, x - 36 * s, y, tone(c, 0.74), 5.4 * s);
  seg(g, x, cy, x + 36 * s, y, tone(c, 0.68), 5.4 * s);
  seg(g, x - 24 * s, y - 26 * s, x + 24 * s, y - 26 * s, tone(c, 0.8), 3.4 * s);
  oval(g, x - 36 * s, y - 1.8 * s, 8 * s, 3 * s, tone(c, 0.66));
  oval(g, x + 36 * s, y - 1.8 * s, 8 * s, 3 * s, tone(c, 0.66));
  const rot = t * 0.16 + ph;
  g.beginPath();
  g.arc(x, cy, 63 * s, 0, Math.PI * 2);
  g.strokeStyle = c;
  g.lineWidth = 4.6 * s;
  g.stroke();
  g.beginPath();
  g.arc(x, cy, 45 * s, 0, Math.PI * 2);
  g.strokeStyle = tone(c, 1.14);
  g.lineWidth = 2.5 * s;
  g.stroke();
  const cabinTones = [c2 || '#e4574d', '#f2a03d', '#57a75e', '#4a90c9', '#9b6bc9', '#e88ca0', '#3fb8af', '#f6c453'];
  for (let i = 0; i < 8; i++) {
    const a = rot + (i / 8) * Math.PI * 2;
    const px = x + Math.cos(a) * 63 * s;
    const py = cy + Math.sin(a) * 63 * s;
    seg(g, x, cy, px, py, tone(c, 0.86), 2.3 * s);
    const twinkle = 0.5 + 0.5 * Math.sin(t * 4 + i * 1.7 + ph);
    dot(g, x + Math.cos(a + 0.39) * 63 * s, cy + Math.sin(a + 0.39) * 63 * s, 2.6 * s,
      twinkle > 0.5 ? '#ffd76e' : '#ff9d76');
    const sway = Math.sin(t * 1.8 + i * 0.9 + ph) * 0.05;
    g.save();
    g.translate(px, py);
    g.rotate(sway);
    seg(g, 0, 0, 0, 5 * s, tone(c, 0.7), 2.6 * s);
    shape(g, [[-11 * s, 9 * s], [11 * s, 9 * s], [0, 1.5 * s]], tone(cabinTones[i], 0.82), 1.8 * s);
    rbox(g, -9.5 * s, 9 * s, 19 * s, 15 * s, 4.5 * s, cabinTones[i], 2 * s);
    box(g, 2.5 * s, 9 * s, 7 * s, 15 * s, celS(cabinTones[i]));
    rbox(g, -5.5 * s, 12 * s, 11 * s, 7.5 * s, 2.5 * s, '#ffe9a8', 1.6 * s);
    g.restore();
  }
  halo(g, x, cy, 17 * s, '#ffd76e', 0.5);
  dot(g, x, cy, 7.5 * s, '#d9a441', 2.1 * s);
  dot(g, x - 2.4 * s, cy - 2.6 * s, 2 * s, 'rgba(255,255,255,0.9)');
}

function drawTorii(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const beamTone = c2 || '#3a2a3e';
  for (const dx of [-34, 34]) {
    rbox(g, x + (dx - 6) * s, y - 96 * s, 12 * s, 96 * s, 4 * s, c, 2.2 * s);
    box(g, x + (dx + 1.5) * s, y - 96 * s, 4.5 * s, 96 * s, celS(c));
    rbox(g, x + (dx - 10) * s, y - 12 * s, 20 * s, 12 * s, 3 * s, '#9a8f7d', 2 * s);
  }
  shape(g, [[x - 62 * s, y - 118 * s], [x - 52 * s, y - 104 * s], [x + 52 * s, y - 104 * s],
    [x + 62 * s, y - 118 * s], [x + 56 * s, y - 96 * s], [x - 56 * s, y - 96 * s]], beamTone, 2.4 * s);
  rbox(g, x - 50 * s, y - 84 * s, 100 * s, 9 * s, 3 * s, c, 2.2 * s);
  box(g, x + 18 * s, y - 84 * s, 32 * s, 9 * s, celS(c));
  rbox(g, x - 7 * s, y - 96 * s, 14 * s, 20 * s, 2.5 * s, '#fdf6e3', 2 * s);
  dot(g, x, y - 86 * s, 3.4 * s, c, 1.4 * s);
  for (const dx of [-34, 0, 34]) {
    const sway = Math.sin(t * 1.9 + ph + dx) * 3 * s;
    shape(g, [[x + (dx - 4) * s, y - 75 * s], [x + (dx + 4) * s, y - 75 * s],
      [x + dx * s + sway, y - 58 * s]], '#ffffff', 1.6 * s);
  }
}

function drawShrine(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const roofTone = c2 || '#3e5e6e';
  rbox(g, x - 52 * s, y - 10 * s, 104 * s, 10 * s, 3 * s, '#b8ab90', 2 * s);
  rbox(g, x - 42 * s, y - 19 * s, 84 * s, 9 * s, 3 * s, '#c9bb9e', 2 * s);
  rbox(g, x - 40 * s, y - 64 * s, 80 * s, 46 * s, 3 * s, c, 2.3 * s);
  box(g, x + 14 * s, y - 64 * s, 26 * s, 46 * s, celS(c));
  rbox(g, x - 26 * s, y - 56 * s, 22 * s, 38 * s, 2 * s, '#8a5a38', 2 * s);
  rbox(g, x + 4 * s, y - 56 * s, 22 * s, 38 * s, 2 * s, '#96683f', 2 * s);
  for (const dx of [-15, 15]) {
    rbox(g, x + (dx - 7) * s, y - 52 * s, 14 * s, 16 * s, 2 * s, '#ffe9a8', 1.7 * s);
    seg(g, x + dx * s, y - 52 * s, x + dx * s, y - 36 * s, '#8a5a38', 1.6 * s);
  }
  dot(g, x - 1 * s, y - 34 * s, 2.2 * s, '#d9a441', 1.2 * s);
  dot(g, x + 1 * s, y - 34 * s, 2.2 * s, '#d9a441', 1.2 * s);
  shape(g, [[x - 58 * s, y - 62 * s], [x - 30 * s, y - 88 * s], [x + 30 * s, y - 88 * s],
    [x + 58 * s, y - 62 * s], [x + 44 * s, y - 58 * s], [x - 44 * s, y - 58 * s]], roofTone, 2.5 * s);
  shape(g, [[x + 8 * s, y - 88 * s], [x + 30 * s, y - 88 * s], [x + 58 * s, y - 62 * s],
    [x + 44 * s, y - 58 * s], [x + 8 * s, y - 58 * s]], celS(roofTone));
  g.strokeStyle = tone(roofTone, 0.8);
  g.lineWidth = 1.7 * s;
  for (let i = -3; i <= 3; i++) {
    g.beginPath();
    g.moveTo(x + i * 13 * s, y - 86 * s);
    g.quadraticCurveTo(x + i * 15 * s, y - 72 * s, x + i * 16.5 * s, y - 60 * s);
    g.stroke();
  }
  rbox(g, x - 32 * s, y - 95 * s, 64 * s, 8 * s, 3.5 * s, tone(roofTone, 0.85), 2 * s);
  dot(g, x - 34 * s, y - 92 * s, 4.5 * s, '#d9a441', 1.7 * s);
  dot(g, x + 34 * s, y - 92 * s, 4.5 * s, '#d9a441', 1.7 * s);
  const sway = Math.sin(t * 1.6 + ph) * 2.4 * s;
  seg(g, x + sway * 0.3, y - 58 * s, x + sway, y - 30 * s, '#c9a86a', 3 * s);
  dot(g, x + sway, y - 27 * s, 3.6 * s, '#e4574d', 1.5 * s);
  for (const dx of [-46, 46]) {
    const ls = Math.sin(t * 1.8 + ph + dx) * 2 * s;
    oval(g, x + dx * s + ls, y - 48 * s, 7 * s, 8.5 * s, '#e4574d', 0, 1.9 * s);
    oval(g, x + (dx - 2) * s + ls, y - 51 * s, 2.6 * s, 3.4 * s, celL('#e4574d'));
  }
}

function drawSakura(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const sway = Math.sin(t * 1.0 + ph) * 2.2 * s;
  shape(g, [[x - 7 * s, y], [x - 2 * s, y - 34 * s], [x + 5 * s, y - 34 * s], [x + 8 * s, y]], '#5e4638', 2 * s);
  bend(g, x, y - 26 * s, x - 14 * s, y - 38 * s, x - 24 * s + sway, y - 48 * s, '#5e4638', 6 * s);
  bend(g, x + 2 * s, y - 28 * s, x + 14 * s, y - 40 * s, x + 24 * s + sway, y - 50 * s, '#5e4638', 6 * s);
  bend(g, x + 1 * s, y - 30 * s, x + 2 * s, y - 46 * s, x + sway, y - 58 * s, '#5e4638', 5 * s);
  const deepTone = c2 || '#e88ca0';
  const canopy = [[-27, -56, 20], [27, -58, 20], [-13, -74, 21], [14, -76, 20], [0, -63, 23], [-34, -42, 14], [35, -44, 14]];
  for (const [dx, dy, r] of canopy) {
    const cxp = x + dx * s + sway;
    const cyp = y + dy * s;
    dot(g, cxp, cyp, r * s, c, 2.2 * s);
    g.save();
    g.beginPath();
    g.arc(cxp, cyp, r * s, 0, Math.PI * 2);
    g.clip();
    oval(g, cxp + r * 0.45 * s, cyp + r * 0.55 * s, r * 0.85 * s, r * 0.62 * s, celS(c));
    oval(g, cxp - r * 0.38 * s, cyp - r * 0.45 * s, r * 0.42 * s, r * 0.26 * s, celL(c), -0.5);
    g.restore();
  }
  for (const [dx, dy] of [[-30, -62], [-8, -82], [18, -68], [30, -50], [2, -52], [-18, -46], [10, -84]]) {
    const bx = x + dx * s + sway;
    const by = y + dy * s;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      dot(g, bx + Math.cos(a) * 2.8 * s, by + Math.sin(a) * 2.8 * s, 2.3 * s, deepTone);
    }
    dot(g, bx, by, 1.5 * s, '#fff3b0');
  }
  for (let i = 0; i < 4; i++) {
    const f = (((t * 0.11 + ph * 0.23 + i / 4) % 1) + 1) % 1;
    const px = x + (-26 + f * 62 + Math.sin(f * 11 + ph + i * 2) * 7) * s;
    const py = y + (-66 + f * 62) * s;
    g.save();
    g.translate(px, py);
    g.rotate(f * 9 + ph + i);
    oval(g, 0, 0, 4.2 * s, 2.6 * s, tone(c, 1.12), 0, 1.1 * s);
    g.restore();
  }
}

// ---------- reef ----------

function drawCoral(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const sway = Math.sin(t * 1.1 + ph) * 1.6 * s;
  const branch = (bx, by, ang, len, w, depth) => {
    const ex = bx + Math.sin(ang) * len + sway * depth * 0.4;
    const ey = by - Math.cos(ang) * len;
    seg(g, bx, by, ex, ey, depth % 2 ? tone(c, 0.92) : c, w);
    dot(g, ex, ey, w * 0.62, celL(c), 1.2 * s);
    if (depth <= 0) return;
    branch(ex, ey, ang - 0.42, len * 0.72, w * 0.74, depth - 1);
    branch(ex, ey, ang + 0.38, len * 0.76, w * 0.74, depth - 1);
  };
  branch(x, y, -0.08, 26 * s, 8.5 * s, 3);
  branch(x - 13 * s, y, -0.5, 17 * s, 6.5 * s, 2);
  branch(x + 14 * s, y, 0.48, 18 * s, 6.5 * s, 2);
  const puffTone = c2 || '#e88ca0';
  for (const [dx, r] of [[-20, 8], [21, 7], [-6, 6]]) {
    dot(g, x + dx * s, y - r * 0.55 * s, r * s, puffTone, 1.8 * s);
    dot(g, x + (dx - r * 0.3) * s, y - r * 0.95 * s, r * 0.34 * s, celL(puffTone));
  }
}

function drawJellyfish(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const pulse = 1 + Math.sin(t * 2.4 + ph * 2) * 0.07;
  const bob = Math.sin(t * 1.3 + ph) * 3 * s;
  g.save();
  g.globalAlpha *= 0.92;
  g.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const tx = x + i * 8.5 * s;
    g.strokeStyle = tone(c, 0.9);
    g.lineWidth = 3.4 * s;
    g.beginPath();
    g.moveTo(tx, y + 8 * s + bob);
    g.bezierCurveTo(tx + Math.sin(t * 2.2 + ph + i) * 6 * s, y + 24 * s + bob,
      tx - Math.sin(t * 1.9 + ph + i * 1.4) * 7 * s, y + 38 * s + bob,
      tx + Math.sin(t * 2.6 + ph + i * 2) * 5 * s, y + (50 - Math.abs(i) * 4) * s + bob);
    g.stroke();
  }
  for (const dx of [-7, 0, 7]) {
    oval(g, x + dx * s, y + 18 * s + bob, 5 * s, 11 * s, c2 || celL(c), Math.sin(t * 2 + ph + dx) * 0.16, 1.5 * s);
  }
  g.beginPath();
  g.ellipse(x, y + bob, 24 * s * pulse, 20 * s / pulse, 0, Math.PI, 0);
  g.quadraticCurveTo(x + 24 * s * pulse, y + 11 * s + bob, x + 15 * s, y + 9 * s + bob);
  g.quadraticCurveTo(x + 7 * s, y + 14 * s + bob, x, y + 9 * s + bob);
  g.quadraticCurveTo(x - 7 * s, y + 14 * s + bob, x - 15 * s, y + 9 * s + bob);
  g.quadraticCurveTo(x - 24 * s * pulse, y + 11 * s + bob, x - 24 * s * pulse, y + bob);
  g.closePath();
  paintPath(g, c, 2.3 * s);
  oval(g, x - 9 * s, y - 11 * s + bob, 8 * s, 4.6 * s, celL(c), -0.5);
  for (const [dx, dy] of [[10, -9], [15, -2], [-15, -3], [3, -14]]) {
    dot(g, x + dx * s, y + dy * s + bob, 2.6 * s, tone(c, 0.82));
  }
  g.restore();
  animeEye(g, x - 7 * s, y - 2 * s + bob, s * 0.9, '#5e3a6e', isBlink(t, ph));
  animeEye(g, x + 7 * s, y - 2 * s + bob, s * 0.9, '#5e3a6e', isBlink(t, ph));
  cheek(g, x - 13 * s, y + 3 * s + bob, s * 0.9);
  cheek(g, x + 13 * s, y + 3 * s + bob, s * 0.9);
  g.beginPath();
  g.arc(x, y + 3.4 * s + bob, 2.8 * s, Math.PI * 0.15, Math.PI * 0.85);
  g.strokeStyle = tone(c, 0.55);
  g.lineWidth = 1.8 * s;
  g.lineCap = 'round';
  g.stroke();
}

function drawTurtle(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const paddle = Math.sin(t * 2.6 + ph * 2) * 0.35;
  const bob = Math.sin(t * 1.5 + ph) * 2 * s;
  oval(g, x - 24 * s, y + 9 * s + bob, 13 * s, 5.5 * s, tone(c, 0.9), 0.5 + paddle, 2 * s);
  oval(g, x + 16 * s, y + 12 * s + bob, 12 * s, 5 * s, tone(c, 0.9), -0.4 - paddle, 2 * s);
  dot(g, x + 33 * s, y - 4 * s + bob, 10.5 * s, celL(c), 2.2 * s);
  animeEye(g, x + 37 * s, y - 6 * s + bob, s, '#2c4a3e', isBlink(t, ph + 0.4));
  cheek(g, x + 31 * s, y + 1 * s + bob, s * 0.9);
  g.beginPath();
  g.arc(x + 39 * s, y + 1 * s + bob, 2.8 * s, Math.PI * 0.1, Math.PI * 0.75);
  g.strokeStyle = tone(c, 0.55);
  g.lineWidth = 1.8 * s;
  g.lineCap = 'round';
  g.stroke();
  const shellTone = c2 || '#3e7d5a';
  g.beginPath();
  g.ellipse(x, y + 4 * s + bob, 31 * s, 21 * s, 0, Math.PI, 0);
  g.quadraticCurveTo(x + 31 * s, y + 12 * s + bob, x, y + 13 * s + bob);
  g.quadraticCurveTo(x - 31 * s, y + 12 * s + bob, x - 31 * s, y + 4 * s + bob);
  g.closePath();
  paintPath(g, shellTone, 2.4 * s);
  g.save();
  g.beginPath();
  g.ellipse(x, y + 4 * s + bob, 31 * s, 21 * s, 0, Math.PI, 0);
  g.lineTo(x - 31 * s, y + 13 * s + bob);
  g.lineTo(x + 31 * s, y + 13 * s + bob);
  g.closePath();
  g.clip();
  oval(g, x + 14 * s, y + 8 * s + bob, 24 * s, 13 * s, celS(shellTone));
  oval(g, x - 13 * s, y - 12 * s + bob, 13 * s, 6 * s, celL(shellTone), -0.45);
  g.strokeStyle = tone(shellTone, 0.72);
  g.lineWidth = 2 * s;
  for (const dx of [-19, -6, 7, 20]) {
    g.beginPath();
    g.moveTo(x + dx * s, y - 16 * s + bob);
    g.quadraticCurveTo(x + (dx + 3) * s, y - 2 * s + bob, x + dx * s, y + 12 * s + bob);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(x - 30 * s, y - 3 * s + bob);
  g.quadraticCurveTo(x, y + 3 * s + bob, x + 30 * s, y - 3 * s + bob);
  g.stroke();
  g.restore();
  oval(g, x, y + 13.5 * s + bob, 26 * s, 4.6 * s, '#f2e3b8', 0, 1.8 * s);
}

function drawShell(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const open = 0.32 + Math.sin(t * 1.4 + ph) * 0.1;
  g.beginPath();
  g.ellipse(x, y, 24 * s, 15 * s, 0, 0, Math.PI);
  g.quadraticCurveTo(x, y + 5 * s, x - 24 * s, y);
  g.closePath();
  paintPath(g, tone(c, 0.9), 2.3 * s);
  oval(g, x, y - 1 * s, 17 * s, 6.5 * s, '#f7d9e2');
  halo(g, x, y - 9 * s, 15 * s, '#ffe9f2', 0.65);
  dot(g, x, y - 9 * s, 8.5 * s, '#fdf3f7', 2 * s);
  dot(g, x - 3 * s, y - 12.5 * s, 2.6 * s, '#ffffff');
  dot(g, x + 3.4 * s, y - 6 * s, 1.5 * s, 'rgba(232,140,160,0.7)');
  g.save();
  g.translate(x - 22 * s, y - 2 * s);
  g.rotate(-open);
  g.beginPath();
  g.ellipse(22 * s, 0, 24 * s, 16 * s, 0, Math.PI, 0);
  g.quadraticCurveTo(22 * s, 5 * s, -2 * s, 0);
  g.closePath();
  paintPath(g, c, 2.3 * s);
  g.strokeStyle = tone(c, 0.78);
  g.lineWidth = 2 * s;
  g.lineCap = 'round';
  for (let i = -3; i <= 3; i++) {
    g.beginPath();
    g.moveTo(2 * s, -1 * s);
    g.quadraticCurveTo((22 + i * 5) * s, -9 * s, (22 + i * 7) * s, -13.5 * s + Math.abs(i) * 1.6 * s);
    g.stroke();
  }
  oval(g, 12 * s, -11 * s, 8 * s, 3.6 * s, celL(c), -0.4);
  g.restore();
  animeEye(g, x - 9 * s, y + 6 * s, s * 0.8, '#6e4a5e', true);
  animeEye(g, x + 9 * s, y + 6 * s, s * 0.8, '#6e4a5e', true);
  cheek(g, x - 15 * s, y + 9 * s, s * 0.8);
  cheek(g, x + 15 * s, y + 9 * s, s * 0.8);
  void c2;
}

function drawSeaweed(g, el) {
  const { x, y, s, c, c2, t, ph } = el;
  const blades = [[-14, 62, 0], [-5, 82, 1.4], [4, 70, 2.6], [13, 54, 3.8], [0, 92, 5.1]];
  for (const [dx, h, off] of blades) {
    const sway = Math.sin(t * 1.5 + ph + off) * 7 * s;
    const bladeTone = off % 2 > 1 ? tone(c, 0.9) : c;
    g.beginPath();
    g.moveTo(x + (dx - 3.4) * s, y);
    g.bezierCurveTo(x + (dx - 5) * s + sway * 0.4, y - h * 0.4 * s,
      x + (dx + 4) * s + sway * 0.8, y - h * 0.7 * s, x + dx * s + sway, y - h * s);
    g.bezierCurveTo(x + (dx + 5) * s + sway * 0.7, y - h * 0.66 * s,
      x + (dx + 5.5) * s + sway * 0.3, y - h * 0.36 * s, x + (dx + 3.4) * s, y);
    g.closePath();
    paintPath(g, bladeTone, 1.9 * s);
    g.strokeStyle = tone(bladeTone, 0.76);
    g.lineWidth = 1.6 * s;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x + dx * s, y - 3 * s);
    g.quadraticCurveTo(x + dx * s + sway * 0.5, y - h * 0.5 * s, x + dx * s + sway, y - (h - 4) * s);
    g.stroke();
  }
  for (const [dx, dy] of [[-11, -34], [7, -48], [1, -66]]) {
    dot(g, x + dx * s + Math.sin(t * 1.5 + ph + dy) * 3 * s, y + dy * s, 3.6 * s, c2 || '#a8d86e', 1.5 * s);
    dot(g, x + (dx - 1.2) * s, y + (dy - 1.4) * s, 1.1 * s, 'rgba(255,255,255,0.9)');
  }
}

// ---------- registry & public API ----------

// Kind name -> painter. Insertion order is the canonical kind list.
const PAINTERS = {
  sun: drawSun, moon: drawMoon, cloud: drawCloud, bird: drawBird,
  star: drawStar, mountain: drawMountain, pine: drawPine, tree: drawTree,
  bush: drawBush, flower: drawFlower, house: drawHouse, shop: drawShop,
  lighthouse: drawLighthouse, sailboat: drawSailboat, boat: drawBoat,
  person: drawPerson, cat: drawCat, dog: drawDog, lamp: drawLamp,
  sign: drawSign, stall: drawStall, lantern: drawLantern,
  balloon: drawBalloon, snowman: drawSnowman, tent: drawTent,
  rocket: drawRocket, planet: drawPlanet, robot: drawRobot,
  alien: drawAlien, fish: drawFish, wave: drawWave, fence: drawFence,
  giraffe: drawGiraffe, elephant: drawElephant, monkey: drawMonkey,
  penguin: drawPenguin, kite: drawKite, umbrella: drawUmbrella,
  bench: drawBench, barrel: drawBarrel, crate: drawCrate,
  snowball: drawSnowball, igloo: drawIgloo, dome: drawDome,
  dish: drawDish, flag: drawFlag, ferris: drawFerris, torii: drawTorii,
  shrine: drawShrine, sakura: drawSakura, coral: drawCoral,
  jellyfish: drawJellyfish, turtle: drawTurtle, shell: drawShell,
  seaweed: drawSeaweed,
};

// Marker centre offset + hit radius per kind, relative to the anchor and
// multiplied by the element scale: [dx, dy, radius].
const HIT = {
  sun: [0, 0, 40], moon: [0, 0, 30], cloud: [0, -6, 40], bird: [0, -4, 20],
  star: [0, 0, 16], mountain: [0, -52, 70], pine: [0, -44, 34], tree: [0, -52, 40],
  bush: [0, -14, 28], flower: [0, -16, 16], house: [0, -42, 48], shop: [0, -44, 52],
  lighthouse: [0, -76, 40], sailboat: [0, -38, 44], boat: [0, -22, 44],
  person: [0, -34, 30], cat: [0, -16, 26], dog: [0, -20, 30], lamp: [0, -44, 26],
  sign: [0, -46, 36], stall: [0, -46, 52], lantern: [0, 0, 26], balloon: [0, -40, 40],
  snowman: [0, -42, 36], tent: [0, -26, 46], rocket: [0, -52, 44], planet: [0, 0, 40],
  robot: [0, -42, 34], alien: [0, -36, 30], fish: [0, 0, 28], wave: [0, -6, 30],
  fence: [0, -20, 48], giraffe: [6, -58, 52], elephant: [0, -44, 48],
  monkey: [0, -34, 30], penguin: [0, -28, 30], kite: [0, 6, 40],
  umbrella: [0, -56, 44], bench: [0, -22, 40], barrel: [0, -19, 22],
  crate: [0, -17, 26], snowball: [0, -16, 30], igloo: [0, -24, 50],
  dome: [0, -28, 56], dish: [6, -44, 40], flag: [12, -58, 34], ferris: [0, -78, 72],
  torii: [0, -62, 56], shrine: [0, -52, 56], sakura: [0, -58, 46],
  coral: [0, -30, 40], jellyfish: [0, 8, 36], turtle: [4, -2, 42],
  shell: [0, -10, 34], seaweed: [0, -44, 34],
};

export function elementCenter(el) {
  const hit = HIT[el.kind] || [0, -20, 30];
  return {
    x: el.x + hit[0] * el.s * (el.flip ? -1 : 1),
    y: el.y + hit[1] * el.s,
    r: Math.max(24, hit[2] * el.s),
  };
}

// Kinds that hover or float get no ground contact shadow.
const AIRBORNE = new Set([
  'sun', 'moon', 'cloud', 'bird', 'star', 'lantern', 'balloon', 'kite',
  'planet', 'fish', 'wave', 'mountain', 'ferris', 'jellyfish', 'turtle',
]);

// Deterministic phase from kind + anchor y only (see header note).
function phaseFor(el) {
  let hash = Math.round(el.y) * 31;
  for (let i = 0; i < el.kind.length; i++) {
    hash = (hash * 33 + el.kind.charCodeAt(i)) % 100003;
  }
  return (hash % 628) / 100;
}

const SWAYING_PLANTS = new Set(['tree', 'pine', 'bush', 'sakura', 'seaweed', 'coral']);
const BREATHING = new Set(['person', 'cat', 'dog', 'monkey', 'giraffe', 'elephant', 'snowman']);

/**
 * Draw one element at shared animation time `t` (seconds).
 * Idle motion is applied as a transform about the anchor; the painter
 * also receives t and the phase for its internal movement.
 */
export function drawElement(g, el, t = 0) {
  const painter = PAINTERS[el.kind];
  if (!painter) return;
  const ph = phaseFor(el);
  const s = el.s;
  g.save();
  if (el.flip) {
    g.translate(el.x * 2, 0);
    g.scale(-1, 1);
  }
  if (el.alpha !== undefined) g.globalAlpha = el.alpha;
  if (!AIRBORNE.has(el.kind)) {
    const hit = HIT[el.kind] || [0, -20, 30];
    g.save();
    g.globalAlpha *= 0.2;
    oval(g, el.x + hit[0] * s * 0.4, el.y + 3 * s, hit[2] * s * 0.58, 5.2 * s, '#2e2a4e');
    g.restore();
  }
  const rotateAbout = (px, py, ang) => {
    g.translate(px, py);
    g.rotate(ang);
    g.translate(-px, -py);
  };
  const kind = el.kind;
  if (kind === 'cloud') {
    g.translate(Math.sin(t * 0.14 + ph) * 15 * s, Math.sin(t * 0.32 + ph) * 2.6 * s);
  } else if (kind === 'bird') {
    g.translate(Math.sin(t * 0.55 + ph) * 7 * s, Math.sin(t * 2.3 + ph * 2) * 3.2 * s);
  } else if (kind === 'lantern') {
    rotateAbout(el.x, el.y - 36 * s, Math.sin(t * 1.7 + ph * 2) * 0.1);
  } else if (kind === 'kite') {
    g.translate(Math.sin(t * 0.9 + ph) * 6 * s, Math.sin(t * 1.4 + ph) * 4 * s);
    rotateAbout(el.x, el.y, Math.sin(t * 1.2 + ph) * 0.09);
  } else if (kind === 'balloon') {
    g.translate(Math.sin(t * 0.4 + ph) * 5 * s, Math.sin(t * 0.8 + ph) * 4.5 * s);
    rotateAbout(el.x, el.y - 20 * s, Math.sin(t * 0.6 + ph) * 0.03);
  } else if (kind === 'planet') {
    g.translate(0, Math.sin(t * 0.5 + ph) * 3 * s);
  } else if (kind === 'fish') {
    g.translate(Math.sin(t * 0.85 + ph) * 9 * s, Math.sin(t * 1.7 + ph) * 2.6 * s);
  } else if (kind === 'wave') {
    g.translate(Math.sin(t * 1.05 + ph * 2) * 5 * s, 0);
  } else if (kind === 'sailboat' || kind === 'boat') {
    g.translate(0, Math.sin(t * 1.45 + ph * 2) * 2.3 * s);
    rotateAbout(el.x, el.y - 10 * s, Math.sin(t * 1.15 + ph * 2) * 0.021);
  } else if (kind === 'umbrella') {
    rotateAbout(el.x, el.y, Math.sin(t * 1.3 + ph) * 0.025);
  } else if (SWAYING_PLANTS.has(kind)) {
    rotateAbout(el.x, el.y, Math.sin(t * 1.05 + ph) * 0.011);
  } else if (kind === 'jellyfish' || kind === 'turtle') {
    g.translate(Math.sin(t * 0.7 + ph) * 6 * s, Math.sin(t * 1.2 + ph) * 3 * s);
  } else if (kind === 'flower') {
    rotateAbout(el.x, el.y, Math.sin(t * 1.8 + ph * 2) * 0.03);
  } else if (BREATHING.has(kind)) {
    g.translate(el.x, el.y);
    g.scale(1, 1 + 0.011 * Math.sin(t * 2.1 + ph));
    g.translate(-el.x, -el.y);
  }
  painter(g, { ...el, t, ph });
  g.restore();
}

export const ELEMENT_KINDS = Object.keys(PAINTERS);
