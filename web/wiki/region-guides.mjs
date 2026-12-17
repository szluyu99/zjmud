// 静态区域导览页：每个区域一页，汇总怎么去、特殊入口、师父/商店和地点名单，作为实体页与攻略之间的枢纽。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, absUrl, KIND, layout } from './static-shell.mjs';
import { buildMaps } from './static.mjs';
import { buildAtlas } from './atlas.mjs';

const CAT_OF_ENTRY = (cat) => cat === 'clue' ? 'room-entry-clue' : (cat === 'event' || cat === 'instance') ? 'room-entry-event' : cat === 'none' ? 'room-entry-none' : 'room-entry-move';

export function writeRegionGuides(data, gameId, out) {
  const { maps, regSlugs, regionKeys } = buildMaps(data);
  const atlas = buildAtlas(data);
  const made = data.made || '';
  const dir = path.join(out, 'wiki', 'region');
  fs.mkdirSync(dir, { recursive: true });
  const urls = [];
  const roomOf = (f) => String(f || '').split('/')[2] || '';
  const regionName = (rk) => ((data.regions || {})[rk] || {}).name || rk || '';
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  const entity = (kind, key) => maps[kind] && maps[kind][key] ? 'p/' + gameId + '/' + KIND[kind].dir + '/' + maps[kind][key] + '.html' : '';
  const link = (from, kind, key, text) => {
    const h = entity(kind, key);
    return h ? '<a href="' + rel(from, h) + '">' + esc(text || key) + '</a>' : esc(text || key);
  };
  const roomLink = (from, f, text) => link(from, 'room', f, text || ((data.rooms[f] || {}).s || f));
  const npcLink = (from, f, text) => link(from, 'npc', f, text || ((data.npcs[f] || {}).name || f));
  const itemLink = (from, f, text) => link(from, 'item', f, text || ((data.items[f] || {}).name || f));
  const guideLink = (from, slug, text) => '<a href="' + rel(from, 'guide/' + slug + '.html') + '">' + esc(text) + '</a>';

  const roomsByReg = {};
  for (const rk of regionKeys) roomsByReg[rk] = (((data.regions || {})[rk] || {}).rooms || []).filter((f) => data.rooms[f])
    .sort((a, b) => (data.rooms[a].s || '').localeCompare(data.rooms[b].s || '', 'zh'));
  const flyByReg = {};
  for (const p of (data.fly || [])) { const rk = roomOf(p.room); if (roomsByReg[rk]) (flyByReg[rk] ||= []).push(p); }
  const specialByReg = {};
  for (const [f, e] of Object.entries(data.roomEntry || {})) { const rk = roomOf(f); if (specialByReg[rk]) specialByReg[rk].push([f, e]); else specialByReg[rk] = [[f, e]]; }
  const crossIn = {};
  for (const [f, r] of Object.entries(data.rooms || {})) {
    const fromReg = roomOf(f);
    for (const [d, t] of Object.entries(r.e || {})) {
      if (!data.rooms[t]) continue;
      const toReg = roomOf(t);
      if (toReg !== fromReg && roomsByReg[toReg]) (crossIn[toReg] ||= []).push({ from: f, d, to: t });
    }
  }
  const npcsByReg = {};
  for (const [f, n] of Object.entries(data.npcs || {})) {
    const rm = (n.at || [])[0];
    if (!rm) continue;
    const rk = roomOf(rm);
    if (roomsByReg[rk]) (npcsByReg[rk] ||= []).push([f, n]);
  }

  const regionsWithRooms = regionKeys.filter((rk) => roomsByReg[rk].length);
  for (const rk of regionsWithRooms) {
    const reg = data.regions[rk] || {};
    const name = regionName(rk);
    const p = 'region/' + rk + '.html';
    const rooms = roomsByReg[rk];
    const fly = flyByReg[rk] || [];
    const specials = specialByReg[rk] || [];
    const npcs = npcsByReg[rk] || [];
    const teachers = npcs.filter(([, n]) => n.teach).sort((a, b) => (a[1].exp || 0) - (b[1].exp || 0));
    const shops = npcs.filter(([, n]) => (n.sell || []).length).sort((a, b) => a[1].name.localeCompare(b[1].name, 'zh'));
    const ins = (crossIn[rk] || []).slice().sort((a, b) => a.from.localeCompare(b.from));
    const archive = 'p/' + gameId + '/list/rooms-' + regSlugs[rk] + '.html';
    const desc = cut(name + '区域导览：' + rooms.length + ' 处地点，' + fly.length + ' 个飞行落脚点，' + teachers.length + ' 位可拜师父，' + specials.length + ' 间需要特殊入口的房间。', 150);
    const flyHtml = fly.length
      ? '<ul>' + fly.map((x) => '<li><code>fly ' + esc(x.key) + '</code> → ' + roomLink(p, x.room) + '</li>').join('') + '</ul>'
      : '<p class="muted">没有飞行点直达本区域。' + ((ins.length || specials.length) ? '从相邻区域走进去或按特殊入口进入。' : '') + '</p>';
    const inHtml = ins.length
      ? '<p class="muted">从其他区域进入本区域的出口（最多 40 条）：</p><div class="tw"><table class="cardtbl"><thead><tr><th>从哪里来</th><th>方向</th><th>到哪</th></tr></thead><tbody>' +
        ins.slice(0, 40).map((x) => '<tr><td>' + roomLink(p, x.from) + '</td><td><code>' + esc(x.d) + '</code></td><td>' + roomLink(p, x.to) + '</td></tr>').join('') + '</tbody></table></div>'
      : '';
    const specHtml = specials.length
      ? '<div class="tw"><table class="cardtbl"><thead><tr><th>房间</th><th>入口方式</th><th>分组</th></tr></thead><tbody>' +
        specials.slice().sort((a, b) => a[0].localeCompare(b[0])).slice(0, 100).map(([f, e]) =>
          '<tr><td>' + roomLink(p, f) + '<br><span class="muted"><code>' + esc(f) + '</code></span></td><td>' + esc(e.short) + '</td><td>' + esc(e.label) + '</td></tr>').join('') +
        '</tbody></table></div>' + (specials.length > 100 ? '<p class="muted">另有 ' + (specials.length - 100) + ' 间</p>' : '') +
        '<p class="muted">逐条入口和源码依据见 ' + guideLink(p, CAT_OF_ENTRY(specials[0][1].cat), '入口核对分类页') + ' 与 ' + guideLink(p, 'room-entry', '入口核对总览') + '。</p>'
      : '<p class="muted">本区域没有登记在案的未推导路线特殊入口。</p>';
    const teachHtml = teachers.length
      ? '<div class="tw"><table class="cardtbl"><thead><tr><th>师父</th><th>门派</th><th>经验</th><th>位置</th></tr></thead><tbody>' +
        teachers.slice(0, 60).map(([f, n]) => '<tr><td>' + npcLink(p, f, n.name) + '</td><td>' + esc((n.fam && n.fam.n) || '') + '</td><td class="n">' + (n.exp ? Number(n.exp).toLocaleString('en-US') : '') + '</td><td>' + (n.at && n.at[0] ? roomLink(p, n.at[0]) : '') + '</td></tr>').join('') +
        '</tbody></table></div>' + (teachers.length > 60 ? '<p class="muted">另有 ' + (teachers.length - 60) + ' 位，见人物列表</p>' : '')
      : '<p class="muted">资料里没有固定在本区域收徒的师父。</p>';
    const shopHtml = shops.length
      ? '<div class="tw"><table class="cardtbl"><thead><tr><th>商人</th><th>卖什么</th><th>位置</th></tr></thead><tbody>' +
        shops.slice(0, 40).map(([f, n]) => '<tr><td>' + npcLink(p, f, n.name) + '</td><td>' + (n.sell || []).slice(0, 6).map((x) => itemLink(p, x)).join('、') + '</td><td>' + (n.at && n.at[0] ? roomLink(p, n.at[0]) : '') + '</td></tr>').join('') +
        '</tbody></table></div>' + (shops.length > 40 ? '<p class="muted">另有 ' + (shops.length - 40) + ' 位商人</p>' : '')
      : '<p class="muted">资料里没有固定在本区域卖东西的商人。</p>';
    const roomRows = rooms.slice(0, 80).map((f) => {
      const r = data.rooms[f];
      return '<tr><td>' + roomLink(p, f, r.s) + '<br><span class="muted"><code>' + esc(f) + '</code></span></td><td class="n">' + Object.keys(r.e || {}).length + '</td><td class="muted">' + esc(cut(r.lg || '', 50)) + '</td></tr>';
    }).join('');
    const related = [['地图与出行专题', 'topic/ditu.html'], ['入口核对总览', 'guide/room-entry.html'], ['飞行', 'guide/fly.html'], ['路线规划', '?g=' + gameId + '#/route?to=' + encodeURIComponent(rooms[0] || '')]];
    if (data.scenes && data.scenes[rk]) related.unshift(['哪一带有什么（人物与门派分布）', 'tool/place-' + rk + '.html']);
    if (rk === 'fuben' || specials.some(([, e]) => e.group && e.group.startsWith('fuben_'))) related.push(['副本', 'guide/fuben.html']);
    if (rk === 'death' || specials.some(([, e]) => e.cat === 'system')) related.push(['死亡、通缉与惩罚', 'guide/death.html']);
    if (rk === 'pk' || specials.some(([, e]) => e.group === 'pk')) related.push(['PK 与竞技', 'guide/pvp.html']);
    if (rk === 'xiakedao') related.push(['侠客岛与太玄功', 'guide/xiakedao.html']);
    const ar = (atlas.regions || {})[rk];
    const mapCells = ar && ar.m ? String(ar.m).split(';').map((t) => { const z = t.split('|'); const xy = (z[1] || '').split(',').map(Number); return { f: z[0], x: xy[0], y: xy[1] }; })
      .filter((c) => data.rooms[c.f] && Number.isFinite(c.x) && Number.isFinite(c.y)) : [];
    let mapHtml;
    if (mapCells.length) {
      const cell = 18, pad = 2;
      const mw = Math.max(...mapCells.map((c) => c.x)) + 1, mh = Math.max(...mapCells.map((c) => c.y)) + 1;
      const flySet = new Set(fly.map((x) => x.room));
      const entMap = data.roomEntry || {};
      const cellsSvg = mapCells.map((c) => {
        const title = ((data.rooms[c.f] || {}).s || c.f) + (entMap[c.f] ? ' · 特殊入口' : '') + (flySet.has(c.f) ? ' · 飞行点' : '');
        const rect = '<rect x="' + (c.x * cell + 1) + '" y="' + (c.y * cell + 1) + '" width="' + (cell - 2) + '" height="' + (cell - 2) + '" rx="3"/>';
        const cls = [entMap[c.f] ? 'sp' : '', flySet.has(c.f) ? 'fly' : ''].filter(Boolean).join(' ');
        const href = maps.room[c.f] ? rel(p, 'p/' + gameId + '/room/' + maps.room[c.f] + '.html') : '';
        const inner = '<title>' + esc(title) + '</title>' + rect;
        return href ? '<a href="' + href + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + inner + '</a>' : '<g' + (cls ? ' class="' + cls + '"' : '') + '>' + inner + '</g>';
      }).join('');
      mapHtml = '<svg class="regmap" width="' + (mw * cell * 2) + '" height="' + (mh * cell * 2) + '" viewBox="0 0 ' + (mw * cell + pad) + ' ' + (mh * cell + pad) + '" role="img" aria-label="' + esc(name) + '区域地图，共 ' + mapCells.length + ' 间房" xmlns="http://www.w3.org/2000/svg">' + cellsSvg + '</svg>' +
        '<p class="muted reglegend">每格一间房，点格子打开地点页；金色边框是需特殊入口的房间，蓝色边框是飞行落脚点。共 ' + mapCells.length + ' 间，布局保留 ' + (ar.k != null ? ar.k + '%' : '—') + ' 的相邻通路。也可以在' +
        '<a href="' + rel(p, '?g=' + gameId + '#/atlas/' + encodeURIComponent(rk)) + '">交互版查看全景图</a>。</p>';
    } else {
      mapHtml = '<p class="muted">这个区域没有离线地图布局。</p>';
    }
    const body = '<h1>' + esc(name) + ' · 区域导览</h1><p class="lead">' + esc(desc) + '</p>' +
      '<div class="tw"><table class="kv"><tr><th>地点</th><td>' + rooms.length + ' 处</td></tr><tr><th>飞行落脚点</th><td>' + (fly.length ? fly.map((x) => '<code>' + esc(x.key) + '</code>').join('、') : '无') + '</td></tr>' +
      '<tr><th>可拜师父</th><td>' + teachers.length + ' 位</td></tr><tr><th>商店</th><td>' + shops.length + ' 位商人</td></tr><tr><th>特殊入口</th><td>' + specials.length + ' 间</td></tr>' +
      '<tr><th>完整地点名单</th><td><a href="' + rel(p, archive) + '">看本区域全部 ' + rooms.length + ' 处地点</a></td></tr></table></div>' +
      '<h2>区域地图</h2>' + mapHtml +
      '<h2>怎么去</h2>' + flyHtml + inHtml +
      '<h2>特殊入口房间</h2>' + specHtml +
      '<h2>师父与商店</h2>' + '<h3>可拜师的师父（' + teachers.length + '）</h3>' + teachHtml + '<h3>商店（' + shops.length + '）</h3>' + shopHtml +
      '<h2>地点</h2>' + (roomRows ? '<div class="tw"><table class="cardtbl"><thead><tr><th>地点</th><th>出口数</th><th>简介</th></tr></thead><tbody>' + roomRows + '</tbody></table></div>' +
        (rooms.length > 80 ? '<p class="muted">这里只列前 80 处，其余见上方完整地点名单。</p>' : '') : '<p class="muted">没有地点。</p>') +
      '<h2>相关攻略</h2><p class="linklist">' + related.map(([label, to]) => {
        const href = /^[a-z0-9-]+\.html$/.test(to) ? rel(p, 'guide/' + to) : /\.html$/.test(to) ? rel(p, to) : rel(p, '?g=' + gameId + to.slice(to.indexOf('#')));
        return '<a href="' + href + '">' + esc(label) + '</a>';
      }).join(' ') + '</p>' +
      '<h2>在交互百科里</h2><p class="linklist"><a href="' + rel(p, '?g=' + gameId + '#/region/' + encodeURIComponent(rk)) + '">打开区域页</a>' +
      (atlas.regions && atlas.regions[rk] ? '<a href="' + rel(p, '?g=' + gameId + '#/atlas/' + encodeURIComponent(rk)) + '">看全景图</a>' : '') +
      '<a href="' + rel(p, '?g=' + gameId + '#/route') + '">打开路线规划</a></p>' +
      '<p class="go"><a class="btn" href="' + rel(p, archive) + '">看本区域全部地点 →</a></p>';
    const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: name + ' · 区域导览 · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: name + ' · 区域导览', desc, made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '区域导览', to: 'region/index.html' }, { name }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
  }
  // 区域导览索引
  {
    const p = 'region/index.html';
    const rows = regionsWithRooms.map((rk) => {
      const name = regionName(rk), rooms = roomsByReg[rk].length, fly = (flyByReg[rk] || []).length, teachers = (npcsByReg[rk] || []).filter(([, n]) => n.teach).length, sp = (specialByReg[rk] || []).length;
      return '<tr><td><a href="' + rk + '.html">' + esc(name) + '</a></td><td class="n">' + rooms + '</td><td class="n">' + fly + '</td><td class="n">' + teachers + '</td><td class="n">' + sp + '</td><td><a href="' + rel(p, 'p/' + gameId + '/list/rooms-' + regSlugs[rk] + '.html') + '">地点名单</a></td></tr>';
    }).join('');
    const body = '<h1>区域导览</h1><p class="lead">按区域汇总怎么去、特殊入口、师父、商店和全部地点，共 ' + regionsWithRooms.length + ' 个有地点的区域。</p>' +
      '<div class="tw"><table class="cardtbl"><thead><tr><th>区域</th><th class="n">地点</th><th class="n">飞行点</th><th class="n">师父</th><th class="n">特殊入口</th><th>名单</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="muted">相关：<a href="' + rel(p, 'guide/room-entry.html') + '">地图未覆盖房间入口核对</a> · <a href="' + rel(p, 'topic/ditu.html') + '">地图与出行专题</a> · <a href="' + rel(p, 'p/' + gameId + '/list/rooms.html') + '">全部区域地点名单</a></p>';
    const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '区域导览 · 书剑江湖百科', description: '书剑江湖各区域导览索引：地点、飞行点、师父、商店和特殊入口。', url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: '区域导览', desc: '书剑江湖各区域导览索引。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '区域导览' }],
      body, jsonLd: [ld],
    }));
    urls.unshift(absUrl(p));
  }
  return { urls, regions: regionsWithRooms };
}
