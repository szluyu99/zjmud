// 「提示原文索引」：构建时从 notify_fail 抽出全部中文原文，可按原文或文件筛。
import fs from 'node:fs';

export async function wikiPromptsChecks(browser, base, check) {
  const read = (file) => fs.readFileSync(new URL('../games/zjmud/mudlib/' + file, import.meta.url), 'utf8');
  const search = read('cmds/std/search.c');
  check('wiki: the prompt index is generated from real notify_fail strings',
    /这地方看来找不出什么东西/.test(search));

  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({viewport: {width, height: 844}, serviceWorkers: 'block'});
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/?g=zjmud#/prompts');
      await page.waitForSelector('#prompts-body tr[data-s]', {timeout: 30000});
      const total = Number(await page.locator('#prompts-count').innerText());
      const firstRows = await page.locator('#prompts-body tr[data-s]').count();
      check('wiki: prompt index counts thousands of distinct prompts but renders one chunk at ' + width,
        total > 4000 && firstRows > 50 && firstRows < 300, {total, firstRows});
      check('wiki: prompt index count matches its own total at ' + width, total === 4642);
      const moreBtn = page.locator('#prompts-more-wrap button');
      if (await moreBtn.isVisible()) {
        await moreBtn.click();
        await page.waitForTimeout(150);
        const grown = await page.locator('#prompts-body tr[data-s]').count();
        check('wiki: prompt index can load the next chunk on demand at ' + width, grown > firstRows, {firstRows, grown});
      } else {
        check('wiki: prompt index can load the next chunk on demand at ' + width, false, 'more button missing');
      }
      await page.goto(base + 'wiki/?g=zjmud#/prompts?q=' + encodeURIComponent('你想假装谁'));
      await page.waitForSelector('#prompts-body tr[data-s]', {timeout: 30000});
      check('wiki: a prompt deep link pre-fills the filter at ' + width,
        (await page.inputValue('#prompts-q')) === '你想假装谁' && Number(await page.locator('#prompts-count').innerText()) === 1);
      await page.goto(base + 'wiki/?g=zjmud#/prompts');
      await page.waitForSelector('#prompts-body tr[data-s]', {timeout: 30000});
      for (const [q, expect] of [['降龙十八掌', '降龙十八掌'], ['没有这个人', '没有这个人'], ['/cmds/std/search', '/cmds/std/search'], ['你必须在注册以后', '你必须在注册以后'], ['你还没武器胚子呢', '你还没武器胚子呢']]) {
        await page.fill('#prompts-q', q);
        await page.waitForTimeout(150);
        const rows = await page.evaluate(() => [...document.querySelectorAll('#prompts-body tr[data-s]')].filter((tr) => !tr.hidden).map((tr) => tr.innerText));
        check('wiki: prompt index filters by 「' + q + '」 at ' + width, rows.length > 0 && rows.some((r) => r.includes(expect)), rows.length);
        check('wiki: every visible prompt row matches 「' + q + '」 at ' + width, rows.every((r) => r.includes(q)));
      }
      await page.fill('#prompts-q', '');
      await page.waitForTimeout(150);
      check('wiki: clearing the prompt filter restores the full count at ' + width,
        Number(await page.locator('#prompts-count').innerText()) === total);
      await page.click('#prompts-chips a[data-q="/kungfu/"]');
      await page.waitForTimeout(150);
      const kungfuRows = await page.evaluate(() => [...document.querySelectorAll('#prompts-body tr[data-s]')].filter((tr) => !tr.hidden).map((tr) => tr.innerText));
      check('wiki: prompt index chips narrow to one source area at ' + width,
        Number(await page.locator('#prompts-count').innerText()) > 2000 && kungfuRows.length > 0 && kungfuRows.every((r) => r.includes('/kungfu/')), {count: await page.locator('#prompts-count').innerText(), rows: kungfuRows.length});
      check('wiki: prompt index marks the active source chip at ' + width,
        await page.evaluate(() => document.querySelector('#prompts-chips a[data-q="/kungfu/"]').classList.contains('on')));
      await page.click('#prompts-chips a[data-q=""]');
      await page.waitForTimeout(150);
      check('wiki: prompt index 全部 chip restores every row at ' + width,
        Number(await page.locator('#prompts-count').innerText()) === total);
      check('wiki: prompt index explains that source-chip counts overlap at ' + width,
        (await page.locator('main').innerText()).includes('各项相加会大于总数'));
      // 出处文件能对上百科条目时，后面要附页面链接。
      for (const [q, href] of [['练降龙十八掌必须空手', '#/skill/'], ['你要将什么东西放进哪里', '#/cmd/put'], ['你想假装谁', '#/item/']]) {
        await page.fill('#prompts-q', q);
        await page.waitForTimeout(150);
        const html = await page.evaluate(() => {
          const tr = [...document.querySelectorAll('#prompts-body tr[data-s]')].find((x) => !x.hidden);
          return tr ? tr.innerHTML : '';
        });
        check('wiki: prompt source links to its wiki entry for 「' + q + '」 at ' + width, html.includes(q) && html.includes(href), href);
      }
      // 出处要能直达源码行，并标出所在函数和 if 守卫。
      await page.fill('#prompts-q', '你想假装谁');
      await page.waitForTimeout(150);
      const masked = await page.evaluate(() => {
        const tr = [...document.querySelectorAll('#prompts-body tr[data-s]')].find((x) => !x.hidden);
        return tr ? {html: tr.innerHTML, text: tr.innerText} : null;
      });
      check('wiki: prompt source deep-links to the exact source line at ' + width,
        !!masked && /\/clone\/misc\/mask\.c#L33/.test(masked.html), masked && masked.html.slice(0, 220));
      check('wiki: prompt row names the enclosing function and if guard at ' + width,
        !!masked && masked.text.includes('do_pretend') && masked.text.includes('! arg'), masked && masked.text);
      await page.fill('#prompts-q', '');
      await page.waitForTimeout(150);
      check('wiki: prompt index has no page errors or horizontal overflow at ' + width,
        errors.length === 0 && await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth <= 1), errors);
      for (const h of ['#/errors', '#/quick']) {
        await page.goto(base + 'wiki/?g=zjmud' + h);
        await page.waitForSelector('main h2', {timeout: 15000});
        check('wiki: ' + h + ' links to the full prompt index at ' + width,
          await page.evaluate(() => !!document.querySelector('main a[href="#/prompts"]')));
      }
      await page.goto(base + 'wiki/?g=zjmud#/cmd/put');
      await page.waitForSelector('main h2', {timeout: 15000});
      const putText = await page.locator('main').innerText();
      check('wiki: command detail lists prompts from its own source at ' + width,
        putText.includes('这个命令的提示原文') && putText.includes('命令已被屏蔽') && putText.includes('你要将什么东西放进哪里'));
      await page.goto(base + 'wiki/?g=zjmud#/skill/lonely-sword');
      await page.waitForSelector('main h2', {timeout: 15000});
      const skText = await page.locator('main').innerText();
      check('wiki: skill page lists prompts from its own source files at ' + width,
        skText.includes('这门功夫的提示原文') && skText.includes('独孤九剑只能对战斗中的对手使用'));
      await page.goto(base + 'wiki/?g=zjmud#/room//d/city/kedian');
      await page.waitForSelector('main h2', {timeout: 15000});
      const roomText = await page.locator('main').innerText();
      check('wiki: room page lists prompts from its own source file at ' + width,
        roomText.includes('这间房的提示原文') && roomText.includes('想白住啊'));
      await page.goto(base + 'wiki/?g=zjmud#/item//clone/misc/mask');
      await page.waitForSelector('main h2', {timeout: 15000});
      const itemText = await page.locator('main').innerText();
      check('wiki: item page lists prompts from its own source file at ' + width,
        itemText.includes('这件东西的提示原文') && itemText.includes('你想假装谁'));
      await page.goto(base + 'wiki/?g=zjmud#/npc//adm/npc/ganjiang');
      await page.waitForSelector('main h2', {timeout: 15000});
      const npcText = await page.locator('main').innerText();
      check('wiki: npc page lists prompts from its own source file at ' + width,
        npcText.includes('这个人的提示原文') && npcText.includes('你还没武器胚子呢'));
    } finally { await ctx.close(); }
  }
}
