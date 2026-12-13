// fishing-reel-fight.js — the fight after the hook sets.
//
// One button (hold Space / mouse) and one meter to read: tension.
// Holding reels the fish in and loads the line; the fish answers with
// moods — calm, rest, run, jump — and reeling through a run or a jump
// spikes tension toward the snap zone. Releasing lets tension fall
// but gives line back on runs, and leaving the line slack too long
// lets the fish shake the hook. Stamina drains while the fish is
// under load, so a long fight genuinely gets easier: runs weaken,
// rests lengthen, and the last metres come willingly.

import { state, rand, randRange, say, currentRod, recordCatch } from './state-day.js';
import { VIEW, metresToX, spawnRing, spawnSplash } from './fishing-cast-bite.js';
import {
  soundReelClick, soundLineStrain, soundSnap, soundSplashJump, soundCatch,
} from './audio-synth.js';

export function startFight(species, kg, castM) {
  const f = state.fishing;
  f.phase = 'fight';
  f.fight = {
    species, kg,
    distM: Math.max(3, castM),
    startDistM: Math.max(3, castM),
    tension: 34,
    stamina: 100,
    mood: 'run',           // the first surge, every time
    moodT: randRange(0.7, 1.2),
    jumpT: 0,              // 0..1 through a jump arc
    overT: 0,              // time spent in the snap zone
    slackT: 0,             // time spent with a slack line
    reeling: false,
    load: species.fight * (0.55 + Math.min(1.1, kg / Math.max(1, species.kg[1])) * 0.65),
    splashedThisJump: false,
  };
  state.uiDirty = true;
}

// The tension the line is heading for this instant. The rod's
// tensionCap is what a better rod buys you: the same fish, a calmer
// meter, more room to keep reeling through a run.
export function tensionTarget(fight, reeling) {
  const rod = currentRod();
  const stamina01 = fight.stamina / 100;
  const runBonus = (26 + fight.load * 3.4) * (0.45 + 0.55 * stamina01);
  if (reeling) {
    let target = fight.load * 9 - rod.tensionCap * 0.55 + 14;
    if (fight.mood === 'run') target += runBonus;
    if (fight.mood === 'jump') target += 24;
    if (fight.mood === 'rest') target -= 16;
    return Math.max(4, Math.min(118, target));
  }
  if (fight.mood === 'run') return 30 + fight.load * 3 * stamina01;
  if (fight.mood === 'jump') return 26;
  return 7;
}

function nextMood(fight) {
  const stamina01 = fight.stamina / 100;
  const jumpChance = fight.stamina < 78 ? 0.20 : 0.10;
  const roll = rand();
  if (roll < jumpChance && fight.distM > 2.2) {
    fight.mood = 'jump';
    fight.moodT = 0.85;
    fight.jumpT = 0;
    fight.splashedThisJump = false;
    soundSplashJump();
    return;
  }
  const runChance = (0.30 + fight.species.fight * 0.045) * (0.35 + 0.65 * stamina01);
  if (roll < jumpChance + runChance) {
    fight.mood = 'run';
    fight.moodT = randRange(0.8, 1.7) * (0.6 + 0.4 * stamina01);
  } else if (roll < jumpChance + runChance + 0.34) {
    fight.mood = 'rest';
    fight.moodT = randRange(1.0, 2.1) * (1.35 - 0.35 * stamina01);
  } else {
    fight.mood = 'calm';
    fight.moodT = randRange(0.9, 1.8);
  }
}

export function fightFishPosition(fight, nowSec) {
  // Where the painter draws the hooked fish: at the end of the line,
  // near the surface layer it was hooked in, arcing out on a jump.
  const x = metresToX(Math.max(0.4, fight.distM));
  let y = VIEW.waterY + 34 + Math.sin(nowSec * 2.1) * 5;
  if (fight.mood === 'jump') {
    const t = fight.jumpT;
    y = VIEW.waterY + 10 - Math.sin(t * Math.PI) * 92;
  } else if (fight.tension > 55) {
    y = VIEW.waterY + 16 + Math.sin(nowSec * 5.2) * 4; // dragged to the top
  }
  return { x, y };
}

function landFish(fight) {
  const f = state.fishing;
  const entry = recordCatch(fight.species, fight.kg);
  f.phase = 'landed';
  f.phaseT = 2.6;
  f.lastResult = `Caught ${entry.name} · ${entry.kg} kg · ${entry.price} coins`;
  spawnSplash(VIEW.dockEdgeX - 6, VIEW.waterY + 2, 30, 1.3);
  spawnRing(VIEW.dockEdgeX - 6, VIEW.waterY + 3, 'rgba(255,215,106,0.9)', 64);
  soundCatch(fight.species.rarity);
  say(`🎣 Caught! ${entry.name}, ${entry.kg} kg — worth ${entry.price} coins in the creel.`, 4.5);
  state.uiDirty = true;
}

function loseFish(reason) {
  const f = state.fishing;
  f.phase = 'lost';
  f.phaseT = 1.7;
  f.lastResult = reason;
  say(reason, 4.2);
  state.uiDirty = true;
}

export function updateFight(dt, reelHeld, nowSec) {
  const f = state.fishing;
  const fight = f.fight;
  if (!fight) return;
  const rod = currentRod();
  fight.reeling = reelHeld;

  // --- mood clock ---------------------------------------------------
  fight.moodT -= dt;
  if (fight.mood === 'jump') {
    fight.jumpT = Math.min(1, fight.jumpT + dt / 0.85);
    if (fight.jumpT > 0.45 && !fight.splashedThisJump) {
      fight.splashedThisJump = true;
      const pos = fightFishPosition(fight, nowSec);
      spawnSplash(pos.x, VIEW.waterY + 2, 18, 1.0);
      spawnRing(pos.x, VIEW.waterY + 3, 'rgba(255,255,255,0.8)', 46);
    }
  }
  if (fight.moodT <= 0) nextMood(fight);

  // --- tension chases its target ------------------------------------
  const target = tensionTarget(fight, reelHeld);
  const rate = target > fight.tension ? 62 : 78;
  fight.tension += Math.sign(target - fight.tension) *
    Math.min(Math.abs(target - fight.tension), rate * dt);
  fight.tension = Math.max(0, Math.min(112, fight.tension));

  if (reelHeld) {
    soundReelClick(fight.tension / 100, nowSec);
    soundLineStrain(fight.tension / 100);
  }

  // --- distance ------------------------------------------------------
  if (reelHeld) {
    let gain = rod.reelSpeed;
    if (fight.mood === 'run') gain *= 0.22;
    if (fight.mood === 'jump') gain *= 0.45;
    if (fight.mood === 'rest') gain *= 1.35;
    if (fight.stamina <= 0) gain *= 1.45;
    gain *= 1 - fight.species.fight * 0.028;
    fight.distM -= gain * dt;
  } else if (fight.mood === 'run') {
    // A running fish takes line back; it cannot run past where the
    // cast landed plus a little surge room.
    fight.distM = Math.min(
      fight.startDistM + 4,
      fight.distM + (0.55 + fight.load * 0.30) * (fight.stamina / 100) * dt,
    );
  }

  // --- stamina drains under load -------------------------------------
  if (fight.tension > 24) {
    const drain = (fight.tension / 100) * (7.5 - fight.species.fight * 0.42);
    fight.stamina = Math.max(0, fight.stamina - Math.max(0.6, drain) * dt);
  }

  // --- the two ways to lose ------------------------------------------
  if (fight.tension >= 98) {
    fight.overT += dt;
    if (fight.overT > 0.18) {
      say('⚠️ The line is singing — RELEASE before it snaps!', 0.9);
    }
    if (fight.overT >= 0.55) {
      soundSnap();
      spawnSplash(metresToX(fight.distM), VIEW.waterY + 2, 22, 1.1);
      loseFish(`💥 Line snapped! The ${fight.species.name} took your bait and its freedom. Release on runs.`);
      return;
    }
  } else {
    fight.overT = Math.max(0, fight.overT - dt * 2);
  }

  if (!reelHeld && fight.tension < 11 && fight.mood !== 'run') {
    fight.slackT += dt;
    if (fight.slackT > 1.4) {
      say('⚠️ Slack line — keep some tension or the hook shakes free!', 0.9);
    }
    if (fight.slackT >= 3.4) {
      loseFish(`The ${fight.species.name} shook the hook on a slack line. Keep gentle pressure on.`);
      return;
    }
  } else {
    fight.slackT = Math.max(0, fight.slackT - dt * 2.5);
  }

  // --- the way to win --------------------------------------------------
  if (fight.distM <= 0.8) landFish(fight);
}

// Short coaching line shown over the water during a fight; it names
// the mood so the player learns to read the fish, not just the meter.
export function fightHint(fight) {
  if (fight.tension >= 82) return 'RELEASE! Line at breaking point!';
  switch (fight.mood) {
    case 'run': return 'It runs! Release, let it tire…';
    case 'jump': return 'It jumps! Ease off, keep the line soft…';
    case 'rest': return 'It rests — reel now, gain line!';
    default: return 'Hold to reel. Watch for the run.';
  }
}
