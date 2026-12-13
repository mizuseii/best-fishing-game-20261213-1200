// ui-panels-shop-log.js — all DOM: the top bar, the always-visible
// right rail (catch log, day total, order, gear), and the overlay
// panels (menu, shop, species log, spots, help, pause, day summary,
// catch card). Canvas shows the water; DOM shows the numbers, crisp
// at any size — the rail is what proves the day's worth at a glance.

import {
  state, say, clockLabel, currentDaypart, currentSpot, currentRod,
  currentBait, creelValue, dayTotalValue, discoveredCount,
  speciesLogRows, bestCatchToday, sellCatch, buyRod, buyBait,
  unlockSpot, travelToSpot, passOneHour, resetSave, saveGame,
} from './state-day.js';
import { SPOTS, RODS, BAITS, DEPTH_LAYERS } from './data-spots-gear.js';
import { RARITIES, SPECIES } from './data-species.js';
import { resetFishing } from './fishing-cast-bite.js';
import { drawFishSpecies } from './render-fish-angler.js';
import { soundCoins, soundUiClick, setMuted, wakeAudio } from './audio-synth.js';

// Hooks main.js fills in (start game, next day) so this file never
// needs to import the boot code.
export const uiHooks = { onStartGame: null, onNewDay: null, onDayEnded: null };

const el = {};
export function bindUi() {
  for (const id of [
    'top-day', 'top-clock', 'top-coins', 'top-caught', 'top-earnings',
    'top-order', 'rail-spot', 'rail-log', 'rail-total', 'rail-order',
    'rail-gear', 'hint-line', 'overlay', 'catch-card', 'btn-mute',
  ]) {
    el[id] = document.getElementById(id);
  }
  document.body.addEventListener('click', onUiClick);
  refreshAllPanels();
}

export function openPanel(panel) {
  state.panel = panel;
  state.uiDirty = true;
  refreshAllPanels();
}
export function closePanel() {
  state.panel = 'none';
  state.uiDirty = true;
  refreshAllPanels();
}

function onUiClick(event) {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const [action, arg] = button.dataset.action.split(':');
  wakeAudio();
  soundUiClick();
  switch (action) {
    case 'start-game':
      if (uiHooks.onStartGame) uiHooks.onStartGame();
      break;
    case 'new-day':
      if (uiHooks.onNewDay) uiHooks.onNewDay();
      break;
    case 'open-shop': openPanel('shop'); break;
    case 'open-log': openPanel('log'); break;
    case 'open-spots': openPanel('spots'); break;
    case 'open-help': openPanel('help'); break;
    case 'close-panel': closePanel(); break;
    case 'resume': closePanel(); break;
    case 'sell-catch': {
      const sold = sellCatch();
      if (sold > 0) soundCoins();
      else say('The creel is empty — catch something first!', 2.6);
      refreshAllPanels();
      break;
    }
    case 'buy-rod': {
      const rod = RODS.find((r) => r.id === arg);
      if (rod && !buyRod(rod)) say(`Not enough coins for the ${rod.name} (${rod.price}).`, 3);
      else if (rod) soundCoins();
      refreshAllPanels();
      break;
    }
    case 'buy-bait': {
      const bait = BAITS.find((b) => b.id === arg);
      if (bait && !buyBait(bait)) say(`Not enough coins for ${bait.name} (${bait.price}).`, 3);
      else if (bait) soundCoins();
      refreshAllPanels();
      break;
    }
    case 'unlock-spot': {
      const spot = SPOTS.find((s) => s.id === arg);
      if (spot && !unlockSpot(spot)) say(`${spot.name} costs ${spot.unlock} coins to unlock.`, 3);
      else if (spot) soundCoins();
      refreshAllPanels();
      break;
    }
    case 'travel-spot': {
      if (travelToSpot(arg)) {
        resetFishing();
        closePanel();
      }
      refreshAllPanels();
      break;
    }
    case 'pass-hour': {
      const ended = passOneHour();
      refreshAllPanels();
      if (ended && uiHooks.onDayEnded) uiHooks.onDayEnded();
      break;
    }
    case 'set-depth':
      state.depthId = arg;
      say(`Depth: ${DEPTH_LAYERS.find((d) => d.id === arg).label} water. Different fish live there.`, 2.4);
      refreshAllPanels();
      break;
    case 'cycle-rod': cycleRod(); refreshAllPanels(); break;
    case 'cycle-bait': cycleBait(); refreshAllPanels(); break;
    case 'toggle-mute':
      setMuted(!state.muted);
      saveGame();
      refreshAllPanels();
      break;
    case 'reset-save':
      resetSave();
      resetFishing();
      say('Save wiped. A fresh day 1 at Lantern Dock.', 3.4);
      closePanel();
      refreshAllPanels();
      break;
    case 'dismiss-card':
      state.catchCard = null;
      refreshAllPanels();
      break;
    default:
      break;
  }
}

export function cycleRod() {
  const owned = RODS.filter((r) => state.ownedRods.includes(r.id));
  const idx = owned.findIndex((r) => r.id === state.rodId);
  state.rodId = owned[(idx + 1) % owned.length].id;
  const rod = currentRod();
  say(`🎣 ${rod.name} — casts ${rod.castM} m.`, 2.2);
  saveGame();
}

export function cycleBait() {
  const usable = BAITS.filter((b) => b.id === 'crumb' || (state.baitCounts[b.id] || 0) > 0);
  const idx = usable.findIndex((b) => b.id === state.baitId);
  state.baitId = usable[(idx + 1) % usable.length].id;
  const bait = currentBait();
  say(`Bait: ${bait.name} (${bait.id === 'crumb' ? '∞' : state.baitCounts[bait.id]} left).`, 2.2);
  saveGame();
}

// ------------------------------------------------------------ top + rail
export function refreshAllPanels() {
  if (!el['top-day']) return;
  refreshTopBar();
  refreshRail();
  refreshOverlay();
  refreshCatchCard();
  state.uiDirty = false;
}

// The half-second tick: numbers and card expiry only. Rebuilding the
// overlay on a timer would reset its scroll and eat clicks.
export function refreshLightPanels() {
  if (!el['top-day']) return;
  refreshTopBar();
  refreshRail();
  refreshCatchCard();
}

function refreshTopBar() {
  const part = currentDaypart();
  el['top-day'].textContent = `Day ${state.day}`;
  el['top-clock'].textContent = `${part.icon} ${clockLabel()} · ${part.label}`;
  el['top-coins'].textContent = `🪙 ${state.coins}`;
  el['top-caught'].textContent = `🐟 ${state.caughtToday} caught`;
  el['top-earnings'].textContent = `Day worth ${dayTotalValue()} coins`;
  el['top-order'].textContent = state.order
    ? (state.orderDone ? '📋 Order done ✓' : `📋 ${state.order.speciesName} ${state.order.progress}/${state.order.count}`)
    : '';
  el['btn-mute'].textContent = state.muted ? '🔇' : '🔊';
}

function rarityDot(rarity) {
  return `<span class="dot" style="background:${RARITIES[rarity].color}"></span>`;
}

function refreshRail() {
  const spot = currentSpot();
  el['rail-spot'].innerHTML =
    `<div class="rail-spot-name">📍 ${spot.name}</div>` +
    `<div class="rail-spot-sub">${spot.depthM} m deep · ${currentDaypart().label} bites ×${(spot.biteRate * currentDaypart().biteRate).toFixed(2)} · species ${discoveredCount()}/${SPECIES.length}</div>`;

  const rows = [...state.creel].slice(-6).reverse();
  if (rows.length === 0) {
    el['rail-log'].innerHTML =
      '<div class="log-empty">No fish yet today.<br>Cast out — the log fills here.</div>';
  } else {
    el['rail-log'].innerHTML = rows.map((e) =>
      `<div class="log-row">${rarityDot(e.rarity)}` +
      `<span class="log-name">${e.name}</span>` +
      `<span class="log-kg">${e.kg.toFixed(2)} kg</span>` +
      `<span class="log-price">${e.price} 🪙</span></div>`,
    ).join('');
  }
  const more = state.creel.length - rows.length;
  el['rail-total'].innerHTML =
    (more > 0 ? `<div class="log-more">…and ${more} more in the creel</div>` : '') +
    `<div class="total-row"><span>Creel value</span><b>${creelValue()} 🪙</b></div>` +
    `<div class="total-row"><span>Sold today</span><b>${state.soldTodayCoins} 🪙</b></div>` +
    `<div class="total-row grand"><span>DAY TOTAL</span><b>${dayTotalValue()} 🪙</b></div>`;

  el['rail-order'].innerHTML = state.order
    ? `<div class="order-title">📋 Harbour order ${state.orderDone ? '✓ complete' : ''}</div>` +
      `<div class="order-body">${state.order.count}× ${state.order.speciesName} ` +
      `(${state.order.progress}/${state.order.count}) → +${state.order.bonus} bonus coins</div>`
    : '';

  const rod = currentRod();
  const bait = currentBait();
  const baitLeft = bait.id === 'crumb' ? '∞' : (state.baitCounts[bait.id] || 0);
  el['rail-gear'].innerHTML =
    `<div class="gear-row">` +
    `<button class="gear-btn" data-action="cycle-rod" title="Switch rod (Q)">🎣 ${rod.name}<small>cast ${rod.castM} m · Q to swap</small></button>` +
    `<button class="gear-btn" data-action="cycle-bait" title="Switch bait (E)">🪱 ${bait.name} ×${baitLeft}<small>${bait.depth} water · E to swap</small></button>` +
    `</div>` +
    `<div class="depth-row">` +
    DEPTH_LAYERS.map((d) =>
      `<button class="depth-btn ${state.depthId === d.id ? 'active' : ''}" data-action="set-depth:${d.id}">${d.key} ${d.label}</button>`,
    ).join('') +
    `</div>`;
}

export function setHintLine(text) {
  if (el['hint-line'] && el['hint-line'].textContent !== text) {
    el['hint-line'].textContent = text;
  }
}

// Phase-aware coaching under the canvas, so a first-time player
// always knows the next verb.
export function phasePrompt() {
  if (state.mode === 'menu') return 'Welcome to Lantern Tide — press Start Fishing.';
  if (state.panel === 'shop') return '🛒 Sell the creel, then spend on rods and bait. Esc closes.';
  if (state.panel === 'log') return '📖 Every species has a spot, a daypart and a depth. Esc closes.';
  if (state.panel === 'spots') return '🗺️ Deeper water, rarer fish. Walking takes 25 minutes. Esc closes.';
  if (state.panel === 'help') return '🎣 Nibbles lie — strike when the bobber drags under. Esc closes.';
  const f = state.fishing;
  if (!f) return '';
  switch (f.phase) {
    case 'idle':
      return '🎯 Move mouse to aim · hold SPACE / mouse to charge · release to cast · 1/2/3 depth · Q rod · E bait';
    case 'charging':
      return 'Release on the gold tick for a perfect cast!';
    case 'casting':
      return 'Away it goes…';
    case 'waiting':
      return '👀 Watch the bobber. Small dips are nibbles — wait for it to drag UNDER, then strike!';
    case 'bite':
      return '‼️ BITE! SPACE / click NOW!';
    case 'fight':
      return '🎣 HOLD to reel · RELEASE when it runs or jumps · keep tension out of the red!';
    case 'landed':
      return 'In the creel! It is counted in the log on the right →';
    case 'lost':
      return 'Gone. Shake it off and cast again.';
    default:
      return '';
  }
}

// ---------------------------------------------------------------- overlay
function refreshOverlay() {
  const overlay = el.overlay;
  if (state.mode === 'menu') {
    overlay.innerHTML = menuHtml();
    overlay.className = 'overlay show menu-mode';
    return;
  }
  switch (state.panel) {
    case 'shop': overlay.innerHTML = shopHtml(); break;
    case 'log': overlay.innerHTML = speciesLogHtml(); paintSpeciesCanvases(); break;
    case 'spots': overlay.innerHTML = spotsHtml(); break;
    case 'help': overlay.innerHTML = helpHtml(); break;
    case 'pause': overlay.innerHTML = pauseHtml(); break;
    case 'summary': overlay.innerHTML = summaryHtml(); break;
    default:
      overlay.innerHTML = '';
      overlay.className = 'overlay';
      return;
  }
  overlay.className = 'overlay show';
}

function menuHtml() {
  const spotCards = SPOTS.map((s) => {
    const open = state.unlockedSpots.includes(s.id);
    return `<div class="spot-chip ${open ? 'open' : 'locked'}">
      <b>${open ? '📍' : '🔒'} ${s.name}</b>
      <span>${open ? `${s.depthM} m deep` : `${s.unlock} coins`}</span></div>`;
  }).join('');
  return `
  <div class="panel menu-panel">
    <div class="game-kicker">A QUIET FISHING DAY, FIVE WATERS, ONE LANTERN</div>
    <h1 class="game-title">LANTERN TIDE</h1>
    <div class="game-subtitle">5 spots · 24 species · 6 rods · 5 baits · 4 dayparts</div>
    <p class="menu-blurb">Aim, cast, and <b>read the bobber</b> — nibbles lie, real bites drag it
    under. Then fight the fish on a tension line that snaps if you bully it.
    Sell the creel, fill the harbour order, unlock deeper water, and chase
    the legend called <b>Old Lantern</b>.</p>
    <div class="spot-chips">${spotCards}</div>
    <div class="menu-actions">
      <button class="big-btn" data-action="start-game">🎣 Start Fishing — Day ${state.day}</button>
      <button class="ghost-btn" data-action="open-help">How to play</button>
    </div>
    <div class="menu-foot">🪙 ${state.coins} coins · 🐟 ${discoveredCount()}/${SPECIES.length} species found · ${currentDaypart().label} ${clockLabel()}, ${currentSpot().name}</div>
  </div>`;
}

function shopHtml() {
  const rodRows = RODS.map((rod) => {
    const owned = state.ownedRods.includes(rod.id);
    const equipped = state.rodId === rod.id;
    const button = equipped
      ? '<button class="buy-btn equipped" disabled>Equipped</button>'
      : owned
        ? `<button class="buy-btn" data-action="buy-rod:${rod.id}">Equip</button>`
        : `<button class="buy-btn ${state.coins < rod.price ? 'cant' : ''}" data-action="buy-rod:${rod.id}">Buy ${rod.price} 🪙</button>`;
    return `<div class="shop-row">
      <div class="shop-main"><b>🎣 ${rod.name}</b>
        <span>cast ${rod.castM} m · tension cap ${rod.tensionCap} · reel ${rod.reelSpeed} m/s</span>
        <small>${rod.blurb}</small></div>${button}</div>`;
  }).join('');
  const baitRows = BAITS.map((bait) => {
    const count = bait.id === 'crumb' ? '∞' : (state.baitCounts[bait.id] || 0);
    const button = bait.id === 'crumb'
      ? `<button class="buy-btn" data-action="buy-bait:${bait.id}" disabled>Free forever</button>`
      : `<button class="buy-btn ${state.coins < bait.price ? 'cant' : ''}" data-action="buy-bait:${bait.id}">+${bait.pack} for ${bait.price} 🪙</button>`;
    return `<div class="shop-row">
      <div class="shop-main"><b>🪱 ${bait.name} <span class="count">×${count}</span></b>
        <span>${bait.depth} water${bait.glow ? ' · glows at night' : ''}</span>
        <small>${bait.blurb}</small></div>${button}</div>`;
  }).join('');
  return `
  <div class="panel shop-panel">
    <div class="panel-head"><h2>🛒 Harbour Shop</h2>
      <span class="coins-pill">🪙 ${state.coins}</span>
      <button class="close-btn" data-action="close-panel">✕</button></div>
    <div class="sell-bar">
      <div>Creel: <b>${state.creel.length} fish</b> worth <b>${creelValue()} 🪙</b>
      ${bestCatchToday() ? `· best: ${bestCatchToday().name} ${bestCatchToday().price} 🪙` : ''}</div>
      <button class="sell-btn" data-action="sell-catch">Sell all catch</button>
    </div>
    <div class="shop-cols">
      <div><h3>Rods — farther casts, calmer tension</h3>
      <div class="shop-list">${rodRows}</div></div>
      <div><h3>Bait — one per cast, chosen fish notice</h3>
      <div class="shop-list">${baitRows}</div>
      <div class="panel-foot">Glow Grub and Moon Moth keep biting after dark,
      when plain bait goes quiet. Better rods calm the tension meter on big fish.</div></div>
    </div>
  </div>`;
}

function speciesLogHtml() {
  const cells = speciesLogRows().map(({ species, seen }) => `
    <div class="species-cell ${seen ? 'found' : 'unknown'}">
      <canvas width="86" height="40" data-species="${species.id}"></canvas>
      <div class="species-name">${seen ? species.name : '???'}</div>
      <div class="species-meta">${rarityDot(species.rarity)} ${RARITIES[species.rarity].label}
        ${seen ? `· ×${seen.count} · best ${seen.bestKg.toFixed(2)} kg` : `· ${species.depth} water`}</div>
    </div>`).join('');
  return `
  <div class="panel log-panel">
    <div class="panel-head"><h2>📖 Species Log — ${discoveredCount()} / ${SPECIES.length} found</h2>
      <button class="close-btn" data-action="close-panel">✕</button></div>
    <div class="species-grid">${cells}</div>
    <div class="panel-foot">Undiscovered fish hint at their depth. Rarer fish feed at specific spots and dayparts — check the spots panel.</div>
  </div>`;
}

function paintSpeciesCanvases() {
  document.querySelectorAll('canvas[data-species]').forEach((canvas) => {
    const species = SPECIES.find((s) => s.id === canvas.dataset.species);
    const seen = state.discovered[species.id];
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const shown = seen
      ? species
      : { ...species, body: '#1c2c3c', belly: '#1c2c3c', fin: '#16242f', glow: null, pattern: 'plain' };
    drawFishSpecies(ctx, 46, 21, 58, 1, shown, 1.3);
  });
}

function spotsHtml() {
  const cards = SPOTS.map((spot) => {
    const open = state.unlockedSpots.includes(spot.id);
    const here = state.spotId === spot.id;
    const pool = SPECIES.filter((s) => s.spots.includes(spot.id));
    const best = pool.reduce((a, b) =>
      RARITIES[b.rarity].biteWeight < RARITIES[a.rarity].biteWeight ? b : a, pool[0]);
    const button = here
      ? '<button class="buy-btn equipped" disabled>You are here</button>'
      : open
        ? `<button class="buy-btn" data-action="travel-spot:${spot.id}">Walk here (25 min)</button>`
        : `<button class="buy-btn ${state.coins < spot.unlock ? 'cant' : ''}" data-action="unlock-spot:${spot.id}">Unlock ${spot.unlock} 🪙</button>`;
    return `<div class="spot-card ${here ? 'here' : ''}">
      <div class="shop-main"><b>${open ? '📍' : '🔒'} ${spot.name}</b>
        <span>${spot.depthM} m deep · ${pool.length} species · rarest: ${best.name}</span>
        <small>${spot.blurb}</small></div>${button}</div>`;
  }).join('');
  return `
  <div class="panel spots-panel">
    <div class="panel-head"><h2>🗺️ Fishing Spots</h2>
      <span class="coins-pill">🪙 ${state.coins}</span>
      <button class="close-btn" data-action="close-panel">✕</button></div>
    <div class="shop-list">${cards}</div>
    <div class="panel-foot">Deeper spots bite slower but hold rarer fish. Dawn and dusk bite fastest; night belongs to glowing bait.</div>
  </div>`;
}

function helpHtml() {
  return `
  <div class="panel help-panel">
    <div class="panel-head"><h2>🎣 How to play Lantern Tide</h2>
      <button class="close-btn" data-action="close-panel">✕</button></div>
    <div class="help-cols">
      <div>
        <h3>1 · Aim &amp; cast</h3>
        <p>Move the <b>mouse</b> to aim, pick a depth with <b>1 / 2 / 3</b>
        (shallow / mid / deep — species live in layers), then
        <b>hold SPACE or mouse</b> to charge and release on the gold tick.
        Farther casts reach warier, rarer fish. <b>Q</b> swaps rod, <b>E</b> bait.</p>
        <h3>2 · Read the bite</h3>
        <p>Small dips and soft ticks are <b>nibbles</b> — pressing then scares
        the fish (three scares lose the bait). A real bite <b>drags the bobber
        under</b> with a red ring and a ping: press <b>SPACE / click</b> inside
        the shrinking ring to set the hook.</p>
        <h3>3 · Fight on tension</h3>
        <p><b>Hold</b> to reel, <b>release</b> when the fish runs or jumps.
        Tension in the red snaps the line; a slack line shakes the hook free.
        Stamina drains under load — long fights get easier.</p>
      </div>
      <div>
        <h3>4 · The day's worth</h3>
        <p>Every catch is counted in the <b>right-rail log</b> with its weight
        and price. Sell the creel in the <b>shop</b> for rods, bait and new
        spots. Fill the <b>harbour order</b> for bonus coins.</p>
        <h3>5 · Time &amp; place</h3>
        <p>The clock runs <b>05:00–23:00</b> through dawn, day, dusk and night.
        Species feed in their own dayparts; glowing bait owns the night.
        Use <b>⏩ +1h</b> to wait for dusk. <b>P</b> pauses, <b>M</b> mutes,
        <b>R</b> reels in early.</p>
        <button class="ghost-btn danger" data-action="reset-save">Reset save</button>
      </div>
    </div>
  </div>`;
}

function pauseHtml() {
  return `
  <div class="panel small-panel">
    <h2>⏸ Paused</h2>
    <p>The water waits. Day ${state.day}, ${clockLabel()}, ${state.caughtToday} fish so far.</p>
    <div class="menu-actions">
      <button class="big-btn" data-action="resume">Keep fishing</button>
      <button class="ghost-btn" data-action="open-help">How to play</button>
    </div>
  </div>`;
}

function summaryHtml() {
  const best = bestCatchToday();
  const rows = [...state.creel].slice(-6).reverse().map((e) =>
    `<div class="log-row">${rarityDot(e.rarity)}<span class="log-name">${e.name}</span>` +
    `<span class="log-kg">${e.kg.toFixed(2)} kg</span><span class="log-price">${e.price} 🪙</span></div>`,
  ).join('') || '<div class="log-empty">The creel came home empty.</div>';
  return `
  <div class="panel small-panel summary-panel">
    <h2>🌙 Day ${state.day} — the lanterns come on</h2>
    <div class="summary-stats">
      <div><b>${state.caughtToday}</b><span>fish caught</span></div>
      <div><b>${dayTotalValue()} 🪙</b><span>day's worth</span></div>
      <div><b>${discoveredCount()}/${SPECIES.length}</b><span>species found</span></div>
      <div><b>${best ? `${best.name}` : '—'}</b><span>best catch${best ? ` · ${best.price} 🪙` : ''}</span></div>
    </div>
    <div class="summary-log">${rows}</div>
    <p>${state.orderDone
      ? '📋 Harbour order filled — the cook sends thanks.'
      : `📋 The order for ${state.order ? state.order.speciesName : 'fish'} went unfilled. Tomorrow, then.`}</p>
    <div class="menu-actions">
      <button class="big-btn" data-action="new-day">🌅 Start Day ${state.day + 1}</button>
    </div>
    <div class="panel-foot">Unsold fish stay in the creel overnight and can be sold tomorrow.</div>
  </div>`;
}

// ------------------------------------------------------------- catch card
function refreshCatchCard() {
  const card = el['catch-card'];
  const shown = state.catchCard &&
    performance.now() / 1000 < state.catchCard.until && state.mode === 'play';
  if (!shown) {
    if (card.className !== 'catch-card') {
      card.className = 'catch-card';
      card.innerHTML = '';
      card.dataset.key = '';
    }
    return;
  }
  const { entry, isNew } = state.catchCard;
  const cardKey = `${entry.speciesId}|${entry.kg}|${state.caughtToday}`;
  if (card.dataset.key === cardKey && card.className.includes('show')) return;
  card.dataset.key = cardKey;
  const species = SPECIES.find((s) => s.id === entry.speciesId);
  card.className = `catch-card show rarity-${entry.rarity}`;
  card.innerHTML = `
    <button class="card-close" data-action="dismiss-card">✕</button>
    <div class="card-kicker">${isNew ? '✨ NEW SPECIES!' : '🎣 CAUGHT!'}</div>
    <canvas id="card-fish" width="220" height="86"></canvas>
    <div class="card-name">${entry.name}</div>
    <div class="card-meta">${rarityDot(entry.rarity)} ${RARITIES[entry.rarity].label}
      · ${entry.kg.toFixed(2)} kg · <b>${entry.price} 🪙</b></div>
    <div class="card-blurb">${species.blurb}</div>
    <div class="card-count">Fish #${state.caughtToday} today · log updated →</div>`;
  const canvas = document.getElementById('card-fish');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    drawFishSpecies(ctx, 112, 44, 118, 1, species, performance.now() / 1000);
  }
}
