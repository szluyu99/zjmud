// 静态内容站：共享 CSS、结构化数据、归档页、攻略文章、更新日志与 RSS、内链。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeUpdates } from '../web/wiki/updates.mjs';

export async function wikiContentSiteChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();
  const linksOf = (html, re) => [...html.matchAll(re)].map((m) => m[1]);
  const abs = (from, rel) => new URL(rel, 'https://x' + from).pathname;

  // --- sitemap / 共享样式 / head ---
  const sm = await text('sitemap.xml');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const lastmods = (sm.match(/<lastmod>/g) || []).length;
  check('wiki: sitemap has lastmod on every URL and includes archives, guides and updates',
    lastmods === locs.length && locs.length > 7200 &&
    locs.some((u) => u.endsWith('/wiki/p/zjmud/list/index.html')) &&
    locs.some((u) => u.endsWith('/wiki/guide/index.html')) &&
    locs.some((u) => u.endsWith('/wiki/updates/index.html')) &&
    locs.some((u) => u.includes('/wiki/p/zjmud/fam/')) && locs.some((u) => u.includes('/wiki/p/zjmud/pfm/')),
    {total: locs.length, lastmods});
  const css = await get('wiki/p/style.css');
  const cssText = await css.text();
  check('wiki: static pages share one cached stylesheet instead of inlining CSS',
    css.status === 200 && cssText.includes('.crumbs') && cssText.length > 1000, cssText.length);
  const skillHtml = await text('wiki/p/zjmud/skill/huashan-sword.html');
  check('wiki: a detail page links the shared CSS, has no inline style and an absolute og:image',
    skillHtml.includes('rel="stylesheet" href="../../../p/style.css"') && !skillHtml.includes('<style>') &&
    skillHtml.includes('<meta property="og:image" content="https://szluyu99.github.io/zjmud/wiki/og.png">') &&
    skillHtml.includes('rel="alternate" type="application/rss+xml"'), true);
  const shell = await text('wiki/index.html');
  check('wiki: the interactive shell uses an absolute og:image and advertises the RSS feed',
    shell.includes('content="https://szluyu99.github.io/zjmud/wiki/og.png"') &&
    shell.includes('type="application/rss+xml"') && shell.includes('updates/feed.xml'), true);
  if (css.status !== 200) check('wiki: shared CSS fetch failed', false, css.status);

  // JSON-LD helper
  const jsonLds = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch (e) { return null; } }).filter(Boolean);
  const ldTypes = (html) => jsonLds(html).map((x) => x['@type']);

  // --- 详情页：面包屑 + 相关条目 + 类型化结构化数据 ---
  check('wiki: detail pages carry BreadcrumbList plus WebPage structured data and crumb links',
    ldTypes(skillHtml).includes('BreadcrumbList') && ldTypes(skillHtml).includes('WebPage') &&
    skillHtml.includes('<nav class="crumbs"') &&
    skillHtml.includes('>武功</a>') && skillHtml.includes('href="../pfm/huashan-sword-feilong.html"') &&
    /<h2>哪些门派的人会教<\/h2>/.test(skillHtml), ldTypes(skillHtml));

  const npcHtml = await text('wiki/p/zjmud/npc/kungfu-class-wudang-zhang.html');
  check('wiki: a teacher page links its family page and same-family people',
    npcHtml.includes('href="../fam/wudang.html"') && /<h2>同一门派的其他人物<\/h2>/.test(npcHtml) &&
    (npcHtml.match(/href="\.\.\/npc\/[^"]+\.html"/g) || []).length >= 3 && npcHtml.includes('门派与拜师'), true);

  const roomHtml = await text('wiki/p/zjmud/room/d-beijing-tiantan.html');
  check('wiki: a room page links its region archive and same-region rooms',
    roomHtml.includes('href="../list/rooms-beijing.html"') && /<h2>同一区域的其他地点<\/h2>/.test(roomHtml) &&
    ldTypes(roomHtml).includes('BreadcrumbList'), true);

  const itemHtml = await text('wiki/p/zjmud/item/clone-book-six_book.html');
  check('wiki: a cleaned special item page warns about 18:00 and links the clean guide',
    itemHtml.includes('18:00') && itemHtml.includes('href="../../../guide/clean-1800.html"'), true);

  const famHtml = await text('wiki/p/zjmud/fam/huashan.html');
  check('wiki: a family static page lists members and skills',
    famHtml.includes('<h1>华山派</h1>') && famHtml.includes('../npc/') && famHtml.includes('../skill/') &&
    ldTypes(famHtml).includes('WebPage') && ldTypes(famHtml).includes('BreadcrumbList'), true);

  const pfmHtml = await text('wiki/p/zjmud/pfm/huashan-sword-feilong.html');
  check('wiki: a pfm static page links its skill and shows requirements',
    pfmHtml.includes('<h1>天外飞龙</h1>') && pfmHtml.includes('../skill/huashan-sword.html') &&
    pfmHtml.includes('华山剑法 ≥ 150'), true);

  // --- 归档页 ---
  const listIndex = await text('wiki/p/zjmud/list/index.html');
  check('wiki: the archive index links all six categories',
    ['skills.html', 'pfms.html', 'fams.html', 'npcs.html', 'items.html', 'rooms.html'].every((x) => listIndex.includes(x)), true);
  const skillsList = await text('wiki/p/zjmud/list/skills.html');
  const skillLinks = (skillsList.match(/href="\.\.\/skill\/[^"]+\.html"/g) || []).length;
  check('wiki: the skill archive lists every skill with an ItemList',
    skillLinks === 383 && ldTypes(skillsList).includes('CollectionPage') && ldTypes(skillsList).includes('ItemList'), skillLinks);
  const npcIndex = await text('wiki/p/zjmud/list/npcs.html');
  const famListLinks = (npcIndex.match(/href="npcs-[^"]+\.html"/g) || []).length;
  check('wiki: the people archive splits NPCs into family list pages',
    famListLinks >= 30 && npcIndex.includes('npcs-none.html'), famListLinks);
  const famNpcs = await text('wiki/p/zjmud/list/npcs-huashan.html');
  const famNpcLinks = (famNpcs.match(/href="\.\.\/npc\/[^"]+\.html"/g) || []).length;
  const huashanN = (await (await get('wiki/zjmud.json')).json()).fams['华山派'].length;
  check('wiki: a family NPC list page links all its members', famNpcLinks === huashanN && famNpcLinks > 10, {famNpcLinks, huashanN});
  const famsList = await text('wiki/p/zjmud/list/fams.html');
  check('wiki: the family archive links every family page',
    (famsList.match(/href="\.\.\/fam\/[^"]+\.html"/g) || []).length === 38, true);
  const pfmsList = await text('wiki/p/zjmud/list/pfms.html');
  const pfmLinks = (pfmsList.match(/href="\.\.\/pfm\/[^"]+\.html"/g) || []).length;
  check('wiki: the pfm archive links every pfm page', pfmLinks === 309, pfmLinks);
  const itemsList = await text('wiki/p/zjmud/list/items.html');
  const itemLinks = (itemsList.match(/href="\.\.\/item\/[^"]+\.html"/g) || []).length;
  check('wiki: the item archive lists every item', itemLinks === 1594, itemLinks);
  const roomsIndex = await text('wiki/p/zjmud/list/rooms.html');
  const roomIndexLinks = (roomsIndex.match(/href="rooms-[^"]+\.html"/g) || []).filter((x) => !x.includes('-trad.html')).length;
  const roomsRegion = await text('wiki/p/zjmud/list/rooms-beijing.html');
  check('wiki: the room archive links every region page and each region lists rooms',
    roomIndexLinks === 56 && roomsRegion.includes('../room/d-beijing-tiantan.html') && ldTypes(roomsRegion).includes('CollectionPage'),
    roomIndexLinks);
  const hub = await text('wiki/p/zjmud/index.html');
  check('wiki: the static hub links archives, guides, updates and the interactive wiki',
    hub.includes('list/index.html') && hub.includes('../guide/index.html') && hub.includes('../updates/index.html') &&
    hub.includes('?g=zjmud') && ldTypes(hub).includes('CollectionPage'), true);

  // --- 攻略文章 ---
  const guideIndex = await text('wiki/guide/index.html');
  const guideLinks = [...new Set(linksOf(guideIndex, /href="([a-z0-9-]+\.html)"/g))].filter((x) => x !== 'index.html' && !x.endsWith('-trad.html'));
  check('wiki: the guide index lists at least 10 articles', guideLinks.length >= 10, guideLinks.length);
  let guideOk = true, guideBad = [];
  for (const gl of guideLinks) {
    const r = await get('wiki/guide/' + gl);
    const h = await r.text();
    const types = ldTypes(h);
    const h2 = (h.match(/<h2 /g) || []).length;
    if (r.status !== 200 || !types.includes('Article') || !types.includes('BreadcrumbList') || !/<h1>[^<]+<\/h1>/.test(h) ||
        h2 < 2 || !h.includes('rel="canonical"') || !h.includes('href="../p/style.css"') || h.length < 3000) {
      guideOk = false; guideBad.push([gl, r.status, types, h2, h.length]);
    }
  }
  check('wiki: every guide article is complete with Article JSON-LD, TOC sections and shared CSS', guideOk, guideBad);
  const xk = await text('wiki/guide/xiakedao.html');
  check('wiki: the Xiakedao guide records the literacy rule and study-wall requirements',
    xk.includes('literate 0') && xk.includes('study wall') && xk.includes('500,000') && xk.includes('70%'), true);
  const bk = await text('wiki/guide/books.html');
  check('wiki: the books guide lists all 154 standard books and the learning rules',
    (bk.match(/<tr><td>[^<]*<a href="\.\.\/p\/zjmud\/item\//g) || []).length === 154 && bk.includes('jing_cost'), true);

  // --- 更新日志 / RSS / 自动 diff ---
  const updIndex = await text('wiki/updates/index.html');
  const updLinks = [...new Set(linksOf(updIndex, /href="([a-z0-9-]+\.html)"/g))].filter((x) => x !== 'index.html' && !x.endsWith('-trad.html'));
  check('wiki: the updates index lists the change entries', updLinks.length >= 5, updLinks.length);
  const updPage = await text('wiki/updates/static-content-site.html');
  check('wiki: an update entry has BlogPosting JSON-LD, date and links to new guides/lists',
    ldTypes(updPage).includes('BlogPosting') && ldTypes(updPage).includes('BreadcrumbList') &&
    updPage.includes('<time datetime="2026-12-15">') && updPage.includes('../guide/index.html') && updPage.includes('list/index.html'), true);
  const feed = await text('wiki/updates/feed.xml');
  const items = [...feed.matchAll(/<item>[\s\S]*?<\/item>/g)].map((m) => m[0]);
  const feedLinks = items.map((it) => (it.match(/<link>([^<]+)<\/link>/) || [])[1]).filter(Boolean);
  let feedOk = feed.startsWith('<?xml') && feed.includes('<rss version="2.0">') && items.length === updLinks.length;
  for (const u of feedLinks) {
    const p = u.replace('https://szluyu99.github.io/zjmud/', '');
    if (!u.startsWith('https://szluyu99.github.io/zjmud/wiki/updates/') || (await get(p)).status !== 200) feedOk = false;
  }
  check('wiki: the RSS feed lists every update with working absolute links', feedOk, {items: items.length, links: feedLinks.length});
  const updJson = await (await get('wiki/updates.json')).json();
  check('wiki: updates.json exposes the change history for the next build', Array.isArray(updJson) && updJson.length >= 5, updJson.length);

  // 自动 diff 记录：同一个 diff 重复构建只记一次，人工历史保留
  {
    const data = await (await get('wiki/zjmud.json')).json();
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wiki-upd-'));
    try {
      const diff = { base: '2026-12-14', made: '2026-12-16', baseFrom: 'local',
        counts: { skills: { before: 382, after: 383, added: 1, removed: 0, renamed: 0 }, npcs: { before: 1421, after: 1421, added: 0, removed: 0, renamed: 0 },
          items: { before: 1594, after: 1594, added: 0, removed: 0, renamed: 0 }, rooms: { before: 3354, after: 3354, added: 0, removed: 0, renamed: 0 } },
        added: { skills: ['huashan-sword'], npcs: [], items: [], rooms: [] },
        removed: { skills: [], npcs: [], items: [], rooms: [] }, renamed: { skills: [], npcs: [], items: [], rooms: [] } };
      const hist = JSON.parse(fs.readFileSync(new URL('../web/wiki/updates.json', import.meta.url), 'utf8'));
      const r1 = writeUpdates({ data, gameId: 'zjmud', out: tmp, diff, history: hist, previous: [] });
      const auto = r1.entries.find((e) => e.auto);
      const html = auto ? fs.readFileSync(path.join(tmp, 'wiki/updates', auto.slug + '.html'), 'utf8') : '';
      check('wiki: a data diff automatically produces an update entry with entity links',
        !!auto && auto.title.includes('新增 1') && html.includes('../p/zjmud/skill/huashan-sword.html') && html.includes('华山剑法'),
        auto && auto.slug);
      const prev = JSON.parse(fs.readFileSync(path.join(tmp, 'wiki/updates.json'), 'utf8'));
      const r2 = writeUpdates({ data, gameId: 'zjmud', out: tmp, diff, history: hist, previous: prev });
      check('wiki: rebuilding with the same diff does not duplicate the auto entry and keeps history',
        r2.entries.length === r1.entries.length && r2.entries.filter((e) => e.auto).length === 1 && r2.entries.length === hist.length + 1,
        {r1: r1.entries.length, r2: r2.entries.length, hist: hist.length});
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }

  // --- 浏览器渲染：攻略/归档/更新在手机和桌面都不溢出、无脚本错误 ---
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      for (const [name, url, expect] of [
        ['guide', 'wiki/guide/xiakedao.html', '侠客岛怎么去'],
        ['archive', 'wiki/p/zjmud/list/skills.html', '全部武功'],
        ['updates', 'wiki/updates/index.html', '更新日志'],
        ['hub', 'wiki/p/zjmud/index.html', '资料总目录'],
      ]) {
        await page.goto(base + url);
        await page.waitForSelector('h1', { timeout: 15000 });
        const r = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', ov: document.documentElement.scrollWidth - document.documentElement.clientWidth, css: getComputedStyle(document.body).backgroundColor }));
        check('wiki: the static ' + name + ' page renders at ' + width + ' without overflow or errors',
          r.h1.includes(expect) && r.ov <= 1 && errors.length === 0 && r.css !== 'rgba(0, 0, 0, 0)', { ...r, errors });
      }
    } finally { await ctx.close(); }
  }
}
