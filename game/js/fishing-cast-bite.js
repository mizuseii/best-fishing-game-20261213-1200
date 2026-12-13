// fishing-cast-bite.js — aiming, the power cast, the waiting game and
// reading the bite. This is the "reading, not mashing" half of the
// game: nibbles are small, slow dips with a soft tick; a real bite
// drags the bobber under with a red ring, a splash and a ping, and
// only then does pressing hook the fish. Pressing early scares it.
//
// The reel fight itself lives in fishing-reel-fight.js; this file
// hands over to startFight() the moment the hook sets.

import {
  state, rand, randRange, pickWeighted, say,
  currentSpot, currentRod, currentBait, currentDaypart,
} from './state-day.js';
import { RARITIES, bitePool } from './data-species.js';
import { depthLayer } from './data-spots-gear.js';
import {
  soundCast, soundPlop, soundNibble, soundBite, soundHookSet, soundScare,
} from './audio-synth.js';
import { startFight, updateFight } from './fishing-reel-fight.js';

// Canvas geometry shared with the painters. The canvas is 928×628;
// water starts at y=286 and the dock edge (0 m) is x=205.
export const VIEW = {
  w: 928, h: 628, waterY: 286, dockEdgeX: 205, pxPerM: 17.5,
  anglerX: 148, anglerFeetY: 282,
};

export function metresToX(m) { return VIEW.dockEdgeX + m * VIEW.pxPerM; }
export function xToMetres(x) { return (x - VIEW.dockEdgeX) / VIEW.pxPerM; }

export function newFishing() {
  return {
    phase: 'idle', // idle|charging|casting|waiting|bite|fight|landed|lost
    aimM: 9,
    power: 0,
    powerDir: 1,
    castM: 0,
    depthId: state.depthId,
    bobber: { x: metresToX(9), y: VIEW.waterY, vx: 0, vy: 0 },
    dip: 0,            // 0 = floating, 1 = dragged under
    waitT: 0,          // seconds until the next nibble/bite event
    nibblesLeft: 0,
    biteWindowT: 0,
    biteWindowMax: 1,
    scares: 0,
    hooked: null,      // { species, kg } once a bite starts
    fight: null,       // owned by fishing-reel-fight.js
    phaseT: 0,         // time in landed/lost phases
    rings: [],         // expanding water rings {x,y,r,maxR,alpha,color}
    particles: [],     // splash droplets {x,y,vx,vy,life,color,size}
    perfectCast: false,
    lastResult: '',
  };
}

export function resetFishing() {
  const aim = state.fishing ? state.fishing.aimM : 9;
  state.fishing = newFishing();
  state.fishing.aimM = aim;
}

export function spawnRing(x, y, color = 'rgba(255,255,255,0.7)', maxR = 34) {
  state.fishing.rings.push({ x, y, r: 3, maxR, alpha: 0.85, color });
}

export function spawnSplash(x, y, count = 16, power = 1) {
  const f = state.fishing;
  for (let i = 0; i < count; i++) {
    f.particles.push({
      x: x + randRange(-4, 4), y,
      vx: randRange(-55, 55) * power,
      vy: randRange(-190, -60) * power,
      life: randRange(0.35, 0.8),
      size: randRange(1.4, 3.4),
      color: rand() < 0.3 ? '#ffffff' : '#bfe6f2',
    });
  }
}

// ------------------------------------------------------------ the cast
export function beginCharge() {
  const f = state.fishing;
  if (f.phase !== 'idle') return;
  f.phase = 'charging';
  f.power = 0;
  f.powerDir = 1;
}

export function releaseCast() {
  const f = state.fishing;
  if (f.phase !== 'charging') return;
  const rod = currentRod();
  const bait = currentBait();
  // Spend the bait. Running out mid-day drops you back to free crumb
  // with a clear message instead of a dead button.
  if (bait.id !== 'crumb') {
    if ((state.baitCounts[bait.id] || 0) <= 0) {
      state.baitId = 'crumb';
      say(`Out of ${bait.name} — back to bread crumb. The shop sells more.`, 4);
    } else {
      state.baitCounts[bait.id] -= 1;
    }
  }
  f.castM = Math.max(2.5, f.power * rod.castM);
  f.depthId = state.depthId;
  f.perfectCast = Math.abs(f.castM - f.aimM) <= 1.1;
  // Bobber flight: a simple arc from the rod tip to the landing spot.
  f.bobber = { x: VIEW.anglerX + 62, y: VIEW.anglerFeetY - 86, vx: 0, vy: 0 };
  f.flightT = 0;
  f.flightDur = 0.55 + f.castM * 0.022;
  f.flightFrom = { ...f.bobber };
  f.flightTo = { x: metresToX(f.castM), y: VIEW.waterY + 2 };
  f.phase = 'casting';
  f.scares = 0;
  soundCast();
  state.uiDirty = true;
}

function landBobber() {
  const f = state.fishing;
  f.phase = 'waiting';
  f.bobber.y = VIEW.waterY + 2;
  spawnRing(f.bobber.x, VIEW.waterY + 3, 'rgba(255,255,255,0.8)', 42);
  spawnSplash(f.bobber.x, VIEW.waterY + 2, 10, 0.7);
  soundPlop(false);
  scheduleNextEvent(true);
  if (f.perfectCast) {
    say('🎯 Perfect cast — right on your mark. Fish notice that.', 2.6);
  } else {
    say(`Bobber down at ${f.castM.toFixed(1)} m, ${depthLayer(f.depthId).label.toLowerCase()} water. Watch it…`, 2.6);
  }
}

// ------------------------------------------------------- bite scheduling
// Wait time folds together spot, daypart, bait and cast quality, so
// choices made in the shop and on the clock are felt in the water.
export function biteRateFactor() {
  const spot = currentSpot();
  const part = currentDaypart();
  const bait = currentBait();
  let rate = spot.biteRate * part.biteRate;
  if (part.id === 'night' && !bait.glow) rate *= 0.68;
  if (part.id === 'night' && bait.glow) rate *= 1.25;
  if (state.fishing && state.fishing.perfectCast) rate *= 1.3;
  if (bait.depth === state.depthId) rate *= 1.12;
  return rate;
}

function scheduleNextEvent(first = false) {
  const f = state.fishing;
  if (first) {
    // A short story before the bite: 0–3 nibbles, fewer for big fish.
    f.nibblesLeft = Math.floor(rand() * 3.4);
    f.hooked = rollBiteSpecies();
  }
  const base = f.nibblesLeft > 0 ? randRange(1.6, 4.2) : randRange(2.2, 5.5);
  f.waitT = base / biteRateFactor();
}

// Which fish is down there, and how big. Weights stack: rarity base ×
// spot rare-boost × bait attraction × depth match × daypart match ×
// distance (farther casts reach warier, better fish).
export function rollBiteSpecies() {
  const f = state.fishing;
  const spot = currentSpot();
  const part = currentDaypart();
  const bait = currentBait();
  const pool = bitePool(spot.id, part.id);
  const far01 = Math.min(1, (f ? f.castM : 8) / currentRod().castM);
  const entries = pool.map((species) => {
    let weight = RARITIES[species.rarity].biteWeight;
    if (species.rarity !== 'common') weight *= spot.rareBoost;
    weight *= (bait.boost[species.rarity] || 1);
    weight *= species.depth === state.depthId ? 2.3 : 0.42;
    weight *= species.parts.includes(part.id) ? 1.7 : 0.45;
    if (species.rarity === 'rare') weight *= 0.55 + far01 * 0.9;
    if (species.rarity === 'epic' || species.rarity === 'legendary') {
      weight *= 0.3 + far01 * 1.5;
    }
    if (part.id === 'night' && bait.glow && species.glow) weight *= 1.8;
    return { item: species, weight };
  });
  const species = pickWeighted(entries);
  // Weight rolls skew small; the monsters are rare even within a species.
  const kg = species.kg[0] + (species.kg[1] - species.kg[0]) * Math.pow(rand(), 1.55);
  return { species, kg: Math.round(kg * 100) / 100 };
}

function fireNibble() {
  const f = state.fishing;
  f.nibblesLeft -= 1;
  f.dip = 0.45;
  spawnRing(f.bobber.x, VIEW.waterY + 3, 'rgba(255,255,255,0.55)', 24);
  soundNibble();
  scheduleNextEvent(false);
}

function fireBite() {
  const f = state.fishing;
  f.phase = 'bite';
  f.dip = 1;
  // Heavier, stronger fish give a shorter window; commons are kind.
  f.biteWindowMax = Math.max(0.55, 1.12 - f.hooked.species.fight * 0.055);
  f.biteWindowT = f.biteWindowMax;
  spawnRing(f.bobber.x, VIEW.waterY + 3, 'rgba(255,84,84,0.95)', 58);
  spawnRing(f.bobber.x, VIEW.waterY + 3, 'rgba(255,255,255,0.9)', 38);
  spawnSplash(f.bobber.x, VIEW.waterY + 2, 20, 1.1);
  soundBite();
  say('‼️ BITE! Press SPACE / click NOW to set the hook!', 1.4);
}

// Pressing at the wrong time is the one real mistake in the waiting
// game: the fish bolts, the wait restarts longer, and three scares
// cost the bait entirely. Mashing cannot work.
function scareFish() {
  const f = state.fishing;
  f.scares += 1;
  f.dip = 0;
  spawnSplash(f.bobber.x, VIEW.waterY + 2, 14, 0.9);
  soundScare();
  if (f.scares >= 3) {
    say('Three scares — the bait is gone and the spot is spooked. Cast again, gently.', 4);
    resetFishing();
    return;
  }
  say(`Too soon — that was only a nibble. It bolted (${f.scares}/3 scares). Wait for the bobber to drag under.`, 3.6);
  f.nibblesLeft = Math.floor(rand() * 2.4);
  f.hooked = rollBiteSpecies();
  f.waitT = randRange(4.5, 7.5) / biteRateFactor();
}

function missBite() {
  const f = state.fishing;
  say(`It spat the hook — a ${f.hooked.species.name} was right there. Bite window missed.`, 3.6);
  soundScare();
  resetFishing();
}

function setHook() {
  const f = state.fishing;
  soundHookSet();
  spawnSplash(f.bobber.x, VIEW.waterY + 2, 24, 1.25);
  say(`Hooked! A ${f.hooked.species.name} — hold to reel, release when it runs!`, 3.2);
  startFight(f.hooked.species, f.hooked.kg, f.castM);
}

// ------------------------------------------------------------ input verbs
// One press verb for mouse and Space; meaning depends on the phase.
// Returns true when the press was consumed by fishing.
export function pressAction() {
  const f = state.fishing;
  if (!f || state.mode !== 'play' || state.panel !== 'none') return false;
  switch (f.phase) {
    case 'idle': beginCharge(); return true;
    case 'waiting': scareFish(); return true;
    case 'bite': setHook(); return true;
    case 'fight': return true; // holding is tracked by input-controls
    default: return false;
  }
}

export function releaseAction() {
  const f = state.fishing;
  if (!f || state.mode !== 'play') return false;
  if (f.phase === 'charging') { releaseCast(); return true; }
  return false;
}

export function reelInEarly() {
  // R key: give up on this cast and wind in, no penalty.
  const f = state.fishing;
  if (f.phase === 'waiting' || f.phase === 'bite') {
    say('You reel in and check the bait. Cast again when ready.', 2.4);
    resetFishing();
  }
}

// ---------------------------------------------------------------- update
export function updateFishing(dt, reelHeld, nowSec) {
  const f = state.fishing;
  if (!f) return;

  // Rings and splash particles always animate, even in demo freeze,
  // so staged screenshots still look like living water.
  for (const ring of f.rings) {
    ring.r += dt * 46;
    ring.alpha = Math.max(0, 0.85 * (1 - ring.r / ring.maxR));
  }
  f.rings = f.rings.filter((r) => r.r < r.maxR);
  for (const p of f.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 520 * dt;
  }
  f.particles = f.particles.filter((p) => p.life > 0 && p.y < VIEW.waterY + 26);

  if (state.demoFreeze) return;
  if (state.panel === 'pause' || state.panel === 'summary') return;

  // Bobber dip eases back to floating unless a bite is holding it under.
  if (f.phase !== 'bite') f.dip = Math.max(0, f.dip - dt * 2.6);

  switch (f.phase) {
    case 'charging': {
      f.power += f.powerDir * dt * 1.15;
      if (f.power >= 1) { f.power = 1; f.powerDir = -1; }
      if (f.power <= 0) { f.power = 0; f.powerDir = 1; }
      break;
    }
    case 'casting': {
      f.flightT += dt / f.flightDur;
      const t = Math.min(1, f.flightT);
      f.bobber.x = f.flightFrom.x + (f.flightTo.x - f.flightFrom.x) * t;
      const arc = Math.sin(t * Math.PI) * (70 + f.castM * 3.2);
      f.bobber.y = f.flightFrom.y + (f.flightTo.y - f.flightFrom.y) * t - arc;
      if (t >= 1) landBobber();
      break;
    }
    case 'waiting': {
      f.waitT -= dt;
      if (f.waitT <= 0) {
        if (f.nibblesLeft > 0) fireNibble();
        else fireBite();
      }
      break;
    }
    case 'bite': {
      f.biteWindowT -= dt;
      if (f.biteWindowT <= 0) missBite();
      break;
    }
    case 'fight': {
      updateFight(dt, reelHeld, nowSec);
      break;
    }
    case 'landed':
    case 'lost': {
      f.phaseT -= dt;
      if (f.phaseT <= 0) resetFishing();
      break;
    }
    default:
      break;
  }
}
