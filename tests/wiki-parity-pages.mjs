// 本轮验收：静态武功对比页（cmp/）、实体页与交互版内容对齐（NPC 问话/剧情/强弱/武功/出售、
// 物品药方/能配什么药/同名文件、武功提示原文/游戏说法/同名武功、绝招解锁与提示原文）、
// npcvalue 行去掉嵌套 <a>、数据体检报告补全 `deadNotes` 与全部零引用条目、手机端表格不撑破页面。
import fs from 'node:fs';
import path from 'node:path';

export async function wikiParityPagesChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();

  // ---------- 1. 静态武功对比页 ----------
  const cmpIdx = await text('wiki/cmp/index.html');
  const cards = [...new Set([...cmpIdx.matchAll(/<a class="c2" href="([^"]+)"/g)].map((m) => m[1]))];
  check('wiki: cmp index cards link static comparison pages (including single-type fallback and detail fallback)',
    cmpIdx.includes('<h1>武功对比</h1>') && cards.length === 19 &&
    cards.includes('tanzhi-shentong-throwing.html') && cards.includes('riyue-bian.html') && cards.includes('quanzhen-jian.html') &&
    cards.some((c) => c.startsWith('../p/zjmud/skill/')) && !cmpIdx.includes('#/cmp/'), cards.slice(0, 6));
  const huashanCmp = await text('wiki/cmp/huashan-sword.html');
  check('wiki: skill comparison page lists same-type skills with static links and no interactive chips',
    huashanCmp.includes('<h1>武功对比：华山剑法</h1>') && (huashanCmp.match(/<tr data-skill=/g) || []).length === 44 &&
    huashanCmp.includes('静态页列全部同类') && !huashanCmp.includes('#/skill/') && !huashanCmp.includes('href="index.html" class="on"') &&
    huashanCmp.includes('../p/zjmud/skill/huashan-sword.html') && huashanCmp.includes('class="tw"'), true);
  const hamagongForce = await text('wiki/cmp/hamagong-force.html');
  check('wiki: multi-type skill has a per-type comparison page with only that type candidates',
    hamagongForce.includes('<h1>武功对比：蛤蟆功</h1>') && (hamagongForce.match(/<tr data-skill=/g) || []).length === 9 &&
    hamagongForce.includes('hamagong-force.html') && hamagongForce.includes('hamagong.html'), (hamagongForce.match(/<tr data-skill=/g) || []).length);
  const skillHs = await text('wiki/p/zjmud/skill/huashan-sword.html');
  check('wiki: static skill pages link their static comparison page', skillHs.includes('../cmp/huashan-sword.html') && !skillHs.includes('#/cmp?b='), true);
  const sm = await text('sitemap.xml');
  check('wiki: sitemap includes cmp pages and their traditional variants; search index includes 武功对比',
    sm.includes('/wiki/cmp/index.html') && sm.includes('/wiki/cmp/huashan-sword.html') && sm.includes('/wiki/cmp/huashan-sword-trad.html'), true);
  const sw = await text('sw.js');
  check('wiki: service worker skips cmp pages', !sw.includes('wiki/cmp/'), true);
  const idx = await (await get('wiki/search-index.json')).json();
  check('wiki: static search index has only the cmp index entry (detail compare pages do not flood search)',
    idx.filter((x) => x.k === '武功对比').length === 1 && idx.some((x) => x.p === 'cmp/index.html'), idx.filter((x) => x.k === '武功对比').length);
  const cmpTrad = await text('wiki/cmp/huashan-sword-trad.html');
  check('wiki: cmp pages have traditional variants', cmpTrad.includes('lang="zh-Hant"') && cmpTrad.includes('武功對比：華山劍法'), true);

  // ---------- 2. 实体页与交互版内容对齐 ----------
  const npcGuo = await text('wiki/p/zjmud/npc/d-xiangyang-npc-guo.html');
  check('wiki: static NPC page has 问他的话 table, 强弱, 武功 and 身上带着',
    npcGuo.includes('<h1>郭靖</h1>') && npcGuo.includes('<h2>问他的话</h2>') && npcGuo.includes('class="ask"') &&
    npcGuo.includes('周伯通') && npcGuo.includes('<h2>强弱</h2>') && npcGuo.includes('已有小成') &&
    npcGuo.includes('<h2>武功</h2>') && npcGuo.includes('降龙十八掌') && npcGuo.includes('<h2>身上带着</h2>'), true);
  const npcChun = await text('wiki/p/zjmud/npc/d-hangzhou-npc-chuniang.html');
  check('wiki: static NPC page shows 能引出的事, 同名的另一个人 and 出售 with prices',
    npcChun.includes('<h2>能引出的事（1）</h2>') && npcChun.includes('同名的另一个人（3）') && npcChun.includes('<h2>出售</h2>') &&
    npcChun.includes('菜料'), true);
  const npcXiaoer = await text('wiki/p/zjmud/npc/d-city-npc-xiaoer.html');
  check('wiki: static NPC page without fixed ask records uses the static no-ask note with a search link (no relative #/ask)',
    !/href="#\//.test(npcXiaoer) && !/<input/.test(npcXiaoer), (npcXiaoer.match(/href="#\/[^"]*"/g) || []).slice(0, 3));

  const itemBaihu = await text('wiki/p/zjmud/item/clone-medicine-baihu.html');
  check('wiki: static item page shows 药方 with herbs and requirements',
    itemBaihu.includes('<h2>药方（配药）</h2>') && itemBaihu.includes('炼丹术 180 级') && itemBaihu.includes('田七') && itemBaihu.includes('耗内力 300'), true);
  const itemTianqi = await text('wiki/p/zjmud/item/clone-herb-tianqi.html');
  check('wiki: static herb page lists 能配什么药 with products and skill thresholds',
    itemTianqi.includes('能配什么药（7）') && itemTianqi.includes('白虎夺命丹') && itemTianqi.includes('炼丹术 180 级'), true);
  const itemSame = await text('wiki/p/zjmud/item/clone-baoshi-agate.html');
  check('wiki: static item page lists same-name sibling files when present',
    itemSame.includes('<h2>同名的另一个文件（1）</h2>') && itemSame.includes('玛瑙'), true);

  const skillGu = await text('wiki/p/zjmud/skill/huashan-sword.html');
  check('wiki: static skill page shows 这门功夫的提示原文 and 游戏里的说法 (help article text)',
    skillGu.includes('这门功夫的提示原文（27 条）') && skillGu.includes('你必须先找一把剑才能学习剑法') &&
    (await text('wiki/p/zjmud/skill/dragon-strike.html')).includes('class="helpinline"'), true);
  const skillYunu = await text('wiki/p/zjmud/skill/yunu-sword.html');
  check('wiki: same-name skills link each other (辟邪/玉女) statically',
    skillYunu.includes('同名的另一门武功') && skillYunu.includes('yunv-jian.html'), true);
  const pfmFeilong = await text('wiki/p/zjmud/pfm/huashan-sword-feilong.html');
  check('wiki: static pfm page shows 游戏里怎么发, 源码效果, 解锁与设置点 and 这个绝招的提示原文',
    pfmFeilong.includes('perform sword.feilong') && pfmFeilong.includes('源码效果（静态归纳）') && pfmFeilong.includes('解锁与设置点') &&
    pfmFeilong.includes('封不平') && pfmFeilong.includes('这个绝招的提示原文（7 条）') && pfmFeilong.includes('「天外飞龙」只能在战斗中对对手使用'), true);

  // ---------- 3. npcvalue 行去嵌套 ----------
  const npcValue = await text('wiki/tool/npcvalue.html');
  check('wiki: npcvalue rows are div.row with the NPC name linked and no nested anchors',
    npcValue.includes('<div class="row"><span class="r">100,000,000</span><b><a href="../p/zjmud/npc/kungfu-class-misc-sun.html">孙悟空</a></b>') &&
    !npcValue.includes('<a class="row"'), true);
  {
    // 全站扫描嵌套 <a>（HTML 解析器会把内层 <a> 拆出来当兄弟节点）
    const argSite = process.env.SITE_DIR || (process.argv[2] && fs.existsSync(process.argv[2]) ? process.argv[2] : 'site');
    const siteDir = path.resolve(argSite);
    const wikiRoot = path.join(siteDir, 'wiki');
    let nested = 0; const sample = [];
    if (fs.existsSync(wikiRoot)) {
      const files = [];
      (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.name.endsWith('.html')) files.push(f); } })(wikiRoot);
      for (const f of files) {
        const h = fs.readFileSync(f, 'utf8');
        const re = /<a\b[^>]*>|<\/a>/gi; const st = []; let m;
        while ((m = re.exec(h))) { if (m[0][1] === '/') { if (st.length) st.pop(); } else { if (st.length) { nested++; if (sample.length < 5) sample.push(path.relative(wikiRoot, f)); } st.push(1); } }
      }
    }
    check('wiki: no static HTML page contains nested <a> tags', nested === 0 && fs.existsSync(wikiRoot), { nested, sample });
  }

  // ---------- 4. 数据体检报告 ----------
  const health = await text('wiki/health.html');
  const deadNpcSec = (health.match(/<h2 id="dead-npc">[\s\S]*?<\/table>/) || [''])[0];
  const deadItemSec = (health.match(/<h2 id="dead-item">[\s\S]*?<\/table>/) || [''])[0];
  check('wiki: health report lists all dead NPCs/items (no 60-row cutoff) with triage notes',
    deadNpcSec.split('<tr').length > 90 && deadItemSec.split('<tr').length > 300 &&
    health.includes('当铺老板旧副本') && health.includes('炼丹房丹方池未入列') &&
    !deadNpcSec.includes('只列前') && !deadItemSec.includes('只列前'), { npc: deadNpcSec.split('<tr').length, item: deadItemSec.split('<tr').length });
  check('wiki: health report 无固定位置人物 lists 200 rows instead of 40',
    (health.match(/<h2 id="npc-nopos">[\s\S]*?<\/table>/) || [''])[0].split('<tr').length >= 150, (health.match(/<h2 id="npc-nopos">[\s\S]*?<\/table>/) || [''])[0].split('<tr').length);

  // ---------- 5. 浏览器检查：手机端不再横向溢出 ----------
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      for (const [p, expect] of [
        ['wiki/tool/verify.html', '实测记录'], ['wiki/rule/org.html', '帮会与同盟'], ['wiki/rule/gem.html', '宝石与神器'],
        ['wiki/rule/beg.html', '乞讨'], ['wiki/tool/npcvalue.html', 'NPC 经验与掉落'], ['wiki/cmp/huashan-sword.html', '武功对比：华山剑法'],
        ['wiki/p/zjmud/npc/d-xiangyang-npc-guo.html', '郭靖'], ['wiki/p/zjmud/item/clone-medicine-baihu.html', '白虎夺命丹'],
        ['wiki/p/zjmud/skill/huashan-sword.html', '华山剑法'], ['wiki/p/zjmud/pfm/huashan-sword-feilong.html', '天外飞龙'],
      ]) {
        await page.goto(base + p);
        await page.waitForSelector('h1', { timeout: 15000 });
        const r = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', ov: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
        check('wiki: ' + p + ' fits ' + width + 'px without horizontal overflow', r.h1.includes(expect) && r.ov <= 1 && errors.length === 0, r);
      }
      // 静态站 ⇄ 交互百科：两边页头都有显眼的切换入口
      await page.goto(base + 'wiki/?g=zjmud#/');
      await page.waitForSelector('main .homebar', { timeout: 15000 });
      const sw1 = await page.evaluate(() => {
        const s = document.getElementById('static');
        const r = s ? s.getBoundingClientRect() : null;
        return { text: s?.textContent || '', href: s?.getAttribute('href') || '', visible: !!r && r.width > 0 && r.height > 0,
          foot: [...document.querySelectorAll('#wikifoot a')].some((a) => a.getAttribute('href') === 'p/zjmud/index.html'),
          ov: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      check('wiki: interactive header has a visible static-site switch at ' + width,
        sw1.text === '静态站' && sw1.href === 'p/zjmud/index.html' && sw1.visible && sw1.foot && sw1.ov <= 1, sw1);
      await page.click('#static');
      await page.waitForSelector('h1', { timeout: 15000 });
      await page.waitForLoadState('domcontentloaded');
      const sw2 = await page.evaluate(() => {
        const a = document.querySelector('.sitenav a.navswitch');
        const r = a ? a.getBoundingClientRect() : null;
        return { path: location.pathname, h1: document.querySelector('h1')?.textContent || '', text: a?.textContent || '',
          href: a?.getAttribute('href') || '', resolved: a ? new URL(a.getAttribute('href'), location.href).pathname + new URL(a.getAttribute('href'), location.href).search : '',
          visible: !!r && r.width > 0 && r.height > 0,
          ov: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      check('wiki: static page links back to interactive wiki from the header at ' + width,
        /\/wiki\/p\/zjmud\/index\.html$/.test(sw2.path) && /资料总目录/.test(sw2.h1) &&
        sw2.text === '交互百科' && /\/wiki\/$/.test(sw2.resolved.split('?')[0]) && /g=zjmud/.test(sw2.resolved) && sw2.visible && sw2.ov <= 1, sw2);
      await page.click('.sitenav a.navswitch');
      await page.waitForSelector('main .homebar', { timeout: 15000 });
      check('wiki: static-to-interactive switch lands on the interactive home at ' + width,
        await page.evaluate(() => location.pathname.endsWith('/wiki/') && /g=zjmud/.test(location.search) && !!document.querySelector('main .homebar')), page.url());
      // 静态搜索能找到武功对比索引页，且搜「剑法」时武功对比不会淹没武功条目
      await page.goto(base + 'wiki/search.html?q=' + encodeURIComponent('武功对比'));
      await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 15000 });
      const sr = await page.evaluate(() => [...document.querySelectorAll('#sres li a')].map((a) => a.getAttribute('href') || ''));
      check('wiki: static search finds the comparison index at ' + width, sr.some((h) => h === 'cmp/index.html'), sr.slice(0, 4));
      await page.goto(base + 'wiki/search.html?q=' + encodeURIComponent('剑法'));
      await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 15000 });
      const kc = await page.evaluate(() => document.getElementById('skinds').innerText);
      check('wiki: searching 剑法 does not flood results with compare pages at ' + width, !/武功对比/.test(kc), kc.slice(0, 80));
    } catch (e) {
      check('wiki: parity browser checks complete at ' + width, false, String(e && e.message || e).slice(0, 160));
    } finally { await ctx.close(); }
  }
}
