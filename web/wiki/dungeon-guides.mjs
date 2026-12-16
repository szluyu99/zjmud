// 静态副本与迷宫图文攻略全书：为每个副本/迷宫生成可点击 SVG 平面图、逐间出口、
// 入口条件与备注、怪物/掉落和宝箱物品，并链回区域导览与攻略。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, hashSlug, absUrl, layout, KIND } from './static-shell.mjs';
import { buildMaps } from './static.mjs';

const DIRS = {
  north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0], northeast: [1, -1], northwest: [-1, -1], southeast: [1, 1], southwest: [-1, 1],
  up: [0, -1], down: [0, 1], enter: [1, 0], out: [-1, 0], northup: [0, -1], southup: [0, 1], eastup: [1, 0], westup: [-1, 0],
  northdown: [0, 1], southdown: [0, -1], eastdown: [-1, 0], westdown: [1, 0],
  '乾': [-1, -1], '兑': [1, -1], '离': [0, -1], '震': [1, 0], '巽': [1, 1], '坎': [0, 1], '艮': [-1, 1], '坤': [-1, 0],
};
const DIR_NAMES = { north: '北', south: '南', east: '东', west: '西', northeast: '东北', northwest: '西北', southeast: '东南', southwest: '西南',
  up: '上', down: '下', enter: '进', out: '出', northup: '北上', southup: '南上', eastup: '东上', westup: '西上',
  northdown: '北下', southdown: '南下', eastdown: '东下', westdown: '西下' };
const strip = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

function layoutSubset(allRooms, subset) {
  const inside = new Set(subset), pos = new Map(), used = new Set();
  const K = (x, y) => x + ',' + y;
  let maxY = -Infinity;
  for (const start of subset) {
    if (pos.has(start)) continue;
    let sy = used.size ? maxY + 2 : 0;
    while (used.has(K(0, sy))) sy++;
    pos.set(start, [0, sy]); used.add(K(0, sy)); maxY = Math.max(maxY, sy);
    const q = [start];
    while (q.length) {
      const u = q.shift(), [ux, uy] = pos.get(u), r = allRooms[u];
      if (!r) continue;
      const edges = [];
      for (const [d, t] of Object.entries(r.e || {})) if (inside.has(t) && t !== u) edges.push([d, t]);
      for (const x of (r.x || [])) if (x && inside.has(x.t) && x.t !== u) edges.push([x.d || x.c || 'east', x.t]);
      for (const [d, t] of edges) {
        if (pos.has(t)) continue;
        const v = DIRS[d] || [1, 0];
        let cx = ux + v[0], cy = uy + v[1];
        if (used.has(K(cx, cy))) {
          let found = null;
          for (let rad = 1; rad < 60 && !found; rad++) {
            for (let dx = -rad; dx <= rad && !found; dx++) for (let dy = -rad; dy <= rad && !found; dy++) {
              if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
              if (!used.has(K(cx + dx, cy + dy))) found = [cx + dx, cy + dy];
            }
          }
          if (found) { cx = found[0]; cy = found[1]; } else cy += 1;
        }
        if (used.has(K(cx, cy))) continue;
        pos.set(t, [cx, cy]); used.add(K(cx, cy)); maxY = Math.max(maxY, cy); q.push(t);
      }
    }
  }
  if (!pos.size) return { pos, w: 1, h: 1 };
  const xs = [...pos.values()].map((p) => p[0]), ys = [...pos.values()].map((p) => p[1]);
  const minx = Math.min(...xs), miny = Math.min(...ys), out = new Map();
  for (const [f, [x, y]] of pos) out.set(f, [x - minx, y - miny]);
  return { pos: out, w: Math.max(...[...out.values()].map((p) => p[0])) + 1, h: Math.max(...[...out.values()].map((p) => p[1])) + 1 };
}

const DUNGEONS = [
  { key: 'heifeng', name: '黑风寨', kind: '副本', prefixes: ['/d/fuben/heifeng/'], region: 'fuben', fubenKey: 'heifeng', guides: ['fuben', 'room-entry', 'quest'],
    intro: '藏宝图开启的限时副本：30 分钟、最多 5 人，固定图在扬州郊外旧点，随机图由东方使者或飞贼给出。' },
  { key: 'wolong', name: '卧龙堡', kind: '副本', prefixes: ['/d/fuben/wolong/'], region: 'fuben', fubenKey: 'wolong', guides: ['fuben', 'room-entry', 'quest'],
    intro: '卧龙令开启的限时副本：30 分钟、单人可进，卧龙令来自商城并在指定房间 use。' },
  { key: 'canglong', name: '藏龙岛（源码未接通）', kind: '副本', prefixes: ['/d/fuben/canglong/'], region: 'fuben', fubenKey: 'canglong', guides: ['fuben', 'room-entry', 'unconnected'],
    intro: '源码里有 17 间藏龙岛房间和高级藏宝图，但 fubend 没有注册 canglong 副本，正常玩家无法进入；这里按源码残留列出，不当作可玩副本。' },
  { key: 'meizhuang', name: '梅庄与密道', kind: '迷宫', prefixes: ['/d/meizhuang/'], region: 'meizhuang', guides: ['meizhuang', 'room-entry', 'fly'],
    intro: '杭州梅庄的庄院、百木园迷宫和地下密道，部分房间靠单向出口或暗门连接，另有湖岸/古皇陵等无入口房间。' },
  { key: 'xiakedao', name: '侠客岛', kind: '迷宫', prefixes: ['/d/xiakedao/'], region: 'xiakedao', guides: ['xiakedao', 'room-entry', 'fly'],
    intro: '从南海渔港坐船到海滩，再沿山路、石洞与石室前进；岛上多间房需要攀爬、推门、辟水珠或按石壁提示进入。' },
  { key: 'bagua', name: '少林八卦阵与万古寒潭', kind: '迷宫', prefixes: ['/d/shaolin/bagua', '/d/shaolin/hantan'], region: 'shaolin', guides: ['room-entry', 'fly', 'fight'],
    intro: '少林暗道 enter 进八卦阵，按 18 步机关顺序走到阵心；阵心 enter tan 要携带辟水灵珠，进寒潭后按 10 秒、5 秒下沉。' },
  { key: 'taohua', name: '桃花岛', kind: '迷宫', prefixes: ['/d/taohua/'], region: 'taohua', guides: ['room-entry', 'fly', 'xiakedao'],
    intro: '嘉兴海港找老船夫出海到桃花岛海滩，经迷阵进入庄内；岛上另有兵器室、厨房和比武场。' },
  { key: 'quanzhou', name: '泉州与台湾船线', kind: '迷宫', prefixes: ['/d/quanzhou/'], region: 'quanzhou', guides: ['room-entry', 'fly', 'xiakedao'],
    intro: '泉州城、海港、澎湖与台湾船线；海港、猪圈等特殊房间有自己的进入条件。' },
];

export function writeDungeonGuides(data, gameId, out) {
  const { maps, regSlugs } = buildMaps(data);
  const made = data.made || '';
  const dir = path.join(out, 'wiki', 'dungeon');
  fs.mkdirSync(dir, { recursive: true });
  const urls = [], docs = [], index = [];
  const addDoc = (n, k, p, x) => { x = cut(strip(x), 4500); if (n && x) docs.push({ n, k, p, x }); };
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  const link = (from, kind, key, text) => {
    const block = kind === 'skill' ? data.skills : kind === 'npc' ? data.npcs : kind === 'item' ? data.items : kind === 'room' ? data.rooms : null;
    if (!block || !block[key] || !maps[kind] || !maps[kind][key]) return esc(text || (block && block[key] && (block[key].name || block[key].s)) || key);
    return '<a href="' + rel(from, 'p/' + gameId + '/' + KIND[kind].dir + '/' + maps[kind][key] + '.html') + '">' + esc(text || block[key].name || block[key].s || key) + '</a>';
  };
  const roomLink = (from, f, text) => link(from, 'room', f, text || ((data.rooms[f] || {}).s || f));
  const npcLink = (from, f, text) => link(from, 'npc', f, text || ((data.npcs[f] || {}).name || f));
  const itemLink = (from, f, text) => link(from, 'item', f, text || ((data.items[f] || {}).name || f));
  const guideLink = (from, slug, text) => '<a href="' + rel(from, 'guide/' + slug + '.html') + '">' + esc(text) + '</a>';
  const topicLink = (from, slug, text) => '<a href="' + rel(from, 'topic/' + slug + '.html') + '">' + esc(text) + '</a>';
  const inter = (from, hash, text) => '<a href="' + rel(from, '?g=' + gameId + '#/' + hash) + '">' + esc(text) + '</a>';
  const regionLink = (from, rk, text) => regSlugs[rk] ? '<a href="' + rel(from, 'region/' + rk + '.html') + '">' + esc(text || ((data.regions[rk] || {}).name || rk)) + '</a>' : esc(text || rk);
  const table = (heads, rows, cls) => rows ? '<div class="tw"><table' + (cls ? ' class="' + cls + '"' : '') + '><thead><tr>' + heads.map((h) => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' : '';
  const writePage = (name, { title, desc, crumbs, body, jsonLd }) => {
    const p = 'dungeon/' + name;
    const ld = jsonLd || { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title + ' · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title, desc, made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '副本与迷宫图解', to: 'dungeon/index.html' }, ...crumbs],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    return p;
  };

  const rooms = data.rooms || {};
  const F = data.fuben || {};
  const guidesName = { fuben: '副本：黑风寨、卧龙堡与藏宝图', meizhuang: '梅庄密道与密室', xiakedao: '侠客岛怎么去', 'room-entry': '地图未覆盖房间入口核对', fly: '飞行与赶路', fight: '打斗', quest: '任务与师门任务', unconnected: '未接通内容库' };
  const dungeonInfo = [];

  for (const D of DUNGEONS) {
    const p = 'dungeon/' + D.key + '.html';
    const subset = Object.keys(rooms).filter((f) => rooms[f] && D.prefixes.some((pre) => f.startsWith(pre))).sort();
    const inside = new Set(subset);
    const L = layoutSubset(rooms, subset);
    const cell = 22, pad = 2;
    const entMap = data.roomEntry || {};
    const flySet = new Set((data.fly || []).map((x) => x.room));
    const cellsSvg = subset.map((f) => {
      const c = L.pos.get(f); if (!c) return '';
      const title = ((rooms[f] || {}).s || f) + (entMap[f] ? ' · 特殊入口' : '') + (flySet.has(f) ? ' · 飞行点' : '');
      const rect = '<rect x="' + (c[0] * cell + 1) + '" y="' + (c[1] * cell + 1) + '" width="' + (cell - 2) + '" height="' + (cell - 2) + '" rx="3"/>';
      const cls = [entMap[f] ? 'sp' : '', flySet.has(f) ? 'fly' : ''].filter(Boolean).join(' ');
      const href = maps.room[f] ? rel(p, 'p/' + gameId + '/room/' + maps.room[f] + '.html') : '';
      const inner = '<title>' + esc(title) + '</title>' + rect;
      return href ? '<a href="' + href + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + inner + '</a>' : '<g' + (cls ? ' class="' + cls + '"' : '') + '>' + inner + '</g>';
    }).join('');
    const mapHtml = subset.length >= 1
      ? '<svg class="regmap dungeonmap" width="' + (L.w * cell * 2) + '" height="' + (L.h * cell * 2) + '" viewBox="0 0 ' + (L.w * cell + pad) + ' ' + (L.h * cell + pad) + '" role="img" aria-label="' + esc(D.name) + '平面图，共 ' + subset.length + ' 间房" xmlns="http://www.w3.org/2000/svg">' + cellsSvg + '</svg>' +
        '<p class="muted reglegend">共 ' + subset.length + ' 间房，每格一间，点格子打开地点页；金色边框是需特殊入口的房间，蓝色边框是飞行落脚点。平面图按房间出口和特殊动作自动排布，用来认连通关系，不保证与游戏内坐标完全一致。也可以在' + inter(p, 'atlas/' + encodeURIComponent(D.region || ''), '交互版看全景图') + '或' + inter(p, 'route?to=' + encodeURIComponent(subset[0] || ''), '用路线规划走进去') + '。</p>'
      : '<p class="muted">这个条目在资料里没有房间。</p>';

    // 入口说明与特殊通道：按文案去重
    const entGroups = new Map();
    for (const f of subset) {
      const e = entMap[f]; if (!e) continue;
      const k = e.label + '|' + e.short + '|' + e.detail;
      if (!entGroups.has(k)) entGroups.set(k, { ...e, rooms: [] });
      entGroups.get(k).rooms.push(f);
    }
    const entList = [...entGroups.values()];
    const entHtml = entList.length
      ? '<p class="muted">下面把本条目里登记的入口说明按原文合并列出（共 ' + entList.length + ' 组）：</p>' +
        entList.slice(0, 12).map((e) => '<div class="note"><b>' + esc(e.label) + '</b>：' + esc(e.short) +
          '<div>' + (e.detail || '') + '</div>' +
          '<div class="muted">涉及房间：' + e.rooms.slice(0, 8).map((f) => roomLink(p, f)).join('、') + (e.rooms.length > 8 ? ' 等 ' + e.rooms.length + ' 间' : '') + '</div>' +
          ((e.files || []).length ? '<p class="muted">依据：' + e.files.map((f) => '<code>' + esc(f) + '</code>').join('、') + '</p>' : '') + '</div>').join('') +
        (entList.length > 12 ? '<p class="muted">另有 ' + (entList.length - 12) + ' 组入口说明，完整清单见' + guideLink(p, 'room-entry', '入口核对') + '。</p>' : '')
      : '<p class="muted">这些房间没有单独登记在案的特殊入口说明；可以看下面的出口表或从区域导览找入口。</p>';

    const linksInside = (data.roomEntryLinks || []).filter((x) => inside.has(x.from) && inside.has(x.to));
    const linkHtml = linksInside.length
      ? '<h3>特殊通道（' + linksInside.length + ' 条）</h3>' + table(['从哪里', '怎么做', '到哪里', '说明'], linksInside.slice(0, 30).map((x) =>
        '<tr><td>' + roomLink(p, x.from) + '</td><td><code>' + esc(x.cmd || '') + '</code></td><td>' + roomLink(p, x.to) + '</td><td>' + esc(x.note || '') + '</td></tr>').join(''))
      : '';

    // fuben 专属：入口道具、掉落
    let fubenHtml = '';
    if (D.fubenKey) {
      const mapsList = (F.maps || []).filter((x) => x.key === D.fubenKey);
      const mapRows = mapsList.map((m) => '<tr><td>' + esc(m.name || '') + ' <code>' + esc(m.id || '') + '</code></td><td>' + esc(m.file || '') + '</td>' +
        '<td>' + (m.where && data.rooms[m.where] ? roomLink(p, m.where) : (m.where ? '<code>' + esc(m.where) + '</code>' : esc(m.from || '—'))) + '</td>' +
        '<td>' + (m.broken ? '已失效（创建失败）' : m.legacy ? '旧版' : (m.randomRegion ? '随机地点 use 开启' : (m.price ? '商城 ' + m.price + ' 元宝' : '可直接使用'))) + '</td></tr>').join('');
      const lootList = (F.loot || []).filter((x) => {
        if (D.fubenKey === 'heifeng') return x.group === 'heifeng' || x.group === 'npc' || x.group === 'obj' || String(x.f || '').startsWith('/d/fuben/heifeng/');
        return x.group === D.fubenKey || String(x.f || '').startsWith('/d/fuben/' + D.fubenKey + '/');
      });
      const lootRows = lootList.map((x) => '<tr><td>' + esc(x.name || x.f) + '</td><td>' + esc(x.group || x.kind || '') + '</td><td class="n">' + (x.chance != null ? x.chance + '%' : '—') + '</td>' +
        '<td>' + ((x.always || []).map((f) => data.items[f] ? itemLink(p, f) : '<code>' + esc(f) + '</code>').join('、') || '—') +
        ((x.random || []).length ? '<br><span class="muted">随机：' + x.random.map((f) => data.items[f] ? itemLink(p, f) : '<code>' + esc(f) + '</code>').join('、') + '</span>' : '') +
        ((x.gold || []).length ? '<br><span class="muted">黄金 ' + x.gold[0] + '–' + x.gold[1] + '</span>' : '') + '</td></tr>').join('');
      fubenHtml = '<h2>副本入口道具</h2>' +
        (mapRows ? table(['道具', '文件', '在哪／来源', '状态'], mapRows) : '<p class="muted">资料里没有这个副本的入口道具记录。</p>') +
        '<h2>掉落表（' + lootList.length + ' 项）</h2>' + (lootRows ? table(['对象', '分组', '概率', '固定／随机掉落'], lootRows) : '<p class="muted">资料里没有对应掉落记录。</p>') +
        '<p class="muted">完整规则见' + guideLink(p, 'fuben', '副本：黑风寨、卧龙堡与藏宝图') + '。</p>';
    }

    const roomRows = subset.map((f) => {
      const r = rooms[f];
      const ex = Object.entries(r.e || {}).map(([d, t]) => esc(DIR_NAMES[d] || d) + '→' + roomLink(p, t)).join('、');
      const sx = (r.x || []).map((x) => '<code>' + esc(x.c || '') + (x.d ? ' ' + esc(x.d) : '') + '</code> → ' + roomLink(p, x.t)).join('、');
      const here = (r.n || []).slice(0, 12).map((x) => data.npcs[x] ? npcLink(p, x) : data.items[x] ? itemLink(p, x) : '<code>' + esc(x) + '</code>').join('、') + ((r.n || []).length > 12 ? ' 等 ' + r.n.length + ' 项' : '');
      return '<tr><td>' + roomLink(p, f) + '<br><span class="muted"><code>' + esc(f) + '</code></span></td><td>' + (ex || '—') + '</td><td>' + (sx || '—') + '</td><td>' + (here || '—') + '</td></tr>';
    }).join('');

    // 房间里的 NPC 和物品
    const npcSet = new Set(), itemSet = new Set();
    for (const f of subset) {
      const r = rooms[f];
      for (const x of r.n || []) { if (data.npcs[x]) npcSet.add(x); else if (data.items[x]) itemSet.add(x); }
    }
    const npcRows = [...npcSet].sort().map((f) => {
      const n = data.npcs[f];
      const at = (n.at || []).filter((x) => inside.has(x));
      const loc = at.length ? at.slice(0, 5).map((x) => roomLink(p, x)).join('、') : Object.keys(rooms).filter((rf) => inside.has(rf) && (rooms[rf].n || []).includes(f)).map((x) => roomLink(p, x)).join('、');
      return '<tr><td>' + npcLink(p, f) + (n.title ? '<br><span class="muted">' + esc(n.title) + '</span>' : '') + '</td><td>' + (loc || '—') + '</td><td class="n">' + (n.exp ? Number(n.exp).toLocaleString('en-US') : '—') + '</td></tr>';
    }).join('');
    const itemRows = [...itemSet].sort().map((f) => '<tr><td>' + itemLink(p, f) + '</td><td>' + esc((data.items[f] || {}).long || '') + '</td></tr>').join('');

    const guidesHtml = D.guides.filter((g) => g).map((g) => guideLink(p, g, guidesName[g] || g)).join(' ') +
      ' ' + topicLink(p, 'ditu', '地图与出行专题') + ' ' + regionLink(p, D.region, ((data.regions[D.region] || {}).name || D.region) + ' 区域导览') + ' ' +
      '<a href="' + rel(p, 'p/' + gameId + '/list/rooms.html') + '">全部地点</a>';

    const desc = cut(D.name + ' 图文攻略：' + subset.length + ' 间房的平面图、逐间出口、' + entList.length + ' 组入口说明' + (npcSet.size ? '、' + npcSet.size + ' 位 NPC/怪物' : '') + '。', 150);
    const body = '<h1>' + esc(D.name) + ' · ' + esc(D.kind === '副本' ? '副本图解' : '迷宫图解') + '</h1><p class="lead">' + esc(desc) + '</p>' +
      '<p>' + esc(D.intro) + '</p>' +
      '<div class="tw"><table class="kv">' +
      '<tr><th>类型</th><td>' + esc(D.kind) + '</td></tr>' +
      '<tr><th>房间数</th><td>' + subset.length + ' 间</td></tr>' +
      '<tr><th>所在区域</th><td>' + regionLink(p, D.region) + '</td></tr>' +
      '<tr><th>相关攻略</th><td>' + guidesHtml + '</td></tr>' +
      '</table></div>' +
      '<h2>入口与前置</h2>' + fubenHtml + entHtml + linkHtml +
      '<h2>平面图</h2>' + mapHtml +
      '<h2>逐间走法（' + subset.length + ' 间）</h2>' + table(['地点', '普通出口', '特殊动作', '这里有什么'], roomRows) +
      (npcRows ? '<h2>这里的人物／怪物（' + npcSet.size + '）</h2>' + table(['人物', '在哪', '经验'], npcRows) : '') +
      (itemRows ? '<h2>这里的物品／宝箱（' + itemSet.size + '）</h2>' + table(['物品', '说明'], itemRows) : '') +
      '<h2>交互版入口</h2><p class="linklist">' + inter(p, 'atlas/' + encodeURIComponent(D.region || ''), '看全景图') + ' ' + inter(p, 'route?to=' + encodeURIComponent(subset[0] || ''), '路线规划到这里') + ' ' + (subset[0] ? inter(p, 'room/' + encodeURIComponent(subset[0]), '打开入口房间') : '') + '</p>';
    writePage(D.key + '.html', { title: D.name + ' · ' + (D.kind === '副本' ? '副本图解' : '迷宫图解'), desc, crumbs: [{ name: D.name }], body });
    const plain = strip(body);
    addDoc(D.name + ' · ' + (D.kind === '副本' ? '副本图解' : '迷宫图解'), D.kind === '副本' ? '副本' : '迷宫', p, plain);
    index.push({ n: D.name + ' · ' + (D.kind === '副本' ? '副本图解' : '迷宫图解'), k: D.kind === '副本' ? '副本' : '迷宫', p, d: subset.length + ' 间房 · 平面图 · 入口 ' + entList.length + ' 组 · 怪物/物品 ' + (npcSet.size + itemSet.size) });
    dungeonInfo.push({ D, count: subset.length });
  }

  // ---------- 目录 ----------
  {
    const p = 'dungeon/index.html';
    const cards = DUNGEONS.map((D) => '<a class="card" href="' + D.key + '.html"><b>' + esc(D.name) + '</b><span>' + esc(D.kind) + ' · ' + esc(cut(D.intro, 46)) + '</span></a>').join('');
    const rows = DUNGEONS.map((D) => {
      const x = dungeonInfo.find((i) => i.D.key === D.key);
      return '<tr><td><a href="' + D.key + '.html">' + esc(D.name) + '</a></td><td>' + esc(D.kind) + '</td><td class="n">' + x.count + '</td><td>' + regionLink(p, D.region) + '</td>' +
        '<td>' + D.guides.map((g) => guideLink(p, g, guidesName[g] || g)).join('、') + '</td></tr>';
    }).join('');
    const body = '<h1>副本与迷宫图解全书</h1><p class="lead">把副本、侠客岛、梅庄密道、少林八卦阵、桃花岛、泉州船线和未接通的藏龙岛做成带平面图、逐间出口和入口说明的静态图文攻略。</p>' +
      '<div class="cards">' + cards + '</div>' +
      '<h2>条目一览</h2>' + table(['条目', '类型', '房间数', '区域', '相关攻略'], rows) +
      '<h2>相关页面</h2><p class="linklist">' + guideLink(p, 'fuben', '副本攻略') + ' ' + guideLink(p, 'meizhuang', '梅庄密道') + ' ' + guideLink(p, 'xiakedao', '侠客岛') + ' ' + guideLink(p, 'room-entry', '入口核对') + ' ' + topicLink(p, 'ditu', '地图与出行专题') + ' ' +
      '<a href="' + rel(p, 'region/index.html') + '">区域导览</a> ' + '<a href="' + rel(p, 'p/' + gameId + '/index.html') + '">资料总目录</a> ' + inter(p, 'atlas/city', '交互版全景图') + '</p>';
    writePage('index.html', { title: '副本与迷宫图解全书', desc: '书剑江湖副本与迷宫图解：黑风寨、卧龙堡、藏龙岛、梅庄、侠客岛、少林八卦阵、桃花岛、泉州船线的平面图与走法。', crumbs: [{ name: '目录' }], body });
    addDoc('副本与迷宫图解全书 · 目录', '迷宫', p, body);
    index.unshift({ n: '副本与迷宫图解全书', k: '迷宫', p, d: DUNGEONS.length + ' 个副本与迷宫的平面图、逐间出口和入口说明' });
  }

  return { urls, docs, index, count: DUNGEONS.length };
}
