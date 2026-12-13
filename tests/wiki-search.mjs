// search 指令：户外限定、每轮消耗、命中公式、按阅历分档的掉落表。
import fs from 'node:fs';

export async function wikiSearchChecks(browser, base, check) {
  const read = (file) => fs.readFileSync(new URL('../games/zjmud/mudlib/' + file, import.meta.url), 'utf8');
  const search = read('cmds/std/search.c');
  const explore = read('clone/quest/explore.c');
  const lastTable = (search.match(/else\s*\n\s*return \(\[([\s\S]*?)\]\);/g) || []).pop() || '';
  check('wiki: search only works outdoors and no_search="all" refuses entirely',
    /outdoors"\)\)\s*return \(\[ \]\)/.test(search) &&
    /query\("no_search"\) == "all"[\s\S]{0,60}这地方看来找不出什么东西/.test(search));
  check('wiki: each search tick costs 25 qi and 25 jing and stops below 30',
    /receive_damage\("qi", 25\)[\s\S]{0,80}receive_damage\("jing", 25\)/.test(search) &&
    /query\("qi"\) < 30[\s\S]{0,80}query\("jing"\) < 30/.test(search));
  check('wiki: search runs at most 7 ticks and hits with (sum+7)/(sum+100), sum capped at 30',
    /pending\/searching", 1\) > 6/.test(search) && /if \(sum > 30\) sum = 30/.test(search) &&
    /random\(sum \+ 100\) < 93/.test(search) && /been\/searched", 15\)/.test(search));
  check('wiki: the 10000-score table drops all coins and medicine',
    /"\/clone\/weapon\/changjian" : 8000/.test(lastTable) && !/money\//.test(lastTable) && !/jinchuang/.test(lastTable));
  check('wiki: an explore quest hides money, adds its target and lowers the searched counter',
    /"\/clone\/money\/coin" : 0,\s*[\s\S]{0,80}"\/clone\/money\/silver" : 0/.test(explore) &&
    /search_objects", \(\[ \(: search_qob :\) : 10000 \]\)/.test(explore) &&
    /been\/searched", -150\)/.test(explore));

  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({viewport: {width, height: 844}, serviceWorkers: 'block'});
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/?g=zjmud#/money');
      await page.waitForSelector('main h2', {timeout: 15000});
      const text = await page.locator('main').innerText();
      check('wiki: money page documents search costs, odds and score tiers at ' + width,
        text.includes('野外搜索') && text.includes('7 轮') && text.includes('28.5%') &&
        text.includes('10000+') && text.includes('25 气血'));
      check('wiki: money page has no page errors or horizontal overflow at ' + width,
        errors.length === 0 && await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth <= 1), errors);
      await page.goto(base + 'wiki/?g=zjmud#/errors');
      await page.waitForSelector('#errors-body tr[data-s]', {timeout: 15000});
      const errText = await page.locator('#errors-body').innerText();
      check('wiki: errors page carries the search prompts at ' + width,
        ['这地方看来找不出什么东西...', '一边打架一边找东西？只有你才想得出来！',
          '找了半天，你还是一无所获，只好先放弃了。', '你实在太疲倦了，只好放弃了寻找。'].every((s) => errText.includes(s)));
    } finally { await ctx.close(); }
  }
}
