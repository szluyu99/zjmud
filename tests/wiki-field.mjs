export async function fieldChecks(browser, base, check) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const p = await ctx.newPage(),
      errors = [];
    p.setDefaultTimeout(15000);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const open = async (slug) => {
      await p.goto(base + 'wiki/archive/' + slug + '.html');
      await p.waitForFunction(() => !document.querySelector('.field') || document.querySelector('.field button'));
      check(
        'archive mobile width ' + slug,
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      );
    };
    await open('field');
    check('archive navigation', (await p.locator('.folio a').count()) >= 20);
    await open('field-trad');
    check('traditional edition', (await p.locator('a[href*="walk-trad.html"]').count()) > 0);
    await open('walk');
    const command = async (text) => {
      const input = p.locator('.field form input');
      await input.fill(text);
      await input.press('Enter');
    };
    await command('look 李阿婆');
    check('inspect local character', (await p.locator('.field .old-screen a').count()) > 0);
    await command('north');
    check('walk north', (await p.locator('.field h2').innerText()).includes('北大街'));
    await command('south');
    await command('enter dong');
    check('walk through hollow tree', (await p.locator('.field h2').innerText()).includes('树洞内部'));
    await p.locator('.field summary').click();
    await p.getByLabel('季节', { exact: true }).selectOption('冬');
    check('season', (await p.locator('.field').innerText()).includes('冬 ·'));
    await open('journal');
    check('remembered route', (await p.locator('.ribbon a').count()) === 4);
    const download = p.waitForEvent('download');
    await p.getByText('导出游记', { exact: true }).click();
    check('journal download', (await download).suggestedFilename() === '江湖游记.txt');
    await open('riddles');
    for (let i = 0; i < 5; i++) {
      await p.locator('.field select').selectOption(String(i));
      await p.locator('.field .answers button').first().click();
      check('quiz evidence ' + i, (await p.locator('.field a').count()) > 0);
    }
    await open('arena');
    await p.getByText('下一招', { exact: true }).click();
    check('arena first move', (await p.locator('.field p').count()) === 1);
    await open('devices');
    await p.getByText('符合机关条件', { exact: true }).click();
    check('mechanism', (await p.locator('.field').innerText()).includes('密室入口出现'));
    await open('arsenal');
    await p.getByText('下一页', { exact: true }).click();
    check('folio pagination', (await p.locator('.folio-bar small').innerText()).includes('第 2 页'));
    await open('volumes');
    const books = await p.locator('a[download]').evaluateAll((links) => links.map((l) => l.href));
    check(
      'four standalone volumes',
      books.length === 4 &&
        (await Promise.all(books.map(async (u) => (await ctx.request.get(u)).ok()))).every(Boolean),
    );
    await p.goto(base + 'wiki/?g=zjmud#/search/' + encodeURIComponent('六城地方志'));
    await p.waitForSelector('main a[href="archive/towns.html"]');
    check(
      'archive results in regular search',
      !(await p.locator('main').innerText()).includes('没有找到「六城地方志」'),
    );
    check('no archive errors', !errors.length, errors);
  } finally {
    await ctx.close();
  }
}
