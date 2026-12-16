// Numbers every module agrees on: the logical stage size, where the two
// evidence photos sit on it, the folder-and-ink palette, the type stack,
// and how hard each of the eight cases bites.

export const W = 1280;
export const H = 720;

// The pair of photographs: original on the left, suspect copy on the right.
export const PANEL = { y: 118, w: 600, h: 472, leftX: 26, rightX: 654 };
export const SCENE_W = PANEL.w;
export const SCENE_H = PANEL.h;

export const INK = '#33241a';
export const PAPER = '#f3e5c8';
export const PAPER_DARK = '#e2cda1';
export const DESK = '#4a3626';
export const RED = '#c0392b';
export const RED_BRIGHT = '#e74c3c';
export const TEAL = '#1f6f6b';
export const GOLD = '#d9a441';
export const CREAM = '#fdf6e3';

export const FONT_TITLE = 'Georgia, "Times New Roman", serif';
export const FONT_UI = '"Trebuchet MS", Verdana, sans-serif';
export const FONT_HAND = '"Comic Sans MS", "Segoe Print", cursive';

// Per-case difficulty, in order: how many forgeries hide in the copy,
// how long the case clock runs, and how many hints you start with.
export const CASE_TUNING = [
  { diffs: 5, seconds: 180, hints: 3 },
  { diffs: 6, seconds: 200, hints: 3 },
  { diffs: 7, seconds: 220, hints: 3 },
  { diffs: 8, seconds: 240, hints: 2 },
  { diffs: 9, seconds: 260, hints: 2 },
  { diffs: 10, seconds: 300, hints: 2 },
  { diffs: 9, seconds: 280, hints: 2 },
  { diffs: 10, seconds: 300, hints: 2 },
];

// Points economy: rewards for finds and leftover time, costs for
// guessing wildly or asking the magnifier for help.
export const SCORE = {
  find: 100,
  comboStep: 25,
  comboWindow: 6,
  missPenalty: 40,
  missTime: 5,
  hintCost: 75,
  timeBonusPerSec: 2,
};
