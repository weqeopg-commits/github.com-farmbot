export const PLOT_COUNT = 12;

export const CONFIG = {
  wheatMs: 8000,
  cornMs: 12000,
  feedMs: 6000,
  eggMs: 7000,
  eggsPerFeed: 3,
  eggCap: 3,
  levelCoins: 10,
  buy: {
    wheatSeed: 4,
    cornSeed: 7,
    coop: 34,
  },
  sell: {
    wheat: 6,
    corn: 10,
    egg: 11,
    feed: 26,
  },
  xp: {
    wheat: 6,
    corn: 9,
    egg: 7,
    feed: 12,
    coop: 8,
    gift: 4,
  },
  recipe: { wheat: 2, corn: 1 },
  gift: { coins: 8, wheatSeed: 2 },
  start: { coins: 16, wheatSeed: 6, cornSeed: 3 },
};

export function xpToNext(level) {
  return 24 + (Math.max(1, level) - 1) * 18;
}

export function xpProgress(state) {
  const need = xpToNext(state.level);
  return { into: state.xp, need, ratio: need ? state.xp / need : 1 };
}

function grantXp(state, amount) {
  const events = [];
  state.xp += amount;
  while (state.level < 99 && state.xp >= xpToNext(state.level)) {
    state.xp -= xpToNext(state.level);
    state.level += 1;
    state.coins += CONFIG.levelCoins;
    events.push({ type: 'levelup', level: state.level, coins: CONFIG.levelCoins });
  }
  return events;
}

export function createInitialState() {
  return {
    v: 1,
    coins: CONFIG.start.coins,
    xp: 0,
    level: 1,
    tool: 'wheat',
    muted: false,
    giftClaimed: false,
    inv: {
      wheatSeed: CONFIG.start.wheatSeed,
      cornSeed: CONFIG.start.cornSeed,
      wheat: 0,
      corn: 0,
      egg: 0,
      feed: 0,
    },
    plots: Array.from({ length: PLOT_COUNT }, () => ({ crop: null, plantedAt: null })),
    coop: { owned: false, eggsReady: 0, batchLeft: 0, nextEggAt: null },
    mill: { startedAt: null, readyAt: null, ready: false },
    flags: {
      welcome: false,
      ingredients: false,
      feedHint: false,
      coopHint: false,
      eggHint: false,
    },
  };
}

export function cropMs(crop) {
  return crop === 'corn' ? CONFIG.cornMs : CONFIG.wheatMs;
}

export function plotStage(plot, now) {
  if (!plot?.crop || !Number.isFinite(plot.plantedAt)) return 'empty';
  if (now - plot.plantedAt >= cropMs(plot.crop)) return 'ready';
  return 'growing';
}

export function growFraction(plot, now) {
  if (plotStage(plot, now) === 'empty') return 0;
  return Math.max(0, Math.min(1, (now - plot.plantedAt) / cropMs(plot.crop)));
}

export function remainingMs(plot, now) {
  if (plotStage(plot, now) !== 'growing') return 0;
  return Math.max(0, plot.plantedAt + cropMs(plot.crop) - now);
}

export function canCraft(state) {
  const { wheat, corn } = CONFIG.recipe;
  return state.inv.wheat >= wheat
    && state.inv.corn >= corn
    && !state.mill.startedAt
    && !state.mill.ready;
}

export function selectTool(state, tool) {
  if (tool !== 'wheat' && tool !== 'corn') return { ok: false, reason: 'no-tool' };
  state.tool = tool;
  return { ok: true };
}

export function plant(state, index, now) {
  const plot = state.plots[index];
  if (!plot) return { ok: false, reason: 'empty' };
  if (plot.crop) return { ok: false, reason: 'not-empty' };
  const tool = state.tool;
  if (tool !== 'wheat' && tool !== 'corn') return { ok: false, reason: 'no-tool' };
  const key = tool === 'wheat' ? 'wheatSeed' : 'cornSeed';
  if (state.inv[key] <= 0) return { ok: false, reason: 'no-seed', crop: tool };
  state.inv[key] -= 1;
  plot.crop = tool;
  plot.plantedAt = now;
  return { ok: true, crop: tool };
}

export function harvest(state, index, now) {
  const plot = state.plots[index];
  if (!plot?.crop) return { ok: false, reason: 'empty' };
  const stage = plotStage(plot, now);
  if (stage !== 'ready') {
    return { ok: false, reason: 'not-ready', ms: remainingMs(plot, now) };
  }
  const crop = plot.crop;
  plot.crop = null;
  plot.plantedAt = null;
  state.inv[crop] += 1;
  const events = grantXp(state, CONFIG.xp[crop]);
  return { ok: true, crop, events };
}

export function buy(state, item) {
  if (item === 'coop') {
    if (state.coop.owned) return { ok: false, reason: 'owned' };
    if (state.coins < CONFIG.buy.coop) return { ok: false, reason: 'no-coins' };
    state.coins -= CONFIG.buy.coop;
    state.coop.owned = true;
    return { ok: true, item, events: grantXp(state, CONFIG.xp.coop) };
  }
  const price = CONFIG.buy[item];
  if (!price) return { ok: false, reason: 'no-goods' };
  if (state.coins < price) return { ok: false, reason: 'no-coins' };
  state.coins -= price;
  state.inv[item] += 1;
  return { ok: true, item, events: [] };
}

export function sell(state, item, count = 1) {
  const price = CONFIG.sell[item];
  if (!price) return { ok: false, reason: 'no-goods' };
  const have = state.inv[item] || 0;
  const n = Math.min(Math.max(0, Math.floor(count)), have);
  if (n <= 0) return { ok: false, reason: 'no-goods' };
  state.inv[item] -= n;
  state.coins += price * n;
  return { ok: true, item, count: n, coins: price * n, events: [] };
}

export function interactMill(state, now) {
  const mill = state.mill;
  if (mill.ready) {
    mill.ready = false;
    mill.startedAt = null;
    mill.readyAt = null;
    state.inv.feed += 1;
    return { ok: true, action: 'collected', events: grantXp(state, CONFIG.xp.feed) };
  }
  if (mill.startedAt) {
    return { ok: false, reason: 'busy', ms: Math.max(0, (mill.readyAt || now) - now) };
  }
  if (state.inv.wheat < CONFIG.recipe.wheat || state.inv.corn < CONFIG.recipe.corn) {
    return { ok: false, reason: 'no-ingredients' };
  }
  state.inv.wheat -= CONFIG.recipe.wheat;
  state.inv.corn -= CONFIG.recipe.corn;
  mill.startedAt = now;
  mill.readyAt = now + CONFIG.feedMs;
  mill.ready = false;
  return { ok: true, action: 'started', events: [] };
}

export function interactCoop(state, now) {
  const coop = state.coop;
  if (!coop.owned) return { ok: false, reason: 'no-coop' };
  if (coop.eggsReady > 0) {
    const n = coop.eggsReady;
    coop.eggsReady = 0;
    state.inv.egg += n;
    let events = [];
    for (let i = 0; i < n; i += 1) events = events.concat(grantXp(state, CONFIG.xp.egg));
    if (coop.batchLeft > 0) coop.nextEggAt = now + CONFIG.eggMs;
    return { ok: true, action: 'collected', count: n, events };
  }
  if (coop.batchLeft > 0) {
    return { ok: false, reason: 'waiting-egg', ms: Math.max(0, (coop.nextEggAt || now) - now) };
  }
  if (state.inv.feed <= 0) return { ok: false, reason: 'no-feed' };
  state.inv.feed -= 1;
  coop.batchLeft = CONFIG.eggsPerFeed;
  coop.nextEggAt = now + CONFIG.eggMs;
  return { ok: true, action: 'fed', events: [] };
}

export function claimGift(state) {
  if (state.giftClaimed) return { ok: false, reason: 'claimed' };
  state.giftClaimed = true;
  state.coins += CONFIG.gift.coins;
  state.inv.wheatSeed += CONFIG.gift.wheatSeed;
  return {
    ok: true,
    coins: CONFIG.gift.coins,
    seeds: CONFIG.gift.wheatSeed,
    events: grantXp(state, CONFIG.xp.gift),
  };
}

export function tick(state, now) {
  const events = [];
  const mill = state.mill;
  if (mill.startedAt && mill.readyAt && now >= mill.readyAt) {
    mill.startedAt = null;
    mill.readyAt = null;
    mill.ready = true;
    events.push({ type: 'feed-ready' });
  }
  const coop = state.coop;
  let guard = 0;
  while (
    coop.owned
    && coop.batchLeft > 0
    && coop.nextEggAt
    && now >= coop.nextEggAt
    && coop.eggsReady < CONFIG.eggCap
    && guard < 12
  ) {
    coop.eggsReady += 1;
    coop.batchLeft -= 1;
    guard += 1;
    if (coop.batchLeft > 0 && coop.eggsReady < CONFIG.eggCap) coop.nextEggAt += CONFIG.eggMs;
    else coop.nextEggAt = null;
    events.push({ type: 'egg-ready' });
  }
  return events;
}

function clampInt(value, fallback, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function hydrate(raw) {
  const fresh = createInitialState();
  if (!raw || raw.v !== 1 || typeof raw !== 'object') return fresh;
  fresh.coins = clampInt(raw.coins, fresh.coins, 0, 999999);
  fresh.xp = clampInt(raw.xp, 0, 0, 999999);
  fresh.level = clampInt(raw.level, 1, 1, 99);
  fresh.tool = raw.tool === 'corn' ? 'corn' : 'wheat';
  fresh.muted = Boolean(raw.muted);
  fresh.giftClaimed = Boolean(raw.giftClaimed);
  for (const key of Object.keys(fresh.inv)) {
    fresh.inv[key] = clampInt(raw.inv?.[key], fresh.inv[key], 0, 9999);
  }
  fresh.plots = fresh.plots.map((plot, i) => {
    const saved = raw.plots?.[i];
    const crop = saved?.crop === 'wheat' || saved?.crop === 'corn' ? saved.crop : null;
    const plantedAt = crop && Number.isFinite(Number(saved.plantedAt)) ? Number(saved.plantedAt) : null;
    return { crop: plantedAt ? crop : null, plantedAt: plantedAt && crop ? plantedAt : null };
  });
  fresh.coop = {
    owned: Boolean(raw.coop?.owned),
    eggsReady: clampInt(raw.coop?.eggsReady, 0, 0, CONFIG.eggCap),
    batchLeft: clampInt(raw.coop?.batchLeft, 0, 0, CONFIG.eggsPerFeed),
    nextEggAt: Number.isFinite(Number(raw.coop?.nextEggAt)) ? Number(raw.coop.nextEggAt) : null,
  };
  if (!fresh.coop.owned) {
    fresh.coop.eggsReady = 0;
    fresh.coop.batchLeft = 0;
    fresh.coop.nextEggAt = null;
  }
  const ready = Boolean(raw.mill?.ready);
  const startedAt = Number.isFinite(Number(raw.mill?.startedAt)) ? Number(raw.mill.startedAt) : null;
  const readyAt = Number.isFinite(Number(raw.mill?.readyAt)) ? Number(raw.mill.readyAt) : null;
  fresh.mill = {
    ready: ready && !startedAt,
    startedAt: ready ? null : startedAt,
    readyAt: ready ? null : readyAt,
  };
  for (const key of Object.keys(fresh.flags)) {
    fresh.flags[key] = Boolean(raw.flags?.[key]);
  }
  return fresh;
}
