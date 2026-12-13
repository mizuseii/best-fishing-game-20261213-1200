// data-spots-gear.js — the five spots, six rods, five baits, four
// dayparts. Pure data plus tiny lookup helpers; no game state lives
// here, so the shop, the painter and the bite table all read the same
// numbers the player is shown.

// ---------------------------------------------------------------- spots
// unlock: coins to open the spot forever (0 = open from day one).
// biteRate: how quickly something finds your bait here.
// rareBoost: multiplier on rare-and-better bite weights.
// depthM: how deep the water is, shown on the spot card and used to
// place the underwater floor and the deep species.
export const SPOTS = [
  {
    id: 'dock', name: 'Lantern Dock', unlock: 0, depthM: 4,
    biteRate: 1.0, rareBoost: 1.0, scenery: 'dock',
    blurb: 'Lanterns, planks and patient perch. Where every fisher starts.',
  },
  {
    id: 'reed', name: 'Reed Shallows', unlock: 0, depthM: 2,
    biteRate: 1.25, rareBoost: 0.9, scenery: 'reeds',
    blurb: 'Warm shallows full of darters. Fast bites, small fish, dawn magic.',
  },
  {
    id: 'mangrove', name: 'Mangrove Bend', unlock: 180, depthM: 5,
    biteRate: 0.95, rareBoost: 1.5, scenery: 'mangrove',
    blurb: 'Roots, shade and snappers. Eels after dark, ribbons at dusk.',
  },
  {
    id: 'channel', name: 'Deep Channel', unlock: 450, depthM: 14,
    biteRate: 0.8, rareBoost: 2.1, scenery: 'channel',
    blurb: 'The old river cut. Sturgeon below, lanternfish in the dark.',
  },
  {
    id: 'rocks', name: 'Lighthouse Rocks', unlock: 950, depthM: 10,
    biteRate: 0.85, rareBoost: 2.6, scenery: 'lighthouse',
    blurb: 'Surf, spearfish and a legend called Old Lantern. Bring a real rod.',
  },
];

export function spotById(id) {
  return SPOTS.find((s) => s.id === id) || SPOTS[0];
}

// ----------------------------------------------------------------- rods
// castM: furthest the bobber can land, in metres from the dock edge.
// tensionCap: how much fight the blank absorbs before the meter
//   races to the red (higher = calmer meter on the same fish).
// reelSpeed: metres per second gained while holding reel on a calm fish.
export const RODS = [
  {
    id: 'driftwood', name: 'Driftwood Rod', price: 0,
    castM: 14, tensionCap: 26, reelSpeed: 2.2, color: '#8a6a48',
    blurb: 'A stick, some line, and optimism.',
  },
  {
    id: 'bamboo', name: 'Bamboo Rod', price: 120,
    castM: 18, tensionCap: 34, reelSpeed: 2.7, color: '#b8a86a',
    blurb: 'Light, springy, kinder to light line.',
  },
  {
    id: 'willow', name: 'Willow Rod', price: 320,
    castM: 22, tensionCap: 44, reelSpeed: 3.2, color: '#7a8a5a',
    blurb: 'Bends deep and forgives a heavy hand.',
  },
  {
    id: 'carbon', name: 'Carbon Rod', price: 700,
    castM: 27, tensionCap: 56, reelSpeed: 3.9, color: '#3c4652',
    blurb: 'Crisp and strong. Channel fish start respecting you.',
  },
  {
    id: 'tideglass', name: 'Tideglass Rod', price: 1400,
    castM: 32, tensionCap: 70, reelSpeed: 4.6, color: '#4a9ab8',
    blurb: 'Sea-glass fibres that sing under load.',
  },
  {
    id: 'lanternkeeper', name: 'Lanternkeeper Rod', price: 2600,
    castM: 38, tensionCap: 88, reelSpeed: 5.4, color: '#c9862e',
    blurb: 'Built for one fish, by the keeper who almost caught it.',
  },
];

export function rodById(id) {
  return RODS.find((r) => r.id === id) || RODS[0];
}

// ---------------------------------------------------------------- baits
// Sold in packs of ten, one bait spent per cast. `boost` multiplies
// bite weights by rarity; `depth` baits fish best in one layer;
// `glow` baits keep working after dark when plain bait goes quiet.
export const BAITS = [
  {
    id: 'crumb', name: 'Bread Crumb', price: 0, pack: 10, depth: 'shallow',
    boost: {}, glow: false,
    blurb: 'Free forever. Minnows approve; legends do not.',
  },
  {
    id: 'worm', name: 'Garden Worm', price: 24, pack: 10, depth: 'mid',
    boost: { uncommon: 1.6 }, glow: false,
    blurb: 'The honest classic. Everything mid-water notices.',
  },
  {
    id: 'shrimp', name: 'River Shrimp', price: 55, pack: 10, depth: 'mid',
    boost: { uncommon: 1.4, rare: 2.0 }, glow: false,
    blurb: 'Snappers and bass cannot leave it alone.',
  },
  {
    id: 'glowgrub', name: 'Glow Grub', price: 90, pack: 10, depth: 'deep',
    boost: { rare: 2.2, epic: 2.6 }, glow: true,
    blurb: 'Pulses green in the dark. Night fish come to look.',
  },
  {
    id: 'moonmoth', name: 'Moon Moth', price: 160, pack: 10, depth: 'shallow',
    boost: { rare: 1.8, epic: 3.2, legendary: 3.0 }, glow: true,
    blurb: 'A pale moth that only flies at dusk. So do its fans.',
  },
];

export function baitById(id) {
  return BAITS.find((b) => b.id === id) || BAITS[0];
}

// ------------------------------------------------------------- dayparts
// The in-game clock runs 05:00 to 23:00, then the day ends. Each
// daypart changes the sky palette (render-sky-water.js), which species
// feed (data-species.js) and how fast bites come (biteRate below).
export const DAYPARTS = [
  { id: 'dawn',  label: 'Dawn',  from: 5,  to: 8,  icon: '🌅', biteRate: 1.35 },
  { id: 'day',   label: 'Day',   from: 8,  to: 17, icon: '☀️', biteRate: 1.0 },
  { id: 'dusk',  label: 'Dusk',  from: 17, to: 20, icon: '🌇', biteRate: 1.3 },
  { id: 'night', label: 'Night', from: 20, to: 23, icon: '🌙', biteRate: 0.85 },
];

export function daypartAt(hour) {
  for (const part of DAYPARTS) {
    if (hour >= part.from && hour < part.to) return part;
  }
  return DAYPARTS[3];
}

export const DAY_START_HOUR = 5;
export const DAY_END_HOUR = 23;
// One in-game hour of fishing takes this many real seconds, so a full
// day (05:00–23:00) is about thirteen minutes of play.
export const SECONDS_PER_GAME_HOUR = 45;

export const DEPTH_LAYERS = [
  { id: 'shallow', label: 'Shallow', key: '1', sinkPx: 26 },
  { id: 'mid',     label: 'Mid',     key: '2', sinkPx: 78 },
  { id: 'deep',    label: 'Deep',    key: '3', sinkPx: 150 },
];

export function depthLayer(id) {
  return DEPTH_LAYERS.find((d) => d.id === id) || DEPTH_LAYERS[1];
}
