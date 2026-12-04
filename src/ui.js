import { CONFIG, xpProgress } from './logic.js';
import { ar, copy, itemName } from './copy.js';

const ICONS = {
  wheat: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 28V10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M16 20c-6-1-8-6-8-10 5 1 8 5 8 10z" fill="#F6C445"/><path d="M16 16c6-1 8-6 8-10-5 1-8 5-8 10z" fill="#E7B43A"/><path d="M16 24c-5 0-7-4-7-7 4 1 7 3 7 7z" fill="#7BC67E"/></svg>',
  corn: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 28V8" stroke="#217A38" stroke-width="3" stroke-linecap="round"/><ellipse cx="16" cy="14" rx="5" ry="8" fill="#F6D34D"/><path d="M10 20c2 4 10 4 12 0-4 1-8 1-12 0z" fill="#2F9A45"/></svg>',
  egg: '<svg viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="16" cy="18" rx="8" ry="10" fill="#F4D7A2" stroke="#C48A4A" stroke-width="2"/><ellipse cx="13" cy="15" rx="2" ry="3" fill="#FFF8EC"/></svg>',
  feed: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="8" y="10" width="16" height="16" rx="3" fill="#E6B54A" stroke="#A56B32" stroke-width="2"/><path d="M8 14h16" stroke="#C4473A" stroke-width="3"/><path d="M16 6v6" stroke="#A56B32" stroke-width="2"/></svg>',
  seed: '<svg viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="16" cy="18" rx="6" ry="8" fill="#C49255"/><path d="M16 18c2-6 6-8 8-10-4 2-8 6-8 10z" fill="#3EAE4A"/></svg>',
};

const PORTRAIT = `
<svg viewBox="0 0 80 80" aria-hidden="true">
  <circle cx="40" cy="40" r="38" fill="#FFE7C2"/>
  <path d="M6 78 Q40 56 74 78 V80 H6 Z" fill="#2BB3A3"/>
  <rect x="33" y="50" width="14" height="12" rx="6" fill="#F3C7A2"/>
  <circle cx="40" cy="36" r="18" fill="#F6C9A4"/>
  <ellipse cx="22" cy="38" rx="3.2" ry="4.6" fill="#E8B48E"/>
  <ellipse cx="58" cy="38" rx="3.2" ry="4.6" fill="#E8B48E"/>
  <path d="M22 34 Q24 16 40 16 Q56 16 58 34 Q50 24 40 24 Q30 24 22 34" fill="#2C241C"/>
  <ellipse cx="33" cy="38" rx="2.2" ry="2.6" fill="#2C241C"/>
  <ellipse cx="47" cy="38" rx="2.2" ry="2.6" fill="#2C241C"/>
  <circle cx="33.8" cy="37.2" r="0.7" fill="#fff"/>
  <circle cx="47.8" cy="37.2" r="0.7" fill="#fff"/>
  <path d="M29 33 Q33 31 37 33" stroke="#2C241C" fill="none" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M43 33 Q47 31 51 33" stroke="#2C241C" fill="none" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M34 46 Q40 51 46 46" stroke="#C46B52" fill="none" stroke-width="1.6" stroke-linecap="round"/>
  <ellipse cx="28" cy="44" rx="3" ry="1.6" fill="#F2A48A" opacity="0.75"/>
  <ellipse cx="52" cy="44" rx="3" ry="1.6" fill="#F2A48A" opacity="0.75"/>
</svg>`;

export function createUi(handlers) {
  const shop = document.querySelector('#shop');
  const dialogue = document.querySelector('#dialogue');
  const dlgText = document.querySelector('#dlg-text');
  const dlgNext = document.querySelector('#dlg-next');
  const dlgName = document.querySelector('#dlg-name');
  const toasts = document.querySelector('#toasts');
  const queue = [];
  let current = null;

  document.querySelector('#portrait').innerHTML = PORTRAIT;
  dlgName.textContent = copy.farmer;

  document.querySelector('#tool-wheat').addEventListener('click', () => handlers.onTool('wheat'));
  document.querySelector('#tool-corn').addEventListener('click', () => handlers.onTool('corn'));
  document.querySelector('#shop-open').addEventListener('click', () => openShop());
  document.querySelector('#mute').addEventListener('click', () => handlers.onMute());
  document.querySelector('#help').addEventListener('click', () => say(copy.help));
  dlgNext.addEventListener('click', () => {
    const line = current;
    current = null;
    hideDialogue();
    handlers.onCta(line);
    pump();
  });
  shop.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-act]');
    if (!btn) {
      if (event.target === shop) shop.close();
      return;
    }
    const { act, item } = btn.dataset;
    if (act === 'buy') handlers.onBuy(item);
    else if (act === 'sell') handlers.onSell(item, 1);
    else if (act === 'sell-all') handlers.onSell(item, 99);
    else if (act === 'close') shop.close();
    else if (act === 'reset') {
      if (btn.dataset.step !== '2') {
        btn.dataset.step = '2';
        btn.textContent = 'تأكيد المسح';
        return;
      }
      handlers.onReset();
    }
  });
  shop.addEventListener('close', () => handlers.onShopClose());

  function openShop() {
    if (typeof shop.showModal === 'function' && !shop.open) shop.showModal();
    handlers.onShopOpen();
  }

  function say(line) {
    if (line.id === 'help' && (current?.id === 'help' || queue.some((item) => item.id === 'help'))) return;
    queue.push(line);
    pump();
  }

  function pump() {
    if (current || queue.length === 0) return;
    current = queue.shift();
    dlgText.textContent = current.text;
    dlgNext.textContent = current.cta;
    dialogue.hidden = false;
    if (current.focus) handlers.onFocus(current.focus);
  }

  function hideDialogue() {
    dialogue.hidden = true;
  }

  function clearDialogue() {
    queue.length = 0;
    current = null;
    hideDialogue();
  }

  function toast(text) {
    toasts.replaceChildren();
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    toasts.appendChild(el);
    setTimeout(() => {
      if (el.isConnected) el.remove();
    }, 2200);
  }

  function sync(state) {
    const progress = xpProgress(state);
    document.querySelector('#level-num').textContent = ar(state.level);
    document.querySelector('#level-label').textContent = `المستوى ${ar(state.level)}`;
    const xp = document.querySelector('#xp-fill');
    xp.style.width = `${Math.max(0, Math.min(1, progress.ratio)) * 100}%`;
    document.querySelector('#xp-track').title = `${ar(progress.into)} / ${ar(progress.need)} خبرة`;
    const coins = document.querySelector('#coin-count');
    const nextCoins = ar(state.coins);
    if (coins.textContent !== nextCoins) {
      coins.textContent = nextCoins;
      const pill = document.querySelector('#coin-pill');
      pill.classList.remove('pop');
      void pill.offsetWidth;
      pill.classList.add('pop');
    }
    document.querySelector('#wheat-seed-count').textContent = ar(state.inv.wheatSeed);
    document.querySelector('#corn-seed-count').textContent = ar(state.inv.cornSeed);
    document.querySelector('#tool-wheat').setAttribute('aria-pressed', String(state.tool === 'wheat'));
    document.querySelector('#tool-corn').setAttribute('aria-pressed', String(state.tool === 'corn'));
    document.querySelector('#mute').classList.toggle('muted', state.muted);
    document.querySelector('#mute').setAttribute('aria-pressed', String(state.muted));
    document.querySelector('#mute').setAttribute('aria-label', state.muted ? 'تشغيل الصوت' : 'كتم الصوت');

    const bag = document.querySelector('#bag');
    const rows = [
      ['wheat', 'قمح', state.inv.wheat],
      ['corn', 'ذرة', state.inv.corn],
      ['egg', 'بيض', state.inv.egg],
      ['feed', 'علف', state.inv.feed],
    ];
    bag.innerHTML = rows.map(([key, label, count]) => (
      `<span class="chip" title="${itemName[key]}"><span class="ic">${ICONS[key]}</span><span>${label}</span><b>${ar(count)}</b></span>`
    )).join('');

    if (shop.open) renderShop(state);
  }

  function renderShop(state) {
    const buySeeds = ['wheatSeed', 'cornSeed'].map((key) => itemRow({
      icon: ICONS.seed,
      name: itemName[key],
      meta: `${ar(CONFIG.buy[key])} عملة`,
      action: `<button type="button" data-act="buy" data-item="${key}" ${state.coins < CONFIG.buy[key] ? 'disabled' : ''}>اشترِ</button>`,
    })).join('');
    const coopDisabled = state.coop.owned || state.coins < CONFIG.buy.coop;
    const coopLabel = state.coop.owned ? 'مملوكة' : 'اشترِ';
    const coopRow = itemRow({
      icon: ICONS.egg,
      name: itemName.coop,
      meta: state.coop.owned ? 'في الحقل' : `${ar(CONFIG.buy.coop)} عملة`,
      action: `<button type="button" data-act="buy" data-item="coop" ${coopDisabled ? 'disabled' : ''}>${coopLabel}</button>`,
    });
    const sellRows = ['wheat', 'corn', 'egg', 'feed'].map((key) => itemRow({
      icon: ICONS[key === 'feed' ? 'feed' : key],
      name: itemName[key],
      meta: `عندك ${ar(state.inv[key])} · السعر ${ar(CONFIG.sell[key])}`,
      action: `<button type="button" data-act="sell" data-item="${key}" ${state.inv[key] <= 0 ? 'disabled' : ''}>بِع</button>
               <button type="button" data-act="sell-all" data-item="${key}" ${state.inv[key] <= 0 ? 'disabled' : ''}>الكل</button>`,
    })).join('');

    shop.innerHTML = `
      <div class="panel">
        <header class="shop-head">
          <h2 id="shop-title">الدكان</h2>
          <button type="button" data-act="close" class="ghost">إغلاق</button>
        </header>
        <p class="recipe">خلطة العلف: ٢ قمح + ١ ذرة. تُصنع في الخلاط على الحقل، ثم تُقدَّم للحظيرة. بيع العلف والبيض يدرّ عملات أكثر من بيع القمح والذرة وحدهما.</p>
        <h3>شراء</h3>
        <div class="items">${buySeeds}${coopRow}</div>
        <h3>بيع</h3>
        <div class="items">${sellRows}</div>
        <footer class="shop-foot">
          <button type="button" data-act="reset" class="danger">مسح التقدم</button>
        </footer>
      </div>`;
  }

  return {
    sync,
    toast,
    say,
    openShop,
    clearDialogue,
    dialogueOpen: () => Boolean(current),
    shopOpen: () => shop.open,
  };
}

function itemRow({ icon, name, meta, action }) {
  return `<div class="item"><span class="ic">${icon}</span><span class="item-copy"><b>${name}</b><small>${meta}</small></span><span class="item-actions">${action}</span></div>`;
}
