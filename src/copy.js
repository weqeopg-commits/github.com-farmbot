const digits = new Intl.NumberFormat('ar-EG-u-nu-arab', { maximumFractionDigits: 0 });

export function ar(n) {
  return digits.format(Math.round(Number(n) || 0));
}

export const copy = {
  farmer: 'سامر',
  welcome: {
    id: 'welcome',
    text: 'أهلًا، أنا سامر. هذا حقل سنابل. ازرع القمح والذرة، وعندما يصير عندك الاثنان نصنع علف الدجاج.',
    cta: 'هيا نزرع',
  },
  ingredients: {
    id: 'ingredients',
    text: 'عندنا المكونات! القمح والذرة يكفيان لخلطة علف الدجاج. الخلاط بجانب الحظيرة، اضغطه لنبدأ.',
    cta: 'إلى الخلاط',
    focus: 'mill',
  },
  feedOwned: {
    id: 'feed-owned',
    text: 'العلف نضج في الخلاط. خذه، ثم اضغط الحظيرة لتقديمه للدجاج.',
    cta: 'خذ العلف',
    action: 'collect-feed',
    focus: 'mill',
  },
  feedBuy: {
    id: 'feed-buy',
    text: 'العلف نضج في الخلاط. خذه، واشترِ الحظيرة من الدكان حتى نقدّمه للدجاج.',
    cta: 'خذ العلف',
    action: 'collect-feed',
    focus: 'mill',
  },
  coop: {
    id: 'coop',
    text: 'الحظيرة صارت لنا. إذا كان العلف في حقيبتك، اضغط الحظيرة وسيبدأ الدجاج بالبيض.',
    cta: 'تمام',
    focus: 'coop',
  },
  egg: {
    id: 'egg',
    text: 'الدجاج باض! اضغط الحظيرة لجمع البيض، ويمكنك بيعه من الدكان.',
    cta: 'حلو',
    focus: 'coop',
  },
  help: {
    id: 'help',
    text: 'اختر بذور القمح أو الذرة، ثم اضغط أرضًا فارغة. بعد ثوانٍ اضغط المحصول الناضج. اصنع العلف من قمحين وذرة واحدة، وقدّمه للحظيرة.',
    cta: 'فهمت',
  },
};

export function reasonText(reason, extra = {}) {
  switch (reason) {
    case 'no-seed':
      return extra.crop === 'corn'
        ? 'نفدت بذور الذرة. الدكان يبيع المزيد.'
        : 'نفدت بذور القمح. الدكان يبيع المزيد.';
    case 'no-tool':
      return 'اختر بذور القمح أو الذرة أولًا.';
    case 'not-empty':
      return 'هذه الأرض مزروعة.';
    case 'not-ready':
      return `لم ينضج بعد. تبقّى ${ar(Math.max(1, Math.ceil((extra.ms || 0) / 1000)))} ث.`;
    case 'no-coins':
      return 'عملاتك لا تكفي.';
    case 'no-goods':
      return 'لا يوجد ما تبيعه.';
    case 'no-coop':
      return 'الحظيرة ليست لك بعد. اشترِها من الدكان.';
    case 'no-feed':
      return 'الدجاج يحتاج علفًا. اصنعه في الخلاط من قمح وذرة.';
    case 'busy':
      return `الخلاط يعمل. تبقّى ${ar(Math.max(1, Math.ceil((extra.ms || 0) / 1000)))} ث.`;
    case 'no-ingredients':
      return 'يلزمك ٢ قمح و ١ ذرة لصنع العلف.';
    case 'waiting-egg':
      return `البيضة لم تجهز. تبقّى ${ar(Math.max(1, Math.ceil((extra.ms || 0) / 1000)))} ث.`;
    case 'owned':
      return 'الحظيرة عندك بالفعل.';
    case 'no-eggs':
      return 'لا يوجد بيض للجمع الآن.';
    default:
      return 'جرّب مرة أخرى.';
  }
}

export const itemName = {
  wheatSeed: 'بذور قمح',
  cornSeed: 'بذور ذرة',
  wheat: 'قمح',
  corn: 'ذرة',
  egg: 'بيض',
  feed: 'علف دجاج',
  coop: 'حظيرة الدجاج',
};
