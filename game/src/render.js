// Lanternfin Bay — drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 lake is scaled to fit the window. The sky runs dawn -> gold -> dusk across
// the day timer; the water deepens in tint bands with god-rays near the surface, so depth
// reads at a glance. Fish are drawn by species silhouette (round, dart, koi, eel, ray,
// jack, lantern), never as one oval recoloured. The line is the storytelling: slack it
// sags, under load it straightens, and near the snap point it flushes red and trembles.

import { ANGLER, DAY_SECONDS, FIELD, FONT, FIGHT, LURES, PALETTE, RODS, SPOTS } from './config.js';
import { PHASE_AIM, PHASE_BITE, PHASE_FIGHT, PHASE_FLIGHT, PHASE_LANDED, PHASE_SHOP, PHASE_TITLE, PHASE_WAIT } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_SHOP = 'shop';

const SKY_STOPS = [
  { t: 0.0, top: '#7fb2d9', mid: '#cfe8f5', sun: '#fff3b0', sunY: 120 },
  { t: 0.45, top: '#5f9fd8', mid: '#bfe3f2', sun: '#fff7ae', sunY: 84 },
  { t: 0.75, top: '#e88b4a', mid: '#f7c873', sun: '#ffd76a', sunY: 168 },
  { t: 1.0, top: '#4a4a72', mid: '#c96f4a', sun: '#f2a541', sunY: 268 },
];

function lerp(a, b, t) { return a + (b - a) * t; }
function mixHex(h1, h2, t) {
  const p = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const a = p(h1); const b = p(h2);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}
function skyAt(frac) {
  for (let i = 1; i < SKY_STOPS.length; i += 1) {
    if (frac <= SKY_STOPS[i].t) {
      const a = SKY_STOPS[i - 1]; const b = SKY_STOPS[i];
      const t = (frac - a.t) / (b.t - a.t);
      return { top: mixHex(a.top, b.top, t), mid: mixHex(a.mid, b.mid, t), sun: mixHex(a.sun, b.sun, t), sunY: lerp(a.sunY, b.sunY, t) };
    }
  }
  return SKY_STOPS[SKY_STOPS.length - 1];
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const hitRegions = [];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', weight = 600) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---------- scenery ----------

  function drawSky(state) {
    const sky = skyAt(Math.min(1, state.dayTime / DAY_SECONDS));
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.waterY);
    grad.addColorStop(0, sky.top);
    grad.addColorStop(1, sky.mid);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.waterY);
    // Sun and its halo, sinking as the day runs out.
    ctx.fillStyle = sky.sun;
    ctx.globalAlpha = 0.28;
    ctx.beginPath(); ctx.arc(1052, sky.sunY, 74, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(1052, sky.sunY, 44, 0, Math.PI * 2); ctx.fill();
    // Two lazy clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (const [cx, cy, s] of [[300, 74, 1], [760, 46, 0.7], [520, 118, 0.55]]) {
      const drift = ((state.time * 3 * s + cx) % 1400) - 60;
      ctx.beginPath();
      ctx.ellipse(drift, cy, 52 * s, 16 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(drift + 30 * s, cy + 5 * s, 38 * s, 12 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Far shore: hills and the little lighthouse that names the bay.
    ctx.fillStyle = '#7a9a7e';
    ctx.beginPath();
    ctx.moveTo(0, FIELD.waterY);
    ctx.quadraticCurveTo(240, 208, 520, FIELD.waterY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d8266';
    ctx.beginPath();
    ctx.moveTo(760, FIELD.waterY);
    ctx.quadraticCurveTo(1060, 196, 1280, FIELD.waterY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f5efe0';
    ctx.fillRect(1158, 196, 26, 66);
    ctx.fillStyle = '#d9534a';
    ctx.fillRect(1158, 196, 26, 12);
    ctx.fillRect(1158, 226, 26, 12);
    ctx.fillStyle = '#20303c';
    ctx.fillRect(1152, 184, 38, 12);
  }

  function drawWater(state) {
    const grad = ctx.createLinearGradient(0, FIELD.waterY, 0, FIELD.height);
    grad.addColorStop(0, '#3d8fa8');
    grad.addColorStop(0.35, '#2a6d8a');
    grad.addColorStop(0.7, '#1d4e68');
    grad.addColorStop(1, '#12334a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, FIELD.waterY, FIELD.width, FIELD.height - FIELD.waterY);
    // God-rays slanting from the sun side, fading with depth.
    ctx.save();
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = '#ffe9a8';
    for (let i = 0; i < 5; i += 1) {
      const x = 760 + i * 108 + Math.sin(state.time * 0.4 + i) * 8;
      ctx.beginPath();
      ctx.moveTo(x, FIELD.waterY);
      ctx.lineTo(x + 42, FIELD.waterY);
      ctx.lineTo(x + 130, FIELD.height);
      ctx.lineTo(x + 44, FIELD.height);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // Depth metre ticks down the right edge: 2m, 4m ... so a fish's band reads instantly.
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let m = 2; m <= 10; m += 2) {
      const y = FIELD.waterY + 26 + m * 30;
      ctx.fillRect(1232, y, 26, 2);
      text(`${m}m`, 1228, y + 5, 13, 'rgba(255,255,255,0.65)', 'right', 500);
    }
    // Surface shimmer and drifting wave lines.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= FIELD.width; x += 16) {
      const y = FIELD.waterY + Math.sin(x * 0.02 + state.time * 2.2) * 2.4;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    for (const [wy, off] of [[392, 0.6], [486, 1.7], [580, 2.9]]) {
      ctx.beginPath();
      for (let x = 320; x <= FIELD.width; x += 42) {
        const y = wy + Math.sin(x * 0.014 + state.time * off) * 4;
        if (x === 320) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Lake bed with stones and weed, darker the deeper it goes.
    ctx.fillStyle = '#0d2739';
    ctx.fillRect(0, FIELD.floorY, FIELD.width, FIELD.height - FIELD.floorY);
    ctx.fillStyle = 'rgba(70,160,110,0.5)';
    for (let i = 0; i < 12; i += 1) {
      const x = 360 + i * 74 + Math.sin(i * 7.3) * 14;
      const sway = Math.sin(state.time * 1.3 + i) * 4;
      ctx.beginPath();
      ctx.moveTo(x, FIELD.floorY + 4);
      ctx.quadraticCurveTo(x + sway, FIELD.floorY - 22, x + sway * 1.6, FIELD.floorY - 34 - (i % 3) * 8);
      ctx.lineTo(x + 5, FIELD.floorY + 4);
      ctx.closePath(); ctx.fill();
    }
    // Reeds mark the middle spot, at the water's edge of the dock.
    if (state.spotIndex === 1) {
      ctx.strokeStyle = 'rgba(90,170,100,0.85)';
      ctx.lineWidth = 4;
      for (let i = 0; i < 7; i += 1) {
        const x = 566 + i * 13;
        const sway = Math.sin(state.time * 1.6 + i * 0.9) * 5;
        ctx.beginPath();
        ctx.moveTo(x, FIELD.waterY + 8);
        ctx.quadraticCurveTo(x + sway, FIELD.waterY - 34, x + sway * 1.7, FIELD.waterY - 58 - (i % 3) * 10);
        ctx.stroke();
      }
    }
  }

  function drawDockAndAngler(state) {
    // Dock posts and planks.
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(36, FIELD.dockY + 34, 14, 92);
    ctx.fillRect(238, FIELD.dockY + 34, 14, 92);
    ctx.fillStyle = '#8a623d';
    ctx.fillRect(16, FIELD.dockY + 18, 268, 18);
    ctx.fillStyle = '#77532f';
    for (let i = 0; i < 6; i += 1) ctx.fillRect(22 + i * 44, FIELD.dockY + 21, 3, 12);
    // The angler: boots on the dock, cap, and a rod that bends with the line's load.
    const ax = ANGLER.x; const ay = ANGLER.y;
    ctx.fillStyle = '#33566b';
    ctx.fillRect(ax - 13, ay - 58, 11, 40);
    ctx.fillRect(ax + 3, ay - 58, 11, 40);
    ctx.fillStyle = '#28424f';
    ctx.fillRect(ax - 16, ay - 18, 15, 6);
    ctx.fillRect(ax + 2, ay - 18, 15, 6);
    ctx.fillStyle = '#e4572e';
    roundRect(ax - 17, ay - 104, 34, 50, 8); ctx.fill();
    ctx.fillStyle = '#f2c094';
    ctx.beginPath(); ctx.arc(ax, ay - 116, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath(); ctx.arc(ax, ay - 121, 13, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(ax - 15, ay - 122, 30, 5);
    // Arms to the rod butt, then the rod itself: a quadratic curve whose tip sags or
    // strains. In a fight the bend deepens with tension — the fish's weight, visible.
    const load = state.phase === PHASE_FIGHT ? state.tension / 100 : state.charging ? 0.24 : 0.06;
    const tipX = ANGLER.rodTipX; const tipY = ANGLER.rodTipY + load * 66;
    ctx.strokeStyle = '#f2c094';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(ax + 12, ay - 88); ctx.lineTo(ax + 40, ay - 76); ctx.stroke();
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ax + 34, ay - 74);
    ctx.quadraticCurveTo(ax + 96, ay - 128, tipX, tipY);
    ctx.stroke();
    // Creel (catch basket) on the dock: it fills the story — catches so far sit beside him.
    ctx.fillStyle = '#a67c44';
    roundRect(ax - 62, ay - 26, 44, 26, 4); ctx.fill();
    ctx.fillStyle = '#77532f';
    ctx.fillRect(ax - 62, ay - 30, 44, 7);
    if (state.catches > 0) {
      ctx.fillStyle = '#f2a541';
      ctx.beginPath(); ctx.ellipse(ax - 40, ay - 32, 11, 5, -0.4, 0, Math.PI * 2); ctx.fill();
    }
    return { tipX, tipY };
  }

  // ---------- fish ----------

  function drawFishShape(f, scale = 1) {
    const s = f.species;
    const size = (0.55 + Math.min(1.4, (s.weightMax) / 6)) * 30 * scale;
    const wag = Math.sin(f.phase * 3) * 0.16;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.dir * (size / 30), size / 30);
    ctx.fillStyle = s.body;
    const shape = s.shape;
    if (shape === 'eel') {
      ctx.lineWidth = 9;
      ctx.strokeStyle = s.body;
      ctx.beginPath();
      for (let i = 0; i <= 6; i += 1) {
        const px = -34 + i * 11;
        const py = Math.sin(f.phase * 3 + i * 0.9) * 6;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.fillStyle = s.belly;
      ctx.beginPath(); ctx.arc(32, Math.sin(f.phase * 3) * 2, 3.4, 0, Math.PI * 2); ctx.fill();
    } else if (shape === 'ray') {
      ctx.beginPath();
      ctx.moveTo(30, 0);
      ctx.quadraticCurveTo(6, -20 + wag * 10, -26, -8);
      ctx.quadraticCurveTo(-8, 2, -30, 12);
      ctx.quadraticCurveTo(0, 16, 30, 0);
      ctx.fill();
      ctx.strokeStyle = s.body;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-28, 6); ctx.quadraticCurveTo(-44, 10 + wag * 8, -54, 4); ctx.stroke();
    } else {
      // Body: one ellipse per silhouette family, with its own tail and fin language.
      const long = shape === 'dart' || shape === 'jack' ? 1.5 : shape === 'koi' ? 1.25 : 1.05;
      const tall = shape === 'round' ? 0.92 : 0.62;
      ctx.beginPath(); ctx.ellipse(0, 0, 26 * long, 15 * tall, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = s.belly;
      ctx.beginPath(); ctx.ellipse(2, 5 * tall, 20 * long, 8 * tall, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = s.body;
      // Tail, wagging with the swim phase.
      ctx.save();
      ctx.translate(-26 * long, 0);
      ctx.rotate(wag);
      ctx.beginPath();
      if (shape === 'jack') { ctx.moveTo(0, 0); ctx.lineTo(-16, -11); ctx.lineTo(-12, 0); ctx.lineTo(-16, 11); }
      else { ctx.moveTo(0, 0); ctx.lineTo(-15, -10 * tall - 2); ctx.lineTo(-15, 10 * tall + 2); }
      ctx.closePath(); ctx.fill();
      ctx.restore();
      // Dorsal fin; koi carry their white patches, lanternfish carry their lamp.
      ctx.beginPath();
      ctx.moveTo(-6, -13 * tall); ctx.lineTo(6, -19 * tall); ctx.lineTo(12, -12 * tall);
      ctx.closePath(); ctx.fill();
      if (shape === 'koi') {
        ctx.fillStyle = '#fff3e0';
        ctx.beginPath(); ctx.ellipse(-8, -3, 7, 4.4, 0.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(10, 3, 5.4, 3.6, -0.3, 0, Math.PI * 2); ctx.fill();
      }
      // Species markings, so each fish reads as itself at thumbnail size: the sunperch's
      // bars, the bream's shoulder spot, the amberjack's racing stripe, the darter's dots.
      if (s.id === 'sunperch') {
        ctx.fillStyle = 'rgba(160,90,20,0.55)';
        for (const bx of [-10, 0, 10]) ctx.fillRect(bx, -13, 4.4, 26);
      } else if (s.id === 'bream') {
        ctx.fillStyle = 'rgba(90,40,16,0.6)';
        ctx.beginPath(); ctx.arc(8, -4, 4.6, 0, Math.PI * 2); ctx.fill();
      } else if (s.id === 'amberjack') {
        ctx.fillStyle = 'rgba(255,244,190,0.85)';
        ctx.fillRect(-34, -2.4, 66, 4.8);
      } else if (s.id === 'darter') {
        ctx.fillStyle = 'rgba(20,80,30,0.6)';
        for (const dx of [-14, -2, 10]) { ctx.beginPath(); ctx.arc(dx, -2, 2.4, 0, Math.PI * 2); ctx.fill(); }
      }
      if (shape === 'lantern') {
        ctx.strokeStyle = '#8fd8e8';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(18, -8); ctx.quadraticCurveTo(26, -18, 30, -14); ctx.stroke();
        ctx.fillStyle = '#bff3ff';
        ctx.globalAlpha = 0.5 + 0.3 * Math.sin(f.phase * 4);
        ctx.beginPath(); ctx.arc(31, -13, 6.4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(31, -13, 2.8, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Eye, always toward the head.
    ctx.fillStyle = '#12222e';
    ctx.beginPath(); ctx.arc(17, -3, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ---------- line, bobber, effects ----------

  function drawLineAndBobber(state, tip) {
    const b = state.bobber;
    const inPlay = [PHASE_FLIGHT, PHASE_WAIT, PHASE_BITE, PHASE_FIGHT].includes(state.phase);
    if (!inPlay && state.phase !== PHASE_AIM) return;
    let endX = tip.x + 6; let endY = tip.y + 4;
    if (state.phase === PHASE_AIM) {
      endX = tip.x + 44; endY = FIELD.waterY - 6;
    } else if (state.phase === PHASE_FIGHT && state.hooked) {
      endX = state.hooked.fish.x - 8; endY = state.hooked.fish.y - 4;
    } else {
      endX = b.x; endY = state.phase === PHASE_FLIGHT ? b.y : FIELD.waterY + b.sink * 0.4;
    }
    // Sag: a slack line bows, a loaded line runs straight and changes colour.
    const tension = state.phase === PHASE_FIGHT ? state.tension : 0;
    const sag = state.phase === PHASE_FIGHT ? lerp(26, 2, tension / 100) : 30;
    const tremble = tension > 82 ? Math.sin(state.time * 60) * 2.2 : 0;
    ctx.strokeStyle = tension > 82 ? '#f25c4a' : tension > 55 ? '#ffd98a' : 'rgba(255,255,255,0.92)';
    ctx.lineWidth = tension > 82 ? 2.6 : 1.8;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + endX) / 2 + tremble, Math.max(tip.y, endY) + sag, endX, endY);
    ctx.stroke();
    if (state.phase === PHASE_AIM) return;
    if (state.phase === PHASE_FLIGHT) {
      ctx.fillStyle = '#f25c4a';
      ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, Math.PI * 2); ctx.fill();
      return;
    }
    // In a fight the bobber is long gone — the line runs straight to the fish's mouth.
    if (state.phase === PHASE_FIGHT) return;
    // Bobber at the surface, dipping hard on a bite; the hook point glows below it.
    const dip = state.phase === PHASE_BITE ? 7 + Math.sin(state.time * 26) * 2.4 : Math.sin(state.time * 2.4) * 1.6;
    ctx.fillStyle = '#ffffff';
    roundRect(b.x - 5, FIELD.waterY - 8 + dip, 10, 9, 3); ctx.fill();
    ctx.fillStyle = '#f25c4a';
    roundRect(b.x - 5, FIELD.waterY + dip - 1, 10, 8, 3); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,170,0.9)';
    ctx.beginPath(); ctx.arc(b.x, FIELD.waterY + b.sink * 0.4 + 14, 3, 0, Math.PI * 2); ctx.fill();
  }

  function drawEffects(state) {
    for (const r of state.ripples) {
      const t = r.age / r.life;
      ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - t)})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(r.x, r.y + 2, 8 + t * 30, 3 + t * 7, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(230,248,255,0.9)';
    for (const p of state.splashes) {
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r ?? 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- HUD and panels ----------

  function drawHud(state) {
    // Top-left: the day and its draining light.
    ctx.fillStyle = PALETTE.panel;
    roundRect(16, 14, 300, 62, 10); ctx.fill();
    text(`DAY ${state.day}`, 32, 42, 21, PALETTE.paper);
    const frac = Math.min(1, state.dayTime / DAY_SECONDS);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(32, 52, 196, 10, 5); ctx.fill();
    ctx.fillStyle = frac > 0.78 ? '#f25c4a' : '#f2c94c';
    roundRect(32, 52, 196 * (1 - frac), 10, 5); ctx.fill();
    text(frac < 0.5 ? 'morning' : frac < 0.78 ? 'golden hour' : 'dusk', 302, 62, 13.5, '#ffe9a8', 'right');
    // Top-right: coins and the counted catch — the two numbers the day is about.
    ctx.fillStyle = PALETTE.panel;
    roundRect(928, 14, 336, 62, 10); ctx.fill();
    text(`● ${state.coins} coins`, 948, 52, 22, PALETTE.coin);
    text(`CATCHES: ${state.catches}`, 1092, 52, 22, PALETTE.paper);
    // Spot tabs under the HUD.
    hitRegions.length = 0;
    SPOTS.forEach((spot, i) => {
      const x = 356 + i * 188;
      const active = state.spotIndex === i;
      ctx.fillStyle = active ? '#f2c94c' : 'rgba(24,42,54,0.72)';
      roundRect(x, 14, 178, 34, 8); ctx.fill();
      text(`${i + 1} ${spot.name}`, x + 89, 37, 15, active ? '#20303c' : PALETTE.paper, 'center');
      hitRegions.push({ x, y: 14, w: 178, h: 34, action: 'spot', index: i });
    });
    // Context prompt, bottom centre.
    const prompts = {
      [PHASE_AIM]: state.charging ? 'Release to cast!' : 'Hold SPACE or mouse to charge — release to cast · 1/2/3 change spot',
      [PHASE_FLIGHT]: 'Away it goes…',
      [PHASE_WAIT]: 'Watch the bobber… R reels in to recast',
      [PHASE_BITE]: 'STRIKE! Press SPACE or click NOW!',
      [PHASE_FIGHT]: 'HOLD to reel — ease off when the fish runs and the line reddens!',
      [PHASE_LANDED]: '',
    };
    const prompt = prompts[state.phase];
    if (prompt) {
      ctx.fillStyle = state.phase === PHASE_BITE ? 'rgba(180,40,30,0.88)' : PALETTE.panel;
      const w = ctx.measureText(prompt).width;
      roundRect(640 - (prompt.length * 8.4 + 44) / 2, 668, prompt.length * 8.4 + 44, 38, 9); ctx.fill();
      void w;
      text(prompt, 640, 693, 17, '#ffffff', 'center');
    }
    if (state.messageTimer > 0 && state.message) {
      ctx.fillStyle = 'rgba(24,42,54,0.82)';
      roundRect(190, 88, 900, 36, 9); ctx.fill();
      text(state.message, 640, 112, 16.5, '#ffe9a8', 'center', 500);
    }
  }

  function drawChargeGauge(state) {
    if (state.phase !== PHASE_AIM) return;
    const x = 66; const y = 470;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x - 14, y - 40, 216, 158, 10); ctx.fill();
    text('CAST POWER', x, y - 12, 14, PALETTE.paper);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(x, y + 2, 30, 84, 6); ctx.fill();
    const h = 84 * state.charge;
    ctx.fillStyle = state.charge > 0.85 ? '#f25c4a' : '#57d977';
    roundRect(x, y + 2 + (84 - h), 30, h, 6); ctx.fill();
    text(state.charging ? `${Math.round(state.charge * 100)}%` : 'hold…', x + 44, y + 52, 19, PALETTE.paper);
    text(RODS[state.rodIndex].name, x, y + 106, 13, '#ffe9a8');
    text(LURES[state.lureIndex].name, x, y + 124, 13, '#ffe9a8');
    // The intended landing ring, sliding out with power.
    if (state.charging) {
      const reach = 300 + state.charge * 620;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.ellipse(reach, FIELD.waterY + 4, 30, 7, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawFightMeters(state) {
    if (state.phase !== PHASE_FIGHT || !state.hooked) return;
    const h = state.hooked;
    const x = 390; const y = 596; const w = 500;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x - 16, y - 44, w + 32, 118, 12); ctx.fill();
    text(`${h.fish.species.name} — ${h.weight.toFixed(1)} kg`, x, y - 14, 19, PALETTE.paper);
    text(h.running ? 'IT RUNS! EASE OFF!' : 'REEL — hold SPACE / mouse', x + w, y - 14, 15, h.running ? '#f28a7a' : '#9fe8ae', 'right');
    // Tension bar with the green zone widened by the rod the shop sold you.
    const greenHigh = FIGHT.greenHigh + RODS[state.rodIndex].greenBonus;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(x, y, w, 22, 6); ctx.fill();
    ctx.fillStyle = 'rgba(87,217,119,0.55)';
    roundRect(x + (w * FIGHT.greenLow) / 100, y, (w * (greenHigh - FIGHT.greenLow)) / 100, 22, 6); ctx.fill();
    ctx.fillStyle = state.tension > 82 ? '#f25c4a' : state.tension >= FIGHT.greenLow && state.tension <= greenHigh ? '#57d977' : '#f2a541';
    roundRect(x, y, (w * Math.min(100, state.tension)) / 100, 22, 6); ctx.fill();
    text('LINE TENSION', x, y + 44, 13, '#cfe3ee');
    text(`distance ${Math.max(0, Math.round(h.distance))}m · stamina ${Math.max(0, Math.round(h.stamina))}`, x + w, y + 44, 13, '#cfe3ee', 'right');
    if (h.leaping > 0) text('IT LEAPS!', h.fish.x, h.fish.y - 52, 20, '#ffffff', 'center');
  }

  function drawLandedPopup(state) {
    if (state.phase !== PHASE_LANDED || !state.lastCatch) return;
    const c = state.lastCatch;
    ctx.fillStyle = 'rgba(24,42,54,0.92)';
    roundRect(430, 128, 420, 108, 14); ctx.fill();
    ctx.strokeStyle = PALETTE.coin; ctx.lineWidth = 2;
    roundRect(430, 128, 420, 108, 14); ctx.stroke();
    text('CAUGHT!', 640, 166, 24, PALETTE.coin, 'center');
    text(`${c.name}`, 640, 196, 21, PALETTE.paper, 'center');
    text(`${c.weight.toFixed(1)} kg  ·  +${c.value} coins  ·  catch #${state.catches} logged`, 640, 222, 16.5, '#ffe9a8', 'center', 500);
  }

  function drawBiteCue(state) {
    if (state.phase !== PHASE_BITE) return;
    const bob = state.bobber;
    ctx.fillStyle = '#f25c4a';
    ctx.beginPath(); ctx.arc(bob.x + 26, FIELD.waterY - 44, 17, 0, Math.PI * 2); ctx.fill();
    text('!', bob.x + 26, FIELD.waterY - 37, 24, '#ffffff', 'center', 800);
    const left = Math.max(0, state.biteTimer);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    roundRect(bob.x - 24, FIELD.waterY - 78, 100 * (left / 0.95), 6, 3); ctx.fill();
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(16,30,40,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    roundRect(290, 120, 700, 400, 18); ctx.fill();
    ctx.strokeStyle = PALETTE.coin; ctx.lineWidth = 2;
    roundRect(290, 120, 700, 400, 18); ctx.stroke();
    text('LANTERNFIN BAY', 640, 208, 52, PALETTE.coin, 'center', 800);
    text('a golden-hour fishing game', 640, 244, 20, '#ffe9a8', 'center', 500);
    const lines = [
      'Cast from the dock, read the bobber, strike on the dip,',
      'then fight the fish home — hold to reel, ease off in the red.',
      'Every catch is weighed, priced and written in the day log.',
      'At dusk the tackle shop opens: better rods throw farther,',
      'glowing lures bring the rare lanternfish out of the deep.',
    ];
    lines.forEach((line, i) => text(line, 640, 292 + i * 27, 17.5, PALETTE.paper, 'center', 500));
    text('Hold SPACE / mouse: charge · strike · reel — 1/2/3: fishing spot', 640, 448, 16, '#9fe8ae', 'center');
    text('Press SPACE or click to fish', 640, 492, 21, PALETTE.coin, 'center');
    void state;
  }

  function drawShop(state) {
    ctx.fillStyle = 'rgba(12,24,32,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    roundRect(120, 66, 1040, 596, 16); ctx.fill();
    ctx.strokeStyle = PALETTE.coin; ctx.lineWidth = 2;
    roundRect(120, 66, 1040, 596, 16); ctx.stroke();
    text(`DAY ${state.day} — THE DAY'S LOG & TACKLE SHOP`, 640, 112, 27, PALETTE.coin, 'center', 800);
    // Left: the catch log — every fish, its weight, its price, and the day's total worth.
    text('CATCH LOG', 168, 152, 18, PALETTE.paper);
    let y = 182;
    if (state.log.length === 0) {
      text('No catches today — the lake keeps its secrets.', 168, y, 15.5, '#cfe3ee', 'left', 500);
      y += 26;
    }
    for (const entry of state.log.slice(-9)) {
      text(entry.name, 168, y, 15.5, PALETTE.paper, 'left', 500);
      text(`${entry.weight.toFixed(1)} kg`, 448, y, 15.5, '#cfe3ee', 'right', 500);
      text(`${entry.value}c`, 520, y, 15.5, PALETTE.coin, 'right');
      y += 25;
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.moveTo(168, y + 2); ctx.lineTo(520, y + 2); ctx.stroke();
    text(`CATCHES: ${state.catches}`, 168, y + 30, 17, PALETTE.paper);
    text(`DAY'S WORTH: ${state.dayCoins} coins`, 520, y + 30, 17, PALETTE.coin, 'right');
    text(`Purse: ${state.coins} coins in hand`, 168, y + 58, 15, '#ffe9a8', 'left', 500);
    // Right: the shop. Each row is a click target; stat blurbs say what the gear changes.
    text('TACKLE SHOP — click to buy / equip', 612, 152, 18, PALETTE.paper);
    let sy = 168;
    const drawRow = (kind, item, index, owned, equipped) => {
      const affordable = state.coins >= item.price;
      ctx.fillStyle = equipped ? 'rgba(87,217,119,0.20)' : 'rgba(255,255,255,0.07)';
      roundRect(612, sy, 500, 52, 9); ctx.fill();
      text(item.name, 628, sy + 22, 16.5, PALETTE.paper);
      text(item.blurb, 628, sy + 42, 13, '#cfe3ee', 'left', 500);
      text(owned ? (equipped ? 'EQUIPPED' : 'EQUIP') : affordable ? `BUY ${item.price}c` : `${item.price}c — locked`, 1096, sy + 33, 15, equipped ? '#9fe8ae' : affordable || owned ? PALETTE.coin : '#8b93a3', 'right');
      hitRegions.push({ x: 612, y: sy, w: 500, h: 52, action: kind, index });
      sy += 62;
    };
    text('RODS', 612, sy + 12, 14, '#ffe9a8');
    sy += 20;
    RODS.forEach((rod, i) => drawRow('rod', rod, i, state.ownedRods[i], state.rodIndex === i));
    text('LURES', 612, sy + 12, 14, '#ffe9a8');
    sy += 20;
    LURES.forEach((lure, i) => drawRow('lure', lure, i, state.ownedLures[i], state.lureIndex === i));
    // Next-day button.
    ctx.fillStyle = '#f2c94c';
    roundRect(430, 592, 420, 48, 10); ctx.fill();
    text(`START DAY ${state.day + 1} →`, 640, 623, 19, '#20303c', 'center', 800);
    hitRegions.push({ x: 430, y: 592, w: 420, h: 48, action: 'nextday', index: 0 });
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(16,30,40,0.5)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PAUSED', 640, 350, 44, PALETTE.paper, 'center', 800);
    text('Press P to cast again', 640, 392, 18, '#ffe9a8', 'center', 500);
  }

  /** Paint one frame. `screen` is title | play | paused | shop. */
  function draw(state, screen) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0c1a24';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawWater(state);
    // Underwater fish first (they live below the surface), then the dock world above it.
    // The hooked fish is skipped here: it is drawn once, larger, at the line's end below.
    for (const f of state.fish) { if (!f.hooked) drawFishShape(f); }
    drawEffects(state);
    const tip = drawDockAndAngler(state);
    drawLineAndBobber(state, { x: tip.tipX, y: tip.tipY });
    if (state.phase === PHASE_FIGHT && state.hooked) drawFishShape(state.hooked.fish, 1.45);
    if (screen === SCREEN_TITLE) { drawTitle(state); return; }
    drawHud(state);
    drawChargeGauge(state);
    drawFightMeters(state);
    drawBiteCue(state);
    drawLandedPopup(state);
    if (screen === SCREEN_SHOP) drawShop(state);
    if (screen === SCREEN_PAUSED) drawPaused();
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, hitRegions };
}
