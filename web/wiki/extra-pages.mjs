// 静态站补充页：任务规划（plan/）、任务向导（ask/）、战斗数值计算器（calc.html）、
// 开放数据说明（data.html）、关于（about.html）、全部页面（all.html）、版本变化（changes.html）和 CSV 导出。
// 复用 wiki.js 的页面函数渲染，去掉交互表单和按钮，链接改到静态页。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, absUrl, layout, KIND, withToc } from './static-shell.mjs';
import { buildMaps } from './static.mjs';
import { makeStaticRouter } from './static-links.mjs';
import { loadRenderers } from './rule-pages.mjs';
import { helpSlugs } from './help-pages.mjs';
import { cmpPagesOf } from './cmp-pages.mjs';
import { planNamesOf, planSlugMap } from './plan-ask.mjs';
import { askTopicsOf, askSlugMap } from './ask-pages.mjs';

const strip = (h) => String(h || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

const csvCell = (c) => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"';
const csvOf = (rows) => '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

export function calcDataOf(data, gameId, maps) {
  const actSkills = [];
  for (const [id, sk] of Object.entries(data.skills || {})) {
    const acts = ((sk.st || {}).act) || [];
    if (!acts.length) continue;
    actSkills.push([id, sk.name || id, acts.map((a) => [a.n || '', a.damage == null ? null : a.damage, a.attack == null ? null : a.attack, a.dodge == null ? null : a.dodge, a.parry == null ? null : a.parry])]);
  }
  actSkills.sort((a, b) => String(a[1]).localeCompare(String(b[1]), 'zh'));
  const pfms = [];
  for (const [k, sk] of Object.entries(data.skills || {})) for (const p of sk.pfm || []) if (p.dmg) pfms.push({ k, sk, p });
  pfms.sort((a, b) => a.sk.name.localeCompare(b.sk.name, 'zh') || a.p.name.localeCompare(b.p.name, 'zh'));
  const exOf = (n) => (typeof n.exp === 'number' ? n.exp : Array.isArray(n.expRange) && n.expRange.length ? (n.expRange[0] + n.expRange[n.expRange.length - 1]) / 2 : 0);
  const qiOf = (n) => (typeof n.qi === 'number' ? n.qi : Array.isArray(n.qiRange) && n.qiRange.length ? (n.qiRange[0] + n.qiRange[n.qiRange.length - 1]) / 2 : 0);
  const DEF_ONLY = new Set(['dodge', 'parry', 'force', 'literate', 'move', 'medical', 'medicine', 'poison']);
  const npcs = [];
  for (const [f, n] of Object.entries(data.npcs || {})) {
    if (!n || !n.sk || !Object.keys(n.sk).length || !(exOf(n) > 0)) continue;
    const attr = n.attr || {};
    const nStr = attr.str > 0 ? attr.str : 30, nDex = attr.dex > 0 ? attr.dex : 30;
    let nAtkLv = 0;
    for (const [id, v] of Object.entries(n.sk || {})) {
      if (DEF_ONLY.has(id)) continue;
      const s = data.skills[id], en = (s && s.enable) || [];
      if (s && s.type && s.type !== 'martial') continue;
      if (en.length && en.every((e) => ['dodge', 'parry', 'force', 'literate'].includes(e))) continue;
      if (v > nAtkLv) nAtkLv = v;
    }
    let nWd = (n.tmp && n.tmp.dmg) || 0, nArm = (n.tmp && n.tmp.arm) || 0;
    for (const it of n.inv || []) {
      const x = data.items[it];
      if (!x) continue;
      if (x.dmg) nWd = Math.max(nWd, +x.dmg[0] || 0, +x.dmg[1] || 0);
      if (x.arm) nArm = Math.max(nArm, +x.arm || 0);
    }
    npcs.push([f, n.name || f, Math.round(exOf(n)), Math.round(qiOf(n)), nStr, nDex, nAtkLv || 0, (n.sk && n.sk.dodge) || 0, (n.sk && n.sk.parry) || 0, nWd, nArm, 'p/' + gameId + '/npc/' + maps.npc[f] + '.html']);
  }
  npcs.sort((a, b) => b[2] - a[2] || String(a[1]).localeCompare(String(b[1]), 'zh'));
  return {
    jialiDiv: (data.limits && data.limits.jiali && data.limits.jiali.normalDiv) || 300,
    act: actSkills,
    pfm: pfms.map((x) => [x.sk.name, x.p.name, x.p.dmg || '']),
    npc: npcs,
  };
}

export function writeDataPage(data, gameId, wdir, S) {
  const made = data.made || '';
  const p = 'data.html';
  const size = (n) => !n ? '' : n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  if (!S || !S.files) {
    fs.writeFileSync(path.join(wdir, p), layout({ path: p, gameId, title: '开放数据', desc: '书剑江湖百科开放数据文件与字段说明。', made, crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '开放数据' }], body: '<h1>开放数据</h1><p class="muted">schema.json 未生成。</p>', jsonLd: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: '开放数据 · 书剑江湖百科', description: '书剑江湖百科开放数据说明与文件清单。', url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } }] }));
    return;
  }
  const games = (S.games || []).map((g) => '<tr><td><code>' + esc(g.id) + '</code></td><td>' + esc(g.title) + '</td><td class="n">' + (g.counts ? [g.counts.rooms + ' 房间', g.counts.npcs + ' 人物', g.counts.items + ' 物品', g.counts.skills + ' 武功'].join(' / ') : '') + '</td></tr>').join('');
  const files = Object.entries(S.files).map(([, v]) => '<tr><td><a href="' + esc(v.example) + '"><code>' + esc(v.example) + '</code></a></td><td>' + esc(v.what) + '</td><td class="n">' + size(v.bytes) + '</td></tr>').join('');
  const lds = Object.entries(S.deepLinks || {}).filter(([k]) => k !== 'page').map(([, v]) => '<tr><td><code>' + esc(v.example) + '</code></td><td>' + esc(v.key) + '</td></tr>').join('');
  const ents = Object.entries(S.entities || {}).map(([k, v]) => '<h2>' + esc(({ skills: '武功', npcs: '人物', items: '物品', rooms: '房间', prompts: '提示原文' }[k] || k) + '：' + v.what) + '</h2>' +
    '<div class="tw"><table class="verify"><thead><tr><th>字段</th><th>含义</th></tr></thead><tbody>' +
    Object.entries(v.fields).map(([f, d]) => '<tr><td><code>' + esc(f) + '</code></td><td>' + esc(d) + '</td></tr>').join('') + '</tbody></table></div>').join('');
  const csvRows = [['items.csv', '物品表', '名称、文件、价值、重量、伤害、防御、谁在卖、地上有、随机刷出、随机产出、随机给、名字随机、掉落于'],
    ['skills.csv', '武功表', '名称、编号、种类、能当、绝招数、师父数'],
    ['rooms.csv', '地点表', '名称、文件、区域、出口数、户外、有商店、随机产出物品数、随机刷新人物数、随机刷出物品数'],
    ['npcs.csv', '人物表', '名称、文件、门派、位置、经验、气血、内力、收徒、卖货数、掉落数']]
    .map(([f, n, c]) => '<tr><td><a href="' + f + '"><code>' + f + '</code></a></td><td>' + n + '</td><td>' + c + '</td></tr>').join('');
  const csvNote = S.custom ? '<h2>静态站专有文件</h2><div class="tw"><table class="verify"><thead><tr><th>文件</th><th>内容</th><th class="n">大小</th></tr></thead><tbody>' + S.custom.map((v) => '<tr><td><a href="' + esc(v.example) + '"><code>' + esc(v.example) + '</code></a></td><td>' + esc(v.what) + '</td><td class="n">' + size(v.bytes) + '</td></tr>').join('') + '</tbody></table></div>' : '';
  const body = '<h1>开放数据</h1>' +
    '<p class="lead">整站数据都是静态 JSON 和 CSV，没有鉴权，GitHub Pages 带 <code>Access-Control-Allow-Origin: *</code>，别人可以直接拿去写工具。字段只增不改：以后可能加新字段，但不会给已有字段改名或换类型。</p>' +
    '<h2>整份数据与分片文件</h2><div class="tw"><table class="verify"><thead><tr><th>文件</th><th>内容</th><th class="n">大小</th></tr></thead><tbody>' + files + '</tbody></table></div>' +
    '<p class="muted">文件名里的 <code>{game}</code> 换成下面的游戏 id；大小是 ' + esc((S.games && S.games[0] && S.games[0].id) || '') + ' 这一份的。</p>' +
    csvNote +
    '<h2>CSV 导出</h2><div class="tw"><table class="verify"><thead><tr><th>文件</th><th>表</th><th>列</th></tr></thead><tbody>' + csvRows + '</tbody></table></div>' +
    '<p class="muted">CSV 带 BOM，Excel 直接打开不乱码；随机刷出、随机产出、随机给和名字随机也分列标出。</p>' +
    '<h2>游戏</h2><div class="tw"><table class="verify"><thead><tr><th>id</th><th>名称</th><th>条目数</th></tr></thead><tbody>' + games + '</tbody></table></div>' +
    '<h2>页面深链</h2><p class="muted">格式 <code>' + esc(S.deepLinks.page) + '</code>。带源码路径的键整段做 <code>encodeURIComponent</code>。静态站每个条目也有独立页面（<a href="p/' + gameId + '/index.html">资料总目录</a>）。</p>' +
    '<div class="tw"><table class="verify"><thead><tr><th>例子</th><th>键是什么</th></tr></thead><tbody>' + lds + '</tbody></table></div>' +
    '<h2>用一段代码试</h2><pre class="helptext"><code>const data = \'' + SITE + '/wiki/\';\nconst skills = await (await fetch(data + \'zjmud.skills.json\')).json();\nconst npcs   = await (await fetch(data + \'zjmud.npcs.json\')).json();\nconst rooms  = await (await fetch(data + \'zjmud.rooms.json\')).json();</code></pre>' +
    ents +
    '<p class="muted">字段随源码有无出现：没这一项的条目会缺字段或写 <code>null</code>；上表是把字段名和含义固定下来，少数只给站内使用的字段没有列出。</p>' +
    '<p class="muted">schema 版本 v' + esc(String(S.version)) + ' · 更新于 ' + esc(S.updated) + ' · 机器可读说明：<a href="schema.json"><code>schema.json</code></a></p>';
  fs.writeFileSync(path.join(wdir, p), layout({
    path: p, gameId, title: '开放数据', desc: '书剑江湖百科开放数据：数据文件清单、字段说明、页面深链和 CSV 导出。', made,
    crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '开放数据' }],
    body, jsonLd: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: '开放数据 · 书剑江湖百科', description: '书剑江湖百科开放数据说明与文件清单。', url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } }],
  }));
}

export function writeExtraPages(data, gameId, out, opts = {}) {
  const made = data.made || '';
  const wdir = path.join(out, 'wiki');
  const { maps, pfmItems } = buildMaps(data);
  const { fns, setD } = loadRenderers(['planPage', 'askDecisionPage', 'aboutPage', 'allPages', 'changesPage', 'calcPage']);
  const D = { ...data };
  if (opts.diff) D.diff = opts.diff;
  setD(D);
  const guideDir = path.join(wdir, 'guide');
  const guideSet = new Set(fs.existsSync(guideDir) ? fs.readdirSync(guideDir).filter((f) => f.endsWith('.html') && !f.endsWith('-trad.html')).map((f) => f.replace(/\.html$/, '')) : []);
  const toolDir = path.join(wdir, 'tool');
  const toolSet = new Set(fs.existsSync(toolDir) ? fs.readdirSync(toolDir).filter((f) => f.endsWith('.html') && !f.endsWith('-trad.html')).map((f) => f.replace(/\.html$/, '')) : []);
  const ruleDir = path.join(wdir, 'rule');
  const ruleSet = new Set(fs.existsSync(ruleDir) ? fs.readdirSync(ruleDir).filter((f) => f.endsWith('.html') && !f.endsWith('-trad.html')).map((f) => f.replace(/\.html$/, '')) : []);
  const cmdSet = new Set(Object.values(data.cmd || {}).map((c) => c.id));
  const slotSet = new Set(toolSet ? [...toolSet].filter((s) => s.startsWith('slot-')).map((s) => s.slice(5)) : []);
  const { map: helpSlugMap } = helpSlugs(data);
  const router = makeStaticRouter({
    data, gameId, maps, guideSet, ruleSet, toolSet, cmdSet, helpSlugMap,
    slotPages: new Set(toolSet ? [...toolSet].filter((s) => s.startsWith('slot-')).map((s) => { const k = s.slice(5); return k.replace(/^w-/, 'w:'); }) : []),
    cmpPages: new Set(Object.keys(cmpPagesOf(data))),
  });
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  const urls = [];
  const link = (from, kind, key, text) => {
    const block = kind === 'skill' ? data.skills : kind === 'npc' ? data.npcs : kind === 'item' ? data.items : kind === 'room' ? data.rooms : kind === 'fam' ? data.fams : null;
    if (!block || !block[key] || !maps[kind] || !maps[kind][key]) return esc(text || key);
    return '<a href="' + rel(from, 'p/' + gameId + '/' + KIND[kind].dir + '/' + maps[kind][key] + '.html') + '">' + esc(text || block[key].name || block[key].s || key) + '</a>';
  };
  const clean = (html, from) => {
    let h = String(html || '');
    h = h.replace(/<form\b[^>]*>[\s\S]*?<\/form>/g, '').replace(/<button\b[^>]*>[\s\S]*?<\/button>/g, '');
    // 先改写 #/ 路由，再补相对路径（router 产出的相对路径已经对，不重复补）
    h = router.rewriteHtml(h, from);
    h = h.replace(/href="([^"]+)"/g, (m, u) => {
      if (/^(https?:|mailto:|data:|#|\/|\.\.)/.test(u)) return m;
      if (/^(guide|rule|prompts|item|talk|fam|region|story|dungeon|training|tool|topic|help|updates|cmd|p|plan|ask|search|feedback|health|calc|data|about|all|changes)\b/.test(u) || /^(search|feedback|health|calc|data|about|all|changes)(\.html|$)/.test(u)) return 'href="' + rel(from, u) + '"';
      return m;
    });
    return h.replace(/\shref="#"/g, '');
  };
  const ldPage = (name, desc, p, extra) => ({ '@context': 'https://schema.org', '@type': 'WebPage', name: name + ' · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId }, ...(extra || {}) });

  // ---------- 任务规划：每件物品 / 每门武功一页 ----------
  {
    const names = planNamesOf(data);
    const planMap = planSlugMap(data);
    const askMap = askSlugMap(data);
    const dir = path.join(wdir, 'plan');
    fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      const slug = planMap.get(name);
      const p = 'plan/' + slug + '.html';
      let html = String(fns.planPage(name));
      if (!html || /没有叫「/.test(html)) continue;
      html = html.replace(/<h2[^>]*>任务规划<\/h2>/, '').replace(/<h3>([\s\S]*?)<\/h3>/, '<h1>怎么拿：$1</h1>');
      html = html.replace(/<div class="muted">输入一件东西或一门武功[\s\S]*?<\/div>/, '<p class="muted">这一页把「' + esc(name) + '」的获取方式按源码拆成几步：从哪来、找谁、前提是什么。多种途径可按需选择。先到室外使用 fly，落地后按顺序走，遇到门禁先满足条件。</p>');
      html = clean(html, p);
      // 「看相关问话」这一类交互入口：有同名话题就指向静态话题页
      html = html.replace(/href="[^"]*#\/ask\/([^"]*)"/g, (m, k) => {
        let key = k; try { key = decodeURIComponent(k); } catch {}
        return 'href="' + rel(p, askMap.has(key) ? 'ask/' + askMap.get(key) + '.html' : 'ask/index.html') + '"';
      });
      const prevName = i > 0 ? names[i - 1] : null, nextName = i < names.length - 1 ? names[i + 1] : null;
      const pager = '<nav class="pager" aria-label="相邻条目">' +
        (prevName ? '<a href="' + planMap.get(prevName) + '.html" rel="prev">← ' + esc(prevName) + '</a>' : '<span></span>') + '<span class="sp"></span>' +
        (nextName ? '<a href="' + planMap.get(nextName) + '.html" rel="next">' + esc(nextName) + ' →</a>' : '<span></span>') + '</nav>';
      const body = '<article class="article">' + html +
        '<p><a data-interactive href="../?g=' + gameId + '#/plan/' + encodeURIComponent(name) + '">在交互百科里打开规划</a></p>' +
        '<p class="muted">相关：<a href="index.html">任务规划索引</a> · <a href="' + rel(p, 'tool/topics.html') + '">问话主题总表</a> · <a href="' + rel(p, 'ask/index.html') + '">任务向导</a> · <a href="' + rel(p, 'p/' + gameId + '/index.html') + '">资料总目录</a></p>' + pager + '</article>';
      const title = '怎么拿：' + name;
      const desc = cut(name + ' 怎么拿：按源码拆成先去哪、说什么、还差什么几步；步骤、位置和能复制的指令。', 150);
      fs.writeFileSync(path.join(wdir, p), layout({
        path: p, gameId, title, desc, made,
        crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '任务规划', to: 'plan/index.html' }, { name: name }],
        body, jsonLd: [ldPage(title, desc, p)],
      }));
      urls.push(absUrl(p));
    }
    // 规划索引
    const pIdx = 'plan/index.html';
    const byInitial = new Map();
    for (const name of names) {
      const slug = planMap.get(name);
      const ch = String(name).charAt(0);
      const key = /[A-Za-z]/.test(ch) ? ch.toUpperCase() : '其他';
      if (!byInitial.has(key)) byInitial.set(key, []);
      byInitial.get(key).push([name, slug]);
    }
    const groupsHtml = [...byInitial.keys()].sort((a, b) => (a === '其他' ? 1 : b === '其他' ? -1 : a.localeCompare(b))).map((k) =>
      '<h2>' + esc(k) + '（' + byInitial.get(k).length + '）</h2><p class="linklist">' +
      byInitial.get(k).map(([name, slug]) => '<a class="tag" href="' + slug + '.html">' + esc(name) + '</a>').join('') + '</p>').join('');
    const body = '<h1>任务规划</h1><p class="lead">输入一件东西或一门武功，把它拆成「先去哪儿、说什么、还差什么」的几步。共 ' + names.length + ' 个条目（物品与武功名去重）。</p>' +
      '<div class="cards"><a class="card" href="../ask/index.html"><b>任务向导</b><span>问谁、说什么、下一步带什么</span></a>' +
      '<a class="card" href="../tool/topics.html"><b>问话主题总表</b><span>按话题查谁能回答</span></a>' +
      '<a class="card" href="../search.html"><b>搜索资料</b><span>按名字或全文查</span></a></div>' +
      groupsHtml +
      '<p class="muted">也可以直接在交互版<a href="../?g=' + gameId + '#/plan">任务规划</a>里按名字查（有游戏开着时会按你的角色逐条打勾）。</p>';
    fs.writeFileSync(path.join(wdir, pIdx), layout({
      path: pIdx, gameId, title: '任务规划', desc: '书剑江湖任务规划：每件物品和每门武功怎么拿、去哪、带什么、敲什么命令，按源码拆成几步。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '任务规划' }],
      body, jsonLd: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: '任务规划 · 书剑江湖百科', description: '书剑江湖任务规划索引。', url: absUrl(pIdx), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } }],
    }));
    urls.unshift(absUrl(pIdx));
  }

  // ---------- 任务向导：每个问话话题一页 ----------
  {
    const topics = askTopicsOf(data);
    const askMap = askSlugMap(data);
    const dir = path.join(wdir, 'ask');
    fs.mkdirSync(dir, { recursive: true });
    for (const t of topics) {
      const slug = askMap.get(t.k);
      const p = 'ask/' + slug + '.html';
      let html = String(fns.askDecisionPage(t.k));
      if (!html) continue;
      html = html.replace(/<h2[^>]*>任务向导：问谁、说什么、下一步<\/h2>/, '<h1>任务向导：' + esc(t.k) + '</h1>');
      const mHits = /找到 <b>(\d+)<\/b> 条相关线索/.exec(html);
      const nHits = mHits ? Number(mHits[1]) : t.n;
      html = html.replace(/<div class="muted">把 NPC 的问话和剧情动作集中查[\s\S]*?<\/div>/, '<p class="muted">「' + esc(t.k) + '」相关线索共 ' + nHits + ' 条，涉及 ' + t.people.size + ' 位 NPC：下表列出谁、问什么或做什么、前提和结果。</p>');
      html = clean(html, p);
      const title = '任务向导：' + t.k;
      const desc = cut('问「' + t.k + '」：' + t.people.size + ' 位 NPC 能回答，' + t.n + ' 条记录' + (t.gifts.size ? '，' + t.gifts.size + ' 样东西可拿' : '') + '；含前提、回答和人物位置。', 150);
      const body = '<article class="article">' + html +
        '<p class="muted">相关：<a href="index.html">任务向导索引</a> · <a href="' + rel(p, 'tool/topics.html') + '">问话主题总表</a> · <a href="' + rel(p, 'plan/index.html') + '">任务规划</a></p></article>';
      fs.writeFileSync(path.join(wdir, p), layout({
        path: p, gameId, title, desc, made,
        crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '任务向导', to: 'ask/index.html' }, { name: t.k }],
        body, jsonLd: [ldPage(title, desc, p)],
      }));
      urls.push(absUrl(p));
    }
    const pIdx = 'ask/index.html';
    const rows = topics.map((t) => '<tr><td><a href="' + askMap.get(t.k) + '.html"><code>' + esc(t.k) + '</code></a></td><td class="n">' + t.people.size + '</td><td class="n">' + t.n + '</td><td class="n">' + t.gifts.size + '</td></tr>').join('');
    const body = '<h1>任务向导</h1><p class="lead">把 NPC 的问话和剧情动作集中查：输入物品、武功或任务关键词，会同时搜话题、回答、前提和奖励。共 ' + topics.length + ' 个话题、' + topics.reduce((a, t) => a + t.n, 0) + ' 条问话记录。</p>' +
      '<div class="cards"><a class="card" href="../tool/topics.html"><b>问话主题总表</b><span>按话题查谁能回答、会给什么</span></a>' +
      '<a class="card" href="../plan/index.html"><b>任务规划</b><span>按物品或武功查怎么拿</span></a>' +
      '<a class="card" href="../talk/index.html"><b>NPC 对话全集</b><span>按区域看完整问话与回答</span></a></div>' +
      '<h2>按话题浏览（' + topics.length + ' 个）</h2>' +
      '<div class="tw"><table class="verify"><thead><tr><th>话题</th><th class="n">能回答的人数</th><th class="n">记录数</th><th class="n">会给物品</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="muted">话题按「多少人在说」排序；也可以在交互版<a href="../?g=' + gameId + '#/ask">任务向导</a>按目标关键词反查。</p>';
    fs.writeFileSync(path.join(wdir, pIdx), layout({
      path: pIdx, gameId, title: '任务向导', desc: '书剑江湖任务向导索引：' + topics.length + ' 个 NPC 问话话题，查问谁、说什么、前提和奖励。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '任务向导' }],
      body, jsonLd: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: '任务向导 · 书剑江湖百科', description: '书剑江湖任务向导索引。', url: absUrl(pIdx), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } }],
    }));
    urls.unshift(absUrl(pIdx));
  }

  // ---------- 战斗数值计算器（静态副本，浏览器里算，不读存档） ----------
  {
    const p = 'calc.html';
    const calcData = calcDataOf(data, gameId, maps);
    fs.writeFileSync(path.join(wdir, 'calc-data.json'), JSON.stringify(calcData));
    let html = String(fns.calcPage());
    html = html.replace(/<h2[^>]*>战斗数值计算器<\/h2>/, '<h1>战斗数值计算器</h1>');
    // 计算器页保留表单（去掉按钮），只改写链接；脚本里的 href 字符串不碰
    const held = [];
    html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, (m) => { held.push(m); return '\u0000SCRIPT' + (held.length - 1) + '\u0000'; });
    html = html.replace(/<button\b[^>]*>[\s\S]*?<\/button>/g, '');
    html = router.rewriteHtml(html, p);
    html = html.replace(/href="([^"]+)"/g, (m, u) => {
      if (/^(https?:|mailto:|data:|#|\/|\.\.)/.test(u)) return m;
      if (/^(guide|rule|prompts|item|talk|fam|region|story|dungeon|training|tool|topic|help|updates|cmd|p|plan|ask)\//.test(u) || /^(search|feedback|health|calc|data|about|all|changes)(\.html|$)/.test(u)) return 'href="' + rel(p, u) + '"';
      return m;
    });
    html = html.replace(/\u0000SCRIPT(\d+)\u0000/g, (m, i) => held[Number(i)]);
    const script = fs.readFileSync(new URL('./calc-static.js', import.meta.url), 'utf8');
    // 静态页的「结果」容器初始给一句默认结果，脚本载入后重算
    html = html.replace('<div id="calc-out" class="calc-out"></div>', '<div id="calc-out" class="calc-out"><p class="muted">正在载入计算数据…</p></div>');
    const body = '<article class="article">' + html +
      '<p class="muted">相关：<a href="guide/fight.html">打斗规则</a> · <a href="rule/weapon.html">兵器适配</a> · <a href="rule/effects.html">绝招效果总表</a> · <a href="p/' + gameId + '/list/skills.html">全部武功</a></p>' +
      '<p class="muted">数据来自 <code>calc-data.json</code>；和交互版同一套 <code>skill_power()</code> / 普通攻击公式。</p>' +
      '<script>' + script + '</script></article>';
    const desc = '书剑江湖战斗数值计算器：输入双方等级、属性、经验、兵器与护甲，按源码 skill_power() 和普通攻击公式算 ap/dp/pp、命中率与伤害区间，可按 NPC 估算。';
    fs.writeFileSync(path.join(wdir, p), layout({
      path: p, gameId, title: '战斗数值计算器', desc, made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '工具与索引', to: 'tool/index.html' }, { name: '战斗数值计算器' }],
      body, jsonLd: [ldPage('战斗数值计算器', desc, p, { '@type': 'WebApplication', applicationCategory: 'GameApplication' })],
    }));
    urls.push(absUrl(p));
  }

  // ---------- 开放数据说明（schema 在构建末尾才生成，稍后用 writeDataPage 重写一次） ----------
  writeDataPage(data, gameId, wdir, opts.schema || null);
  urls.push(absUrl('data.html'));

  // ---------- CSV 文件 ----------
  {
    const itemsCsv = [['名称', '文件', '价值', '重量', '伤害', '防御', '谁在卖', '地上有', '随机刷出', '随机产出', '随机给', '名字随机', '掉落于']].concat(
      Object.entries(data.items || {}).map(([f, i]) => [i.name, f, i.value, i.w, (i.dmg || []).join('/'), i.arm || '', (i.sold || []).length, (i.found || []).length, (i.randFound || []).length, i.randRoom ? '是' : '', i.randNpc ? '是' : '', i.rand ? '是' : '', (i.drop || []).length]));
    const skillsCsv = [['名称', '编号', '种类', '能当', '绝招数', '师父数']].concat(
      Object.entries(data.skills || {}).map(([k, v]) => [v.name, k, v.type || '', (v.enable || []).join('/'), (v.pfm || []).length, (v.teach || []).length]));
    const npcsCsv = [['名称', '文件', '门派', '位置', '经验', '气血', '内力', '收徒', '卖货数', '掉落数']].concat(
      Object.entries(data.npcs || {}).map(([f, n]) => [n.name, f, (n.fam && n.fam.n) || '', (n.at && n.at[0]) || '', n.exp || '', n.qi || '', n.neili || '', n.teach && n.fam ? '是' : '', (n.sell || []).length, (n.drop || []).length]));
    const roomsCsv = [['名称', '文件', '区域', '出口数', '户外', '有商店', '随机产出物品数', '随机刷新人物数', '随机刷出物品数']].concat(
      Object.entries(data.rooms || {}).map(([f, r]) => [r.s, f, (data.regions || {})[f.split('/')[2]] && (data.regions || {})[f.split('/')[2]].name || '', Object.keys(r.e || {}).length, r.o ? '是' : '', (r.n || []).some((o) => data.npcs[o] ? !(data.npcs[o].randAt || []).includes(f) : data.items[o] ? !(data.items[o].randFound || []).includes(f) : false) ? '有' : '', (r.rand || []).length, (r.rn || []).filter((x) => data.npcs[x]).length, (r.rn || []).filter((x) => data.items[x]).length]));
    fs.writeFileSync(path.join(wdir, 'items.csv'), csvOf(itemsCsv));
    fs.writeFileSync(path.join(wdir, 'skills.csv'), csvOf(skillsCsv));
    fs.writeFileSync(path.join(wdir, 'npcs.csv'), csvOf(npcsCsv));
    fs.writeFileSync(path.join(wdir, 'rooms.csv'), csvOf(roomsCsv));
  }

  // ---------- 关于 ----------
  {
    const p = 'about.html';
    let html = '';
    try { html = String(fns.aboutPage()); } catch (e) { html = ''; }
    if (!html) html = '<h2>这是什么</h2><p>书剑江湖的中文 MUD 资料库，从游戏源码里自动抽取。</p>';
    html = html.replace(/<h2[^>]*>(.*?)<\/h2>/, '<h1>$1</h1>');
    html = html.replace(/<div class="tags">[\s\S]*?<\/div>/, '');
    html = html.replace(/想自己拿数据？[^<]*/, '想自己拿数据？下面有整份 JSON 和四张 CSV 的静态下载链接。');
    html = html.replace(/<li>顶上那个框可以直接搜名字[\s\S]*?<\/li>/, '<li>静态站顶部有导航，也可以到<a href="search.html">搜索页</a>按名字和全文查；交互版还支持条件式搜索（例如「门派 少林」「教 独孤九剑」）。</li>');
    html = html.replace(/<li>每个地点、人物、物品页都能「带我去」[\s\S]*?<\/li>/, '<li>每个地点、人物、物品页都有静态详情页；交互版还提供「带我去」指令，复制到游戏里可自动走过去。</li>');
    html = html.replace(/<li>「全景图」把每个区域铺成小地图[\s\S]*?<\/li>/, '<li>区域导览页含静态 SVG 地图；交互版的全景图可以缩放、点格子查看房间。</li>');
    html = html.replace(/<li>正文默认简体；页脚的「正文用字」可以切成繁体[\s\S]*?<\/li>/, '<li>静态页大多有繁体版本，页头可以切换簡繁；交互版页脚也能切换正文用字（机器转换，专名可能有出入）。</li>');
    html = html.replace(/<li>装在手机上有离线缓存[\s\S]*?<\/li>/, '<li>交互版支持离线缓存；静态页适合直接阅读和被搜索引擎收录。</li>');
    html = html.replace(/<h3>怎么做的<\/h3>/, '<h2>怎么做的</h2>');
    html = html.replace(/<h2[^>]*>(每条结论的依据)<\/h2>/, '<h2>$1</h2>');
    html = html.replace(/再在浏览器里渲染。/, '静态页在构建时生成，交互版在浏览器里按需渲染。');
    html = clean(html, p);
    html = html.replace(/(<h1>[\s\S]*?<\/h1>)/, '$1<p class="muted">关于这份百科、数据来源与使用依据。</p><p class="linklist"><a class="tag" href="data.html">开放数据</a><a class="tag" href="zjmud.json">整份 json</a><a class="tag" href="items.csv">物品表 csv</a><a class="tag" href="skills.csv">武功表 csv</a><a class="tag" href="rooms.csv">地点表 csv</a><a class="tag" href="npcs.csv">人物表 csv</a><a class="tag" href="health.html">数据体检报告</a><a class="tag" href="feedback.html">反馈与纠错</a></p>');
    const body = '<article class="article">' + html + '</article>';
    fs.writeFileSync(path.join(wdir, p), layout({
      path: p, gameId, title: '关于', desc: '书剑江湖百科是什么、数据怎么来的、每条结论的依据、数据导出与反馈入口。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '关于' }],
      body, jsonLd: [ldPage('关于', '书剑江湖百科说明与数据来源。', p)],
    }));
    urls.push(absUrl(p));
  }

  // ---------- 全部页面 ----------
  {
    const p = 'all.html';
    let html = '';
    try { html = String(fns.allPages()); } catch (e) { html = ''; }
    html = html.replace(/<h2[^>]*>全部页面<\/h2>/, '<h1>全部页面</h1>');
    html = html.replace(/共 (\d+) 条路由，按「你来干什么」分了 (\d+) 组。[^<]*/, '共 $1 个页面入口，按用途分为 $2 组，点击即可打开对应的静态页面。');
    html = clean(html, p);
    const body = '<article class="article">' + html + '<p class="muted">相关：<a href="p/' + gameId + '/index.html">资料总目录</a> · <a href="search.html">搜索资料</a></p></article>';
    fs.writeFileSync(path.join(wdir, p), layout({
      path: p, gameId, title: '全部页面', desc: '书剑江湖百科全部页面入口清单：按用途分组，列出每个页面是干什么的。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '全部页面' }],
      body, jsonLd: [ldPage('全部页面', '书剑江湖百科全部页面入口清单。', p)],
    }));
    urls.push(absUrl(p));
  }

  // ---------- 版本变化 ----------
  {
    const p = 'changes.html';
    let html = '';
    try { html = String(fns.changesPage()); } catch (e) { html = '<h2>版本变化</h2><p class="muted">没有差异报告。</p>'; }
    html = html.replace(/<h2[^>]*>版本变化<\/h2>/, '<h1>版本变化</h1>');
    html = html.replace(/这时该在 <code>#\/verify<\/code> 里补一条实测，或者确认它确实下线了。/, '这时可以在<a href="tool/verify.html">实测记录</a>里补一条记录，或者确认它确实下线了。');
    html = clean(html, p);
    const body = '<article class="article">' + html + '<p class="muted">相关：<a href="updates/index.html">更新日志</a> · <a href="health.html">数据体检报告</a> · <a href="data.html">开放数据</a></p></article>';
    fs.writeFileSync(path.join(wdir, p), layout({
      path: p, gameId, title: '版本变化', desc: '书剑江湖百科这一版数据和上一版相比：新增、删除、改名的条目统计和明细。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '版本变化' }],
      body, jsonLd: [ldPage('版本变化', '书剑江湖百科数据版本变化。', p)],
    }));
    urls.push(absUrl(p));
  }

  return { urls };
}
