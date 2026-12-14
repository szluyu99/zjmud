// 开放数据：机器可读的 schema.json + #/data 说明页 + 文档里的深链真的能打开。
export async function wikiDataChecks(browser, base, check) {
  const ctx = await browser.newContext({viewport: {width: 1280, height: 900}, serviceWorkers: 'block'});
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  try {
    await page.goto(base + 'wiki/?g=zjmud#/data');
    await page.waitForSelector('main h2', {timeout: 20000});
    await page.waitForFunction(() => /schema 版本/.test(document.querySelector('main')?.innerText || ''), null, {timeout: 15000}).catch(() => {});
    const txt = await page.textContent('main');
    check('wiki: the data page lists the sharded JSON files and their sizes',
      /zjmud\.skills\.json/.test(txt) && /zjmud\.rooms\.json/.test(txt) && /MB|KB/.test(txt), txt.slice(0, 160));
    check('wiki: the data page documents the stable fields for every entity',
      /字段只增不改/.test(txt) && /notify_fail 原文/.test(txt) && /与 f 一一对应的行号/.test(txt) && /第一条出处的「函数名/.test(txt));
    check('wiki: the data page explains deep links and gives an encoded-path example',
      /encodeURIComponent/.test(txt) && /#\/room\//.test(txt) && /#\/skill\/huashan-sword/.test(txt));
    check('wiki: the data page shows its schema version and update date',
      /schema 版本 v1/.test(txt) && /更新于 \d{4}-\d{2}-\d{2}/.test(txt));

    const schema = await page.evaluate(() => fetch('schema.json').then((r) => r.json()));
    check('wiki: schema.json is machine readable with games, files and entity fields',
      schema && schema.name === 'zjmud-wiki' && schema.version === 1 && schema.games.some((g) => g.id === 'zjmud') &&
      Object.keys(schema.files).length >= 10 && schema.entities.prompts.fields.g && schema.entities.rooms.fields.e,
      schema && {name: schema.name, version: schema.version, files: Object.keys(schema.files).length});

    const index = await page.evaluate(() => fetch('zjmud.index.json').then((r) => r.json()));
    check('wiki: the index file carries the same version date and counts',
      index && index.title === '书剑江湖' && /\d{4}-\d{2}-\d{2}/.test(index.made || '') && index.counts && index.counts.rooms > 3000, index && {title: index.title, made: index.made});

    // 文档里写的深链示例要真的能打开，不是摆样子。
    for (const [href, expect] of [
      ['#/skill/huashan-sword', '华山剑法'],
      ['#/npc/' + encodeURIComponent('/kungfu/class/wudang/zhang'), '张三丰'],
      ['#/item/' + encodeURIComponent('/clone/weapon/changjian'), '长剑'],
      ['#/room/' + encodeURIComponent('/d/city/kedian'), '客栈'],
      ['#/search/' + encodeURIComponent('独孤九剑'), '独孤九剑'],
    ]) {
      await page.evaluate((h) => { location.hash = h; }, href);
      await page.waitForTimeout(450);
      const t = await page.textContent('main');
      check('wiki: the documented deep link ' + decodeURIComponent(href) + ' opens its page', t.includes(expect) && !/载入失败|没有这个页面/.test(t), t.slice(0, 100));
    }

    await page.evaluate(() => { location.hash = '#/data'; });
    await page.waitForTimeout(350);
    check('wiki: the data page raises no errors', errors.length === 0, errors);
    for (const width of [320, 390]) {
      await page.setViewportSize({width, height: 844});
      await page.waitForTimeout(250);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check('wiki: the data page fits ' + width + 'px without horizontal scrolling', ov <= 1, ov);
    }
  } finally {
    await ctx.close();
  }
}
