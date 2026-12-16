// Deterministic screenshot setups, reached via ?shot=play|map|win|hint
// plus &seed=N. Each one plays the real game forward to a photogenic
// moment — mid-hunt at the sakura shrine, the eight-case map, a closed
// case report, a hint glinting over the coral city — then freezes time
// so repeated captures come out pixel-identical.

import { PANEL } from './config.js';
import { startCase, guessAt, useHint } from './state.js';

// Click a known forgery through the normal guessing path, as if the
// player had spotted it in the left-hand photograph.
function claimDifference(game, diff) {
  guessAt(game, diff.x, diff.y, PANEL.leftX + diff.x, PANEL.y + diff.y);
}

/** Stage the named scene on `game`. True when the name was recognised. */
export function stageShot(game, name, seed) {
  game.frozen = true;
  game.time = 120;

  if (name === 'play') {
    // Cover shot: sakura shrine, four of nine found, streak bonus banked.
    startCase(game, 6, seed);
    game.frozen = true;
    const diffs = game.caseData.diffs;
    claimDifference(game, diffs[0]);
    game.time += 1.2;
    claimDifference(game, diffs[1]);
    game.time += 1.1;
    claimDifference(game, diffs[2]);
    game.time += 1.0;
    claimDifference(game, diffs[3]);
    game.floaters = game.floaters.filter((floater) => floater.text.includes('STREAK'));
    game.clock = 196;
    game.elapsed = 84;
    game.message = 'five forgeries still hiding…';
    game.messageAt = game.time;
    game.mouse = { x: PANEL.rightX + 430, y: PANEL.y + 300, down: false };
    return true;
  }

  if (name === 'map') {
    game.progress = {
      stars: [3, 3, 2, 2, 1, 1, 0, 0],
      best: [1240, 1180, 980, 910, 760, 720, 0, 0],
      unlocked: 7,
    };
    game.screen = 'map';
    game.mouse = { x: 244, y: 270, down: false };
    return true;
  }

  if (name === 'win') {
    startCase(game, 6, seed);
    game.frozen = true;
    for (const diff of game.caseData.diffs) {
      game.time += 0.9;
      claimDifference(game, diff);
    }
    game.elapsed = 96;
    if (game.winStats) {
      game.winStats.elapsed = 96;
      game.winStats.accuracy = 100;
      game.winStats.misses = 0;
      game.winStats.stars = 3;
    }
    return true;
  }

  if (name === 'hint') {
    // Coral city with the magnifier up and a hint pulse mid-glint.
    startCase(game, 7, seed);
    game.frozen = true;
    const diffs = game.caseData.diffs;
    claimDifference(game, diffs[0]);
    game.time += 1.0;
    claimDifference(game, diffs[1]);
    useHint(game);
    const stillHidden = diffs.filter((diff) => !diff.found).sort((a, b) => a.y - b.y);
    const topmost = stillHidden[0];
    game.hintPulse = {
      x: topmost.x,
      y: topmost.y,
      r: Math.max(56, topmost.r + 28),
      at: game.time - 0.4,
    };
    game.floaters = [];
    game.magnifier = true;
    game.clock = 168;
    game.elapsed = 52;
    game.message = 'the magnifier glints over one spot…';
    game.messageAt = game.time;
    game.mouse = {
      x: Math.min(PANEL.rightX + game.hintPulse.x, 1150),
      y: Math.min(PANEL.y + game.hintPulse.y, 470),
      down: false,
    };
    return true;
  }

  return false;
}
