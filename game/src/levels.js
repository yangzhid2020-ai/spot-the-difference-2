// Case definitions for the spot-the-difference game.
//
// Eight illustrated scenes. Every scene builder assembles a crowded
// anime-style picture (backdrop, buildings, people, animals, props and
// scattered decoration) from a seeded rng, so a given seed always paints
// the same photograph. buildCase() then takes that picture, clones it,
// and quietly doctors the clone: a handful of objects are removed,
// recoloured, shifted, mirrored, resized, re-lettered, or invented.

import { SCENE_W, CASE_TUNING } from './config.js';
import { elementCenter } from './elements.js';
import { makeRng, hashSeed } from './random.js';

// One drawable thing. `s` is scale, `c`/`c2` the two palette slots the
// element painters read, and `extra` carries flags such as text/flip/deco.
const mk = (kind, x, y, s, c, c2, extra = {}) => ({ kind, x, y, s, c, c2, ...extra });

// Push a whole table of fixed placements at once. Each row is
// [kind, x, y, scale, colour, colour2?, extra?].
function place(list, rows) {
  for (const [kind, x, y, s, c, c2, extra] of rows) list.push(mk(kind, x, y, s, c, c2, extra));
}

// Seeded decoration sprinkled across the upper part of the scene.
function sprinkleSky(rng, list, kind, count, yCeiling, colours, sLo = 0.7, sHi = 1.2) {
  for (let i = 0; i < count; i++) {
    list.push(mk(kind,
      rng.range(30, SCENE_W - 30),
      rng.range(26, yCeiling),
      rng.range(sLo, sHi),
      rng.pick(colours),
      undefined,
      { deco: true }));
  }
}

// Seeded decoration sprinkled in a horizontal band near the ground.
function sprinkleGround(rng, list, kind, count, yLo, yHi, colours, colours2, sLo = 0.8, sHi = 1.15) {
  for (let i = 0; i < count; i++) {
    list.push(mk(kind,
      rng.range(24, SCENE_W - 24),
      rng.range(yLo, yHi),
      rng.range(sLo, sHi),
      rng.pick(colours),
      colours2 ? rng.pick(colours2) : undefined,
      { deco: true }));
  }
}

// Palette / backdrop metadata for each case, in play order.
export const LEVELS = [
  {
    id: 'harbor',
    name: 'Case 01 · Harbor Town',
    place: 'Portside, 7:04 AM',
    blurb: 'Someone retouched the photograph.',
    sky: ['#ffb877', '#fff0d0', '#ffd9a3'],
    far: '#e8a37c',
    ground: '#3e7d8c',
    groundY: 330,
    groundKind: 'water',
    accent: '#c0392b',
  },
  {
    id: 'village',
    name: 'Case 02 · Mountain Village',
    place: 'Alpenfeld, noon',
    blurb: 'A postcard village — with edits.',
    sky: ['#6fb7e8', '#e3f4fd', '#a8d8f2'],
    far: '#93bd8d',
    ground: '#7cb35c',
    groundY: 348,
    groundKind: 'meadow',
    accent: '#1f6f6b',
  },
  {
    id: 'nightmarket',
    name: 'Case 03 · Night Market',
    place: 'Lantern Row, 9:40 PM',
    blurb: 'The copy is lying somewhere.',
    sky: ['#1e1c46', '#5c4076', '#372e63'],
    far: '#342a5c',
    ground: '#4a3a5e',
    groundY: 372,
    groundKind: 'street',
    accent: '#e74c3c',
  },
  {
    id: 'zoo',
    name: 'Case 04 · The Old Zoo',
    place: 'Menagerie Gardens, Sunday',
    blurb: 'Every animal correct — except in the copy.',
    sky: ['#7fd0f0', '#eafaf1', '#b5e6f5'],
    far: '#8ac47c',
    ground: '#8fbf6a',
    groundY: 356,
    groundKind: 'meadow',
    accent: '#d35400',
  },
  {
    id: 'snowcamp',
    name: 'Case 05 · Snow Camp',
    place: 'Glacier Base, dusk',
    blurb: 'Count the penguins twice.',
    sky: ['#7d9fd0', '#ffd9b8', '#c9b8dd'],
    far: '#a9c2de',
    ground: '#eef4fa',
    groundY: 350,
    groundKind: 'snow',
    accent: '#2980b9',
  },
  {
    id: 'station',
    name: 'Case 06 · Orbital Station',
    place: 'Meridian Ring, sol 114',
    blurb: 'The final file, doctored.',
    sky: ['#0c0f2c', '#3a2a63', '#1d2150'],
    far: '#232a52',
    ground: '#8d93ad',
    groundY: 386,
    groundKind: 'deck',
    accent: '#8e44ad',
  },
  {
    id: 'shrine',
    name: 'Case 07 · Sakura Shrine',
    place: 'Hanami Hill, festival eve',
    blurb: 'Petals fell on a doctored print.',
    sky: ['#f7b8c8', '#fff3e2', '#ffd9e4'],
    far: '#d99ab0',
    ground: '#8fbf7a',
    groundY: 352,
    groundKind: 'sakura',
    accent: '#c0392b',
  },
  {
    id: 'reef',
    name: 'Case 08 · Coral City',
    place: 'Reef District, low tide of light',
    blurb: 'The last photograph was taken underwater.',
    sky: ['#1d6e8c', '#7fd4d9', '#3a9ab5'],
    far: '#2a7d96',
    ground: '#e8d9a8',
    groundY: 404,
    groundKind: 'reef',
    accent: '#e4574d',
  },
];

// Scene painters, keyed by level id. Insertion order matters: it is the
// paint order, and the rng draws must happen in the same sequence for a
// seed to reproduce the same scene.
const SCENES = {
  harbor(rng) {
    const els = [];
    place(els, [['sun', 512, 74, 1.15, '#f6a93b']]);
    sprinkleSky(rng, els, 'cloud', 5, 110, ['#ffffff', '#fff6e8'], 0.8, 1.25);
    sprinkleSky(rng, els, 'bird', 8, 150, ['#5d6d7e', '#7a8a99'], 0.8, 1.2);
    place(els, [
      ['mountain', 96, 332, 0.85, '#c98a6b', '#ffffff'],
      ['lighthouse', 548, 336, 1.02, '#fdf6e3', '#c0392b'],
      ['house', 66, 338, 0.95, '#f7dcb9', '#c0392b'],
      ['shop', 168, 340, 1.0, '#f9e7c9', '#1f6f6b', { text: 'FISH' }],
      ['house', 268, 338, 0.9, '#fbd9c0', '#2980b9'],
      ['shop', 362, 340, 0.96, '#fdeeda', '#d35400', { text: 'CAFE' }],
      ['house', 452, 338, 0.85, '#f7dcb9', '#27ae60'],
      ['tree', 118, 342, 0.9, '#4c9953', '#e74c3c'],
      ['tree', 318, 344, 0.8, '#57a75e', '#f39c12'],
      ['lamp', 216, 344, 0.95, '#ffd76e'],
      ['lamp', 412, 344, 0.95, '#ffd76e'],
      ['sign', 30, 348, 0.9, '#fdf6e3', '#c0392b', { text: 'PIER 9' }],
      ['sailboat', 120, 412, 1.05, '#8a5a38', '#fdf6e3'],
      ['boat', 300, 428, 1.0, '#c0392b', '#fdf6e3'],
      ['sailboat', 470, 404, 0.85, '#1f6f6b', '#f6c453'],
      ['boat', 566, 442, 0.8, '#2980b9', '#fdeeda'],
    ]);
    // Waves are scattered like sky deco, then dropped into the water band.
    sprinkleSky(rng, els, 'wave', 13, 0, ['#bfe3ea'], 0.8, 1.2);
    for (const e of els) if (e.kind === 'wave') e.y = rng.range(356, 458);
    place(els, [
      ['person', 196, 352, 0.95, '#e74c3c', '#f6c453'],
      ['person', 392, 354, 0.9, '#2980b9', '#fdf6e3'],
      ['cat', 252, 356, 0.95, '#e67e22', '#e88ca0'],
      ['dog', 486, 356, 0.9, '#b07a45', '#8a5a38'],
      ['barrel', 150, 356, 0.95, '#a9713f'],
      ['crate', 338, 358, 0.95, '#c99a5b'],
      ['barrel', 524, 358, 0.85, '#8a5a38'],
      ['bench', 74, 360, 0.9, '#7a4f30'],
      ['fish', 210, 452, 0.9, '#f39c12', '#e67e22'],
      ['fish', 404, 460, 0.8, '#57b8c9', '#2980b9', { flip: true }],
    ]);
    sprinkleGround(rng, els, 'flower', 11, 344, 362, ['#e74c3c', '#f6c453', '#e88ca0'], null, 0.8, 1.05);
    return els;
  },

  village(rng) {
    const els = [];
    place(els, [['sun', 84, 70, 1.1, '#f6c453']]);
    sprinkleSky(rng, els, 'cloud', 5, 100, ['#ffffff'], 0.8, 1.2);
    sprinkleSky(rng, els, 'bird', 5, 140, ['#4a6b8a'], 0.8, 1.1);
    place(els, [
      ['mountain', 130, 352, 1.25, '#7d9bb5', '#ffffff'],
      ['mountain', 330, 352, 1.05, '#8fb0c4', '#ffffff'],
      ['mountain', 520, 352, 1.35, '#7496b3', '#ffffff'],
      ['balloon', 452, 128, 0.95, '#e74c3c', '#fdf6e3'],
      ['kite', 238, 118, 0.9, '#f39c12', '#2980b9'],
      ['house', 92, 368, 1.05, '#fdf0d5', '#c0392b'],
      ['shop', 206, 370, 1.0, '#fdeeda', '#27ae60', { text: 'BAKERY' }],
      ['house', 318, 368, 0.95, '#f9e7c9', '#8e44ad'],
      ['shop', 424, 370, 0.98, '#fdf0d5', '#d35400', { text: 'INN' }],
      ['house', 528, 368, 0.9, '#fbd9c0', '#1f6f6b'],
      ['pine', 36, 372, 1.0, '#2e7d52'],
      ['pine', 268, 374, 0.9, '#35915f'],
      ['pine', 566, 372, 1.05, '#2e7d52'],
      ['tree', 152, 376, 0.95, '#4c9953', '#e74c3c'],
      ['tree', 372, 378, 0.85, '#57a75e', '#f6c453'],
      ['tree', 478, 376, 0.9, '#4c9953', '#e88ca0'],
      ['fence', 120, 424, 1.0, '#c99a5b'],
      ['fence', 452, 424, 1.0, '#c99a5b'],
      ['person', 250, 412, 0.95, '#8e44ad', '#f6c453'],
      ['person', 356, 416, 0.9, '#27ae60', '#fdf6e3'],
      ['person', 168, 420, 0.85, '#e67e22', '#2980b9'],
      ['cat', 306, 424, 0.95, '#5d6d7e', '#e88ca0'],
      ['dog', 410, 426, 0.95, '#d9b380', '#b07a45'],
      ['lamp', 212, 386, 0.9, '#ffd76e'],
      ['sign', 548, 420, 0.9, '#fdf6e3', '#1f6f6b', { text: 'ALP' }],
      ['bench', 66, 428, 0.9, '#7a4f30'],
      ['umbrella', 500, 430, 0.9, '#e74c3c', '#fdf6e3'],
    ]);
    sprinkleGround(rng, els, 'flower', 18, 392, 462, ['#e74c3c', '#f6c453', '#e88ca0', '#ffffff', '#b388eb'], null, 0.85, 1.15);
    sprinkleGround(rng, els, 'bush', 6, 380, 420, ['#4c9953', '#57a75e'], ['#f6c453', '#e88ca0'], 0.8, 1.1);
    return els;
  },

  nightmarket(rng) {
    const els = [];
    place(els, [['moon', 540, 66, 1.1, '#f6e7b8', undefined, { bg: '#2b2a55' }]]);
    sprinkleSky(rng, els, 'star', 22, 150, ['#ffe9a8', '#ffffff'], 0.55, 1.0);
    place(els, [
      ['ferris', 492, 330, 0.92, '#7d6ba8', '#e74c3c'],
      ['shop', 84, 386, 1.05, '#5e4a7a', '#e74c3c', { text: 'TEA' }],
      ['shop', 196, 388, 0.98, '#4a5e7a', '#f39c12', { text: 'TOYS' }],
      ['shop', 304, 386, 1.0, '#6e4a5e', '#27ae60', { text: 'BOOKS' }],
      ['stall', 120, 452, 1.0, '#e74c3c', '#f39c12', { text: 'NOODLES' }],
      ['stall', 262, 456, 1.02, '#1f6f6b', '#e74c3c', { text: 'FRUIT' }],
      ['stall', 404, 452, 0.98, '#8e44ad', '#f6c453', { text: 'SWEETS' }],
      ['stall', 534, 458, 0.92, '#d35400', '#27ae60', { text: 'TOFU' }],
    ]);
    // Two sagging strings of lanterns over the street.
    const upper = ['#e74c3c', '#f39c12', '#f6c453', '#e88ca0'];
    for (let i = 0; i < 9; i++) {
      els.push(mk('lantern', 48 + i * 63, 128 + Math.sin(i * 1.1) * 14, 0.85, upper[i % 4]));
    }
    const lower = ['#f6c453', '#e74c3c', '#57b8c9', '#f39c12'];
    for (let i = 0; i < 7; i++) {
      els.push(mk('lantern', 80 + i * 74, 208 + Math.cos(i * 1.3) * 12, 0.72, lower[i % 4]));
    }
    place(els, [
      ['person', 186, 452, 0.95, '#f39c12', '#c0392b'],
      ['person', 330, 458, 0.9, '#27ae60', '#f6c453'],
      ['person', 468, 450, 0.92, '#e88ca0', '#8e44ad'],
      ['person', 66, 462, 0.85, '#57b8c9', '#fdf6e3'],
      ['cat', 226, 466, 0.9, '#2c3e50', '#e88ca0'],
      ['dog', 376, 468, 0.88, '#d9b380', '#8a5a38'],
      ['lamp', 158, 430, 0.9, '#ffd76e'],
      ['lamp', 442, 430, 0.9, '#ffd76e'],
      ['sign', 30, 404, 0.88, '#f6c453', '#7a2d12', { text: 'EAT' }],
      ['crate', 316, 470, 0.9, '#a9713f'],
      ['barrel', 508, 470, 0.9, '#8a5a38'],
    ]);
    sprinkleGround(rng, els, 'star', 6, 430, 464, ['#ffe9a8'], null, 0.5, 0.8);
    return els;
  },

  zoo(rng) {
    const els = [];
    place(els, [['sun', 540, 68, 1.05, '#f6c453']]);
    sprinkleSky(rng, els, 'cloud', 4, 96, ['#ffffff'], 0.8, 1.15);
    sprinkleSky(rng, els, 'bird', 8, 140, ['#4a6b8a', '#c0392b'], 0.85, 1.15);
    place(els, [
      ['tree', 52, 366, 1.1, '#3e8d4a', '#f39c12'],
      ['tree', 556, 366, 1.05, '#4c9953', '#e74c3c'],
      ['tree', 300, 358, 0.9, '#57a75e', '#e88ca0'],
      ['giraffe', 128, 420, 1.02, '#f2c14e', '#b5762f'],
      ['elephant', 330, 428, 1.05, '#9db2c8', '#c0392b'],
      ['monkey', 466, 404, 0.95, '#8a5a38', '#e8c39a'],
      ['monkey', 516, 448, 0.85, '#7a4f30', '#e8c39a', { flip: true }],
      ['penguin', 216, 452, 0.95, '#2c3e50', '#c0392b'],
      ['penguin', 254, 458, 0.85, '#34495e', '#2980b9'],
      ['cat', 70, 456, 0.9, '#e67e22', '#e88ca0'],
      ['dog', 420, 462, 0.9, '#b07a45', '#8a5a38'],
      ['stall', 556, 452, 0.88, '#27ae60', '#f39c12', { text: 'POPCORN' }],
      ['sign', 36, 420, 0.92, '#fdf6e3', '#d35400', { text: 'ZOO' }],
      ['fence', 140, 458, 1.0, '#e8dcc0'],
      ['fence', 356, 462, 1.0, '#e8dcc0'],
      ['person', 176, 452, 0.92, '#e74c3c', '#f6c453'],
      ['person', 386, 448, 0.9, '#2980b9', '#fdf6e3'],
      ['person', 492, 456, 0.85, '#f39c12', '#27ae60'],
      ['bench', 268, 466, 0.88, '#7a4f30'],
      ['balloon', 96, 150, 0.8, '#57b8c9', '#fdf6e3'],
      ['kite', 420, 128, 0.85, '#e74c3c', '#f6c453'],
    ]);
    sprinkleGround(rng, els, 'flower', 20, 404, 464, ['#e74c3c', '#f6c453', '#e88ca0', '#ffffff'], null, 0.85, 1.1);
    sprinkleGround(rng, els, 'bush', 9, 376, 420, ['#4c9953', '#3e8d4a'], ['#f6c453', '#e88ca0'], 0.85, 1.15);
    return els;
  },

  snowcamp(rng) {
    const els = [];
    place(els, [['sun', 92, 76, 1.0, '#f2a65a']]);
    sprinkleSky(rng, els, 'cloud', 4, 104, ['#ffffff', '#fdeeda'], 0.85, 1.2);
    sprinkleSky(rng, els, 'bird', 4, 146, ['#7a8a99'], 0.8, 1.05);
    place(els, [
      ['mountain', 140, 354, 1.3, '#a9c3d9', '#ffffff'],
      ['mountain', 356, 354, 1.1, '#bcd2e4', '#ffffff'],
      ['mountain', 540, 354, 1.4, '#9fbcd4', '#ffffff'],
      ['igloo', 110, 428, 1.05, '#eef6fb'],
      ['tent', 262, 424, 1.05, '#e67e22', '#3a2a1c'],
      ['tent', 392, 430, 0.92, '#2980b9', '#22303c'],
      ['snowman', 500, 436, 1.02, '#c0392b', '#2980b9'],
      ['pine', 36, 396, 1.05, '#2e6d5e', undefined, { snow: true }],
      ['pine', 196, 390, 0.9, '#35917a', undefined, { snow: true }],
      ['pine', 452, 392, 0.95, '#2e6d5e', undefined, { snow: true }],
      ['pine', 572, 398, 1.1, '#2a6355', undefined, { snow: true }],
      ['penguin', 170, 452, 0.95, '#2c3e50', '#c0392b'],
      ['penguin', 326, 458, 0.88, '#34495e', '#f39c12'],
      ['penguin', 556, 460, 0.85, '#2c3e50', '#27ae60', { flip: true }],
      ['person', 226, 448, 0.92, '#c0392b', '#fdf6e3'],
      ['person', 436, 452, 0.9, '#2980b9', '#f6c453'],
      ['dog', 300, 464, 0.9, '#e8e2d5', '#b07a45'],
      ['cat', 64, 458, 0.88, '#5d6d7e', '#e88ca0'],
      ['lamp', 150, 440, 0.9, '#ffd76e'],
      ['sign', 540, 416, 0.88, '#fdf6e3', '#2980b9', { text: 'BASE' }],
      ['flag', 352, 420, 0.95, '#e74c3c', '#fdf6e3'],
      ['crate', 206, 466, 0.9, '#c99a5b'],
      ['barrel', 478, 468, 0.88, '#a9713f'],
      ['snowball', 116, 468, 0.95, '#ffffff'],
    ]);
    sprinkleGround(rng, els, 'star', 20, 30, 180, ['#ffffff'], null, 0.4, 0.75);
    sprinkleGround(rng, els, 'pine', 8, 372, 392, ['#3a7d6a'], null, 0.55, 0.75);
    return els;
  },

  station(rng) {
    const els = [];
    sprinkleSky(rng, els, 'star', 34, 300, ['#ffffff', '#ffe9a8', '#bfe3ea'], 0.45, 0.95);
    place(els, [
      ['planet', 96, 92, 1.15, '#e88ca0', '#d9a441'],
      ['planet', 522, 74, 0.8, '#57b8c9', '#b388eb'],
      ['moon', 320, 62, 0.85, '#e8e2d5', undefined, { bg: '#10142e' }],
      ['rocket', 540, 392, 1.08, '#eef1f6', '#c0392b'],
      ['dome', 150, 398, 1.12, '#cfd8ea', '#3a4a5a'],
      ['dome', 330, 402, 0.92, '#bccbe0', '#2c3e50'],
      ['dish', 452, 400, 1.0, '#dfe6f2', '#e74c3c'],
      ['robot', 238, 448, 1.0, '#b9c4d6', '#f6c453'],
      ['robot', 420, 454, 0.88, '#a8b8cc', '#e74c3c'],
      ['alien', 300, 450, 0.95, '#7ed491', '#f6c453'],
      ['alien', 96, 456, 0.85, '#6bc47f', '#57b8c9', { flip: true }],
      ['person', 368, 452, 0.9, '#fdf6e3', '#c0392b'],
      ['cat', 182, 462, 0.88, '#e67e22', '#e88ca0'],
      ['flag', 262, 430, 0.95, '#2980b9', '#fdf6e3'],
      ['sign', 36, 436, 0.88, '#2c3e50', '#57e6c9', { text: 'RING-6' }],
      ['lamp', 206, 436, 0.9, '#bfe3ea'],
      ['lamp', 486, 440, 0.9, '#bfe3ea'],
      ['crate', 130, 466, 0.9, '#8d93ad'],
      ['barrel', 340, 468, 0.88, '#7d84a0'],
      ['bench', 516, 464, 0.85, '#6e7590'],
      ['fish', 420, 150, 0.85, '#57b8c9', '#2980b9'], // the station mascot, a balloon fish
      ['balloon', 210, 140, 0.78, '#8e44ad', '#fdf6e3'],
    ]);
    sprinkleGround(rng, els, 'star', 8, 404, 462, ['#ffe9a8'], null, 0.45, 0.7);
    return els;
  },

  shrine(rng) {
    const els = [];
    place(els, [['sun', 96, 72, 1.05, '#f6a93b']]);
    sprinkleSky(rng, els, 'cloud', 5, 104, ['#ffffff', '#ffeef4'], 0.8, 1.2);
    sprinkleSky(rng, els, 'bird', 7, 148, ['#8a5a72', '#6e4a5e'], 0.8, 1.15);
    place(els, [
      ['mountain', 120, 356, 1.05, '#c48aa4', '#fff0f4'],
      ['mountain', 492, 356, 1.2, '#b57d99', '#fff0f4'],
      ['shrine', 300, 380, 1.28, '#fdf0d5', '#3e5e6e'],
      ['torii', 104, 404, 1.18, '#d94f3d', '#3a2a3e'],
      ['torii', 516, 410, 0.95, '#c0392b', '#3a2a3e'],
      ['sakura', 186, 392, 0.92, '#f7c3d4', '#e88ca0'],
      ['sakura', 420, 388, 0.88, '#f9d0dd', '#e88ca0'],
      ['sakura', 556, 420, 0.8, '#f7c3d4', '#d96e8c'],
      ['sakura', 44, 430, 0.78, '#f9d0dd', '#e88ca0'],
      ['stall', 150, 456, 0.95, '#e4574d', '#fdf6e3', { text: 'DANGO' }],
      ['stall', 452, 458, 0.95, '#1f6f6b', '#f6c453', { text: 'MASKS' }],
    ]);
    // Festival lanterns strung across the grounds.
    const lanternColours = ['#e4574d', '#f6c453', '#f7c3d4', '#57b8c9'];
    for (let i = 0; i < 8; i++) {
      els.push(mk('lantern', 60 + i * 68, 150 + Math.sin(i * 1.2) * 13, 0.8, lanternColours[i % 4]));
    }
    place(els, [
      ['person', 252, 440, 0.95, '#e88ca0', '#c0392b'],
      ['person', 356, 444, 0.92, '#3e5e8a', '#fdf6e3'],
      ['person', 540, 452, 0.88, '#27ae60', '#f6c453'],
      ['person', 74, 462, 0.85, '#8e44ad', '#f7c3d4'],
      ['cat', 306, 462, 0.95, '#fdf6e3', '#e88ca0'],
      ['dog', 404, 464, 0.9, '#d9b380', '#8a5a38'],
      ['lamp', 216, 428, 0.9, '#ffd76e'],
      ['lamp', 392, 428, 0.9, '#ffd76e'],
      ['sign', 30, 412, 0.9, '#fdf6e3', '#c0392b', { text: 'MATSURI' }],
      ['bench', 500, 468, 0.88, '#7a4f30'],
      ['umbrella', 96, 468, 0.9, '#e4574d', '#fdf6e3'],
      ['flag', 338, 420, 0.92, '#e88ca0', '#fdf6e3'],
    ]);
    sprinkleGround(rng, els, 'flower', 16, 402, 464, ['#f7c3d4', '#ffffff', '#e88ca0', '#f6c453'], null, 0.85, 1.1);
    sprinkleGround(rng, els, 'bush', 6, 384, 418, ['#6fae62', '#57a75e'], ['#f7c3d4', '#ffffff'], 0.8, 1.05);
    return els;
  },

  reef(rng) {
    const els = [];
    // The backdrop paints the light rays; the life fills the water column.
    sprinkleSky(rng, els, 'star', 16, 260, ['#dff8ff', '#bfeef5'], 0.4, 0.7);
    place(els, [
      ['jellyfish', 96, 96, 1.0, '#f2a7c3', '#fbd9e6'],
      ['jellyfish', 492, 78, 0.85, '#b388eb', '#e2d4f7'],
      ['jellyfish', 330, 130, 0.72, '#7fd4d9', '#dff8ff'],
      ['turtle', 428, 196, 1.05, '#7ed491', '#3e7d5a'],
      ['turtle', 140, 238, 0.8, '#6bc47f', '#35704f', { flip: true }],
      ['fish', 232, 104, 0.95, '#f39c12', '#e67e22'],
      ['fish', 536, 168, 0.88, '#57b8c9', '#2980b9', { flip: true }],
      ['fish', 66, 300, 0.85, '#e88ca0', '#c0392b'],
      ['fish', 300, 286, 0.8, '#f6c453', '#d35400'],
      ['fish', 512, 316, 0.78, '#b388eb', '#8e44ad', { flip: true }],
      ['fish', 196, 340, 0.72, '#57e6c9', '#1f6f6b'],
      // Coral skyline along the sand.
      ['coral', 84, 448, 1.15, '#e4574d', '#f2a7c3'],
      ['coral', 226, 456, 1.3, '#f2784b', '#f6c453'],
      ['coral', 386, 450, 1.1, '#e88ca0', '#b388eb'],
      ['coral', 528, 458, 1.25, '#d94f6e', '#f2a7c3'],
      ['coral', 156, 466, 0.85, '#b388eb', '#7fd4d9'],
      ['coral', 462, 468, 0.8, '#f2784b', '#e88ca0'],
      ['seaweed', 40, 462, 1.0, '#2e9e6b', '#a8d86e'],
      ['seaweed', 300, 466, 1.1, '#27ae60', '#a8d86e'],
      ['seaweed', 566, 460, 0.95, '#2e9e6b', '#f6c453'],
      ['seaweed', 196, 470, 0.8, '#35b577', '#a8d86e'],
      ['shell', 128, 458, 1.05, '#f2a7c3', '#fdf3f7'],
      ['shell', 340, 464, 0.92, '#b388eb', '#fdf3f7'],
      ['shell', 496, 452, 0.85, '#f6c453', '#fdf3f7'],
      ['sign', 258, 420, 0.9, '#1d4e5e', '#7fd4d9', { text: 'REEF CITY' }],
      ['cat', 420, 462, 0.88, '#f39c12', '#e88ca0'], // ship's cat, bubble helmet and all
      ['crate', 66, 468, 0.9, '#8a6a42'],
      ['barrel', 548, 470, 0.88, '#7d5a38'],
      ['lamp', 176, 432, 0.9, '#bfeef5'],
      ['lamp', 436, 436, 0.9, '#bfeef5'],
    ]);
    sprinkleGround(rng, els, 'flower', 14, 428, 466, ['#e88ca0', '#f6c453', '#b388eb', '#7fd4d9'], null, 0.8, 1.05);
    sprinkleGround(rng, els, 'star', 8, 420, 464, ['#ffe9a8'], null, 0.55, 0.85);
    return els;
  },
};

// Colours a recoloured object can be swapped to.
const SWAP_COLOURS = [
  '#e74c3c', '#2980b9', '#27ae60', '#f39c12', '#8e44ad',
  '#e88ca0', '#1f6f6b', '#d35400', '#f6c453', '#57b8c9',
];

// Near-miss spellings planted on signs and shopfronts.
const MISSPELLINGS = {
  FISH: 'FISK',
  CAFE: 'CAFF',
  'PIER 9': 'PIER 6',
  BAKERY: 'BAKREY',
  INN: 'INM',
  ALP: 'ALPS',
  TEA: 'TEE',
  TOYS: 'TOYZ',
  BOOKS: 'BOORS',
  NOODLES: 'NOODLEZ',
  FRUIT: 'FRU1T',
  SWEETS: 'SWEETZ',
  TOFU: 'TOFU!',
  EAT: 'EAT!',
  POPCORN: 'POPCORM',
  ZOO: 'ZOO!',
  BASE: 'BACE',
  'RING-6': 'RING-9',
  DANGO: 'DANG0',
  MASKS: 'MASKZ',
  MATSURI: 'MATSUR1',
  'REEF CITY': 'REEF C1TY',
};

// Player-facing description of each kind of tampering.
const TAMPER_LABELS = {
  remove: 'something vanished',
  recolor: 'a colour was swapped',
  move: 'something shifted',
  flip: 'something was mirrored',
  resize: 'something changed size',
  text: 'the lettering was altered',
  add: 'something appeared',
};

// Kinds too symmetric for a mirror flip to be visible.
const UNFLIPPABLE = ['sun', 'moon', 'cloud', 'star', 'lamp', 'barrel'];

// Produce the doctored twin of one element, or null when it vanishes.
function doctor(rng, el, tamper, levelIdx) {
  if (tamper === 'remove') return null;
  const twin = { ...el };
  switch (tamper) {
    case 'recolor': {
      let colour = rng.pick(SWAP_COLOURS);
      // Never "swap" to the colour it already is.
      if (colour === el.c) {
        colour = SWAP_COLOURS[(SWAP_COLOURS.indexOf(colour) + 3) % SWAP_COLOURS.length];
      }
      twin.c = colour;
      break;
    }
    case 'flip':
      twin.flip = !el.flip;
      break;
    case 'move': {
      const shift = rng.range(30, 48) * (rng.chance(0.5) ? -1 : 1);
      twin.x = Math.max(28, Math.min(SCENE_W - 28, el.x + shift));
      break;
    }
    case 'resize':
      // Later cases get subtler size changes.
      twin.s = el.s * (levelIdx >= 3 ? rng.pick([0.78, 1.28]) : rng.pick([0.68, 1.42]));
      break;
    case 'text':
      twin.text = MISSPELLINGS[el.text] || `${el.text}!`;
      break;
    default:
      break;
  }
  return twin;
}

// Choose which elements to tamper with: real objects first, kept at
// least `minGap` apart so differences never pile onto one spot. Only if
// a scene runs short do we dip into the decorative sprinkle.
function pickTargets(rng, elements, wanted) {
  const picked = [];
  const tryPool = (pool, minGap) => {
    for (const el of rng.shuffle(pool)) {
      if (picked.length >= wanted) return;
      const centre = elementCenter(el);
      const crowded = picked.some(
        (other) => Math.hypot(other.cx - centre.x, other.cy - centre.y) < minGap,
      );
      if (!crowded) picked.push({ el, cx: centre.x, cy: centre.y });
    }
  };
  tryPool(elements.filter((e) => !e.deco), 78);
  if (picked.length < wanted) tryPool(elements.filter((e) => e.deco), 70);
  return picked;
}

/**
 * Build one playable case: the original element list, the doctored copy,
 * and the difference records (centre + hit radius) used for guessing.
 */
export function buildCase(levelIdx, seed) {
  const level = LEVELS[levelIdx];
  const tuning = CASE_TUNING[levelIdx];
  const rng = makeRng(hashSeed(`${level.id}:${seed}`));
  const elements = SCENES[level.id](rng);

  const targets = pickTargets(rng, elements, tuning.diffs);

  // The opening case sticks to gentler tricks; later cases may also
  // invent an object out of thin air.
  const tamperDeck = rng.shuffle(levelIdx === 0
    ? ['remove', 'recolor', 'flip', 'resize', 'text', 'move', 'recolor', 'remove']
    : ['remove', 'recolor', 'move', 'flip', 'resize', 'text', 'recolor', 'move', 'add', 'remove', 'flip', 'resize']);

  const copyElements = elements.map((e) => ({ ...e }));
  const diffs = [];

  targets.forEach(({ el }, i) => {
    let tamper = tamperDeck[i % tamperDeck.length];
    // Lettering tricks need lettering; mirror tricks need asymmetry.
    if (tamper === 'text' && !el.text) tamper = 'recolor';
    if (tamper === 'flip' && UNFLIPPABLE.includes(el.kind)) tamper = 'recolor';

    if (tamper === 'add') {
      // Something new shows up in the copy, near the chosen spot.
      const kind = rng.pick(['cat', 'flower', 'bird', 'star', 'fish']);
      const invented = mk(
        kind,
        Math.max(36, Math.min(SCENE_W - 36, el.x + rng.range(-70, 70))),
        kind === 'bird' || kind === 'star' ? rng.range(50, 130) : el.y,
        rng.range(0.85, 1.05),
        rng.pick(SWAP_COLOURS),
        '#e88ca0',
      );
      copyElements.push(invented);
      const centre = elementCenter(invented);
      diffs.push({
        id: i, x: centre.x, y: centre.y, r: centre.r,
        kind: tamper, label: TAMPER_LABELS[tamper], found: false,
      });
      return;
    }

    const twin = doctor(rng, el, tamper, levelIdx);
    copyElements[elements.indexOf(el)] = twin; // null when removed

    // The hit circle sits midway between the two versions and grows to
    // cover both, so clicking either photograph can find it.
    const before = elementCenter(el);
    const after = twin ? elementCenter(twin) : before;
    diffs.push({
      id: i,
      x: (before.x + after.x) / 2,
      y: (before.y + after.y) / 2,
      r: Math.max(before.r, Math.hypot(after.x - before.x, after.y - before.y) / 2 + 26),
      kind: tamper,
      label: TAMPER_LABELS[tamper],
      found: false,
    });
  });

  return {
    level,
    levelIdx,
    tuning,
    seed,
    elements,
    copyElements: copyElements.filter(Boolean),
    diffs,
    total: diffs.length,
  };
}
