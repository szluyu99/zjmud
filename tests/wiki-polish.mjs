// 本轮体验与链接检查：构建时间精确到秒、去掉口号式文案、滚动到底时目录收起按钮仍可见，
// 以及全站静态 HTML 的内部链接和锚点无死链。
import fs from 'node:fs';
import path from 'node:path';

export async function wikiPolishChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();
  const index = await (await get('wiki/zjmud.index.json')).json();
  check('wiki: data index made timestamp includes seconds',
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(index.made || '') && !isNaN(Date.parse(index.made)), index.made);
  const staticPage = await text('wiki/p/zjmud/index.html');
  const sf = (staticPage.match(/<footer>[\s\S]*?<\/footer>/) || [''])[0];
  check('wiki: static footer shows build time to the second and drops the slogan',
    /资料构建于 <time datetime="20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d/.test(sf) &&
    /\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(sf) && !/只写源码能核的事实/.test(sf) &&
    !/交互版有地图、搜索和源码出处/.test(sf), sf.slice(-180));
  const wikiJs = await text('wiki/wiki.js');
  check('wiki: interactive script no longer contains the slogan copy',
    !/只写源码能核的事实/.test(wikiJs) && /fmtMade/.test(wikiJs), wikiJs.length);

  for (const width of [1280, 1440]) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/?g=zjmud#/story');
      await page.waitForSelector('main .colside #tocfold', { timeout: 20000 });
      await page.waitForTimeout(400);
      const foot = await page.evaluate(() => (document.getElementById('wikifoot')?.innerText || '').replace(/\s+/g, ' '));
      check('wiki: interactive footer shows build time to the second at ' + width,
        /资料构建于 \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(foot) && /版本变化/.test(foot) && !/只写源码能核/.test(foot),
        foot.slice(0, 120));
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(500);
      const pos = await page.evaluate(() => {
        const fold = document.getElementById('tocfold'), hd = document.querySelector('header');
        const fr = fold.getBoundingClientRect(), hr = hd.getBoundingClientRect();
        return { foldTop: Math.round(fr.top), foldBottom: Math.round(fr.bottom), headBottom: Math.round(hr.bottom), vh: innerHeight };
      });
      check('wiki: TOC fold button stays visible below the header at page bottom at ' + width,
        pos.foldTop >= pos.headBottom && pos.foldBottom <= pos.vh && errors.length === 0, { ...pos, errors });
      // 点收起后仍能在正文上方/左侧找到展开按钮
      await page.locator('#tocfold').click();
      await page.waitForSelector('#tocopen', { timeout: 10000 });
      const reopened = await page.evaluate(() => { document.getElementById('tocopen').click(); return true; });
      await page.waitForSelector('main .colside #tocfold', { timeout: 10000 });
      check('wiki: TOC can be folded and reopened at ' + width, reopened && errors.length === 0, errors);
    } finally { await ctx.close(); }
  }

  // 全站静态 HTML 内部链接与锚点检查
  const siteDir = path.resolve(process.argv[2] || 'site');
  const wikiRoot = path.join(siteDir, 'wiki');
  if (fs.existsSync(wikiRoot)) {
    const files = [];
    const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.name.endsWith('.html')) files.push(f); } };
    walk(wikiRoot);
    const idCache = new Map();
    const idsOf = (f) => {
      if (idCache.has(f)) return idCache.get(f);
      const h = fs.readFileSync(f, 'utf8');
      const s = new Set([...h.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
      idCache.set(f, s); return s;
    };
    const meta = await (await get('wiki/zjmud.meta.json')).json();
    const atlas = await (await get('wiki/zjmud.atlas.json')).json();
    const rooms = new Set(Object.keys(await (await get('wiki/zjmud.rooms.json')).json()));
    const npcs = new Set(Object.keys((await (await get('wiki/zjmud.npcs.json')).json()).npcs || {}));
    const items = new Set(Object.keys((await (await get('wiki/zjmud.items.json')).json()).items || {}));
    const skills = new Set(Object.keys((await (await get('wiki/zjmud.skills.json')).json()).skills || {}));
    const fams = new Set(Object.keys(meta.fams || {})), regs = new Set(Object.keys(meta.regions || {}));
    const atlasKeys = new Set(Object.keys(atlas.regions || {}));
    const badFile = [], badAnchor = [], badSpa = [];
    let checked = 0;
    for (const f of files) {
      const html = fs.readFileSync(f, 'utf8'), dir = path.dirname(f);
      for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
        let u = m[1].replace(/&amp;/g, '&');
        if (/^(mailto:|data:|javascript:|https?:)/.test(u)) continue;
        if (u.includes("' + ")) continue;
        if (u.includes('?g=zjmud#/')) {
          const frag = u.slice(u.indexOf('#/') + 2).split('?')[0];
          const mm = /^([a-z]+)(?:\/(.*))?$/.exec(frag);
          if (mm) {
            const kind = mm[1]; let key = mm[2] || '';
            try { key = decodeURIComponent(key); } catch {}
            const sets = { room: rooms, npc: npcs, item: items, skill: skills, fam: fams, region: regs, atlas: atlasKeys };
            if (key && sets[kind] && !sets[kind].has(key)) badSpa.push([path.relative(wikiRoot, f), u]);
          }
          continue;
        }
        if (u.startsWith('?')) continue;
        let frag = '', pathPart = u;
        const hi = u.indexOf('#');
        if (hi >= 0) { frag = u.slice(hi + 1); pathPart = u.slice(0, hi); }
        if (pathPart) { const qi = pathPart.indexOf('?'); if (qi >= 0) pathPart = pathPart.slice(0, qi); }
        let target = pathPart ? path.resolve(dir, decodeURIComponent(pathPart)) : f;
        if (pathPart && fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
        if (pathPart && !fs.existsSync(target)) { badFile.push([path.relative(wikiRoot, f), m[1]]); continue; }
        checked++;
        if (frag && target.endsWith('.html') && !frag.startsWith('/')) {
          let id = frag; try { id = decodeURIComponent(frag); } catch {}
          if (!idsOf(target).has(id)) badAnchor.push([path.relative(wikiRoot, f), m[1]]);
        }
      }
    }
    const uniq = (a) => [...new Set(a.map((x) => x.join(' -> ')))];
    check('wiki: all static HTML internal links and anchors resolve (' + files.length + ' pages, ' + checked + ' links)',
      uniq(badFile).length === 0 && uniq(badAnchor).length === 0 && uniq(badSpa).length === 0,
      { files: files.length, links: checked, badFiles: uniq(badFile).slice(0, 5), badAnchors: uniq(badAnchor).slice(0, 5), badSpa: uniq(badSpa).slice(0, 5) });
  }
}
