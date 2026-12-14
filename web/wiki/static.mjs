// 给搜索引擎和分享预览用的静态入口页：每条资料一个真 URL，交互仍跳回百科。
// 生成在 wiki/p/<game>/<kind>/<slug>.html；这些页不进 service worker 清单。
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://szluyu99.github.io/zjmud';
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cut = (s, n) => {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n) + '…' : s;
};
const slug = (key) => String(key).replace(/^\/+/, '').replace(/\.c$/, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase();

const KIND = {
  skill: {dir: 'skill', plural: 'skills', label: '武功'},
  npc: {dir: 'npc', plural: 'npcs', label: '人物'},
  item: {dir: 'item', plural: 'items', label: '物品'},
  room: {dir: 'room', plural: 'rooms', label: '地点'},
};

const CSS = `:root{color-scheme:light dark}*{box-sizing:border-box}body{margin:0;font:16px/1.75 -apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif;background:#f6f1e6;color:#2b2418}
header,main,footer{max-width:760px;margin:0 auto;padding:0 16px}header{padding-top:14px;font-size:14px}header a,footer a{color:#8a5a20}
main{padding-bottom:24px}h1{font-size:26px;line-height:1.35;margin:10px 0 6px}.lead{color:#5b5142;margin:0 0 18px}
h2{font-size:17px;margin:24px 0 8px;padding-bottom:4px;border-bottom:1px solid #ded3bf}ul{padding-left:1.4em}li{margin:3px 0}
a{color:#315f66}table{border-collapse:collapse;width:100%;font-size:15px}th,td{text-align:left;padding:5px 8px;border-bottom:1px solid #e4dac7;vertical-align:top}th{color:#7a6c55;font-weight:600;width:6.5em}
.muted{color:#7a6c55;font-size:14px}.go{margin:24px 0}.btn{display:inline-block;padding:8px 14px;border:1px solid #b9aa8f;border-radius:6px;text-decoration:none;color:#315f66}
footer{padding:16px 16px 40px;color:#7a6c55;font-size:13px;border-top:1px solid #ded3bf}
@media(prefers-color-scheme:dark){body{background:#121411;color:#e6dfd0}h1{color:#f2ead9}.lead{color:#b8ae9b}h2{border-color:#333}h2,th,footer,.muted{color:#a99f8c}th,td{border-color:#2c2c26}a{color:#8fd0ff}.btn{border-color:#445;color:#8fd0ff}header a,footer a{color:#d8a373}}
@media(max-width:520px){h1{font-size:22px}th{width:5.2em}}`;

function pageShell(gameId, kind, key, title, desc, body, made) {
  const k = KIND[kind];
  const s = slug(key);
  const url = SITE + '/wiki/p/' + gameId + '/' + k.dir + '/' + s + '.html';
  const home = '../../../../?g=' + gameId;
  const crumb = '../../../?g=' + gameId + '#/' + k.plural;
  const inter = '../../../?g=' + gameId + '#/' + (kind === 'skill' ? 'skill/' + encodeURIComponent(key) : k.dir + '/' + encodeURIComponent(key));
  const ld = {
    '@context': 'https://schema.org', '@type': 'WebPage',
    name: title + ' · 书剑江湖百科', description: desc, url,
    isPartOf: {'@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId},
  };
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + esc(title) + ' · 书剑江湖百科</title><meta name="description" content="' + esc(desc) + '">' +
    '<link rel="canonical" href="' + url + '"><meta property="og:type" content="article">' +
    '<meta property="og:title" content="' + esc(title) + ' · 书剑江湖百科"><meta property="og:description" content="' + esc(desc) + '">' +
    '<meta property="og:url" content="' + url + '"><meta name="twitter:card" content="summary">' +
    '<link rel="icon" href="../../../../icons/zjmud-192.png"><style>' + CSS + '</style>' +
    '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script></head><body>' +
    '<header><a href="' + home + '">书剑江湖百科</a> / <a href="' + crumb + '">' + k.label + '</a></header>' +
    '<main><h1>' + esc(title) + '</h1><p class="lead">' + esc(desc) + '</p>' + body +
    '<p class="go"><a class="btn" href="' + inter + '">在百科里打开这一页 →</a></p></main>' +
    '<footer>数据从游戏源码构建于 ' + esc(made || '') + '，只写源码能核的事实。' +
    '<a href="../../../?g=' + gameId + '#/data">数据说明</a> · 交互版有地图、搜索和源码出处。</footer></body></html>';
}

export function writeStatic(data, gameId, out) {
  const root = path.join(out, 'wiki', 'p', gameId);
  for (const k of Object.keys(KIND)) fs.mkdirSync(path.join(root, KIND[k].dir), {recursive: true});
  const maps = {};
  for (const kind of Object.keys(KIND)) {
    const keys = kind === 'skill' ? Object.keys(data.skills) : Object.keys(data[KIND[kind].plural]);
    const used = new Set(), m = {};
    for (const key of keys.slice().sort()) {
      let s = slug(key) || 'x';
      if (used.has(s)) { let n = 2; while (used.has(s + '-' + n)) n++; s += '-' + n; }
      used.add(s); m[key] = s;
    }
    maps[kind] = m;
  }
  const link = (kind, key, text) => {
    const s = maps[kind] && maps[kind][key];
    const label = text || key;
    return s ? '<a href="../' + KIND[kind].dir + '/' + s + '.html">' + esc(label) + '</a>' : esc(label);
  };
  const named = (kind, key) => {
    const block = data[KIND[kind].plural] || {};
    return block[key] && block[key].name ? block[key].name : key.split('/').pop();
  };
  const rows = (pairs) => '<table>' + pairs.filter((p) => p[1]).map((p) => '<tr><th>' + esc(p[0]) + '</th><td>' + p[1] + '</td></tr>').join('') + '</table>';
  const list = (items) => items.length ? '<ul>' + items.map((x) => '<li>' + x + '</li>').join('') + '</ul>' : '';
  const urls = [];
  const made = data.made;

  // 武功
  for (const [id, s] of Object.entries(data.skills)) {
    const enable = (s.enable || []).map((x) => named('skill', x));
    const teach = (s.teach || []).slice(0, 40).map(([f, lv]) => link('npc', f, named('npc', f)) + ' 最高 ' + lv + ' 级');
    const learn = (s.learn || []).slice(0, 20).map(([f, lv]) => link('npc', f, named('npc', f)) + ' 最高 ' + lv + ' 级');
    const kt = (s.kt || []).slice(0, 20).map(([f, lv]) => link('npc', f, named('npc', f)));
    const books = (s.books || []).map((b) => link('item', b, named('item', b)));
    const pfm = (s.pfm || []).map((p) => esc((p.name || p.id) + (p.k ? '（' + p.k + '）' : '') + ((p.req || []).length ? '：' + p.req.join('、') : '')));
    const desc = cut(s.name + '（' + id + '）：书剑江湖' + (s.type === 'knowledge' ? '知识' : '武学') +
      (enable.length ? '，可激发为' + enable.join('、') : '') + (teach.length ? '，' + (s.teach || []).length + ' 位师父可教' : '') +
      (books.length ? '，有秘籍可读' : '') + '。', 150);
    const body = rows([['类型', esc(s.type === 'knowledge' ? '知识' : '武学')], ['可激发为', enable.map(esc).join('、')],
      ['绝招', (s.pfm || []).length + ' 个'], ['会教的人', (s.teach || []).length + ' 位']]) +
      (teach.length ? '<h2>谁会教</h2>' + list(teach) : '') +
      (learn.length ? '<h2>不收徒也能请教</h2>' + list(learn) : '') +
      (kt.length ? '<h2>做完任务才会教</h2>' + list(kt) : '') +
      (books.length ? '<h2>秘籍</h2>' + list(books) : '') +
      (pfm.length ? '<h2>绝招</h2>' + list(pfm) : '');
    fs.writeFileSync(path.join(root, 'skill', maps.skill[id] + '.html'), pageShell(gameId, 'skill', id, s.name, desc, body, made));
    urls.push(SITE + '/wiki/p/' + gameId + '/skill/' + maps.skill[id] + '.html');
  }

  // 人物
  for (const [f, n] of Object.entries(data.npcs)) {
    const at = (n.at || []).map((x) => link('room', x, named('room', x)));
    const teach = Object.entries(n.map || {}).filter(([sk]) => data.skills[sk])
      .sort((a, b) => (b[1] || 0) - (a[1] || 0)).map(([sk, lv]) => link('skill', sk, named('skill', sk)) + ' 到 ' + lv + ' 级');
    const sell = (n.sell || []).slice(0, 30).map((x) => link('item', x, named('item', x)));
    const drop = (n.drop || []).slice(0, 30).map((x) => link('item', x, named('item', x)));
    const desc = cut(n.name + (n.title ? '（' + n.title + '）' : '') + '：书剑江湖' + (n.fam && n.fam.n ? n.fam.n + '人物' : '人物') +
      (at.length ? '，常在' + (n.at || []).map((x) => named('room', x)).slice(0, 3).join('、') : '') +
      (teach.length ? '，可教 ' + teach.length + ' 门武功' : '') + '。', 150);
    const body = rows([['门派', n.fam && n.fam.n ? esc(n.fam.n) : ''], ['性别', esc(n.gender)], ['年龄', n.age ? String(n.age) : ''],
      ['经验', n.exp ? Number(n.exp).toLocaleString('en-US') : ''], ['气血', n.qi ? String(n.qi) : ''], ['精神', n.jing ? String(n.jing) : ''], ['内力', n.neili ? String(n.neili) : '']]) +
      (at.length ? '<h2>在哪</h2>' + list(at) : '') +
      (teach.length ? '<h2>教什么</h2>' + list(teach) : '') +
      (sell.length ? '<h2>卖什么</h2>' + list(sell) : '') +
      (drop.length ? '<h2>会掉什么</h2>' + list(drop) : '') +
      (n.long ? '<h2>描述</h2><p>' + esc(cut(n.long, 600)) + '</p>' : '');
    fs.writeFileSync(path.join(root, 'npc', maps.npc[f] + '.html'), pageShell(gameId, 'npc', f, n.name, desc, body, made));
    urls.push(SITE + '/wiki/p/' + gameId + '/npc/' + maps.npc[f] + '.html');
  }

  // 物品
  for (const [f, i] of Object.entries(data.items)) {
    const sold = (i.sold || []).slice(0, 30).map((x) => link('npc', x, named('npc', x)));
    const found = (i.found || []).slice(0, 30).map((x) => link('room', x, named('room', x)));
    const drop = (i.drop || []).slice(0, 30).map((x) => link('npc', x, named('npc', x)));
    const orig = (i.orig || []).slice(0, 20).map(([k, x]) => (KIND[k] ? link(k, x, named(k, x)) : esc(x)));
    const bk = i.book;
    const desc = cut(i.name + '：书剑江湖物品' + (i.value ? '，价值 ' + i.value : '') + (i.w ? '，重 ' + i.w : '') +
      (bk ? '，可读到 ' + bk.min + '–' + bk.max + ' 级' : '') + '。', 150);
    const body = rows([['游戏 id', (i.ids || []).map(esc).join('、')], ['价值', i.value ? String(i.value) : ''], ['重量', i.w != null ? String(i.w) : ''],
      ['武器伤害', i.dmg ? i.dmg.join('–') : ''], ['护甲', i.arm != null ? String(i.arm) : ''],
      ['读书', bk ? '可读 ' + bk.min + '–' + bk.max + ' 级' + (bk.exp ? '，需经验 ' + Number(bk.exp).toLocaleString('en-US') : '') : ''],
      ['食物/饮水', i.food ? String(i.food) : (i.water ? '可装水' : '')]]) +
      (i.long ? '<h2>描述</h2><p>' + esc(cut(i.long, 600)) + '</p>' : '') +
      (sold.length ? '<h2>哪里卖</h2>' + list(sold) : '') +
      (found.length ? '<h2>哪里找得到</h2>' + list(found) : '') +
      (drop.length ? '<h2>谁掉</h2>' + list(drop) : '') +
      (orig.length ? '<h2>来源</h2>' + list(orig) : '');
    fs.writeFileSync(path.join(root, 'item', maps.item[f] + '.html'), pageShell(gameId, 'item', f, i.name, desc, body, made));
    urls.push(SITE + '/wiki/p/' + gameId + '/item/' + maps.item[f] + '.html');
  }

  // 房间
  for (const [f, r] of Object.entries(data.rooms)) {
    const exits = Object.entries(r.e || {}).map(([dir, to]) => esc(dir) + ' → ' + link('room', to, named('room', to)));
    for (const x of (r.x || [])) exits.push(esc(x.d || '特殊动作') + ' → ' + link('room', x.t, named('room', x.t)));
    const here = (r.n || []).map((x) => (KIND.npc && data.npcs[x] ? link('npc', x, named('npc', x)) : data.items[x] ? link('item', x, named('item', x)) : esc(x)));
    const reg = (data.regions || {})[f.split('/')[2]];
    const go = r.go ? 'fly ' + r.go.fly + ' 后走 ' + ((r.go.steps || []).join(' ') || '（已在落脚点）') : '';
    const desc = cut(r.s + '：书剑江湖' + (reg && reg.name ? reg.name : '场景') + '，' + exits.length + ' 个出口' +
      (r.nf ? '，禁止战斗' : '') + (r.o ? '，户外' : '') + '。', 150);
    const body = rows([['区域', reg && reg.name ? esc(reg.name) : ''], ['出口', String(exits.length)], ['禁止战斗', r.nf ? '是' : ''], ['户外', r.o ? '是' : '']]) +
      (r.lg ? '<h2>描述</h2><p>' + esc(cut(r.lg, 800)) + '</p>' : '') +
      (exits.length ? '<h2>出口</h2>' + list(exits) : '') +
      (here.length ? '<h2>这里有什么</h2>' + list(here) : '') +
      (go ? '<h2>怎么去</h2><p><code>' + esc(go) + '</code></p>' : '');
    fs.writeFileSync(path.join(root, 'room', maps.room[f] + '.html'), pageShell(gameId, 'room', f, r.s, desc, body, made));
    urls.push(SITE + '/wiki/p/' + gameId + '/room/' + maps.room[f] + '.html');
  }
  return urls;
}
