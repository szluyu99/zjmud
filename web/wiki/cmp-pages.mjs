// 静态武功对比页（wiki/cmp/）：同激发类型的武功按静态招式数值排一排，与交互版 #/cmp 同源渲染。
// 每门有同类的武功一页 cmp/<skill>.html；多激发类型武功另有按类型的 cmp/<skill>-<type>.html；
// 索引 cmp/index.html 按激发类型分组。对比页里的筛选链接（?f=teach 等）是交互版的筛选态，静态页不再保留。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, absUrl, layout, withToc } from './static-shell.mjs';
import { buildMaps } from './static.mjs';
import { buildAtlas } from './atlas.mjs';
import { loadRenderers, linkSourceTokens } from './rule-pages.mjs';
import { makeStaticRouter } from './static-links.mjs';
import { helpSlugs } from './help-pages.mjs';

const TYPE_LABEL = { martial: '武学', knowledge: '知识', art: '艺术', technic: '技艺', fly: '飞行', poison: '毒技', special: '特技' };
const strip = (h) => String(h || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

const CMP_SKIP = new Set(['parry']);
const basisOf = (s) => (s.enable || []).filter((e) => !CMP_SKIP.has(e));

// 每门武功的对比页后缀：默认页 cmp/<id>.html，按激发类型页 cmp/<id>-<type>.html（type 只在多类型时用）
export function cmpPagesOf(data) {
  const skills = data.skills || {};
  const cands = (s, onlyType) => {
    const en = new Set(onlyType ? [onlyType] : basisOf(s));
    if (!en.size) return 0;
    let n = 0;
    for (const x of Object.values(skills)) {
      if (x.type !== 'martial' || !x.st || !(x.st.act || []).length) continue;
      if (basisOf(x).some((e) => en.has(e))) n++;
    }
    return n;
  };
  const out = {};   // slug -> { id, skillId, type|null }
  for (const [id, s] of Object.entries(skills)) {
    if (cands(s) <= 1) continue;
    out[id] = { id, skillId: id, type: null };
    const bs = basisOf(s);
    if (bs.length > 1) for (const t of bs) if (cands(s, t) > 1) out[id + '-' + t] = { id, skillId: id, type: t };
  }
  return out;
}

export function renderCmpPages(data, gameId, opts = {}) {
  const { fns, setD } = loadRenderers(['skillComparePage']);
  setD(data);
  const { maps } = buildMaps(data);
  opts.maps = maps;
  const pages = cmpPagesOf(data);
  const router = makeStaticRouter({ data, gameId, maps, guideSet: new Set(opts.guideSlugs || []), ruleSet: new Set(opts.ruleSet || []), toolSet: new Set(opts.toolSet || []), cmdSet: new Set(Object.values(data.cmd || {}).map((c) => c.id)), helpSlugMap: helpSlugs(data).map || {}, atlasRegions: opts.atlasRegions || {}, slotPages: new Set(opts.slotKeys || []) });
  const out = {};
  const prep = (html, from) => {
    html = html.replace(/<form\b[^>]*>[\s\S]*?<\/form>/g, '').replace(/<button\b[^>]*>[\s\S]*?<\/button>/g, '');
    // 筛选 chip（全部／教学记录／秘籍记录／无常规学习记录）是交互版筛选态，静态页只保留「全部」文字
    html = html.replace(/<div class="chips">([\s\S]*?)<\/div>/g, (m, inner) => {
      const first = inner.match(/<a\b[^>]*>([^<]*)<\/a>/);
      return first ? '<p class="chips"><span class="tag">' + first[1] + '</span> <span class="muted">静态页列全部同类；交互版可按教学记录、秘籍记录筛选</span></p>' : '';
    });
    html = router.rewriteHtml(html, from, { keepCta: true });
    html = linkSourceTokens(html, opts.files);
    return html.replace(/\shref="#"/g, '');
  };
  // 索引
  {
    let html = String(fns.skillComparePage(''));
    let title = '';
    html = html.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/, (m, t) => { title = strip(t); return '<h1>' + t + '</h1>'; });
    // 卡片按激发类型：(rep, type) → cmp/<rep>-<type>.html
    html = html.replace(/href="#\/cmp\/([^"?]+)\?type=([^"]+)"/g, (m, rep, type) => {
      const r = decodeURIComponent(rep), t = decodeURIComponent(type);
      if (pages[r + '-' + t]) return 'href="' + r + '-' + t + '.html"';
      // 单一激发类型的武功：默认对比页就是这一类的全部候选
      if (pages[r] && basisOf(data.skills[r] || {}).length === 1) return 'href="' + r + '.html"';
      // 只有 1 门同类可比：没有对比页，直接给这门武功的详情页
      const sk = data.skills[r];
      return sk && maps.skill && maps.skill[r] ? 'href="../p/' + gameId + '/skill/' + maps.skill[r] + '.html"' : m;
    });
    html = prep(html, 'cmp/index.html');
    out._index = { title: title || '武功对比', html };
  }
  for (const [slug, info] of Object.entries(pages)) {
    const s = data.skills[info.skillId];
    let html = String(fns.skillComparePage(info.id, info.type || ''));
    let title = '';
    html = html.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/, (m, t) => { title = strip(t); return '<h1>' + t + '</h1>'; });
    const label = info.type ? (data.skills[info.type] ? data.skills[info.type].name : info.type) : '';
    if (info.type) title = s.name + ' · 同类对比（' + label + '）';
    html = prep(html, 'cmp/' + slug + '.html');
    html = withToc(html, 3);
    const desc = cut(s.name + ' 的同类武功对比' + (label ? '（' + label + '）' : '') + '：按静态招式表的 damage／force／招式数排出同类武功，标注教学与秘籍记录。', 150);
    out[slug] = { title, html, info, desc, skill: s };
  }
  return out;
}

export function writeCmpPages(data, gameId, outDir, opts = {}) {
  const made = data.made || '';
  const pages = renderCmpPages(data, gameId, opts);
  const dir = path.join(outDir, 'wiki', 'cmp');
  fs.mkdirSync(dir, { recursive: true });
  const started = Date.now();
  const urls = [], index = [], docs = [];
  const slugs = Object.keys(pages).filter((k) => k !== '_index');
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  for (const slug of slugs) {
    const pg = pages[slug];
    const pathIn = 'cmp/' + slug + '.html';
    const back = 'p/' + gameId + '/skill/' + (opts.maps ? opts.maps.skill[pg.info.skillId] : pg.info.skillId) + '.html';
    const others = slugs.filter((x) => pages[x].info.id === pg.info.id && x !== slug).map((x) => '<a class="tag" href="' + x + '.html">' + esc(pages[x].title) + '</a>').join(' ');
    const body = '<article class="article">' + pg.html +
      (others ? '<h2>这门武功的其他对比页</h2><p class="chips">' + others + '</p>' : '') +
      '<p class="muted">相关：<a href="index.html">武功对比索引</a> · <a href="' + rel(pathIn, back) + '">' + esc(pg.skill.name) + ' 武功页</a> · <a href="' + rel(pathIn, 'rule/moves.html') + '">招式数值总表</a> · <a href="' + rel(pathIn, 'rule/effects.html') + '">绝招效果总表</a></p>' +
      '<p class="go"><a class="btn" href="' + rel(pathIn, '?g=' + gameId + '#/cmp/' + encodeURIComponent(pg.info.id) + (pg.info.type ? '?type=' + encodeURIComponent(pg.info.type) : '')) + '">在交互百科里打开这一页 →</a></p></article>';
    const ld = {
      '@context': 'https://schema.org', '@type': 'WebPage', name: pg.title + ' · 书剑江湖百科', description: pg.desc, url: absUrl(pathIn),
      isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
    };
    fs.writeFileSync(path.join(outDir, 'wiki', pathIn), layout({
      path: pathIn, gameId, title: pg.title, desc: pg.desc, made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '武功对比', to: 'cmp/index.html' }, { name: pg.title }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(pathIn));
    // 对比页内容就是各武功列表的重复，不逐页进搜索索引（否则搜「剑法」会被 200 多篇对比页淹没）；
    // 只在索引里放对比索引页一条，详情页从武功页和索引页进入。
  }
  {
    const p = 'cmp/index.html';
    const pg = pages._index;
    const body = '<article class="article">' + pg.html +
      '<p class="muted">相关：<a href="../tool/index.html">工具与索引</a> · <a href="../rule/moves.html">招式数值总表</a> · <a href="../rule/effects.html">绝招效果总表</a>（共 ' + esc(String(slugs.length)) + ' 篇对比页）</p>' +
      '<p class="go"><a class="btn" href="../?g=' + gameId + '#/cmp">在交互百科里打开武功对比 →</a></p></article>';
    const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '武功对比 · 书剑江湖百科', description: '同类武功按静态招式数值对比。', url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(outDir, 'wiki', p), layout({
      path: p, gameId, title: pg.title, desc: '书剑江湖武功对比：按激发类型列出同类武功的静态招式数值。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '武功对比' }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    index.unshift({ n: '武功对比', k: '武功对比', p, d: slugs.length + ' 篇同类武功对比页，按激发类型分组' });
  }
  console.log('cmp pages:', slugs.length, 'in', Date.now() - started, 'ms');
  return { urls, index, docs };
}
