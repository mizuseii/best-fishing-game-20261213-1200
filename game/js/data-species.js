// data-species.js — the 24 fish of Lantern Tide.
//
// Every species is invented for this game: its own name, colours, body
// shape and habits. The fields are the whole contract the rest of the
// game reads:
//   rarity  common | uncommon | rare | epic | legendary (drives the
//           bite-table weight, the catch-card colour and the price)
//   kg      [lightest, heaviest] a caught one can roll
//   price   coins per kilogram when sold at the shop
//   spots   which of the five fishing spots it can be hooked at
//   parts   which dayparts (dawn/day/dusk/night) it feeds in
//   depth   the water layer it prefers: shallow, mid or deep
//   fight   1 (a wet sock) to 10 (a small submarine) — reel-fight load
//   shape / body / belly / fin / pattern / glow — how the painter in
//           render-fish-angler.js draws it, so species read at a glance
//   blurb   one line for the species log and the catch card

export const RARITIES = {
  common:    { label: 'Common',    color: '#b8c4c9', biteWeight: 100 },
  uncommon:  { label: 'Uncommon',  color: '#7fd08a', biteWeight: 46 },
  rare:      { label: 'Rare',      color: '#5fb6e8', biteWeight: 18 },
  epic:      { label: 'Epic',      color: '#c792ea', biteWeight: 6 },
  legendary: { label: 'Legendary', color: '#ffb340', biteWeight: 1.6 },
};

export const SPECIES = [
  {
    id: 'ember-minnow', name: 'Ember Minnow', rarity: 'common',
    kg: [0.05, 0.4], price: 26, fight: 1, depth: 'shallow',
    spots: ['dock', 'reed'], parts: ['dawn', 'day', 'dusk'],
    shape: 'slim', body: '#e8843c', belly: '#ffd9a0', fin: '#c45a1e',
    pattern: 'stripe', blurb: 'A spark with fins. Bites anything, forgives everything.',
  },
  {
    id: 'reed-darter', name: 'Reed Darter', rarity: 'common',
    kg: [0.1, 0.7], price: 30, fight: 2, depth: 'shallow',
    spots: ['reed', 'mangrove'], parts: ['dawn', 'day'],
    shape: 'slim', body: '#7fae4c', belly: '#e6f0c0', fin: '#4e7a2e',
    pattern: 'bands', blurb: 'Lives between reed stems and darts before you blink.',
  },
  {
    id: 'copper-bream', name: 'Copper Bream', rarity: 'common',
    kg: [0.3, 1.6], price: 34, fight: 2, depth: 'mid',
    spots: ['dock', 'reed', 'channel'], parts: ['day', 'dusk'],
    shape: 'round', body: '#c47b4a', belly: '#f2d7ae', fin: '#8f5127',
    pattern: 'scales', blurb: 'Round, coppery, and proud of both facts.',
  },
  {
    id: 'lantern-perch', name: 'Lantern Perch', rarity: 'common',
    kg: [0.2, 1.1], price: 42, fight: 2, depth: 'mid', glow: '#ffd76a',
    spots: ['dock', 'rocks'], parts: ['dusk', 'night'],
    shape: 'round', body: '#3e6e8e', belly: '#cfe8f2', fin: '#274b63',
    pattern: 'spots', blurb: 'Its belly glows where the dock lanterns reflect.',
  },
  {
    id: 'mudwhisker', name: 'Mudwhisker Catfish', rarity: 'common',
    kg: [0.5, 2.8], price: 30, fight: 3, depth: 'deep',
    spots: ['mangrove', 'channel'], parts: ['dusk', 'night'],
    shape: 'catfish', body: '#6b6257', belly: '#cbbfa8', fin: '#4a4238',
    pattern: 'plain', blurb: 'Whiskers first, questions later. Tastes of river mud.',
  },
  {
    id: 'pebble-goby', name: 'Pebble Goby', rarity: 'common',
    kg: [0.05, 0.35], price: 24, fight: 1, depth: 'deep',
    spots: ['dock', 'rocks'], parts: ['day'],
    shape: 'goby', body: '#9a8f7a', belly: '#e8e0cc', fin: '#6e6350',
    pattern: 'spots', blurb: 'Camouflaged as a stone. A stone that occasionally bites.',
  },
  {
    id: 'sunstripe-dace', name: 'Sunstripe Dace', rarity: 'common',
    kg: [0.1, 0.8], price: 32, fight: 2, depth: 'shallow',
    spots: ['reed', 'dock'], parts: ['dawn', 'day'],
    shape: 'slim', body: '#d9b84a', belly: '#fff3c4', fin: '#a8842a',
    pattern: 'stripe', blurb: 'Wears one stripe of noon sunshine down each side.',
  },
  {
    id: 'velvet-eel', name: 'Velvet Eel', rarity: 'uncommon',
    kg: [0.4, 2.2], price: 68, fight: 4, depth: 'deep',
    spots: ['mangrove', 'channel'], parts: ['night'],
    shape: 'eel', body: '#4a3b5e', belly: '#9a86b8', fin: '#2e2440',
    pattern: 'plain', blurb: 'Slides out of the roots after dark, soft as poured ink.',
  },
  {
    id: 'moonscale-carp', name: 'Moonscale Carp', rarity: 'uncommon',
    kg: [0.8, 4.5], price: 58, fight: 4, depth: 'mid',
    spots: ['dock', 'reed', 'mangrove'], parts: ['dusk', 'night'],
    shape: 'round', body: '#b9c9d6', belly: '#f4f9fc', fin: '#7e97a8',
    pattern: 'scales', blurb: 'Each scale holds a little moonlight, even at noon.',
  },
  {
    id: 'bramble-pike', name: 'Bramble Pike', rarity: 'uncommon',
    kg: [0.7, 3.8], price: 64, fight: 5, depth: 'shallow',
    spots: ['reed', 'mangrove'], parts: ['dawn', 'dusk'],
    shape: 'pike', body: '#5e7a3a', belly: '#dfe8bc', fin: '#3c5224',
    pattern: 'bands', blurb: 'An ambush with teeth, hiding in the weed beds.',
  },
  {
    id: 'blossom-koi', name: 'Blossom Koi', rarity: 'uncommon',
    kg: [0.6, 3.2], price: 85, fight: 3, depth: 'shallow',
    spots: ['dock', 'reed'], parts: ['day'],
    shape: 'round', body: '#f2e8dc', belly: '#ffffff', fin: '#e88ca0',
    pattern: 'patches', blurb: 'Petal-pink patches. The dock cats respect it deeply.',
  },
  {
    id: 'storm-bass', name: 'Storm Bass', rarity: 'uncommon',
    kg: [0.6, 3.6], price: 72, fight: 5, depth: 'mid',
    spots: ['channel', 'rocks'], parts: ['dawn', 'day', 'dusk'],
    shape: 'bass', body: '#4e6e7e', belly: '#d5e6ec', fin: '#2e4a56',
    pattern: 'stripe', blurb: 'Fights like weather. Jumps when it is losing.',
  },
  {
    id: 'silver-needle', name: 'Silver Needlefish', rarity: 'uncommon',
    kg: [0.2, 1.0], price: 66, fight: 4, depth: 'shallow',
    spots: ['channel', 'rocks'], parts: ['day'],
    shape: 'needle', body: '#c8d6da', belly: '#f6fbfc', fin: '#8aa4ac',
    pattern: 'stripe', blurb: 'All beak and hurry. Skips across the surface fleeing.',
  },
  {
    id: 'root-snapper', name: 'Root Snapper', rarity: 'rare',
    kg: [1.0, 5.5], price: 118, fight: 6, depth: 'mid',
    spots: ['mangrove'], parts: ['dawn', 'dusk', 'night'],
    shape: 'bass', body: '#a84a3c', belly: '#f2c9ae', fin: '#70302a',
    pattern: 'bands', blurb: 'Guards the mangrove roots and charges rent in hooks.',
  },
  {
    id: 'deep-lanternfish', name: 'Deep Lanternfish', rarity: 'rare',
    kg: [0.3, 1.4], price: 140, fight: 4, depth: 'deep', glow: '#7ef2d8',
    spots: ['channel'], parts: ['night'],
    shape: 'round', body: '#26364e', belly: '#7ea6c4', fin: '#16222f',
    pattern: 'glowdots', blurb: 'Carries its own green lantern down where light gives up.',
  },
  {
    id: 'golden-sturgeon', name: 'Golden Sturgeon', rarity: 'rare',
    kg: [2.0, 9.0], price: 132, fight: 7, depth: 'deep',
    spots: ['channel', 'rocks'], parts: ['dawn', 'dusk'],
    shape: 'sturgeon', body: '#c9a24a', belly: '#f2e2ae', fin: '#8a6c26',
    pattern: 'ridge', blurb: 'Armoured in brass plates, older than the lighthouse.',
  },
  {
    id: 'scarlet-ribbon', name: 'Scarlet Ribbonfish', rarity: 'rare',
    kg: [0.5, 2.4], price: 150, fight: 5, depth: 'mid',
    spots: ['mangrove', 'channel'], parts: ['dusk'],
    shape: 'eel', body: '#c63a4a', belly: '#f6c0b8', fin: '#8a2432',
    pattern: 'bands', blurb: 'A ribbon of sunset that only swims at sunset.',
  },
  {
    id: 'frostfin-runner', name: 'Frostfin Runner', rarity: 'rare',
    kg: [0.8, 4.2], price: 124, fight: 6, depth: 'mid',
    spots: ['rocks', 'channel'], parts: ['dawn'],
    shape: 'bass', body: '#7eb8c9', belly: '#eef9fc', fin: '#4a8496',
    pattern: 'spots', blurb: 'Runs the cold dawn current past the rocks, fast and silver.',
  },
  {
    id: 'nightwing-ray', name: 'Nightwing Ray', rarity: 'epic',
    kg: [2.5, 11.0], price: 230, fight: 8, depth: 'deep',
    spots: ['channel', 'rocks'], parts: ['night'],
    shape: 'ray', body: '#3a4460', belly: '#aebad2', fin: '#242c42',
    pattern: 'spots', blurb: 'Flies underwater on slow black wings. The line goes quiet.',
  },
  {
    id: 'aurora-trout', name: 'Aurora Trout', rarity: 'epic',
    kg: [0.7, 3.4], price: 260, fight: 7, depth: 'shallow', glow: '#a8f2c8',
    spots: ['reed', 'rocks'], parts: ['dawn', 'night'],
    shape: 'slim', body: '#3e7a6e', belly: '#d8f2e2', fin: '#e87ab0',
    pattern: 'glowdots', blurb: 'Shimmers green and pink like the sky does further north.',
  },
  {
    id: 'tide-king', name: 'Tide King Spearfish', rarity: 'epic',
    kg: [3.0, 14.0], price: 240, fight: 9, depth: 'mid',
    spots: ['rocks'], parts: ['day', 'dusk'],
    shape: 'spear', body: '#2e5e8e', belly: '#d2e8f6', fin: '#1c3e5e',
    pattern: 'bands', blurb: 'A spear with a sail. It jumps higher than the dock rail.',
  },
  {
    id: 'phantom-koi', name: 'Phantom Koi', rarity: 'epic',
    kg: [0.8, 3.8], price: 300, fight: 6, depth: 'shallow', glow: '#cfd8ff',
    spots: ['dock', 'mangrove'], parts: ['night'],
    shape: 'round', body: '#e8ecf6', belly: '#ffffff', fin: '#aab6d8',
    pattern: 'patches', blurb: 'Pale as fog. Old fishers swear it only bites the patient.',
  },
  {
    id: 'crown-carp', name: 'Sunken Crown Carp', rarity: 'legendary',
    kg: [4.0, 16.0], price: 520, fight: 9, depth: 'deep', glow: '#ffd76a',
    spots: ['channel'], parts: ['dusk', 'night'],
    shape: 'round', body: '#8a6a2a', belly: '#f6e6ae', fin: '#5e461a',
    pattern: 'scales', blurb: 'Wears a crown of golden scales. One is caught each season.',
  },
  {
    id: 'old-lantern', name: 'Old Lantern', rarity: 'legendary',
    kg: [5.0, 22.0], price: 640, fight: 10, depth: 'deep', glow: '#ffb340',
    spots: ['rocks'], parts: ['night'],
    shape: 'catfish', body: '#2c3444', belly: '#8a97ae', fin: '#1a202c',
    pattern: 'glowdots', blurb: 'The first lantern lit on this coast, still swimming.',
  },
];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}

// Species that can bite at a spot in a daypart, before bait/depth
// modifiers. Falls back to the spot's whole pool so a cast is never
// guaranteed empty just because the clock moved on.
export function bitePool(spotId, daypart) {
  const atSpot = SPECIES.filter((s) => s.spots.includes(spotId));
  const awake = atSpot.filter((s) => s.parts.includes(daypart));
  return awake.length >= 3 ? awake : atSpot;
}

export function countByRarity() {
  const counts = {};
  for (const s of SPECIES) counts[s.rarity] = (counts[s.rarity] || 0) + 1;
  return counts;
}
