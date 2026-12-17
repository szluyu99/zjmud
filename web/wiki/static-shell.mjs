// 静态内容站（详情页、归档页、攻略页、更新页）共用的外壳与样式。
// 所有页面的 <link rel="stylesheet"> 指向 /wiki/p/style.css，跨页共享一份缓存。
export const SITE = 'https://szluyu99.github.io/zjmud';
export const GITHUB_REPO = 'https://github.com/szluyu99/zjmud';
export const GITHUB_ISSUES = GITHUB_REPO + '/issues';
export const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const cut = (s, n) => {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n) + '…' : s;
};
export const slug = (key) => String(key).replace(/^\/+/, '').replace(/\.c$/, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase();
export const hashSlug = (key, prefix) => {
  let h = 5381;
  for (const ch of String(key)) h = ((h << 5) + h + ch.codePointAt(0)) >>> 0;
  return (prefix ? prefix + '-' : '') + h.toString(36);
};
// 页面在 /wiki/ 下的路径（如 p/zjmud/skill/x.html）→ 回到 /wiki/ 的相对前缀
export const wikiRel = (pathInWiki) => '../'.repeat(pathInWiki.split('/').length - 1);
export const absUrl = (pathInWiki) => SITE + '/wiki/' + pathInWiki.replace(/^\/+/, '');
// 构建时间统一按北京时间显示到秒；旧数据里的纯日期保持原样
export const fmtMade = (s) => {
  const v = String(s || '');
  if (!v) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = new Date(v);
  if (isNaN(d.getTime())) return v;
  const t = new Date(d.getTime() + 8 * 3600 * 1000);
  return t.toISOString().slice(0, 19).replace('T', ' ');
};
export const madeTimeHtml = (made) => '<time datetime="' + esc(made || '') + '">' + esc(fmtMade(made) || '未知') + '</time>';

export const KIND = {
  skill: {dir: 'skill', plural: 'skills', label: '武功'},
  npc: {dir: 'npc', plural: 'npcs', label: '人物'},
  item: {dir: 'item', plural: 'items', label: '物品'},
  room: {dir: 'room', plural: 'rooms', label: '地点'},
  fam: {dir: 'fam', plural: 'fams', label: '门派'},
  pfm: {dir: 'pfm', plural: 'pfms', label: '绝招'},
};

export const STATIC_CSS = `:root{color-scheme:light dark}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;font:16px/1.75 -apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif;background:#f6f1e6;color:#2b2418;overflow-wrap:break-word}
header,main,footer{max-width:820px;margin:0 auto;padding:0 16px}
header{padding-top:14px;font-size:14px}
header a,footer a{color:#8a5a20}
.crumbs{display:flex;flex-wrap:wrap;gap:4px 6px;align-items:center;line-height:1.5}
.crumbs .sep{color:#b4a88f}
.crumbs [aria-current]{color:#5b5142}
main{padding-bottom:24px}
h1{font-size:26px;line-height:1.35;margin:10px 0 6px}
h2{font-size:18px;margin:26px 0 8px;padding-bottom:4px;border-bottom:1px solid #ded3bf}
h3{font-size:16px;margin:18px 0 6px}
.lead{color:#5b5142;margin:0 0 16px}
.muted{color:#7a6c55;font-size:14px}
a{color:#315f66}
a:hover{text-decoration-thickness:2px}
ul,ol{padding-left:1.4em;margin:6px 0}
li{margin:3px 0}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.92em;background:#efe8d8;border-radius:3px;padding:0 4px;overflow-wrap:anywhere}
.tw{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:8px 0}
table{border-collapse:collapse;width:100%;font-size:15px}
th,td{text-align:left;padding:5px 8px;border-bottom:1px solid #e4dac7;vertical-align:top}
th{color:#7a6c55;font-weight:600}
.kv th{width:6.5em}
td.n,th.n{text-align:right;white-space:nowrap}
.go{margin:24px 0}
.btn{display:inline-block;padding:7px 13px;border:1px solid #b9aa8f;border-radius:6px;text-decoration:none;color:#315f66;background:#fbf7ee}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;margin:14px 0}
.card{display:block;padding:12px 14px;border:1px solid #ded3bf;border-radius:8px;text-decoration:none;color:inherit;background:#fbf7ee}
.card b{display:block;color:#315f66;font-size:17px}
.card span{display:block;color:#7a6c55;font-size:13px;margin-top:2px}
.linklist{display:flex;flex-wrap:wrap;gap:6px 8px;margin:8px 0;padding:0;list-style:none}
.linklist li{margin:0}
.tag{display:inline-block;padding:2px 8px;border:1px solid #d7cbb5;border-radius:12px;font-size:13px;text-decoration:none;color:#315f66;background:#fbf7ee}
.pill{display:inline-block;padding:1px 7px;border-radius:10px;background:#ece2ce;color:#6d5b3c;font-size:12px;margin-right:4px}
.article p{margin:8px 0}
.article h2{scroll-margin-top:12px}
tr:target{background:#fbf1d6}
.toc{border:1px solid #ded3bf;border-radius:8px;padding:8px 14px;margin:14px 0;background:#fbf7ee;font-size:14px}
.toc b{display:block;margin-bottom:4px;color:#7a6c55}
.toc ul{margin:0;padding-left:1.2em}
blockquote{margin:10px 0;padding:6px 12px;border-left:3px solid #c9b690;background:#fbf7ee;color:#5b5142}
.note{margin:10px 0;padding:8px 12px;border:1px solid #e2d4b4;border-left:3px solid #b58b3a;border-radius:4px;background:#fbf4e2;font-size:14px;color:#5b4631}
footer{padding:16px 16px 40px;color:#7a6c55;font-size:13px;border-top:1px solid #ded3bf;margin-top:20px}
.sitehead{padding-top:12px}
.sitenav{display:flex;flex-wrap:wrap;gap:4px 12px;margin-bottom:8px;font-size:13px}
.sitenav a{text-decoration:none}
.sitenav .navgh{font-weight:600}
.sitenav .navplay{font-weight:600}
.pager{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:20px 0 4px;padding-top:10px;border-top:1px solid #ded3bf;font-size:14px}
.pager a{text-decoration:none}
.pager .sp{flex:1}
.langswitch{font-size:13px;margin:6px 0 0}
.langswitch a{text-decoration:none}
pre.helptext{white-space:pre-wrap;overflow-wrap:anywhere;background:#fbf7ee;border:1px solid #ded3bf;border-radius:6px;padding:12px;font:13px/1.65 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;max-width:100%}
.searchform{display:flex;gap:8px;margin:14px 0}
.searchform input{flex:1;min-width:0;padding:9px 12px;border:1px solid #b9aa8f;border-radius:6px;font:inherit;background:#fffdf8;color:#2b2418}
.searchform button{padding:8px 16px;border:1px solid #b9aa8f;border-radius:6px;background:#fbf7ee;color:#315f66;font:inherit;cursor:pointer}
.sresults{list-style:none;padding:0;margin:10px 0}
.sresults li{padding:8px 0;border-bottom:1px solid #e4dac7}
.sresults a{font-weight:600;text-decoration:none;font-size:16px}
.sresults .sp{color:#7a6c55;font-size:13px;margin-left:6px}
.sresults .sd{display:block;color:#5b5142;font-size:13px;margin-top:2px}
footer .footlinks{display:flex;flex-wrap:wrap;gap:4px 10px;margin:4px 0}
.fbfm{display:grid;gap:12px;margin:14px 0;max-width:700px}
.fbfm label{display:grid;gap:5px;font-size:14px;color:#5b5142}
.fbfm input,.fbfm select,.fbfm textarea{width:100%;padding:8px 10px;border:1px solid #b9aa8f;border-radius:6px;font:inherit;background:#fffdf8;color:#2b2418}
.fbfm textarea{min-height:130px;resize:vertical}
.fbbtns{display:flex;flex-wrap:wrap;gap:8px}
.fbbtns .btn{cursor:pointer;font:inherit}
.pagefb{margin:18px 0 0;padding-top:10px;border-top:1px dashed #ded3bf;font-size:13px}
.skip{position:absolute;left:-9999px;top:0;z-index:10;padding:8px 12px;background:#315f66;color:#fffdf8;border-radius:0 0 6px 0;text-decoration:none}
.skip:focus{left:0}
.chips{display:flex;flex-wrap:wrap;gap:6px 8px;margin:10px 0}
.chips a,.chips .on{display:inline-block;padding:2px 9px;border:1px solid #d7cbb5;border-radius:12px;font-size:13px;text-decoration:none;color:#315f66;background:#fbf7ee}
.plainlist,.tight{padding-left:1.2em}.plainlist li,.tight li{margin:3px 0}
.tags{display:flex;flex-wrap:wrap;gap:4px 6px;margin:8px 0}
.verify{font-size:14px}.verify th,.verify td{padding:4px 7px}
td.n{font-variant-numeric:tabular-nums}
.routecmd{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0}
.srclink{word-break:break-all}
.mini{padding:2px 8px;border:1px solid #b9aa8f;border-radius:6px;background:#fbf7ee;color:#315f66;font:13px inherit}
.pctx{font-size:12px;color:#7a6c55;overflow-wrap:anywhere}
@media(prefers-color-scheme:dark){.fbfm label{color:#a99f8c}.fbfm input,.fbfm select,.fbfm textarea{background:#171a16;border-color:#3a3a32;color:#e6dfd0}.pagefb{border-color:#2c2c26}.chips a{background:#171a16;border-color:#3a3a32;color:#8fd0ff}.mini{background:#171a16;border-color:#3a3a32;color:#8fd0ff}}
@media(prefers-color-scheme:dark){
body{background:#121411;color:#e6dfd0}
h1{color:#f2ead9}
.lead{color:#b8ae9b}
h2{border-color:#333;color:#f2ead9}
h3{color:#f2ead9}
h2,th,footer,.muted,.toc b,.crumbs .sep,.crumbs [aria-current]{color:#a99f8c}
th,td{border-color:#2c2c26}
a{color:#8fd0ff}
.btn,.card,.toc,blockquote,.tag{background:#171a16;border-color:#3a3a32;color:#8fd0ff}
.card b{color:#8fd0ff}.card span{color:#a99f8c}
code{background:#23261f;color:#e6dfd0}
.pill{background:#2a2a22;color:#c9b98f}
.note{background:#211d14;border-color:#5a4a28;border-left-color:#b58b3a;color:#d9c9a8}
.pager{border-color:#2c2c26}
pre.helptext,.searchform input,.searchform button{background:#171a16;border-color:#3a3a32;color:#e6dfd0}
.sresults li{border-color:#2c2c26}.sresults .sp,.sresults .sd{color:#a99f8c}
header a,footer a{color:#d8a373}
}
.regmap{display:block;width:auto;height:auto;max-width:100%;max-height:72vh;margin:10px 0;background:#fbf7ee;border:1px solid #ded3bf;border-radius:8px}
.regmap a rect{fill:#cfdcc6;stroke:#fbf7ee;stroke-width:1.2}
.regmap g rect{fill:#cfdcc6;stroke:#fbf7ee;stroke-width:1.2}
.regmap a:hover rect{fill:#b58b3a}
.regmap a.sp rect{stroke:#b58b3a;stroke-width:2}
.regmap g.sp rect{stroke:#b58b3a;stroke-width:2;fill:#e7c98f}
.regmap a.fly rect{stroke:#2f6f9f;stroke-width:2}
.regmap a.sp.fly rect{stroke:#2f6f9f}
.reglegend{font-size:13px}
.skinds{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.skinds button{padding:3px 10px;border:1px solid #d7cbb5;border-radius:12px;font:13px inherit;cursor:pointer;color:#315f66;background:#fbf7ee}
.skinds button.on{background:#315f66;color:#fbf7ee;border-color:#315f66}
.sresults mark{background:#ffd75e;color:#2b2418;border-radius:2px;padding:0 1px}
@media(prefers-color-scheme:dark){
.regmap{background:#171a16;border-color:#3a3a32}
.regmap a rect,.regmap g rect{fill:#2c3a2b;stroke:#171a16}
.regmap a:hover rect{fill:#b58b3a}
.regmap g.sp rect{fill:#5a4a28}
.regmap a.sp rect,.regmap g.sp rect{stroke:#d8a64e}
.regmap a.fly rect{stroke:#7fb7e8}
.skinds button{background:#171a16;border-color:#3a3a32;color:#8fd0ff}
.skinds button.on{background:#2d5a78;border-color:#2d5a78;color:#f2ead9}
.sresults mark{background:#6b5418;color:#fff3c4}
}
@media(max-width:520px){h1{font-size:22px}.kv th{width:5.2em}.cards{grid-template-columns:1fr}.card{padding:10px 12px}}`;

function crumbHtml(crumbs, rel, gameId) {
  if (!crumbs || !crumbs.length) return '';
  return '<nav class="crumbs" aria-label="面包屑">' + crumbs.map((c, i) => {
    const sep = i ? '<span class="sep" aria-hidden="true">/</span>' : '';
    if (i === crumbs.length - 1 || c.to === undefined) return sep + '<span aria-current="page">' + esc(c.name) + '</span>';
    const href = c.to === '' ? rel + '?g=' + encodeURIComponent(gameId) : rel + c.to;
    return sep + '<a href="' + esc(href) + '">' + esc(c.name) + '</a>';
  }).join('') + '</nav>';
}

// 给长文静态页生成目录：正文里的 <h3> 加 id，页首插入 .toc 目录（与攻略页同样式）
export function withToc(html, minSections = 3) {
  let s = String(html || '');
  const hs = [...s.matchAll(/<h3(\s[^>]*)?>([\s\S]*?)<\/h3>/g)];
  if (hs.length < minSections) return s;
  const items = [];
  let i = 0;
  s = s.replace(/<h3(\s[^>]*)?>([\s\S]*?)<\/h3>/g, (m, attr, inner) => {
    const id = 'sec' + (i++);
    const label = inner.replace(/<[^>]+>/g, '').trim();
    items.push('<li><a href="#' + id + '">' + esc(label) + '</a></li>');
    return '<h3' + (attr || '') + ' id="' + id + '">' + inner + '</h3>';
  });
  const toc = '<nav class="toc" aria-label="本文目录"><b>本文目录</b><ul>' + items.join('') + '</ul></nav>';
  const h1 = s.indexOf('</h1>');
  if (h1 >= 0) return s.slice(0, h1 + 5) + toc + s.slice(h1 + 5);
  return toc + s;
}

export const GITHUB_BLOB = GITHUB_REPO + '/blob/main/games/zjmud/mudlib';
export function srcUrl(f) {
  let p = String(f || '').trim().replace(/^\/+/, '');
  if (!p) return '';
  if (!/\.(c|h)$/.test(p)) p += '.c';
  return GITHUB_BLOB + '/' + p.split('/').map(encodeURIComponent).join('/');
}

export function srcAnchor(f, label) {
  const u = srcUrl(f);
  return u ? '<a class="srclink" href="' + u + '" target="_blank" rel="noopener">' + esc(label || f) + '</a>' : '';
}

export function breadcrumbLd(crumbs, gameId, canonical) {
  if (!crumbs || !crumbs.length) return null;
  return {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => {
      const item = { '@type': 'ListItem', position: i + 1, name: c.name };
      if (i === crumbs.length - 1) item.item = canonical;
      else item.item = c.to === '' ? SITE + '/wiki/?g=' + encodeURIComponent(gameId) : absUrl(c.to);
      return item;
    }),
  };
}

function siteHeadHtml(crumbs, rel, gameId, navLinks, pagePath) {
  const items = navLinks || [
    ['p/' + gameId + '/index.html', '资料总目录'],
    ['p/' + gameId + '/list/index.html', '分类归档'],
    ['guide/index.html', '攻略'],
    ['rule/index.html', '规则'],
    ['tool/index.html', '工具'],
    ['cmd/index.html', '指令'],
    ['prompts/index.html', '提示原文'],
    ['topic/index.html', '专题'],
    ['help/index.html', '帮助原文'],
    ['search.html', '搜索'],
    ['updates/index.html', '更新日志'],
  ];
  const fbHref = rel + 'feedback.html' + (pagePath && pagePath !== 'feedback.html' ? '?url=' + encodeURIComponent(absUrl(pagePath)) : '');
  const nav = '<nav class="sitenav" aria-label="站点导航">' +
    items.map(([to, label]) => '<a href="' + rel + to + '">' + esc(label) + '</a>').join('') +
    '<a href="' + rel + '?g=' + encodeURIComponent(gameId) + '">交互百科</a>' +
    '<a class="navplay" href="' + rel + '../' + encodeURIComponent(gameId) + '/">进游戏</a>' +
    '<a href="' + fbHref + '">反馈</a>' +
    '<a class="navgh" href="' + GITHUB_REPO + '" rel="noopener" target="_blank">GitHub</a></nav>';
  return '<header class="sitehead">' + nav + crumbHtml(crumbs, rel, gameId) + '</header>';
}

// 静态页表格语义：表头 <th> 加 scope="col"（表头行/thead 内）或 scope="row"（行首标签）
export function addThScope(html) {
  return String(html || '').replace(/<table\b[^>]*>[\s\S]*?<\/table>/g, (tbl) => {
    let firstRow = true;
    return tbl.replace(/<thead>[\s\S]*?<\/thead>|<tr\b[^>]*>[\s\S]*?<\/tr>/g, (row) => {
      if (/^<thead>/.test(row)) return row.replace(/<th>/g, '<th scope="col">');
      const isHeaderRow = firstRow && !/<td\b/.test(row) && /<th>/.test(row);
      firstRow = false;
      if (isHeaderRow) return row.replace(/<th>/g, '<th scope="col">');
      return row.replace(/<th>/g, '<th scope="row">');
    });
  });
}

export function layout(o) {
  const {path: p, gameId, title, desc, crumbs = [], body, jsonLd = [], head = '', ogType = 'article', published = '', updated = '', made = '' } = o;
  const rel = wikiRel(p);
  const canonical = absUrl(p);
  const fullTitle = title + ' · 书剑江湖百科';
  const lds = [breadcrumbLd(crumbs, gameId, canonical), ...jsonLd].filter(Boolean);
  const pubMeta = published ? '<meta property="article:published_time" content="' + esc(published) + '">' : '';
  const modMeta = updated ? '<meta property="article:modified_time" content="' + esc(updated) + '">' : '';
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + esc(fullTitle) + '</title><meta name="description" content="' + esc(desc) + '">' +
    '<link rel="canonical" href="' + canonical + '">' +
    '<meta property="og:type" content="' + ogType + '"><meta property="og:site_name" content="书剑江湖百科">' +
    '<meta property="og:title" content="' + esc(fullTitle) + '"><meta property="og:description" content="' + esc(desc) + '">' +
    '<meta property="og:url" content="' + canonical + '"><meta property="og:image" content="' + SITE + '/wiki/og.png">' +
    '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' +
    '<meta name="twitter:card" content="summary">' + pubMeta + modMeta +
    '<link rel="icon" href="' + SITE + '/icons/zjmud-192.png">' +
    '<link rel="alternate" type="application/rss+xml" title="书剑江湖百科 · 更新" href="' + SITE + '/wiki/updates/feed.xml">' +
    '<link rel="stylesheet" href="' + rel + 'p/style.css">' + head +
    lds.map((ld) => '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>').join('') +
    '</head><body>' +
    '<a class="skip" href="#main">跳到正文</a>' +
    siteHeadHtml(crumbs, rel, gameId, o.navLinks, p) +
    '<main id="main">' + addThScope(body) + (p !== 'feedback.html' && p !== 'feedback-trad.html' ? '<p class="pagefb">发现这一页有错或缺少资料？<a href="' + rel + 'feedback.html?url=' + encodeURIComponent(canonical) + '">提交反馈</a> · <a href="' + rel + '?g=' + encodeURIComponent(gameId) + '#/feedback?url=' + encodeURIComponent(canonical) + '">在交互百科反馈</a></p>' : '') + '</main>' +
    '<footer><div class="footlinks">' +
    '<a href="' + rel + '?g=' + encodeURIComponent(gameId) + '">交互百科</a>' +
    '<a href="' + rel + 'p/' + gameId + '/index.html">资料总目录</a>' +
    '<a href="' + rel + 'p/' + gameId + '/list/index.html">分类归档</a>' +
    '<a href="' + rel + 'guide/index.html">攻略</a>' +
    '<a href="' + rel + 'rule/index.html">规则与机制</a>' +
    '<a href="' + rel + 'tool/index.html">工具与索引</a>' +
    '<a href="' + rel + 'cmd/index.html">指令手册</a>' +
    '<a href="' + rel + 'prompts/index.html">提示原文</a>' +
    '<a href="' + rel + 'updates/index.html">更新日志</a>' +
    '<a href="' + rel + '?g=' + encodeURIComponent(gameId) + '#/data">开放数据</a>' +
    '<a href="' + rel + '../' + encodeURIComponent(gameId) + '/">进游戏</a>' +
    '<a href="' + rel + 'feedback.html">反馈与纠错</a>' +
    '<a href="' + GITHUB_REPO + '" rel="noopener" target="_blank">GitHub</a>' +
    '</div>资料构建于 ' + madeTimeHtml(made) + '。</footer>' +
    '</body></html>';
}
