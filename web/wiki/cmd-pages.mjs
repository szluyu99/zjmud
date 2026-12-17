// 静态指令手册：把交互版 #/cmd 的指令总表与每条命令详情渲染成静态页（wiki/cmd/）。
// 复用 wiki.js 的 cmdPage；每页 h1「指令：<id>」，带用法、源码原文、同类指令、提示原文和出处。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, absUrl, layout, withToc } from './static-shell.mjs';
import { buildMaps } from './static.mjs';
import { loadRenderers, linkSourceTokens } from './rule-pages.mjs';
import { helpSlugs } from './help-pages.mjs';
import { makeStaticRouter } from './static-links.mjs';
import { cmpPagesOf } from './cmp-pages.mjs';

const strip = (h) => String(h || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

const LABEL_DIR = { '常用': 'std', '系统': 'usr', '技艺': 'skill', '组队': 'std/team', '管理': 'adm', '建造': 'arch', '维护': 'imm', '巫师': 'wiz' };

export function renderCmdPages(data, gameId, guideSlugs, opts = {}) {
  const { fns, setD } = loadRenderers(['cmdPage']);
  setD(data);
  const { maps } = buildMaps(data);
  const { map: helpSlugMap } = helpSlugs(data);
  const router = makeStaticRouter({ data, gameId, maps, guideSet: new Set(guideSlugs || []), ruleSet: new Set(opts.ruleSet || []), toolSet: new Set(opts.toolSet || []), cmdSet: new Set(Object.values(data.cmd || {}).map((c) => c.id)), helpSlugMap, atlasRegions: opts.atlasRegions || {}, cmpPages: new Set(Object.keys(cmpPagesOf(data))) });
  const cmds = Object.values(data.cmd || {});
  const out = {};
  const prep = (html, from) => {
    html = html.replace(/<form\b[^>]*>[\s\S]*?<\/form>/g, '').replace(/<button\b[^>]*>[\s\S]*?<\/button>/g, '');
    // 相对 wiki 根目录的链接（如 guide/…、help/…）补一层
    html = html.replace(/href="([^"]+)"/g, (m, u) => {
      if (/^(https?:|mailto:|data:|#|\/|\.\.)/.test(u)) return m;
      if (/^(guide|rule|prompts|item|talk|fam|region|story|dungeon|training|tool|topic|help|updates|cmd|p)\//.test(u) || /^(search|feedback|health)\.html/.test(u)) return 'href="../' + u + '"';
      return m;
    });
    html = router.rewriteHtml(html, from);
    html = linkSourceTokens(html, opts.files);
    return html.replace(/\shref="#"/g, '');
  };
  // 总表
  {
    let html = String(fns.cmdPage(''));
    let title = '';
    html = html.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/, (m, t) => { title = strip(t); return '<h1>' + t + '</h1>'; });
    html = prep(html, 'cmd/index.html');
    html = withToc(html, 3);
    out._index = { title: title || '指令手册', html };
  }
  // 单条
  for (const c of cmds) {
    if (!/^[a-z0-9_]+$/.test(c.id)) continue;
    let html = String(fns.cmdPage(c.id));
    let title = '';
    html = html.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/, (m, t) => { title = strip(t); return '<h1>' + t + '</h1>'; });
    html = prep(html, 'cmd/' + c.id + '.html');
    html = withToc(html, 3);
    const brief = (c.brief || c.full || '').replace(/\s+/g, ' ').trim();
    const desc = cut('指令 ' + c.id + '：' + (c.usage || '') + (brief ? ' — ' + brief : '') + '（' + (c.label || '') + (c.wiz ? ' · 巫师专用' : '') + '）', 150);
    out[c.id] = { title: title || ('指令：' + c.id), html, c, desc };
  }
  return out;
}

export function writeCmdPages(data, gameId, outDir, opts = {}) {
  const made = data.made || '';
  const pages = renderCmdPages(data, gameId, opts.guideSlugs, opts);
  const dir = path.join(outDir, 'wiki', 'cmd');
  fs.mkdirSync(dir, { recursive: true });
  const started = Date.now();
  const urls = [], index = [], docs = [];
  const ids = Object.keys(pages).filter((k) => k !== '_index');
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  for (const id of ids) {
    const pg = pages[id];
    const pathIn = 'cmd/' + id + '.html';
    const i = ids.indexOf(id);
    const prev = i > 0 ? ids[i - 1] : null, next = i < ids.length - 1 ? ids[i + 1] : null;
    const pager = '<nav class="pager" aria-label="相邻指令">' +
      (prev ? '<a href="' + prev + '.html" rel="prev">← ' + esc(prev) + '</a>' : '<span></span>') + '<span class="sp"></span>' +
      (next ? '<a href="' + next + '.html" rel="next">' + esc(next) + ' →</a>' : '<span></span>') + '</nav>';
    const body = '<article class="article">' + pg.html +
      '<p class="muted">相关：<a href="index.html">指令手册</a> · <a href="' + rel(pathIn, 'tool/quick.html') + '">常用命令卡</a> · <a href="' + rel(pathIn, 'rule/index.html') + '">规则与机制</a> · <a href="' + rel(pathIn, 'prompts/index.html') + '">提示原文</a></p>' +
      pager + '<p class="go"><a class="btn" href="' + rel(pathIn, '?g=' + gameId + '#/cmd/' + encodeURIComponent(id)) + '">在交互百科里打开这一页 →</a></p></article>';
    const ld = {
      '@context': 'https://schema.org', '@type': 'Article', headline: pg.title, description: pg.desc, url: absUrl(pathIn),
      datePublished: String(made).slice(0, 10), dateModified: String(made).slice(0, 10), inLanguage: 'zh-CN',
      author: { '@type': 'Organization', name: '书剑江湖百科' },
      publisher: { '@type': 'Organization', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
      isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
    };
    fs.writeFileSync(path.join(outDir, 'wiki', pathIn), layout({
      path: pathIn, gameId, title: pg.title, desc: cut(pg.desc, 150), made, ogType: 'article', published: String(made).slice(0, 10), updated: String(made).slice(0, 10),
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '指令手册', to: 'cmd/index.html' }, { name: pg.title }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(pathIn));
    const c = pg.c;
    index.push({ n: c.id + (c.wiz ? '（巫师）' : ''), k: '指令', p: pathIn, d: cut([c.label, c.usage, c.brief].filter(Boolean).join(' · '), 90) });
    const text = cut(strip(pg.html), 4000);
    if (text) docs.push({ n: '指令：' + c.id + ' · ' + (c.label || '') + (c.wiz ? '（巫师专用）' : ''), k: '指令', p: pathIn, x: text });
  }
  // 总表
  {
    const p = 'cmd/index.html';
    const pg = pages._index;
    const body = '<article class="article">' + pg.html +
      '<p class="muted">相关：<a href="../tool/quick.html">常用命令卡</a> · <a href="../rule/index.html">规则与机制</a> · <a href="../tool/index.html">工具与索引</a> · <a href="../prompts/index.html">提示原文</a></p>' +
      '<p class="go"><a class="btn" href="../?g=' + gameId + '#/cmd">在交互百科里打开指令总表 →</a></p></article>';
    const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '指令手册 · 书剑江湖百科', description: '书剑江湖全部指令的用法、说明与源码出处。', url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(outDir, 'wiki', p), layout({
      path: p, gameId, title: pg.title, desc: '书剑江湖指令手册：' + ids.length + ' 条指令的用法、说明和提示原文。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '指令手册' }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    index.unshift({ n: '指令手册', k: '指令', p, d: ids.length + ' 条指令的用法、说明与源码出处' });
    docs.push({ n: '指令手册 · 总表', k: '指令', p, x: cut(strip(pg.html), 4000) });
  }
  console.log('cmd pages:', ids.length, 'in', Date.now() - started, 'ms');
  return { urls, index, docs };
}
