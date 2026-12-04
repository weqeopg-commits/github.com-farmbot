import {
  CONFIG,
  PLOT_COUNT,
  buy,
  canCraft,
  claimGift,
  createInitialState,
  harvest,
  hydrate,
  interactCoop,
  interactMill,
  plant,
  plotStage,
  sell,
  tick,
  xpToNext,
} from '../src/logic.js';
import { plotLayout } from '../src/draw.js';
import { ar } from '../src/copy.js';

const errors = [];
let checks = 0;

function assert(cond, msg) {
  checks += 1;
  if (!cond) errors.push(msg);
}

const fresh = createInitialState();
assert(fresh.plots.length === PLOT_COUNT, 'twelve plots');
assert(plotLayout().length === PLOT_COUNT, 'layout matches plots');
assert(fresh.coins === CONFIG.start.coins, 'starting coins');
assert(fresh.inv.wheatSeed === 6 && fresh.inv.cornSeed === 3, 'starting seeds');
assert(!canCraft(fresh), 'cannot craft at start');
assert(ar(2) === '٢', `arabic digits, got ${ar(2)}`);

const field = createInitialState();
const planted = plant(field, 0, 1000);
assert(planted.ok && planted.crop === 'wheat', 'plants wheat');
assert(field.inv.wheatSeed === 5, 'seed spent');
assert(plotStage(field.plots[0], 1000 + CONFIG.wheatMs - 1) === 'growing', 'still growing');
assert(!harvest(field, 0, 1000 + CONFIG.wheatMs - 1).ok, 'early harvest fails');
assert(field.inv.wheat === 0, 'no wheat yet');
const got = harvest(field, 0, 1000 + CONFIG.wheatMs);
assert(got.ok && got.crop === 'wheat', 'harvest wheat');
assert(field.inv.wheat === 1, 'wheat stored');
assert(field.plots[0].crop === null, 'plot cleared');
assert(field.xp === CONFIG.xp.wheat, 'harvest xp');

field.tool = 'corn';
assert(plant(field, 1, 2000).ok, 'plant corn');
assert(!harvest(field, 1, 2000 + CONFIG.cornMs - 1).ok, 'corn not ready');
assert(harvest(field, 1, 2000 + CONFIG.cornMs).ok, 'harvest corn');
assert(field.inv.corn === 1, 'corn stored');

const broke = createInitialState();
broke.inv.wheatSeed = 0;
assert(plant(broke, 0, 0).reason === 'no-seed', 'no wheat seeds');
broke.tool = 'corn';
broke.inv.cornSeed = 0;
assert(plant(broke, 0, 0).reason === 'no-seed', 'no corn seeds');

const craft = createInitialState();
craft.inv.wheat = 2;
craft.inv.corn = 0;
assert(interactMill(craft, 0).reason === 'no-ingredients', 'recipe needs corn');
assert(craft.inv.wheat === 2, 'wheat not consumed');
craft.inv.corn = 1;
assert(canCraft(craft), 'can craft');
const started = interactMill(craft, 5000);
assert(started.ok && started.action === 'started', 'mix starts');
assert(craft.inv.wheat === 0 && craft.inv.corn === 0, 'ingredients spent');
assert(interactMill(craft, 5001).reason === 'busy', 'cannot double-mix');
assert(tick(craft, 5000 + CONFIG.feedMs - 1).length === 0, 'feed still cooking');
const ready = tick(craft, 5000 + CONFIG.feedMs);
assert(ready.some((event) => event.type === 'feed-ready'), 'feed ready event');
assert(craft.mill.ready, 'mill holds feed');
assert(tick(craft, 90000).every((event) => event.type !== 'feed-ready'), 'ready once');
const bag = interactMill(craft, 90000);
assert(bag.ok && bag.action === 'collected' && craft.inv.feed === 1, 'feed collected');
assert(!interactMill(craft, 90001).ok, 'no second feed without crops');

const coop = createInitialState();
coop.coins = CONFIG.buy.coop;
assert(buy(coop, 'coop').ok && coop.coop.owned && coop.coins === 0, 'buy coop');
assert(buy(coop, 'coop').reason === 'owned', 'one coop');
assert(interactCoop(coop, 0).reason === 'no-feed', 'coop needs feed');
coop.inv.feed = 1;
assert(interactCoop(coop, 0).action === 'fed', 'feed the chickens');
assert(coop.inv.feed === 0 && coop.coop.batchLeft === 3, 'batch started');
tick(coop, CONFIG.eggMs);
assert(coop.coop.eggsReady === 1 && coop.coop.batchLeft === 2, 'first egg');
tick(coop, CONFIG.eggMs * 3);
assert(coop.coop.eggsReady === 3 && coop.coop.batchLeft === 0, 'three eggs');
const eggs = interactCoop(coop, CONFIG.eggMs * 3);
assert(eggs.count === 3 && coop.inv.egg === 3, 'collect eggs');

const offline = createInitialState();
offline.coop.owned = true;
offline.inv.feed = 1;
interactCoop(offline, 0);
tick(offline, CONFIG.eggMs * 2);
assert(offline.coop.eggsReady === 2 && offline.coop.batchLeft === 1, 'catch-up two eggs');

const poor = createInitialState();
poor.coins = 3;
assert(buy(poor, 'wheatSeed').reason === 'no-coins' && poor.coins === 3, 'cannot afford seed');

const market = createInitialState();
market.inv.wheat = 3;
const sold = sell(market, 'wheat', 1);
assert(sold.ok && sold.coins === CONFIG.sell.wheat && market.inv.wheat === 2, 'sell one');
const rest = sell(market, 'wheat', 99);
assert(rest.count === 2 && market.inv.wheat === 0, 'sell all');
assert(!sell(market, 'wheat', 1).ok, 'nothing left');

const gift = createInitialState();
const coinsBefore = gift.coins;
const seedsBefore = gift.inv.wheatSeed;
assert(claimGift(gift).ok, 'claim gift');
assert(gift.coins === coinsBefore + CONFIG.gift.coins, 'gift coins');
assert(gift.inv.wheatSeed === seedsBefore + CONFIG.gift.wheatSeed, 'gift seeds');
assert(!claimGift(gift).ok, 'gift once');

const leveled = createInitialState();
const need = xpToNext(1);
const harvests = need / CONFIG.xp.wheat;
assert(Number.isInteger(harvests), 'wheat xp divides the first level');
for (let i = 0; i < harvests; i += 1) {
  plant(leveled, 0, i * 100);
  harvest(leveled, 0, i * 100 + CONFIG.wheatMs);
}
assert(leveled.level === 2 && leveled.xp === 0, 'level up');
assert(leveled.coins === CONFIG.start.coins + CONFIG.levelCoins, 'level coins');

const dirty = hydrate({
  v: 1,
  coins: -20,
  level: 80,
  inv: { wheat: 4, corn: -2 },
  plots: [{ crop: 'rice', plantedAt: 5 }, { crop: 'wheat', plantedAt: 80 }],
  coop: { owned: false, eggsReady: 9, batchLeft: 9 },
});
assert(dirty.coins === 0, 'coins clamp');
assert(dirty.inv.wheat === 4 && dirty.inv.corn === 0, 'inventory clamp');
assert(dirty.plots[0].crop === null, 'unknown crop dropped');
assert(dirty.plots[1].crop === 'wheat' && dirty.plots[1].plantedAt === 80, 'wheat plot kept');
assert(!dirty.coop.owned && dirty.coop.eggsReady === 0, 'unowned coop cleared');
assert(hydrate(null).level === 1, 'missing save is fresh');
assert(hydrate({ v: 9, coins: 100 }).coins === CONFIG.start.coins, 'unknown version ignored');
assert(hydrate('nope').plots.length === PLOT_COUNT, 'bad save ignored');

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`ok ${checks} checks`);
