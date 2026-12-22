// 静态站繁体版本：把攻略、专题、归档、总目录和更新页批量转成繁体页面（同目录 *-trad.html），
// 加上 hreflang 互指和页面内简繁切换；搜索页和交互版外壳（index.html）是动态页，不做。
import fs from 'node:fs';
import path from 'node:path';
import { SITE } from './static-shell.mjs';

const DICT = JSON.parse(fs.readFileSync(new URL('./s2t.json', import.meta.url), 'utf8'));
const MAX = DICT.max || 1;
const MAP = DICT.map || {};
export function toTrad(s) {
  const str = String(s == null ? '' : s);
  let i = 0, out = '';
  while (i < str.length) {
    let hit = '';
    for (let l = Math.min(MAX, str.length - i); l >= 2; l--) {
      const t = str.slice(i, i + l);
      if (MAP[t]) { hit = t; break; }
    }
    if (hit) { out += MAP[hit]; i += hit.length; }
    else { const c = str[i]; out += MAP[c] || c; i++; }
  }
  return out;
}

function convertTag(tag) {
  return tag.replace(/\b(content|title|aria-label|placeholder|alt)="([^"]*)"/g, (m, k, v) => k + '="' + toTrad(v) + '"');
}
export function convertHtml(html) {
  const parts = html.split(/(<[^>]*>)/g);
  for (let i = 0; i < parts.length; i++) {
    if (!parts[i]) continue;
    if (parts[i][0] === '<') parts[i] = convertTag(parts[i]);
    else parts[i] = toTrad(parts[i]);
  }
  return parts.join('');
}
export function tradPathOf(p) { return p.replace(/\.html$/, '-trad.html'); }

export function writeTrad(out) {
  const wikiRoot = path.join(out, 'wiki');
  const simp = [];
  const addDir = (rel) => {
    const d = path.join(wikiRoot, rel);
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d).sort()) {
      if (!e.endsWith('.html') || e.endsWith('-trad.html')) continue;
      simp.push('wiki/' + rel + '/' + e);
    }
  };
  addDir('archive');
  addDir('guide');
  addDir('topic');
  addDir('updates');
  addDir('p/zjmud/list');
  addDir('region');
  addDir('fam');
  addDir('story');
  addDir('item');
  addDir('talk');
  addDir('dungeon');
  addDir('training');
  addDir('rule');
  addDir('prompts');
  addDir('tool');
  addDir('cmd');
  addDir('cmp');
  addDir('help');
  addDir('p/zjmud/skill');
  addDir('p/zjmud/npc');
  addDir('p/zjmud/item');
  addDir('p/zjmud/room');
  addDir('p/zjmud/fam');
  addDir('p/zjmud/pfm');
  if (fs.existsSync(path.join(wikiRoot, 'p/zjmud/index.html'))) simp.push('wiki/p/zjmud/index.html');
  if (fs.existsSync(path.join(wikiRoot, 'feedback.html'))) simp.push('wiki/feedback.html');
  if (fs.existsSync(path.join(wikiRoot, 'health.html'))) simp.push('wiki/health.html');
  for (const f of ['calc.html', 'data.html', 'about.html', 'all.html', 'changes.html']) if (fs.existsSync(path.join(wikiRoot, f))) simp.push('wiki/' + f);
  const map = new Map(simp.map((s) => [s, tradPathOf(s)]));
  const tradUrls = [];
  for (const s of simp) {
    const t = map.get(s);
    const simpAbs = SITE + '/' + s;
    const tradAbs = SITE + '/' + t;
    const relTo = (from, to) => path.posix.relative(path.posix.dirname(from), to);
    const orig = fs.readFileSync(path.join(out, s), 'utf8');
    let sh = orig;
    if (!sh.includes('hreflang="zh-Hant"')) {
      sh = sh.replace('</head>', '<link rel="alternate" hreflang="zh-Hans" href="' + simpAbs + '"><link rel="alternate" hreflang="zh-Hant" href="' + tradAbs + '"></head>');
    }
    if (!sh.includes('class="langswitch"')) {
      sh = sh.replace('</header>', '<div class="langswitch"><a href="' + relTo(s, t) + '" hreflang="zh-Hant" lang="zh-Hant">繁體中文</a></div></header>');
    }
    fs.writeFileSync(path.join(out, s), sh);

    const base = orig
      .replace(/<link rel="alternate" hreflang="zh-Hans"[^>]*>|<link rel="alternate" hreflang="zh-Hant"[^>]*>/g, '')
      .replace(/<div class="langswitch">[\s\S]*?<\/div>/g, '');
    let th = convertHtml(base);
    th = th.replace('<html lang="zh-CN">', '<html lang="zh-Hant">');
    th = th.replace('<link rel="canonical" href="' + simpAbs + '">', '<link rel="canonical" href="' + tradAbs + '">');
    th = th.replace('<meta property="og:url" content="' + simpAbs + '">', '<meta property="og:url" content="' + tradAbs + '">');
    const remapAbs = (u) => { const k = u.replace(SITE + '/', ''); const tp = map.get(k); return tp ? SITE + '/' + tp : u; };
    th = th.replace(/"(url|@id)":"([^"]+)"/g, (m, key, u) => '"' + key + '":"' + remapAbs(u) + '"');
    th = th.replace(/href="([^"#?:]+\.html)([?#][^"]*)?"/g, (m, u, suf) => {
      if (/^(https?:|mailto:|\/)/.test(u)) return m;
      const k = path.posix.normalize(path.posix.join(path.posix.dirname(s), u));
      const tp = map.get(k);
      return tp ? 'href="' + path.posix.relative(path.posix.dirname(t), tp) + (suf || '') + '"' : m;
    });
    th = th.replace('</head>', '<link rel="alternate" hreflang="zh-Hans" href="' + simpAbs + '"><link rel="alternate" hreflang="zh-Hant" href="' + tradAbs + '"></head>');
    th = th.replace('</header>', '<div class="langswitch"><a href="' + relTo(t, s) + '" hreflang="zh-Hans" lang="zh-Hans">简体中文</a></div></header>');
    fs.writeFileSync(path.join(out, t), th);
    tradUrls.push(tradAbs);
  }
  return tradUrls;
}
