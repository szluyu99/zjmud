// 师承关系图：门派 → 师父与武功的二分图，节点可拖动、可点开。
export async function wikiGraphChecks(browser, base, check) {
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({viewport: {width, height: 844}, serviceWorkers: 'block'});
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/?g=zjmud#/graph');
      await page.waitForSelector('main h2', {timeout: 20000});
      await page.waitForTimeout(300);
      const idx = await page.evaluate(() => ({
        rows: document.querySelectorAll('main tbody tr').length,
        link: !!document.querySelector('a[href="#/graph/' + encodeURIComponent('华山派') + '"]'),
      }));
      check('wiki: the teacher graph index lists schools at ' + width, idx.rows > 20 && idx.link, idx);

      await page.goto(base + 'wiki/?g=zjmud#/graph/' + encodeURIComponent('华山派'));
      await page.waitForSelector('#sgraph .gnode', {timeout: 20000});
      await page.waitForTimeout(300);
      const g = await page.evaluate(() => ({
        npc: document.querySelectorAll('#sgraph .gnode.npc').length,
        skill: document.querySelectorAll('#sgraph .gnode.skill').length,
        edges: document.querySelectorAll('#sgraph .gedge').length,
        roomLinks: document.querySelectorAll('#sgraph .gnode[data-href^="#/npc/"]').length,
      }));
      check('wiki: a school graph draws its teachers, skills and edges at ' + width,
        g.npc >= 10 && g.skill >= 5 && g.edges >= g.npc && g.roomLinks === g.npc, g);

      const node = page.locator('#sgraph .gnode').first();
      const before = await node.getAttribute('transform');
      const box = await node.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 36, box.y + box.height / 2 + 24, {steps: 6});
      await page.mouse.up();
      await page.waitForTimeout(200);
      const after = await node.getAttribute('transform');
      const line = await page.evaluate(() => {
        const l = document.querySelector('#sgraph .gedge');
        return l ? [l.getAttribute('x1'), l.getAttribute('y1')] : null;
      });
      check('wiki: dragging a graph node moves it and its edges at ' + width, before !== after && !!line, {before, after, line});

      const target = page.locator('#sgraph .gnode.npc').nth(1);
      const tb = await target.boundingBox();
      await page.mouse.click(tb.x + tb.width / 2, tb.y + tb.height / 2);
      await page.waitForTimeout(500);
      const hash = await page.evaluate(() => location.hash);
      check('wiki: clicking a graph node opens the NPC page at ' + width, hash.startsWith('#/npc/'), hash);

      const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check('wiki: the graph page fits ' + width + 'px without page overflow or errors',
        ov <= 1 && errors.length === 0, {ov, errors});
    } finally { await ctx.close(); }
  }
}
