// 少林八卦阵：路线、代价与寒潭入口都要和 bagua 源码一致。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export async function wikiSecretChecks(browser, base, check) {
  const LIB = fileURLToPath(new URL('../games/zjmud/mudlib/', import.meta.url));
  const read = (file) => fs.readFileSync(path.join(LIB, file), 'utf8');
  const h = read('d/shaolin/bagua.h');
  const b3 = read('d/shaolin/bagua3.c');
  const center = read('d/shaolin/bagua.c');
  const jail = read('d/shaolin/jianyu.c');
  const jailCond = read('kungfu/condition/bonze_jail.c');
  const config = read('config.zj');
  const walk = (dir, out = []) => {
    for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out); else out.push(p);
    }
    return out;
  };
  const pearlUsers = walk(LIB).filter((f) => /\.(c|h)$/.test(f) && fs.readFileSync(f, 'utf8').includes('pishui zhu'));
  check('wiki: the bagua table advances the sequence only on matching trigrams and resets on 坤',
    /case "坎"[\s\S]{0,200}bc == 0 \|\| bc == 13 \|\| bc == 17/.test(h) && /case "坤"[\s\S]{0,120}delete_temp\("bagua\/count"\)/.test(h));
  check('wiki: the 14th move in one trigram direction sends the player to the Shaolin prison',
    /count > 13\)[\s\S]{0,120}move\(__DIR__"jianyu"\)/.test(h));
  check('wiki: only bagua3 hands a completed 18-step sequence to the center room',
    /query_temp\("\/bagua\/count"\) == 18\)[\s\S]{0,120}move\(__DIR__"bagua"\)/.test(b3));
  check('wiki: entering the cold pool needs pishui zhu and no item defines that id',
    /present\("pishui zhu", me\)/.test(center) && pearlUsers.length === 1 && pearlUsers[0].endsWith('/bagua.c'), pearlUsers.map((f) => path.relative(LIB, f)));
  check('wiki: the Shaolin jail applies a 60-tick condition and releases to the square',
    /apply_condition\("bonze_jail", 60\)/.test(jail) && /duration < 1\)[\s\S]{0,160}move\("\/d\/shaolin\/guangchang1"\)/.test(jailCond) &&
    /heartbeat interval msec\s*:\s*2000/.test(config));

  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({viewport: {width, height: 844}, serviceWorkers: 'block'});
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/?g=zjmud#/secret');
      await page.waitForSelector('main h2', {timeout: 15000});
      const text = await page.locator('main').innerText();
      check('wiki: secret page explains the bagua route and its costs at ' + width,
        text.includes('少林八卦阵') && /坎\s*离\s*震\s*艮\s*艮\s*兑\s*巽\s*震\s*乾\s*震\s*兑\s*巽\s*离\s*坎\s*兑\s*艮\s*兑\s*坎/.test(text) &&
        text.includes('第 14 次') && text.includes('震会直接晕倒'));
      check('wiki: secret page says the cold pool is unreachable without pishui zhu at ' + width,
        text.includes('pishui zhu') && text.includes('寒潭进不去'));
      check('wiki: secret page explains the Shaolin jail stay at ' + width,
        text.includes('掉进少林僧监之后') && text.includes('约 2 分钟') && text.includes('少林广场'));
      check('wiki: secret page has no page errors or horizontal overflow at ' + width,
        errors.length === 0 && await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth <= 1), errors);
      await page.goto(base + 'wiki/?g=zjmud#/dead');
      await page.waitForSelector('main h2', {timeout: 15000});
      const deadText = await page.locator('main').innerText();
      check('wiki: the dead-features page lists the unreachable cold pool at ' + width,
        deadText.includes('少林寒潭的辟水灵珠') && deadText.includes('pishui zhu'));
    } finally { await ctx.close(); }
  }
}
