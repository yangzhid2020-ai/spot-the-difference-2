// Everything about a run in progress, plus the progress that survives
// between visits.
//
// A single state object (`g`) is threaded through the whole game: which
// screen is showing, the case being played, score/combo/clock, and the
// short-lived feedback (found rings, miss crosses, score popups, the
// hint pulse). Stars, best scores and unlocks are mirrored to
// localStorage so closing the tab doesn't lose them.

import { CASE_TUNING, SCORE } from './config.js';
import { buildCase, LEVELS } from './levels.js';
import { sfx } from './audio.js';

const STORAGE_KEY = 'double-take-progress-v1';

function blankProgress() {
  return {
    stars: LEVELS.map(() => 0),
    best: LEVELS.map(() => 0),
    unlocked: 1,
  };
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      // Only trust a save whose shape matches the current case list.
      if (Array.isArray(saved.stars) && saved.stars.length === LEVELS.length) return saved;
    }
  } catch {
    // Private browsing and friends: play without saving.
  }
  return blankProgress();
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Storage unavailable; the run still counts in memory.
  }
}

export function newGame() {
  return {
    screen: 'title', // title | map | play | win | lose; pause is an overlay flag
    paused: false,
    time: 0, // seconds since boot, drives all animation/feedback timing
    progress: loadProgress(),

    // The case currently on the desk.
    caseData: null,
    levelIdx: 0,
    score: 0,
    combo: 0,
    comboLeft: 0, // seconds before the combo streak cools off
    bestCombo: 0,
    clock: 0, // seconds remaining
    elapsed: 0,
    hintsLeft: 0,
    clicks: 0,
    misses: 0,
    foundCount: 0,

    // Transient feedback, all timestamped against `time`.
    markers: [], // {x, y, r, at} rings around found differences (scene coords)
    missMarks: [], // {x, y, sx, sy, at} red crosses for wrong guesses
    floaters: [], // {x, y, text, color, at} rising score text (stage coords)
    hintPulse: null, // {x, y, r, at} where the hint glinted
    shake: 0,
    message: '',
    messageAt: -10,
    lastTickSecond: -1,
    winStats: null,

    mouse: { x: -100, y: -100, down: false },
    magnifier: false,
    frozen: false, // screenshot staging holds the clock still
  };
}

// Put a line in the status bar, stamped so it can fade on schedule.
function announce(g, text) {
  g.message = text;
  g.messageAt = g.time;
}

// A piece of rising text above the click point.
function popText(g, stageX, stageY, rise, text, color) {
  g.floaters.push({ x: stageX, y: stageY - rise, text, color, at: g.time });
}

export function startCase(g, levelIdx, seed = (Date.now() % 100000) + 1) {
  const tuning = CASE_TUNING[levelIdx];
  g.levelIdx = levelIdx;
  g.caseData = buildCase(levelIdx, seed);
  g.screen = 'play';
  g.paused = false;

  g.score = 0;
  g.combo = 0;
  g.comboLeft = 0;
  g.bestCombo = 0;
  g.clock = tuning.seconds;
  g.elapsed = 0;
  g.hintsLeft = tuning.hints;
  g.clicks = 0;
  g.misses = 0;
  g.foundCount = 0;

  g.markers = [];
  g.missMarks = [];
  g.floaters = [];
  g.hintPulse = null;
  g.shake = 0;
  g.lastTickSecond = -1;
  g.winStats = null;

  announce(g, `Find ${g.caseData.total} differences`);
  sfx.paper();
}

export function remaining(g) {
  return g.caseData ? g.caseData.total - g.foundCount : 0;
}

function registerFind(g, hit, stageX, stageY) {
  hit.found = true;
  g.foundCount += 1;

  // A find inside the combo window extends the streak; otherwise the
  // streak restarts at one.
  g.combo = g.comboLeft > 0 ? g.combo + 1 : 1;
  g.bestCombo = Math.max(g.bestCombo, g.combo);
  g.comboLeft = SCORE.comboWindow;

  const gained = SCORE.find + (g.combo - 1) * SCORE.comboStep;
  g.score += gained;
  g.markers.push({ x: hit.x, y: hit.y, r: Math.max(26, hit.r * 0.82), at: g.time });
  popText(g, stageX, stageY, 14, `+${gained}`, '#1f6f6b');
  if (g.combo >= 3) {
    popText(g, stageX, stageY, 42, `COMBO x${g.combo}`, '#c0392b');
  }

  // Every third find in a row earns a free hint, while any remain.
  if (g.combo % 3 === 0 && remaining(g) > 0) {
    g.hintsLeft += 1;
    popText(g, stageX, stageY, 70, 'STREAK! +1 HINT', '#d9a441');
    g.message = 'Three in a row — the bureau grants a free hint';
  }

  announce(g, remaining(g) > 0 ? `${hit.label} — ${remaining(g)} to go` : 'Case closed!');
  sfx.find(g.combo - 1);
  if (remaining(g) === 0) closeCase(g, true);
}

function registerMiss(g, x, y, stageX, stageY) {
  g.misses += 1;
  g.combo = 0;
  g.comboLeft = 0;
  g.score = Math.max(0, g.score - SCORE.missPenalty);
  g.clock = Math.max(0, g.clock - SCORE.missTime);
  g.shake = 0.35;
  g.missMarks.push({ x, y, sx: stageX, sy: stageY, at: g.time });
  popText(g, stageX, stageY, 14, `-${SCORE.missPenalty} · -${SCORE.missTime}s`, '#c0392b');
  announce(g, 'Not a difference — the clock docks you 5s');
  sfx.miss();
  // A miss can spend the last of the clock.
  if (g.clock <= 0) closeCase(g, false);
}

/**
 * Judge a guess at scene coordinates (x, y); stageX/stageY locate the
 * click on screen for feedback placement.
 * Returns 'found', 'miss', or 'done' when no guess is being taken.
 */
export function guessAt(g, x, y, stageX, stageY) {
  if (!g.caseData || g.screen !== 'play' || g.paused) return 'done';
  g.clicks += 1;
  const hit = g.caseData.diffs.find(
    (d) => !d.found && Math.hypot(d.x - x, d.y - y) <= d.r + 10,
  );
  if (hit) {
    registerFind(g, hit, stageX, stageY);
    return 'found';
  }
  registerMiss(g, x, y, stageX, stageY);
  return 'miss';
}

export function useHint(g) {
  if (!g.caseData || g.screen !== 'play' || g.paused || g.hintsLeft <= 0) return false;
  const open = g.caseData.diffs.filter((d) => !d.found);
  if (open.length === 0) return false;

  const target = open[Math.floor(Math.random() * open.length)];
  g.hintsLeft -= 1;
  g.score = Math.max(0, g.score - SCORE.hintCost);
  g.hintPulse = { x: target.x, y: target.y, r: Math.max(52, target.r + 26), at: g.time };
  announce(g, 'The magnifier glints over one spot…');
  sfx.hint();
  return true;
}

// One star for closing the case; accuracy, spare hints, few misses and
// time in hand earn the rest.
export function starsFor(g) {
  const accuracy = g.clicks ? g.foundCount / g.clicks : 1;
  let stars = 1;
  if (accuracy >= 0.75 && g.hintsLeft >= 1) stars = 2;
  const comfortable = g.clock > CASE_TUNING[g.levelIdx].seconds * 0.25;
  if (accuracy >= 0.9 && g.misses <= 1 && comfortable) stars = 3;
  return stars;
}

export function closeCase(g, won) {
  const timeBonus = won ? Math.round(g.clock) * SCORE.timeBonusPerSec : 0;
  if (won) g.score += timeBonus;

  g.winStats = {
    won,
    score: g.score,
    timeBonus,
    elapsed: Math.round(g.elapsed),
    accuracy: g.clicks ? Math.round((g.foundCount / g.clicks) * 100) : 100,
    misses: g.misses,
    bestCombo: g.bestCombo,
    stars: won ? starsFor(g) : 0,
    found: g.foundCount,
    total: g.caseData.total,
  };
  g.screen = won ? 'win' : 'lose';

  if (!won) {
    sfx.lose();
    return;
  }
  const p = g.progress;
  p.stars[g.levelIdx] = Math.max(p.stars[g.levelIdx], g.winStats.stars);
  p.best[g.levelIdx] = Math.max(p.best[g.levelIdx], g.score);
  p.unlocked = Math.max(p.unlocked, Math.min(LEVELS.length, g.levelIdx + 2));
  saveProgress(p);
  sfx.win();
}

/** Advance the timers by dt seconds. */
export function update(g, dt) {
  g.time += dt;
  if (g.screen !== 'play' || g.paused || g.frozen) return;

  g.elapsed += dt;
  g.clock -= dt;

  if (g.comboLeft > 0) {
    g.comboLeft -= dt;
    if (g.comboLeft <= 0) g.combo = 0;
  }
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);

  // Audible countdown over the final ten seconds, once per second.
  const wholeSeconds = Math.ceil(g.clock);
  if (wholeSeconds <= 10 && wholeSeconds > 0 && wholeSeconds !== g.lastTickSecond) {
    g.lastTickSecond = wholeSeconds;
    sfx.tick();
  }

  if (g.clock <= 0) {
    g.clock = 0;
    closeCase(g, false);
  }
}
