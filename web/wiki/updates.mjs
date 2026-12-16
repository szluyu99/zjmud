// 静态更新日志 + RSS：仓库里人工整理的里程碑 + 构建时按数据 diff 自动生成的记录。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, absUrl, KIND, layout } from './static-shell.mjs';
import { buildMaps } from './static.mjs';

const xmlEsc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rfcDate = (d) => {
  const s = String(d || '2026-01-01');
  const t = new Date(s.length > 10 ? s : s + 'T00:00:00Z');
  return isNaN(t.getTime()) ? new Date(Date.UTC(2026, 0, 1)).toUTCString() : t.toUTCString();
};
const hashStr = (s) => { let h = 5381; for (const ch of String(s)) h = ((h << 5) + h + ch.codePointAt(0)) >>> 0; return h.toString(36); };

function autoEntry(diff, data, gameId, outPath) {
  if (!diff || !diff.counts) return null;
  const K = ['skills', 'npcs', 'items', 'rooms'];
  const sums = {};
  for (const k of K) {
    const c = (diff.counts || {})[k] || {};
    sums[k] = { added: c.added || 0, removed: c.removed || 0, renamed: c.renamed || 0 };
  }
  const total = (f) => K.reduce((n, k) => n + (sums[k][f] || 0), 0);
  if (!total('added') && !total('removed') && !total('renamed')) return null;
  const date = String(diff.made || new Date().toISOString()).slice(0, 10);
  const sig = [String(diff.base || '').slice(0, 10), date].join('|') + '|' + K.map((k) => [sums[k].added, sums[k].removed, sums[k].renamed].join(',')).join(';');
  const slug = 'data-' + date + '-' + hashStr(sig);
  const parts = [];
  if (total('added')) parts.push('新增 ' + total('added'));
  if (total('removed')) parts.push('移除 ' + total('removed'));
  if (total('renamed')) parts.push('改名 ' + total('renamed'));
  const title = '数据更新：' + parts.join('、');
  const summary = '构建时与上一版数据对比：' + parts.join('、') + '。' +
    K.map((k) => (KIND[k === 'skills' ? 'skill' : k === 'npcs' ? 'npc' : k === 'items' ? 'item' : 'room'].label) + ' ' + ((diff.counts[k] || {}).after || 0)).join('、') + '。';
  const { maps } = buildMaps(data);
  const rel = (to) => path.posix.relative(path.posix.dirname(outPath), to);
  const link = (kind, key, text) => {
    if (!maps[kind] || !maps[kind][key]) return esc(text);
    return '<a href="' + rel('p/' + gameId + '/' + KIND[kind].dir + '/' + maps[kind][key] + '.html') + '">' + esc(text) + '</a>';
  };
  const nameOf = (kind, key) => kind === 'skill' ? ((data.skills[key] || {}).name || key)
    : kind === 'npc' ? ((data.npcs[key] || {}).name || key)
    : kind === 'item' ? ((data.items[key] || {}).name || key)
    : ((data.rooms[key] || {}).s || key);
  const kindKey = { skills: 'skill', npcs: 'npc', items: 'item', rooms: 'room' };
  const label = { skills: '武功', npcs: '人物', items: '物品', rooms: '地点' };
  let body = '<p>本次构建对比的基准是 ' + esc(diff.base || '上一版') + '（来源：' + esc(diff.baseFrom === 'live' ? '线上版本' : diff.baseFrom === 'local' ? '本地上一版' : '仓库快照') + '）。</p>' +
    '<div class="tw"><table><thead><tr><th>类别</th><th>之前</th><th>现在</th><th>新增</th><th>移除</th><th>改名</th></tr></thead><tbody>' +
    K.map((k) => {
      const c = (diff.counts || {})[k] || {};
      return '<tr><td>' + label[k] + '</td><td>' + (c.before != null ? c.before : '') + '</td><td>' + (c.after != null ? c.after : '') + '</td>' +
        '<td>' + (c.added != null ? c.added : '—') + '</td><td>' + (c.removed != null ? c.removed : '—') + '</td><td>' + (c.renamed != null ? c.renamed : '—') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  for (const k of K) {
    const kind = kindKey[k];
    const added = ((diff.added || {})[k] || []).filter((x) => data[k] && data[k][x]);
    const removed = ((diff.removed || {})[k] || []);
    const renamed = ((diff.renamed || {})[k] || []);
    if (added.length) body += '<h2>新增' + label[k] + '（' + sums[k].added + '）</h2><ul class="linklist">' + added.map((x) => '<li>' + link(kind, x, nameOf(kind, x)) + '</li>').join('') + '</ul>' + (sums[k].added > added.length ? '<p class="muted">只列出前 ' + added.length + ' 条。</p>' : '');
    if (removed.length) body += '<h2>移除' + label[k] + '（' + sums[k].removed + '）</h2><ul>' + removed.map((x) => '<li><code>' + esc(x) + '</code></li>').join('') + '</ul>' + (sums[k].removed > removed.length ? '<p class="muted">只列出前 ' + removed.length + ' 条。</p>' : '');
    if (renamed.length) body += '<h2>改名' + label[k] + '（' + sums[k].renamed + '）</h2><ul>' + renamed.map((r) => '<li>' + link(kind, r.id, r.id) + '：' + esc(r.from || '') + ' → ' + esc(r.to || '') + '</li>').join('') + '</ul>';
  }
  return { slug, date, title, summary, body, sig, auto: true };
}

export function writeUpdates({ data, gameId, out, diff, history = [], previous = [] }) {
  fs.mkdirSync(path.join(out, 'wiki', 'updates'), { recursive: true });
  const entries = new Map();
  for (const e of [...history, ...previous]) {
    if (!e || !e.slug || !e.date || !e.title) continue;
    const prev = entries.get(e.slug);
    if (!prev || String(e.date) >= String(prev.date) || (e.body && !prev.body)) entries.set(e.slug, { ...prev, ...e });
  }
  const auto = autoEntry(diff, data, gameId, 'updates/' + 'x.html');
  if (auto && ![...entries.values()].some((e) => e.sig === auto.sig || e.slug === auto.slug)) {
    // 页面路径会影响链接前缀，但 updates/<slug>.html 的目录固定是 updates/
    entries.set(auto.slug, auto);
  }
  const list = [...entries.values()].sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(a.slug).localeCompare(String(b.slug)));
  const urls = [];
  const idxPath = 'updates/index.html';
  const made = data.made || '';
  const cats = list.map((e) => {
    const p = 'updates/' + e.slug + '.html';
    const rel = (to) => path.posix.relative(path.posix.dirname(p), to);
    const ld = {
      '@context': 'https://schema.org', '@type': 'BlogPosting',
      headline: e.title, description: e.summary || e.title, url: absUrl(p),
      datePublished: e.date, dateModified: e.date, inLanguage: 'zh-CN',
      author: { '@type': 'Organization', name: '书剑江湖百科' },
      publisher: { '@type': 'Organization', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
      mainEntityOfPage: { '@type': 'WebPage', '@id': absUrl(p) },
      isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
    };
    const body = '<article class="article"><h1>' + esc(e.title) + '</h1>' +
      '<p class="lead">' + esc(e.summary || '') + '</p>' +
      '<p class="muted"><time datetime="' + esc(e.date) + '">' + esc(e.date) + '</time></p>' +
      (e.body || '') +
      '<p class="go"><a class="btn" href="' + rel('p/' + gameId + '/index.html') + '">资料总目录 →</a> <a class="btn" href="' + rel(idxPath) + '">全部更新</a></p></article>';
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: e.title, desc: e.summary || e.title, made, ogType: 'article', published: e.date, updated: e.date,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '更新日志', to: idxPath }, { name: e.title }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    return '<a class="card" href="' + esc(e.slug) + '.html"><b>' + esc(e.title) + '</b><span>' + esc(e.date) + ' · ' + esc(e.summary || '') + '</span></a>';
  });
  // 更新日志索引
  {
    const p = idxPath;
    const rel = (to) => path.posix.relative(path.posix.dirname(p), to);
    const body = '<h1>更新日志</h1><p class="lead">书剑江湖百科的资料变化与功能更新。数据增删改名由构建自动记录，里程碑由人工整理；可通过 <a href="feed.xml">RSS</a> 订阅。</p>' +
      '<div class="cards">' + cats.join('') + '</div>' +
      '<p class="muted">回到 <a href="' + rel('p/' + gameId + '/index.html') + '">资料总目录</a> · <a href="' + rel('guide/index.html') + '">攻略</a></p>';
    const ld = {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: '更新日志 · 书剑江湖百科',
      description: '书剑江湖百科更新日志与 RSS 订阅。', url: absUrl(p),
      isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
    };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: '更新日志', desc: '书剑江湖百科的更新日志：数据变化与功能更新记录，支持 RSS 订阅。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '更新日志' }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
  }
  // RSS 2.0
  {
    const feed = '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>' +
      '<title>书剑江湖百科 · 更新</title><link>' + SITE + '/wiki/updates/</link>' +
      '<description>书剑江湖百科的数据变化与功能更新</description><language>zh-CN</language>' +
      '<lastBuildDate>' + rfcDate(list[0] && list[0].date || made) + '</lastBuildDate>' +
      list.map((e) => '<item><title>' + xmlEsc(e.title) + '</title><link>' + absUrl('updates/' + e.slug + '.html') + '</link>' +
        '<guid isPermaLink="true">' + absUrl('updates/' + e.slug + '.html') + '</guid>' +
        '<pubDate>' + rfcDate(e.date) + '</pubDate><description>' + xmlEsc(e.summary || e.title) + '</description></item>').join('\n') +
      '\n</channel></rss>\n';
    fs.writeFileSync(path.join(out, 'wiki', 'updates', 'feed.xml'), feed);
    fs.writeFileSync(path.join(out, 'wiki', 'updates.json'), JSON.stringify(list));
  }
  return { urls, entries: list };
}
