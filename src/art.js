// All of the game's artwork is drawn in code, onto canvases turned into
// textures once at boot. Nothing here loads a file.
import { PALETTE, C } from './palette.js';

function makeTexture(scene, key, width, height, draw) {
  if (scene.textures.exists(key)) return;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  scene.textures.addCanvas(key, canvas);
}

function rgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

// Small deterministic generator so the mandala and the dusting of baked-in
// stars come out the same every time.
function seeded(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function starPath(ctx, cx, cy, points, outer, inner, rotation = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = rotation + (i * Math.PI) / points;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// ---------------------------------------------------------------- background

function drawBackground(ctx, w, h) {
  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, '#0f0736');
  base.addColorStop(0.52, '#0a0523');
  base.addColorStop(1, '#04020c');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  let glow = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.44, w * 0.62);
  glow.addColorStop(0, 'rgba(92, 48, 184, 0.55)');
  glow.addColorStop(0.45, 'rgba(44, 22, 105, 0.35)');
  glow.addColorStop(1, 'rgba(4, 2, 12, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  glow = ctx.createRadialGradient(w * 0.14, h * 0.86, 5, w * 0.14, h * 0.86, w * 0.42);
  glow.addColorStop(0, 'rgba(34, 211, 238, 0.14)');
  glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  glow = ctx.createRadialGradient(w * 0.88, h * 0.14, 5, w * 0.88, h * 0.14, w * 0.36);
  glow.addColorStop(0, 'rgba(251, 191, 36, 0.1)');
  glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  const rnd = seeded(20260426);
  for (let i = 0; i < 220; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 0.4 + rnd() * 1.25;
    ctx.fillStyle = `rgba(214, 220, 255, ${0.06 + rnd() * 0.24})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawVignette(ctx, w, h) {
  const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.24, w / 2, h / 2, w * 0.72);
  g.addColorStop(0, 'rgba(5, 2, 15, 0)');
  g.addColorStop(0.68, 'rgba(5, 2, 15, 0.52)');
  g.addColorStop(1, 'rgba(3, 1, 9, 0.95)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function drawMandala(ctx, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const rnd = seeded(1337);
  ctx.save();
  ctx.translate(cx, cy);

  const rings = [
    [120, PALETTE.gold, 2, 0.72],
    [250, PALETTE.violet, 3, 0.68],
    [262, PALETTE.cyan, 1.5, 0.52],
    [360, PALETTE.cyan, 2, 0.52],
    [470, PALETTE.gold, 2.5, 0.68],
    [486, PALETTE.violet, 1.5, 0.48]
  ];
  for (const [r, col, lw, al] of rings) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.lineWidth = lw;
    ctx.strokeStyle = rgba(col, al);
    ctx.shadowColor = col;
    ctx.shadowBlur = 18;
    ctx.stroke();
  }
  ctx.shadowBlur = 0;

  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const major = i % 5 === 0;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 441, Math.sin(a) * 441, major ? 4.5 : 2, 0, Math.PI * 2);
    ctx.fillStyle = rgba(PALETTE.gold, major ? 0.8 : 0.42);
    ctx.fill();
  }

  const petal = (angle, inner, outer, width, stroke, fillAlpha) => {
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(inner, 0);
    ctx.quadraticCurveTo((inner + outer) / 2, -width, outer, 0);
    ctx.quadraticCurveTo((inner + outer) / 2, width, inner, 0);
    ctx.closePath();
    ctx.fillStyle = rgba(PALETTE.violet, fillAlpha);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = rgba(stroke, 0.55);
    ctx.shadowColor = stroke;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.restore();
  };

  for (let i = 0; i < 12; i++) {
    petal((i / 12) * Math.PI * 2, 140, 318, 84, PALETTE.gold, 0.06);
  }
  for (let i = 0; i < 24; i++) {
    petal(((i + 0.5) / 24) * Math.PI * 2, 322, 410, 44, PALETTE.cyan, 0.04);
  }

  for (let i = 0; i < 36; i++) {
    if (i % 3 === 0) continue;
    const a = (i / 36) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 120, Math.sin(a) * 120);
    ctx.lineTo(Math.cos(a) * 470, Math.sin(a) * 470);
    ctx.strokeStyle = rgba(PALETTE.lavender, 0.16);
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  starPath(ctx, 0, 0, 8, 92, 30, 0);
  ctx.fillStyle = rgba(PALETTE.violet, 0.12);
  ctx.fill();
  ctx.strokeStyle = rgba(PALETTE.gold, 0.6);
  ctx.lineWidth = 2;
  ctx.shadowColor = PALETTE.gold;
  ctx.shadowBlur = 16;
  ctx.stroke();

  starPath(ctx, 0, 0, 4, 56, 12, 0);
  ctx.fillStyle = rgba(PALETTE.cyan, 0.22);
  ctx.fill();
  ctx.shadowBlur = 0;

  // A few drifting motes inside the disc, just to fill the quiet.
  for (let i = 0; i < 50; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 60 + rnd() * 400;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 1 + rnd() * 1.6, 0, Math.PI * 2);
    ctx.fillStyle = rgba(rnd() > 0.5 ? PALETTE.cyanPale : PALETTE.goldLight, 0.18 + rnd() * 0.3);
    ctx.fill();
  }

  ctx.restore();
}

// ----------------------------------------------------------------------- eye

function almondPath(ctx, cx, cy, halfW, lidH) {
  ctx.beginPath();
  ctx.moveTo(cx - halfW, cy);
  ctx.quadraticCurveTo(cx, cy - lidH * 2.05, cx + halfW, cy);
  ctx.quadraticCurveTo(cx, cy + lidH * 1.85, cx - halfW, cy);
  ctx.closePath();
}

function drawEye(ctx, w, h, open) {
  const cx = w / 2;
  const cy = h * 0.52;
  const halfW = w * 0.4;
  const maxLid = h * 0.29;
  const lidH = maxLid * (0.045 + 0.955 * open);

  // Halo behind the eye.
  const ha = 0.14 + 0.26 * open;
  const halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, halfW * 1.12);
  halo.addColorStop(0, rgba(PALETTE.gold, ha));
  halo.addColorStop(0.55, rgba(PALETTE.violet, ha * 0.5));
  halo.addColorStop(1, rgba(PALETTE.violet, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.ellipse(cx, cy, halfW * 1.16, maxLid * 1.55 + 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Everything inside the lids.
  ctx.save();
  almondPath(ctx, cx, cy, halfW, lidH);
  ctx.clip();

  const sclera = ctx.createRadialGradient(cx, cy, 6, cx, cy, halfW);
  sclera.addColorStop(0, '#0e2a5c');
  sclera.addColorStop(0.65, '#071332');
  sclera.addColorStop(1, '#04030f');
  ctx.fillStyle = sclera;
  ctx.fillRect(0, 0, w, h);

  const irisR = h * 0.205;
  const iris = ctx.createRadialGradient(cx, cy, irisR * 0.05, cx, cy, irisR);
  iris.addColorStop(0, '#e0fbff');
  iris.addColorStop(0.24, '#67e8f9');
  iris.addColorStop(0.55, '#0ea5e9');
  iris.addColorStop(0.85, '#1d4ed8');
  iris.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = Math.max(1.5, h * 0.006);
  ctx.strokeStyle = rgba(PALETTE.cyanPale, 0.32);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * irisR * 0.44, cy + Math.sin(a) * irisR * 0.44);
    ctx.lineTo(cx + Math.cos(a) * irisR * 0.94, cy + Math.sin(a) * irisR * 0.94);
    ctx.stroke();
  }

  ctx.lineWidth = h * 0.012;
  ctx.strokeStyle = rgba(PALETTE.gold, 0.85);
  ctx.shadowColor = PALETTE.gold;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.lineWidth = h * 0.006;
  ctx.strokeStyle = rgba(PALETTE.cyanPale, 0.8);
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  const pr = irisR * 0.4;
  const pupil = ctx.createRadialGradient(cx, cy, pr * 0.1, cx, cy, pr);
  pupil.addColorStop(0, '#020617');
  pupil.addColorStop(0.75, '#050a24');
  pupil.addColorStop(1, '#101a4a');
  ctx.fillStyle = pupil;
  ctx.beginPath();
  ctx.arc(cx, cy, pr, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = h * 0.007;
  ctx.strokeStyle = rgba(PALETTE.goldLight, 0.85);
  ctx.beginPath();
  ctx.arc(cx, cy, pr * 1.1, 0, Math.PI * 2);
  ctx.stroke();

  // A four-point glint in the pupil.
  const gx = cx - pr * 0.28;
  const gy = cy - pr * 0.32;
  const glint = ctx.createRadialGradient(gx, gy, 1, gx, gy, pr * 0.9);
  glint.addColorStop(0, '#ffffff');
  glint.addColorStop(0.5, '#fef9c3');
  glint.addColorStop(1, 'rgba(253, 230, 138, 0)');
  starPath(ctx, gx, gy, 4, pr * 0.85, pr * 0.22, -Math.PI / 2);
  ctx.fillStyle = glint;
  ctx.fill();

  starPath(ctx, cx + irisR * 0.34, cy + irisR * 0.2, 4, irisR * 0.16, irisR * 0.05, 0);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fill();

  ctx.restore();

  // Lid outline, drawn twice: a wide glowing gold band and a thin bright core.
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.shadowColor = PALETTE.gold;
  ctx.shadowBlur = 26;
  almondPath(ctx, cx, cy, halfW, lidH);
  ctx.strokeStyle = rgba(PALETTE.gold, 0.95);
  ctx.lineWidth = Math.max(4, h * 0.026);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = rgba(PALETTE.goldLight, 0.95);
  ctx.lineWidth = Math.max(1.5, h * 0.007);
  ctx.stroke();
  ctx.restore();

  if (open > 0.08) {
    ctx.save();
    ctx.strokeStyle = rgba(PALETTE.cream, 0.35);
    ctx.lineWidth = Math.max(1, h * 0.005);
    ctx.beginPath();
    ctx.moveTo(cx - halfW * 0.72, cy - lidH * 0.32);
    ctx.quadraticCurveTo(cx, cy - lidH * 1.28, cx + halfW * 0.72, cy - lidH * 0.32);
    ctx.stroke();
    ctx.restore();
  }

  // Short rays lifting off the upper lid.
  ctx.save();
  ctx.strokeStyle = rgba(PALETTE.gold, 0.75);
  ctx.lineWidth = Math.max(1.5, h * 0.007);
  ctx.lineCap = 'round';
  ctx.shadowColor = PALETTE.gold;
  ctx.shadowBlur = 10;
  for (let i = -2; i <= 2; i++) {
    const rx = cx + i * halfW * 0.22;
    const topY = cy - lidH * 0.98 * (1 - Math.pow(i * 0.24, 2)) - 4;
    const len = (10 + open * 14) * (1 - Math.abs(i) * 0.15);
    const ang = i * 0.28;
    ctx.beginPath();
    ctx.moveTo(rx, topY);
    ctx.lineTo(rx + Math.sin(ang) * len, topY - Math.cos(ang) * len);
    ctx.stroke();
  }
  ctx.restore();

  // Forehead diamond.
  const dy = Math.max(h * 0.1, cy - maxLid * 1.12 - h * 0.06);
  ctx.save();
  ctx.shadowColor = PALETTE.gold;
  ctx.shadowBlur = 16;
  starPath(ctx, cx, dy, 4, h * 0.035, h * 0.013, 0);
  ctx.fillStyle = rgba(PALETTE.goldLight, 0.95);
  ctx.fill();
  ctx.restore();
}

const EYE_OPEN = [0, 0.18, 0.45, 0.72, 1];

function drawHalo(ctx, w, h) {
  const g = ctx.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, w * 0.49);
  g.addColorStop(0, 'rgba(253, 230, 138, 0.5)');
  g.addColorStop(0.32, 'rgba(251, 191, 36, 0.22)');
  g.addColorStop(0.68, 'rgba(124, 58, 237, 0.11)');
  g.addColorStop(1, 'rgba(124, 58, 237, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

// ------------------------------------------------------------------- objects

function drawPlayer(ctx, w, h) {
  const cx = w / 2;
  const cy = h / 2;

  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 46);
  glow.addColorStop(0, 'rgba(224, 251, 255, 0.85)');
  glow.addColorStop(0.28, 'rgba(34, 211, 238, 0.5)');
  glow.addColorStop(0.62, 'rgba(124, 58, 237, 0.24)');
  glow.addColorStop(1, 'rgba(124, 58, 237, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.shadowColor = PALETTE.cyan;
  ctx.shadowBlur = 12;
  ctx.strokeStyle = rgba(PALETTE.cyan, 0.7);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 29, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = rgba(PALETTE.violet, 0.85);
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  const core = ctx.createRadialGradient(cx - 2, cy - 3, 1, cx, cy, 14);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.4, '#a5f3fc');
  core.addColorStop(0.82, '#22d3ee');
  core.addColorStop(1, 'rgba(34, 211, 238, 0.1)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 10;
  starPath(ctx, cx, cy, 4, 12, 3.2, -Math.PI / 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.fill();
  ctx.restore();
}

function drawMote(ctx, w, h, colors) {
  const cx = w / 2;
  const cy = h / 2;

  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
  glow.addColorStop(0, colors.core);
  glow.addColorStop(0.28, colors.glow);
  glow.addColorStop(0.68, colors.outer);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.shadowColor = colors.mid;
  ctx.shadowBlur = 14;
  starPath(ctx, cx, cy, 4, 21, 5.5, -Math.PI / 2);
  const body = ctx.createRadialGradient(cx, cy, 1, cx, cy, 21);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.45, colors.core);
  body.addColorStop(1, colors.mid);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = colors.ring;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = colors.core;
  ctx.beginPath();
  ctx.arc(cx + 17, cy - 17, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

const MOTE_CYAN = {
  core: '#e0fbff',
  mid: '#22d3ee',
  glow: 'rgba(34, 211, 238, 0.42)',
  outer: 'rgba(124, 58, 237, 0.16)',
  ring: 'rgba(165, 243, 252, 0.55)'
};
const MOTE_GOLD = {
  core: '#fff7d6',
  mid: '#fbbf24',
  glow: 'rgba(251, 191, 36, 0.46)',
  outer: 'rgba(217, 70, 239, 0.16)',
  ring: 'rgba(253, 230, 138, 0.6)'
};

function drawVeil(ctx, w, h) {
  const cx = w / 2;
  const cy = h / 2;

  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 38);
  glow.addColorStop(0, 'rgba(251, 77, 109, 0.36)');
  glow.addColorStop(0.55, 'rgba(120, 20, 80, 0.16)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.shadowColor = PALETTE.danger;
  ctx.shadowBlur = 14;
  starPath(ctx, cx, cy, 5, 30, 12, -Math.PI / 2);
  const body = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
  body.addColorStop(0, '#3a1147');
  body.addColorStop(0.6, '#1b0a32');
  body.addColorStop(1, '#0c051a');
  ctx.fillStyle = body;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = rgba(PALETTE.danger, 0.92);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.5);
  ctx.shadowColor = PALETTE.danger;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 5.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = rgba(PALETTE.danger, 0.95);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.ellipse(0, 0, 1.8, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#1a0410';
  ctx.fill();
  ctx.restore();
}

function drawSpark(ctx, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const g = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, w / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.3, 'rgba(226, 242, 255, 0.8)');
  g.addColorStop(0.65, 'rgba(190, 200, 255, 0.25)');
  g.addColorStop(1, 'rgba(190, 200, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function drawStar4(ctx, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, w / 2);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 8;
  starPath(ctx, cx, cy, 4, 20, 5, -Math.PI / 2);
  const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 20);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, 'rgba(255, 255, 255, 0.85)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0.15)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

function drawRing(ctx, w, h, color) {
  const cx = w / 2;
  const cy = h / 2;
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 22;
  ctx.strokeStyle = rgba(color, 0.95);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = rgba(color, 0.35);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawClarity(ctx, w, h, full) {
  const cx = w / 2;
  const cy = h / 2;

  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
  if (full) {
    glow.addColorStop(0, 'rgba(253, 230, 138, 0.9)');
    glow.addColorStop(0.4, 'rgba(34, 211, 238, 0.45)');
    glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
  } else {
    glow.addColorStop(0, 'rgba(120, 110, 170, 0.22)');
    glow.addColorStop(1, 'rgba(120, 110, 170, 0)');
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  const size = 17;
  ctx.beginPath();
  ctx.roundRect(-size / 2, -size / 2, size, size, 4);
  if (full) {
    const g = ctx.createRadialGradient(-4, -4, 1, 0, 0, size);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#7dd3fc');
    g.addColorStop(1, '#7c3aed');
    ctx.fillStyle = g;
    ctx.shadowColor = PALETTE.cyan;
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = rgba(PALETTE.goldLight, 0.95);
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(50, 42, 90, 0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(167, 159, 214, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawUiButton(ctx, w, h) {
  const x = 6;
  const y = 8;
  const bw = w - 12;
  const bh = h - 16;
  const r = bh / 2;

  ctx.save();
  ctx.shadowColor = PALETTE.gold;
  ctx.shadowBlur = 18;
  const g = ctx.createLinearGradient(x, y, x + bw, y + bh);
  g.addColorStop(0, '#2a1763');
  g.addColorStop(0.5, '#1b0f45');
  g.addColorStop(1, '#241257');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, bw, bh, r);
  ctx.fill();
  ctx.shadowBlur = 0;

  const hl = ctx.createLinearGradient(x, y, x, y + bh * 0.55);
  hl.addColorStop(0, 'rgba(253, 230, 138, 0.22)');
  hl.addColorStop(1, 'rgba(253, 230, 138, 0)');
  ctx.fillStyle = hl;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, bw - 4, bh * 0.55, r);
  ctx.fill();

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, bw, bh, r);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 6, bw - 12, bh - 12, Math.max(4, r - 6));
  ctx.stroke();
  ctx.restore();
}

function drawUiRound(ctx, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  ctx.save();
  ctx.shadowColor = PALETTE.gold;
  ctx.shadowBlur = 16;
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
  g.addColorStop(0, '#2b1a66');
  g.addColorStop(0.7, '#170d3c');
  g.addColorStop(1, '#120a2e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 54, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function buildTextures(scene) {
  makeTexture(scene, 'bg-cosmic', 768, 768, drawBackground);
  makeTexture(scene, 'vignette', 512, 512, drawVignette);
  makeTexture(scene, 'mandala', 1024, 1024, drawMandala);
  for (let i = 0; i < EYE_OPEN.length; i++) {
    makeTexture(scene, `eye-${i}`, 480, 360, (ctx, w, h) =>
      drawEye(ctx, w, h, EYE_OPEN[i])
    );
  }
  makeTexture(scene, 'halo-gold', 512, 512, drawHalo);
  makeTexture(scene, 'player', 96, 96, drawPlayer);
  makeTexture(scene, 'mote-cyan', 64, 64, (ctx, w, h) =>
    drawMote(ctx, w, h, MOTE_CYAN)
  );
  makeTexture(scene, 'mote-gold', 64, 64, (ctx, w, h) =>
    drawMote(ctx, w, h, MOTE_GOLD)
  );
  makeTexture(scene, 'veil', 80, 80, drawVeil);
  makeTexture(scene, 'spark', 32, 32, drawSpark);
  makeTexture(scene, 'star4', 48, 48, drawStar4);
  makeTexture(scene, 'ring-gold', 160, 160, (ctx, w, h) =>
    drawRing(ctx, w, h, PALETTE.gold)
  );
  makeTexture(scene, 'ring-cyan', 160, 160, (ctx, w, h) =>
    drawRing(ctx, w, h, PALETTE.cyan)
  );
  makeTexture(scene, 'ring-danger', 160, 160, (ctx, w, h) =>
    drawRing(ctx, w, h, PALETTE.danger)
  );
  makeTexture(scene, 'clarity-full', 64, 64, (ctx, w, h) =>
    drawClarity(ctx, w, h, true)
  );
  makeTexture(scene, 'clarity-empty', 64, 64, (ctx, w, h) =>
    drawClarity(ctx, w, h, false)
  );
  makeTexture(scene, 'ui-button', 360, 84, drawUiButton);
  makeTexture(scene, 'ui-round', 128, 128, drawUiRound);
}

export { C };
