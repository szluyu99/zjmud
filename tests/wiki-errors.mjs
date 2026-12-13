// 「常见提示」页要按游戏里的提示原文给出原因和下一步；这里同时核对源码出处。
import fs from 'node:fs';

export async function wikiErrorsChecks(browser, base, check) {
  const read = (file) => fs.readFileSync(new URL('../games/zjmud/mudlib/' + file, import.meta.url), 'utf8');
  const whip = read('kungfu/skill/feifeng-whip.c');
  const claw = read('kungfu/skill/yingzhua-gong.c');
  const sanyin = read('kungfu/skill/sanyin-wugongzhao.c');
  const powerup = read('kungfu/skill/shenghuo-xinfa/powerup.c');
  const luan = read('kungfu/skill/xuantie-jian/luan.c');
  const qing = read('kungfu/skill/tianyu-qijian/qing.c');
  const qingliang = read('kungfu/skill/qingliang-daxuefa.c');
  const suck = read('kungfu/skill/xixing-dafa/suck.c');
  const caidi = read('d/city/wuguan/caidi.c');
  const open = read('cmds/std/open.c');
  const wall = read('d/xiangyang/walln1.c');
  const qingxin = read('kungfu/skill/qingxin-pushan.c');
  const imbue = read('cmds/skill/imbue.c');
  const hit = read('cmds/std/hit.c');
  const kill = read('cmds/std/kill.c');
  const jinchuang = read('clone/misc/jinchuang.c');
  const lonely = read('kungfu/skill/lonely-sword.c');
  const rank = read('cmds/usr/rank.c');
  const wash = read('cmds/std/wash.c');
  const shennpc = read('kungfu/class/generate/shennpc.c');
  const wproom = read('d/city/wproom.c');
  const practice = read('cmds/skill/practice.c');
  const mask = read('clone/misc/mask.c');
  check('wiki: weapon practice requires the matching weapon type',
    /query_temp\("weapon"\)[\s\S]{0,120}skill_type"\) != "whip"[\s\S]{0,80}你使用的武器不对/.test(whip));
  check('wiki: unarmed practice refuses a held weapon',
    /query_temp\("weapon"\)[\s\S]{0,120}你必须空手练习！/.test(claw));
  check('wiki: low stamina practice is gated on qi, not food or water',
    /query\("qi"\) < 40\)[\s\S]{0,80}你的体力太低了/.test(sanyin));
  check('wiki: an active powerup buff blocks a second exert powerup',
    /query_temp\("powerup"\)[\s\S]{0,60}你已经在运功中了/.test(powerup));
  check('wiki: some performs call the neili check 真气 while spending neili',
    /query\("neili"\) < 500\)[\s\S]{0,80}你的真气不够/.test(luan) && /add\("neili", -100\)/.test(luan));
  check('wiki: performs refuse a target that is no longer living',
    /! living\(target\)[\s\S]{0,80}对方都已经这样了，用不着这么费力吧/.test(qing));
  check('wiki: 内功火候太浅 is the basic force skill, not the mapped special force',
    /query_skill\("force"\) < 100\)[\s\S]{0,80}你的内功火候太浅/.test(qingliang));
  check('wiki: the attack-in-a-safe-zone prompt comes from no_fight, not from a special weapon',
    /query\("no_fight"\)[\s\S]{0,80}在这里不能攻击他人/.test(suck));
  check('wiki: chores refuse to start while the player is fighting',
    /is_fighting\(\)[\s\S]{0,80}你正在战斗中,无法专心干活!/.test(caidi));
  check('wiki: open without a target explains what the command still needs',
    /!arg \) return notify_fail\("你要打开什么？/.test(open));
  check('wiki: climbing the Xiangyang wall drains qi to zero when it is too low',
    /query\("qi"\) > 40\)[\s\S]{0,400}你太累了，还是休息一会儿吧/.test(wall) && /me->set\("qi", 0\);/.test(wall));
  check('wiki: some practices also gate on jing, not only qi',
    /query\("jing"\) < 80\)[\s\S]{0,80}你的精神不够好，没法练习了/.test(qingxin));
  check('wiki: imbue and enhance refuse to run while fighting',
    /is_fighting\(\)[\s\S]{0,80}你现在正在打架，没时间做这些事情/.test(imbue));
  check('wiki: hit without a target and in a no_fight room both refuse with their own wording',
    /! objectp\(obj = present\(arg, environment\(me\)\)\)[\s\S]{0,60}你想攻击谁/.test(hit) && /这里禁止战斗/.test(hit));
  check('wiki: kill without a target or with an absent target gives the two prompt variants',
    /你想杀谁/.test(kill) && /这里没有这个人/.test(kill));
  check('wiki: jinchuang refuses to heal when effective qi is already full',
    /eff_qi"\) == \(int\)me->query\("max_qi"\)\)[\s\S]{0,80}你现在不需要用金创药/.test(jinchuang));
  check('wiki: sword skills that require a sword check the wielded skill_type',
    /query_temp\("weapon"\)[\s\S]{0,100}skill_type"\) != "sword"[\s\S]{0,80}你必须先找一把剑才能练剑法/.test(lonely));
  check('wiki: player-lookup commands refuse unknown ids with 没有这个玩家',
    /没有这个玩家/.test(rank));
  check('wiki: wuguan chores require taking the job from the hall first',
    /query_temp\("job_name"\)\s*!=\s*"锄草"[\s\S]{0,80}你必须跟馆主领了这工作才能在这里干/.test(caidi));
  check('wiki: commands that search both inventory and room say 这里没有这样东西 when both miss',
    /present\(target, me\)[\s\S]{0,120}present\(target, environment\(me\)\)[\s\S]{0,80}这里没有这样东西/.test(wash));
  check('wiki: generated quest targets refuse ansuan and touxi',
    /accept_ansuan[\s\S]{0,120}那人警惕性好高/.test(shennpc) && /accept_touxi[\s\S]{0,120}那人警惕性好高/.test(shennpc));
  check('wiki: the pig rooms set pigging and practice refuses there',
    /set\("pigging", 1\)/.test(wproom) && /query\("pigging"\)[\s\S]{0,80}你还是专心拱猪吧/.test(practice));
  check('wiki: pretend without an argument or with an absent target asks 你想假装谁',
    /if \(! arg\)\s*return notify_fail\("你想假装谁？/.test(mask) &&
    /present\(arg, environment\(me\)\)[\s\S]{0,120}! living\(who\)[\s\S]{0,80}你想假装谁？/.test(mask));
  check('wiki: the mask needs 100 pretending levels, an adult target and a speaking non-wizard',
    /query_skill\("pretending", 1\) < 100\)[\s\S]{0,60}你拿着面具摸来摸去/.test(mask) &&
    /query\("age"\) >= 60[\s\S]{0,80}你太老了，难以扮得像/.test(mask) &&
    /! query_temp\("owner"\)\)[\s\S]{0,60}你现在并没有使用面具/.test(mask) &&
    /wizardp\(who\)\)[\s\S]{0,60}你无法假扮巫师/.test(mask) &&
    /! who->query\("can_speak"\)\)[\s\S]{0,60}好像太难了点/.test(mask));

  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({viewport: {width, height: 844}, serviceWorkers: 'block'});
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/?g=zjmud#/errors');
      await page.waitForSelector('#errors-body tr[data-s]', {timeout: 15000});
      const text = await page.locator('#errors-body').innerText();
      const wanted = ['对方都已经这样了，用不着这么费力吧？', '你使用的武器不对。', '你必须空手练习！',
        '你的体力太低了。', '你的真气不够。', '你已经在运功中了。', '你的内功火候太浅。',
        '在这里不能攻击他人。', '你正在战斗中,无法专心干活!', '你要打开什么？', '你太累了，还是休息一会儿吧。',
        '你想攻击谁？', '这里没有这个人。', '你现在不需要用金创药。', '你必须先找一把剑才能练剑法。',
        '没有这个玩家。', '你必须跟馆主领了这工作才能在这里干!', '那人警惕性好高，你难以下手。', '你还是专心拱猪吧！', '你想假装谁？',
        '你拿着面具摸来摸去，就是不会使用。', '你太老了，难以扮得像。', '你现在并没有使用面具。', '你无法假扮巫师。',
        '假扮「某人」？好像太难了点。'];
      check('wiki: errors page carries the high-frequency practice and combat prompts at ' + width,
        wanted.every((s) => text.includes(s)), wanted.filter((s) => !text.includes(s)));
      const total = await page.locator('#errors-body tr[data-s]').count();
      check('wiki: errors page count matches its rows at ' + width,
        Number(await page.locator('#errors-count').innerText()) === total, total);
      for (const [q, expect] of [['体力', '你的体力太低了。'], ['真气', '你的真气不够。'], ['武器', '你使用的武器不对。'],
        ['内功火候', '你的内功火候太浅。'], ['攻击他人', '在这里不能攻击他人。'], ['专心', '你正在战斗中,无法专心干活!'],
        ['敲', '你要打开什么？'], ['太累', '你太累了，还是休息一会儿吧。'],
        ['精神', '你的体力太低了。'], ['打架', '你正在战斗中,无法专心干活!'],
        ['攻击谁', '你想攻击谁？'], ['没有这个人', '这里没有这个人。'], ['金创药', '你现在不需要用金创药。'],
        ['找一把剑', '你必须先找一把剑才能练剑法。'], ['没有这个玩家', '没有这个玩家。'],
        ['领了这工作', '你必须跟馆主领了这工作才能在这里干!'], ['警惕性', '那人警惕性好高，你难以下手。'],
        ['拱猪', '你还是专心拱猪吧！'], ['修为不够', '你的内功火候太浅。'], ['内力不够了', '你的内力不够。'],
        ['假装', '你想假装谁？'], ['摸来摸去', '你拿着面具摸来摸去'],
        ['太老', '你太老了，难以扮得像。'], ['并没有使用面具', '你现在并没有使用面具。'],
        ['假扮巫师', '你无法假扮巫师。'], ['太难了点', '好像太难了点。'],
        ['正忙', '你正忙着呢！'], ['体力不够了', '你的体力太低了。']]) {
        await page.fill('#errors-q', q);
        await page.waitForTimeout(120);
        const rows = await page.evaluate(() => [...document.querySelectorAll('#errors-body tr[data-s]')].filter((tr) => !tr.hidden).map((tr) => tr.innerText));
        check('wiki: searching 「' + q + '」 finds the matching prompt at ' + width,
          rows.some((r) => r.includes(expect)), rows.length);
        check('wiki: every visible row contains 「' + q + '」 at ' + width,
          rows.every((r) => r.includes(q)), rows);
      }
      await page.fill('#errors-q', '不存在的词xyz');
      await page.waitForTimeout(120);
      const emptyState = await page.evaluate(() => ({
        count: document.querySelector('#errors-count')?.textContent,
        visible: [...document.querySelectorAll('#errors-body tr[data-s]')].filter((tr) => !tr.hidden).length,
        note: [...document.querySelectorAll('main p.noresult')].filter((p) => !p.hidden).map((p) => p.textContent).join('|'),
      }));
      check('wiki: a search with no match explains the empty result at ' + width,
        emptyState.count === '0' && emptyState.visible === 0 && /没有匹配的条目/.test(emptyState.note), emptyState);
      await page.fill('#errors-q', '');
      await page.waitForTimeout(120);
      check('wiki: clearing the search hides the empty-result note at ' + width,
        await page.evaluate(() => [...document.querySelectorAll('main p.noresult')].every((p) => p.hidden)));
      check('wiki: clearing the search restores every row at ' + width,
        Number(await page.locator('#errors-count').innerText()) === total);
      check('wiki: errors page has no page errors or horizontal overflow at ' + width,
        errors.length === 0 && await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth <= 1), errors);
    } finally { await ctx.close(); }
  }
}
