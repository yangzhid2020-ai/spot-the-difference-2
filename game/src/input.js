// Turning clicks and key presses into game actions.
//
// A click either lands on a button (title, map, report, pause overlay,
// or the footer under the photographs) or inside one of the two photos,
// where it becomes a guess. Keys mirror the buttons: H for a hint, M
// for the magnifier, P/Esc to pause, S for sound, digits open cases
// from the map, and Enter moves things along.

import { PANEL } from './config.js';
import { footerButtons } from './render.js';
import {
  titleButtons,
  howtoButtons,
  mapCards,
  mapButtons,
  winButtons,
  pauseButtons,
} from './screens.js';
import { startCase, guessAt, useHint } from './state.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { LEVELS } from './levels.js';

const inside = (x, y, rect) =>
  x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;

// What each button id does. Case cards (`case-<n>`) are handled apart
// because the id carries the level number.
const BUTTON_ACTIONS = {
  play: (g) => { g.screen = 'map'; g.paused = false; sfx.paper(); },
  map: (g) => { g.screen = 'map'; g.paused = false; sfx.paper(); },
  title: (g) => { g.screen = 'title'; },
  howto: (g) => { g.showHowto = true; },
  'close-howto': (g) => { g.showHowto = false; },
  hint: (g) => { useHint(g); },
  magnifier: (g) => { g.magnifier = !g.magnifier; },
  pause: (g) => { g.paused = true; },
  resume: (g) => { g.paused = false; },
  restart: (g) => { startCase(g, g.levelIdx); },
  replay: (g) => { startCase(g, g.levelIdx); },
  next: (g) => { startCase(g, Math.min(LEVELS.length - 1, g.levelIdx + 1)); },
  mute: () => { setMuted(!isMuted()); },
};

function activate(g, id) {
  sfx.click();
  if (id.startsWith('case-')) {
    const idx = Number(id.slice('case-'.length));
    if (idx < g.progress.unlocked) startCase(g, idx);
    return;
  }
  const action = BUTTON_ACTIONS[id];
  if (action) action(g);
}

// Try a list of buttons in order; report whether one swallowed the click.
// Only the footer greys buttons out, so only there is `disabled` honoured.
function clickButtons(g, x, y, buttons, honourDisabled = false) {
  for (const button of buttons) {
    if (honourDisabled && button.disabled) continue;
    if (inside(x, y, button)) {
      activate(g, button.id);
      return true;
    }
  }
  return false;
}

export function handleClick(g, x, y) {
  switch (g.screen) {
    case 'title':
      clickButtons(g, x, y, g.showHowto ? howtoButtons() : titleButtons());
      return;

    case 'map': {
      if (clickButtons(g, x, y, mapButtons())) return;
      for (const card of mapCards(g)) {
        if (!card.locked && inside(x, y, card)) {
          activate(g, card.id);
          return;
        }
      }
      return;
    }

    case 'win':
    case 'lose':
      clickButtons(g, x, y, winButtons(g));
      return;

    case 'play': {
      // The pause overlay sits above everything else.
      if (g.paused) {
        clickButtons(g, x, y, pauseButtons());
        return;
      }
      if (clickButtons(g, x, y, footerButtons(g), true)) return;
      // Otherwise the click may be a guess on either photograph;
      // convert stage coordinates into scene coordinates.
      for (const panelX of [PANEL.leftX, PANEL.rightX]) {
        const withinPanel =
          x >= panelX && x <= panelX + PANEL.w &&
          y >= PANEL.y && y <= PANEL.y + PANEL.h;
        if (withinPanel) {
          guessAt(g, x - panelX, y - PANEL.y, x, y);
          return;
        }
      }
      return;
    }

    default:
      return;
  }
}

export function handleKey(g, key) {
  const k = key.toLowerCase();

  // Sound toggling works from every screen.
  if (k === 's') {
    setMuted(!isMuted());
    return;
  }

  switch (g.screen) {
    case 'play':
      if (k === 'h') useHint(g);
      else if (k === 'm') g.magnifier = !g.magnifier;
      else if (k === 'p' || k === 'escape') g.paused = !g.paused;
      return;

    case 'map': {
      const idx = Number(k) - 1;
      if (idx >= 0 && idx < LEVELS.length && idx < g.progress.unlocked) {
        startCase(g, idx);
      } else if (k === 'escape') {
        g.screen = 'title';
      }
      return;
    }

    case 'title':
      if (k === 'enter' || k === ' ') {
        g.screen = 'map';
        sfx.paper();
      } else if (k === 'escape') {
        g.showHowto = false;
      }
      return;

    case 'win':
    case 'lose':
      if (k === 'enter') {
        // Advance after a win when there is a next case; else replay.
        const hasNext = g.screen === 'win' && g.levelIdx + 1 < LEVELS.length;
        startCase(g, hasNext ? g.levelIdx + 1 : g.levelIdx);
      } else if (k === 'escape') {
        g.screen = 'map';
      }
      return;

    default:
      return;
  }
}
