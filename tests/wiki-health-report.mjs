// 数据体检报告 + 页面级反馈快捷入口 + GitHub Issue 模板。
import fs from 'node:fs';
import path from 'node:path';

export async function wikiHealthReportChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();
  const meta = await (await get('wiki/zjmud.meta.json')).json();
  const health = await (await get('wiki/health.json')).json();

  check('wiki: health.json summarizes totals, gaps and audit results',
    health.totals && health.totals.rooms > 3000 && health.totals.npcs > 1000 && health.totals.skills > 300 &&
    health.coverage && health.coverage.roomEntry && health.coverage.roomEntry.noEntry === (meta.roomEntry ? Object.values(meta.roomEntry).filter((e) => e.cat === 'none').length : -1) &&
    health.coverage.dead && health.coverage.dead.items === (meta.gap.items.dead || []).length &&
    health.coverage.audit && health.coverage.audit.checks === (meta.audit.checks || []).length &&
    Array.isArray(health.priorities) && health.priorities.length >= 6 && health.generatedAt, { totals: health.totals, cov: health.coverage });
  check('wiki: health.json matches the build timestamp',
    health.builtAt === health.generatedAt && /^\d{4}-\d{2}-\d{2}T/.test(health.builtAt), health.builtAt);
  const page = await text('wiki/health.html');
  check('wiki: health report page lists priorities, room gaps, dead content and audit checks',
    page.includes('<h1>数据体检报告</h1>') && page.includes('优先处理项') && page.includes('无静态入口房间') &&
    page.includes('武功获取缺口') && page.includes('零引用武功') && page.includes('零引用人物') &&
    page.includes('零引用物品') && page.includes('一致性审计') && page.includes('health.json') &&
    page.includes('guide/unconnected.html') && page.includes('feedback.html'), true);
  check('wiki: health report includes top dead room names and audit sample rows',
    page.includes('藏龙岛') || page.includes('旧场景') || page.includes('皇宫') || page.includes('无入口'), true);
  const trad = await text('wiki/health-trad.html');
  check('wiki: health report has a traditional variant with hreflang',
    trad.includes('lang="zh-Hant"') && trad.includes('hreflang="zh-Hans"') && trad.includes('數據體檢報告'), true);
  const hub = await text('wiki/p/zjmud/index.html');
  check('wiki: static portal links the health report',
    hub.includes('health.html') && hub.includes('数据体检报告'), true);
  const sm = await text('sitemap.xml');
  check('wiki: sitemap includes the health report', sm.includes('/wiki/health.html'), true);
  const sw = await text('sw.js');
  check('wiki: health report stays out of the service worker manifest', !sw.includes('wiki/health'), true);

  // GitHub Issue 模板
  const tmpDir = path.resolve(process.argv[2] || 'site', '..', '.github', 'ISSUE_TEMPLATE');
  const tplRoot = fs.existsSync(tmpDir) ? tmpDir : path.resolve('.github/ISSUE_TEMPLATE');
  const tplOk = ['bug_report.md', 'data_missing.md', 'ui_bug.md', 'feature_request.md', 'config.yml'].every((f) => fs.existsSync(path.join(tplRoot, f)));
  const bugTpl = tplOk ? fs.readFileSync(path.join(tplRoot, 'bug_report.md'), 'utf8') : '';
  check('wiki: GitHub issue templates exist for every feedback category',
    tplOk && bugTpl.includes('name: 资料错误 / 死链') && bugTpl.includes('labels: bug') &&
    fs.readFileSync(path.join(tplRoot, 'feature_request.md'), 'utf8').includes('labels: enhancement'), tplRoot);

  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const pageObj = await ctx.newPage(), errors = [];
    pageObj.on('pageerror', (e) => errors.push(String(e)));
    try {
      // 静态实体页：页面级反馈快捷入口
      await pageObj.goto(base + 'wiki/p/zjmud/skill/huashan-sword.html');
      await pageObj.waitForSelector('h1', { timeout: 15000 });
      const pf = await pageObj.evaluate(() => {
        const a = document.querySelector('p.pagefb a');
        const all = [...document.querySelectorAll('p.pagefb a')].map((x) => x.getAttribute('href') || '');
        return { href: a ? a.getAttribute('href') : '', all, ov: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      check('wiki: static entity page has a per-page feedback link with encoded URL at ' + width,
        pf.all.some((h) => /(^|\/)feedback\.html\?url=/.test(h) && h.includes(encodeURIComponent('wiki/p/zjmud/skill/huashan-sword.html'))) &&
        pf.all.some((h) => h.includes('#/feedback?url=')) && pf.ov <= 1 && errors.length === 0, pf);
      await pageObj.goto(base + 'wiki/feedback.html');
      await pageObj.waitForSelector('#fb-form', { timeout: 15000 });
      await pageObj.fill('#fb-title', '测试标题');
      await pageObj.selectOption('#fb-kind', 'ui');
      await pageObj.waitForTimeout(100);
      const go = await pageObj.evaluate(() => document.getElementById('fb-go').href);
      const sp = new URL(go);
      check('wiki: static feedback link uses the matching GitHub issue template at ' + width,
        sp.searchParams.get('template') === 'ui_bug.md' && sp.searchParams.get('labels') === 'bug', go.slice(0, 140));

      // 交互百科：页面级快捷反馈 + 模板链接
      await pageObj.goto(base + 'wiki/?g=zjmud#/skill/huashan-sword');
      await pageObj.waitForSelector('main h2', { timeout: 20000 });
      const ipf = await pageObj.evaluate(() => {
        const links = [...document.querySelectorAll('main .pagefb a')].map((a) => a.getAttribute('href') || '');
        return { links, ov: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      check('wiki: interactive entity page has a per-page feedback link at ' + width,
        ipf.links.some((h) => h.startsWith('#/feedback?url=') && decodeURIComponent(h).includes('#/skill/huashan-sword')) &&
        ipf.ov <= 1 && errors.length === 0, ipf);
      await pageObj.goto(base + 'wiki/?g=zjmud#/feedback');
      await pageObj.waitForSelector('#fb-form', { timeout: 15000 });
      await pageObj.fill('#fb-title', '交互反馈');
      await pageObj.selectOption('#fb-kind', 'feature');
      await pageObj.waitForTimeout(100);
      const igo = await pageObj.evaluate(() => document.getElementById('fb-go').href);
      const ip = new URL(igo);
      check('wiki: interactive feedback link uses the matching GitHub issue template at ' + width,
        ip.searchParams.get('template') === 'feature_request.md' && ip.searchParams.get('labels') === 'enhancement', igo.slice(0, 140));
      // 体检报告页面在浏览器里无溢出、无脚本错误
      await pageObj.goto(base + 'wiki/health.html');
      await pageObj.waitForSelector('h1', { timeout: 15000 });
      const hr = await pageObj.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', ov: document.documentElement.scrollWidth - document.documentElement.clientWidth, tables: document.querySelectorAll('table').length }));
      check('wiki: health report renders cleanly at ' + width,
        hr.h1 === '数据体检报告' && hr.ov <= 1 && hr.tables >= 4 && errors.length === 0, { ...hr, errors });
    } finally { await ctx.close(); }
  }
}
