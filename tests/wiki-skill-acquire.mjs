// 62 门没有师父／秘籍的武功：逐条核对表进入数据、交互页、静态页和攻略文章。
import fs from 'node:fs';
import path from 'node:path';

export async function wikiSkillAcquireChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();
  const R = (f) => { try { return fs.readFileSync(new URL('../games/zjmud/mudlib/' + f, import.meta.url), 'utf8'); } catch (e) { return ''; } };

  const meta = await (await get('wiki/zjmud.meta.json')).json();
  const acq = meta.skillAcquire || {};
  const gapIds = meta.gap.skills.list.map((x) => x.id);
  const ids = Object.keys(acq);
  check('wiki: the acquisition table covers exactly the 62 skills without teaching or books',
    gapIds.length === 62 && ids.length === 62 && gapIds.every((id) => acq[id] && acq[id].detail && acq[id].files && acq[id].files.length),
    {gap: gapIds.length, table: ids.length, missing: gapIds.filter((id) => !acq[id])});
  const cats = { obtainable: 0, quest: 0, none: 0 };
  for (const id of gapIds) cats[acq[id]?.cat] = (cats[acq[id]?.cat] || 0) + 1;
  check('wiki: the 62 skills are split into 16 obtainable, 5 quest-only and 41 without a player entry',
    cats.obtainable === 16 && cats.quest === 5 && cats.none === 41, cats);
  check('wiki: every cited evidence file exists in the game source',
    ids.every((id) => acq[id].files.every((f) => fs.existsSync(new URL('../games/zjmud/mudlib/' + f, import.meta.url)))), true);

  // 关键结论和源码对得上
  const learn = R('cmds/skill/learn.c'), luban = R('adm/npc/luban.c'), dubi = R('d/beijing/npc/dubi.c');
  const zhenjing = R('d/tulong/obj/zhenjing.c'), shiroom = R('d/xiakedao/shiroom.h'), sixBook = R('clone/book/six_book.c');
  check('wiki: source backs the verified routes for 鲁班、独臂神尼、九阴真经、侠客岛石室和六脉神剑谱',
    /recognize_apprentice\(object me\)[\s\S]*?return 1;\s*\}/.test(luban) &&
    /can_learn\/dubi\/shenxing-baibian/.test(dubi) && /if \(! present\("la ma"\)\)/.test(dubi) &&
    /huanyinbu/.test(zhenjing) && /improve_skill\("shexing-lifan"/.test(zhenjing) &&
    /study[\s\S]*?taixuan-gong/.test(shiroom) && /query_skill\("literate", 1\)/.test(R('kungfu/skill/taixuan-gong.c')) &&
    /query_sub_skills/.test(sixBook) && /yanlian six-finger/.test(acq['six-finger'].detail),
    true);
  check('wiki: same-family learning and the sword-cognize command match learn.c/derive.c',
    /me->query\("family\/generation"\) > ob->query\("family\/generation"\)/.test(learn) &&
    acq['liangyi-jian'].detail.includes('song qingshu') && acq['sword-cognize'].detail.includes('derive &lt;点数&gt; sword-cognize'),
    true);

  // 交互页
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/?g=zjmud#/skill/qiufeng-chenfa');
      await page.waitForSelector('main h2', { timeout: 20000 });
      await page.waitForTimeout(300);
      const t = await page.locator('main').innerText();
      check('wiki: an obtainable gap skill page shows the verified route at ' + width,
        /获取方式（逐条核对：可获取）/.test(t) && /独臂神尼/.test(t) && /d\/beijing\/npc\/dubi\.c/.test(t), t.slice(0, 120));

      await page.goto(base + 'wiki/?g=zjmud#/skill/dongyang-dao');
      await page.waitForSelector('main h2', { timeout: 20000 });
      await page.waitForFunction(() => /获取方式（逐条核对/.test(document.querySelector('main')?.innerText || ''), null, { timeout: 12000 });
      const t2 = await page.locator('main').innerText();
      check('wiki: an NPC-only gap skill page says there is no player entry at ' + width,
        /获取方式（逐条核对：无玩家入口）/.test(t2) && /日本鬼子/.test(t2), t2.slice(0, 120));

      await page.goto(base + 'wiki/?g=zjmud#/gap?f=explained');
      await page.waitForSelector('#gap-skills tbody tr', { timeout: 20000 });
      const g = await page.evaluate(() => ({
        count: Number((document.querySelector('a[href="#/gap?f=explained"]')?.innerText.match(/\d+/) || ['0'])[0]),
        rows: document.querySelectorAll('#gap-skills tbody tr').length,
        text: document.getElementById('gap-skills')?.innerText || '',
        main: document.querySelector('main')?.innerText || '',
      }));
      check('wiki: all 62 skills move to the explained bucket on the gap page at ' + width,
        g.count === 62 && g.rows === 62 && /已核对/.test(g.text) && /逐条核对/.test(g.main) && /无玩家入口/.test(g.main),
        {count: g.count, rows: g.rows});

      await page.goto(base + 'wiki/?g=zjmud#/skills?f=noteach');
      await page.waitForSelector('main a.row', { timeout: 20000 });
      const skTxt = await page.locator('main').innerText();
      check('wiki: the skills list uses the verified short verdict at ' + width,
        /仅师门任务 0\.01% 随机传功/.test(skTxt) && /向少林大驿道东小院的鲁班 learn/.test(skTxt), skTxt.slice(0, 100));
      check('wiki: skill acquisition pages have no errors or page overflow at ' + width,
        errors.length === 0 && await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth <= 1), errors);
    } finally { await ctx.close(); }
  }

  // 静态页 + 攻略文章
  const staticQf = await text('wiki/p/zjmud/skill/qiufeng-chenfa.html');
  check('wiki: the static skill page carries the verified acquisition section',
    staticQf.includes('获取方式（逐条核对：可获取）') && staticQf.includes('独臂神尼') && staticQf.includes('d/beijing/npc/dubi.c') &&
    staticQf.includes('guide/skill-acquire.html'), true);
  const staticArt = await text('wiki/p/zjmud/skill/art-cognize.html');
  check('wiki: a static no-entry skill page explains why there is no player route',
    staticArt.includes('获取方式（逐条核对：无玩家入口）') && staticArt.includes('公孙大娘'), true);
  const guide = await text('wiki/guide/skill-acquire.html');
  const skillsJson = (await (await get('wiki/zjmud.skills.json')).json()).skills || {};
  const missNames = [];
  for (const id of gapIds) {
    const nm = skillsJson[id]?.name || id;
    if (!guide.includes('>' + nm + '<')) missNames.push(id);
  }
  check('wiki: the 62-skill acquisition guide lists every skill',
    guide.includes('<h1>62 门没有师父和秘籍的武功') && missNames.length === 0 && /可获取/.test(guide) && /仅师门随机传功/.test(guide) && /无玩家入口/.test(guide),
    missNames);

  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/guide/skill-acquire.html');
      await page.waitForSelector('h1', { timeout: 15000 });
      const r = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', ov: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
      check('wiki: the acquisition guide renders on ' + width + ' without overflow or errors',
        r.h1.includes('62 门没有师父和秘籍的武功') && r.ov <= 1 && errors.length === 0, { ...r, errors });
    } finally { await ctx.close(); }
  }
}
