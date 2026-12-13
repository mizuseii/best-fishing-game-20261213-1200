// render-fish-angler.js — the characters: every species drawn from
// its data (shape, colours, pattern, glow), the angler on the dock
// with a rod that bends under load, the line and bobber, and the
// in-canvas fight HUD (tension, stamina, distance).
//
// Fish are drawn facing +x in local space, length `len` nose to tail
// base, then flipped by `dir`. Shape profiles change the silhouette
// (round bream vs needle vs ray), patterns are clipped inside the
// body, so a Blossom Koi and a Storm Bass never read as the same blob.

import { state, currentRod } from './state-day.js';
import { VIEW, metresToX } from './fishing-cast-bite.js';
import { fightFishPosition, fightHint } from './fishing-reel-fight.js';
import { drawLanternGlow, paletteAt } from './render-sky-water.js';
import { clockHour } from './state-day.js';

const SHAPE_PROFILE = {
  // height: body depth / length, snout: nose sharpness, tail: fin size
  slim:     { height: 0.30, snout: 0.5, tail: 0.34 },
  round:    { height: 0.52, snout: 0.25, tail: 0.36 },
  bass:     { height: 0.42, snout: 0.45, tail: 0.38 },
  pike:     { height: 0.26, snout: 0.9, tail: 0.36 },
  needle:   { height: 0.15, snout: 1.0, tail: 0.30 },
  spear:    { height: 0.24, snout: 1.0, tail: 0.44 },
  eel:      { height: 0.19, snout: 0.4, tail: 0.16 },
  catfish:  { height: 0.36, snout: 0.2, tail: 0.40 },
  goby:     { height: 0.40, snout: 0.15, tail: 0.34 },
  sturgeon: { height: 0.30, snout: 0.85, tail: 0.46 },
  ray:      { height: 0.34, snout: 0.3, tail: 0.10 },
};

export function fishDrawLength(species, kg) {
  return Math.round(44 + Math.min(86, kg * 7.5) + species.fight * 3.2);
}

export function drawFishSpecies(ctx, x, y, len, dir, species, t, opts = {}) {
  const profile = SHAPE_PROFILE[species.shape] || SHAPE_PROFILE.slim;
  const h = len * profile.height;
  const tailSway = Math.sin(t * (opts.thrash ? 13 : 6.2)) * len * (opts.thrash ? 0.10 : 0.05);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  if (opts.angle) ctx.rotate(opts.angle);

  if (species.glow) {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, len * 0.85);
    glow.addColorStop(0, species.glow + '55');
    glow.addColorStop(1, species.glow + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(-len, -len, len * 2, len * 2);
  }

  // Tail fin behind the body.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  const tailX = -len * 0.46;
  ctx.moveTo(tailX + 4, 0);
  ctx.quadraticCurveTo(tailX - len * profile.tail * 0.6, -h * 0.72 + tailSway,
    tailX - len * profile.tail, -h * 0.78 + tailSway);
  ctx.quadraticCurveTo(tailX - len * profile.tail * 0.55, tailSway * 0.4,
    tailX - len * profile.tail, h * 0.78 + tailSway);
  ctx.quadraticCurveTo(tailX - len * profile.tail * 0.6, h * 0.72 + tailSway, tailX + 4, 0);
  ctx.fill();

  // Dorsal fin (a sail on the spearfish, a ridge on the sturgeon).
  ctx.beginPath();
  if (species.shape === 'spear') {
    ctx.moveTo(-len * 0.34, -h * 0.34);
    ctx.quadraticCurveTo(-len * 0.05, -h * 1.65, len * 0.16, -h * 0.42);
    ctx.quadraticCurveTo(-len * 0.1, -h * 0.5, -len * 0.34, -h * 0.34);
  } else if (species.shape !== 'ray' && species.shape !== 'eel') {
    ctx.moveTo(-len * 0.3, -h * 0.42);
    ctx.quadraticCurveTo(-len * 0.02, -h * 0.95, len * 0.2, -h * 0.46);
    ctx.quadraticCurveTo(-len * 0.05, -h * 0.52, -len * 0.3, -h * 0.42);
  }
  ctx.fill();

  // Body silhouette.
  const bodyPath = () => {
    ctx.beginPath();
    if (species.shape === 'ray') {
      // Wide diamond wings.
      ctx.moveTo(len * 0.42, 0);
      ctx.quadraticCurveTo(len * 0.05, -h * 1.25, -len * 0.38, -h * 0.55);
      ctx.quadraticCurveTo(-len * 0.5, 0, -len * 0.38, h * 0.55);
      ctx.quadraticCurveTo(len * 0.05, h * 1.25, len * 0.42, 0);
    } else {
      const noseX = len * (0.42 + profile.snout * 0.14);
      ctx.moveTo(noseX, 0);
      ctx.quadraticCurveTo(len * 0.22, -h * 0.62, -len * 0.12, -h * 0.52);
      ctx.quadraticCurveTo(-len * 0.4, -h * 0.34, tailX, -h * 0.1);
      ctx.lineTo(tailX, h * 0.1);
      ctx.quadraticCurveTo(-len * 0.4, h * 0.38, -len * 0.1, h * 0.54);
      ctx.quadraticCurveTo(len * 0.24, h * 0.6, noseX, 0);
    }
    ctx.closePath();
  };

  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, species.body);
  grad.addColorStop(0.72, species.body);
  grad.addColorStop(1, species.belly);
  bodyPath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Pattern, clipped to the body.
  ctx.save();
  bodyPath();
  ctx.clip();
  drawPattern(ctx, species, len, h, t);
  // Top-light sheen.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath();
  ctx.ellipse(len * 0.05, -h * 0.34, len * 0.34, h * 0.2, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  bodyPath();
  ctx.strokeStyle = 'rgba(10,24,36,0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Pectoral fin, flapping.
  const flap = Math.sin(t * 7.5) * 0.35;
  ctx.fillStyle = species.fin;
  ctx.save();
  ctx.translate(len * 0.16, h * 0.22);
  ctx.rotate(0.7 + flap);
  ctx.beginPath();
  ctx.ellipse(len * 0.09, 0, len * 0.11, h * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Species extras: whiskers, beaks.
  if (species.shape === 'catfish') {
    ctx.strokeStyle = species.belly;
    ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.44, h * 0.1 * s);
      ctx.quadraticCurveTo(len * 0.62, h * 0.34 * s, len * 0.7, h * 0.16 * s + tailSway * 0.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(len * 0.42, h * 0.2 * s);
      ctx.quadraticCurveTo(len * 0.56, h * 0.5 * s, len * 0.62, h * 0.62 * s);
      ctx.stroke();
    }
  }
  if (species.shape === 'needle' || species.shape === 'spear') {
    ctx.fillStyle = species.fin;
    ctx.beginPath();
    ctx.moveTo(len * 0.5, -h * 0.1);
    ctx.lineTo(len * 0.78, 0);
    ctx.lineTo(len * 0.5, h * 0.1);
    ctx.closePath(); ctx.fill();
  }
  if (species.shape === 'ray') {
    ctx.strokeStyle = species.fin;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-len * 0.44, 0);
    ctx.quadraticCurveTo(-len * 0.8, tailSway * 0.8, -len * 1.05, tailSway * 1.4);
    ctx.stroke();
  }

  // Gill curve, eye, mouth.
  ctx.strokeStyle = 'rgba(10,24,36,0.4)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(len * 0.3, 0, h * 0.34, -1.1, 1.1);
  ctx.stroke();
  const eyeX = len * 0.36; const eyeY = -h * 0.14;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(eyeX, eyeY, Math.max(2.4, len * 0.045), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#12202e';
  ctx.beginPath(); ctx.arc(eyeX + len * 0.012, eyeY, Math.max(1.4, len * 0.026), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(10,24,36,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(len * (0.44 + profile.snout * 0.1), h * 0.06, len * 0.035, 0.4, 2.4);
  ctx.stroke();

  ctx.restore();
}

function drawPattern(ctx, species, len, h, t) {
  ctx.save();
  switch (species.pattern) {
    case 'stripe': {
      ctx.fillStyle = species.fin;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.05, len * 0.46, h * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bands': {
      ctx.fillStyle = species.fin;
      ctx.globalAlpha = 0.55;
      for (let i = 0; i < 5; i++) {
        const x = -len * 0.36 + i * len * 0.17;
        ctx.save();
        ctx.translate(x, 0);
        ctx.rotate(0.16);
        ctx.fillRect(-len * 0.035, -h * 0.62, len * 0.07, h * 1.24);
        ctx.restore();
      }
      break;
    }
    case 'spots': {
      ctx.fillStyle = species.fin;
      ctx.globalAlpha = 0.6;
      for (let i = 0; i < 16; i++) {
        const x = -len * 0.4 + ((i * 37) % 80) / 100 * len;
        const y = -h * 0.4 + ((i * 53) % 70) / 100 * h;
        ctx.beginPath();
        ctx.arc(x, y, len * 0.028 + (i % 3) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'scales': {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1.3;
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 7; col++) {
          const x = -len * 0.36 + col * len * 0.12 + (row % 2) * len * 0.06;
          const y = -h * 0.34 + row * h * 0.24;
          ctx.beginPath();
          ctx.arc(x, y, len * 0.062, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }
      }
      break;
    }
    case 'patches': {
      ctx.fillStyle = species.fin;
      ctx.globalAlpha = 0.8;
      const blobs = [[-0.24, -0.16, 0.15], [0.05, 0.14, 0.18], [0.3, -0.2, 0.12], [-0.05, -0.3, 0.1]];
      for (const [bx, by, br] of blobs) {
        ctx.beginPath();
        ctx.ellipse(bx * len, by * h * 1.6, br * len, br * len * 0.66, bx * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'glowdots': {
      const pulse = 0.65 + 0.35 * Math.sin(t * 3.4);
      ctx.fillStyle = species.glow || '#aef2d8';
      for (let i = 0; i < 9; i++) {
        const x = -len * 0.38 + i * len * 0.095;
        const y = Math.sin(i * 1.4) * h * 0.18;
        ctx.globalAlpha = pulse;
        ctx.beginPath(); ctx.arc(x, y, len * 0.03 + 1, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = pulse * 0.3;
        ctx.beginPath(); ctx.arc(x, y, len * 0.06 + 2, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'ridge': {
      ctx.fillStyle = species.fin;
      for (let i = 0; i < 7; i++) {
        const x = -len * 0.34 + i * len * 0.115;
        ctx.beginPath();
        ctx.moveTo(x - len * 0.04, -h * 0.4);
        ctx.lineTo(x, -h * 0.62);
        ctx.lineTo(x + len * 0.04, -h * 0.4);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.arc(x, 0, len * 0.026, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

// ------------------------------------------------------------ dock+angler
export function rodTipPosition(now) {
  const f = state.fishing;
  const handX = VIEW.anglerX + 34;
  const handY = VIEW.anglerFeetY - 74;
  let angle = -0.72;      // resting, tip up over the water
  let bend = 6;
  if (f) {
    if (f.phase === 'charging') { angle = -0.72 - f.power * 0.5; bend = 8 + f.power * 26; }
    if (f.phase === 'casting') { angle = -0.35; bend = 10; }
    if (f.phase === 'waiting' || f.phase === 'bite') { angle = -0.62; bend = 9 + f.dip * 22; }
    if (f.phase === 'fight' && f.fight) {
      angle = -0.55 + f.fight.tension * 0.0022;
      bend = 12 + f.fight.tension * 0.62;
    }
    if (f.phase === 'landed') { angle = -0.95; bend = 20; }
  }
  const rodLen = 148;
  return {
    handX, handY,
    tipX: handX + Math.cos(angle) * rodLen,
    tipY: handY + Math.sin(angle) * rodLen + bend * 0.55,
    ctrlX: handX + Math.cos(angle) * rodLen * 0.55,
    ctrlY: handY + Math.sin(angle) * rodLen * 0.55 - bend * 0.35,
    bend,
  };
}

export function drawDockAndAngler(ctx, now) {
  const pal = paletteAt(clockHour());
  const { waterY, dockEdgeX, anglerX, anglerFeetY } = VIEW;

  // Dock posts and planks.
  ctx.fillStyle = '#4a3626';
  for (const px of [18, 84, 150, 198]) {
    ctx.fillRect(px, waterY - 4, 11, 74);
  }
  ctx.fillStyle = '#6e4f33';
  ctx.fillRect(0, waterY - 12, dockEdgeX + 14, 13);
  ctx.fillStyle = '#7e5c3c';
  for (let x = 4; x < dockEdgeX + 8; x += 27) {
    ctx.fillRect(x, waterY - 12, 23, 5);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, waterY - 1, dockEdgeX + 14, 3);
  // Rope coil and creel bucket on the planks.
  ctx.strokeStyle = '#c9b18a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(52, waterY - 15, 17, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(52, waterY - 18, 12, 4.2, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath();
  ctx.moveTo(96, waterY - 34); ctx.lineTo(124, waterY - 34);
  ctx.lineTo(120, waterY - 12); ctx.lineTo(100, waterY - 12);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5e3c22'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(110, waterY - 34, 13, Math.PI, Math.PI * 2); ctx.stroke();

  // Two dock lanterns — the game's namesake, lit as darkness falls.
  for (const lx of [26, 196]) {
    ctx.fillStyle = '#3a2c1e';
    ctx.fillRect(lx - 3, waterY - 96, 6, 84);
    ctx.fillRect(lx - 9, waterY - 104, 18, 6);
    const lit = 0.35 + pal.dark * 0.85;
    if (pal.dark > 0.12) drawLanternGlow(ctx, lx, waterY - 88, now, lit);
    ctx.fillStyle = pal.dark > 0.12 ? '#ffd76a' : '#e8dcc0';
    ctx.fillRect(lx - 6, waterY - 97, 12, 15);
    ctx.strokeStyle = '#2c2118'; ctx.lineWidth = 2;
    ctx.strokeRect(lx - 6, waterY - 97, 12, 15);
    // Lantern reflection shimmering below.
    if (pal.dark > 0.12) {
      ctx.save();
      ctx.globalAlpha = pal.dark * 0.5;
      ctx.fillStyle = '#ffb340';
      for (let i = 0; i < 7; i++) {
        const y = waterY + 8 + i * 13;
        const wob = Math.sin(now * 2.4 + i * 1.8 + lx) * (3 + i * 1.6);
        ctx.fillRect(lx + wob - 7 + i, y, 14 - i * 1.2, 2.4);
      }
      ctx.restore();
    }
  }

  drawAngler(ctx, now);
}

function drawAngler(ctx, now) {
  const { anglerX: x, anglerFeetY: feetY } = VIEW;
  const f = state.fishing;
  const fighting = f && f.phase === 'fight';
  const lean = fighting ? Math.min(10, f.fight.tension * 0.09) : Math.sin(now * 0.9) * 1.2;
  const hipY = feetY - 46;
  const shoulderX = x + 4 + lean;
  const shoulderY = feetY - 88;

  // Legs and boots.
  ctx.strokeStyle = '#33414f';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, hipY); ctx.lineTo(x - 9, feetY - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 3, hipY); ctx.lineTo(x + 15, feetY - 4); ctx.stroke();
  ctx.fillStyle = '#24303c';
  ctx.fillRect(x - 17, feetY - 6, 17, 6);
  ctx.fillRect(x + 8, feetY - 6, 18, 6);

  // Jacket torso.
  ctx.fillStyle = '#2e6e6a';
  ctx.beginPath();
  ctx.moveTo(x - 13, hipY + 4);
  ctx.quadraticCurveTo(x - 15, shoulderY + 8, shoulderX - 9, shoulderY - 4);
  ctx.lineTo(shoulderX + 13, shoulderY - 2);
  ctx.quadraticCurveTo(x + 16 + lean, hipY - 12, x + 13, hipY + 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2b04a'; // scarf
  ctx.fillRect(shoulderX - 8, shoulderY - 8, 19, 7);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(x - 13, hipY - 6, 27, 5);

  // Head and wide hat.
  const headX = shoulderX + 3;
  const headY = shoulderY - 20;
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(headX, headY, 12.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#12202e';
  ctx.beginPath(); ctx.arc(headX + 6, headY - 1, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,30,0.8)';
  ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.arc(headX + 4, headY + 4, 4.4, 0.3, 1.9); ctx.stroke();
  ctx.fillStyle = '#c9862e';
  ctx.beginPath();
  ctx.ellipse(headX, headY - 9, 21, 5.5, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(headX - 1, headY - 13, 11.5, 8, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a1e';
  ctx.fillRect(headX - 12, headY - 12, 23, 3.4);

  // Arms reaching to the rod handle; the rod itself bends by phase.
  const rod = rodTipPosition(now);
  ctx.strokeStyle = '#2e6e6a';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(shoulderX + 8, shoulderY + 4);
  ctx.quadraticCurveTo(x + 30 + lean, shoulderY + 20, rod.handX, rod.handY);
  ctx.stroke();
  ctx.strokeStyle = '#27605c';
  ctx.beginPath();
  ctx.moveTo(shoulderX + 2, shoulderY + 8);
  ctx.quadraticCurveTo(x + 24 + lean, shoulderY + 30, rod.handX - 12, rod.handY + 9);
  ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(rod.handX, rod.handY, 5.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(rod.handX - 12, rod.handY + 9, 5, 0, Math.PI * 2); ctx.fill();

  // The rod: two-segment curve so the bend reads under tension.
  const rodData = currentRod();
  ctx.strokeStyle = rodData.color;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(rod.handX - 18, rod.handY + 13);
  ctx.quadraticCurveTo(rod.ctrlX, rod.ctrlY, rod.tipX, rod.tipY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(rod.handX - 18, rod.handY + 11.6);
  ctx.quadraticCurveTo(rod.ctrlX, rod.ctrlY - 1.4, rod.tipX, rod.tipY - 1);
  ctx.stroke();
  // Reel drum.
  ctx.fillStyle = '#c9ced6';
  ctx.beginPath(); ctx.arc(rod.handX - 4, rod.handY + 12, 6.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a6472';
  ctx.beginPath(); ctx.arc(rod.handX - 4, rod.handY + 12, 2.8, 0, Math.PI * 2); ctx.fill();
}

// ---------------------------------------------------------- line & tackle
export function drawLineTackleAndFish(ctx, now) {
  const f = state.fishing;
  if (!f) return;
  const rod = rodTipPosition(now);

  // Rings and splash particles under everything else in this layer.
  for (const ring of f.rings) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ring.alpha);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(ring.x, ring.y, ring.r, ring.r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  let lineEnd = null;
  let tension01 = 0.12;

  if (f.phase === 'idle' || f.phase === 'charging') {
    drawAimMarker(ctx, now);
    lineEnd = { x: rod.handX + 26, y: rod.handY + 30 + Math.sin(now * 2) * 2 };
    drawBobber(ctx, lineEnd.x, lineEnd.y, 0);
  } else if (f.phase === 'casting') {
    lineEnd = { x: f.bobber.x, y: f.bobber.y };
    drawBobber(ctx, lineEnd.x, lineEnd.y, 0);
  } else if (f.phase === 'waiting' || f.phase === 'bite') {
    const bobY = VIEW.waterY + 2 + f.dip * 15 + Math.sin(now * 2.3) * 1.8;
    lineEnd = { x: f.bobber.x, y: bobY - 8 };
    tension01 = 0.18 + f.dip * 0.5;
    // The shadow of the fish considering your bait, circling below.
    if (f.hooked) {
      const circleX = f.bobber.x + Math.sin(now * 0.9) * 30;
      ctx.save();
      ctx.globalAlpha = 0.34;
      drawFishSpecies(ctx, circleX, VIEW.waterY + 52, 52, Math.cos(now * 0.9) >= 0 ? 1 : -1,
        { ...f.hooked.species, body: '#10283c', belly: '#10283c', fin: '#10283c', glow: null, pattern: 'plain' }, now);
      ctx.restore();
    }
    drawBobber(ctx, f.bobber.x, bobY, f.dip);
    if (f.phase === 'bite') drawBiteAlert(ctx, f.bobber.x, bobY, f, now);
  } else if (f.phase === 'fight' && f.fight) {
    const pos = fightFishPosition(f.fight, now);
    lineEnd = { x: pos.x + 14, y: pos.y - 4 };
    tension01 = f.fight.tension / 100;
    const len = fishDrawLength(f.fight.species, f.fight.kg);
    const jumping = f.fight.mood === 'jump';
    const angle = jumping
      ? (f.fight.jumpT - 0.5) * -1.15
      : Math.sin(now * 3.1) * 0.08;
    drawFishSpecies(ctx, pos.x, pos.y, len, -1, f.fight.species, now,
      { thrash: true, angle });
    // Splash crown under a jumping fish, wake where the line cuts in.
    if (jumping) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(pos.x, VIEW.waterY + 4, 34 + Math.sin(now * 7) * 6, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(230,248,255,0.9)';
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI;
        const r = 20 + ((i * 37) % 26) + Math.sin(now * 9 + i * 2.1) * 4;
        ctx.beginPath();
        ctx.arc(pos.x + Math.cos(a) * r * 1.25, VIEW.waterY + 2 - Math.sin(a) * r * 0.72,
          1.8 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(pos.x, VIEW.waterY + 3, 20 + Math.sin(now * 6) * 5, 5.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  } else if (f.phase === 'landed' && f.fight) {
    // The catch held up beside the angler, dripping and gleaming.
    const hx = VIEW.anglerX + 74;
    const hy = VIEW.anglerFeetY - 104 + Math.sin(now * 2.2) * 3;
    lineEnd = { x: hx + 8, y: hy - 14 };
    tension01 = 0.3;
    const len = fishDrawLength(f.fight.species, f.fight.kg);
    drawFishSpecies(ctx, hx, hy, len, 1, f.fight.species, now,
      { thrash: true, angle: 0.5 });
  } else if (f.phase === 'lost') {
    lineEnd = { x: VIEW.dockEdgeX + 44, y: VIEW.waterY - 6 };
    tension01 = 0.02;
  }

  if (lineEnd) {
    // Sag shrinks as tension rises; colour warms toward red in danger.
    const sag = (1 - Math.min(1, tension01)) * 46 + 3;
    const midX = (rod.tipX + lineEnd.x) / 2;
    const midY = (rod.tipY + lineEnd.y) / 2 + sag;
    const danger = Math.max(0, (tension01 - 0.62) / 0.38);
    ctx.strokeStyle = danger > 0
      ? `rgba(255,${Math.round(120 - danger * 80)},${Math.round(90 - danger * 60)},0.95)`
      : 'rgba(245,250,252,0.88)';
    ctx.lineWidth = 1.7 + tension01 * 1.1;
    ctx.beginPath();
    ctx.moveTo(rod.tipX, rod.tipY);
    ctx.quadraticCurveTo(midX, midY, lineEnd.x, lineEnd.y);
    ctx.stroke();
  }

  for (const p of f.particles) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.life * 2.2);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawBobber(ctx, x, y, dip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(performance.now() / 380) * 0.12);
  ctx.fillStyle = '#e84a3e';
  ctx.beginPath(); ctx.arc(0, 0, 7.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f6f2e8';
  ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,40,0.4)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#2c3242';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, -16 - dip * 2); ctx.stroke();
  ctx.fillStyle = dip > 0.6 ? '#ff3b30' : '#ffb340';
  ctx.beginPath(); ctx.arc(0, -17 - dip * 2, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawAimMarker(ctx, now) {
  const f = state.fishing;
  const x = metresToX(f.aimM);
  const pulse = 0.6 + 0.4 * Math.sin(now * 3.4);
  ctx.save();
  ctx.strokeStyle = `rgba(255,215,106,${0.55 + pulse * 0.4})`;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.ellipse(x, VIEW.waterY + 4, 26 + pulse * 5, 8 + pulse * 1.6, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(10,26,40,0.72)';
  const label = `aim ${f.aimM.toFixed(0)} m`;
  ctx.font = '700 13px system-ui, sans-serif';
  const wdt = ctx.measureText(label).width + 14;
  roundRect(ctx, x - wdt / 2, VIEW.waterY - 34, wdt, 20, 9);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, VIEW.waterY - 20);
  ctx.restore();
}

function drawBiteAlert(ctx, x, y, f, now) {
  const frac = Math.max(0, f.biteWindowT / f.biteWindowMax);
  ctx.save();
  const bounce = Math.abs(Math.sin(now * 11)) * 7;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(90,10,10,0.85)';
  ctx.strokeText('!', x, y - 44 - bounce);
  ctx.fillStyle = '#ffdf4a';
  ctx.fillText('!', x, y - 44 - bounce);
  // Shrinking hook-window ring.
  ctx.strokeStyle = '#ffdf4a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y - 58 - bounce, 17, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ------------------------------------------------------------- fight HUD
export function drawFightHud(ctx, now) {
  const f = state.fishing;
  if (!f || f.phase !== 'fight' || !f.fight) return;
  const fight = f.fight;
  const x = 248; const y = 16; const w = 430;

  ctx.save();
  ctx.fillStyle = 'rgba(8,22,36,0.78)';
  roundRect(ctx, x - 14, y - 8, w + 28, 104, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,106,0.5)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x - 14, y - 8, w + 28, 104, 14);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(`🎣 ${fight.species.name} · ${fight.kg.toFixed(2)} kg`, x, y + 18);
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = fight.tension >= 82 ? '#ff8a7a' : '#ffd76a';
  ctx.fillText(fightHint(fight), x, y + 40);

  // Tension bar with safe / strain / snap zones.
  const barY = y + 50;
  const zones = [[0, 0.55, '#3fae6a'], [0.55, 0.8, '#e8b23e'], [0.8, 1, '#e84a3e']];
  for (const [from, to, color] of zones) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.34;
    ctx.fillRect(x + from * w, barY, (to - from) * w, 15);
  }
  ctx.globalAlpha = 1;
  const tension01 = Math.min(1, fight.tension / 100);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#57d98a');
  grad.addColorStop(0.62, '#ffd76a');
  grad.addColorStop(1, '#ff4a3e');
  ctx.fillStyle = grad;
  roundRect(ctx, x, barY, Math.max(8, tension01 * w), 15, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, x, barY, w, 15, 7);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText(`LINE TENSION ${Math.round(fight.tension)}%`, x + 8, barY + 12);
  ctx.textAlign = 'right';
  ctx.fillText('SNAP', x + w - 6, barY + 12);
  ctx.textAlign = 'left';

  // Distance-to-dock and stamina bars.
  const rowY = barY + 24;
  const dist01 = Math.max(0, Math.min(1, 1 - fight.distM / Math.max(1, fight.startDistM)));
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, rowY, w * 0.58, 10, 5); ctx.fill();
  ctx.fillStyle = '#5fb6e8';
  roundRect(ctx, x, rowY, Math.max(6, dist01 * w * 0.58), 10, 5); ctx.fill();
  ctx.fillStyle = '#d8ecf6';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(`🐟 ${fight.distM.toFixed(1)} m from the dock`, x, rowY + 24);

  const stamX = x + w * 0.64;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, stamX, rowY, w * 0.36, 10, 5); ctx.fill();
  ctx.fillStyle = '#c792ea';
  roundRect(ctx, stamX, rowY, Math.max(6, (fight.stamina / 100) * w * 0.36), 10, 5); ctx.fill();
  ctx.fillStyle = '#e6d8f6';
  ctx.fillText(`fish stamina ${Math.round(fight.stamina)}%`, stamX, rowY + 24);
  ctx.restore();
}

// Power meter while charging, with the aim sweet-spot tick.
export function drawPowerMeter(ctx, now) {
  const f = state.fishing;
  if (!f || f.phase !== 'charging') return;
  const rod = currentRod();
  const x = 300; const y = 30; const w = 360;
  ctx.save();
  ctx.fillStyle = 'rgba(8,22,36,0.8)';
  roundRect(ctx, x - 14, y - 12, w + 28, 74, 14);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CAST POWER — release on the gold tick!', x, y + 12);
  const barY = y + 22;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, barY, w, 17, 8); ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#57d98a');
  grad.addColorStop(0.7, '#ffd76a');
  grad.addColorStop(1, '#ff8a4a');
  ctx.fillStyle = grad;
  roundRect(ctx, x, barY, Math.max(8, f.power * w), 17, 8); ctx.fill();
  const tickX = x + Math.min(1, f.aimM / rod.castM) * w;
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(tickX - 2.4, barY - 6, 4.8, 29);
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#d8ecf6';
  ctx.fillText(`${(f.power * rod.castM).toFixed(1)} m · aim ${f.aimM.toFixed(0)} m · rod max ${rod.castM} m`, x, barY + 36);
  ctx.restore();
}
