// input-controls.js — keyboard and mouse, translated into the game's
// verbs. One press verb (Space or mouse button) charges the cast,
// sets the hook and reels, depending on phase; holding is tracked
// separately because the fight reads "held" every frame.
//
//   mouse move   aim the cast          1/2/3  depth layer
//   hold/release charge & cast         Q / E  swap rod / bait
//   press        set the hook          R      reel in early
//   hold         reel the fish         P/Esc  pause / close panel
//   M            mute                  B/L/G  shop / log / spots

import { state, say } from './state-day.js';
import { DEPTH_LAYERS, RODS } from './data-spots-gear.js';
import {
  pressAction, releaseAction, reelInEarly, xToMetres,
} from './fishing-cast-bite.js';
import { currentRod } from './state-day.js';
import { openPanel, closePanel, cycleRod, cycleBait, refreshAllPanels } from './ui-panels-shop-log.js';
import { wakeAudio, setMuted } from './audio-synth.js';
import { saveGame } from './state-day.js';

export const input = {
  held: false,       // Space or mouse currently down (reeling/charging)
  heldByKey: false,
  heldByMouse: false,
};

function syncHeld() {
  input.held = input.heldByKey || input.heldByMouse;
}

export function bindInput(canvas) {
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const f = state.fishing;
    if (f && (f.phase === 'idle' || f.phase === 'charging')) {
      f.aimM = Math.max(3, Math.min(currentRod().castM, xToMetres(x)));
    }
  });

  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    wakeAudio();
    input.heldByMouse = true;
    syncHeld();
    pressAction();
  });
  window.addEventListener('mouseup', () => {
    if (!input.heldByMouse) return;
    input.heldByMouse = false;
    syncHeld();
    if (!input.held) releaseAction();
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'spacebar') {
      event.preventDefault();
      wakeAudio();
      input.heldByKey = true;
      syncHeld();
      if (state.mode === 'menu') return;
      pressAction();
      return;
    }
    if (state.mode !== 'play') {
      if (key === 'enter') {
        const start = document.querySelector('[data-action="start-game"]');
        if (start) start.click();
      }
      return;
    }
    switch (key) {
      case '1': case '2': case '3': {
        const layer = DEPTH_LAYERS[Number(key) - 1];
        state.depthId = layer.id;
        say(`Depth: ${layer.label} water.`, 1.8);
        refreshAllPanels();
        break;
      }
      case 'q': cycleRod(); refreshAllPanels(); break;
      case 'e': cycleBait(); refreshAllPanels(); break;
      case 'r': reelInEarly(); break;
      case 'b': togglePanel('shop'); break;
      case 'l': togglePanel('log'); break;
      case 'g': togglePanel('spots'); break;
      case 'h': togglePanel('help'); break;
      case 'm':
        setMuted(!state.muted);
        saveGame();
        say(state.muted ? '🔇 Sound off.' : '🔊 Sound on.', 1.6);
        refreshAllPanels();
        break;
      case 'p':
        if (state.panel === 'pause') closePanel();
        else if (state.panel === 'none') openPanel('pause');
        break;
      case 'escape':
        if (state.panel !== 'none' && state.panel !== 'summary') closePanel();
        break;
      case 'arrowleft':
      case 'a':
        nudgeAim(-1.2);
        break;
      case 'arrowright':
      case 'd':
        nudgeAim(1.2);
        break;
      default:
        break;
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.key === ' ' || event.key === 'Spacebar') {
      input.heldByKey = false;
      syncHeld();
      if (!input.held) releaseAction();
    }
  });

  // Losing focus mid-hold must not leave the reel stuck on.
  window.addEventListener('blur', () => {
    input.heldByKey = false;
    input.heldByMouse = false;
    syncHeld();
  });
}

function togglePanel(panel) {
  if (state.panel === panel) closePanel();
  else openPanel(panel);
}

function nudgeAim(deltaM) {
  const f = state.fishing;
  if (!f) return;
  const maxCast = RODS.find((r) => r.id === state.rodId).castM;
  f.aimM = Math.max(3, Math.min(maxCast, f.aimM + deltaM));
}
