// 路线规划：文字步骤之外，把路线画在全景图坐标上。
export async function wikiRouteMapChecks(browser, base, check) {
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({viewport: {width, height: 844}, serviceWorkers: 'block'});
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/?g=zjmud#/route?from=' + encodeURIComponent('/d/city/guangchang') + '&to=' + encodeURIComponent('/d/city/kedian'));
      await page.waitForSelector('main h2', {timeout: 20000});
      await page.waitForSelector('.routemap svg', {timeout: 20000}).catch(() => {});
      await page.waitForTimeout(300);
      const one = await page.evaluate(() => {
        const m = document.querySelector('.routemap');
        if (!m) return null;
        return {
          maps: document.querySelectorAll('.routemap').length,
          dots: m.querySelectorAll('.dot').length,
          points: (m.querySelector('polyline.path')?.getAttribute('points') || '').trim().split(/\s+/).length,
          roomLinks: m.querySelectorAll('a[href^="#/room/"]').length,
          steps: document.querySelectorAll('ol.route li').length,
        };
      });
      check('wiki: a same-region route draws one map matching its steps at ' + width,
        !!one && one.maps === 1 && one.dots >= 2 && one.points === one.dots && one.roomLinks === one.dots && one.steps > 1, one);
      await page.goto(base + 'wiki/?g=zjmud#/route?from=' + encodeURIComponent('/d/huashan/qunxianguan') + '&to=' + encodeURIComponent('/d/city/kedian'));
      await page.waitForSelector('main h2', {timeout: 20000});
      await page.waitForSelector('.routemap svg', {timeout: 20000}).catch(() => {});
      await page.waitForTimeout(500);
      const multi = await page.evaluate(() => ({maps: document.querySelectorAll('.routemap').length, titles: [...document.querySelectorAll('.routetitle')].map((x) => x.innerText)}));
      check('wiki: a cross-region route is split into one map per region at ' + width,
        multi.maps >= 2 && multi.titles.every((t) => /第 \d+–\d+ 步/.test(t)), multi);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check('wiki: route maps fit ' + width + 'px without errors', ov <= 1 && errors.length === 0, {ov, errors});
    } finally { await ctx.close(); }
  }
}
