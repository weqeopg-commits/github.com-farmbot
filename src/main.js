import './style.css';
import {
  CONFIG,
  buy,
  claimGift,
  createInitialState,
  harvest,
  hydrate,
  interactCoop,
  interactMill,
  plant,
  plotStage,
  remainingMs,
  selectTool,
  sell,
  tick,
} from './logic.js';
import { ar, copy, itemName, reasonText } from './copy.js';
import { LAYOUT, drawScene, hitTest, plotLayout, worldBounds } from './draw.js';
import { createUi } from './ui.js';
import { play, unlockAudio } from './audio.js';

const SAVE_KEY = 'sanabel-save-v1';
const canvas = document.querySelector('#farm');
const ctx = canvas.getContext('2d');
const view = { w: 1, h: 1, dpr: 1 };
const cam = { x: 0, y: 0 };
const state = hydrate(readSave());

let userPanned = false;
let hover = null;
let drag = null;
let particles = [];
let spotlight = null;
let anim = null;
let stages = [];
let lastSave = '';

const ui = createUi({
  onTool: (tool) => {
    unlockAudio();
    selectTool(state, tool);
    play('open', state.muted);
    ui.sync(state);
    saveNow();
  },
  onMute: () => {
    state.muted = !state.muted;
    if (!state.muted) {
      unlockAudio();
      play('open', false);
    }
    ui.sync(state);
    saveNow();
  },
  onBuy: (item) => {
    const result = buy(state, item);
    if (!result.ok) {
      ui.toast(reasonText(result.reason, result));
      play('error', state.muted);
      ui.sync(state);
      return;
    }
    play('coin', state.muted);
    ui.toast(item === 'coop' ? 'الحظيرة صارت لنا.' : `اشتريت ${itemName[item]}.`);
    grantFeedback(result.events);
    if (item === 'coop' && !state.flags.coopHint) {
      state.flags.coopHint = true;
      document.querySelector('#shop').close();
      ui.say(copy.coop);
    }
    ui.sync(state);
    saveNow();
  },
  onSell: (item, count) => {
    const result = sell(state, item, count);
    if (!result.ok) {
      ui.toast(reasonText(result.reason, result));
      play('error', state.muted);
      return;
    }
    play('coin', state.muted);
    ui.toast(`بعت ${itemName[item]} مقابل ${ar(result.coins)} عملة.`);
    ui.sync(state);
    saveNow();
  },
  onReset: () => {
    const fresh = createInitialState();
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, fresh);
    stages = state.plots.map((plot) => plotStage(plot, Date.now()));
    particles = [];
    spotlight = null;
    ui.clearDialogue();
    const shop = document.querySelector('#shop');
    if (shop.open) shop.close();
    state.flags.welcome = true;
    ui.say(copy.welcome);
    ui.toast('بدأنا من جديد.');
    ui.sync(state);
    saveNow();
  },
  onCta: (line) => {
    if (line?.action === 'collect-feed' && state.mill.ready) collectFeed();
  },
  onFocus: (id) => {
    const point = LAYOUT[id];
    if (!point) return;
    spotlight = { id, until: Date.now() + 4600 };
    panTo(point.x, point.y);
  },
  onShopOpen: () => {
    play('open', state.muted);
    ui.sync(state);
  },
  onShopClose: () => ui.sync(state),
});

window.addEventListener('resize', resize);
window.addEventListener('pagehide', saveNow);
setInterval(saveNow, 2000);
resize();
stages = state.plots.map((plot) => plotStage(plot, Date.now()));
ui.sync(state);
if (!state.flags.welcome) {
  state.flags.welcome = true;
  ui.say(copy.welcome);
  saveNow();
}
requestAnimationFrame(frame);

canvas.addEventListener('pointerdown', (event) => {
  unlockAudio();
  canvas.setPointerCapture(event.pointerId);
  drag = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    camX: cam.x,
    camY: cam.y,
    moved: false,
  };
});

canvas.addEventListener('pointermove', (event) => {
  const point = localPoint(event);
  hover = hitTest(cam, point.x, point.y, state);
  canvas.classList.toggle('pointing', Boolean(hover) && !drag?.moved);
  if (!drag || drag.id !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (Math.hypot(dx, dy) > 6) {
    drag.moved = true;
    userPanned = true;
    anim = null;
    cam.x = drag.camX + dx;
    cam.y = drag.camY + dy;
    clampCam();
    canvas.classList.add('dragging');
  }
});

canvas.addEventListener('pointerup', (event) => {
  canvas.classList.remove('dragging');
  if (!drag) return;
  const moved = drag.moved;
  drag = null;
  if (moved) return;
  const point = localPoint(event);
  const hit = hitTest(cam, point.x, point.y, state);
  if (hit) onHit(hit);
});

canvas.addEventListener('pointercancel', () => {
  drag = null;
  canvas.classList.remove('dragging');
});

canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  userPanned = true;
  anim = null;
  cam.x -= event.deltaX;
  cam.y -= event.deltaY;
  clampCam();
}, { passive: false });

window.addEventListener('keydown', (event) => {
  if (event.key === '1') {
    selectTool(state, 'wheat');
    ui.sync(state);
  } else if (event.key === '2') {
    selectTool(state, 'corn');
    ui.sync(state);
  } else if (event.key === 'ArrowLeft') shiftCam(36, 0, event);
  else if (event.key === 'ArrowRight') shiftCam(-36, 0, event);
  else if (event.key === 'ArrowUp') shiftCam(0, 28, event);
  else if (event.key === 'ArrowDown') shiftCam(0, -28, event);
});

if (import.meta.env.DEV) {
  window.__SANABEL__ = { state, cam, plotLayout, LAYOUT, hitTest };
}

function frame(time) {
  const now = Date.now();
  const events = tick(state, now);
  state.plots.forEach((plot, index) => {
    const stage = plotStage(plot, now);
    if (stages[index] !== 'ready' && stage === 'ready') {
      events.push({ type: 'crop-ready', crop: plot.crop, index });
    }
    stages[index] = stage;
  });
  if (events.length) handleWorldEvents(events);
  if (anim) stepAnim(time);
  particles.forEach((speck) => {
    speck.y -= 0.45;
    speck.life -= 0.012;
  });
  particles = particles.filter((speck) => speck.life > 0);
  const spot = spotlight && now < spotlight.until ? spotlight.id : null;
  drawScene(ctx, view, state, cam, now, hover, spot);
  drawFloats();
  requestAnimationFrame(frame);
}

function onHit(hit) {
  if (ui.dialogueOpen() || ui.shopOpen()) return;
  const now = Date.now();
  if (hit.type === 'plot') return onPlot(hit.index, now);
  if (hit.type === 'mill') return onMill(now);
  if (hit.type === 'coop') return onCoop(now);
  if (hit.type === 'gift') return onGift();
  if (hit.type === 'barn') ui.toast('المخزن يشمّ رائحة التبن.');
  if (hit.type === 'truck') ui.toast('الشاحنة تستريح على الطريق الترابي.');
}

function onPlot(index, now) {
  const plot = state.plots[index];
  const stage = plotStage(plot, now);
  const spot = plotLayout()[index];
  if (stage === 'ready') {
    const result = harvest(state, index, now);
    if (!result.ok) return fail(result);
    play('harvest', state.muted);
    burst(spot.x, spot.y - 20, `+${itemName[result.crop]}`, '#2f9e4f');
    burst(spot.x, spot.y - 42, `+${ar(CONFIG.xp[result.crop])} خبرة`, '#6a4a1e');
    ui.toast(result.crop === 'corn' ? 'حصاد الذرة.' : 'حصاد القمح.');
    grantFeedback(result.events);
    maybeIngredients();
    ui.sync(state);
    saveNow();
    return;
  }
  if (stage === 'growing') {
    fail({ reason: 'not-ready', ms: remainingMs(plot, now) });
    return;
  }
  const result = plant(state, index, now);
  if (!result.ok) return fail(result);
  play('plant', state.muted);
  burst(spot.x, spot.y - 16, result.crop === 'corn' ? 'ذرة' : 'قمح', '#2f9e4f');
  ui.sync(state);
  saveNow();
}

function onMill(now) {
  const before = state.mill.ready;
  const result = interactMill(state, now);
  if (!result.ok) return fail(result);
  play('feed', state.muted);
  if (result.action === 'started') ui.toast('بدأت خلطة العلف.');
  else {
    ui.toast('حصلت على علف الدجاج.');
    burst(LAYOUT.mill.x, LAYOUT.mill.y - 40, '+علف', '#e09a2b');
    grantFeedback(result.events);
  }
  if (!before) maybeIngredients();
  ui.sync(state);
  saveNow();
}

function collectFeed() {
  if (!state.mill.ready) return;
  onMill(Date.now());
}

function onCoop(now) {
  const result = interactCoop(state, now);
  if (!result.ok) return fail(result);
  if (result.action === 'fed') {
    play('feed', state.muted);
    ui.toast('الدجاج يأكل. البيض في الطريق.');
  } else {
    play('egg', state.muted);
    ui.toast(`جمعت ${ar(result.count)} من البيض.`);
    burst(LAYOUT.coop.x, LAYOUT.coop.y - 30, `+${ar(result.count)} بيض`, '#e09a2b');
    grantFeedback(result.events);
  }
  ui.sync(state);
  saveNow();
}

function onGift() {
  const result = claimGift(state);
  if (!result.ok) return;
  play('gift', state.muted);
  ui.toast(`هدية المزرعة: ${ar(result.coins)} عملات و ${ar(result.seeds)} بذور قمح.`);
  burst(LAYOUT.gift.x, LAYOUT.gift.y - 30, `+${ar(result.coins)}`, '#e09a2b');
  grantFeedback(result.events);
  ui.sync(state);
  saveNow();
}

function maybeIngredients() {
  if (state.flags.ingredients) return;
  if (state.inv.wheat < 2 || state.inv.corn < 1) return;
  if (state.mill.startedAt || state.mill.ready) return;
  state.flags.ingredients = true;
  ui.say(copy.ingredients);
  saveNow();
}

let lastReadyNote = 0;

function handleWorldEvents(events) {
  const ready = events.filter((event) => event.type === 'crop-ready');
  const now = Date.now();
  if (ready.length && now - lastReadyNote > 1800) {
    lastReadyNote = now;
    const corn = ready.some((event) => event.crop === 'corn');
    const wheat = ready.some((event) => event.crop === 'wheat');
    ui.toast(corn && wheat ? 'محصول جاهز للحصاد.' : corn ? 'الذرة نضجت.' : 'القمح نضج.');
    play('open', state.muted);
  }
  if (events.some((event) => event.type === 'feed-ready') && !state.flags.feedHint) {
    state.flags.feedHint = true;
    ui.say(state.coop.owned ? copy.feedOwned : copy.feedBuy);
  }
  if (events.some((event) => event.type === 'egg-ready') && !state.flags.eggHint) {
    state.flags.eggHint = true;
    ui.say(copy.egg);
  }
  if (events.length) saveSoon();
}

function grantFeedback(events = []) {
  for (const event of events) {
    if (event.type !== 'levelup') continue;
    ui.toast(`مستوى ${ar(event.level)}! +${ar(event.coins)} عملة`);
    play('level', state.muted);
  }
}

function fail(result) {
  ui.toast(reasonText(result.reason, result));
  play('error', state.muted);
}

function burst(x, y, text, color) {
  particles.push({ x, y, text, color, life: 1 });
}

function drawFloats() {
  ctx.save();
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.font = '800 16px "Noto Kufi Arabic", "Noto Sans Arabic", Tahoma, sans-serif';
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  for (const speck of particles) {
    ctx.globalAlpha = Math.max(0, speck.life);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.strokeText(speck.text, speck.x + cam.x, speck.y + cam.y);
    ctx.fillStyle = speck.color;
    ctx.fillText(speck.text, speck.x + cam.x, speck.y + cam.y);
  }
  ctx.restore();
}

function resize() {
  const previous = { w: view.w, h: view.h, x: cam.x, y: cam.y };
  view.dpr = Math.min(2, window.devicePixelRatio || 1);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);
  if (!userPanned || previous.w < 2) centerFarm();
  else {
    cam.x = view.w / 2 - (previous.w / 2 - previous.x);
    cam.y = view.h / 2 - (previous.h / 2 - previous.y);
    clampCam();
  }
}

function centerFarm() {
  const plots = plotLayout();
  const cx = plots.reduce((sum, plot) => sum + plot.x, 0) / plots.length;
  const cy = plots.reduce((sum, plot) => sum + plot.y, 0) / plots.length + 28;
  cam.x = view.w / 2 - cx;
  cam.y = view.h / 2 - cy;
  clampCam();
}

function clampCam() {
  const bounds = worldBounds();
  cam.x = Math.min(24 - bounds.minX, Math.max(view.w - bounds.maxX - 24, cam.x));
  cam.y = Math.min(24 - bounds.minY, Math.max(view.h - bounds.maxY - 24, cam.y));
}

function panTo(x, y) {
  const sx = x + cam.x;
  const sy = y + cam.y;
  let dx = 0;
  let dy = 0;
  const left = 200;
  const right = view.w - 200;
  const top = 140;
  const bottom = view.h - 210;
  if (sx < left) dx = left - sx;
  else if (sx > right) dx = right - sx;
  if (sy < top) dy = top - sy;
  else if (sy > bottom) dy = bottom - sy;
  const before = { x: cam.x, y: cam.y };
  cam.x += dx;
  cam.y += dy;
  clampCam();
  anim = { x: before.x, y: before.y, tx: cam.x, ty: cam.y, t0: performance.now(), dur: 520 };
  cam.x = before.x;
  cam.y = before.y;
}

function stepAnim(time) {
  const k = Math.min(1, (time - anim.t0) / anim.dur);
  const eased = 1 - (1 - k) ** 3;
  cam.x = anim.x + (anim.tx - anim.x) * eased;
  cam.y = anim.y + (anim.ty - anim.y) * eased;
  if (k >= 1) anim = null;
}

function shiftCam(dx, dy, event) {
  event.preventDefault();
  userPanned = true;
  anim = null;
  cam.x += dx;
  cam.y += dy;
  clampCam();
}

function localPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function readSave() {
  try {
    const text = localStorage.getItem(SAVE_KEY);
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

function saveNow() {
  try {
    const text = JSON.stringify(state);
    if (text === lastSave) return;
    lastSave = text;
    localStorage.setItem(SAVE_KEY, text);
  } catch {
    /* The farm still runs if storage is full or blocked. */
  }
}

function saveSoon() {
  setTimeout(saveNow, 200);
}
