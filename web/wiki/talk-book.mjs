// 静态 NPC 问话与对话全集：按区域收录全部有 ask/qa 记录的 NPC，附问题关键词索引。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, slug, hashSlug, absUrl, layout, KIND } from './static-shell.mjs';
import { buildMaps } from './static.mjs';

export const talkAnchor = (f) => hashSlug(f, 'talk');
const oneLine = (s) => String(s == null ? '' : s).replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim();
const strip = (h) => String(h || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

export function writeTalkBook(data, gameId, out) {
  const { maps, regSlugs } = buildMaps(data);
  const made = data.made || '';
  const dir = path.join(out, 'wiki', 'talk');
  fs.mkdirSync(dir, { recursive: true });
  const urls = [], docs = [], index = [];
  const addDoc = (n, k, p, x) => { x = cut(strip(x), 4000); if (n && x) docs.push({ n, k, p, x }); };
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  const link = (from, kind, key, text) => {
    const block = kind === 'skill' ? data.skills : kind === 'npc' ? data.npcs : kind === 'item' ? data.items : kind === 'room' ? data.rooms : null;
    if (!block || !block[key] || !maps[kind] || !maps[kind][key]) return esc(text || (block && block[key] && (block[key].name || block[key].s)) || key);
    return '<a href="' + rel(from, 'p/' + gameId + '/' + KIND[kind].dir + '/' + maps[kind][key] + '.html') + '">' + esc(text || block[key].name || block[key].s || key) + '</a>';
  };
  const npcLink = (from, f, text) => link(from, 'npc', f, text || ((data.npcs[f] || {}).name || f));
  const itemLink = (from, f, text) => link(from, 'item', f, text || ((data.items[f] || {}).name || f));
  const roomLink = (from, f, text) => link(from, 'room', f, text || ((data.rooms[f] || {}).s || f));
  const guideLink = (from, slugName, text) => '<a href="' + rel(from, 'guide/' + slugName + '.html') + '">' + esc(text) + '</a>';
  const inter = (from, hash, text) => '<a href="' + rel(from, '?g=' + gameId + '#/' + hash) + '">' + esc(text) + '</a>';
  const regionOf = (f) => String(f || '').split('/')[2] || '';
  const regionName = (rk) => ((data.regions || {})[rk] || {}).name || ({ '': '未记位置' }[rk]) || rk || '';
  const table = (heads, rows, cls) => rows ? '<div class="tw"><table' + (cls ? ' class="' + cls + '"' : '') + '><thead><tr>' + heads.map((h) => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' : '';
  const writePage = (name, { title, desc, crumbs, body, jsonLd }) => {
    const p = 'talk/' + name;
    const ld = jsonLd || { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title + ' · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title, desc, made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: 'NPC 对话全集', to: 'talk/index.html' }, ...crumbs],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    return p;
  };

  const talkNpcs = Object.entries(data.npcs || {}).filter(([, n]) => (n.qa || []).length || (n.ask || []).length);
  const byRegion = new Map();
  for (const [f, n] of talkNpcs) {
    const at = ((n.at || [])[0] || (n.randAt || [])[0] || '');
    const rk = regionOf(at);
    if (!byRegion.has(rk)) byRegion.set(rk, []);
    byRegion.get(rk).push([f, n]);
  }
  // 每个区域一个稳定页面名；没有目录的归 other
  const usedSlug = new Set();
  const pageSlug = new Map();
  for (const rk of [...byRegion.keys()].sort((a, b) => regionName(a).localeCompare(regionName(b), 'zh') || a.localeCompare(b))) {
    let s = rk ? (regSlugs[rk] || slug(rk) || hashSlug(rk, 'r')) : 'other';
    if (usedSlug.has(s)) { let n = 2; while (usedSlug.has(s + '-' + n)) n++; s += '-' + n; }
    usedSlug.add(s);
    pageSlug.set(rk, s);
  }
  const qIndex = new Map();
  let totalRecords = 0;

  for (const rk of [...byRegion.keys()].sort((a, b) => regionName(a).localeCompare(regionName(b), 'zh') || a.localeCompare(b))) {
    const s = pageSlug.get(rk);
    const p = 'talk/region-' + s + '.html';
    const list = byRegion.get(rk).slice().sort((a, b) => String(a[1].name).localeCompare(String(b[1].name), 'zh') || a[0].localeCompare(b[0]));
    const name = rk ? regionName(rk) : '未记位置';
    const toc = list.map(([f, n]) => '<a href="#npc-' + talkAnchor(f) + '">' + esc(n.name) + '</a>').join(' ');
    const sections = list.map(([f, n]) => {
      const qa = n.qa || [];
      const asks = n.ask || [];
      const merged = new Map();
      for (const q of qa) merged.set(String(q.k || ''), { k: q.k || '', a: q.a || '', ans: q.ans || [], cond: q.cond || [], give: q.give || [], items: q.items || [], fn: q.fn || '' });
      for (const [k, a] of asks) {
        if (!merged.has(String(k || ''))) merged.set(String(k || ''), { k: k || '', a: a || '', ans: [], cond: [], give: [], items: [], fn: '' });
        else if (!merged.get(String(k || '')).a && a) merged.get(String(k || '')).a = a;
      }
      const entries = [...merged.values()];
      totalRecords += qa.length;
      for (const e of entries) for (const k of [e.k]) if (k) {
        if (!qIndex.has(k)) qIndex.set(k, []);
        qIndex.get(k).push({ rk, s, f, n, cond: e.cond || [], a: e.a || (e.ans || [])[0] || '' });
      }
      const at = (n.at || []).filter(Boolean);
      const rand = (n.randAt || []).filter(Boolean);
      const places = at.length ? at.slice(0, 5).map((r) => roomLink(p, r)).join('、') + (at.length > 5 ? ' 等 ' + at.length + ' 处' : '')
        : rand.length ? '随机刷新：' + rand.slice(0, 4).map((r) => roomLink(p, r)).join('、') + (rand.length > 4 ? ' 等 ' + rand.length + ' 间' : '') : '位置未记';
      const meta = [n.title, n.fam && n.fam.n ? (n.fam.t || n.fam.n) : '', n.gender].filter(Boolean).join(' · ');
      const qHtml = entries.map((q) => {
        const extra = [];
        if (q.cond && q.cond.length) extra.push('<div class="muted">前提：' + esc(q.cond.join('；')) + '</div>');
        if (q.fn) extra.push('<div class="muted">动作：<code>' + esc(q.fn) + '</code></div>');
        if (q.give && q.give.length) extra.push('<div>教给你：' + q.give.map((x) => '<span class="tag">' + esc(String(x)) + '</span>').join(' ') + '</div>');
        if (q.items && q.items.length) extra.push('<div>给：' + q.items.map((x) => itemLink(p, x)).join('、') + '</div>');
        const ansAll = [...new Set([q.a, ...(q.ans || [])].map(oneLine).filter(Boolean))];
        const main = ansAll[0] || '（这个关键词没有固定回答）';
        const more = ansAll.slice(1);
        return '<div class="talkitem"><p><b>问「<code>' + esc(q.k) + '</code>」</b></p><blockquote>' + esc(main) + '</blockquote>' +
          (more.length ? '<div class="muted">也可能回答：' + more.slice(0, 3).map((x) => '「' + esc(x) + '」').join('、') + (more.length > 3 ? ' 等 ' + more.length + ' 条' : '') + '</div>' : '') + extra.join('') + '</div>';
      }).join('');
      const docText = [n.name, meta, places, ...entries.map((q) => '问 ' + q.k + ' ' + [q.a, ...(q.ans || []), (q.cond || []).join(' '), (q.give || []).join(' '), (q.items || []).join(' ')].join(' '))].join(' ');
      addDoc(n.name + ' · 问话全集', '问话', p + '#npc-' + talkAnchor(f), docText);
      return '<h2 id="npc-' + talkAnchor(f) + '">' + esc(n.name) + (n.nick ? ' <span class="muted">' + esc(n.nick) + '</span>' : '') + '</h2>' +
        '<p class="muted">' + esc(meta) + ' · 位置：' + places + ' · ' + npcLink(p, f, '人物页') + ' · ' + inter(p, 'npc/' + encodeURIComponent(f), '交互版人物卡') + '</p>' +
        qHtml;
    }).join('');
    const body = '<h1>' + esc(name) + ' · 问话全集</h1><p class="lead">本区域 ' + list.length + ' 位可问话的 NPC，共 ' + list.reduce((s2, [, n]) => s2 + (n.qa || []).length, 0) + ' 条问话记录。点名字跳到该 NPC。</p>' +
      '<div class="chips"><a class="tag" href="index.html">对话全集目录</a><a class="tag" href="questions.html">按问题关键词查 →</a>' + (regSlugs[rk] ? '<a class="tag" href="' + rel(p, 'region/' + rk + '.html') + '">' + esc(name) + '区域导览 →</a>' : '') + '</div>' +
      '<div class="linklist">' + toc + '</div>' + sections +
      '<h2>相关</h2><p class="linklist">' + guideLink(p, 'room-entry', '入口核对') + ' ' + inter(p, 'line?f=gap', '交互版问话缺口') + ' ' + '<a href="' + rel(p, 'search.html?q=' + encodeURIComponent(name)) + '">在全站搜索本区域</a>' + '</p>';
    writePage('region-' + s + '.html', { title: name + ' · 问话全集', desc: name + '区域 ' + list.length + ' 位 NPC 的问话与回答，共 ' + list.reduce((s2, [, n]) => s2 + (n.qa || []).length, 0) + ' 条。', crumbs: [{ name: '对话全集', to: 'talk/index.html' }, { name }], body });
    index.push({ n: name + ' · 问话全集', k: '问话', p, d: list.length + ' 位 NPC · ' + list.reduce((s2, [, n]) => s2 + (n.qa || []).length, 0) + ' 条问话与回答' });
  }

  // ---------- 问题关键词索引 ----------
  {
    const p = 'talk/questions.html';
    const qRows = [...qIndex.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'zh')).map(([k, arr]) => {
      const seen = new Set(), out = [];
      for (const x of arr) {
        const key = x.f + '|' + x.s;
        if (seen.has(key)) continue; seen.add(key);
        out.push('<a href="region-' + x.s + '.html#npc-' + talkAnchor(x.f) + '">' + esc(x.n.name) + '</a>');
      }
      return '<tr><td><b>' + esc(k) + '</b></td><td class="n">' + arr.length + '</td><td>' + out.join('、') + '</td></tr>';
    }).join('');
    const body = '<h1>问题关键词索引</h1><p class="lead">' + qIndex.size + ' 个可问关键词、' + totalRecords + ' 条 NPC 问话。按出现次数排序，点 NPC 看完整回答。</p>' +
      '<div class="chips"><a class="tag" href="index.html">对话全集目录</a><a class="tag" href="' + rel(p, 'search.html') + '">全站搜索 →</a></div>' +
      '<div class="note">同一个关键词在不同 NPC 那里可能回答不同；关键词还可能是任务暗号、门派称呼或物品名。想搜问题内容，用顶部全站搜索（已收录全部问话原文）。</div>' +
      table(['关键词', '出现次数', '谁会这样答'], qRows) +
      '<p class="muted">只有问话、没有交物/动作剧情的人，也可以在' + inter(p, 'line?f=gap', '交互版剧情缺口页') + '看列表。</p>';
    writePage('questions.html', { title: '问题关键词索引', desc: '书剑江湖 NPC 问题关键词索引：' + qIndex.size + ' 个可问关键词及会回答的 NPC。', crumbs: [{ name: '问题关键词索引' }], body });
    addDoc('问题关键词索引 · 对话全集', '问话', p, body);
    index.push({ n: '问题关键词索引', k: '问话', p, d: qIndex.size + ' 个可问关键词、' + totalRecords + ' 条 NPC 问话索引' });
  }

  // ---------- 对话全集目录 ----------
  {
    const p = 'talk/index.html';
    const regRows = [...byRegion.entries()].sort((a, b) => ((b[1].reduce((s2, [, n]) => s2 + (n.qa || []).length, 0)) - (a[1].reduce((s2, [, n]) => s2 + (n.qa || []).length, 0)))).map(([rk, list]) => {
      const s = pageSlug.get(rk);
      const qn = list.reduce((s2, [, n]) => s2 + (n.qa || []).length, 0);
      return '<tr><td><a href="region-' + s + '.html">' + esc(rk ? regionName(rk) : '未记位置') + '</a></td><td class="n">' + list.length + '</td><td class="n">' + qn + '</td>' +
        '<td>' + list.slice(0, 6).map(([f, n]) => '<a href="region-' + s + '.html#npc-' + talkAnchor(f) + '">' + esc(n.name) + '</a>').join('、') + (list.length > 6 ? ' 等' : '') + '</td></tr>';
    }).join('');
    const famCount = new Map();
    for (const [, n] of talkNpcs) { const fn = n.fam && n.fam.n; if (fn) famCount.set(fn, (famCount.get(fn) || 0) + 1); }
    const famRows = [...famCount.entries()].sort((a, b) => b[1] - a[1]).map(([fn, c]) => '<tr><td>' + (maps.fam[fn] ? '<a href="../fam/' + maps.fam[fn] + '.html">' + esc(fn) + '</a>' : esc(fn)) + '</td><td class="n">' + c + '</td></tr>').join('');
    const dynamicRows = Object.entries(data.npcs).filter(([, n]) => n.dynamicAsk)
      .map(([f, n]) => '<tr><td>' + npcLink(p, f) + '</td><td>' + esc(n.dynamicAsk) + '</td></tr>').join('');
    const body = '<h1>NPC 问话与对话全集</h1><p class="lead">' + talkNpcs.length + ' 位有问话记录的 NPC、' + totalRecords + ' 条问话/回答、' + qIndex.size + ' 个问题关键词，按区域分页收录（全文已进全站搜索）。</p>' +
      '<div class="cards">' +
      '<a class="card" href="questions.html"><b>问题关键词索引</b><span>' + qIndex.size + ' 个可问关键词，按出现次数排</span></a>' +
      '<a class="card" href="' + rel(p, 'story/lines.html') + '"><b>人物剧情线</b><span>按人物查看交物、动作和剧情线</span></a>' +
      '<a class="card" href="' + rel(p, 'search.html') + '"><b>全站搜索</b><span>按台词原文、物品名或 NPC 名查</span></a>' +
      '<a class="card" href="' + rel(p, 'p/' + gameId + '/index.html') + '"><b>资料总目录</b><span>回到全书入口</span></a>' +
      '</div>' +
      '<h2>动态问话</h2><p>以下人物会按话题或角色进度回应。这里单列问法，不计入固定关键词数。</p>' +
      table(['人物', '问法与条件'], dynamicRows) +
      '<h2>按区域看问话</h2>' + table(['区域', '可问话 NPC', '问话条数', '有谁'], regRows) +
      (famRows ? '<h2>按门派看（有门派归属的 NPC）</h2>' + table(['门派', '可问话人数'], famRows) : '') +
      '<h2>相关攻略与交互页</h2><p class="linklist">' + guideLink(p, 'fams-learn', '门派与拜师') + ' ' + guideLink(p, 'quest', '任务与师门任务') + ' ' + inter(p, 'line?f=gap', '交互版只有问话的人') + ' ' + inter(p, 'net', '线索关系网') + ' ' + inter(p, 'search/' + encodeURIComponent('问话'), '搜索问话') + '</p>' +
      '<p class="muted">区域和门派表统计有固定问话记录的人物。动态问法单独列出，具体回应取决于游戏进度。</p>';
    writePage('index.html', { title: 'NPC 问话与对话全集', desc: '书剑江湖 NPC 对话全集：' + talkNpcs.length + ' 位 NPC、' + totalRecords + ' 条问话与回答、' + qIndex.size + ' 个关键词，按区域查。', crumbs: [{ name: '目录' }], body });
    addDoc('NPC 问话与对话全集 · 目录', '问话', p, body);
    index.unshift({ n: 'NPC 问话与对话全集', k: '问话', p, d: talkNpcs.length + ' 位 NPC · ' + totalRecords + ' 条问话 · ' + qIndex.size + ' 个关键词' });
  }

  return { urls, docs, index, talkNpcs: talkNpcs.length, records: totalRecords, qkeys: qIndex.size };
}
