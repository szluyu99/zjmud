// 结义／婚配的「答应」分支：提议人离开或倒下时，回应方看到的提示要写进页面。
import fs from 'node:fs';

export async function wikiSocialChecks(browser, base, check) {
  const read = (file) => fs.readFileSync(new URL('../games/zjmud/mudlib/' + file, import.meta.url), 'utf8');
  const swear = read('cmds/usr/swear.c');
  const engage = read('cmds/usr/engage.c');
  for (const [name, src] of [['swear', swear], ['engage', engage]]) {
    check('wiki: ' + name + ' answering checks the proposer is still in the room and alive',
      /environment\(ob\) != environment\(me\)\)[\s\S]{0,80}可惜啊，人家已经不在这儿了/.test(src) &&
      /! living\(ob\)\)[\s\S]{0,80}人家现在听不到你说的话/.test(src));
  }

  for (const width of [390, 1280]) {
    for (const [kind, title] of [['swear', '结义'], ['marry', '婚配']]) {
      const ctx = await browser.newContext({viewport: {width, height: 844}, serviceWorkers: 'block'});
      const page = await ctx.newPage(), errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      try {
        await page.goto(base + 'wiki/?g=zjmud#/' + kind);
        await page.waitForSelector('main h2', {timeout: 15000});
        const text = await page.locator('main').innerText();
        check('wiki: ' + title + ' page explains answering after the proposer left or fell at ' + width,
          text.includes('可惜啊，人家已经不在这儿了') && text.includes('人家现在听不到你说的话') && /重新(提议|求婚)/.test(text));
        check('wiki: ' + title + ' page has no page errors or horizontal overflow at ' + width,
          errors.length === 0 && await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth <= 1), errors);
      } finally { await ctx.close(); }
    }
  }
}
