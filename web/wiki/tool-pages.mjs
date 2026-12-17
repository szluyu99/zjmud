// 静态工具与索引页：把交互版里只在 #/… 里的工具/索引页渲染成静态页（wiki/tool/）。
// 复用 wiki.js 的页面函数渲染，链接改到静态页，去掉交互表单和按钮；页内数据表仍保留。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, absUrl, KIND, layout, withToc } from './static-shell.mjs';
import { buildMaps } from './static.mjs';
import { buildAtlas } from './atlas.mjs';
import { loadRenderers, RULE_PAGES, linkSourceTokens } from './rule-pages.mjs';
import { helpSlugs } from './help-pages.mjs';

// slug -> wiki.js 页面函数；route 与交互版同名，方便从旧链接跳过来
export const TOOL_PAGES = {
  quick: 'quickPage', secret: 'secretPage', birth: 'birthPage', wuguan: 'wuguanPage', penalty: 'penaltyPage',
  today: 'todayPage', cities: 'citiesPage', places: 'placesPage', events: 'eventsPage', questmap: 'questMapPage',
  rank: 'rankPage', looks: 'looksPage', gossip: 'gossipPage', sameitems: 'sameItemsPage', samenpcs: 'sameNpcsPage',
  samerooms: 'sameRoomsPage', idclash: 'idClashPage', topics: 'topicsPage', npcvalue: 'npcValuePage', power: 'powerPage',
  verify: 'verifyPage', oldnew: 'oldNewPage', dead: 'deadPage', web: 'webPage', refresh: 'refreshPage', check: 'checkPage',
  stats: 'statsPage', slot: 'slotPage', combo: 'comboPage', economy: 'economyPage', make: 'makePage',
};

export const TOOL_GROUPS = [
  { title: '新手与指引', slugs: ['birth', 'wuguan', 'quick'] },
  { title: '地图与空间', slugs: ['places', 'cities', 'secret', 'looks', 'refresh', 'check'] },
  { title: '人物与江湖', slugs: ['gossip', 'power', 'rank', 'samenpcs', 'topics', 'npcvalue', 'penalty'] },
  { title: '任务与剧情', slugs: ['questmap', 'today', 'events', 'dead'] },
  { title: '物品与锻造', slugs: ['sameitems', 'samerooms', 'idclash', 'slot', 'combo', 'economy', 'make'] },
  { title: '数据与说明', slugs: ['stats', 'verify', 'oldnew', 'web'] },
];

const strip = (h) => String(h || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

export function renderToolPages(data, gameId, guideSlugs, opts = {}) {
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
  const cleanLinks = (html, selfPath) => {
    // wiki.js 有些字符串写成相对 wiki/ 根目录的链接（如 guide/room-entry.html、help/system%2Fbaowu、../zjmud/）；
    // 从 tool/ 出发要补一层；help 键里的 %2F 要还原成 help 页的 slug。
    html = html.replace(/href="([^"]+)"/g, (m, u) => {
      if (/^(https?:|mailto:|data:|#|\/)/.test(u)) return m;
      if (u.startsWith('help/')) {
        let k = u.slice(5);
        try { k = decodeURIComponent(k); } catch {}
        return 'href="../help/' + (helpSlugMap[k] || k.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase()) + '.html"';
      }
      if (/^(guide|rule|prompts|item|talk|fam|region|story|dungeon|training|tool|topic|help|updates|p|search\.html|feedback\.html|health\.html)\//.test(u)) {
        if (!u.startsWith('../')) return 'href="../' + u + '"';
      }
      if (u === '../zjmud/') return 'href="../../zjmud/"';
      return m;
    });
    const deadEntity = new Set();
    html = html.replace(/<a\b[^>]*href="#\/([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, (m, rest, inner) => {
      const seg0 = rest.split('?')[0].split('/');
      const kind0 = seg0[0];
      let key0 = seg0.slice(1).join('/');
      try { key0 = decodeURIComponent(key0); } catch {}
      if (['skill', 'npc', 'item', 'room', 'fam', 'pfm'].includes(kind0) && key0 && (!maps[kind0] || !maps[kind0][key0])) { deadEntity.add(m); return inner; }
      return m;
    });
    html = html.replace(/href="#\/([^"]*)"/g, (m, rest) => {
      if (deadEntity.has(m)) return m;
      const qAt = rest.indexOf('?');
      const pathPart = qAt >= 0 ? rest.slice(0, qAt) : rest;
      const query = qAt >= 0 ? rest.slice(qAt) : '';
      const seg = pathPart.split('/');
      const kind = seg[0];
      let key = seg.slice(1).join('/');
      try { key = decodeURIComponent(key); } catch {}
      if (['skill', 'npc', 'item', 'room', 'fam', 'pfm'].includes(kind) && maps[kind] && maps[kind][key]) {
        return 'href="../p/' + gameId + '/' + KIND[kind].dir + '/' + maps[kind][key] + '.html"';
      }
      if (kind === 'region' && key) return 'href="../region/' + encodeURIComponent(key) + '.html"';
      if (kind === 'atlas') {
        const ak = seg[1] || '';
        if (!ak || !atlasRegions[ak]) {
          return ak && data.regions && data.regions[ak] ? 'href="../region/' + encodeURIComponent(ak) + '.html"' : 'href="../p/' + gameId + '/list/rooms.html"';
        }
        return 'href="../?g=' + gameId + '#/' + rest + '"';
      }
      if (kind === 'place' && key) return 'href="place-' + encodeURIComponent(key) + '.html"';
      if (kind === 'rank') {
        const female = /(?:^|&)g=女性/.test(query);
        return 'href="' + (female ? 'rank-female.html' : 'rank.html') + '"';
      }
      if (toolSet.has(kind) && !key) return 'href="' + kind + '.html"';
      if (ruleSet.has(kind) && !key) return 'href="../rule/' + kind + '.html"';
      if (guideSet.has(kind) && !key) return 'href="../guide/' + kind + '.html"';
      if (kind === 'prompts') return 'href="../prompts/index.html"';
      if (kind === 'story') return 'href="../story/index.html"';
      if (kind === 'help' && key) return 'href="../help/' + (helpSlugMap[key] || key.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase()) + '.html"';
      // 交互版页面里写的相对路径（如 guide/room-entry.html、../zjmud/）是相对 wiki/ 根目录的，这里从 tool/ 出发要补一层
      if (/^(?:(?:guide|rule|prompts|item|talk|fam|region|story|dungeon|training|tool|topic|help|updates|p)\/|(?:search|feedback|health)\.html$)/.test(rest)) return 'href="../' + rest + '"';
      if (rest === '../zjmud/') return 'href="../../zjmud/"';
      // 相对 wiki/ 根目录的页面间链接（如 guide/room-entry.html）也放在 href 之外的场景；统一走下面
      return 'href="../?g=' + gameId + '#/' + rest + '"';
    });
    return html.replace(/\shref="#"/g, '');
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
    html = cleanLinks(html, slug);
    html = linkSourceTokens(html, opts.files);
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
      html = linkSourceTokens(html, opts.files);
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
    html = linkSourceTokens(html, opts.files);
    const desc = cut('哪一带有什么 · ' + nm + '：' + strip(html).replace(title, '').trim(), 140);
    out['place-' + key] = { title: nm + ' · 哪一带有什么', desc, html };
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
  const allSlugs = Object.keys(pages);
  for (const slug of allSlugs) {
    const pg = pages[slug];
    const pathIn = 'tool/' + slug + '.html';
    const i = allSlugs.indexOf(slug);
    const prev = i > 0 ? allSlugs[i - 1] : null, next = i < allSlugs.length - 1 ? allSlugs[i + 1] : null;
    const pager = '<nav class="pager" aria-label="相邻工具">' +
      (prev ? '<a href="' + prev + '.html" rel="prev">← ' + esc(pages[prev].title) + '</a>' : '<span></span>') + '<span class="sp"></span>' +
      (next ? '<a href="' + next + '.html" rel="next">' + esc(pages[next].title) + ' →</a>' : '<span></span>') + '</nav>';
    const inter = slug.startsWith('place-') ? 'place/' + encodeURIComponent(slug.slice(6)) : (slug === 'rank-female' ? 'rank?g=' + encodeURIComponent('女性') : slug);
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
