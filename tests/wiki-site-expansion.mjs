// 静态站扩站验收：第二批攻略、帮助原文页、专题页、静态搜索、上下篇、繁体版与 hreflang。
export async function wikiSiteExpansionChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();
  const abs = (from, rel) => new URL(rel, 'https://x/' + from).pathname.replace(/^\//, '');
  const ldTypes = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((m) => { try { return JSON.parse(m[1])['@type']; } catch (e) { return null; } });

  const sm = await text('sitemap.xml');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  check('wiki: the sitemap includes help pages, topics, the static search page and traditional variants',
    locs.length > 7500 && locs.some((u) => u.includes('/wiki/help/')) && locs.some((u) => u.endsWith('/wiki/topic/index.html')) &&
    locs.some((u) => u.endsWith('/wiki/search.html')) && locs.some((u) => u.endsWith('/wiki/guide/books-trad.html')) &&
    (sm.match(/<lastmod>/g) || []).length === locs.length, locs.length);

  // 第二批攻略 + 专题
  const guideIndex = await text('wiki/guide/index.html');
  const guideLinks = [...new Set([...guideIndex.matchAll(/href="([a-z0-9-]+\.html)"/g)].map((m) => m[1]))].filter((x) => x !== 'index.html' && !x.endsWith('-trad.html'));
  check('wiki: the guide index now lists at least 25 articles', guideLinks.length >= 27, guideLinks.length);
  const quest = await text('wiki/guide/quest.html');
  check('wiki: the quest guide covers shimen tasks, thresholds and the weekly cap',
    quest.includes('师门任务') && quest.includes('quest cancel') && quest.includes('3,500') && quest.includes('追杀'), true);
  const fuben = await text('wiki/guide/fuben.html');
  check('wiki: the dungeon guide covers both dungeons and the entry items',
    fuben.includes('黑风寨') && fuben.includes('卧龙堡') && fuben.includes('藏宝图') && fuben.includes('卧龙令'), true);
  const tulong = await text('wiki/guide/tulong.html');
  check('wiki: the tulong guide covers both clock-in events and the duikan recipe',
    tulong.includes('20:30') && tulong.includes('21:30') && tulong.includes('duikan yitian sword') && tulong.includes('jiali'), true);
  const topicIndex = await text('wiki/topic/index.html');
  check('wiki: the topic index lists six topics', (topicIndex.match(/href="[a-z]+\.html"/g) || []).length === 6, (topicIndex.match(/href="[a-z]+\.html"/g) || []).length);
  let topicsOk = true, topicBad = [];
  for (const s of ['xinshou', 'wuxue', 'menpai', 'ditu', 'wupin', 'renwu']) {
    const r = await get('wiki/topic/' + s + '.html');
    const h = await r.text();
    if (r.status !== 200 || !/href="\.\.\/guide\/[^"]+\.html"/.test(h) || !h.includes('ld+json') || !h.includes('<h1>')) { topicsOk = false; topicBad.push([s, r.status]); }
  }
  check('wiki: every topic page links its guides and is complete', topicsOk, topicBad);
  const menpai = await text('wiki/topic/menpai.html');
  check('wiki: a topic hub links help originals and archives', menpai.includes('../help/') && menpai.includes('../p/zjmud/list/fams.html'), true);

  // 帮助原文静态页
  const helpIndex = await text('wiki/help/index.html');
  const helpLinks = new Set([...helpIndex.matchAll(/href="([a-z0-9_-]+\.html)"/g)].map((m) => m[1]).filter((x) => !x.endsWith('-trad.html')));
  check('wiki: the help index links all 175 help documents', helpLinks.size === 175, helpLinks.size);
  const helpPage = await text('wiki/help/newbie-newbie1.html');
  check('wiki: a help original page has the text, article JSON-LD, breadcrumbs and prev/next',
    helpPage.includes('<h1>【出生】</h1>') && helpPage.includes('<pre class="helptext">') && helpPage.includes('刚刚进入游戏') &&
    ldTypes(helpPage).includes('Article') && ldTypes(helpPage).includes('BreadcrumbList') &&
    /class="pager"[^>]*>[\s\S]*?rel="next"/.test(helpPage), ldTypes(helpPage));
  const forceHelp = await text('wiki/help/force.html');
  check('wiki: a help page links the skills it mentions', /href="\.\.\/p\/zjmud\/skill\/[^"]+\.html"/.test(forceHelp), true);

  // 实体页：帮助原文反查 + 上下篇
  const lonely = await text('wiki/p/zjmud/skill/lonely-sword.html');
  check('wiki: a skill page links help documents that mention it and prev/next entries',
    /<h2>帮助原文里提到<\/h2>/.test(lonely) && /href="\.\.\/\.\.\/\.\.\/help\/[^"]+\.html"/.test(lonely) &&
    /class="pager"[\s\S]*rel="prev"/.test(lonely) && /class="pager"[\s\S]*rel="next"/.test(lonely), true);
  const nextHref = (lonely.match(/rel="next"[^>]*>|href="([^"]+)" rel="next"/) || [])[1] || (lonely.match(/href="([^"]+)" rel="next"/) || [])[1];
  check('wiki: the next entry link resolves to a real static page', !!nextHref && (await get(abs('wiki/p/zjmud/skill/lonely-sword.html', nextHref))).status === 200, nextHref);
  const famList = await text('wiki/p/zjmud/list/npcs-huashan.html');
  check('wiki: family and region list pages have prev/next pagers',
    /class="pager"[\s\S]*rel="next"/.test(famList) && /class="pager"[\s\S]*rel="next"/.test(await text('wiki/p/zjmud/list/rooms-beijing.html')), true);

  // 静态搜索页
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/search.html');
      await page.waitForFunction(() => /共 \d+ 条资料/.test(document.getElementById('scount')?.textContent || ''), null, { timeout: 15000 });
      await page.fill('#sq', '独孤九剑');
      await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 10000 });
      const res = await page.evaluate(() => ({
        hrefs: [...document.querySelectorAll('#sres li a')].map((a) => a.getAttribute('href')),
        text: document.getElementById('sres').innerText,
        count: document.getElementById('scount').textContent,
      }));
      check('wiki: the static search page finds a skill, its guide and related entries at ' + width,
        res.hrefs.includes('p/zjmud/skill/lonely-sword.html') && res.hrefs.some((h) => h.startsWith('guide/')) &&
        /找到 \d+ 条/.test(res.count) && res.text.includes('独孤九剑'), {count: res.count, n: res.hrefs.length});
      const status = await get('wiki/' + res.hrefs[0]);
      check('wiki: static search results point at real pages at ' + width, status.status === 200, res.hrefs[0]);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check('wiki: the static search page fits ' + width + 'px without errors', ov <= 1 && errors.length === 0, {ov, errors});
      await page.goto(base + 'wiki/search.html?q=' + encodeURIComponent('屠龙刀'));
      await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 15000 });
      check('wiki: a search page URL with ?q= runs immediately at ' + width,
        (await page.inputValue('#sq')) === '屠龙刀' && (await page.locator('#sres').innerText()).includes('屠龙刀'), true);
    } finally { await ctx.close(); }
  }

  // 繁体版与 hreflang
  const simpBooks = await text('wiki/guide/books.html');
  const tradBooks = await text('wiki/guide/books-trad.html');
  check('wiki: guide pages carry hreflang alternates and a language switch',
    simpBooks.includes('hreflang="zh-Hant" href="https://szluyu99.github.io/zjmud/wiki/guide/books-trad.html"') &&
    simpBooks.includes('href="books-trad.html"') && simpBooks.includes('繁體中文'), true);
  check('wiki: the traditional page uses zh-Hant, its own canonical and converted text',
    tradBooks.includes('<html lang="zh-Hant">') &&
    tradBooks.includes('rel="canonical" href="https://szluyu99.github.io/zjmud/wiki/guide/books-trad.html"') &&
    tradBooks.includes('書劍江湖') && tradBooks.includes('简体中文') &&
    tradBooks.includes('hreflang="zh-Hans" href="https://szluyu99.github.io/zjmud/wiki/guide/books.html"'), true);
  const tradIndex = await text('wiki/guide/index-trad.html');
  check('wiki: links inside the traditional guide index stay in the traditional set',
    tradIndex.includes('href="books-trad.html"') && tradIndex.includes('href="start-trad.html"'), true);
  const tradList = await text('wiki/p/zjmud/list/skills-trad.html');
  check('wiki: traditional archive pages exist with shared CSS and converted headings',
    tradList.includes('<html lang="zh-Hant">') && tradList.includes('../skill/') && tradList.includes('書劍江湖'), true);

  // 手机/桌面：帮助页、专题页和繁体页渲染
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      for (const [name, url, expect] of [
        ['help', 'wiki/help/force.html', '内功'],
        ['topic', 'wiki/topic/wuxue.html', '武学与绝招'],
        ['trad', 'wiki/guide/start-trad.html', '第一天'],
      ]) {
        await page.goto(base + url);
        await page.waitForSelector('h1', { timeout: 15000 });
        const r = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', ov: document.documentElement.scrollWidth - document.documentElement.clientWidth, nav: !!document.querySelector('.sitenav') }));
        check('wiki: the static ' + name + ' page renders at ' + width + ' without overflow or errors',
          r.h1.includes(expect) && r.ov <= 1 && r.nav && errors.length === 0, { ...r, errors });
      }
    } finally { await ctx.close(); }
  }
}
