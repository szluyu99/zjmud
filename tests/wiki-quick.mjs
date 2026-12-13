// 「常用命令卡」里每个命令都必须真的存在：源码命令文件、add_action 动词或系统别名。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export async function wikiQuickChecks(browser, base, check) {
  const LIB = fileURLToPath(new URL('../games/zjmud/mudlib/', import.meta.url));
  const walk = (dir, out = []) => {
    for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out); else out.push(p);
    }
    return out;
  };
  const files = walk(path.join(LIB, 'cmds')).filter((f) => f.endsWith('.c'));
  const known = new Set(files.map((f) => path.basename(f, '.c')));
  // 房间与物件用 add_action("函数", "动词") 注册的动作，例如 enter/climb/swim。
  const verbs = new Set();
  for (const f of walk(LIB).filter((x) => /\.(c|h)$/.test(x))) {
    const s = fs.readFileSync(f, 'utf8');
    const re = /add_action\([^,]{0,160},\s*"([a-z][a-z0-9_]*)"/g;
    let m;
    while ((m = re.exec(s))) verbs.add(m[1]);
  }
  const aliasSrc = fs.readFileSync(path.join(LIB, 'adm/daemons/aliasd.c'), 'utf8');
  const aliases = new Set([...aliasSrc.matchAll(/"([a-z][a-z0-9_]*)"\s*:\s*"/g)].map((m) => m[1]));
  const all = new Set([...known, ...verbs, ...aliases]);
  const lookmore = fs.readFileSync(path.join(LIB, 'cmds/usr/lookmore.c'), 'utf8');
  check('wiki: lookmore only reads carried objects and prints poison and crafted-gear fields',
    /present\(arg,me\)/.test(lookmore) && /poison_type/.test(lookmore) && /magic\/imbue_ok/.test(lookmore) && /weapon_prop\/damage/.test(lookmore));

  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({viewport: {width, height: 844}, serviceWorkers: 'block'});
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/?g=zjmud#/quick');
      await page.waitForSelector('main table.verify tbody tr td', {timeout: 15000});
      const cells = await page.evaluate(() => {
        const tables = [...document.querySelectorAll('main table.verify')];
        const groups = tables.slice(0, -1); // 最后一张是「系统自带简写」表
        return groups.flatMap((t) => [...t.querySelectorAll('tbody tr td:first-child')].map((td) => td.innerText));
      });
      const claimed = [...new Set(cells.flatMap((c) => c.split('/').map((x) => x.trim().split(/\s+/)[0]))
        .filter((x) => /^[a-z][a-z0-9_]*$/.test(x)))];
      check('wiki: every command on the quick card exists in cmds, add_action or the alias daemon at ' + width,
        claimed.length > 0 && claimed.every((c) => all.has(c)), claimed.filter((c) => !all.has(c)));
      const text = await page.locator('main').innerText();
      check('wiki: the quick card says fleeing is walking a direction, not a flee command at ' + width,
        text.includes('战斗中朝方向走就是逃跑') && !cells.some((c) => /\bflee\b/.test(c)), cells.filter((c) => /\bflee\b/.test(c)));
      check('wiki: the quick card says lookmore works on carried items and shows extra fields at ' + width,
        text.includes('身上') && text.includes('浸透') && text.includes('毒物'));
      check('wiki: the quick card warns that multi-player commands have no target in this build at ' + width,
        text.includes('浏览器单机版') && /需要第二个玩家/.test(text) && await page.locator('main a[href="#/web"]').count() > 0);
      check('wiki: quick card has no page errors or horizontal overflow at ' + width,
        errors.length === 0 && await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth <= 1), errors);
    } finally { await ctx.close(); }
  }
}
