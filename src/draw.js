import { CONFIG, canCraft, growFraction, plotStage, remainingMs, PLOT_COUNT } from './logic.js';
import { ar } from './copy.js';

export const LAYOUT = {
  plots: { ox: 620, oy: 292, tw: 136, th: 68, cols: 4, rows: 3 },
  barn: { id: 'barn', x: 188, y: 286, hw: 86, top: 150, bot: 18 },
  coop: { id: 'coop', x: 1188, y: 392, hw: 96, top: 140, bot: 30 },
  mill: { id: 'mill', x: 1024, y: 560, hw: 84, top: 120, bot: 28 },
  gift: { id: 'gift', x: 250, y: 530, hw: 40, top: 64, bot: 18 },
  truck: { id: 'truck', x: 760, y: 668, hw: 64, top: 54, bot: 18 },
  sign: { x: 360, y: 248 },
  sun: { x: 128, y: 118 },
};

export function plotLayout() {
  const { ox, oy, tw, th, cols, rows } = LAYOUT.plots;
  const list = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      list.push({
        index: row * cols + col,
        x: ox + (col - row) * (tw / 2),
        y: oy + (col + row) * (th / 2),
        hw: tw / 2 - 6,
        hh: th / 2 - 4,
      });
    }
  }
  return list;
}

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const BLOBS = [];
const FLOWERS = [];
const TREES = [
  { x: 96, y: 250, s: 1.05, kind: 'orange' },
  { x: 78, y: 430, s: 0.86, kind: 'gold' },
  { x: 70, y: 640, s: 1.12, kind: 'rust' },
  { x: 340, y: 132, s: 0.76, kind: 'olive' },
  { x: 900, y: 128, s: 0.9, kind: 'gold' },
  { x: 1360, y: 196, s: 1.12, kind: 'orange' },
  { x: 1430, y: 430, s: 0.95, kind: 'rust' },
  { x: 1340, y: 660, s: 1.15, kind: 'gold' },
  { x: 500, y: 760, s: 1.02, kind: 'olive' },
  { x: 1080, y: 760, s: 0.92, kind: 'rust' },
];

function buildDecor() {
  let n = 1;
  for (let y = 40; y < 980; y += 74) {
    for (let x = 20; x < 1480; x += 96) {
      n += 1;
      const h = hash(n);
      BLOBS.push({
        x: x + h * 36,
        y: y + hash(n + 4) * 28,
        rx: 46 + h * 48,
        ry: 20 + hash(n + 9) * 16,
        color: h > 0.55 ? 'rgba(255,255,255,0.09)' : 'rgba(30,110,40,0.10)',
      });
    }
  }
  const plots = plotLayout();
  for (let i = 0; i < 80; i += 1) {
    const x = 70 + hash(i + 40) * 1360;
    const y = 130 + hash(i + 90) * 780;
    const onBed = plots.some((p) => inDiamond(x, y, p.x, p.y, p.hw + 10, p.hh + 8));
    if (onBed) continue;
    FLOWERS.push({
      x,
      y,
      color: ['#fffdf6', '#F7D36A', '#F4A0B8', '#D9ECFF'][i % 4],
    });
  }
}

function inDiamond(px, py, cx, cy, hw, hh) {
  return Math.abs(px - cx) / hw + Math.abs(py - cy) / hh <= 1;
}

function hitsPlot(px, py, cx, cy, hw, hh) {
  if (inDiamond(px, py, cx, cy, hw, hh)) return true;
  return Math.abs(px - cx) <= 34 && py >= cy - hh - 36 && py <= cy - hh + 6;
}

buildDecor();

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function diamondPath(ctx, x, y, hw, hh) {
  ctx.beginPath();
  ctx.moveTo(x, y - hh);
  ctx.lineTo(x + hw, y);
  ctx.lineTo(x, y + hh);
  ctx.lineTo(x - hw, y);
  ctx.closePath();
}

function pill(ctx, x, y, text, fill, color) {
  ctx.save();
  ctx.font = '700 13px "Noto Kufi Arabic", "Noto Sans Arabic", Tahoma, sans-serif';
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = Math.max(46, ctx.measureText(text).width + 18);
  roundRect(ctx, x - w / 2, y - 12, w, 24, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 1);
  ctx.restore();
}

function drawGround(ctx, view, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, view.h);
  g.addColorStop(0, '#9BE07A');
  g.addColorStop(0.45, '#73C85F');
  g.addColorStop(1, '#5BB85A');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);

  for (const b of BLOBS) {
    const sx = b.x + cam.x;
    const sy = b.y + cam.y;
    if (sx < -120 || sy < -80 || sx > view.w + 120 || sy > view.h + 80) continue;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.ellipse(sx, sy, b.rx, b.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const vignette = ctx.createRadialGradient(view.w / 2, view.h / 2, view.w * 0.2, view.w / 2, view.h / 2, view.w * 0.72);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(30, 90, 30, 0.14)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, view.w, view.h);
}

function strokeWorld(ctx, points, width, color, cam) {
  ctx.beginPath();
  points.forEach((p, i) => {
    const x = p[0] + cam.x;
    const y = p[1] + cam.y;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawRoad(ctx, cam) {
  const main = [[-40, 640], [260, 690], [620, 648], [980, 700], [1320, 650], [1560, 690]];
  const spur = [[540, 655], [660, 600], [770, 528]];
  strokeWorld(ctx, spur, 50, '#C9A36A', cam);
  strokeWorld(ctx, spur, 36, '#E6C79A', cam);
  strokeWorld(ctx, main, 86, '#C9A36A', cam);
  strokeWorld(ctx, main, 70, '#E6C79A', cam);
  ctx.save();
  ctx.setLineDash([8, 14]);
  strokeWorld(ctx, main, 3, 'rgba(255,252,245,0.35)', cam);
  ctx.restore();
}

function drawSun(ctx, cam, t) {
  const x = LAYOUT.sun.x + cam.x;
  const y = LAYOUT.sun.y + cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t / 4000);
  ctx.fillStyle = '#FFE38A';
  for (let i = 0; i < 10; i += 1) {
    ctx.rotate(Math.PI / 5);
    ctx.beginPath();
    ctx.ellipse(0, 34, 6, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const glow = ctx.createRadialGradient(x, y, 8, x, y, 46);
  glow.addColorStop(0, '#FFF6C8');
  glow.addColorStop(1, '#F6C445');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 28, 0, Math.PI * 2);
  ctx.fill();
}

function drawCloud(ctx, x, y, s, cam) {
  ctx.save();
  ctx.translate(x + cam.x, y + cam.y);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 28 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(-24 * s, 6 * s, 18 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(22 * s, 6 * s, 20 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTree(ctx, tree, cam) {
  const x = tree.x + cam.x;
  const y = tree.y + cam.y;
  const s = tree.s;
  const colors = {
    orange: ['#E07A32', '#F2A04A', '#C4512A'],
    gold: ['#F0C14E', '#E09A2B', '#F6D56A'],
    rust: ['#C4473A', '#E07A4A', '#A33A32'],
    olive: ['#7BA84A', '#A3C85A', '#5E8E3A'],
  }[tree.kind];
  ctx.save();
  ctx.fillStyle = 'rgba(40,80,30,0.16)';
  ctx.beginPath();
  ctx.ellipse(x, y + 6, 26 * s, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8A5A32';
  roundRect(ctx, x - 5 * s, y - 28 * s, 10 * s, 32 * s, 4);
  ctx.fill();
  colors.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    const ox = (i - 1) * 16 * s;
    const oy = -36 * s - (i === 1 ? 10 * s : 0);
    ctx.arc(x + ox, y + oy, (22 - i * 2) * s, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawFlowers(ctx, cam, view) {
  for (const f of FLOWERS) {
    const x = f.x + cam.x;
    const y = f.y + cam.y;
    if (x < -10 || y < -10 || x > view.w + 10 || y > view.h + 10) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F2C14E';
    ctx.beginPath();
    ctx.arc(x, y, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlot(ctx, plot, data, now, t, hover, tool) {
  const { x, y, hw, hh, index } = plot;
  const stage = plotStage(data, now);
  const grow = growFraction(data, now);
  const ready = stage === 'ready';
  const growing = stage === 'growing';
  ctx.save();
  ctx.fillStyle = 'rgba(70, 50, 20, 0.16)';
  ctx.beginPath();
  ctx.ellipse(x, y + hh * 0.72, hw * 0.72, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  diamondPath(ctx, x, y, hw, hh);
  ctx.fillStyle = stage === 'empty' ? '#E2C088' : '#C49255';
  ctx.fill();
  ctx.save();
  diamondPath(ctx, x, y, hw * 0.78, hh * 0.72);
  ctx.clip();
  ctx.fillStyle = stage === 'empty' ? '#D2A86A' : '#B58345';
  ctx.fillRect(x - hw, y - hh, hw * 2, hh * 2);
  ctx.strokeStyle = 'rgba(110, 68, 28, 0.28)';
  ctx.lineWidth = 1.5;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x - hw, y + i * 8);
    ctx.lineTo(x + hw, y + i * 8);
    ctx.stroke();
  }
  ctx.restore();

  diamondPath(ctx, x, y, hw, hh);
  ctx.lineWidth = ready ? 3.5 : 2;
  ctx.strokeStyle = ready ? `rgba(242, 193, 78, ${0.75 + Math.sin(t / 180) * 0.25})` : 'rgba(120, 74, 32, 0.45)';
  ctx.stroke();
  if (hover) {
    diamondPath(ctx, x, y, hw + 3, hh + 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  if (stage === 'empty') {
    ctx.strokeStyle = '#2F9E4F';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 2);
    ctx.lineTo(x + 9, y - 2);
    ctx.moveTo(x, y - 11);
    ctx.lineTo(x, y + 7);
    ctx.stroke();
    if (hover && (tool === 'wheat' || tool === 'corn')) {
      if (tool === 'wheat') drawWheat(ctx, x, y - 4, 0.45, false, t, index, true);
      else drawCorn(ctx, x, y - 4, 0.45, false, t, index, true);
    }
  } else if (data.crop === 'wheat') {
    drawWheat(ctx, x, y - 6, ready ? 1 : grow, ready, t, index, false);
  } else {
    drawCorn(ctx, x, y - 6, ready ? 1 : grow, ready, t, index, false);
  }

  if (growing) {
    const ratio = grow;
    const w = hw * 1.15;
    roundRect(ctx, x - w / 2, y + hh * 0.35, w, 6, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fill();
    roundRect(ctx, x - w / 2, y + hh * 0.35, Math.max(4, w * ratio), 6, 3);
    ctx.fillStyle = data.crop === 'corn' ? '#F2C14E' : '#3EAE4A';
    ctx.fill();
    const sec = Math.max(1, Math.ceil(remainingMs(data, now) / 1000));
    pill(ctx, x, y - hh - 16, `${ar(sec)} ث`, '#fffdf8', '#6A4A1E');
  } else if (ready) {
    const pulse = 1 + Math.sin(t / 160) * 0.04;
    ctx.save();
    ctx.translate(x, y - hh - 18);
    ctx.scale(pulse, pulse);
    pill(ctx, 0, 0, 'احصد', '#2F9E4F', '#fffdf6');
    ctx.restore();
    drawSpark(ctx, x + hw * 0.45, y - hh - 8, t, index);
  }
  ctx.restore();
}

function drawSpark(ctx, x, y, t, i) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t / 400 + i);
  ctx.fillStyle = `rgba(255, 236, 160, ${0.45 + Math.sin(t / 200 + i) * 0.35})`;
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(1.6, -1.6);
  ctx.lineTo(6, 0);
  ctx.lineTo(1.6, 1.6);
  ctx.lineTo(0, 6);
  ctx.lineTo(-1.6, 1.6);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-1.6, -1.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawWheat(ctx, x, y, grow, ready, t, i, ghost) {
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.45;
  const sway = Math.sin(t / 380 + i) * (ready ? 2.6 : 1);
  const bob = ready ? Math.sin(t / 220 + i) * 2.2 : 0;
  const stalks = ready ? 5 : grow > 0.55 ? 3 : 2;
  const h = 12 + grow * (ready ? 30 : 20);
  ctx.fillStyle = 'rgba(80,50,10,0.15)';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let s = 0; s < stalks; s += 1) {
    const ox = (s - (stalks - 1) / 2) * 7;
    ctx.strokeStyle = ready ? '#D99520' : '#2E8E3C';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const topX = x + ox + sway;
    const topY = y - h + bob;
    ctx.moveTo(x + ox * 0.35, y + 6);
    ctx.quadraticCurveTo(x + ox + sway * 0.2, y - h * 0.4, topX, topY);
    ctx.stroke();
    if (grow > 0.4) {
      ctx.fillStyle = ready ? '#F6C445' : '#C5DE78';
      ctx.beginPath();
      ctx.ellipse(topX, topY - 7, ready ? 3.5 : 2.5, ready ? 8.5 : 5, sway * 0.04, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#3EAE4A';
      ctx.beginPath();
      ctx.ellipse(x + ox + 7, y - 6, 7, 2.4, -0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawLeaf(ctx, x, y, dir, len) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(dir * 0.9);
  ctx.fillStyle = '#2F9A45';
  ctx.beginPath();
  ctx.ellipse(dir * len * 0.45, 0, len * 0.55, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCob(ctx, x, y, ready) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.35);
  ctx.fillStyle = ready ? '#F6D34D' : '#D5C86A';
  ctx.beginPath();
  ctx.ellipse(0, 0, 5, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ready ? '#E1A82E' : '#C4B45A';
  for (let i = -2; i <= 2; i += 1) {
    ctx.fillRect(-3, i * 3.2, 6, 1.3);
  }
  ctx.restore();
}

function drawCorn(ctx, x, y, grow, ready, t, i, ghost) {
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.45;
  const h = 14 + grow * 34;
  const bob = ready ? Math.sin(t / 220 + i) * 2.2 : 0;
  ctx.fillStyle = 'rgba(80,50,10,0.15)';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  drawLeaf(ctx, x, y - h * 0.25, -1, 14 + grow * 10);
  drawLeaf(ctx, x, y - h * 0.18, 1, 12 + grow * 8);
  ctx.strokeStyle = '#1E7A36';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y + 6);
  ctx.lineTo(x + Math.sin(t / 520 + i) * 1.5, y - h + bob);
  ctx.stroke();
  if (grow > 0.62) drawCob(ctx, x + 10, y - h * 0.52, ready);
  if (ready) drawCob(ctx, x - 9, y - h * 0.38, true);
  ctx.restore();
}

function drawBarn(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = 'rgba(40,80,30,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 78, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#B83E36';
  ctx.beginPath();
  ctx.moveTo(x - 70, y - 8);
  ctx.lineTo(x - 54, y - 26);
  ctx.lineTo(x - 54, y - 108);
  ctx.lineTo(x - 70, y - 90);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#E15D4C';
  roundRect(ctx, x - 70, y - 98, 132, 90, 6);
  ctx.fill();

  ctx.fillStyle = '#F7F1E4';
  ctx.fillRect(x - 70, y - 98, 132, 8);

  ctx.fillStyle = '#9E2E2A';
  ctx.beginPath();
  ctx.moveTo(x - 82, y - 96);
  ctx.lineTo(x - 4, y - 142);
  ctx.lineTo(x + 74, y - 96);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7C2422';
  ctx.beginPath();
  ctx.moveTo(x - 82, y - 96);
  ctx.lineTo(x - 64, y - 112);
  ctx.lineTo(x - 4, y - 154);
  ctx.lineTo(x - 4, y - 142);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#F6E7A8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 142);
  ctx.lineTo(x - 4, y - 168);
  ctx.stroke();
  ctx.fillStyle = '#F6C445';
  ctx.beginPath();
  ctx.ellipse(x - 4, y - 176, 3, 8, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFF8EC';
  roundRect(ctx, x - 18, y - 48, 36, 40, 4);
  ctx.fill();
  ctx.strokeStyle = '#E15D4C';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 18, y - 48);
  ctx.lineTo(x + 18, y - 8);
  ctx.moveTo(x + 18, y - 48);
  ctx.lineTo(x - 18, y - 8);
  ctx.stroke();

  ctx.fillStyle = '#F6E7A8';
  ctx.beginPath();
  ctx.arc(x + 36, y - 62, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9E2E2A';
  ctx.beginPath();
  ctx.moveTo(x + 36, y - 72);
  ctx.lineTo(x + 36, y - 52);
  ctx.moveTo(x + 26, y - 62);
  ctx.lineTo(x + 46, y - 62);
  ctx.stroke();

  ctx.fillStyle = '#E6B54A';
  roundRect(ctx, x + 48, y - 22, 26, 16, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 90, 20, 0.4)';
  ctx.strokeRect(x + 48, y - 18, 26, 2);
  ctx.restore();
}

function drawChicken(ctx, x, y, t, scale, mute) {
  const bob = Math.sin(t / 220 + x) * 1.6;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(scale, scale);
  if (mute) ctx.globalAlpha = 0.55;
  ctx.fillStyle = 'rgba(40,80,30,0.15)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#E09A2B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, 6);
  ctx.lineTo(-6, 12);
  ctx.moveTo(4, 6);
  ctx.lineTo(6, 12);
  ctx.stroke();
  ctx.fillStyle = '#FFE56A';
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F2C14E';
  ctx.beginPath();
  ctx.ellipse(-2, 1, 7, 5, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFE9A0';
  ctx.beginPath();
  ctx.arc(10, -6, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E23D3D';
  ctx.beginPath();
  ctx.ellipse(10, -12, 3, 4, 0.2, 0, Math.PI * 2);
  ctx.ellipse(13, -11, 2.2, 3, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F2A03A';
  ctx.beginPath();
  ctx.moveTo(16, -6);
  ctx.lineTo(22, -4);
  ctx.lineTo(16, -2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2C241C';
  ctx.beginPath();
  ctx.arc(12, -7, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCoop(ctx, base, state, now, t, hover) {
  const x = base.x;
  const y = base.y;
  const owned = state.coop.owned;
  ctx.save();
  ctx.fillStyle = 'rgba(90, 60, 20, 0.13)';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 78, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = owned ? 'rgba(232, 196, 120, 0.45)' : 'rgba(196, 176, 130, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y, 74, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#C48A4A';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * 74;
    const py = y + Math.sin(a) * 26;
    ctx.fillStyle = '#A56B32';
    ctx.fillRect(px - 3, py - 12, 6, 14);
  }

  ctx.fillStyle = owned ? '#E7B565' : '#CDB892';
  roundRect(ctx, x - 34, y - 78, 68, 52, 6);
  ctx.fill();
  ctx.fillStyle = owned ? '#C4473A' : '#B7A08A';
  ctx.beginPath();
  ctx.moveTo(x - 42, y - 74);
  ctx.lineTo(x, y - 108);
  ctx.lineTo(x + 42, y - 74);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8A5A32';
  roundRect(ctx, x - 12, y - 40, 24, 22, 3);
  ctx.fill();
  ctx.fillStyle = '#F6E7A8';
  ctx.fillRect(x + 14, y - 64, 12, 10);

  if (owned) {
    drawChicken(ctx, x - 16, y - 2, t, 1, false);
    drawChicken(ctx, x + 22, y + 6, t + 400, 0.82, false);
  } else {
    drawChicken(ctx, x + 6, y + 2, t, 0.9, true);
  }

  const eggs = state.coop.eggsReady;
  if (eggs > 0) {
    for (let i = 0; i < eggs; i += 1) {
      drawEgg(ctx, x - 8 + i * 12, y + 18);
    }
  }

  let label = null;
  let fill = '#fffdf8';
  let color = '#6A4A1E';
  if (!owned) {
    label = `اشتري ${ar(CONFIG.buy.coop)}`;
    fill = '#E15D4C';
    color = '#fff';
  } else if (eggs > 0) {
    label = 'اجمع';
    fill = '#2F9E4F';
    color = '#fff';
  } else if (state.coop.batchLeft > 0) {
    const sec = Math.max(1, Math.ceil(((state.coop.nextEggAt || now) - now) / 1000));
    label = `${ar(sec)} ث`;
  } else if (state.inv.feed > 0) {
    label = 'قدّم العلف';
    fill = '#F2C14E';
  } else {
    label = 'تحتاج علف';
  }
  pill(ctx, x, y - 118, label, fill, color);
  if (hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, 78, 30, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEgg(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = '#FFF8EC';
  ctx.beginPath();
  ctx.ellipse(x, y, 6, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#E6D3B0';
  ctx.stroke();
  ctx.restore();
}

function drawMill(ctx, base, state, now, t, hover, spotlight) {
  const x = base.x;
  const y = base.y;
  const pulse = spotlight || canCraft(state);
  ctx.save();
  ctx.fillStyle = 'rgba(40,80,30,0.16)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 62, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#A56B32';
  ctx.beginPath();
  ctx.ellipse(x, y - 6, 54, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E6C07A';
  ctx.beginPath();
  ctx.ellipse(x, y - 12, 42, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F6D56A';
  ctx.beginPath();
  ctx.ellipse(x - 10, y - 14, 8, 5, -0.4, 0, Math.PI * 2);
  ctx.ellipse(x + 12, y - 16, 7, 4, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F2C14E';
  ctx.fillRect(x - 4, y - 22, 8, 10);

  const spin = state.mill.startedAt ? t / 120 : t / 800;
  ctx.save();
  ctx.translate(x, y - 16);
  ctx.rotate(spin);
  ctx.strokeStyle = '#8A5A32';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.lineTo(18, 0);
  ctx.moveTo(0, -12);
  ctx.lineTo(0, 12);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#8A5A32';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x + 36, y - 8);
  ctx.lineTo(x + 36, y - 58);
  ctx.stroke();
  ctx.save();
  ctx.translate(x + 36, y - 58);
  ctx.rotate(state.mill.startedAt ? t / 140 : 0.4);
  ctx.strokeStyle = '#C48A4A';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 1.4);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#E7B565';
  roundRect(ctx, x + 40, y - 36, 22, 28, 4);
  ctx.fill();
  ctx.fillStyle = '#C4473A';
  ctx.fillRect(x + 40, y - 36, 22, 6);

  if (state.mill.startedAt) {
    const ratio = 1 - Math.max(0, (state.mill.readyAt - now) / CONFIG.feedMs);
    const sec = Math.max(1, Math.ceil((state.mill.readyAt - now) / 1000));
    roundRect(ctx, x - 28, y + 18, 56, 6, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fill();
    roundRect(ctx, x - 28, y + 18, 56 * Math.max(0.05, ratio), 6, 3);
    ctx.fillStyle = '#2F9E4F';
    ctx.fill();
    pill(ctx, x, y - 92, `${ar(sec)} ث`, '#fffdf8', '#6A4A1E');
  } else if (state.mill.ready) {
    const s = 1 + Math.sin(t / 160) * 0.05;
    ctx.save();
    ctx.translate(x, y - 92);
    ctx.scale(s, s);
    pill(ctx, 0, 0, 'العلف جاهز', '#2F9E4F', '#fff');
    ctx.restore();
  } else if (canCraft(state)) {
    pill(ctx, x, y - 92, 'اخلط العلف', '#F2C14E', '#6A3E09');
  } else {
    pill(ctx, x, y - 92, '٢ قمح + ١ ذرة', '#fffdf8', '#6A4A1E');
  }

  if (hover || pulse) {
    ctx.strokeStyle = pulse ? `rgba(242, 193, 78, ${0.55 + Math.sin(t / 180) * 0.35})` : 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y - 4, 64, 28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGift(ctx, base, claimed, t, hover) {
  const x = base.x;
  const y = base.y + (claimed ? 0 : Math.sin(t / 280) * 3);
  ctx.save();
  ctx.fillStyle = 'rgba(40,80,30,0.15)';
  ctx.beginPath();
  ctx.ellipse(x, base.y + 10, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F4E2B0';
  roundRect(ctx, x - 18, y - 28, 36, 30, 4);
  ctx.fill();
  ctx.fillStyle = '#E15D4C';
  ctx.fillRect(x - 4, y - 28, 8, 30);
  ctx.fillRect(x - 18, y - 16, 36, 7);
  if (!claimed) {
    ctx.beginPath();
    ctx.moveTo(x, y - 28);
    ctx.quadraticCurveTo(x - 14, y - 46, x - 8, y - 30);
    ctx.quadraticCurveTo(x + 14, y - 46, x, y - 28);
    ctx.fill();
    pill(ctx, x, y - 52, 'هدية', '#E15D4C', '#fff');
  } else {
    ctx.fillStyle = '#C9A36A';
    ctx.fillRect(x - 14, y - 24, 28, 8);
  }
  if (hover && !claimed) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    roundRect(ctx, x - 20, y - 30, 40, 34, 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTruck(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = 'rgba(40,80,30,0.16)';
  ctx.beginPath();
  ctx.ellipse(x, y + 6, 52, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F3E2C0';
  roundRect(ctx, x - 48, y - 30, 46, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#3CB7A0';
  roundRect(ctx, x - 8, y - 42, 50, 36, 8);
  ctx.fill();
  ctx.fillStyle = '#D7F6FF';
  roundRect(ctx, x + 4, y - 36, 28, 16, 4);
  ctx.fill();
  ctx.fillStyle = '#2C241C';
  ctx.beginPath();
  ctx.arc(x - 28, y - 2, 9, 0, Math.PI * 2);
  ctx.arc(x + 24, y - 2, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F7F1E4';
  ctx.beginPath();
  ctx.arc(x - 28, y - 2, 4, 0, Math.PI * 2);
  ctx.arc(x + 24, y - 2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F6C445';
  ctx.beginPath();
  ctx.arc(x + 40, y - 22, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7BC67E';
  ctx.beginPath();
  ctx.arc(x - 30, y - 22, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E07A32';
  ctx.beginPath();
  ctx.arc(x - 16, y - 20, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSign(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = '#8A5A32';
  ctx.fillRect(x - 4, y - 28, 8, 36);
  ctx.fillStyle = '#C48A4A';
  roundRect(ctx, x - 46, y - 62, 92, 36, 8);
  ctx.fill();
  ctx.strokeStyle = '#8A5A32';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#FFF8EC';
  ctx.font = '800 18px "Noto Kufi Arabic", "Noto Sans Arabic", Tahoma, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  ctx.fillText('سنابل', x, y - 44);
  ctx.restore();
}

function drawLeaves(ctx, cam, t, view) {
  for (let i = 0; i < 8; i += 1) {
    const x = 180 + i * 150 + Math.sin(t / 700 + i) * 24 + cam.x;
    const y = ((t / 28 + i * 110) % (view.h + 80)) - 40;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t / 300 + i));
    ctx.fillStyle = ['#E07A32', '#F2C14E', '#C4473A', '#E7A04A'][i % 4];
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.ellipse(0, 0, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawButterfly(ctx, cam, t) {
  const x = 540 + Math.sin(t / 900) * 180 + cam.x;
  const y = 210 + Math.sin(t / 500) * 26 + cam.y;
  const wing = Math.sin(t / 80) * 0.6;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#F4A0B8';
  ctx.beginPath();
  ctx.ellipse(-7, wing, 8, 5, -0.4, 0, Math.PI * 2);
  ctx.ellipse(7, -wing, 8, 5, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6A4A1E';
  ctx.fillRect(-1, -4, 2, 10);
  ctx.restore();
}

export function drawScene(ctx, view, state, cam, now, hover, spotlight) {
  const t = now;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.w, view.h);
  drawGround(ctx, view, cam);
  drawRoad(ctx, cam);
  drawSun(ctx, cam, t);
  drawCloud(ctx, 280, 120, 1, cam);
  drawCloud(ctx, 860, 90, 1.2, cam);
  drawCloud(ctx, 1240, 140, 0.85, cam);
  drawFlowers(ctx, cam, view);

  const plots = plotLayout();
  const sprites = [
    ...TREES.map((tree) => ({ y: tree.y, draw: () => drawTree(ctx, tree, cam) })),
    { y: LAYOUT.sign.y, draw: () => drawSign(ctx, LAYOUT.sign.x + cam.x, LAYOUT.sign.y + cam.y) },
    { y: LAYOUT.barn.y, draw: () => drawBarn(ctx, LAYOUT.barn.x + cam.x, LAYOUT.barn.y + cam.y) },
    { y: LAYOUT.coop.y, draw: () => drawCoop(ctx, { x: LAYOUT.coop.x + cam.x, y: LAYOUT.coop.y + cam.y }, state, now, t, hover?.type === 'coop') },
    {
      y: LAYOUT.mill.y,
      draw: () => drawMill(
        ctx,
        { x: LAYOUT.mill.x + cam.x, y: LAYOUT.mill.y + cam.y },
        state,
        now,
        t,
        hover?.type === 'mill',
        spotlight === 'mill',
      ),
    },
    { y: LAYOUT.gift.y, draw: () => drawGift(ctx, { x: LAYOUT.gift.x + cam.x, y: LAYOUT.gift.y + cam.y }, state.giftClaimed, t, hover?.type === 'gift') },
    { y: LAYOUT.truck.y, draw: () => drawTruck(ctx, LAYOUT.truck.x + cam.x, LAYOUT.truck.y + cam.y) },
    ...plots.map((plot) => ({
      y: plot.y,
      draw: () => drawPlot(
        ctx,
        { ...plot, x: plot.x + cam.x, y: plot.y + cam.y },
        state.plots[plot.index],
        now,
        t,
        hover?.type === 'plot' && hover.index === plot.index,
        state.tool,
      ),
    })),
  ];
  sprites.sort((a, b) => a.y - b.y);
  for (const sprite of sprites) sprite.draw();
  drawButterfly(ctx, cam, t);
  drawLeaves(ctx, cam, t, view);
}

export function hitTest(cam, px, py, state) {
  const plots = plotLayout();
  const items = [];
  for (const plot of plots) {
    items.push({
      y: plot.y,
      test: () => hitsPlot(px, py, plot.x + cam.x, plot.y + cam.y, plot.hw, plot.hh),
      hit: { type: 'plot', index: plot.index },
    });
  }
  const rects = [LAYOUT.barn, LAYOUT.coop, LAYOUT.mill, LAYOUT.truck];
  if (!state.giftClaimed) rects.push(LAYOUT.gift);
  for (const item of rects) {
    items.push({
      y: item.y,
      test: () => {
        const sx = item.x + cam.x;
        const sy = item.y + cam.y;
        return px >= sx - item.hw && px <= sx + item.hw && py >= sy - item.top && py <= sy + item.bot;
      },
      hit: { type: item.id },
    });
  }
  items.sort((a, b) => b.y - a.y);
  for (const item of items) {
    if (item.test()) return item.hit;
  }
  return null;
}

export function worldBounds() {
  return { minX: -80, minY: -40, maxX: 1520, maxY: 980 };
}

if (plotLayout().length !== PLOT_COUNT) {
  throw new Error('Plot layout does not match PLOT_COUNT');
}
