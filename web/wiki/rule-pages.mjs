// 静态规则与机制页：把交互版里只在 #/… 里存在的规则页渲染成独立静态页（wiki/rule/）。
// 直接复用 wiki.js 里的页面函数，保证和交互版同一份文案；渲染后把 #/ 链接改到静态页、去掉交互表单和按钮。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, esc, cut, absUrl, KIND, layout, GITHUB_BLOB, withToc, hashSlug } from './static-shell.mjs';
import { buildMaps } from './static.mjs';
import { makeStaticRouter } from './static-links.mjs';
import { helpSlugs } from './help-pages.mjs';

// 组别仅用于索引页分组；顺序即索引顺序。
export const RULE_GROUPS = [
  { title: '武学与内功', slugs: ['neili', 'switchforce', 'absorb', 'zuoyou', 'qiankun', 'archery', 'weapon', 'special', 'exp', 'deep', 'invent', 'combine', 'breakup', 'reborn', 'meridian', 'pretend', 'scholar', 'paint', 'persuade', 'meditate'] },
  { title: '战斗、状态与恢复', slugs: ['status', 'jiali', 'heal', 'food', 'sleep', 'suit', 'attr', 'school', 'guard', 'guardcmd', 'aggro'] },
  { title: '物品、生活与买卖', slugs: ['medicine', 'muding', 'fishing', 'oddjobs', 'yaowang', 'beast', 'gem', 'trade', 'mine', 'weight', 'cap', 'steal', 'beg', 'poison'] },
  { title: '江湖事务与社交', slugs: ['shimen', 'escort', 'jj', 'arena', 'pk', 'casino', 'sale', 'org', 'league', 'swear', 'marry', 'team', 'hire', 'fame', 'weiwang', 'shen', 'vocation', 'services', 'title', 'level', 'daily', 'gift', 'tops', 'mall', 'vip', 'auto', 'chat', 'news'] },
  { title: '系统与工具', slugs: ['timecost', 'nature', 'settings', 'systems', 'panel', 'logout', 'errors', 'moves', 'effects', 'choose', 'mail', 'music', 'water', 'river', 'snow', 'inspect', 'famcmd'] },
];

// slug -> wiki.js 里的页面函数；route 和交互版一致
export const RULE_PAGES = {
  neili: 'neiliPage', switchforce: 'switchForcePage', absorb: 'absorbPage', zuoyou: 'zuoyouPage', qiankun: 'qiankunPage',
  archery: 'archeryPage', weapon: 'weaponPage', special: 'specialPage', exp: 'expPage', deep: 'deepPage', invent: 'inventPage',
  combine: 'combinePage', breakup: 'breakupPage', reborn: 'rebornPage', meridian: 'meridianPage', pretend: 'pretendPage',
  scholar: 'scholarPage', paint: 'paintPage', persuade: 'persuadePage', meditate: 'meditatePage', status: 'statusPage',
  jiali: 'jialiPage', heal: 'healPage', food: 'foodPage', sleep: 'sleepPage', suit: 'suitPage', attr: 'attrPage', school: 'schoolPage',
  guard: 'guardPage', guardcmd: 'guardCmdPage', aggro: 'aggroPage', medicine: 'medicinePage', muding: 'mudingPage',
  fishing: 'fishingPage', oddjobs: 'oddjobsPage', yaowang: 'yaowangPage', beast: 'beastPage', gem: 'gemPage', trade: 'tradePage',
  mine: 'minePage', weight: 'weightPage', cap: 'capPage', shimen: 'shimenPage', escort: 'escortPage', jj: 'jjPage', arena: 'arenaPage',
  pk: 'pkPage', casino: 'casinoPage', sale: 'salePage', org: 'orgPage', league: 'leaguePage', swear: 'swearPage', marry: 'marryPage',
  team: 'teamPage', hire: 'hirePage', fame: 'famePage', weiwang: 'weiwangPage', shen: 'shenPage', vocation: 'vocationPage',
  services: 'servicesPage', title: 'titlePage', level: 'levelPage', daily: 'dailyPage', gift: 'giftPage', tops: 'topsPage',
  mall: 'mallPage', vip: 'vipPage', auto: 'autoPage', timecost: 'timePage', nature: 'naturePage', settings: 'settingsPage',
  chat: 'chatPage', news: 'newsPage', systems: 'systemsPage', panel: 'panelPage', logout: 'logoutPage', errors: 'errorsPage',
  moves: 'movesPage', effects: 'effectsPage', choose: 'choosePage', mail: 'mailPage', music: 'musicPage', water: 'waterPage',
  river: 'riverPage', snow: 'snowPage', inspect: 'inspectPage', famcmd: 'famCmdPage', steal: 'stealPage', beg: 'begPage',
  poison: 'poisonPage',
};

// 复用 wiki.js 的渲染函数：在 Node 里用最小 DOM 桩跑一遍，取出页面函数。
let CACHE = null;
export function loadRenderers(extraNames = []) {
  if (CACHE && extraNames.every((n) => CACHE.fns[n])) return CACHE;
  const jsPath = new URL('./wiki.js', import.meta.url);
  const js = fs.readFileSync(jsPath, 'utf8');
  const marker = '\n  setup();';
  const cutAt = js.lastIndexOf(marker);
  if (cutAt < 0) throw new Error('wiki.js: setup() tail not found');
  const names = [...new Set([...Object.values(RULE_PAGES), ...extraNames])].filter((n) => new RegExp('function\\s+' + n + '\\s*\\(').test(js));
  const hook = '\n  globalThis.__RULE_FNS = { ' + names.map((n) => n + ':' + n).join(', ') + ' };\n' +
    '  globalThis.__RULE_SETD = function (x) { D = x; };\n';
  const mkEl = () => new Proxy({
    style: { setProperty() {}, removeProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    dataset: {}, addEventListener() {}, removeEventListener() {},
    querySelector: () => mkEl(), querySelectorAll: () => [],
    getAttribute: () => null, setAttribute() {}, closest: () => null, focus() {}, remove() {}, appendChild() {}, insertAdjacentHTML() {},
    textContent: '', innerHTML: '', hidden: true,
  }, { set(t, k, v) { t[k] = v; return true; } });
  const ctx = {
    console, URLSearchParams, setTimeout, clearTimeout, setInterval, clearInterval, Promise, JSON, Math, Date,
    encodeURIComponent, decodeURIComponent, Intl, Number, String, Array, Object, RegExp, Set, Map, parseInt, parseFloat, isNaN, Error, TypeError,
    window: { WIKI_GAMES: [], addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }), scrollTo() {} },
    location: { search: '?g=zjmud', hash: '', href: 'https://szluyu99.github.io/zjmud/wiki/?g=zjmud', reload() {} },
    navigator: { clipboard: null, userAgent: 'node' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { getElementById: () => mkEl(), querySelector: () => mkEl(), querySelectorAll: () => [], createElement: () => mkEl(), createDocumentFragment: () => mkEl(), addEventListener() {}, body: mkEl(), documentElement: mkEl(), head: mkEl() },
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    addEventListener() {}, removeEventListener() {},
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }),
  };
  ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(js.slice(0, cutAt) + hook + '\n})();\n', ctx, { timeout: 15000 });
  CACHE = { fns: ctx.__RULE_FNS, setD: ctx.__RULE_SETD };
  return CACHE;
}

const strip = (h) => String(h || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

export function linkSourceTokens(html, fileSet) {
  if (!fileSet || !fileSet.size) return html;
  return html.replace(/<code>([^<>]+)<\/code>/g, (m, raw) => {
    const t = raw.trim();
    if (!/\.(c|h)$/.test(t) || t.length > 100 || /[\s*]/.test(t)) return m;
    // code 里可能是带前导 / 的 mudlib 相对路径（/feature/x.c），也可能是不带斜杠的文件名（拿不准时不去猜）
    if (!t.startsWith('/') && !t.includes('/')) return m;
    const clean = t.replace(/^\/+/, '');
    if (!fileSet.has(clean)) return m;
    const href = GITHUB_BLOB + '/' + clean.split('/').map(encodeURIComponent).join('/');
    return '<code><a class="srclink" href="' + href + '" target="_blank" rel="noopener">' + raw + '</a></code>';
  });
}
export function renderRulePages(data, gameId, guideSlugs, opts = {}) {
  const { fns, setD } = loadRenderers();
  setD(data);
  const { maps } = buildMaps(data);
  const toolSet = new Set(opts.toolSlugs || []);
  const cmdSet = new Set(Object.values(data.cmd || {}).map((c) => c.id));
  const regionPages = new Set(Object.keys(data.regions || {}).filter((k) => (((data.regions || {})[k] || {}).rooms || []).some((f) => data.rooms[f])));
  const router = makeStaticRouter({ data, gameId, maps, guideSet: new Set(guideSlugs || []), ruleSet: new Set(Object.keys(RULE_PAGES)), toolSet, cmdSet, helpSlugMap: helpSlugs(data).map || {}, regionPages, slotPages: new Set(opts.slotKeys || []) });
  const out = {};
  for (const [slug, fn] of Object.entries(RULE_PAGES)) {
    const f = fns[fn];
    if (!f) throw new Error('rule page fn missing: ' + fn);
    let html;
    try { html = String(slug === 'meridian' ? f('') : f()); }
    catch (e) { throw new Error('rule page render failed: ' + slug + ' (' + fn + '): ' + e.message); }
    let title = '';
    html = html.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/, (m, t) => { title = strip(t); return '<h1>' + t + '</h1>'; });
    if (!title) title = slug;
    // 去掉交互用的表单和按钮（静态页没有脚本绑定）
    html = html.replace(/<form\b[^>]*>[\s\S]*?<\/form>/g, '').replace(/<button\b[^>]*>[\s\S]*?<\/button>/g, '');
    // 经脉页给每条经脉行加锚点：#/meridian/<名> 静态化后落到这一行
    if (slug === 'meridian') {
      for (const m of (data.mer || {}).mais || []) {
        const nm = String(m.name || '');
        html = html.replace('<tr><td><b>' + esc(nm) + '</b></td>', '<tr id="mer-' + hashSlug(nm, 'mer') + '"><td><b>' + esc(nm) + '</b></td>');
      }
    }
    // 把 #/ 链接改成静态页；没有静态等价页的保留到交互版，已不存在的实体只留文字
    html = html.replace(/<a\b([^>]*?)href="#\/([^"]*)"([^>]*)>([\s\S]*?)<\/a>/g, (m, pre, rest, post, inner) => {
      const seg0 = rest.split('?')[0].split('/');
      const kind0 = seg0[0];
      let key0 = seg0.slice(1).join('/');
      try { key0 = decodeURIComponent(key0); } catch {}
      if (['skill', 'npc', 'item', 'room', 'fam', 'pfm'].includes(kind0) && key0 && (!maps[kind0] || !maps[kind0][key0])) return inner;
      return m;
    });
    const rootRel = '../';
    html = html.replace(/href="#\/([^"]*)"/g, (m, rest) => {
      const target = router.resolve(rest);
      if (target && target.dead) return m;
      if (!target) return 'href="' + rootRel + '?g=' + gameId + '#/' + rest + '"';
      return 'href="' + rootRel + target + '"';
    });
    // 页面里偶尔还有不带 #/ 的站内锚点，统一去掉空 href="#"
    html = html.replace(/\shref="#"/g, '');
    // 源码路径 token 链回 GitHub（只有 mudlib 里确实存在的文件才加）
    html = linkSourceTokens(html, opts.files);
    html = withToc(html, 3);
    const desc = cut(strip(html).replace(title, '').trim(), 140);
    out[slug] = { title, desc, html };
  }
  return out;
}

export function writeRulePages(data, gameId, outDir, opts = {}) {
  const made = data.made || '';
  const pages = renderRulePages(data, gameId, opts.guideSlugs, { files: opts.files, toolSlugs: opts.toolSlugs, slotKeys: opts.slotKeys });
  const dir = path.join(outDir, 'wiki', 'rule');
  fs.mkdirSync(dir, { recursive: true });
  const started = Date.now();
  const urls = [], index = [], docs = [];
  const p = 'rule/index.html';
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  const link = (from, slug, text) => pages[slug] ? '<a href="' + rel(from, 'rule/' + slug + '.html') + '">' + esc(text || pages[slug].title) + '</a>' : esc(text || slug);
  const allSlugs = Object.keys(RULE_PAGES);
  for (const slug of allSlugs) {
    const pg = pages[slug];
    const pathIn = 'rule/' + slug + '.html';
    const i = allSlugs.indexOf(slug);
    const prev = i > 0 ? allSlugs[i - 1] : null, next = i < allSlugs.length - 1 ? allSlugs[i + 1] : null;
    const pager = '<nav class="pager" aria-label="相邻规则">' +
      (prev ? '<a href="' + prev + '.html" rel="prev">← ' + esc(pages[prev].title) + '</a>' : '<span></span>') + '<span class="sp"></span>' +
      (next ? '<a href="' + next + '.html" rel="next">' + esc(pages[next].title) + ' →</a>' : '<span></span>') + '</nav>';
    const body = '<article class="article">' + pg.html +
      '<p class="muted">相关：' + link(pathIn, 'index', '全部规则') + ' · <a href="' + rel(pathIn, 'prompts/index.html') + '">提示原文</a> · <a href="' + rel(pathIn, 'guide/index.html') + '">攻略</a> · <a href="' + rel(pathIn, 'health.html') + '">数据体检报告</a></p>' +
      pager + '<p class="go"><a class="btn" href="' + rel(pathIn, '?g=' + gameId + '#/' + slug) + '">在交互百科里打开这一页 →</a></p></article>';
    const ld = {
      '@context': 'https://schema.org', '@type': 'Article', headline: pg.title, description: pg.desc, url: absUrl(pathIn),
      datePublished: String(made).slice(0, 10), dateModified: String(made).slice(0, 10), inLanguage: 'zh-CN',
      author: { '@type': 'Organization', name: '书剑江湖百科' },
      publisher: { '@type': 'Organization', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
      isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
    };
    fs.writeFileSync(path.join(outDir, 'wiki', pathIn), layout({
      path: pathIn, gameId, title: pg.title, desc: pg.desc, made, ogType: 'article', published: String(made).slice(0, 10), updated: String(made).slice(0, 10),
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '规则与机制', to: 'rule/index.html' }, { name: pg.title }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(pathIn));
    index.push({ n: pg.title, k: '规则', p: pathIn, d: pg.desc });
    const text = cut(strip(pg.html), 4000);
    if (text) docs.push({ n: pg.title + ' · 规则与机制', k: '规则', p: pathIn, x: text });
  }
  // 规则索引页
  {
    const used = new Set();
    const groupsHtml = RULE_GROUPS.map((g) => {
      const list = g.slugs.filter((s) => pages[s]);
      list.forEach((s) => used.add(s));
      if (!list.length) return '';
      return '<h2>' + esc(g.title) + '</h2><div class="cards">' + list.map((s) => '<a class="card" href="' + s + '.html"><b>' + esc(pages[s].title) + '</b><span>' + esc(pages[s].desc) + '</span></a>').join('') + '</div>';
    }).join('');
    const rest = Object.keys(RULE_PAGES).filter((s) => !used.has(s));
    const restHtml = rest.length ? '<h2>其他规则</h2><div class="cards">' + rest.map((s) => '<a class="card" href="' + s + '.html"><b>' + esc(pages[s].title) + '</b><span>' + esc(pages[s].desc) + '</span></a>').join('') + '</div>' : '';
    const body = '<h1>规则与机制</h1><p class="lead">书剑江湖的玩法规则与数值机制：' + Object.keys(RULE_PAGES).length + ' 篇静态页，与交互版同源；按主题分组，每篇都能点进具体的武功、人物、物品和地点页。</p>' +
      '<div class="cards">' +
      '<a class="card" href="../prompts/index.html"><b>提示原文</b><span>' + ((data.prompts || []).length) + ' 条游戏内提示原文与源码出处</span></a>' +
      '<a class="card" href="../guide/index.html"><b>攻略与指南</b><span>按主题整理的新手指南、门派、武学、任务、物品和地图攻略</span></a>' +
      '<a class="card" href="../item/index.html"><b>物品获取全书</b><span>物品来源、商店、配方与秘籍读书表</span></a>' +
      '<a class="card" href="../talk/index.html"><b>NPC 对话全集</b><span>可问话 NPC 的全部问与答</span></a></div>' +
      groupsHtml + restHtml +
      '<p class="muted">每篇开头都列了源码出处；数值随版本变化时以游戏内为准。发现错误可<a href="../feedback.html">反馈</a>。</p>';
    const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '规则与机制 · 书剑江湖百科', description: '书剑江湖规则与机制静态索引。', url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(outDir, 'wiki', p), layout({
      path: p, gameId, title: '规则与机制', desc: '书剑江湖规则与机制：' + Object.keys(RULE_PAGES).length + ' 篇静态规则页索引。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '规则与机制' }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    index.unshift({ n: '规则与机制', k: '规则', p, d: Object.keys(RULE_PAGES).length + ' 篇玩法规则与数值机制' });
  }
  console.log('rule pages:', Object.keys(RULE_PAGES).length, 'in', Date.now() - started, 'ms');
  return { urls, index, docs };
}
