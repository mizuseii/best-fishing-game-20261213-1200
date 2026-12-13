// render-sky-water.js — the painter for everything that is not a fish
// or a person: sky, sun and moon, clouds, hills, the five spots'
// scenery, the water surface with its moving light, and the dim
// underwater world with silhouettes drifting through it.
//
// Colour comes from a palette keyed to the in-game hour, interpolated
// between anchors, so dawn genuinely melts into day and dusk into
// night while you fish. Each spot also tints the water and swaps the
// scenery: reeds, mangrove roots, channel buoys, lighthouse rocks.

import { clockHour, currentSpot } from './state-day.js';
import { VIEW } from './fishing-cast-bite.js';

const PALETTE_ANCHORS = [
  // hour, skyTop, skyMid, horizon, waterTop, waterDeep, hillFar, hillNear, sun
  { h: 5,    skyTop: '#3a4a72', skyMid: '#c97a6a', horizon: '#ffb37a', waterTop: '#7a6a7e', waterDeep: '#2c3550', hillFar: '#5a5a7e', hillNear: '#3c4258', sun: '#ffd9a0', dark: 0.45 },
  { h: 7,    skyTop: '#6ab0d8', skyMid: '#bfe0ea', horizon: '#ffe3ae', waterTop: '#4a90a8', waterDeep: '#1e4a63', hillFar: '#7a9a8a', hillNear: '#4a6e5e', sun: '#fff0c0', dark: 0.05 },
  { h: 12,   skyTop: '#4a9ad8', skyMid: '#a8d8f0', horizon: '#e8f6f2', waterTop: '#2e88a8', waterDeep: '#14425e', hillFar: '#6e9a84', hillNear: '#3e6652', sun: '#fff8d8', dark: 0 },
  { h: 16.5, skyTop: '#5a92c4', skyMid: '#c4dcea', horizon: '#ffe0ae', waterTop: '#3a7e9e', waterDeep: '#183e56', hillFar: '#6a8a7e', hillNear: '#405e50', sun: '#ffe8b0', dark: 0.05 },
  { h: 18.6, skyTop: '#3c3a6e', skyMid: '#b85a6e', horizon: '#ff9a4e', waterTop: '#6e5570', waterDeep: '#232040', hillFar: '#4e4468', hillNear: '#2e2a44', sun: '#ffb060', dark: 0.4 },
  { h: 20.4, skyTop: '#10162e', skyMid: '#26325a', horizon: '#4a4a72', waterTop: '#2a3a5e', waterDeep: '#0c1424', hillFar: '#232c46', hillNear: '#141c2e', sun: '#e8ecf6', dark: 1 },
  { h: 23,   skyTop: '#0c1226', skyMid: '#1e2a4a', horizon: '#3c3e63', waterTop: '#223254', waterDeep: '#0a101e', hillFar: '#1e2740', hillNear: '#111828', sun: '#e8ecf6', dark: 1 },
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mixColor(a, b, t) {
  const ca = hexRgb(a); const cb = hexRgb(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function paletteAt(hour) {
  const anchors = PALETTE_ANCHORS;
  let lo = anchors[0]; let hi = anchors[anchors.length - 1];
  for (let i = 0; i < anchors.length - 1; i++) {
    if (hour >= anchors[i].h && hour <= anchors[i + 1].h) {
      lo = anchors[i]; hi = anchors[i + 1]; break;
    }
  }
  const span = Math.max(0.001, hi.h - lo.h);
  const t = Math.max(0, Math.min(1, (hour - lo.h) / span));
  const out = { dark: lo.dark + (hi.dark - lo.dark) * t };
  for (const key of ['skyTop', 'skyMid', 'horizon', 'waterTop', 'waterDeep', 'hillFar', 'hillNear', 'sun']) {
    out[key] = mixColor(lo[key], hi[key], t);
  }
  return out;
}

// Deterministic pseudo-random from an integer, for stars/clouds/reeds
// that must not flicker between frames.
function seeded(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function drawSkyAndWater(ctx, now) {
  const pal = paletteAt(clockHour());
  const spot = currentSpot();
  drawSky(ctx, pal, now);
  drawHillsAndScenery(ctx, pal, spot, now);
  drawWater(ctx, pal, spot, now);
  drawUnderwater(ctx, pal, spot, now);
  return pal;
}

function drawSky(ctx, pal, now) {
  const { w, waterY } = VIEW;
  const grad = ctx.createLinearGradient(0, 0, 0, waterY);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.62, pal.skyMid);
  grad.addColorStop(1, pal.horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, waterY + 2);

  // Stars fade in with darkness.
  if (pal.dark > 0.25) {
    ctx.save();
    for (let i = 0; i < 90; i++) {
      const x = seeded(i * 3 + 1) * w;
      const y = seeded(i * 3 + 2) * (waterY - 90);
      const tw = 0.55 + 0.45 * Math.sin(now * 1.7 + i * 2.3);
      ctx.globalAlpha = (pal.dark - 0.2) * tw * 0.9;
      ctx.fillStyle = '#ffffff';
      const r = seeded(i * 3 + 3) * 1.5 + 0.6;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Sun arcs east→west across the day; the moon takes the night shift.
  const hour = clockHour();
  const dayT = Math.max(0, Math.min(1, (hour - 5) / 15)); // 05:00–20:00
  const sunX = 90 + dayT * (w - 220);
  const sunY = waterY - 26 - Math.sin(dayT * Math.PI) * 168;
  if (hour < 20.2) {
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 92);
    glow.addColorStop(0, pal.sun);
    glow.addColorStop(0.25, 'rgba(255,220,150,0.55)');
    glow.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 96, sunY - 96, 192, 192);
    ctx.fillStyle = pal.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, 25, 0, Math.PI * 2); ctx.fill();
  } else {
    const moonT = Math.min(1, (hour - 20) / 3.2);
    const moonX = w - 180 - moonT * 160;
    const moonY = 64 + moonT * 22;
    const glow = ctx.createRadialGradient(moonX, moonY, 4, moonX, moonY, 66);
    glow.addColorStop(0, 'rgba(232,236,246,0.8)');
    glow.addColorStop(1, 'rgba(232,236,246,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(moonX - 70, moonY - 70, 140, 140);
    ctx.fillStyle = '#eef1f8';
    ctx.beginPath(); ctx.arc(moonX, moonY, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(180,190,210,0.5)';
    ctx.beginPath(); ctx.arc(moonX - 6, moonY - 4, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(moonX + 7, moonY + 6, 3, 0, Math.PI * 2); ctx.fill();
  }

  // Slow clouds, tinted by the hour.
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const speed = 3.2 + seeded(i + 40) * 3;
    const x = ((seeded(i + 41) * (w + 320) + now * speed) % (w + 320)) - 160;
    const y = 30 + seeded(i + 42) * 105;
    const scale = 0.7 + seeded(i + 43) * 0.9;
    ctx.globalAlpha = 0.34 - pal.dark * 0.16;
    ctx.fillStyle = pal.dark > 0.5 ? '#8a97b8' : '#ffffff';
    cloudBlob(ctx, x, y, scale);
  }
  ctx.restore();
}

function cloudBlob(ctx, x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y, 52 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 34 * s, y + 5 * s, 34 * s, 11 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 36 * s, y + 4 * s, 38 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 4 * s, y - 11 * s, 32 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function hillPath(ctx, baseY, amp, seedOffset) {
  const { w } = VIEW;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (let x = 0; x <= w; x += 32) {
    const y = baseY - amp * (0.45 + 0.55 * seeded(seedOffset + x / 32)) -
      Math.sin(x * 0.006 + seedOffset) * amp * 0.35;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, baseY + 4);
  ctx.closePath();
  ctx.fill();
}

function drawHillsAndScenery(ctx, pal, spot, now) {
  const { w, waterY } = VIEW;
  ctx.fillStyle = pal.hillFar;
  hillPath(ctx, waterY, 74, 7);
  ctx.fillStyle = pal.hillNear;
  hillPath(ctx, waterY + 2, 40, 23);

  // A far shore line of tiny trees on the near hill.
  ctx.fillStyle = pal.hillNear;
  for (let i = 0; i < 26; i++) {
    const x = 240 + seeded(i + 90) * (w - 260);
    const hgt = 12 + seeded(i + 91) * 16;
    ctx.beginPath();
    ctx.moveTo(x, waterY - 6);
    ctx.lineTo(x + 5, waterY - 6 - hgt);
    ctx.lineTo(x + 10, waterY - 6);
    ctx.closePath(); ctx.fill();
  }

  if (spot.scenery === 'lighthouse') drawLighthouse(ctx, pal, now);
  if (spot.scenery === 'mangrove') drawMangroves(ctx, pal, now);
  if (spot.scenery === 'reeds') drawReedBank(ctx, pal, now, true);
  if (spot.scenery === 'channel') drawChannelMarkers(ctx, pal, now);
}

function drawLighthouse(ctx, pal, now) {
  const { waterY } = VIEW;
  const x = 806; const baseY = waterY + 4;
  // Rocks.
  ctx.fillStyle = '#3a4152';
  ctx.beginPath();
  ctx.moveTo(x - 74, baseY); ctx.lineTo(x - 38, baseY - 30);
  ctx.lineTo(x + 6, baseY - 40); ctx.lineTo(x + 52, baseY - 22);
  ctx.lineTo(x + 84, baseY); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.moveTo(x - 38, baseY - 30); ctx.lineTo(x + 6, baseY - 40);
  ctx.lineTo(x + 20, baseY - 18); ctx.lineTo(x - 16, baseY - 12);
  ctx.closePath(); ctx.fill();
  // Tower with bands.
  const topY = baseY - 168;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#c94a3e' : '#f2ede2';
    const y0 = topY + i * 27;
    const inset = i * 1.6;
    ctx.fillRect(x - 17 + inset * 0.4, y0, 34 - inset * 0.8, 27);
  }
  ctx.fillStyle = '#2c3242';
  ctx.fillRect(x - 20, topY - 8, 40, 9);          // gallery
  ctx.fillRect(x - 11, topY - 26, 22, 18);         // lamp room
  ctx.beginPath();                                  // roof
  ctx.moveTo(x - 15, topY - 26); ctx.lineTo(x, topY - 40); ctx.lineTo(x + 15, topY - 26);
  ctx.closePath(); ctx.fill();
  // The beam sweeps at dusk and night.
  const lampOn = pal.dark > 0.22;
  ctx.fillStyle = lampOn ? '#ffe9a0' : '#9ab4c4';
  ctx.fillRect(x - 7, topY - 23, 14, 12);
  if (lampOn) {
    const ang = Math.sin(now * 0.35) * 0.5 - 0.12;
    ctx.save();
    ctx.globalAlpha = 0.16 + pal.dark * 0.14;
    ctx.fillStyle = '#ffe9a0';
    ctx.beginPath();
    ctx.moveTo(x, topY - 17);
    ctx.lineTo(x - Math.cos(ang) * 430, topY - 17 + Math.sin(ang) * 430 - 44);
    ctx.lineTo(x - Math.cos(ang) * 430, topY - 17 + Math.sin(ang) * 430 + 44);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawMangroves(ctx, pal, now) {
  const { waterY } = VIEW;
  for (let i = 0; i < 5; i++) {
    const x = 430 + i * 118 + seeded(i + 7) * 30;
    const sway = Math.sin(now * 0.7 + i * 1.7) * 2;
    // Root stilts into the water.
    ctx.strokeStyle = '#3a2f28';
    ctx.lineWidth = 4;
    for (let r = -2; r <= 2; r++) {
      ctx.beginPath();
      ctx.moveTo(x + r * 7, waterY - 34);
      ctx.quadraticCurveTo(x + r * 13, waterY - 8, x + r * 17, waterY + 16);
      ctx.stroke();
    }
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, waterY - 30);
    ctx.quadraticCurveTo(x + sway, waterY - 66, x + sway * 2, waterY - 92);
    ctx.stroke();
    // Canopy blobs.
    ctx.fillStyle = pal.dark > 0.5 ? '#1e3a2e' : '#2e5e42';
    for (let b = 0; b < 4; b++) {
      const bx = x + sway * 2 + (seeded(i * 9 + b) - 0.5) * 74;
      const by = waterY - 104 + (seeded(i * 9 + b + 4) - 0.5) * 30;
      ctx.beginPath();
      ctx.ellipse(bx, by, 36, 19, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = pal.dark > 0.5 ? '#2a4e3c' : '#3e7a54';
    ctx.beginPath();
    ctx.ellipse(x + sway * 2 - 8, waterY - 112, 30, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawReedBank(ctx, pal, now, farBank) {
  const { w, waterY } = VIEW;
  const startX = farBank ? 330 : 0;
  for (let i = 0; i < 90; i++) {
    const x = startX + seeded(i + 200) * (w - startX - 8);
    const hgt = 34 + seeded(i + 201) * 52;
    const sway = Math.sin(now * 1.1 + i * 0.8) * 3.4;
    ctx.strokeStyle = pal.dark > 0.5 ? '#24402e' : (i % 3 ? '#4a7a3e' : '#6a9a4a');
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, waterY + 8);
    ctx.quadraticCurveTo(x + sway * 0.4, waterY - hgt * 0.6, x + sway, waterY - hgt);
    ctx.stroke();
    if (i % 4 === 0) { // cattail head
      ctx.fillStyle = '#6e4a2a';
      ctx.beginPath();
      ctx.ellipse(x + sway, waterY - hgt + 7, 3.2, 9, sway * 0.03, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawChannelMarkers(ctx, pal, now) {
  const { waterY } = VIEW;
  // Two navigation buoys marking the deep cut, bobbing on the swell.
  for (const [x, color] of [[520, '#c94a3e'], [742, '#3e8a5e']]) {
    const bob = Math.sin(now * 1.6 + x) * 3;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - 13, waterY + 6 + bob);
    ctx.lineTo(x + 13, waterY + 6 + bob);
    ctx.lineTo(x + 6, waterY - 16 + bob);
    ctx.lineTo(x - 6, waterY - 16 + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2ede2';
    ctx.fillRect(x - 9, waterY - 4 + bob, 18, 5);
    ctx.strokeStyle = '#2c3242'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, waterY - 16 + bob); ctx.lineTo(x, waterY - 30 + bob); ctx.stroke();
    if (pal.dark > 0.3) {
      const blink = (Math.sin(now * 2.4 + x) > 0.55) ? 0.95 : 0.12;
      ctx.save();
      ctx.globalAlpha = blink;
      ctx.fillStyle = color === '#c94a3e' ? '#ff7a6a' : '#7af2a8';
      ctx.beginPath(); ctx.arc(x, waterY - 34 + bob, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  // A distant cargo silhouette on the horizon.
  ctx.fillStyle = pal.hillNear;
  const shipX = 640 + Math.sin(now * 0.02) * 26;
  ctx.fillRect(shipX, waterY - 17, 86, 11);
  ctx.fillRect(shipX + 58, waterY - 30, 18, 13);
  ctx.fillRect(shipX + 10, waterY - 26, 26, 9);
}

function drawWater(ctx, pal, spot, now) {
  const { w, h, waterY } = VIEW;
  const grad = ctx.createLinearGradient(0, waterY, 0, h);
  grad.addColorStop(0, pal.waterTop);
  grad.addColorStop(0.4, pal.waterDeep);
  grad.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, waterY, w, h - waterY);

  // Sun/moon glitter path: short bright dashes in a column.
  const hour = clockHour();
  const dayT = Math.max(0, Math.min(1, (hour - 5) / 15));
  const glitterX = hour < 20.2 ? 90 + dayT * (w - 220) : w - 220;
  ctx.save();
  for (let i = 0; i < 46; i++) {
    const row = i / 46;
    const y = waterY + 6 + row * 190;
    const spread = 16 + row * 120;
    const x = glitterX + (seeded(i + 300) - 0.5) * spread * 2 +
      Math.sin(now * 1.9 + i * 1.7) * 7;
    const len = 7 + seeded(i + 301) * (10 + row * 26);
    ctx.globalAlpha = (0.34 - row * 0.2) * (0.6 + 0.4 * Math.sin(now * 2.6 + i * 2.9));
    ctx.fillStyle = pal.sun;
    ctx.fillRect(x - len / 2, y, len, 2.1);
  }
  ctx.restore();

  // General moving light streaks across the whole surface.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 34; i++) {
    const y = waterY + 8 + seeded(i + 400) * 250;
    const speed = 9 + seeded(i + 401) * 16;
    const x = ((seeded(i + 402) * (w + 160) + now * speed) % (w + 160)) - 80;
    const len = 16 + seeded(i + 403) * 44;
    ctx.globalAlpha = 0.05 + seeded(i + 404) * 0.11;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y - 2.2, x + len, y);
    ctx.stroke();
  }
  ctx.restore();

  // Surface line highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, waterY, w, 2);
}

function drawUnderwater(ctx, pal, spot, now) {
  const { w, h, waterY } = VIEW;
  // Dimming veil so the underwater reads as a different world, while
  // the hooked fish (drawn later, brighter) stays the hero.
  ctx.save();
  const veil = ctx.createLinearGradient(0, waterY, 0, h);
  veil.addColorStop(0, 'rgba(6,24,38,0.06)');
  veil.addColorStop(1, 'rgba(4,16,30,0.52)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, waterY, w, h - waterY);

  // Caustic light arcs drifting in the top layer.
  ctx.strokeStyle = 'rgba(190,235,250,0.5)';
  for (let i = 0; i < 16; i++) {
    const x = ((seeded(i + 500) * (w + 120) + now * 7) % (w + 120)) - 60;
    const y = waterY + 22 + seeded(i + 501) * 110;
    ctx.globalAlpha = 0.05 + 0.05 * Math.sin(now * 1.4 + i);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, 26 + seeded(i + 502) * 30, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Silhouette fish cruising the layers — the water is inhabited
  // even between bites. Dark shapes, gentle tail sway.
  for (let i = 0; i < 8; i++) {
    const layer = i % 3;
    const depthY = waterY + 52 + layer * 74 + seeded(i + 600) * 26;
    const dir = i % 2 ? 1 : -1;
    const speed = (11 + seeded(i + 601) * 13) * dir;
    let x = (seeded(i + 602) * (w + 240) + now * speed) % (w + 240);
    if (x < 0) x += w + 240;
    x -= 120;
    const len = 30 + seeded(i + 603) * 38;
    drawSilhouetteFish(ctx, x, depthY + Math.sin(now * 1.3 + i * 2) * 4, len, dir, now + i);
  }

  // Bottom: weed beds and rocks scaled by the spot's depth.
  const floorY = h - 8;
  for (let i = 0; i < 42; i++) {
    const x = seeded(i + 700) * w;
    const hgt = (spot.depthM < 4 ? 66 : 40) * (0.5 + seeded(i + 701));
    const sway = Math.sin(now * 0.9 + i * 1.3) * 5;
    ctx.strokeStyle = pal.dark > 0.5 ? 'rgba(24,58,44,0.9)' : 'rgba(34,96,66,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, floorY);
    ctx.quadraticCurveTo(x + sway, floorY - hgt * 0.6, x + sway * 1.8, floorY - hgt);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(30,40,54,0.85)';
  for (let i = 0; i < 12; i++) {
    const x = seeded(i + 800) * w;
    const r = 13 + seeded(i + 801) * 30;
    ctx.beginPath();
    ctx.ellipse(x, floorY + 4, r, r * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSilhouetteFish(ctx, x, y, len, dir, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.fillStyle = 'rgba(8,28,44,0.42)';
  const tailSway = Math.sin(t * 5.2) * len * 0.09;
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0);
  ctx.quadraticCurveTo(-len * 0.1, -len * 0.24, len * 0.34, -len * 0.08);
  ctx.quadraticCurveTo(len / 2, 0, len * 0.34, len * 0.08);
  ctx.quadraticCurveTo(-len * 0.1, len * 0.24, -len / 2, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-len / 2 + 2, 0);
  ctx.lineTo(-len / 2 - len * 0.26, -len * 0.2 + tailSway);
  ctx.lineTo(-len / 2 - len * 0.2, tailSway * 0.4);
  ctx.lineTo(-len / 2 - len * 0.26, len * 0.2 + tailSway);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Lantern glow used by the dock painter at dusk/night.
export function drawLanternGlow(ctx, x, y, now, strength = 1) {
  const flicker = 0.9 + 0.1 * Math.sin(now * 9 + x);
  const r = 54 * strength * flicker;
  const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
  grad.addColorStop(0, 'rgba(255,196,92,0.85)');
  grad.addColorStop(0.35, 'rgba(255,170,70,0.32)');
  grad.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
