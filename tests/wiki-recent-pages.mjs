// 近期新增/加固的 wiki 页面：守门、挂机任务、内部模块、经济价格链、动态产出，以及 320px 移动端回归。
// 单独放成模块，WIKI_ONLY=1 的百科回归也会跑到（smoke.mjs 里的 zjmudExtras 只在完整游戏流程里跑）。
export async function wikiRecentPagesChecks(browser, BASE, check) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN' });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(e.message));
  const open = async (route) => {
    await pg.goto(BASE + 'wiki/?g=zjmud#' + route, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => {
      const t = document.querySelector('main')?.innerText || '';
      return t.length > 20 && !/载入中|载入失败/.test(t);
    }, null, { timeout: 20000 });
    return pg.evaluate(() => (document.querySelector('main')?.innerText || '').replace(/\s+/g, ' '));
  };

  const gdTxt = await open('/guard');
  check('zjmud: 守门页列出守卫、方向、门派规则和通行令牌',
    /守门与通行/.test(gdTxt) && /守门人清单（37）/.test(gdTxt) && /出生门派/.test(gdTxt) && /通行令牌/.test(gdTxt) && /空见/.test(gdTxt) && /平四/.test(gdTxt) && /check_enemy/.test(gdTxt),
    gdTxt.slice(0, 120));
  const afkTxt = await open('/afk');
  check('zjmud: 挂机任务页写清管理员入口、两项任务和奖励',
    /挂机任务（管理员）/.test(afkTxt) && /抄书/.test(afkTxt) && /打铁/.test(afkTxt) && /valid_grant/.test(afkTxt) && /普通玩家没有入口/.test(afkTxt) && /测试中/.test(afkTxt),
    afkTxt.slice(0, 120));
  const intTxt = await open('/internal');
  check('zjmud: 内部模块页列出守护进程、feature 和管理/巫师指令',
    /内部模块与工具/.test(intTxt) && /combatd/.test(intTxt) && /guarder/.test(intTxt) && /管理／巫师指令/.test(intTxt) && /securityd/.test(intTxt),
    intTxt.slice(0, 120));
  const intLinks = await pg.evaluate(() => [...document.querySelectorAll('#internal-body a')].map((a) => a.getAttribute('href')));
  check('zjmud: 内部模块页给模块挂上玩法页链接',
    intLinks.includes('#/guard') && intLinks.includes('#/status') && intLinks.includes('#/trade') && intLinks.includes('#/fuben'),
    JSON.stringify([...new Set(intLinks)].slice(0, 8)));
  const intStats = await pg.evaluate(() => {
    const rows = [...document.querySelectorAll('#internal-body tr')];
    const described = rows.filter((r) => {
      const t = (r.children[2] ? r.children[2].textContent : '').trim();
      return t && t !== '源码里没有写说明';
    }).length;
    const linked = rows.filter((r) => r.children[3] && r.children[3].querySelector('a')).length;
    return { rows: rows.length, described, linked };
  });
  check('zjmud: 内部模块九成五以上有中文说明且四成半挂玩法页',
    intStats.rows >= 95 && intStats.described >= 95 && intStats.linked >= 45,
    JSON.stringify(intStats));
  const ecTxt = await open('/economy');
  check('zjmud: 经济页把买入、卖出、黑市抽成和修理费连成价格链',
    /一件东西从买到卖的价格链/.test(ecTxt) && /基准价/.test(ecTxt) && /10%/.test(ecTxt) && /商店也/.test(ecTxt) && /修理费/.test(ecTxt) && /元宝/.test(ecTxt),
    ecTxt.slice(0, 140));
  const dyTxt = await open('/item/%2Fclone%2Fmedicine%2Fdieda');
  check('zjmud: 动态生成的药品页标出产出路径而不是当作零引用',
    /跌打伤愈膏/.test(dyTxt) && /动态产出/.test(dyTxt) && /按源码名单随机生成/.test(dyTxt) && /liwu\.c/.test(dyTxt),
    dyTxt.slice(0, 140));
  check('zjmud: 近期页面没有脚本错误', errs.length === 0, errs.slice(0, 2));
  await ctx.close();

  const mobCtx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, locale: 'zh-CN' });
  const mobP = await mobCtx.newPage();
  const mobErrs = [];
  mobP.on('pageerror', (e) => mobErrs.push(e.message));
  const mobBad = [];
  for (const r of ['', 'skills', 'npcs', 'items', 'quest', 'jj', 'guard', 'afk', 'internal', 'gap', 'audit', 'economy', 'cmd', 'fight', 'fams', 'today']) {
    await mobP.goto(BASE + 'wiki/?g=zjmud#/' + r, { waitUntil: 'domcontentloaded' });
    await mobP.waitForFunction(() => {
      const t = document.querySelector('main')?.innerText || '';
      return t.length > 20 && !/载入中|载入失败/.test(t);
    }, null, { timeout: 20000 }).catch(() => {});
    const bad = await mobP.evaluate(() => {
      const d = document.documentElement;
      const over = d.scrollWidth - d.clientWidth;
      const nf = /没找到这一页/.test(document.querySelector('main')?.innerText || '');
      return { over, nf };
    });
    if (bad.over > 2 || bad.nf) mobBad.push(r + ':' + bad.over + (bad.nf ? ':nf' : ''));
  }
  check('zjmud: 320px 关键页没有横向溢出和死页', mobBad.length === 0 && mobErrs.length === 0, JSON.stringify({ mobBad, mobErrs: mobErrs.slice(0, 2) }));
  await mobCtx.close();
}
