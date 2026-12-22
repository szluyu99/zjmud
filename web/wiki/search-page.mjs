// 静态站搜索页：一个页面 + 一份精简索引 JSON，落到静态站的读者也能按名字找条目。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, absUrl, layout, pyOf } from './static-shell.mjs';
import { buildMaps } from './static.mjs';
import { helpSlugs } from './help-pages.mjs';
import { TOPICS } from './topics.mjs';

export { pyOf };
export function writeSearchPage(data, gameId, out, opts = {}) {
  const { maps, pfmItems } = buildMaps(data);
  const made = data.made || '';
  const idx = [];
  const push = (n, k, p, d) => {
    if (!n) return;
    const e = { n: String(n), k, p, d: d ? String(d).slice(0, 90) : '' };
    const py = pyOf(n);
    if (py) e.py = py;
    idx.push(e);
  };
  for (const [id, s] of Object.entries(data.skills)) {
    push(s.name || id, '武功', 'p/' + gameId + '/skill/' + maps.skill[id] + '.html',
      [id, (s.enable || []).map((x) => (data.skills[x] || {}).name || x).join('、')].filter(Boolean).join(' · '));
  }
  for (const [f, n] of Object.entries(data.npcs)) {
    push(n.name || f, '人物', 'p/' + gameId + '/npc/' + maps.npc[f] + '.html',
      [n.nick, n.title, n.fam && n.fam.n, n.id].filter(Boolean).join(' · '));
  }
  for (const [f, i] of Object.entries(data.items)) {
    push(i.name || f, '物品', 'p/' + gameId + '/item/' + maps.item[f] + '.html', (i.ids || []).join(' / '));
  }
  for (const [rk, reg] of Object.entries(data.regions || {})) { if (!((reg && reg.rooms) || []).length) continue; push((reg.name || rk) + ' 区域导览', '区域', 'region/' + rk + '.html', ((reg.rooms || []).length) + ' 处地点 · 飞行点、特殊入口、师父和商店'); }
  for (const [f, r] of Object.entries(data.rooms)) {
    const rk = String(f).split('/')[2] || '';
    push(r.s || f, '地点', 'p/' + gameId + '/room/' + maps.room[f] + '.html', [((data.regions || {})[rk] || {}).name, f].filter(Boolean).join(' · '));
  }
  for (const fam of Object.keys(data.fams || {})) {
    push(fam, '门派', 'p/' + gameId + '/fam/' + maps.fam[fam] + '.html', ((data.fams[fam] || []).length) + ' 位人物');
  }
  for (const it of pfmItems) {
    push(it.pfm.name, '绝招', 'p/' + gameId + '/pfm/' + maps.pfm[it.key] + '.html', (data.skills[it.skillId] || {}).name || it.skillId);
  }
  const { list: hlist, map: hmap } = helpSlugs(data);
  for (const h of hlist) push(h.t || h.k, '帮助', 'help/' + hmap[h.k] + '.html', 'help/' + h.k);
  for (const g of (opts.guidesMeta || [])) push(g.title, '攻略', 'guide/' + g.slug + '.html', g.desc);
  for (const t of TOPICS) push(t.title, '专题', 'topic/' + t.slug + '.html', t.desc);
  const strip = (h) => String(h || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
  const docs = [];
  for (const g of (opts.guideDocs || [])) {
    if (String(g.slug || '').startsWith('room-entry-')) continue;
    for (const sec of (g.sections || [])) {
      const text = String(sec.text || '').slice(0, 4000);
      if (!text) continue;
      docs.push({ n: g.title + (sec.title ? ' · ' + sec.title : ''), k: '攻略', p: 'guide/' + g.slug + '.html' + (sec.id ? '#' + sec.id : ''), x: text });
    }
  }
  for (const h of hlist) {
    const text = strip(h.x || '').slice(0, 8000);
    if (text) docs.push({ n: h.t || h.k, k: '帮助', p: 'help/' + hmap[h.k] + '.html', x: text });
  }
  for (const [f, e] of Object.entries(data.roomEntry || {})) {
    if (!maps.room || !maps.room[f]) continue;
    const text = strip([e.label, e.short, e.detail].join(' '));
    if (text) docs.push({ n: ((data.rooms[f] || {}).s || f) + ' · 入口核对', k: '入口', p: 'p/' + gameId + '/room/' + maps.room[f] + '.html#entry', x: text });
  }
  // 地点与人物长描述也进全文索引（原样保留描述，静态页 #desc 可跳）
  for (const [f, r] of Object.entries(data.rooms || {})) {
    const looks = (r.d || []).map(([k, v]) => k + ' ' + v).join(' ');
    const text = strip([r.lg || '', looks].join(' '));
    if (text && maps.room[f]) docs.push({ n: (r.s || f) + ' · 地点描述', k: '地点', p: 'p/' + gameId + '/room/' + maps.room[f] + '.html#desc', x: text });
  }
  for (const [f, n] of Object.entries(data.npcs || {})) {
    const chat = (n.chat || []).join(' ');
    const text = strip([n.long || '', chat].join(' '));
    if (text && maps.npc[f]) docs.push({ n: (n.name || f) + ' · 人物描述', k: '人物', p: 'p/' + gameId + '/npc/' + maps.npc[f] + '.html#desc', x: text });
  }
  // 归档与更新索引
  push('全部武功', '归档', 'p/' + gameId + '/list/skills.html', Object.keys(data.skills).length + ' 门武功');
  push('全部绝招', '归档', 'p/' + gameId + '/list/pfms.html', pfmItems.length + ' 个绝招');
  push('门派一览', '归档', 'p/' + gameId + '/list/fams.html', Object.keys(data.fams || {}).length + ' 个门派');
  push('全部人物', '归档', 'p/' + gameId + '/list/npcs.html', Object.keys(data.npcs).length + ' 位人物');
  push('全部物品', '归档', 'p/' + gameId + '/list/items.html', Object.keys(data.items).length + ' 件物品');
  push('全部地点', '归档', 'p/' + gameId + '/list/rooms.html', Object.keys(data.rooms).length + ' 处地点');
  push('资料总目录', '归档', 'p/' + gameId + '/index.html', '静态资料站入口');
  push('更新日志', '更新', 'updates/index.html', '数据变化与功能更新');
  push('游戏帮助原文', '帮助', 'help/index.html', hlist.length + ' 篇游戏内 help 原文');
  push('攻略与指南', '攻略', 'guide/index.html', '全部攻略索引');
  push('专题', '专题', 'topic/index.html', '按主题聚合的攻略与帮助');
  push('反馈与纠错', '帮助', 'feedback.html', '提交资料错误、死链、缺漏或功能建议');
  push('数据体检报告', '归档', 'health.html', '数据质量、缺口与一致性审计摘要');
  push('任务规划', '工具', 'plan/index.html', '每件物品和每门武功怎么拿的几步规划');
  push('任务向导', '工具', 'ask/index.html', '每个 NPC 问话话题：问谁、说什么、前提与奖励');
  push('战斗数值计算器', '工具', 'calc.html', '按源码 skill_power() 与普通攻击公式算命中率和伤害区间');
  push('开放数据', '资料', 'data.html', '数据文件清单、字段说明、页面深链与 CSV 导出');
  push('关于', '资料', 'about.html', '这份百科是什么、数据来源与结论依据');
  push('全部页面', '资料', 'all.html', '按用途分组的全部页面入口');
  push('版本变化', '资料', 'changes.html', '这一版数据和上一版的差异');
  for (const x of (opts.extraIndex || [])) {
    if (x && x.n && x.p) idx.push({ n: String(x.n), k: x.k || '资料', p: String(x.p), d: String(x.d || '').slice(0, 90) });
  }
  for (const x of (opts.extraDocs || [])) {
    if (x && x.n && x.p && x.x) docs.push({ n: String(x.n), k: x.k || '资料', p: String(x.p), tags:x.tags, x: x.k === '藏书阁' ? String(x.x) : String(x.x).slice(0, x.k === '提示原文' ? 400 : 4000) });
  }
  const dedupeDocs = (arr) => {
    const seen = new Map();
    for (const d of arr) {
      const k = d.k + '|' + d.p + '|' + d.n;
      const prev = seen.get(k);
      if (!prev) { seen.set(k, { ...d }); continue; }
      // 同名同页文档合并正文：保留更长的摘要，并把不同的片段接在后面（最多 4000 字）
      const xs = String(prev.x || '').split(' … ');
      for (const part of String(d.x || '').split(' … ')) if (part && !xs.includes(part)) xs.push(part);
      prev.x = xs.join(' … ').slice(0, 4000);
    }
    return [...seen.values()];
  };
  const promptDocs = dedupeDocs(docs.filter((x) => x.k === '提示原文'));
  const coreDocs = dedupeDocs(docs.filter((x) => x.k !== '提示原文'));
  fs.writeFileSync(path.join(out, 'wiki', 'search-index.json'), JSON.stringify(idx));
  fs.writeFileSync(path.join(out, 'wiki', 'search-content.json'), JSON.stringify(coreDocs));
  fs.writeFileSync(path.join(out, 'wiki', 'search-prompts.json'), JSON.stringify(promptDocs));

  // 繁体输入按字转成简体再搜（只用于匹配，不改输入框原样）
  let s2t = {};
  try { s2t = JSON.parse(fs.readFileSync(new URL('./s2t.json', import.meta.url), 'utf8')); } catch {}
  const T2S = {};
  for (const [a, b] of Object.entries((s2t && s2t.map) || {})) {
    if (a.length === 1 && b.length === 1 && a !== b && !T2S[b]) T2S[b] = a;
  }
  const T2S_JSON = JSON.stringify(T2S);

  const p = 'search.html';
  const script = fs.readFileSync(new URL('./search-static.js', import.meta.url), 'utf8').replace('__T2S__', T2S_JSON);
  const body = '<h1>搜索资料</h1><p class="lead">在静态资料站里按名字和全文搜索：武功、人物、物品、地点、门派、绝招、帮助原文、攻略、专题、规则与机制、提示原文和任务剧情书；地点、人物与物品的描述和提示原文也能按全文查。支持多词、繁简通搜、按类别筛选和命中高亮。</p>' +
    '<form class="searchform" id="sform" role="search"><input id="sq" type="search" placeholder="例如：华山剑法、屠龙刀、侠客岛、独孤九剑" aria-label="搜索资料" autocomplete="off"><button type="submit">搜索</button></form>' +
    '<label>藏书阁段落关联 <select id="sfilter" style="max-width:100%"><option value="">不限（全站）</option>'+
      [...new Set(coreDocs.flatMap(x=>x.tags||[]))].sort((a,b)=>a.localeCompare(b,'zh')).map(t=>'<option>'+esc(t)+'</option>').join('')+
      '</select></label><p class="muted">按段落所链接的人物、武学和地点筛选。作品依据选录名单，年份取自注释与公告。</p>' +
    '<div class="skinds" id="skinds" role="group" aria-label="按类别筛选"></div>' +
    '<p class="muted" id="scount" aria-live="polite">正在载入索引…</p>' +
    '<ul class="sresults" id="sres"></ul>' +
    '<p class="muted" id="smore"></p>' +
    '<noscript><p class="muted">这个搜索页需要浏览器启用脚本；没有脚本时可以看<a href="p/' + gameId + '/list/index.html">分类归档</a>或<a href="p/' + gameId + '/index.html">资料总目录</a>。</p></noscript>' +
    '<script>' + script + '</script>';
  const desc = '书剑江湖百科静态资料站搜索：按名称和全文查武功、人物、物品、地点、门派、绝招、帮助原文、攻略与房间入口核对。';
  fs.writeFileSync(path.join(out, 'wiki', p), layout({
    path: p, gameId, title: '搜索资料', desc, made,
    crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '搜索资料' }],
    body, jsonLd: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: '搜索资料 · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } }],
  }));
  return { urls: [absUrl(p)], count: idx.length };
}
