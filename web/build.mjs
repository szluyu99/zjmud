import { writeArchive } from './wiki/archive.mjs';
// Build the static single-player site (GitHub Pages) into ./site:
//   site/index.html            game picker
//   site/driver/               FluffOS wasm driver (fluffos.js + fluffos.wasm)
//   site/mudwasm.js            in-browser runtime (web/mudwasm.js)
//   site/<game>/               the game's web client, patched to use MudWasm.Socket
//   site/<game>/mudlib.bin.gz  packed mudlib
// usage: node web/build.mjs [--driver DIR] [--out DIR]
//   DIR defaults: driver = $FLUFFOS_WASM or web/driver ; out = site
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto'; import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { genWiki } from './wiki/gen.mjs';
import { buildAtlas, buildFamPins } from './wiki/atlas.mjs';
import { journeys } from './wiki/journeys.mjs';
import { planSlugMap } from './wiki/plan-ask.mjs';
import { writeStatic, buildMaps } from './wiki/static.mjs';
import { writeRegionGuides } from './wiki/region-guides.mjs';
import { writeFamilyGuides } from './wiki/family-guides.mjs';
import { writeStoryBook } from './wiki/story-book.mjs';
import { writeItemBook } from './wiki/item-book.mjs';
import { writeTalkBook } from './wiki/talk-book.mjs';
import { writeDungeonGuides } from './wiki/dungeon-guides.mjs';
import { writeTrainingGuides } from './wiki/training-guides.mjs';
import { writeFeedbackPage } from './wiki/feedback.mjs';
import { writeHealthReport } from './wiki/health.mjs';
import { writeGuides } from './wiki/guides.mjs';
import { writeRulePages } from './wiki/rule-pages.mjs';
import { writePromptsBook } from './wiki/prompts-book.mjs';
import { writeToolPages, slotNames } from './wiki/tool-pages.mjs';
import { writeCmdPages } from './wiki/cmd-pages.mjs';
import { writeCmpPages, cmpPagesOf } from './wiki/cmp-pages.mjs';
import { RULE_PAGES } from './wiki/rule-pages.mjs';
import { TOOL_PAGES } from './wiki/tool-pages.mjs';
import { writeNotFoundPage } from './wiki/not-found.mjs';
import { writeUpdates } from './wiki/updates.mjs';
import { writeHelpPages } from './wiki/help-pages.mjs';
import { writeTopics } from './wiki/topics.mjs';
import { writeSearchPage } from './wiki/search-page.mjs';
import { writeTrad } from './wiki/trad.mjs';
import { relinkStatic } from './wiki/relink.mjs';
import { writeExtraPages, writeDataPage } from './wiki/extra-pages.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const driverDir = path.resolve(arg('--driver', process.env.FLUFFOS_WASM || path.join(root, 'web/driver')));
const out = path.resolve(arg('--out', path.join(root, 'site')));
const SITE = 'https://szluyu99.github.io/zjmud';

// 游戏内小地图（web/minimap.js）从 ../wiki/<game>.json 里只读这些字段：房间名/出口/特殊出口/户外/带路指令、
// 人物名和常驻位置、物品名和产出位置、fly 落脚点。不进百科页的游戏只写这一份精简包。
export function minimapData(data) {
  const rooms = {};
  for (const [f, r] of Object.entries(data.rooms || {})) {
    rooms[f] = { s: r.s, e: r.e || {}, ...(r.x && r.x.length ? { x: r.x } : {}), ...(r.o ? { o: r.o } : {}), ...(r.go ? { go: r.go } : {}) };
  }
  const npcs = {};
  for (const [f, n] of Object.entries(data.npcs || {})) npcs[f] = { name: n.name, ...(n.at && n.at.length ? { at: n.at } : {}) };
  const items = {};
  for (const [f, i] of Object.entries(data.items || {})) {
    items[f] = { name: i.name, ...(i.found && i.found.length ? { found: i.found } : {}), ...(i.sold && i.sold.length ? { sold: i.sold } : {}), ...(i.carried && i.carried.length ? { carried: i.carried } : {}) };
  }
  return { rooms, npcs, items, fly: data.fly || [] };
}

export const GAMES = [
  { id: 'zjmud', config: 'config.zj', title: '书剑江湖', desc: '指间争锋 MUD，图形按钮界面', zj: true, wiki: true },
  // 覆盖层：先拷 base 游戏，再把 games/<id>/ 里的文件盖上去（只放新增或改过的文件）
  // 远征的百科不再单独列出：它只是书剑江湖上的玩法，进游戏仍可玩；
  // 数据照样生成一份给游戏里的小地图用，但不进百科的游戏列表。
  { id: 'zjrogue', base: 'zjmud', config: 'config.zj', title: '书剑江湖·远征', desc: '实验版：在书剑江湖上做「江湖远征」新玩法，开发中。存档和书剑江湖分开', zj: true, wiki: true, wikiPage: false },
];

// --only a,b：只构建其中几个游戏（调试某个游戏时省时间；产物是局部的，不要拿去发布）
{
  const only = arg('--only', '').split(',').map((s) => s.trim()).filter(Boolean);
  if (only.length) {
    const unknown = only.filter((id) => !GAMES.some((g) => g.id === id));
    if (unknown.length) {
      console.error(`--only: no such game: ${unknown.join(', ')}; known: ${GAMES.map((g) => g.id).join(', ')}`);
      process.exit(1);
    }
    GAMES.splice(0, GAMES.length, ...GAMES.filter((g) => only.includes(g.id)));
  }
}

// games/<id>/{www,mudlib}；带 base 的游戏先拷 base 再叠上自己的文件，放到临时目录
const stageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mudbuild-'));
process.on('exit', () => fs.rmSync(stageRoot, { recursive: true, force: true }));
function gameDir(g, sub) {
  if (!g.base) return path.join(root, 'games', g.id, sub);
  const dst = path.join(stageRoot, g.id, sub);
  if (fs.existsSync(dst)) return dst;
  fs.cpSync(path.join(root, 'games', g.base, sub), dst, { recursive: true });
  const over = path.join(root, 'games', g.id, sub);
  let n = 0;
  if (fs.existsSync(over)) {
    (function walk(d, rel) {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        if (e.name === '.gitkeep' || e.name === '.DS_Store') continue;
        const r = path.join(rel, e.name);
        if (e.isDirectory()) walk(path.join(d, e.name), r);
        else { fs.mkdirSync(path.dirname(path.join(dst, r)), { recursive: true }); fs.copyFileSync(path.join(d, e.name), path.join(dst, r)); n++; }
      }
    })(over, '');
  }
  console.log(`${g.id}/${sub}: ${g.base} + ${n} overlay file(s)`);
  return dst;
}

for (const f of ['fluffos.js', 'fluffos.wasm']) {
  if (!fs.existsSync(path.join(driverDir, f))) {
    console.error(`missing ${f} in ${driverDir}; download the wasm driver first (see README.md 浏览器单机版)`);
    process.exit(1);
  }
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'driver'), { recursive: true });
for (const f of ['fluffos.js', 'fluffos.wasm']) fs.copyFileSync(path.join(driverDir, f), path.join(out, 'driver', f));
fs.copyFileSync(path.join(root, 'web/mudwasm.js'), path.join(out, 'mudwasm.js'));
fs.copyFileSync(path.join(root, 'web/minimap.js'), path.join(out, 'minimap.js'));
fs.writeFileSync(path.join(out, '.nojekyll'), '');

const head = (g) =>
  `<script src="../driver/fluffos.js"></script>\n<script src="../mudwasm.js"></script>\n` +
  `<script>MudWasm.start({ game: ${JSON.stringify(g.id)}, config: ${JSON.stringify(g.config)} });</script>\n`;

// ---------- PWA: per-game manifest + icons + head tags ----------
// Each game is its own installable app (own home-screen icon, opens straight into
// that game). start_url/scope are relative to the manifest, so the site works under
// any path (GitHub Pages serves it at /zjmud/).
const ICONS = path.join(root, 'web/icons');
fs.mkdirSync(path.join(out, 'icons'), { recursive: true });
for (const f of fs.readdirSync(ICONS)) if (f.endsWith('.png')) fs.copyFileSync(path.join(ICONS, f), path.join(out, 'icons', f));

function writeManifest(dir, id, name, shortName, iconBase) {
  fs.writeFileSync(path.join(dir, 'manifest.webmanifest'), JSON.stringify({
    name, short_name: shortName, lang: 'zh-CN',
    start_url: './', scope: './', display: 'standalone', orientation: 'any',
    background_color: '#000000', theme_color: '#000000',
    icons: [192, 512].map((n) => ({ src: `${iconBase}icons/${id}-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any maskable' })),
  }, null, 2));
}
const pwaHead = (id, title, iconBase, opts = {}) =>
  `<link rel="manifest" href="${opts.manifest || 'manifest.webmanifest'}">\n` +
  (opts.theme === false ? '' : `<meta name="theme-color" content="${opts.theme || '#000000'}">\n`) +
  `<meta name="apple-mobile-web-app-capable" content="yes">\n` +
  `<meta name="mobile-web-app-capable" content="yes">\n` +
  `<meta name="apple-mobile-web-app-status-bar-style" content="black">\n` +
  `<meta name="apple-mobile-web-app-title" content="${title}">\n` +
  `<link rel="apple-touch-icon" href="${iconBase}icons/${id}-180.png">\n` +
  `<link rel="icon" type="image/png" sizes="192x192" href="${iconBase}icons/${id}-192.png">\n`;
// insert right after <head>; drop the game's own duplicates of the same tags first
function addPwaHead(html, g) {
  html = html.replace(/\s*<meta name="apple-mobile-web-app-(capable|status-bar-style)"[^>]*>/g, '');
  if (!/<head>/i.test(html)) throw new Error(g.id + ': <head> not found');
  return html.replace(/<head>/i, (m) => m + '\n' + pwaHead(g.id, g.title, '../'));
}

const toolbar = `
<style>
#mudwasm-bar button{width:auto;min-width:44px;height:24px;margin:0 0 0 4px;padding:0 8px;font:12px sans-serif;color:#ccc;background:rgba(40,40,40,.85);border:1px solid rgba(150,150,150,.4);border-radius:4px}
#mudwasm-panel button{margin:2px 0 0 4px}
</style>
<div id="mudwasm-bar" style="position:fixed;right:4px;top:4px;z-index:9999;font:12px sans-serif;opacity:.85;text-align:right">
  <!--WIKIBTN--><button onclick="var p=document.getElementById('mudwasm-panel');p.style.display=p.style.display=='none'?'block':'none'" title="存档 / 换游戏">存档</button>
  <div id="mudwasm-panel" style="display:none;margin-top:2px;background:#222;padding:3px;border-radius:3px">
  <button onclick="MudWasm.exportSave()" title="下载存档文件">导出存档</button>
  <label style="cursor:pointer"><input type="file" accept=".json" style="display:none" onchange="this.files[0]&&MudWasm.importSave(this.files[0])"><button onclick="this.previousElementSibling.click()" title="从文件恢复存档">导入存档</button></label>
  <button onclick="MudWasm.resetSave()" title="清除本浏览器中的存档">重置</button>
  <button onclick="var w=document.getElementById('mudwasm-wiz');w.style.display=w.style.display=='none'?'block':'none'" title="把某个角色设为巫师（单机测试用）">巫师</button>
  <a href="../" style="color:#9cf;margin-left:4px">换游戏</a>
  <div id="mudwasm-wiz" style="display:none;margin-top:3px;color:#ddd">
  角色ID <input id="mudwasm-wiz-id" size="8" placeholder="英文账号">
  <select id="mudwasm-wiz-level"><option>admin</option><option>arch</option><option>wizard</option><option>apprentice</option><option>immortal</option><option value="">取消巫师</option></select>
  <button id="mudwasm-wiz-ok" onclick="MudWasm.setWizard(document.getElementById('mudwasm-wiz-id').value,document.getElementById('mudwasm-wiz-level').value)">确定</button>
  </div>
  </div>
</div>`;

function patchTerminalClient(html, g) {
  const rep = (from, to) => {
    if (!html.includes(from)) throw new Error(`${g.id}: pattern not found: ${from}`);
    html = html.split(from).join(to);
  };
  rep('this.ws = new WebSocket(wsUrl, protocols);', 'this.ws = new MudWasm.Socket();');
  rep('<script src="vendor/xterm.js"></script>', head(g) + '<script src="vendor/xterm.js"></script>');
  rep('</body>', toolbar + '\n</body>');
  return addPwaHead(html, g);
}

function patchZjmud(dir, g) {
  // sockshim.js: replace the WebSocket with MudWasm.Socket
  const f = path.join(dir, 'sockshim.js');
  let s = fs.readFileSync(f, 'utf8');
  const from = "var ws = new WebSocket(url, ['telnet']);";
  if (!s.includes(from)) throw new Error(g.id + ': sockshim pattern not found');
  s = s.replace(from, 'var ws = new MudWasm.Socket();');
  fs.writeFileSync(f, s);
  const fi = path.join(dir, 'index.html');
  let html = fs.readFileSync(fi, 'utf8');
  if (!html.includes('<script src="sockshim.js"></script>')) throw new Error(g.id + ': index pattern not found');
  html = html.replace('<script src="sockshim.js"></script>', head(g) + '<script src="sockshim.js"></script>');
  html = html.replace('</body>', toolbar + '\n</body>');
  // 小地图：挂在客户端的 writeToST / writeToEX 上，必须在 main.js 之后加载
  if (!html.includes('<script src="main.js" ></script>')) throw new Error(g.id + ': main.js tag not found');
  html = html.replace('<script src="main.js" ></script>', '<script src="main.js" ></script>\n  <script src="../minimap.js"></script>');
  html = addPwaHead(html, g);
  // 百科：工具栏上和「存档」并排的按钮（游戏里打开浮层；浮层不可用时去百科页面）
  html = html.replace('<!--WIKIBTN-->', g.wiki
    ? '<button onclick="if(!(window.MudMiniMap&&MudMiniMap.wiki&&MudMiniMap.wiki(\'\')))location.href=\'../wiki/?g=' + g.id + '\'" title="查武功、师父、物品、地点">百科</button>' : '');
  fs.writeFileSync(fi, html);
}

for (const g of GAMES) {
  const dst = path.join(out, g.id);
  fs.cpSync(gameDir(g, 'www'), dst, { recursive: true });
  for (const junk of ['AGENTS.md', 'README.md', 'wasm']) fs.rmSync(path.join(dst, junk), { recursive: true, force: true });
  writeManifest(dst, g.id, g.title + ' · 单机版', g.title, '../');
  if (g.zj) patchZjmud(dst, g);
  else {
    const fi = path.join(dst, 'index.html');
    fs.writeFileSync(fi, patchTerminalClient(fs.readFileSync(fi, 'utf8'), g));
  }
  execFileSync(process.execPath, [path.join(root, 'web/pack.mjs'), gameDir(g, 'mudlib'), path.join(dst, 'mudlib.bin.gz')], { stdio: 'inherit' });
}

// ---------- offline wiki: data read out of the running mudlib (web/wiki/gen.mjs) ----------
{
  const wdir = path.join(out, 'wiki');
  fs.mkdirSync(wdir, { recursive: true });
  for (const f of ['wiki.js', 'wiki.css', 'reading.js', 'reading.css', 'og.png', 's2t.json']) fs.copyFileSync(path.join(root, 'web/wiki', f), path.join(wdir, f));
  const list = [];
  const wikiMeta = {};
  const staticUrls = [];
  const updatesHistory = JSON.parse(fs.readFileSync(path.join(root, 'web/wiki/updates.json'), 'utf8'));
  const today = new Date().toISOString().slice(0, 10);
  for (const g of GAMES.filter((x) => x.wiki)) {
    const t0 = Date.now();
    const mudlibDir = gameDir(g, 'mudlib');
    const data = await genWiki({ driverDir, mudlibDir, config: g.config, title: g.title });
    if (g.wikiPage !== false) {
      data.journeys = journeys;
      const { maps } = buildMaps(data);
      for (const [kind, field] of Object.entries({ room: 'rooms', skill: 'skills', npc: 'npcs', item: 'items' })) {
        for (const [key, value] of Object.entries(data[field])) value.pageSlug = maps[kind][key];
      }
      data.famSlugs = maps.fam;
      data.planSlugs = Object.fromEntries(planSlugMap(data));
    }
    const mudlibFiles = new Set();
    try {
      (function walk(d, rel) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const r = rel ? rel + '/' + e.name : e.name; if (e.isDirectory()) walk(path.join(d, e.name), r); else mudlibFiles.add(r); } })(mudlibDir, '');
    } catch {}
    // 按脚本路径独立统计，避免漏扫目录时仍显示收录完整。
    const scripts = [...mudlibFiles].filter((f) => /^kungfu\/skill\/[^/]+\/(?:perform\/|exert\/)?[^/]+\.c$/.test(f));
    const indexed = new Set(Object.values(data.skills).flatMap((s) => s.pfm.map((p) => p.f + '.c')));
    const missing = scripts.filter((f) => !indexed.has('/' + f));
    data.pfmCoverage = { total: scripts.length, included: scripts.length - missing.length, missing };
    // 与上一版数据对比（本地有上次的包就用它，否则用仓库里的快照）
    let base = null;
    let baseFrom = '';
    const snapPath = path.join(root, 'web/wiki/snapshot.json');
    try { base = JSON.parse(fs.readFileSync(path.join(wdir, g.id + '.json'), 'utf8')); baseFrom = 'local'; } catch {}
    // CI 里既没有上次的包、仓库快照也过期，就去线上拿一份「名字目录」当基准，
    // 这样每次部署都能真的和线上那一版比，而不是永远显示「没变」。
    if (!base) {
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 8000);
        const grab = async (name) => {
          const res = await fetch('https://szluyu99.github.io/zjmud/wiki/' + g.id + '.' + name + '.json', { signal: ctl.signal });
          if (!res.ok) throw new Error(name + ' ' + res.status);
          return res.json();
        };
        const [cat, idx] = await Promise.all([grab('catalog'), grab('index')]);
        clearTimeout(timer);
        base = {
          live: 1,
          made: (idx && idx.made) || '',
          skills: (cat && cat.skills) || {},
          npcs: (cat && cat.npcs) || {},
          items: (cat && cat.items) || {},
          countsRooms: idx && idx.counts ? idx.counts.rooms : 0,
        };
        baseFrom = 'live';
      } catch (e) {
        baseFrom = '';
      }
    }
    if (!base) { try { base = JSON.parse(fs.readFileSync(snapPath, 'utf8')); baseFrom = 'snapshot'; } catch {} }
    const dataDiff = (prev, cur) => {
      const live = prev && prev.live;
      const out = { base: prev ? (prev.made || '') : '', made: cur.made || '', baseFrom: '', counts: {}, added: {}, removed: {}, renamed: {} };
      for (const k of ['skills', 'npcs', 'items', 'rooms']) {
        const a = (prev && prev[k]) || {}, b = cur[k] || {};
        const ak = Object.keys(a), bk = Object.keys(b);
        out.counts[k] = { before: ak.length, after: bk.length };
        if (live && k === 'rooms') {
          // 线上目录里没有房间明细，只能比总量
          out.counts[k].before = (prev.countsRooms || 0);
          out.counts[k].added = null;
          out.counts[k].removed = null;
          out.counts[k].renamed = null;
          out.added[k] = [];
          out.removed[k] = [];
          out.renamed[k] = [];
          continue;
        }
        const added = bk.filter((id) => !(id in a));
        const removed = ak.filter((id) => !(id in b));
        const renamed = live ? [] : bk.filter((id) => a[id] && a[id].name && b[id].name && a[id].name !== b[id].name && !b[id].rand)
          .map((id) => ({ id, from: a[id].name, to: b[id].name }));
        out.added[k] = added.slice(0, 300);
        out.removed[k] = removed.slice(0, 300);
        out.renamed[k] = renamed.slice(0, 300);
        out.counts[k].added = added.length;
        out.counts[k].removed = removed.length;
        out.counts[k].renamed = renamed.length;
        if (k === 'npcs' || k === 'items') {
          out.randSkipped = out.randSkipped || {};
          out.randSkipped[k] = bk.filter((id) => b[id] && b[id].rand).length;
        }
      }
      out.baseFrom = baseFrom;
      out.renameSkipped = !!(base && base.live);
      return out;
    };
    const diff = dataDiff(base, data);
    // 百科首屏改用 index + 按需 pack；整份包留给下载和 minimap。
    // 不进百科页的游戏（wikiPage: false，如 zjrogue）只有游戏内小地图会读 <game>.json：
    // 只写小地图用到的字段，省掉一份和 zjmud 几乎一样的 7.5MB 全量包和全套分片。
    const wikiUi = g.wikiPage !== false;
    if (wikiUi) fs.writeFileSync(path.join(wdir, g.id + '.json'), JSON.stringify(data));
    // 游戏内小地图只读这个精简包（约 1.4MB，gzip 后 160KB），不再拉 7.5MB 的整份 dump
    fs.writeFileSync(path.join(wdir, g.id + '.map.json'), JSON.stringify(minimapData(data)));
    const catalog = { skills: data.skills, npcs: data.npcs, items: data.items };
    const meta = Object.fromEntries(Object.entries(data).filter(([k]) => !['skills', 'npcs', 'items', 'rooms', 'title', 'made'].includes(k)));
    meta.diff = diff;
    // Keep the help directory on the initial page, not every article's body.
    // The short body is a readable fallback for a cached older wiki.js.
    meta.help = (data.help || []).map(({ k, t }) => ({ k, t, x: '帮助正文按需载入。请刷新百科后重新打开此篇，查看完整原文。' }));
    meta.helpTextPending = true;
    if (wikiUi) fs.writeFileSync(path.join(wdir, g.id + '.help-text.json'), JSON.stringify({ help: data.help || [] }));
    const counts = Object.fromEntries(Object.entries(data).filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v)).map(([k, v]) => [k, Object.keys(v).length]));
    // 首页要在详情包到达前就显示绝招总数，别先写 0 再跳
    counts.pfm = Object.values(data.skills || {}).reduce((n, s) => n + (s.pfm || []).filter((p) => p.name).length, 0);
    counts.setTerms = ((data.settings && data.settings.terms) || []).length;
    counts.help = (data.help || []).length;
    wikiMeta[g.id] = { title: data.title, rooms: counts.rooms, npcs: counts.npcs, items: counts.items, skills: counts.skills };
    // 首屏先只拿名字（几百 KB），点进具体条目时再拉对应的一份详情（名字相同，后到的覆盖上去）。
    const parts = {};
    let sizes;
    // 详情包整份发：{ skills: { id: {...} } }，字段和原来完全一样，页面后到的覆盖上去
    const take = (pack, obj) => { parts[pack] = { [pack]: obj }; };
    for (const [pack, kind] of [['skills', 'skills'], ['npcs', 'npcs'], ['items', 'items']]) {
      catalog[kind] = Object.fromEntries(Object.entries(catalog[kind] || {}).map(([id, e]) => [id, { name: e.name }]));
      take(pack, data[kind]);
    }
    sizes = { catalog: JSON.stringify(catalog).length, meta: JSON.stringify(meta).length, parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, JSON.stringify(v).length])) };
    if (wikiUi) {
      fs.writeFileSync(path.join(wdir, g.id + '.index.json'), JSON.stringify({ title: data.title, made: data.made, counts, sizes }));
      fs.writeFileSync(path.join(wdir, g.id + '.catalog.json'), JSON.stringify(catalog));
      for (const [k, v] of Object.entries(parts)) fs.writeFileSync(path.join(wdir, g.id + '.' + k + '.json'), JSON.stringify(v));
      fs.writeFileSync(path.join(wdir, g.id + '.rooms.json'), JSON.stringify(data.rooms));
      fs.writeFileSync(path.join(wdir, g.id + '.meta.json'), JSON.stringify(meta));
      // 门派/武功/物品页要挂的 help 篇章正文（按需拉，不占首屏）
      if (data.helpIdx) fs.writeFileSync(path.join(wdir, g.id + '.help.json'), JSON.stringify(data.helpIdx));
      // 全景图的布局离线算好，页面只当图片画（几 KB，手机上也不卡）
      fs.writeFileSync(path.join(wdir, g.id + '.atlas.json'), JSON.stringify({ ...buildAtlas(data), fam: buildFamPins(data) }));
    }
    if (g.wikiPage !== false) {
      list.push({ id: g.id, title: g.title });
      const helpStatic = writeHelpPages(data, g.id, out);
      staticUrls.push(...helpStatic.urls);
      staticUrls.push(...writeStatic(data, g.id, out, { helpByEntity: helpStatic.helpByEntity, helpMap: helpStatic.map }));
      staticUrls.push(...writeRegionGuides(data, g.id, out).urls);
      const famOut = writeFamilyGuides(data, g.id, out);
      staticUrls.push(...famOut.urls);
      const storyOut = writeStoryBook(data, g.id, out);
      staticUrls.push(...storyOut.urls);
      const itemOut = writeItemBook(data, g.id, out);
      staticUrls.push(...itemOut.urls);
      const talkOut = writeTalkBook(data, g.id, out);
      staticUrls.push(...talkOut.urls);
      const dungeonOut = writeDungeonGuides(data, g.id, out);
      staticUrls.push(...dungeonOut.urls);
      const trainingOut = writeTrainingGuides(data, g.id, out);
      staticUrls.push(...trainingOut.urls);
      staticUrls.push(...writeFeedbackPage(data, g.id, out).urls);
      staticUrls.push(...writeHealthReport(data, g.id, out).urls);
      const archive = writeArchive(data, g.id, out, mudlibDir);
      staticUrls.push(...archive.urls);
      fs.appendFileSync(path.join(wdir,'wiki.js'),'\nwindow.ArchiveTopics='+JSON.stringify(archive.topics)+';\n');
      fs.writeFileSync(path.join(wdir,'reading.js'), 'window.ArchiveEssays=' + JSON.stringify(archive.essayIndex) + ';\n' +
        fs.readFileSync(path.join(root,'web/wiki/reading.js'),'utf8'));
      const guideOut = writeGuides(data, g.id, out);
      fs.writeFileSync(path.join(wdir, g.id + '.guides.json'), JSON.stringify(guideOut.searchDocs || []));
      staticUrls.push(...guideOut.urls);
      const guideSlugs = (guideOut.meta || []).map((x) => x.slug);
      const toolSlugs = Object.keys(TOOL_PAGES);
      const slotKeys = slotNames(data);
      const cmdOut = writeCmdPages(data, g.id, out, { guideSlugs, ruleSet: Object.keys(RULE_PAGES), toolSet: toolSlugs, files: mudlibFiles });
      staticUrls.push(...cmdOut.urls);
      const cmpOut = writeCmpPages(data, g.id, out, { guideSlugs, ruleSet: Object.keys(RULE_PAGES), toolSet: toolSlugs, slotKeys, files: mudlibFiles });
      staticUrls.push(...cmpOut.urls);
      const ruleOut = writeRulePages(data, g.id, out, { guideSlugs, toolSlugs, slotKeys, files: mudlibFiles });
      staticUrls.push(...ruleOut.urls);
      const promptsOut = writePromptsBook(data, g.id, out);
      staticUrls.push(...promptsOut.urls);
      const toolOut = writeToolPages(data, g.id, out, { guideSlugs, files: mudlibFiles });
      staticUrls.push(...toolOut.urls);
      staticUrls.push(...writeTopics(data, g.id, out, { guidesMeta: guideOut.meta }).urls);
      const extraOut = writeExtraPages(data, g.id, out, { diff });
      staticUrls.push(...extraOut.urls);
      staticUrls.push(...writeSearchPage(data, g.id, out, {
        guidesMeta: guideOut.meta,
        guideDocs: guideOut.searchDocs || [],
        extraDocs: [...archive.docs, ...(famOut.docs || []), ...(storyOut.docs || []), ...(itemOut.docs || []), ...(talkOut.docs || []), ...(dungeonOut.docs || []), ...(trainingOut.docs || []), ...(ruleOut.docs || []), ...(promptsOut.docs || []), ...(toolOut.docs || []), ...(cmdOut.docs || []), ...(cmpOut.docs || [])],
        extraIndex: [...archive.index, ...(famOut.index || []), ...(storyOut.index || []), ...(itemOut.index || []), ...(talkOut.index || []), ...(dungeonOut.index || []), ...(trainingOut.index || []), ...(ruleOut.index || []), ...(promptsOut.index || []), ...(toolOut.index || []), ...(cmdOut.index || []), ...(cmpOut.index || [])],
      }).urls);
      let previousUpdates = [];
      try { previousUpdates = JSON.parse(fs.readFileSync(path.join(wdir, 'updates.json'), 'utf8')); } catch {}
      if (!Array.isArray(previousUpdates) || !previousUpdates.length) {
        try {
          const ctl = new AbortController();
          const timer = setTimeout(() => ctl.abort(), 6000);
          const res = await fetch(SITE + '/wiki/updates.json', { signal: ctl.signal });
          clearTimeout(timer);
          if (res.ok) previousUpdates = await res.json();
        } catch {}
        if (!Array.isArray(previousUpdates)) previousUpdates = [];
      }
      staticUrls.push(...writeUpdates({ data, gameId: g.id, out, diff, history: updatesHistory, previous: previousUpdates }).urls);
    }
    console.log(`wiki ${g.id}: ${Object.keys(data.skills).length} skills, ${Object.keys(data.npcs).length} npcs, ${Object.keys(data.items).length} items, ${Object.keys(data.rooms).length} rooms (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  }
  // 静态页里指向交互版、但已有静态等价页的链接改到静态页（在生成繁体版之前做，繁体版会跟着用）
  for (const g of GAMES.filter((x) => x.wiki && x.wikiPage !== false)) {
    try { const n = relinkStatic(JSON.parse(fs.readFileSync(path.join(wdir, g.id + '.json'), 'utf8')), g.id, out); console.log('relinked', n, 'interactive links for', g.id); } catch (e) { console.warn('relink skipped:', e.message); }
  }
  // ---------- 开放数据：机器可读的稳定说明，页面 #/data 直接读这份 ----------
  const first = list[0] && list[0].id;
  const roleOf = (suffix, what) => {
    const rel = suffix ? first + '.' + suffix + '.json' : first + '.json';
    let bytes = 0;
    try { bytes = fs.statSync(path.join(wdir, rel)).size; } catch {}
    return { path: suffix ? '{game}.' + suffix + '.json' : '{game}.json', example: rel, bytes, what };
  };
  const wikiSchema = {
    name: 'zjmud-wiki',
    version: 1,
    updated: new Date().toISOString().slice(0, 10),
    description: '书剑江湖百科的数据文件、字段和页面深链。字段只增不改：以后可能加新字段，但不会给已有字段改名或换类型。',
    games: list.map((g) => ({ id: g.id, title: g.title, counts: wikiMeta[g.id] || null })),
    files: {
      dump: roleOf('', '整份数据，所有字段都在这一个文件里'),
      index: roleOf('index', '版本日期和各类条目数量'),
      catalog: roleOf('catalog', '首屏名字目录：武功、人物、物品只含名字'),
      meta: roleOf('meta', '其余索引：规则、任务、配方、提示原文、差异等'),
      rooms: roleOf('rooms', '房间、出口、固定人物物品和带路指令'),
      skills: roleOf('skills', '武功详情包，字段见下'),
      npcs: roleOf('npcs', '人物详情包，字段见下'),
      items: roleOf('items', '物品详情包，字段见下'),
      help: roleOf('help', '帮助目录：篇名和编号'),
      'help-text': roleOf('help-text', '帮助正文'),
      atlas: roleOf('atlas', '全景图布局，页面直接拿来画图'),
      map: roleOf('map', '游戏内小地图用的精简包：房间名/出口/特殊出口/户外/带路指令、人物名字与常驻位置、物品名字与来源'),
      guides: roleOf('guides', '攻略与规则页的搜索文案（标题、摘要和分段正文）'),
      health: { path: 'health.json', example: 'health.json', bytes: (() => { try { return fs.statSync(path.join(wdir, 'health.json')).size; } catch { return 0; } })(), what: '数据体检报告摘要：总量、覆盖、优先级与一致性审计结果' },
      'search-index': { path: 'search-index.json', example: 'search-index.json', bytes: (() => { try { return fs.statSync(path.join(wdir, 'search-index.json')).size; } catch { return 0; } })(), what: '静态搜索名称索引（带拼音首字母 py）' },
      'search-content': { path: 'search-content.json', example: 'search-content.json', bytes: (() => { try { return fs.statSync(path.join(wdir, 'search-content.json')).size; } catch { return 0; } })(), what: '静态搜索全文文档（攻略、帮助、入口、规则、描述等）' },
      'search-prompts': { path: 'search-prompts.json', example: 'search-prompts.json', bytes: (() => { try { return fs.statSync(path.join(wdir, 'search-prompts.json')).size; } catch { return 0; } })(), what: '静态搜索的提示原文文档（notify_fail 原文，可按出处目录查）' },
      s2t: { path: 's2t.json', example: 's2t.json', bytes: (() => { try { return fs.statSync(path.join(wdir, 's2t.json')).size; } catch { return 0; } })(), what: '简繁转换词表（静态站繁体版和搜索繁体输入用）' },
      'calc-data': { path: 'calc-data.json', example: 'calc-data.json', bytes: (() => { try { return fs.statSync(path.join(wdir, 'calc-data.json')).size; } catch { return 0; } })(), what: '静态战斗数值计算器用的精简数据（招式、带伤害公式的绝招、可战斗人物攻防）' },
      'items.csv': { path: 'items.csv', example: 'items.csv', bytes: (() => { try { return fs.statSync(path.join(wdir, 'items.csv')).size; } catch { return 0; } })(), what: '物品表 CSV（UTF-8 BOM）' },
      'skills.csv': { path: 'skills.csv', example: 'skills.csv', bytes: (() => { try { return fs.statSync(path.join(wdir, 'skills.csv')).size; } catch { return 0; } })(), what: '武功表 CSV（UTF-8 BOM）' },
      'rooms.csv': { path: 'rooms.csv', example: 'rooms.csv', bytes: (() => { try { return fs.statSync(path.join(wdir, 'rooms.csv')).size; } catch { return 0; } })(), what: '地点表 CSV（UTF-8 BOM）' },
      'npcs.csv': { path: 'npcs.csv', example: 'npcs.csv', bytes: (() => { try { return fs.statSync(path.join(wdir, 'npcs.csv')).size; } catch { return 0; } })(), what: '人物表 CSV（UTF-8 BOM）' },
    },
    deepLinks: {
      page: 'wiki/?g={game}#/{kind}/{key}',
      skill: { example: 'wiki/?g=zjmud#/skill/huashan-sword', key: 'skills 的键（武功 id）' },
      npc: { example: 'wiki/?g=zjmud#/npc/' + encodeURIComponent('/kungfu/class/wudang/zhang'), key: 'npcs 的键（源码路径），整段做 URL 编码' },
      item: { example: 'wiki/?g=zjmud#/item/' + encodeURIComponent('/clone/weapon/changjian'), key: 'items 的键（源码路径），整段做 URL 编码' },
      room: { example: 'wiki/?g=zjmud#/room/' + encodeURIComponent('/d/city/kedian'), key: 'rooms 的键（源码路径），整段做 URL 编码' },
      fam: { example: 'wiki/?g=zjmud#/fam/华山派', key: '门派中文名' },
      region: { example: 'wiki/?g=zjmud#/region/huashan', key: '区域 id（fams/regions 里的键）' },
      search: { example: 'wiki/?g=zjmud#/search/独孤九剑', key: '搜索词，做 URL 编码' },
    },
    entities: {
      skills: {
        what: '武功。对象键是武功 id（小写拼音，如 huashan-sword）。',
        fields: {
          name: '中文名', type: '类型（martial 武学 / knowledge 知识，原值照抄）',
          enable: '可激发的栏位（sword、force 等）', pfm: '绝招 id 列表',
          teach: '会教的师父：[[人物文件, 最高等级], …]',
          learn: '不收徒但能用 learn 请教的师父，格式同上',
          kt: '做完任务后才教的师父，格式同上',
          books: '能读到的秘籍：物品文件列表',
          st: '源码推导：learn/prac 门槛、cost 消耗、act 招式表、ni 内力加成、vf 兼容内功、nolearn/noprac',
        },
      },
      npcs: {
        what: '人物。对象键是源码文件路径。',
        fields: {
          name: '中文名', id: '游戏里用于命令的 id', nick: '外号', title: '头衔',
          gender: '性别', age: '年龄', exp: '经验', qi: '气血', jing: '精神', neili: '内力',
          attr: '先天属性', tmp: '临时攻防', fam: '门派信息', sk: '武功等级', map: '可教武功与等级',
          teach: '是否收徒', sell: '卖的东西', ask: '能问的话题', qa: '问话记录（关键词、回答、条件、给物）', chat: '会念叨的台词',
          at: '固定所在地点', randAt: '随机出没地点', drop: '掉落物品', dropCond: '掉落条件原文',
          rc: '收徒条件（req 条件原文与判定）', learnSk: '不收徒也能请教的武功', learnGate: '请教门槛',
          shen: '立场（正派/邪派/中立）', guard: '守门方向', story: '能引出的事', dyn: '动态出现说明',
        },
      },
      items: {
        what: '物品。对象键是源码文件路径。',
        fields: {
          name: '中文名', ids: '可用的 id', unit: '单位', value: '价值', w: '重量', long: '描述',
          book: '读书记录（等级区间、经验要求、前置武功）', wp: '兵器原始数据', ap: '防具原始数据',
          dmg: '武器伤害区间', arm: '防具防御', food: '食物', water: '是否可装水',
          sold: '哪里卖', carried: '谁身上带着', found: '固定产出', randFound: '随机产出', drop: '谁掉', orig: '来源／合成',
          med: '丹药效果（do_effect 字面值）', box: '宝箱打开名单', acts: '物品动作命令', flags: '使用限制（如不能卖）',
          fuben: '副本掉落来源与概率', questSpawn: '任务生成类型', dyn: '动态产出说明', recipe: '配药配方',
        },
      },
      rooms: {
        what: '房间。对象键是源码文件路径。',
        fields: {
          s: '房间名', e: '出口：方向 → 目标文件', n: '固定人物和物品', nf: '是否禁止战斗（1/0）',
          o: '是否户外（1/0）', lg: '长描述', d: '可看的东西（额外 look 条目）', al: '房间动作名', x: '特殊动作出口（动作 → 目标房间）',
          oc: '常驻对象表：文件 → 每次刷新个数', lv: '离开时会被拦下的方向和原因', guard: '守门人（NPC → 拦住的方向）',
          rand: '随机产出物品', rn: '随机刷新的人物或物品', fish: '能钓到的鱼', go: '带路指令：fly 代号、逐条方向',
        },
      },
      prompts: {
        what: '源码 notify_fail 原文，是一个数组而不是对象。',
        fields: {
          t: '提示原文', f: '出现的源码文件（最多两个）', l: '与 f 一一对应的行号',
          g: '第一条出处的「函数名|最近一层 if 条件」', n: '出现次数',
        },
      },
    },
  };
  fs.writeFileSync(path.join(wdir, 'schema.json'), JSON.stringify(wikiSchema, null, 2));
  {
    const d0 = JSON.parse(fs.readFileSync(path.join(wdir, ((list[0] && list[0].id) || 'zjmud') + '.json'), 'utf8'));
    writeDataPage(d0, (list[0] && list[0].id) || 'zjmud', wdir, wikiSchema);
  }

  // 静态内容站的繁体版本（攻略/专题/归档/总目录/更新页/实体详情页/规则/提示原文/工具/指令/帮助）
  staticUrls.push(...writeTrad(out));
  // 静态阅读版保留站内相对路径。单独输出，避免将压缩包再次纳入自身。
  if (fs.existsSync(path.join(wdir,'archive'))) {
    const zip = path.join(out,'wiki-library.zip');
    fs.rmSync(zip,{force:true});
    execFileSync('zip',['-q','-r','-1',zip,'.','-x','archive/library.zip'],{cwd:wdir});
    fs.renameSync(zip,path.join(wdir,'archive/library.zip'));
  }
  // 站点 404 页（不在 sitemap；service worker 清单也跳过）
  try {
    const firstData = JSON.parse(fs.readFileSync(path.join(wdir, (list[0] && list[0].id || 'zjmud') + '.json'), 'utf8'));
    writeNotFoundPage(firstData, (list[0] && list[0].id) || 'zjmud', out);
  } catch (e) { console.warn('404 page skipped:', e.message); }
  // 百科有单独的 manifest：从百科页「添加到主屏幕」直接打开百科，而不是站点选择页。
  // theme_color 交给页面里的动态 meta，换配色时地址栏颜色才跟得上。
  fs.writeFileSync(path.join(wdir, 'manifest.webmanifest'), JSON.stringify({
    id: './',
    name: (list[0] ? list[0].title : '游戏') + ' · 百科',
    short_name: '江湖百科',
    description: '房间、人物、物品、武功和源码提示的离线资料库。',
    lang: 'zh-CN',
    start_url: './' + (list[0] ? '?g=' + list[0].id : ''),
    scope: './',
    display: 'standalone',
    orientation: 'any',
    background_color: '#121411',
    theme_color: '#121411',
    icons: [192, 512].map((n) => ({ src: `../icons/index-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any maskable' })),
  }, null, 2));
  fs.writeFileSync(path.join(out, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    [...new Set([SITE + '/', SITE + '/wiki/?g=' + (list[0] && list[0].id || 'zjmud')].concat(staticUrls))].map((u) => '<url><loc>' + u.replace(/&/g, '&amp;') + '</loc><lastmod>' + today + '</lastmod></url>').join('\n') + '\n</urlset>\n');
  fs.writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nAllow: /\nSitemap: ' + SITE + '/sitemap.xml\n');
  let html = fs.readFileSync(path.join(root, 'web/wiki/index.html'), 'utf8')
    .replace('<!--__HEAD__-->', pwaHead('index', '江湖百科', '../', {manifest: 'manifest.webmanifest', theme: false}))
    .replace('<!--__GAMES__-->', `<script>window.WIKI_GAMES = ${JSON.stringify(list)};</script>`)
    .replace('<!--__HEAD__-->', '<!--head-->');   // 万一模板里还留着老的占位，清掉免得把注释露出页面
  // 静态描述里的数量跟着这次构建走（默认第一个百科游戏），别让搜索摘要停在旧数字
  const firstMeta = list.length ? wikiMeta[list[0].id] : null;
  if (firstMeta) {
    for (const k of ['rooms', 'npcs', 'items', 'skills']) html = html.replace(new RegExp('\\{\\{' + k + '\\}\\}', 'g'), String(firstMeta[k]));
  }
  fs.writeFileSync(path.join(wdir, 'index.html'), html);
}

const cards = GAMES.map((g) => `    <a class="card" href="${g.id}/"><h2>${g.title}</h2><p>${g.desc}</p></a>`).join('\n');
const wikiLinks = GAMES.filter((g) => g.wiki && g.wikiPage !== false).map((g) => `<a href="wiki/?g=${g.id}">${g.title}</a>`).join('、');
fs.writeFileSync(path.join(out, 'index.html'), `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${pwaHead('index', '中文MUD', '')}<title>中文 MUD 单机版</title>
<style>
  body { margin: 0; font-family: system-ui, sans-serif; background: #111; color: #ddd; }
  main { max-width: 720px; margin: 0 auto; padding: 32px 16px; }
  h1 { font-weight: 600; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
  .card { display: block; padding: 16px; border: 1px solid #333; border-radius: 8px; color: inherit; text-decoration: none; background: #1a1a1a; }
  .card:hover { border-color: #6af; }
  .card h2 { margin: 0 0 6px; font-size: 18px; color: #9cf; }
  .card p { margin: 0; font-size: 13px; color: #aaa; }
  .wiki { margin-top: 18px; padding: 12px 16px; border: 1px solid #2c3c4c; border-radius: 8px; background: #161c22; font-size: 14px; }
  footer { margin-top: 32px; font-size: 12px; color: #777; line-height: 1.6; }
  a { color: #9cf; }
</style>
</head>
<body>
<main>
  <h1>中文 MUD 单机版</h1>
  <p>游戏服务器（FluffOS 驱动，编译成 WebAssembly）直接运行在你的浏览器里，不需要联网服务器。存档保存在本浏览器的 IndexedDB 中，可以在游戏页右下角导出、导入。</p>
  <a class="card" style="display:block;margin-bottom:16px" href="wiki/archive/field.html"><h2>江湖藏书阁 · 从扬州出发</h2><p>不必注册，漫游街巷，读旧服故事，猜一猜武功招式。</p></a>
  <div class="grid">
${cards}
  </div>
  <div class="wiki">离线百科：${wikiLinks}。查武功、师父、物品、地点和走法，不用进游戏，没网也能看。</div>
  <footer>
    单机模式下只有你一个玩家，聊天频道没有其他人。清除浏览器数据会删除存档，请定期导出。<br>
    手机上可以「添加到主屏幕」：之后像 App 一样全屏打开，玩过的游戏没网也能玩；在 iPhone 上这样还能避免 Safari 长时间不访问后自动清掉存档。<br>
    源码与说明：<a href="https://github.com/szluyu99/zjmud">github.com/szluyu99/zjmud</a>。游戏 mudlib 版权归原作者所有。
  </footer>
</main>
</body>
</html>
`);
writeManifest(out, 'index', '中文 MUD 单机版', '中文MUD', '');
// the picker registers the worker too, so installing from the picker caches the shared files
{
  const fi = path.join(out, 'index.html');
  fs.writeFileSync(fi, fs.readFileSync(fi, 'utf8').replace('</body>',
    `<script>if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(function(){});` +
    `if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(function(){});</script>\n</body>`));
}

// ---------- service worker with a content-hash manifest ----------
const manifest = {};
(function walk(d, rel) {
  for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const p = path.join(d, e.name), r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) walk(p, r);
    else if (e.isFile() && r !== 'sw.js' && r !== '.nojekyll' && r !== 'sitemap.xml' && r !== 'robots.txt' && r !== '404.html' && r !== 'wiki/updates.json' && r !== 'wiki/search.html' && r !== 'wiki/search-index.json' && r !== 'wiki/search-content.json' && r !== 'wiki/search-prompts.json' && r !== 'wiki/feedback.html' && r !== 'wiki/feedback-trad.html' && r !== 'wiki/health.html' && r !== 'wiki/health-trad.html' && r !== 'wiki/health.json' && !r.startsWith('wiki/archive/') && !r.startsWith('wiki/p/') && !r.startsWith('wiki/guide/') && !r.startsWith('wiki/updates/') && !r.startsWith('wiki/topic/') && !r.startsWith('wiki/help/') && !r.startsWith('wiki/region/') && !r.startsWith('wiki/fam/') && !r.startsWith('wiki/story/') && !r.startsWith('wiki/item/') && !r.startsWith('wiki/talk/') && !r.startsWith('wiki/dungeon/') && !r.startsWith('wiki/training/') && !r.startsWith('wiki/rule/') && !r.startsWith('wiki/prompts/') && !r.startsWith('wiki/tool/') && !r.startsWith('wiki/cmd/') && !r.startsWith('wiki/cmp/') && !r.startsWith('wiki/plan/') && !r.startsWith('wiki/ask/') && r !== 'wiki/calc.html' && r !== 'wiki/calc-trad.html' && r !== 'wiki/calc-data.json' && r !== 'wiki/data.html' && r !== 'wiki/data-trad.html' && r !== 'wiki/about.html' && r !== 'wiki/about-trad.html' && r !== 'wiki/all.html' && r !== 'wiki/all-trad.html' && r !== 'wiki/changes.html' && r !== 'wiki/changes-trad.html' && r !== 'wiki/items.csv' && r !== 'wiki/skills.csv' && r !== 'wiki/rooms.csv' && r !== 'wiki/npcs.csv') manifest[r] = crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0, 16);
  }
})(out, '');
fs.writeFileSync(path.join(out, 'sw.js'),
  fs.readFileSync(path.join(root, 'web/sw.js'), 'utf8').replace('__MANIFEST__', JSON.stringify(manifest)));
console.log('service worker covers', Object.keys(manifest).length, 'files');
console.log('site built at', out);
