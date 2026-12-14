// 常见问题补的「怎么办」条目要能搜到，并链到对应专题页。
import fs from 'node:fs';

export async function wikiFaqChecks(browser, base, check) {
  const read = (file) => fs.readFileSync(new URL('../games/zjmud/mudlib/' + file, import.meta.url), 'utf8');
  const apprentice = read('cmds/skill/apprentice.c');
  const bank = read('d/city/npc/qian.c');
  check('wiki: apprentice accepts an object id as the command argument',
    /指令格式：apprentice \| bai \[cancel\]\|<对象>/.test(apprentice) && /present\(arg, environment\(me\)\)/.test(apprentice));
  check('wiki: the city banker registers cun and qu for deposit and withdraw',
    /add_action\("do_deposit", "cun"\)/.test(bank) && /add_action\("do_withdraw", "qu"\)/.test(bank));

  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({viewport: {width, height: 844}, serviceWorkers: 'block'});
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/?g=zjmud#/faq');
      await page.waitForSelector('#faq-body tr[data-s]', {timeout: 15000});
      const text = await page.locator('main').innerText();
      const wanted = ['怎么拜师、入门派？', '钱怎么存、怎么取？', '死了会掉什么？', '去别的城市怎么最快？',
        '怎么涨内力上限？', '读书前要先会什么？', '新手怎么赚钱？', '被通缉了怎么办？',
        '六脉神剑谱、九阴真经怎么突然没了？'];
      check('wiki: FAQ carries the how-to entries at ' + width, wanted.every((s) => text.includes(s)), wanted.filter((s) => !text.includes(s)));
      check('wiki: FAQ how-to entries link to their topic pages at ' + width,
        await page.evaluate(() => ['#/school', '#/services', '#/death', '#/fly', '#/train', '#/books', '#/money', '#/penalty', '#/myth'].every((h) => !!document.querySelector('main a[href="' + h + '"]'))));
      for (const [q, expect] of [['拜师', '怎么拜师'], ['存钱', '钱怎么存'], ['掉什么', '死了会掉什么'], ['城市', '去别的城市'],
        ['内力上限', '怎么涨内力上限'], ['识字', '读书前要先会'], ['赚钱', '新手怎么赚钱'], ['通缉', '被通缉了怎么办'],
        ['突然没了', '怎么突然没了'], ['18:00', '每天 18:00']]) {
        await page.fill('#faq-q', q);
        await page.waitForTimeout(120);
        const rows = await page.evaluate(() => [...document.querySelectorAll('#faq-body tr[data-s]')].filter((tr) => !tr.hidden).map((tr) => tr.innerText));
        check('wiki: FAQ search 「' + q + '」 finds the how-to at ' + width, rows.some((r) => r.includes(expect)), rows.length);
      }
      await page.fill('#faq-q', '');
      await page.waitForTimeout(120);
      check('wiki: clearing the FAQ search restores all rows at ' + width,
        Number(await page.locator('#faq-count').innerText()) === await page.locator('#faq-body tr[data-s]').count());
      check('wiki: FAQ has no page errors or horizontal overflow at ' + width,
        errors.length === 0 && await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth <= 1), errors);
    } finally { await ctx.close(); }
  }
}
