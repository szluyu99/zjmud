// 第四批方向验收：门派专题页、区域静态 SVG 地图、任务/奇遇/剧情线全书、搜索体验 2.0。
export async function wikiNextFourChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();
  const meta = await (await get('wiki/zjmud.meta.json')).json();
  const npcPack = await (await get('wiki/zjmud.npcs.json')).json();
  const npcs = npcPack.npcs || npcPack;
  const atlas = await (await get('wiki/zjmud.atlas.json')).json();

  // ---------- 1. 门派专题页 ----------
  const famIdx = await text('wiki/fam/index.html');
  const famLinks = [...new Set([...famIdx.matchAll(/href="([a-z0-9-]+\.html)"/g)].map((m) => m[1]))].filter((x) => x !== 'index.html' && !x.endsWith('-trad.html'));
  const famKeys = Object.keys(meta.fams || {});
  check('wiki: family topic index links every family thematic page',
    famLinks.length === famKeys.length && famKeys.length >= 38, {links: famLinks.length, fams: famKeys.length});
  const huashan = await text('wiki/fam/huashan.html');
  check('wiki: family topic page summarizes teachers, requirements, skills, arena and quests',
    huashan.includes('华山派 · 门派专题') && huashan.includes('收徒条件汇总') && huashan.includes('收徒师父') &&
    huashan.includes('基本剑法（基本等级）≥ 120') && huashan.includes('本门武功') &&
    huashan.includes('门派竞技') && huashan.includes('jjsign') && huashan.includes('师门任务') &&
    huashan.includes('../p/zjmud/fam/huashan.html') && huashan.includes('guide/fams-learn.html'), true);
  const gaibang = await text('wiki/fam/gaibang.html');
  check('wiki: family topic page links members with story lines and region guides',
    gaibang.includes('门中剧情线') && gaibang.includes('../story/lines.html#line-') && gaibang.includes('../region/') &&
    gaibang.includes('门中人物'), true);
  const qingcheng = await text('wiki/fam/qingcheng.html');
  check('wiki: family without recorded teachers says so instead of inventing requirements',
    qingcheng.includes('没有登记收徒的师父') && qingcheng.includes('门中人物'), true);
  const famEntity = await text('wiki/p/zjmud/fam/huashan.html');
  check('wiki: existing family entity page links its thematic page', famEntity.includes('fam/huashan.html') && famEntity.includes('门派专题'), true);
  const hub = await text('wiki/p/zjmud/index.html');
  check('wiki: hub links family thematic pages and the story book',
    hub.includes('fam/index.html') && hub.includes('story/index.html'), true);

  // ---------- 2. 区域静态 SVG 地图 ----------
  const regionKeys = Object.keys(meta.regions || {}).filter((rk) => ((meta.regions[rk] || {}).rooms || []).length);
  const atlasKeys = Object.keys(atlas.regions || {});
  let svgOk = 0, svgBad = [];
  for (const rk of regionKeys) {
    const h = await text('wiki/region/' + rk + '.html');
    if (atlas.regions[rk]) {
      if (h.includes('<svg class="regmap"') && h.includes('区域地图') && h.includes('</svg>') &&
          /<a href="\.\.\/p\/zjmud\/room\/[^"]+\.html"[^>]*><title>/.test(h) && h.includes('reglegend')) svgOk++;
      else svgBad.push(rk);
    } else if (!h.includes('区域地图')) svgBad.push(rk);
  }
  check('wiki: every region guide with atlas layout embeds an inline clickable SVG map',
    svgOk >= atlasKeys.length && atlasKeys.length >= 50 && svgBad.length === 0, {ok: svgOk, atlas: atlasKeys.length, bad: svgBad.slice(0, 5)});
  const cityHtml = await text('wiki/region/city.html');
  const fubenHtml = await text('wiki/region/fuben.html');
  check('wiki: city region SVG map links rooms and marks special/fly cells',
    cityHtml.includes('<svg class="regmap"') && cityHtml.includes('viewBox="0 0 ') &&
    cityHtml.includes('aria-label="扬州区域地图') && cityHtml.includes('../p/zjmud/room/d-city-guangchang.html') &&
    cityHtml.includes('class="fly"') && fubenHtml.includes('class="sp"'), true);

  // ---------- 3. 任务 / 奇遇 / 剧情线全书 ----------
  const storyIdx = await text('wiki/story/index.html');
  check('wiki: story book index links all chapters with counts',
    ['quests.html', 'events.html', 'legends.html', 'lines.html', 'marks.html'].every((h) => storyIdx.includes(h)) &&
    storyIdx.includes(String((meta.rquest.types || []).length)) && storyIdx.includes(String((meta.myth.stories || []).length)), true);
  const questsHtml = await text('wiki/story/quests.html');
  check('wiki: story book quests chapter lists every random task type, family quest entry and reward pool',
    (meta.rquest.types || []).every((t) => questsHtml.includes(t.name || t.id)) &&
    (meta.quests.families || []).every((q) => questsHtml.includes(q.file)) &&
    questsHtml.includes('师门任务奖励池') && questsHtml.includes('玛瑙残片') && questsHtml.includes('../guide/quest.html'), true);
  const eventsHtml = await text('wiki/story/events.html');
  check('wiki: story book events chapter covers timed events, world events, challenge, thief and cleanup',
    (meta.events || []).slice(0, 5).every((e) => eventsHtml.includes(e.f)) &&
    (meta.myth.events || []).every((e) => eventsHtml.includes(e.name)) &&
    eventsHtml.includes('整点挑战') && eventsHtml.includes('飞贼') && eventsHtml.includes('18:00') &&
    eventsHtml.includes('../p/zjmud/room/d-emei-jinding.html'), true);
  const legendsHtml = await text('wiki/story/legends.html');
  check('wiki: story book legends chapter contains all myth stories and their lines',
    (meta.myth.stories || []).every((s) => legendsHtml.includes(s.name)) &&
    legendsHtml.includes('义勇军进行曲') && legendsHtml.includes('松井石根') && legendsHtml.includes('奇遇传说故事'), true);
  const storyNpcs = Object.entries(npcs).filter(([, n]) => (n.story || []).length);
  const linesHtml = await text('wiki/story/lines.html');
  const lineSections = (linesHtml.match(/<h2 id="line-/g) || []).length;
  check('wiki: story book character lines chapter lists every NPC with story actions',
    lineSections === storyNpcs.length && storyNpcs.length >= 50 && linesHtml.includes('金花') && linesHtml.includes('张妈') &&
    linesHtml.includes('只有问话、没有动作的人') && linesHtml.includes('暗线记号'), {sections: lineSections, npcs: storyNpcs.length});
  const marksHtml = await text('wiki/story/marks.html');
  const markKeys = new Set([...Object.keys(meta.markSrc || {}), ...Object.keys(meta.markUse || {})]);
  const markRows = (marksHtml.match(/<tr id="mark-/g) || []).length;
  check('wiki: story book marks chapter lists all marks with who sets and who checks',
    markRows === markKeys.size && markKeys.size > 500 && marksHtml.includes('谁打上') && marksHtml.includes('谁要看') &&
    marksHtml.includes('is_flying'), {rows: markRows, keys: markKeys.size});
  const jinhuaLink = (linesHtml.match(/href="(\.\.\/p\/zjmud\/npc\/[^"]*jinhua[^"]*)"/) || [])[1];
  const jinhuaPage = jinhuaLink ? await text('wiki/' + jinhuaLink.replace(/^\.\.\//, '')) : '';
  check('wiki: static NPC page links back to the story lines entry',
    !!jinhuaLink && jinhuaPage.includes('story/lines.html#line-') && jinhuaPage.includes('人物剧情线'), jinhuaLink);
  const sm = await text('sitemap.xml');
  check('wiki: sitemap includes family, story and region pages',
    ['/wiki/fam/index.html', '/wiki/fam/huashan.html', '/wiki/story/index.html', '/wiki/story/lines.html', '/wiki/region/city.html']
      .every((x) => sm.includes(x)), true);
  const sw = await text('sw.js');
  check('wiki: service worker manifest skips new family and story static sections', !sw.includes('wiki/fam/') && !sw.includes('wiki/story/'), sw.length);

  // ---------- 4. 搜索体验 2.0 ----------
  const searchIdx = await (await get('wiki/search-index.json')).json();
  const searchDocs = await (await get('wiki/search-content.json')).json();
  check('wiki: static search index includes thematic families and story chapters with full text',
    searchIdx.some((x) => x.k === '门派专题' && x.p === 'fam/huashan.html') &&
    searchIdx.some((x) => x.p === 'story/index.html') && searchIdx.some((x) => x.p === 'story/lines.html') &&
    searchDocs.some((x) => x.p.startsWith('story/lines.html#line-') && x.x.includes('金花') && x.x.includes('张妈')) &&
    searchDocs.some((x) => x.p === 'fam/huashan.html' && x.x.includes('基本剑法')), true);

  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      // 静态搜索：繁体输入、类别筛选、高亮、URL 保留
      await page.goto(base + 'wiki/search.html?q=' + encodeURIComponent('劍法'));
      await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 15000 });
      const st = await page.evaluate(() => ({
        count: document.getElementById('scount').textContent,
        chips: document.getElementById('skinds').innerText,
        marks: document.querySelectorAll('#sres mark').length,
        first: document.querySelector('#sres li a')?.getAttribute('href') || '',
        hasSkill: [...document.querySelectorAll('#sres li a')].some((a) => /skill\//.test(a.getAttribute('href') || '')),
      }));
      check('wiki: static search handles traditional query, highlights hits and shows kind filters at ' + width,
        /找到 \d+ 条/.test(st.count) && /武功 \d+/.test(st.chips) && st.marks > 0 && /p\/zjmud\//.test(st.first) && st.hasSkill, st);
      await page.locator('#skinds button', { hasText: '武功' }).first().click();
      await page.waitForFunction(() => /类别「武功」/.test(document.getElementById('scount')?.textContent || ''), null, { timeout: 5000 });
      const fl = await page.evaluate(() => ({
        count: document.getElementById('scount').textContent,
        url: location.search,
        links: [...document.querySelectorAll('#sres li a')].map((a) => a.getAttribute('href') || ''),
      }));
      check('wiki: clicking a static search kind filter narrows results and updates the URL at ' + width,
        /类别「武功」/.test(fl.count) && fl.links.length > 0 && fl.links.every((h) => /skill\//.test(h)) && /k=/.test(fl.url), fl.count);
      await page.goto(base + 'wiki/search.html?q=' + encodeURIComponent('屠龙刀'));
      await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 15000 });
      const tld = await page.evaluate(() => ({
        first: document.querySelector('#sres li a')?.getAttribute('href') || '',
        text: document.getElementById('sres').innerText,
        mark: [...document.querySelectorAll('#sres mark')].map((m) => m.textContent).join('|'),
      }));
      check('wiki: static search ranks an exact entity title first and highlights the query at ' + width,
        /item\/d-tulong-obj-tulongdao\.html$/.test(tld.first) && tld.text.includes('屠龙刀') && tld.mark.includes('屠龙刀'), tld.first);
      await page.goto(base + 'wiki/search.html?q=' + encodeURIComponent('金花 张妈'));
      await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 15000 });
      const mt = await page.evaluate(() => ({
        hrefs: [...document.querySelectorAll('#sres li a')].map((a) => a.getAttribute('href') || ''),
        text: document.getElementById('sres').innerText,
      }));
      check('wiki: static full-text search finds story-line text with multi-term AND at ' + width,
        mt.hrefs.some((h) => h.startsWith('story/lines.html')) && mt.text.includes('金花'), mt.hrefs.slice(0, 4));
      const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check('wiki: search 2.0 static page fits ' + width + 'px without errors', ov <= 1 && errors.length === 0, { ov, errors });

      // 交互搜索：高亮、类别筛选常显并可点
      await page.goto(base + 'wiki/?g=zjmud#/search/' + encodeURIComponent('剑法'));
      await page.waitForSelector('main a.row', { timeout: 20000 });
      const is = await page.evaluate(() => ({
        marks: document.querySelectorAll('main a.row mark.shmark').length,
        chips: [...document.querySelectorAll('main .chips a')].map((a) => a.getAttribute('href') || ''),
        rows: document.querySelectorAll('main a.row').length,
      }));
      check('wiki: interactive search highlights matched words and shows kind chips at ' + width,
        is.marks > 0 && is.chips.some((h) => h.includes('?k=')) && is.rows > 0, is);
      const chip = page.locator('main .chips a[href*="?k="]').first();
      await chip.click();
      await page.waitForFunction(() => /[?&]k=/.test(decodeURIComponent(location.hash)) && document.querySelectorAll('main a.row').length > 0, null, { timeout: 10000 }).catch(() => {});
      const isf = await page.evaluate(() => ({
        hash: decodeURIComponent(location.hash),
        rows: document.querySelectorAll('main a.row').length,
        active: [...document.querySelectorAll('main .chips a.on')].map((a) => a.textContent),
      }));
      check('wiki: interactive search kind filter persists in the hash and narrows rows at ' + width,
        /[?&]k=/.test(isf.hash) && isf.rows > 0 && isf.active.length > 0 && errors.length === 0, { hash: isf.hash, rows: isf.rows, errors });
    } finally { await ctx.close(); }
  }
}
