// 游戏帮助原文（help/*）静态化：175 篇上游说明各有独立 URL，带面包屑、相关武功/物品和上下篇。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, slug, hashSlug, wikiRel, absUrl, KIND, layout } from './static-shell.mjs';
import { buildMaps } from './static.mjs';

export function helpSlugs(data) {
  const list = (data.help || []).slice().sort((a, b) => String(a.t || a.k).localeCompare(String(b.t || b.k), 'zh'));
  const used = new Set(), map = {};
  for (const h of list) {
    let s = slug(h.k);
    if (!s) s = hashSlug(h.k, 'help');
    if (used.has(s)) { let n = 2; while (used.has(s + '-' + n)) n++; s += '-' + n; }
    used.add(s); map[h.k] = s;
  }
  return { list, map };
}

export function writeHelpPages(data, gameId, out) {
  const dir = path.join(out, 'wiki', 'help');
  fs.mkdirSync(dir, { recursive: true });
  const { maps } = buildMaps(data);
  const { list, map } = helpSlugs(data);
  const made = data.made || '';
  const urls = [];
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  const entityHref = (from, kind, key) => maps[kind] && maps[kind][key] ? rel(from, 'p/' + gameId + '/' + KIND[kind].dir + '/' + maps[kind][key] + '.html') : '';
  // 名称 → 帮助篇：给实体页反查用
  const helpByEntity = new Map();
  const addMention = (kind, key, name, sl) => {
    if (!name || name.length < 2) return;
    for (const h of list) {
      if ((h.x || '').indexOf(name) < 0) continue;
      const k = kind + ':' + key;
      if (!helpByEntity.has(k)) helpByEntity.set(k, []);
      const arr = helpByEntity.get(k);
      if (!arr.some((x) => x.k === h.k)) arr.push({ k: h.k, t: h.t, slug: map[h.k] });
    }
  };
  for (const [k, s] of Object.entries(data.skills)) if (s.name && s.name.length >= 3) addMention('skill', k, s.name, map);
  for (const [f, i] of Object.entries(data.items)) if (i.name && i.name.length >= 2) addMention('item', f, i.name, map);
  for (const fam of Object.keys(data.fams || {})) if (fam.length >= 3) addMention('fam', fam, fam, map);

  const skillNames = Object.entries(data.skills || {}).filter(([, s]) => s.name && s.name.length >= 3).map(([k, s]) => [s.name, k]).sort((a, b) => b[0].length - a[0].length);
  const itemNames = Object.entries(data.items || {}).filter(([, i]) => i.name && i.name.length >= 2).map(([k, i]) => [i.name, k]).sort((a, b) => b[0].length - a[0].length);
  const pager = (from, prev, next) => {
    if (!prev && !next) return '';
    return '<nav class="pager" aria-label="相邻帮助">' +
      (prev ? '<a href="' + rel(from, 'help/' + map[prev.k] + '.html') + '" rel="prev">← ' + esc(prev.t || prev.k) + '</a>' : '<span></span>') +
      '<span class="sp"></span>' +
      (next ? '<a href="' + rel(from, 'help/' + map[next.k] + '.html') + '" rel="next">' + esc(next.t || next.k) + ' →</a>' : '<span></span>') +
      '</nav>';
  };
  for (let idx = 0; idx < list.length; idx++) {
    const h = list[idx];
    const p = 'help/' + map[h.k] + '.html';
    const text = h.x || '';
    const sk = skillNames.filter(([nm]) => text.indexOf(nm) >= 0).slice(0, 24);
    const it = itemNames.filter(([nm]) => text.indexOf(nm) >= 0).slice(0, 16);
    const title = h.t || h.k;
    const desc = '书剑江湖游戏帮助原文《' + title + '》（help/' + h.k + '）：' + (text.replace(/\s+/g, ' ').trim().slice(0, 90) || '游戏内帮助说明') + '。';
    const body = '<article class="article"><h1>' + esc(title) + '</h1>' +
      '<p class="muted">help/' + esc(h.k) + '　游戏里输入「help ' + esc(h.k) + '」也是这篇。上游原文，保留原有文字和格式；原服服务、活动与说明可能和此站单机版不同。</p>' +
      (sk.length ? '<p class="muted">这篇里提到的武功：' + sk.map(([nm, id]) => entityHref(p, 'skill', id) ? '<a class="tag" href="' + entityHref(p, 'skill', id) + '">' + esc(nm) + '</a>' : esc(nm)).join(' ') + '</p>' : '') +
      (it.length ? '<p class="muted">提到的物品：' + it.map(([nm, f]) => entityHref(p, 'item', f) ? '<a class="tag" href="' + entityHref(p, 'item', f) + '">' + esc(nm) + '</a>' : esc(nm)).join(' ') + '</p>' : '') +
      '<pre class="helptext">' + esc(text) + '</pre>' +
      (idx > 0 || idx < list.length - 1 ? pager(p, list[idx - 1], list[idx + 1]) : '') +
      '<p class="go"><a class="btn" href="' + rel(p, '?g=' + gameId + '#/help/' + encodeURIComponent(h.k)) + '">在百科里打开这一篇 →</a></p></article>';
    const ld = {
      '@context': 'https://schema.org', '@type': 'Article', headline: title, description: desc, url: absUrl(p),
      inLanguage: 'zh-CN', datePublished: String(made).slice(0, 10), dateModified: String(made).slice(0, 10),
      author: { '@type': 'Organization', name: '书剑江湖百科' },
      publisher: { '@type': 'Organization', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
      isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
    };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title, desc, made, ogType: 'article', published: String(made).slice(0, 10), updated: String(made).slice(0, 10),
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '帮助原文', to: 'help/index.html' }, { name: title }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
  }
  // 帮助原文索引
  {
    const p = 'help/index.html';
    const rows = list.map((h) => '<tr><td><a href="' + map[h.k] + '.html">' + esc(h.t || h.k) + '</a></td><td><code>' + esc(h.k) + '</code></td><td class="muted">' + esc((h.x || '').replace(/\s+/g, ' ').trim().slice(0, 46)) + '</td></tr>').join('');
    const body = '<h1>游戏帮助原文</h1><p class="lead">从游戏目录里保留的上游原文，共 ' + list.length + ' 篇，保持原来的换行和对齐。原服的充值、账号、社群和活动说明可能不适用于浏览器单机版；当前机制请看<a href="' + rel(p, 'guide/index.html') + '">攻略</a>与<a href="' + rel(p, 'p/' + gameId + '/index.html') + '">资料总目录</a>。</p>' +
      '<div class="tw"><table><thead><tr><th>篇名</th><th>help 键</th><th>开头</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    const ld = {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: '游戏帮助原文 · 书剑江湖百科',
      description: '书剑江湖游戏帮助原文索引。', url: absUrl(p),
      isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
    };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: '游戏帮助原文', desc: '书剑江湖游戏内 help 原文索引，共 ' + list.length + ' 篇。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '游戏帮助原文' }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
  }
  return { urls, helpByEntity, map, list };
}
