// 静态物品获取与商店全书：商店清单、物品来源索引、配方/生活技能手册、秘籍读书表。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, hashSlug, absUrl, layout, KIND } from './static-shell.mjs';
import { buildMaps } from './static.mjs';

const itemKind = (i) => {
  if (i.book) return '秘籍';
  if (i.wp || i.dmg) return '武器';
  if (i.ap || i.arm != null) return '防具';
  if (i.food) return '食物';
  if (i.water) return '饮水';
  if (i.material) return '材料';
  return '其他';
};
const strip = (h) => String(h || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

export function writeItemBook(data, gameId, out) {
  const { maps, regSlugs, regionKeys } = buildMaps(data);
  const made = data.made || '';
  const dir = path.join(out, 'wiki', 'item');
  fs.mkdirSync(dir, { recursive: true });
  const urls = [], docs = [], index = [];
  const addDoc = (n, k, p, x) => { x = cut(strip(x), 4000); if (n && x) docs.push({ n, k, p, x }); };
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  const link = (from, kind, key, text) => {
    const block = kind === 'skill' ? data.skills : kind === 'npc' ? data.npcs : kind === 'item' ? data.items : kind === 'room' ? data.rooms : null;
    if (!block || !block[key] || !maps[kind] || !maps[kind][key]) return esc(text || (block && block[key] && (block[key].name || block[key].s)) || key);
    return '<a href="' + rel(from, 'p/' + gameId + '/' + KIND[kind].dir + '/' + maps[kind][key] + '.html') + '">' + esc(text || block[key].name || block[key].s || key) + '</a>';
  };
  const itemLink = (from, f, text) => link(from, 'item', f, text || ((data.items[f] || {}).name || f));
  const npcLink = (from, f, text) => link(from, 'npc', f, text || ((data.npcs[f] || {}).name || f));
  const roomLink = (from, f, text) => link(from, 'room', f, text || ((data.rooms[f] || {}).s || f));
  const skillLink = (from, f, text) => link(from, 'skill', f, text || ((data.skills[f] || {}).name || f));
  const guideLink = (from, slug, text) => '<a href="' + rel(from, 'guide/' + slug + '.html') + '">' + esc(text) + '</a>';
  const topicLink = (from, slug, text) => '<a href="' + rel(from, 'topic/' + slug + '.html') + '">' + esc(text) + '</a>';
  const inter = (from, hash, text) => '<a href="' + rel(from, '?g=' + gameId + '#/' + hash) + '">' + esc(text) + '</a>';
  const regionOf = (f) => String(f || '').split('/')[2] || '';
  const regionName = (rk) => ((data.regions || {})[rk] || {}).name || rk || '';
  const regionLink = (from, rk) => regSlugs[rk] ? '<a href="' + rel(from, 'region/' + rk + '.html') + '">' + esc(regionName(rk)) + '</a>' : esc(regionName(rk));
  const table = (heads, rows, cls) => rows ? '<div class="tw"><table' + (cls ? ' class="' + cls + '"' : '') + '><thead><tr>' + heads.map((h) => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' : '';
  const writePage = (name, { title, desc, crumbs, body, jsonLd }) => {
    const p = 'item/' + name;
    const ld = jsonLd || { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title + ' · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title, desc, made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '物品获取全书', to: 'item/index.html' }, ...crumbs],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    return p;
  };

  const items = data.items || {};
  const itemKeys = Object.keys(items);
  const sellers = Object.entries(data.npcs || {}).filter(([, n]) => (n.sell || []).length);
  const soldItems = itemKeys.filter((f) => (items[f].sold || []).length);
  const bookItems = itemKeys.filter((f) => items[f].book).sort((a, b) => {
    const sa = (items[a].book && items[a].book.s) || '', sb = (items[b].book && items[b].book.s) || '';
    return String((data.skills[sa] || {}).name || sa).localeCompare(String((data.skills[sb] || {}).name || sb), 'zh') ||
      ((items[a].book.min || 0) - (items[b].book.min || 0)) || String(items[a].name).localeCompare(String(items[b].name), 'zh');
  });
  const recipes = data.recipes || [];
  const life = data.life || {};
  const recipeItems = new Set(recipes.map((r) => r.f));
  const mallItems = (data.mall && data.mall.items) || [];
  const mallByPath = new Map(mallItems.map((x) => [String(x.id || '').replace(/\.c$/, ''), x]));
  const mallOf = (f) => mallByPath.get(f) || null;
  const DEAD_BOOK_NOTES = data.deadBookNotes || {};
  const deadBookNote = (f, i) => (i && i.book && DEAD_BOOK_NOTES[f]) ? DEAD_BOOK_NOTES[f] : '';

  // 物品来源短句（给索引页和搜索摘要共用）
  const sourceGroups = (f, i, p, maxLinks) => {
    const lim = maxLinks || 8;
    const gs = [];
    const add = (label, arr) => { if (arr && arr.length) gs.push([label, arr]); };
    add('元宝商城', mallOf(f) ? [((mallOf(f).noShop ? '元宝商城（不摆出来）· ' : '元宝商城 · ') + (mallOf(f).yuanbao != null ? mallOf(f).yuanbao + ' 元宝' : ''))] : []);
    add('商店有卖', (i.sold || []).map((x) => npcLink(p, x)));
    add('身上带着', (i.carried || []).map((x) => npcLink(p, x)));
    add('打倒掉落', (i.drop || []).map((x) => npcLink(p, x)));
    add('地上捡到', (i.found || []).map((x) => roomLink(p, x)));
    add('随机刷出', (i.randFound || []).map((x) => roomLink(p, x)));
    add('钓鱼获得', (i.fishAt || []).map((x) => roomLink(p, x)));
    add('房间机关', i.roomAct ? [rel(p, 'item/where.html') ? '房间机关触发' : ''] : []);
    add('问话给', i.askGive ? ['问话索取或交物时给'] : []);
    add('剧情给', i.storyGive ? ['剧情动作给'] : []);
    add('活动发放', i.eventGift ? ['活动/系统发放'] : []);
    add('宝箱开出', i.boxGive ? ['宝箱或礼包开出'] : []);
    add('任务生成/奖励', i.quest ? [i.questRare ? '师门稀有奖励' : '师门任务奖励'] : (i.questSpawn ? ['任务生成'] : []));
    add('积分兑换', i.pointsShop ? ['积分商店兑换'] : []);
    add('计划购买', i.planBuy ? ['计划/托人买'] : []);
    add('连续签到', i.dailyGift ? ['连续签到奖励'] : []);
    add('婚礼赠送', i.marryGift ? ['婚礼赠送'] : []);
    add('分割获得', i.partOf ? ['分割获得'] : []);
    add('打倒交出', i.killGive ? ['打倒后交出'] : []);
    add('随机产出', i.randRoom ? ['随机产出'] : []);
    add('随机给', i.randNpc ? ['NPC 随机给'] : []);
    add('宝石合成', i.gemMake ? ['宝石合成'] : []);
    add('宝石产出', i.gemFrom ? ['宝石产出'] : []);
    add('配方炼制', i.recipe ? ['按配方配药/炼制'] : []);
    add('副本产出', i.fuben ? ['副本相关'] : []);
    add('源码生成', i.made ? ['源码生成/初始化'] : []);
    add('随机生成', i.dyn && i.dyn.how ? [i.dyn.how] : (i.dyn ? ['按源码随机生成'] : []));
    add('秘籍', i.book ? ['可读 ' + i.book.min + '–' + i.book.max + ' 级'] : []);
    return gs.map(([label, arr]) => ({ label, links: arr.slice(0, lim), more: Math.max(0, arr.length - lim) }));
  };

  // ---------- 物品来源索引（按物品查来源） ----------
  {
    const p = 'item/where.html';
    const rows = [];
    const itemDocs = [];
    for (const f of itemKeys.slice().sort((a, b) => String(items[a].name).localeCompare(String(items[b].name), 'zh') || a.localeCompare(b))) {
      const i = items[f];
      const gs = sourceGroups(f, i, p, 6);
      const aid = 'src-' + hashSlug(f, 'isrc');
      const cells = gs.map((g) => '<b>' + esc(g.label) + '</b>：' + g.links.join('、') + (g.more ? ' 等 ' + g.more + ' 处' : '')).join('；');
      rows.push('<tr id="' + aid + '"><td>' + itemLink(p, f) + '<br><span class="muted"><code>' + esc(f) + '</code></span></td><td>' + esc(itemKind(i)) + '</td>' +
        '<td class="n">' + (i.value ? Number(i.value).toLocaleString('en-US') : '—') + '</td><td>' + (cells || '<span class="muted">暂无静态来源记录</span>') + (deadBookNote(f, i) ? '<br><span class="muted">' + esc(deadBookNote(f, i)) + '</span>' : '') + '</td></tr>');
      const plainGs = sourceGroups(f, i, p, 99).map((g) => g.label + '：' + g.links.map((h) => strip(h)).join('、') + (g.more ? ' 等' : '')).join('；');
      itemDocs.push({ n: (i.name || f) + ' · 物品来源', k: '物品来源', p: p + '#' + aid, x: [i.name, 'id ' + (i.ids || []).join(' '), itemKind(i), i.long || '', plainGs].join(' ') });
    }
    const body = '<h1>物品来源索引</h1><p class="lead">全部 ' + rows.length + ' 件物品的来源：商店、NPC 携带、掉落、地上、随机刷出、钓鱼，以及任务、剧情、配方、活动等。</p>' +
      '<div class="chips"><a class="tag" href="index.html">物品全书目录</a><a class="tag" href="shops.html">商店清单 →</a><a class="tag" href="craft.html">配方与采集 →</a><a class="tag" href="books.html">秘籍读书 →</a></div>' +
      '<div class="note">来源按源码字段归类：sold（商店出售）、carried（NPC 携带）、drop（打倒掉落）、found（地上拾取）、randFound（随机刷出）、fishAt（钓鱼）、recipe（配药或烹饪）等。</div>' +
      table(['物品', '类别', '价值', '来源'], rows.join('')) +
      '<p class="muted">可在<a href="' + rel(p, 'search.html') + '">全站搜索</a>中按物品名或来源查询；商店列表见<a href="shops.html">商店清单</a>。</p>';
    writePage('where.html', { title: '物品来源索引', desc: '书剑江湖物品来源索引：每件物品的商店、掉落、位置、任务、活动、配方等获取方式。', crumbs: [{ name: '物品来源索引' }], body });
    addDoc('物品来源索引 · 全书', '物品来源', p, body);
    for (const d of itemDocs) docs.push(d);
    index.push({ n: '物品来源索引', k: '物品全书', p, d: rows.length + ' 件物品的商店、掉落、地点与获取方式' });
  }

  // ---------- 商店清单 ----------
  {
    const p = 'item/shops.html';
    const buyRows = soldItems.slice().sort((a, b) => String(items[a].name).localeCompare(String(items[b].name), 'zh')).map((f) => {
      const i = items[f];
      const sellersHtml = (i.sold || []).map((x) => npcLink(p, x) + (data.npcs[x] && data.npcs[x].at && data.npcs[x].at[0] ? '（' + roomLink(p, data.npcs[x].at[0], (data.rooms[data.npcs[x].at[0]] || {}).s || data.npcs[x].at[0]) + '）' : '')).join('、');
      return '<tr><td>' + itemLink(p, f) + '</td><td>' + esc(itemKind(i)) + '</td><td class="n">' + (i.value ? Number(i.value).toLocaleString('en-US') : '—') + '</td><td>' + sellersHtml + '</td></tr>';
    }).join('');
    const byReg = new Map();
    for (const [f, n] of sellers) {
      const at = (n.at || [])[0] || '';
      const rk = regionOf(at) || '';
      if (!byReg.has(rk)) byReg.set(rk, []);
      byReg.get(rk).push([f, n]);
    }
    const regSections = [...byReg.entries()].sort((a, b) => regionName(a[0]).localeCompare(regionName(b[0]), 'zh')).map(([rk, list2]) => {
      const rows = list2.sort((a, b) => String(a[1].name).localeCompare(String(b[1].name), 'zh')).map(([f, n]) => {
        const inv = (n.sell || []).map((x) => itemLink(p, x)).join('、');
        const at = (n.at || [])[0];
        return '<tr><td>' + npcLink(p, f) + (n.title ? '<br><span class="muted">' + esc(n.title) + '</span>' : '') + '</td><td>' + (at && data.rooms[at] ? roomLink(p, at) : '—') + '</td><td>' + ((n.sell || []).length) + '</td><td>' + inv + '</td></tr>';
      }).join('');
      return '<h3>' + (rk && regSlugs[rk] ? regionLink(p, rk) : esc(regionName(rk) || '其他 / 未记位置')) + '（' + list2.length + ' 位商人）</h3>' +
        table(['商人', '位置', '种数', '卖什么'], rows);
    }).join('');
    const body = '<h1>商店清单</h1><p class="lead">' + sellers.length + ' 位商人、' + soldItems.length + ' 件商品，分为按物品查找商人和按区域列出商人。</p>' +
      '<div class="chips"><a class="tag" href="index.html">物品全书目录</a><a class="tag" href="where.html">物品来源索引 →</a><a class="tag" href="craft.html">配方与采集 →</a></div>' +
      '<h2>按物品查找商人（物品 → 商人）</h2><p class="muted">按物品名排序，括号内为商人的常驻位置。</p>' + table(['物品', '类别', '价值', '哪里买'], buyRows) +
      '<h2>商人清单（按区域）</h2>' + (regSections || '<p class="muted">没有找到商人。</p>') +
      '<p class="muted">商店售价还会受商店系统、阵营和买卖规则影响，见' + guideLink(p, 'money', '赚钱') + '和' + guideLink(p, 'life', '生活技能') + '。</p>';
    writePage('shops.html', { title: '商店清单', desc: '书剑江湖商店清单：' + sellers.length + ' 位商人、' + soldItems.length + ' 件商品，按物品和区域两种方式查。', crumbs: [{ name: '商店清单' }], body });
    addDoc('商店清单 · 全书', '物品全书', p, body);
    for (const f of soldItems) {
      const i = items[f];
      addDoc((i.name || f) + ' · 商店有卖', '物品来源', p, i.name + ' 由 ' + (i.sold || []).map((x) => ((data.npcs[x] || {}).name || x)).join('、') + ' 出售');
    }
    index.push({ n: '商店清单', k: '物品全书', p, d: sellers.length + ' 位商人 · ' + soldItems.length + ' 件商品，按物品和区域查' });
  }

  // ---------- 配方与生活技能 ----------
  {
    const p = 'item/craft.html';
    const recipeRows = recipes.map((r) => {
      const herbs = (r.herbs || []).map(([h, n]) => itemLink(p, h) + (n > 1 ? ' ×' + n : '')).join('、');
      const reqs = (r.reqs || []).map(([sk, lv]) => skillLink(p, sk) + ' ≥ ' + lv).join('；');
      return '<tr><td>' + itemLink(p, r.f) + '</td><td>' + (reqs || '—') + '</td><td>' + (herbs || '—') + '</td>' +
        '<td class="n">' + (r.neili != null ? r.neili : '—') + '</td><td class="n">' + (r.jing != null ? r.jing : '—') + '</td><td class="n">' + (r.time != null ? r.time : '—') + '</td><td class="n">' + (r.min != null ? r.min : '—') + '</td></tr>';
    }).join('');
    const cook = life.cooking || {};
    const dishList = (cook.dishes || []).map((d) => esc(d.n) + (d.ids && d.ids.length ? ' <span class="muted">（' + esc(d.ids.join(' / ')) + '）</span>' : '')).join('、');
    const fishing = life.fishing || {};
    const fishRows = itemKeys.filter((f) => (items[f].fishAt || []).length).map((f) => {
      const i = items[f];
      const regs = [...new Set((i.fishAt || []).map((r) => regionOf(r)))].map((rk) => regionLink(p, rk)).join('、');
      return '<tr><td>' + itemLink(p, f) + '</td><td>' + (i.fishAt || []).map((r) => roomLink(p, r)).join('、') + '</td><td>' + regs + '</td><td class="n">' + (i.value ? i.value : '—') + '</td></tr>';
    }).join('');
    const repair = life.repair || {};
    const matRows = (repair.materials || []).map((m) => '<tr><td><code>' + esc(m.m) + '</code></td><td class="n">' + esc(m.stable) + '</td><td>' + (m.noRepair ? esc(String(m.noRepair).trim()) : '—') + '</td><td>' + (m.typo ? esc(m.typo) : '') + '</td></tr>').join('');
    const alc = life.alchemy || {};
    const gather = alc.gather || {};
    const gatherHtml = '<div class="tw"><table class="kv">' +
      '<tr><th>采药房间</th><td>' + (gather.room && data.rooms[gather.room] ? roomLink(p, gather.room) : esc(gather.room || '—')) + '</td></tr>' +
      '<tr><th>命令</th><td><code>' + esc(gather.cmd || '—') + '</code></td></tr>' +
      '<tr><th>门槛</th><td>经验 ≥ ' + (gather.expMin != null ? Number(gather.expMin).toLocaleString('en-US') : '—') + '，精神 ≥ ' + (gather.jingMin || '—') + '，气血 ≥ ' + (gather.qiMin || '—') + '</td></tr>' +
      '<tr><th>每次</th><td>' + (gather.ticks || '—') + ' 次 × ' + (gather.tickSec || '—') + ' 秒；每次耗 ' + ((gather.drain || []).join('/') || '—') + ' 精神/气血，得经验 ' + ((gather.exp || []).join('–') || '—') + '，潜能惩罚 ' + (gather.potPenalty != null ? gather.potPenalty : '—') + '</td></tr>' +
      '<tr><th>刷新</th><td>' + (gather.regrow != null ? '约 ' + gather.regrow + ' 秒；' : '') + '危险判定 ' + (gather.dangerRoll != null ? gather.dangerRoll : '—') + '；药材 ' + (gather.herb && data.items[gather.herb] ? itemLink(p, gather.herb) : esc(gather.herb || '—')) + '</td></tr>' +
      '<tr><th>源码</th><td><code>' + esc(gather.source || '') + '</code></td></tr></table></div>';
    const body = '<h1>配方与采集手册</h1><p class="lead">配药 ' + recipes.length + ' 张配方，另有烹饪、钓鱼、采药与修理的阈值和产出。</p>' +
      '<div class="chips"><a class="tag" href="index.html">物品全书目录</a><a class="tag" href="where.html">物品来源索引 →</a><a class="tag" href="shops.html">商店清单 →</a></div>' +
      '<h2>配药配方（' + recipes.length + ' 张）</h2>' +
      (recipeRows ? table(['炼成', '所需技能', '药材', '内力', '精神', '时间', '最低评估'], recipeRows) : '<p class="muted">没有配方数据。</p>') +
      '<p class="muted">配药的技能、失败和稀有丹规则见' + guideLink(p, 'life', '生活技能') + '和' + inter(p, 'make', '交互版配药页') + '。</p>' +
      '<h2>采药</h2>' + gatherHtml +
      '<h2>钓鱼</h2>' +
      '<div class="tw"><table class="kv">' +
      '<tr><th>工具</th><td>钓竿 ' + (fishing.rod && data.items[fishing.rod] ? itemLink(p, fishing.rod) : esc(fishing.rod || '—')) + ' · 鱼饵 ' + (fishing.bait && data.items[fishing.bait] ? itemLink(p, fishing.bait) : esc(fishing.bait || '—')) + ' · 火折 ' + (fishing.fire && data.items[fishing.fire] ? itemLink(p, fishing.fire) : esc(fishing.fire || '—')) + ' · 木材 ' + (fishing.wood && data.items[fishing.wood] ? itemLink(p, fishing.wood) : esc(fishing.wood || '—')) + '</td></tr>' +
      '<tr><th>卖竿的商人</th><td>' + (fishing.vendor && data.npcs[fishing.vendor] ? npcLink(p, fishing.vendor) : esc(fishing.vendor || '—')) + '</td></tr>' +
      '<tr><th>经验区间</th><td>' + (fishing.expMin != null ? Number(fishing.expMin).toLocaleString('en-US') + '–' + Number(fishing.expMax).toLocaleString('en-US') : '—') + '，每次 +' + ((fishing.expGain || []).join('–') || '—') + '，潜能 ÷ ' + (fishing.potDiv != null ? fishing.potDiv : '—') + '</td></tr>' +
      '<tr><th>鱼</th><td>重量 ' + ((fishing.fish && fishing.fish.weight || []).join('–') || '—') + '，价值 ÷ ' + (fishing.fish && fishing.fish.valueDiv || '—') + '，死亡/腐烂/消失窗口 ' + ([fishing.fish && fishing.fish.die, fishing.fish && fishing.fish.decay, fishing.fish && fishing.fish.vanish].filter(Boolean).map((x) => x.join('–')).join(' / ') || '—') + '</td></tr>' +
      '<tr><th>加工</th><td>烤鱼 ' + (fishing.cooked && data.items[fishing.cooked.path] ? itemLink(p, fishing.cooked.path) : esc(fishing.cooked && fishing.cooked.path || '—')) + '（食物 ' + (fishing.cooked && fishing.cooked.food) + '，饮水 ' + (fishing.cooked && fishing.cooked.supply) + '）</td></tr>' +
      '<tr><th>源码</th><td><code>' + esc(fishing.source || '') + '</code></td></tr></table></div>' +
      (fishRows ? table(['鱼', '在哪些水域钓到', '区域', '价值'], fishRows) : '') +
      '<h2>烹饪</h2>' +
      '<div class="tw"><table class="kv">' +
      '<tr><th>技能</th><td>' + (cook.skill && data.skills[cook.skill] ? skillLink(p, cook.skill) : esc(cook.skill || '—')) + ' ≥ ' + (cook.reqSkill || '—') + '</td></tr>' +
      '<tr><th>材料</th><td>' + (cook.material ? esc(cook.material.name) + '（' + (cook.material.value || '') + ' 文）' : '—') + '</td></tr>' +
      '<tr><th>菜肴</th><td>' + (cook.dish ? esc(cook.dish.name) + '：食物 ' + cook.dish.food + '，饮水 ' + cook.dish.supply : '—') + '</td></tr>' +
      '<tr><th>菜名</th><td>' + (dishList || '—') + '</td></tr>' +
      '<tr><th>打杂工作</th><td>' + (cook.job ? '经验 ' + Number(cook.job.expMin).toLocaleString('en-US') + '–' + Number(cook.job.expMax).toLocaleString('en-US') + '，金钱 ' + (cook.job.money || []).join('–') + '，技能 +' + (cook.job.skillGain || []).join('–') + '，学价 ' + cook.job.learnPrice : '—') + '</td></tr>' +
      '<tr><th>源码</th><td><code>' + esc(cook.source || '') + '</code></td></tr></table></div>' +
      '<h2>修理</h2>' +
      '<div class="tw"><table class="kv">' +
      '<tr><th>磨损与费用</th><td>磨损除数 ' + (repair.wearDiv != null ? repair.wearDiv : '—') + '，费用下限 ' + (repair.costMin != null ? repair.costMin : '—') + '，费用倍率 ' + (repair.costMul != null ? repair.costMul : '—') + '，铁匠忙 ' + ((repair.smithBusy || []).join('–') || '—') + ' 秒</td></tr>' +
      '<tr><th>源码</th><td><code>' + esc(repair.source || '') + '</code></td></tr></table></div>' +
      table(['材料', '稳定值', '不能修时的提示', '备注'], matRows) +
      '<h2>相关</h2><p class="linklist">' + guideLink(p, 'life', '生活技能') + ' ' + guideLink(p, 'money', '赚钱') + ' ' + guideLink(p, 'forge', '铸造与宝石') + ' ' + topicLink(p, 'wupin', '物品与秘籍专题') + ' ' + inter(p, 'make', '交互版配药') + '</p>';
    writePage('craft.html', { title: '配方与采集手册', desc: '书剑江湖配方与采集手册：' + recipes.length + ' 张配药配方、采药、钓鱼、烹饪和修理的规则与产出。', crumbs: [{ name: '配方与采集手册' }], body });
    addDoc('配方与采集手册 · 全书', '物品全书', p, body);
    for (const r of recipes) addDoc(((items[r.f] || {}).name || r.f) + ' · 配方', '物品来源', p, ((items[r.f] || {}).name || r.f) + ' 需要 ' + (r.herbs || []).map(([h, n]) => ((items[h] || {}).name || h) + '×' + n).join(' ') + ' ' + (r.reqs || []).map(([s, lv]) => ((data.skills[s] || {}).name || s) + '≥' + lv).join(' '));
    index.push({ n: '配方与采集手册', k: '物品全书', p, d: recipes.length + ' 张配药配方 · 采药 · 钓鱼 · 烹饪 · 修理' });
  }

  // ---------- 秘籍读书 ----------
  {
    const p = 'item/books.html';
    const rows = bookItems.map((f) => {
      const i = items[f], bk = i.book || {};
      const src = sourceGroups(f, i, p, 3).map((g) => g.label + '：' + g.links.join('、') + (g.more ? ' 等' : '')).join('；');
      return '<tr><td>' + itemLink(p, f) + '<br><span class="muted"><code>' + esc(f) + '</code></span></td>' +
        '<td>' + (bk.s && data.skills[bk.s] ? skillLink(p, bk.s) : esc(bk.s || '—')) + '</td>' +
        '<td class="n">' + esc([bk.min, bk.max].join('–')) + '</td>' +
        '<td class="n">' + (bk.exp ? Number(bk.exp).toLocaleString('en-US') : '—') + '</td>' +
        '<td class="n">' + (bk.jing != null ? bk.jing : '—') + '</td>' +
        '<td class="n">' + (bk.diff != null ? bk.diff : '—') + '</td>' +
        '<td>' + (src || '—') + (deadBookNote(f, i) ? '<br><span class="muted">' + esc(deadBookNote(f, i)) + '</span>' : '') + '</td></tr>';
    }).join('');
    const body = '<h1>秘籍读书表</h1><p class="lead">' + bookItems.length + ' 本可读秘籍，对应武功、可读等级、经验/精神门槛和获取来源；零引用或仅商城来源的秘籍在来源列注明。</p>' +
      '<div class="chips"><a class="tag" href="index.html">物品全书目录</a><a class="tag" href="where.html">物品来源索引 →</a><a class="tag" href="shops.html">商店清单 →</a></div>' +
      table(['秘籍', '对应武功', '可读等级', '经验', '精神', '难度', '获取来源（前 3 处）'], rows) +
      '<p class="muted">读书的具体公式、18:00 清理和随机子剑法规则见' + guideLink(p, 'books', '秘籍与读书') + '。</p>';
    writePage('books.html', { title: '秘籍读书表', desc: '书剑江湖秘籍读书表：' + bookItems.length + ' 本可读秘籍的对应武功、可读等级、门槛与获取来源。', crumbs: [{ name: '秘籍读书表' }], body });
    addDoc('秘籍读书表 · 全书', '物品全书', p, body);
    index.push({ n: '秘籍读书表', k: '物品全书', p, d: bookItems.length + ' 本可读秘籍的对应武功、等级与来源' });
  }

  // ---------- 全书目录 ----------
  {
    const p = 'item/index.html';
    const kindCount = {};
    for (const f of itemKeys) kindCount[itemKind(items[f])] = (kindCount[itemKind(items[f])] || 0) + 1;
    const kindRows = Object.entries(kindCount).sort((a, b) => b[1] - a[1]).map(([k, n]) => '<tr><td>' + esc(k) + '</td><td class="n">' + n + '</td></tr>').join('');
    const sourceCount = itemKeys.filter((f) => sourceGroups(f, items[f], p, 1).length).length;
    const cards = [
      ['where.html', '物品来源索引', itemKeys.length + ' 件物品的商店、掉落、地点与任务等来源'],
      ['shops.html', '商店清单', sellers.length + ' 位商人、' + soldItems.length + ' 件商品，按物品和区域查'],
      ['craft.html', '配方与采集手册', recipes.length + ' 张配药配方 · 采药 · 钓鱼 · 烹饪 · 修理'],
      ['books.html', '秘籍读书表', bookItems.length + ' 本可读秘籍的等级、门槛和来源'],
    ];
    const body = '<h1>物品获取与商店全书</h1><p class="lead">从「怎么拿到这件东西」出发整理物品：' + itemKeys.length + ' 件物品、' + sellers.length + ' 位商人、' + recipes.length + ' 张配方和 ' + bookItems.length + ' 本秘籍。</p>' +
      '<div class="cards">' + cards.map(([h, t, d]) => '<a class="card" href="' + h + '"><b>' + esc(t) + '</b><span>' + esc(d) + '</span></a>').join('') + '</div>' +
      '<h2>物品类别</h2>' + table(['类别', '物品数'], kindRows) +
      '<h2>相关页面</h2><p class="linklist">' + guideLink(p, 'books', '秘籍与读书') + ' ' + guideLink(p, 'life', '生活技能') + ' ' + guideLink(p, 'money', '赚钱') + ' ' + guideLink(p, 'quest', '任务与师门任务') + ' ' + topicLink(p, 'wupin', '物品与秘籍专题') + ' ' +
      '<a href="' + rel(p, 'p/' + gameId + '/list/items.html') + '">全部物品列表</a> ' + '<a href="' + rel(p, 'p/' + gameId + '/index.html') + '">资料总目录</a> ' + inter(p, 'items', '交互版物品页') + '</p>';
    writePage('index.html', { title: '物品获取与商店全书', desc: '书剑江湖物品获取与商店全书：物品来源索引、商店清单、配方与采集手册、秘籍读书表。', crumbs: [{ name: '目录' }], body });
    addDoc('物品获取与商店全书 · 目录', '物品全书', p, body);
    index.unshift({ n: '物品获取与商店全书', k: '物品全书', p, d: itemKeys.length + ' 件物品 · ' + sellers.length + ' 位商人 · ' + recipes.length + ' 张配方与 ' + bookItems.length + ' 本秘籍' });
  }

  return { urls, docs, index };
}
