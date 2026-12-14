// 正文用字：默认简体，页脚可切繁体；字表按需加载，选择能记住。
export async function wikiHanChecks(browser, base, check) {
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({viewport: {width, height: 844}, serviceWorkers: 'block'});
    const page = await ctx.newPage(), errors = [], requests = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('request', (r) => { if (r.url().includes('s2t.json')) requests.push(r.url()); });
    try {
      await page.goto(base + 'wiki/?g=zjmud#/room/' + encodeURIComponent('/d/beijing/tiantan'));
      await page.waitForSelector('main h2', {timeout: 20000});
      await page.waitForTimeout(350);
      const before = await page.textContent('main');
      check('wiki: room text is simplified by default at ' + width, before.includes('天坛') && !before.includes('天壇'));
      check('wiki: the character map is not downloaded until asked at ' + width, requests.length === 0, requests.length);
      check('wiki: the footer offers a body-text switch at ' + width,
        (await page.textContent('#han-toggle')) === '简体' && (await page.getAttribute('#han-toggle', 'aria-pressed')) === 'false');
      await page.click('#han-toggle');
      await page.waitForTimeout(600);
      const after = await page.textContent('main');
      check('wiki: switching to traditional converts the body text at ' + width,
        after.includes('天壇') && !after.includes('天坛') && requests.length > 0, {requests: requests.length});
      check('wiki: the switch remembers traditional at ' + width,
        (await page.textContent('#han-toggle')) === '繁体' && (await page.evaluate(() => localStorage.getItem('wiki-han'))) === 'trad');
      await page.reload();
      await page.waitForSelector('main h2', {timeout: 20000});
      await page.waitForTimeout(700);
      check('wiki: the saved traditional preference survives reload at ' + width,
        (await page.textContent('main')).includes('天壇') && (await page.textContent('#han-toggle')) === '繁体');
      await page.click('#han-toggle');
      await page.waitForTimeout(400);
      const back = await page.textContent('main');
      check('wiki: switching back restores the simplified text at ' + width,
        back.includes('天坛') && !back.includes('天壇') && (await page.textContent('#han-toggle')) === '简体');
      const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check('wiki: the character switch raises no errors and fits ' + width + 'px',
        errors.length === 0 && ov <= 1, {errors, ov});
    } finally { await ctx.close(); }
  }
}
