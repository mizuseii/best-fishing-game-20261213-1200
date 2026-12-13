// main.js — boot, the frame loop, and demo staging for screenshots.
//
// Frame order each tick: advance the day clock, update fishing
// (cast/bite/fight), paint sky→water→dock→line→fish→HUD, then refresh
// DOM panels only when something marked them dirty (plus a slow tick
// for the clock). Demo parameters (?demo=cover|menu|shop|log) stage
// rich, honest game states through the same state functions normal
// play uses — recordCatch, startFight, openPanel — then freeze the
// timers so a screenshot can be taken at leisure while the water,
// tails and lanterns keep animating.

import {
  state, seedRandom, startDay, advanceClock, recordCatch, loadGame,
  say, speciesById,
} from './state-day.js';
import { resetFishing, updateFishing, metresToX } from './fishing-cast-bite.js';
import { startFight } from './fishing-reel-fight.js';
import { drawSkyAndWater } from './render-sky-water.js';
import {
  drawDockAndAngler, drawLineTackleAndFish, drawFightHud, drawPowerMeter,
} from './render-fish-angler.js';
import {
  bindUi, uiHooks, openPanel, closePanel, refreshAllPanels,
  refreshLightPanels, setHintLine, phasePrompt,
} from './ui-panels-shop-log.js';
import { bindInput, input } from './input-controls.js';
import { wakeAudio } from './audio-synth.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

function startGame() {
  wakeAudio();
  state.mode = 'play';
  closePanel();
  resetFishing();
  say('🌅 Dawn at Lantern Dock. Aim with the mouse, hold SPACE to charge your cast.', 4.5);
  refreshAllPanels();
}

function startNextDay() {
  wakeAudio();
  startDay(state.day + 1);
  state.mode = 'play';
  closePanel();
  resetFishing();
  say(`🌅 Day ${state.day}. ${state.order ? state.order.text : ''}`, 5);
  refreshAllPanels();
}

function endDay() {
  if (state.mode !== 'play' || state.panel === 'summary') return;
  resetFishing();
  openPanel('summary');
}

uiHooks.onStartGame = startGame;
uiHooks.onNewDay = startNextDay;
uiHooks.onDayEnded = endDay;

// ------------------------------------------------------------ demo scenes
function stageCreel(catches) {
  for (const [speciesId, kg] of catches) {
    recordCatch(speciesById(speciesId), kg);
  }
  state.catchCard = null;
}

function stageBase({ spotId, clockMin, coins }) {
  seedRandom(20261213);
  state.mode = 'play';
  state.panel = 'none';
  state.day = 3;
  state.spotId = spotId;
  state.clockMin = clockMin;
  state.coins = coins;
  state.unlockedSpots = ['dock', 'reed', 'mangrove', 'channel', 'rocks'];
  state.ownedRods = ['driftwood', 'bamboo', 'willow', 'carbon'];
  state.rodId = 'willow';
  state.baitId = 'shrimp';
  state.baitCounts = { crumb: 999, worm: 8, shrimp: 7, glowgrub: 5, moonmoth: 2 };
  state.depthId = 'mid';
  state.creel = [];
  state.soldTodayCoins = 0;
  state.caughtToday = 0;
  state.discovered = {};
  state.demoFreeze = true;
  resetFishing();
}

const DEMO_SCENES = {
  // The cover: dusk at the lighthouse rocks, a Tide King mid-jump on
  // the end of a singing line, six fish already counted in the log.
  cover() {
    stageBase({ spotId: 'rocks', clockMin: 18 * 60 + 35, coins: 486 });
    stageCreel([
      ['storm-bass', 2.10], ['frostfin-runner', 1.85], ['copper-bream', 1.20],
      ['silver-needle', 0.62], ['lantern-perch', 0.84], ['golden-sturgeon', 4.60],
    ]);
    state.soldTodayCoins = 132;
    state.order = {
      speciesId: 'storm-bass', speciesName: 'Storm Bass',
      count: 2, bonus: 190, progress: 1,
      text: 'Harbour order: 2× Storm Bass → +190 bonus coins',
    };
    state.orderDone = false;
    const king = speciesById('tide-king');
    state.fishing.castM = 19;
    startFight(king, 6.40, 19);
    const fight = state.fishing.fight;
    fight.distM = 12.6;
    fight.tension = 76;
    fight.stamina = 57;
    fight.mood = 'jump';
    fight.jumpT = 0.52;
    say('🎣 Tide King on the line — release while it jumps!', 60);
  },

  menu() {
    stageBase({ spotId: 'dock', clockMin: 6 * 60 + 35, coins: 214 });
    state.mode = 'menu';
    stageCreel([['ember-minnow', 0.24], ['lantern-perch', 0.71], ['copper-bream', 0.95]]);
    state.order = {
      speciesId: 'copper-bream', speciesName: 'Copper Bream',
      count: 3, bonus: 96, progress: 1,
      text: 'Harbour order: 3× Copper Bream → +96 bonus coins',
    };
  },

  shop() {
    stageBase({ spotId: 'mangrove', clockMin: 17 * 60 + 48, coins: 642 });
    stageCreel([
      ['root-snapper', 3.15], ['bramble-pike', 2.02], ['moonscale-carp', 2.66],
      ['scarlet-ribbon', 1.34], ['mudwhisker', 1.88],
    ]);
    state.soldTodayCoins = 210;
    state.order = {
      speciesId: 'root-snapper', speciesName: 'Root Snapper',
      count: 1, bonus: 118, progress: 1,
      text: 'Harbour order: 1× Root Snapper → +118 bonus coins',
    };
    state.orderDone = true;
    state.fishing.phase = 'waiting';
    state.fishing.castM = 12;
    state.fishing.bobber.x = metresToX(12);
    state.fishing.hooked = { species: speciesById('velvet-eel'), kg: 1.2 };
    openPanel('shop');
  },

  log() {
    stageBase({ spotId: 'mangrove', clockMin: 21 * 60 + 16, coins: 388 });
    state.baitId = 'glowgrub';
    state.depthId = 'deep';
    stageCreel([
      ['velvet-eel', 1.62], ['deep-lanternfish', 0.88],
      ['phantom-koi', 2.24], ['moonscale-carp', 3.05],
    ]);
    // A fuller species log: twelve of the twenty-four found so far.
    for (const id of ['ember-minnow', 'reed-darter', 'copper-bream', 'sunstripe-dace',
      'pebble-goby', 'blossom-koi', 'storm-bass', 'bramble-pike', 'root-snapper',
      'aurora-trout', 'lantern-perch', 'mudwhisker']) {
      state.discovered[id] = { count: 2, bestKg: 1.4 };
    }
    state.soldTodayCoins = 96;
    state.order = {
      speciesId: 'velvet-eel', speciesName: 'Velvet Eel',
      count: 2, bonus: 122, progress: 1,
      text: 'Harbour order: 2× Velvet Eel → +122 bonus coins',
    };
    state.fishing.phase = 'waiting';
    state.fishing.castM = 10;
    state.fishing.bobber.x = metresToX(10);
    state.fishing.hooked = { species: speciesById('phantom-koi'), kg: 2.0 };
    openPanel('log');
  },
};

// ------------------------------------------------------------------- boot
function boot() {
  const params = new URLSearchParams(location.search);
  const demo = params.get('demo');
  bindUi();
  bindInput(canvas);
  if (demo && DEMO_SCENES[demo]) {
    DEMO_SCENES[demo]();
  } else {
    if (!loadGame()) startDay(1);
    resetFishing();
  }
  refreshAllPanels();
  requestAnimationFrame(frame);
}

let lastMs = performance.now();
let panelTick = 0;

function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  const now = nowMs / 1000;

  if (advanceClock(dt)) endDay();
  updateFishing(dt, input.held, now);

  drawSkyAndWater(ctx, now);
  drawDockAndAngler(ctx, now);
  drawLineTackleAndFish(ctx, now);
  drawPowerMeter(ctx, now);
  drawFightHud(ctx, now);

  const messageActive = state.message && now < state.messageUntil;
  setHintLine(messageActive ? state.message : phasePrompt());

  panelTick += dt;
  if (state.uiDirty) {
    panelTick = 0;
    refreshAllPanels();
  } else if (panelTick > 0.5) {
    panelTick = 0;
    refreshLightPanels();
  }
  requestAnimationFrame(frame);
}

// A small handle for automated playtests: read state, drive the same
// verbs a player uses. Harmless in normal play.
window.__lantern = {
  state,
  startGame,
  startNextDay,
  openPanel,
  closePanel,
};

boot();
