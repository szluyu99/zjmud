// 搜索命中后的页内定位：结果链接带关键词，进页自动滚到命中处并高亮；帮助原文里有页内查找小条。
export async function wikiSearchHitChecks(browser, base, check) {
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({viewport: {width, height: 844}, serviceWorkers: 'block'});
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      // 1) 帮助原文的命中：链接带 ?h=，进页高亮并出现查找条
      await page.goto(base + 'wiki/?g=zjmud#/search/' + encodeURIComponent('感谢 doing'));
      await page.waitForSelector('main .hit a[href*="/help/faq"]', {timeout: 20000});
      const helpHref = await page.evaluate(() => {
        const a = [...document.querySelectorAll('main .hit a')].find((x) => (x.getAttribute('href') || '').includes('/help/faq'));
        return a ? a.getAttribute('href') : '';
      });
      check('wiki: a help text hit link carries the query for in-page locate at ' + width,
        helpHref.includes('?h=') && helpHref.includes(encodeURIComponent('感谢 doing')), helpHref);
      if (helpHref) {
        await page.evaluate((h) => { location.hash = h; }, helpHref);
        await page.waitForSelector('#findbar', {timeout: 20000});
        await page.waitForSelector('main mark.hitmark', {timeout: 20000});
        const r = await page.evaluate(() => ({
          marks: document.querySelectorAll('mark.hitmark').length,
          cur: document.querySelectorAll('mark.hitmark.cur').length,
          bar: document.getElementById('findbar')?.innerText || '',
          preHit: !!document.querySelector('pre.helptext mark.hitmark'),
          top: document.querySelector('mark.hitmark.cur')?.getBoundingClientRect().top ?? -1,
          vh: window.innerHeight,
        }));
        check('wiki: opening a help text hit highlights matches and scrolls to the first one at ' + width,
          r.marks >= 1 && r.cur === 1 && /文中命中/.test(r.bar) && r.preHit && r.top >= -20 && r.top <= r.vh, r);
      }

      // 2) 帮助页内的查找小条：输入 → 多处高亮 → 下一处 / 上一处 / 清除
      await page.goto(base + 'wiki/?g=zjmud#/help/faq');
      await page.waitForSelector('#help-find', {timeout: 20000});
      await page.fill('#help-find', '帮助');
      await page.click('#help-find-btn');
      await page.waitForSelector('#findbar', {timeout: 10000});
      await page.waitForSelector('main mark.hitmark.cur', {timeout: 10000});
      const a = await page.evaluate(() => ({
        n: document.querySelectorAll('mark.hitmark').length,
        cur: [...document.querySelectorAll('mark.hitmark')].indexOf(document.querySelector('mark.hitmark.cur')),
      }));
      check('wiki: the help page find box highlights every occurrence at ' + width, a.n > 1, a);
      await page.click('#findbar [data-find="next"]');
      await page.waitForTimeout(120);
      const b = await page.evaluate(() => ({
        cur: [...document.querySelectorAll('mark.hitmark')].indexOf(document.querySelector('mark.hitmark.cur')),
        scrolled: window.scrollY,
      }));
      check('wiki: next in the find bar moves to the following match at ' + width, b.cur === (a.cur + 1) % a.n, {a, b});
      await page.click('#findbar [data-find="prev"]');
      await page.waitForTimeout(120);
      const c = await page.evaluate(() => [...document.querySelectorAll('mark.hitmark')].indexOf(document.querySelector('mark.hitmark.cur')));
      check('wiki: prev in the find bar goes back at ' + width, c === a.cur, {a, c});
      await page.click('#findbar [data-find="close"]');
      await page.waitForTimeout(120);
      const d = await page.evaluate(() => ({bar: !!document.getElementById('findbar'), marks: document.querySelectorAll('mark.hitmark').length}));
      check('wiki: closing the find bar restores the text at ' + width, !d.bar && d.marks === 0, d);
      const ovH = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check('wiki: the help page with the find box fits ' + width + 'px', ovH <= 1, ovH);

      // 3) 提示原文命中：进提示索引时高亮查询词
      await page.goto(base + 'wiki/?g=zjmud#/search/' + encodeURIComponent('你使用的武器不对'));
      await page.waitForSelector('main a[href^="#/prompts?q="]', {timeout: 20000});
      const promptHref = await page.evaluate(() => {
        const a = [...document.querySelectorAll('main a[href^="#/prompts?q="]')].find((x) => x.textContent.includes('你使用的武器不对'));
        return a ? a.getAttribute('href') : '';
      });
      check('wiki: a prompt hit link carries the highlight term at ' + width, promptHref.includes('&h='), promptHref);
      if (promptHref) {
        await page.evaluate((h) => { location.hash = h; }, promptHref);
        await page.waitForSelector('#prompts-body tr[data-s] mark.hitmark', {timeout: 20000});
        const pr = await page.evaluate(() => ({
          marks: document.querySelectorAll('#prompts-body mark.hitmark').length,
          bar: document.getElementById('findbar')?.innerText || '',
          q: document.getElementById('prompts-q')?.value || '',
          count: document.getElementById('prompts-count')?.textContent || '',
        }));
        check('wiki: a prompt index hit highlights the matched prompt at ' + width,
          pr.marks >= 1 && /文中命中/.test(pr.bar) && pr.q === '你使用的武器不对。' && Number(pr.count) >= 1, pr);
      }

      // 4) 房间/人物/物品原文命中：进详情页也带 ?h= 并高亮
      await page.goto(base + 'wiki/?g=zjmud#/search/' + encodeURIComponent('屠龙'));
      await page.waitForSelector('main .hit a[href*="?h="]', {timeout: 20000});
      const textHref = await page.evaluate(() => {
        const a = [...document.querySelectorAll('main .hit a[href*="?h="]')].find((x) => !(x.getAttribute('href') || '').includes('/help/'));
        return a ? a.getAttribute('href') : '';
      });
      check('wiki: an entity text hit link carries the highlight term at ' + width, !!textHref && /\?h=/.test(textHref), textHref);
      if (textHref) {
        await page.evaluate((h) => { location.hash = h; }, textHref);
        await page.waitForSelector('#findbar', {timeout: 20000});
        await page.waitForSelector('main mark.hitmark', {timeout: 20000});
        const er = await page.evaluate(() => ({
          marks: document.querySelectorAll('mark.hitmark').length,
          cur: document.querySelectorAll('mark.hitmark.cur').length,
          head: document.querySelector('main h2')?.textContent || '',
        }));
        check('wiki: an entity page opens with the hit highlighted at ' + width,
          er.marks >= 1 && er.cur === 1 && !!er.head, er);
      }
      check('wiki: search hit pages raise no page errors at ' + width, errors.length === 0, errors);
    } finally { await ctx.close(); }
  }
}
