// state-day.js — the one mutable game state, the day clock, the daily
// order, the creel (today's catch) and the coin economy.
//
// Everything else imports `state` and reads or mutates it through the
// functions here, so rules like "a catch is counted exactly once" and
// "the day total is creel value plus what already sold" live in one
// place instead of being re-derived by every panel.

import { SPECIES, speciesById } from './data-species.js';
import {
  SPOTS, spotById, rodById, baitById, daypartAt,
  DAY_START_HOUR, DAY_END_HOUR, SECONDS_PER_GAME_HOUR,
} from './data-spots-gear.js';

const SAVE_KEY = 'lantern-tide-save-v1';

// A tiny seeded RNG so demo staging and playtests can be repeatable;
// normal play reseeds from the clock at boot.
let rngSeed = (Date.now() % 2147483647) || 1;
export function seedRandom(seed) {
  rngSeed = (seed % 2147483647) || 1;
}
export function rand() {
  rngSeed = (rngSeed * 48271) % 2147483647;
  return (rngSeed - 1) / 2147483646;
}
export function randRange(lo, hi) {
  return lo + rand() * (hi - lo);
}
export function pickWeighted(entries) {
  // entries: [{ item, weight }] — returns one item.
  let total = 0;
  for (const e of entries) total += Math.max(0, e.weight);
  let roll = rand() * total;
  for (const e of entries) {
    roll -= Math.max(0, e.weight);
    if (roll <= 0) return e.item;
  }
  return entries[entries.length - 1].item;
}

export const state = {
  mode: 'menu',          // 'menu' | 'play'
  panel: 'none',         // none|shop|log|spots|help|summary|pause
  day: 1,
  clockMin: DAY_START_HOUR * 60 + 40, // minutes since midnight
  coins: 60,
  spotId: 'dock',
  unlockedSpots: ['dock', 'reed'],
  ownedRods: ['driftwood'],
  rodId: 'driftwood',
  baitId: 'crumb',
  baitCounts: { crumb: 999, worm: 6, shrimp: 0, glowgrub: 0, moonmoth: 0 },
  depthId: 'mid',
  creel: [],             // today's unsold catch entries
  soldTodayCoins: 0,
  caughtToday: 0,
  caughtTotal: 0,
  discovered: {},        // speciesId -> { count, bestKg }
  order: null,           // today's market order, see rollDailyOrder
  orderDone: false,
  muted: false,
  demoFreeze: false,     // screenshot staging: hold timers, keep painting
  message: '',           // transient hint line under the canvas
  messageUntil: 0,
  catchCard: null,       // { entry, isNew, until } shown after a catch
  fishing: null,         // owned by fishing-cast-bite / reel-fight
  uiDirty: true,
};

export function currentSpot() { return spotById(state.spotId); }
export function currentRod() { return rodById(state.rodId); }
export function currentBait() { return baitById(state.baitId); }
export function clockHour() { return state.clockMin / 60; }
export function currentDaypart() { return daypartAt(clockHour()); }

export function clockLabel() {
  const h = Math.floor(state.clockMin / 60);
  const m = Math.floor(state.clockMin % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function say(text, seconds = 3.2) {
  state.message = text;
  state.messageUntil = performance.now() / 1000 + seconds;
  state.uiDirty = true;
}

// ------------------------------------------------------------- day flow
export function startDay(dayNumber) {
  state.day = dayNumber;
  state.clockMin = DAY_START_HOUR * 60 + 40;
  // The creel carries overnight: unsold fish can be sold tomorrow.
  state.soldTodayCoins = 0;
  state.caughtToday = 0;
  state.orderDone = false;
  state.order = rollDailyOrder(dayNumber);
  state.catchCard = null;
  state.uiDirty = true;
}

// Advance the in-game clock by real elapsed seconds. Returns true when
// the day just ended (23:00) so the caller can open the summary.
export function advanceClock(realSeconds) {
  if (state.mode !== 'play' || state.demoFreeze) return false;
  if (state.panel === 'pause' || state.panel === 'summary') return false;
  const before = currentDaypart().id;
  const minuteBefore = Math.floor(state.clockMin);
  state.clockMin += (realSeconds / SECONDS_PER_GAME_HOUR) * 60;
  const after = currentDaypart().id;
  if (after !== before) {
    say(`${currentDaypart().icon} ${currentDaypart().label} settles over the water — different fish feed now.`, 4);
  }
  // Only repaint DOM when the displayed minute actually changes.
  if (Math.floor(state.clockMin) !== minuteBefore) state.uiDirty = true;
  if (state.clockMin >= DAY_END_HOUR * 60) {
    state.clockMin = DAY_END_HOUR * 60;
    return true;
  }
  return false;
}

// The "pass an hour" button: waiting for dusk is a real fishing
// decision, so it is a real button rather than a cheat.
export function passOneHour() {
  state.clockMin = Math.min(DAY_END_HOUR * 60, state.clockMin + 60);
  say(`You wait, watching the water. ${clockLabel()} — ${currentDaypart().label}.`);
  state.uiDirty = true;
  return state.clockMin >= DAY_END_HOUR * 60;
}

// ------------------------------------------------------------ the order
// One market order per day: a species (or a rarity) the harbour cook
// wants, with a coin bonus on top of the normal sale price. It gives
// spot/daypart/bait choices a reason beyond "bigger number".
export function rollDailyOrder(dayNumber) {
  const unlocked = SPOTS.filter((s) => state.unlockedSpots.includes(s.id));
  const pool = SPECIES.filter((s) =>
    s.spots.some((id) => unlocked.some((u) => u.id === id)) &&
    s.rarity !== 'legendary');
  const target = pool[Math.floor(rand() * pool.length)] || SPECIES[0];
  const count = target.rarity === 'common' ? 3 : target.rarity === 'uncommon' ? 2 : 1;
  const bonus = Math.round(target.price * count * (0.9 + dayNumber * 0.08));
  return {
    speciesId: target.id, speciesName: target.name,
    count, bonus, progress: 0,
    text: `Harbour order: ${count}× ${target.name} → +${bonus} bonus coins`,
  };
}

function noteOrderProgress(entry) {
  const order = state.order;
  if (!order || state.orderDone) return;
  if (entry.speciesId !== order.speciesId) return;
  order.progress += 1;
  if (order.progress >= order.count) {
    state.orderDone = true;
    state.coins += order.bonus;
    say(`📋 Order complete! +${order.bonus} bonus coins from the harbour cook.`, 5);
  }
}

// ------------------------------------------------------- catch & coins
export function creelValue() {
  return state.creel.reduce((sum, e) => sum + e.price, 0);
}

// What the day was worth so far: sold coins plus the creel still in
// hand. This is the number the right rail and the summary both show.
export function dayTotalValue() {
  return state.soldTodayCoins + creelValue();
}

// Count one landed fish. The single doorway every catch goes through:
// counter, creel, species log, order progress and the catch card all
// update here so they can never disagree.
export function recordCatch(species, kg) {
  const price = Math.max(2, Math.round(species.price * kg));
  const entry = {
    speciesId: species.id, name: species.name, rarity: species.rarity,
    kg: Math.round(kg * 100) / 100, price,
    spotId: state.spotId, daypart: currentDaypart().id,
    at: clockLabel(),
  };
  const seen = state.discovered[species.id];
  const isNew = !seen;
  state.discovered[species.id] = {
    count: (seen ? seen.count : 0) + 1,
    bestKg: Math.max(seen ? seen.bestKg : 0, entry.kg),
  };
  state.creel.push(entry);
  state.caughtToday += 1;
  state.caughtTotal += 1;
  noteOrderProgress(entry);
  state.catchCard = { entry, isNew, until: performance.now() / 1000 + 6 };
  state.uiDirty = true;
  saveGame();
  return entry;
}

export function sellCatch() {
  const value = creelValue();
  if (value <= 0) return 0;
  state.coins += value;
  state.soldTodayCoins += value;
  const n = state.creel.length;
  state.creel = [];
  say(`Sold ${n} fish for ${value} coins. The creel is empty and ready.`, 4);
  state.uiDirty = true;
  saveGame();
  return value;
}

export function buyRod(rod) {
  if (state.ownedRods.includes(rod.id)) { state.rodId = rod.id; }
  else if (state.coins < rod.price) return false;
  else {
    state.coins -= rod.price;
    state.ownedRods.push(rod.id);
    state.rodId = rod.id;
    say(`🎣 ${rod.name} is yours — casts ${rod.castM} m, calmer under load.`, 4);
  }
  state.uiDirty = true;
  saveGame();
  return true;
}

export function buyBait(bait) {
  if (state.coins < bait.price) return false;
  state.coins -= bait.price;
  state.baitCounts[bait.id] = (state.baitCounts[bait.id] || 0) + bait.pack;
  state.baitId = bait.id;
  say(`Bought ${bait.pack}× ${bait.name}. Baited and ready.`, 3.5);
  state.uiDirty = true;
  saveGame();
  return true;
}

export function unlockSpot(spot) {
  if (state.unlockedSpots.includes(spot.id)) return true;
  if (state.coins < spot.unlock) return false;
  state.coins -= spot.unlock;
  state.unlockedSpots.push(spot.id);
  say(`🗺️ ${spot.name} unlocked — ${spot.blurb}`, 5);
  state.uiDirty = true;
  saveGame();
  return true;
}

export function travelToSpot(spotId) {
  if (!state.unlockedSpots.includes(spotId)) return false;
  state.spotId = spotId;
  // Walking the coast takes a little of the day.
  state.clockMin = Math.min(DAY_END_HOUR * 60, state.clockMin + 25);
  say(`You walk to ${spotById(spotId).name}. ${clockLabel()}, ${currentDaypart().label}.`, 4);
  state.uiDirty = true;
  saveGame();
  return true;
}

export function discoveredCount() {
  return Object.keys(state.discovered).length;
}

export function speciesLogRows() {
  return SPECIES.map((s) => ({
    species: s,
    seen: state.discovered[s.id] || null,
  }));
}

export function bestCatchToday() {
  let best = null;
  for (const e of state.creel) if (!best || e.price > best.price) best = e;
  return best;
}

// ------------------------------------------------------------ save/load
export function saveGame() {
  if (state.demoFreeze) return; // staged screenshots never touch the save
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      day: state.day, coins: state.coins, spotId: state.spotId,
      unlockedSpots: state.unlockedSpots, ownedRods: state.ownedRods,
      rodId: state.rodId, baitId: state.baitId, baitCounts: state.baitCounts,
      discovered: state.discovered, caughtTotal: state.caughtTotal,
      muted: state.muted,
    }));
  } catch { /* private mode: play on without a save */ }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const save = JSON.parse(raw);
    state.coins = save.coins ?? state.coins;
    state.spotId = save.spotId || 'dock';
    state.unlockedSpots = save.unlockedSpots || ['dock', 'reed'];
    state.ownedRods = save.ownedRods || ['driftwood'];
    state.rodId = save.rodId || 'driftwood';
    state.baitId = save.baitId || 'crumb';
    state.baitCounts = { ...state.baitCounts, ...(save.baitCounts || {}) };
    state.discovered = save.discovered || {};
    state.caughtTotal = save.caughtTotal || 0;
    state.muted = !!save.muted;
    startDay(save.day || 1);
    return true;
  } catch {
    return false;
  }
}

export function resetSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  state.coins = 60;
  state.unlockedSpots = ['dock', 'reed'];
  state.ownedRods = ['driftwood'];
  state.rodId = 'driftwood';
  state.baitId = 'crumb';
  state.baitCounts = { crumb: 999, worm: 6, shrimp: 0, glowgrub: 0, moonmoth: 0 };
  state.discovered = {};
  state.caughtTotal = 0;
  state.spotId = 'dock';
  startDay(1);
  saveGame();
}

export { speciesById };
