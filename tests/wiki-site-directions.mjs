// 五项后续方向验收：特殊入口路线规划、静态全文搜索/交互搜索、区域导览、未接通内容库、长攻略拆分联动。
export async function wikiSiteDirectionsChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();
  const meta = await (await get('wiki/zjmud.meta.json')).json();
  const links = meta.roomEntryLinks || [];
  check('wiki: special-entry route links cover the main groups and point to real rooms',
    links.length >= 60 && links.some((x) => x.from === '/d/xiakedao/haigang' && x.to === '/d/xiakedao/haitan') &&
    links.some((x) => /\/jingji\/enter$/.test(x.from) && /\/center$/.test(x.to) && x.cmd === 'jjsign') &&
    links.some((x) => x.from === '/d/tulong/tulong/huichang' && x.to === '/d/tulong/tulong/boat3') &&
    links.every((x) => typeof x.note === 'string'), links.length);

  const content = await (await get('wiki/search-content.json')).json();
  const kinds = new Set(content.map((x) => x.k));
  check('wiki: static search content index covers guides, help originals and room entry notes',
    content.length > 800 && kinds.has('攻略') && kinds.has('帮助') && kinds.has('入口') &&
    content.some((x) => /#entry$/.test(x.p) && x.x.includes('feed-power') && x.p.includes('d-city-zhujuan')),
    {count: content.length, kinds: [...kinds]});

  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      // 1. 路线规划 + 房间页特殊入口路线
      await page.goto(base + 'wiki/?g=zjmud#/route?from=' + encodeURIComponent('/d/city/guangchang') + '&to=' + encodeURIComponent('/d/xiakedao/haitan'));
      await page.waitForSelector('ol.route', { timeout: 20000 });
      const rt = await page.locator('main').innerText();
      check('wiki: route planner adds special boat step for Xiakedao at ' + width,
        /特殊/.test(rt) && /enter boat/.test(rt) && /含特殊步骤|特殊步骤/.test(rt) && !/走不到。可能需要/.test(rt), rt.slice(0, 160));

      await page.goto(base + 'wiki/?g=zjmud#/route?from=' + encodeURIComponent('/d/city/guangchang') + '&to=' + encodeURIComponent('/d/shaolin/hantan3'));
      await page.waitForSelector('ol.route', { timeout: 20000 });
      const rt2 = await page.locator('main').innerText();
      check('wiki: route planner chains gated doors, bagua array and cold pool steps at ' + width,
        /18 步|走八卦阵/.test(rt2) && /辟水灵珠/.test(rt2) && /等 10 秒/.test(rt2) && /等 5 秒/.test(rt2), rt2.slice(0, 200));

      await page.goto(base + 'wiki/?g=zjmud#/route?from=' + encodeURIComponent('/d/city/guangchang') + '&to=' + encodeURIComponent('/d/baituo/jingji/center'));
      await page.waitForSelector('ol.route', { timeout: 20000 });
      const rt3 = await page.locator('main').innerText();
      check('wiki: route planner falls back to a fly plan for family arena at ' + width,
        /jjsign/.test(rt3) && /fly /.test(rt3) && /特殊/.test(rt3), rt3.slice(0, 160));

      await page.goto(base + 'wiki/?g=zjmud#/route?from=' + encodeURIComponent('/d/city/guangchang') + '&to=' + encodeURIComponent('/d/city/zhujuan'));
      await page.waitForSelector('main .note', { timeout: 20000 });
      const rt4 = await page.locator('main').innerText();
      check('wiki: a room without a static entry explains why in route planner at ' + width,
        /养猪大法/.test(rt4) && /feed-power/.test(rt4), rt4.slice(0, 160));

      await page.goto(base + 'wiki/?g=zjmud#/room/' + encodeURIComponent('/d/xiakedao/haitan'));
      await page.waitForSelector('#room-entry', { timeout: 20000 });
      const ht = await page.locator('main').innerText();
      check('wiki: room page go box shows the special route and entry steps at ' + width,
        /特殊入口路线/.test(ht) && /enter boat/.test(ht) && /fly nanhai/.test(ht), ht.slice(0, 200));

      // 2. 静态与交互全文搜索
      await page.goto(base + 'wiki/search.html?q=feed-power');
      await page.waitForFunction(() => [...document.querySelectorAll('#sres li a')].some((a) => /d-city-zhujuan\.html#entry$/.test(a.getAttribute('href') || '')), null, { timeout: 15000 });
      const sr = await page.evaluate(() => ({ hrefs: [...document.querySelectorAll('#sres li a')].map((a) => a.getAttribute('href')), txt: document.getElementById('sres').innerText }));
      check('wiki: static search finds room entry notes by full text at ' + width,
        sr.hrefs.some((h) => /d-city-zhujuan\.html#entry$/.test(h)) && /猪圈/.test(sr.txt), sr.hrefs.slice(0, 5));

      await page.goto(base + 'wiki/search.html?q=' + encodeURIComponent('本服官方群'));
      await page.waitForFunction(() => [...document.querySelectorAll('#sres li a')].some((a) => /help\/anews\.html/.test(a.getAttribute('href') || '')), null, { timeout: 15000 });
      const sh = await page.evaluate(() => [...document.querySelectorAll('#sres li a')].map((a) => a.getAttribute('href')));
      check('wiki: static search searches help original body text at ' + width, sh.some((h) => /help\/anews\.html$/.test(h)), sh.slice(0, 4));

      await page.goto(base + 'wiki/?g=zjmud#/search/feed-power');
      await page.waitForFunction(() => /猪圈/.test(document.querySelector('main')?.innerText || ''), null, { timeout: 15000 });
      const is1 = await page.locator('main').innerText();
      check('wiki: interactive search matches room entry text at ' + width, /猪圈/.test(is1) && /入口|条件|房间|地点/.test(is1), is1.slice(0, 180));

      await page.goto(base + 'wiki/?g=zjmud#/search/' + encodeURIComponent('强化有成功率和失败代价'));
      await page.waitForFunction(() => /攻略文章里提到/.test(document.querySelector('main')?.innerText || ''), null, { timeout: 15000 });
      const is2 = await page.locator('main').innerText();
      check('wiki: interactive search searches guide article text at ' + width,
        /攻略文章里提到/.test(is2) && /铸造与宝石/.test(is2), is2.slice(0, 180));

      // 3. 区域导览
      await page.goto(base + 'wiki/region/city.html');
      await page.waitForSelector('h1', { timeout: 15000 });
      const rg = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', ov: document.documentElement.scrollWidth - document.documentElement.clientWidth, t: document.body.innerText }));
      check('wiki: region guide page for Yangzhou shows how to get there, teachers, shops and entries at ' + width,
        rg.h1.includes('扬州 · 区域导览') && /fly yz/.test(rg.t) && /可拜师的师父/.test(rg.t) && /商店/.test(rg.t) && rg.ov <= 1 && errors.length === 0,
        {h1: rg.h1, ov: rg.ov, errors});

      // 4. 未接通内容库
      await page.goto(base + 'wiki/?g=zjmud#/unconnected');
      await page.waitForSelector('main h2', { timeout: 20000 });
      const uc = await page.locator('main').innerText();
      check('wiki: unconnected archive page renders all four dead-content groups at ' + width,
        /未接通内容库/.test(uc) && /无入口房间（106 间）/.test(uc) && /零引用武功（23 门）/.test(uc) &&
        /零引用人物（93 位）/.test(uc) && /零引用物品（322 件）/.test(uc), uc.slice(0, 160));
    } finally { await ctx.close(); }
  }

  // 静态页与索引检查
  const regionIndex = await text('wiki/region/index.html');
  const regionFiles = Object.keys(meta.regions || {}).filter((rk) => ((meta.regions[rk] || {}).rooms || []).length);
  check('wiki: region guide index links every region with rooms',
    regionFiles.every((rk) => regionIndex.includes('href="' + rk + '.html"')) && regionFiles.some((rk) => regionIndex.includes('href="city.html"')),
    regionFiles.length);
  const regionCity = await text('wiki/region/city.html');
  check('wiki: static Yangzhou region guide has fly, teachers, shops, special entries and archive links',
    regionCity.includes('扬州 · 区域导览') && regionCity.includes('fly yz') && regionCity.includes('可拜师的师父') &&
    regionCity.includes('商店') && regionCity.includes('特殊入口房间') && regionCity.includes('rooms-city.html'), true);
  const roomCity = await text('wiki/p/zjmud/room/d-city-guangchang.html');
  const listCity = await text('wiki/p/zjmud/list/rooms-city.html');
  const searchIdx = await (await get('wiki/search-index.json')).json();
  check('wiki: static room/list pages link the region guide and static search indexes regions',
    roomCity.includes('region/city.html') && listCity.includes('region/city.html') &&
    searchIdx.some((x) => x.p === 'region/city.html' && x.k === '区域') &&
    (await text('sitemap.xml')).includes('/wiki/region/city.html'), true);

  const guideIndex = await text('wiki/guide/index.html');
  check('wiki: guide index lists the split room-entry pages and unconnected archive',
    ['room-entry.html', 'room-entry-clue.html', 'room-entry-event.html', 'room-entry-move.html', 'room-entry-none.html', 'unconnected.html'].every((x) => guideIndex.includes('href="' + x + '"')), true);
  const uncGuide = await text('wiki/guide/unconnected.html');
  check('wiki: static unconnected archive lists rooms, dead skills, NPCs and items with alternatives',
    uncGuide.includes('无入口房间（106 间）') && uncGuide.includes('零引用武功（23 门）') &&
    uncGuide.includes('零引用人物（93 位）') && uncGuide.includes('零引用物品（322 件）') &&
    uncGuide.includes('有同名替代') && uncGuide.includes('无替代'), true);
  const deadPage = await (async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    try {
      await page.goto(base + 'wiki/?g=zjmud#/dead');
      await page.waitForSelector('main h2', { timeout: 20000 });
      return await page.locator('main').innerText();
    } finally { await ctx.close(); }
  })();
  check('wiki: dead page links the unconnected archive', /未接通内容库/.test(deadPage), deadPage.slice(0, 80));
}
