// 搜索框：源码提示原文进搜索结果、最近搜过、上下键选结果。
export async function wikiSearchBoxChecks(browser, base, check) {
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({viewport: {width, height: 844}, serviceWorkers: 'block'});
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      // 这句话只出现在源码提示里，普通条目里没有。
      await page.goto(base + 'wiki/?g=zjmud#/search/' + encodeURIComponent('你使用的武器不对'));
      await page.waitForSelector('main h2', {timeout: 20000});
      await page.waitForFunction(() => /提示原文里提到/.test(document.querySelector('main')?.innerText || ''), null, {timeout: 15000}).catch(() => {});
      const t = await page.locator('main').innerText();
      check('wiki: global search groups matching source prompts at ' + width,
        t.includes('提示原文里提到') && t.includes('你使用的武器不对'), t.slice(0, 160));
      const link = await page.evaluate(() => {
        const a = [...document.querySelectorAll('main a[href^="#/prompts?q="]')].find((x) => x.textContent.includes('你使用的武器不对'));
        return a ? a.getAttribute('href') : '';
      });
      check('wiki: a prompt search hit links to the filtered prompt index at ' + width, !!link, link);
      if (link) {
        await page.evaluate((h) => { location.hash = h; }, link);
        await page.waitForSelector('#prompts-body tr[data-s]', {timeout: 20000});
        check('wiki: the prompt hit opens the index already filtered at ' + width,
          (await page.inputValue('#prompts-q')) === '你使用的武器不对。' && Number(await page.locator('#prompts-count').innerText()) >= 1 &&
          (await page.locator('#prompts-body').innerText()).includes('你使用的武器不对'));
      }

      // 最近搜过：先搜一个词，再搜另一个，前一个要留在列表里。
      await page.goto(base + 'wiki/?g=zjmud#/search/' + encodeURIComponent('独孤'));
      await page.waitForSelector('main h2', {timeout: 20000});
      await page.goto(base + 'wiki/?g=zjmud#/search/' + encodeURIComponent('没有这个人'));
      await page.waitForSelector('main h2', {timeout: 20000});
      const recent = await page.evaluate(() => [...document.querySelectorAll('.recent a')].map((a) => a.textContent));
      check('wiki: the search page remembers recent queries at ' + width,
        recent.includes('独孤') && !recent.includes('没有这个人'), recent);
      if (recent.includes('独孤')) {
        await page.click('.recent a:has-text("独孤")');
        await page.waitForTimeout(400);
        const hash = await page.evaluate(() => decodeURIComponent(location.hash));
        check('wiki: clicking a recent query runs it again at ' + width, hash.includes('独孤') || (await page.inputValue('#q')) === '独孤', hash);
      }

      // 上下键：在搜索框按 ↓ 要落到结果链接上。
      await page.goto(base + 'wiki/?g=zjmud#/search/' + encodeURIComponent('独孤'));
      await page.waitForSelector('main a.row', {timeout: 20000});
      await page.focus('#q');
      await page.keyboard.press('ArrowDown');
      const focused = await page.evaluate(() => ({tag: document.activeElement?.tagName, href: document.activeElement?.getAttribute('href') || ''}));
      check('wiki: arrow down from the search box focuses a result at ' + width,
        focused.tag === 'A' && /^#\//.test(focused.href), focused);
      await page.keyboard.press('ArrowDown');
      const second = await page.evaluate(() => document.activeElement?.getAttribute('href') || '');
      check('wiki: arrow down keeps moving through results at ' + width, second && second !== focused.href, second);
      check('wiki: search box interactions raise no page errors at ' + width, errors.length === 0, errors);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check('wiki: search box pages fit ' + width + 'px', ov <= 1, ov);
    } finally { await ctx.close(); }
  }
}
