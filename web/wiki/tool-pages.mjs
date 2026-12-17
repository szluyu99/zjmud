// 静态工具与索引页：把交互版里只在 #/… 里的工具/索引页渲染成静态页（wiki/tool/）。
// 复用 wiki.js 的页面函数渲染，链接改到静态页，去掉交互表单和按钮；页内数据表仍保留。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, absUrl, KIND, layout, withToc } from './static-shell.mjs';
import { buildMaps } from './static.mjs';
import { buildAtlas } from './atlas.mjs';
import { loadRenderers, RULE_PAGES, linkSourceTokens } from './rule-pages.mjs';
import { helpSlugs } from './help-pages.mjs';
import { makeStaticRouter } from './static-links.mjs';
import { cmpPagesOf } from './cmp-pages.mjs';

// slug -> wiki.js 页面函数；route 与交互版同名，方便从旧链接跳过来
export const TOOL_PAGES = {
  quick: 'quickPage', secret: 'secretPage', birth: 'birthPage', wuguan: 'wuguanPage', penalty: 'penaltyPage',
  today: 'todayPage', cities: 'citiesPage', places: 'placesPage', events: 'eventsPage', questmap: 'questMapPage',
  rank: 'rankPage', looks: 'looksPage', gossip: 'gossipPage', sameitems: 'sameItemsPage', samenpcs: 'sameNpcsPage',
  samerooms: 'sameRoomsPage', idclash: 'idClashPage', topics: 'topicsPage', npcvalue: 'npcValuePage', power: 'powerPage',
  verify: 'verifyPage', oldnew: 'oldNewPage', dead: 'deadPage', web: 'webPage', refresh: 'refreshPage', check: 'checkPage',
  stats: 'statsPage', slot: 'slotPage', combo: 'comboPage', economy: 'economyPage', make: 'makePage',
  derive: 'derivePage', age: 'agePage', rules: 'rulesPage', gates: 'gatesPage', unlock: 'unlockPage', afk: 'afkPage',
  internal: 'internalPage', mentor: 'mentorPage', cheat: 'cheatPage', flower: 'flowerPage', audit: 'auditPage',
};

// 装备对比按部位／兵器类别的详情页（tool/slot-<key>.html）；key 与交互版 #/slot/<key> 一致，由数据动态算出
export const SLOT_LABEL = { cloth: '衣服', head: '头', boots: '鞋', hands: '手', armor: '护甲', waist: '腰', neck: '颈', finger: '戒指', pants: '裤', wrists: '腕', shield: '盾', surcoat: '披风', bandage: '绷带' };
export function slotNames(data) {
  const s = new Set();
  for (const i of Object.values(data.items || {})) {
    if (i.at && i.arm != null) s.add(i.at === 'feet' ? 'boots' : i.at);
    if (i.skt && i.dmg && (i.dmg[0] || i.dmg[1])) s.add('w:' + i.skt);
  }
  return [...s];
}

export const TOOL_GROUPS = [
  { title: '新手与指引', slugs: ['birth', 'wuguan', 'quick'] },
  { title: '地图与空间', slugs: ['places', 'cities', 'secret', 'looks', 'refresh', 'check'] },
  { title: '人物与江湖', slugs: ['gossip', 'power', 'rank', 'samenpcs', 'topics', 'npcvalue', 'penalty'] },
  { title: '任务与剧情', slugs: ['questmap', 'today', 'events', 'dead'] },
  { title: '物品与锻造', slugs: ['sameitems', 'samerooms', 'idclash', 'slot', 'combo', 'economy', 'make'] },
  { title: '规则与内容', slugs: ['rules', 'derive', 'age', 'gates', 'unlock', 'flower', 'mentor', 'cheat'] },
  { title: '管理与审计', slugs: ['afk', 'internal', 'audit'] },
  { title: '数据与说明', slugs: ['stats', 'verify', 'oldnew', 'web'] },
];

const strip = (h) => String(h || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

export function renderToolPages(data, gameId, guideSlugs, opts = {}) {
  const files = opts.files;
  const fnNames = [...new Set(Object.values(TOOL_PAGES))];
  const { fns, setD } = loadRenderers(fnNames);
  setD(data);
  const helpSlugMap = helpSlugs(data).map || {};
  const { maps } = buildMaps(data);
  const atlasRegions = (buildAtlas(data).regions) || {};
  const guideSet = new Set(guideSlugs || []);
  const ruleSet = new Set(Object.keys(RULE_PAGES));
  const toolSet = new Set(Object.keys(TOOL_PAGES));
  const out = {};
  const regionPages = new Set(Object.keys(data.regions || {}).filter((k) => (((data.regions || {})[k] || {}).rooms || []).some((f) => data.rooms[f])));
  const cmdSet = new Set(Object.values(data.cmd || {}).map((c) => c.id));
  const slotKeys = slotNames(data);
  const slotPages = new Set(slotKeys);
  const router = makeStaticRouter({ data, gameId, maps, guideSet, ruleSet, toolSet, cmdSet, helpSlugMap, atlasRegions, regionPages, slotPages, cmpPages: new Set(Object.keys(cmpPagesOf(data))) });
  // cleanLinks 返回 { html, dead: [...] }：没有静态等价页的交互链接保留成 ../?g=…#/…（不丢链接）；
  // 已不存在的实体（资料里没有这个 key）去掉链接只留文字，避免死链。
  const cleanLinks = (html, selfPath) => {
    const dead = [];
    // 1) 相对 wiki 根目录的路径补一层（从 tool/ 出发）
    html = html.replace(/href="([^"]+)"/g, (m, u) => {
      if (/^(https?:|mailto:|data:|#|\/|\.\.)/.test(u)) return m;
      if (/^(guide|rule|prompts|item|talk|fam|region|story|dungeon|training|tool|topic|help|updates|p)\//.test(u) || /^(search|feedback|health)\.html/.test(u)) return 'href="../' + u + '"';
      return m;
    });
    // 2) 记下不存在的实体链接，稍后去掉 <a> 只留文字
    html = html.replace(/<a\b([^>]*?)href="#\/([^"]*)"([^>]*)>([\s\S]*?)<\/a>/g, (m, pre, rest, post, inner) => {
      const seg0 = rest.split('?')[0].split('/');
      const kind0 = seg0[0];
      let key0 = seg0.slice(1).join('/');
      try { key0 = decodeURIComponent(key0); } catch {}
      if (['skill', 'npc', 'item', 'room', 'fam', 'pfm'].includes(kind0) && key0 && (!maps[kind0] || !maps[kind0][key0])) { dead.push(m); return inner; }
      return m;
    });
    html = router.rewriteHtml(html, 'tool/index.html');
    return html.replace(/\shref="#"/g, '');
  };
  // 静态页不允许 <a> 套 <a>（HTML 解析器会把内层 <a> 拆出来当兄弟节点，丢样式还破坏行结构）；
  // npcvalue 的 a.row 行里嵌了技能链接，这里把行容器降级为 div.row（保留整行链接样式，不再嵌套）
  const unnestRows = (html) => {
    let out = '', i = 0;
    const open = '<a class="row"';
    while (true) {
      const at = html.indexOf(open, i);
      if (at < 0) { out += html.slice(i); break; }
      out += html.slice(i, at);
      // 找到这一行的结束 </a>：按 <a / </a> 嵌套深度配对
      const gt = html.indexOf('>', at);
      let depth = 1, j = gt + 1;
      while (j < html.length && depth > 0) {
        const na = html.indexOf('<a', j), nc = html.indexOf('</a>', j);
        if (nc < 0) { depth = 0; break; }
        if (na >= 0 && na < nc) { depth++; j = na + 2; } else { depth--; j = nc + 4; }
      }
      let inner = html.slice(gt + 1, j - 4);
      const attrs = html.slice(at + open.length, gt);
      const hm = /\shref="([^"]*)"/.exec(attrs);
      // 整行不再包 <a>：把行里第一段的粗体名字做成链接，其余技能链接保持独立
      if (hm) inner = inner.replace(/<b>([\s\S]*?)<\/b>/, '<b><a href="' + hm[1] + '">$1</a></b>');
      out += '<div class="row">' + inner + '</div>';
      i = j;
    }
    return out;
  };
  const render = (slug, fn, args, opts = {}) => {
    const f = fns[fn];
    if (!f) throw new Error('tool page fn missing: ' + fn);
    let html;
    try { html = String(f(...(args || []))); }
    catch (e) { throw new Error('tool page render failed: ' + slug + ' (' + fn + '): ' + e.message); }
    let title = opts.title || '';
    html = html.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/, (m, t) => { if (!title) title = strip(t); return '<h1>' + t + '</h1>'; });
    if (!title) title = slug;
    html = html.replace(/<form\b[^>]*>[\s\S]*?<\/form>/g, '').replace(/<button\b[^>]*>[\s\S]*?<\/button>/g, '');
    if (slug === 'npcvalue') html = unnestRows(html);
    html = cleanLinks(html, slug);
    html = linkSourceTokens(html, files);
    html = withToc(html, 3);
    const desc = cut(strip(html).replace(title, '').trim(), 140);
    out[slug] = { title, desc: opts.desc || desc, html };
  };
  for (const [slug, fn] of Object.entries(TOOL_PAGES)) {
    if (slug === 'places') { render(slug, fn, []); continue; }
    if (slug === 'rank') { render(slug, fn, []); continue; }
    if (slug === 'npcvalue') { render(slug, fn, [999, '', '']); continue; }
    if (slug === 'slot') { render(slug, fn, ['']); continue; }
    if (slug === 'combo') { render(slug, fn, []); continue; }
    render(slug, fn, []);
  }
  // 名号（女性）
  if (fns.rankPage) {
    const html0 = (() => { try { return String(fns.rankPage('女性')); } catch (e) { return ''; } })();
    if (html0) {
      let html = html0.replace(/<form\b[^>]*>[\s\S]*?<\/form>/g, '').replace(/<button\b[^>]*>[\s\S]*?<\/button>/g, '');
      html = html.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/, (m, t) => '<h1>' + t + '</h1>');
      html = cleanLinks(html, 'rank-female');
      html = linkSourceTokens(html, files);
      html = withToc(html, 3);
      out['rank-female'] = { title: '名号（女性）', desc: '按正气/邪气档位和门派专属阶梯列出的女性角色名号；男性名号见<a href="rank.html">名号</a>。', html };
    }
  }
  // 哪一带有什么：56 片地图各自的详情页
  const scenes = data.scenes || {};
  for (const key of Object.keys(scenes)) {
    if (!scenes[key] || !scenes[key].rooms) continue;
    if (!fns.placesPage) break;
    let html;
    try { html = String(fns.placesPage(key)); } catch (e) { continue; }
    if (!html || /没有这个条目|没有这个页面/.test(html)) continue;
    const nm = ((data.regions || {})[key] || {}).name || key;
    let title = nm;
    html = html.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/, (m, t) => { title = strip(t); return '<h1>' + t + '</h1>'; });
    html = html.replace(/<form\b[^>]*>[\s\S]*?<\/form>/g, '').replace(/<button\b[^>]*>[\s\S]*?<\/button>/g, '');
    html = cleanLinks(html, 'place-' + key);
    html = linkSourceTokens(html, files);
    const desc = cut('哪一带有什么 · ' + nm + '：' + strip(html).replace(title, '').trim(), 140);
    out['place-' + key] = { title: nm + ' · 哪一带有什么', desc, html };
  }
  // 装备对比：每个部位／兵器类别单独一页（tool/slot-<key>.html），表格是静态的完整名单（第一排序）
  const slotName = (k) => k.startsWith('w:') ? ((data.skills[k.slice(2)] || {}).name || k.slice(2)) : (SLOT_LABEL[k] || k);
  if (fns.slotPage) for (const key of slotKeys) {
    let html0;
    try { html0 = String(fns.slotPage(key)); } catch (e) { continue; }
    if (!html0) continue;
    let html = html0.replace(/<form\b[^>]*>[\s\S]*?<\/form>/g, '').replace(/<button\b[^>]*>[\s\S]*?<\/button>/g, '');
    const label = slotName(key);
    let title = '装备对比：' + label;
    html = html.replace(/<h2[^>]*>[\s\S]*?<\/h2>/, () => '<h1>' + esc(title) + '</h1>');
    html = cleanLinks(html, 'slot-' + key.replace(/[^a-z0-9]+/g, '-'));
    html = linkSourceTokens(html, files);
    html = withToc(html, 3);
    const desc = cut('装备对比 · ' + label + '：' + strip(html).replace(title, '').trim(), 140);
    out['slot-' + key.replace(/[^a-z0-9]+/g, '-')] = { title, desc, html };
  }
  return out;
}

export function writeToolPages(data, gameId, outDir, opts = {}) {
  const made = data.made || '';
  const pages = renderToolPages(data, gameId, opts.guideSlugs, { files: opts.files });
  const dir = path.join(outDir, 'wiki', 'tool');
  fs.mkdirSync(dir, { recursive: true });
  const started = Date.now();
  const urls = [], index = [], docs = [];
  const p = 'tool/index.html';
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  const allSlugs = Object.keys(pages).sort();
  for (const slug of allSlugs) {
    const pg = pages[slug];
    const pathIn = 'tool/' + slug + '.html';
    const i = allSlugs.indexOf(slug);
    const prev = i > 0 ? allSlugs[i - 1] : null, next = i < allSlugs.length - 1 ? allSlugs[i + 1] : null;
    const pager = '<nav class="pager" aria-label="相邻工具">' +
      (prev ? '<a href="' + prev + '.html" rel="prev">← ' + esc(pages[prev].title) + '</a>' : '<span></span>') + '<span class="sp"></span>' +
      (next ? '<a href="' + next + '.html" rel="next">' + esc(pages[next].title) + ' →</a>' : '<span></span>') + '</nav>';
    const inter = slug.startsWith('place-') ? 'place/' + encodeURIComponent(slug.slice(6))
      : slug.startsWith('slot-') ? 'slot/' + slug.slice(5).replace(/^w-/, 'w:') + ''
      : (slug === 'rank-female' ? 'rank?g=' + encodeURIComponent('女性') : slug);
    const body = '<article class="article">' + pg.html +
      '<p class="muted">相关：<a href="index.html">全部工具</a> · <a href="' + rel(pathIn, 'rule/index.html') + '">规则与机制</a> · <a href="' + rel(pathIn, 'prompts/index.html') + '">提示原文</a> · <a href="' + rel(pathIn, 'guide/index.html') + '">攻略</a></p>' +
      pager + '<p class="go"><a class="btn" href="' + rel(pathIn, '?g=' + gameId + '#/' + inter) + '">在交互百科里打开这一页 →</a></p></article>';
    const ld = {
      '@context': 'https://schema.org', '@type': 'Article', headline: pg.title, description: strip(pg.desc).slice(0, 200), url: absUrl(pathIn),
      datePublished: String(made).slice(0, 10), dateModified: String(made).slice(0, 10), inLanguage: 'zh-CN',
      author: { '@type': 'Organization', name: '书剑江湖百科' },
      publisher: { '@type': 'Organization', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
      isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
    };
    fs.writeFileSync(path.join(outDir, 'wiki', pathIn), layout({
      path: pathIn, gameId, title: pg.title, desc: cut(pg.desc, 150), made, ogType: 'article', published: String(made).slice(0, 10), updated: String(made).slice(0, 10),
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '工具与索引', to: 'tool/index.html' }, { name: pg.title }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(pathIn));
    index.push({ n: pg.title, k: '工具', p: pathIn, d: pg.desc });
    const text = cut(strip(pg.html), 4000);
    if (text) docs.push({ n: pg.title + ' · 工具与索引', k: '工具', p: pathIn, x: text });
  }
  // 工具索引页
  {
    const used = new Set();
    const groupsHtml = TOOL_GROUPS.map((g) => {
      const list = g.slugs.filter((s) => pages[s]);
      list.forEach((s) => used.add(s));
      if (!list.length) return '';
      return '<h2>' + esc(g.title) + '</h2><div class="cards">' + list.map((s) => '<a class="card" href="' + s + '.html"><b>' + esc(pages[s].title) + '</b><span>' + esc(strip(pages[s].desc)) + '</span></a>').join('') + '</div>';
    }).join('');
    const rest = Object.keys(pages).filter((s) => !used.has(s));
    const restHtml = rest.length ? '<h2>其他</h2><div class="cards">' + rest.map((s) => '<a class="card" href="' + s + '.html"><b>' + esc(pages[s].title) + '</b><span>' + esc(strip(pages[s].desc)) + '</span></a>').join('') + '</div>' : '';
    const body = '<h1>工具与索引</h1><p class="lead">书剑江湖的静态工具与索引页：' + allSlugs.length + ' 篇，与交互版同源；表格和链接都是静态内容，无需脚本。</p>' +
      groupsHtml + restHtml +
      '<p class="muted">这些页面来自交互版同名的路由；交互版可筛选/排序，静态页展示默认全景。发现错误可<a href="../feedback.html">反馈</a>。</p>';
    const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '工具与索引 · 书剑江湖百科', description: '书剑江湖工具与索引静态页。', url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(outDir, 'wiki', p), layout({
      path: p, gameId, title: '工具与索引', desc: '书剑江湖工具与索引：' + allSlugs.length + ' 篇静态工具/索引页。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '工具与索引' }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    index.unshift({ n: '工具与索引', k: '工具', p, d: allSlugs.length + ' 篇静态工具与索引页' });
  }
  console.log('tool pages:', allSlugs.length, 'in', Date.now() - started, 'ms');
  return { urls, index, docs };
}
