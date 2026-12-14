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
  const learnc = read('cmds/skill/learn.c');
  const eat = read('cmds/std/eat.c');
  const drink = read('cmds/std/drink.c');
  const usec = read('cmds/std/use.c');
  const applyc = read('cmds/std/apply.c');
  const goc = read('cmds/std/go.c');
  const drive = read('cmds/std/drive.c');
  const follow = read('cmds/std/follow.c');
  const roomc = read('inherit/room/room.c');
  const lookc = read('cmds/std/look.c');
  const touxi = read('cmds/std/touxi.c');
  const ansuan = read('cmds/std/ansuan.c');
  const gbeg = read('cmds/std/gbeg.c');
  const wear = read('cmds/std/wear.c');
  const wield = read('cmds/std/wield.c');
  const hand = read('cmds/std/hand.c');
  const removec = read('cmds/std/remove.c');
  const unwield = read('cmds/std/unwield.c');
  const give = read('cmds/std/give.c');
  const drop = read('cmds/std/drop.c');
  const sleepc = read('cmds/std/sleep.c');
  const special = read('cmds/std/special.c');
  const mask = read('clone/misc/mask.c');
  const study = read('cmds/skill/study.c');
  const getc = read('cmds/std/get.c');
  const mudcfg = read('include/config.h');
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
  check('wiki: practice needs enable, basic above special, and 1-9999 times',
    /is_fighting\(\)[\s\S]{0,80}你已经在战斗中了，学一点实战经验吧/.test(practice) &&
    /query_skill_mapped\(base_skname\)[\s\S]{0,60}你只能练习用 enable 指定的特殊技能/.test(practice) &&
    /skill < 1\)[\s\S]{0,60}你好像还没有学过这项技能/.test(practice) &&
    /skill_basic < 1\)[\s\S]{0,60}一窍不通/.test(practice) &&
    /skill_basic <= skill\)[\s\S]{0,120}火候不够/.test(practice) &&
    /times < 1 \|\| times > 9999[\s\S]{0,60}练习次数必须大于1次/.test(practice));
  check('wiki: practice gain is basic/5+1 with practice_room and db_exp bonuses',
    /tmpi = \(skill_basic \/ 5 \+ 1\)/.test(practice) && /practice_room/.test(practice) &&
    /tmpi \*= 2/.test(practice) && /tmpi = tmpi\*6\/5/.test(practice));
  check('wiki: practice refuses no_learn/no_fight rooms and auto-continues remaining uses',
    /query\("no_learn"\) \|\| environment\(me\)->query\("no_fight"\)[\s\S]{0,60}你无法在这个地方安心练习/.test(practice) &&
    /pending\/auto_lian/.test(practice) && /call_out\("auto_lian",1/.test(practice));
  check('wiki: learn checks the teacher, skill level and betrayer penalty with distinct prompts',
    /t == me->query_temp\("time\/learn"\)[\s\S]{0,80}你刚刚才学习过/.test(learnc) &&
    /is_fighting\(\)[\s\S]{0,60}临阵磨枪/.test(learnc) &&
    /present\(teacher, environment\(me\)\)[\s\S]{0,80}你要向谁求教/.test(learnc) &&
    /! living\(ob\)[\s\S]{0,60}弄醒/.test(learnc) &&
    /! master_skill = ob->query_skill\(skill, 1\)[\s\S]{0,60}必须找别人学了/.test(learnc) &&
    /my_skill >= master_skill[\s\S]{0,60}已经不输你师父了/.test(learnc) &&
    /betrayer\/times"\) \* 2[\s\S]{0,80}叛师经历/.test(learnc));
  check('wiki: learn gates on potential, sub-skills and force compatibility',
    /learned_points"\)\) < times[\s\S]{0,60}潜能不够学习这么多次/.test(learnc) &&
    /没有必要再单独学习" \+ to_chinese/.test(learnc) &&
    /你不散了" \+ to_chinese\(skill_name\)/.test(learnc));
  check('wiki: eat/drink/use share the container search prompts',
    /你要吃什么东西/.test(eat) && /翻遍了身上带的东西，也没找到想要的/.test(eat) &&
    /你要抢劫啊/.test(eat) && /你要喝什么东西/.test(drink) && /你要使用什么东西/.test(usec));
  check('wiki: apply/use refuse missing items and used-up items with their own wording',
    /身上没有这样东西，附近也没有/.test(applyc) && /已经用完了/.test(applyc) && /怎么用/.test(applyc));
  check('wiki: go refuses overload, busy, missing exits and wrong directions with distinct prompts',
    /你的负荷过重，动弹不得/.test(goc) && /你的动作还没有完成，不能移动/.test(goc) &&
    /你哪里也去不了/.test(goc) && /这个方向没有出路/.test(goc) && /没法骑在座骑上过去/.test(goc));
  check('wiki: drive checks the cart, direction, combat and busy states',
    /你要赶什么/.test(drive) && /你要往哪个方向赶/.test(drive) && /不是能驱使的车辆/.test(drive) &&
    /没空赶车/.test(drive) && /先等等吧/.test(drive));
  check('wiki: follow requires a character, someone else and a teammate for players',
    /跟随自己/.test(follow) && /只有同一个队伍的玩家才可以跟随/.test(follow) && /什么？跟随/.test(follow));
  check('wiki: doors refuse missing directions and already open/closed states with distinct wording',
    /这个方向没有门/.test(roomc) && /已经是开着的了/.test(roomc) && /已经是关着的了/.test(roomc) &&
    /你要关闭什么/.test(read('cmds/std/close.c')) && /你要打开什么/.test(read('cmds/std/open.c')));
  check('wiki: look supports of me/here and only shows equipped or handed items of others',
    /sscanf\(arg, "%s of %s", objid, where\)/.test(lookc) && /where == "here"/.test(lookc) &&
    /where == "me"/.test(lookc) && /query\("equipped"\)[\s\S]{0,100}handing/.test(lookc) &&
    /这人好像并没有漏出来你想看的东西啊/.test(lookc));
  check('wiki: touxi and ansuan refuse combat, busy, non-living and guarded targets with distinct prompts',
    /你已经在战斗中了，还想偷袭/.test(touxi) && /那并不是生物/.test(touxi) &&
    /得着偷袭吗/.test(touxi) && /比武你要偷袭/.test(touxi) &&
    /指令格式：ansuan <人物> at <方向>/.test(ansuan) && /那里禁止暗算/.test(ansuan) &&
    /暗算不了别人/.test(ansuan) && /附近有帮手，不方便下手暗算/.test(ansuan));
  check('wiki: begging is gang-only and refuses safe rooms, teammates and combat',
    /family_name"\) != "丐帮"[\s\S]{0,60}只有乞丐才能乞讨/.test(gbeg) &&
    /no_beg"\)[\s\S]{0,80}叫化子能来讨饭/.test(gbeg) &&
    /begging"\)[\s\S]{0,60}已经在向人家乞讨/.test(gbeg) &&
    /family_name"\) == "丐帮"[\s\S]{0,60}不能向乞丐乞讨/.test(gbeg) &&
    /is_fighting\(\)[\s\S]{0,60}一边打架一边要饭/.test(gbeg));
  check('wiki: wear/wield/hand/remove/unwield each expose their own missing and already-equipped prompts',
    /你要穿戴什么/.test(wear) && /你已经装备著了/.test(wear) && /这是女人的衣衫/.test(wear) &&
    /你要装备什么武器/.test(wield) && /你已经装备着了/.test(wield) &&
    /你要拿出什么东西/.test(hand) && /你本来就什么都没有拿啊/.test(hand) &&
    /你不是正拿着它吗/.test(hand) && /你双手都拿着武器/.test(hand) && /你正装备着它呢/.test(hand) &&
    /你要脱掉什么/.test(removec) && /你并没有装备这样东西。/.test(removec) &&
    /你要放下什么/.test(unwield) && /你并没有装备这样东西作为武器/.test(unwield));
  check('wiki: give offers an item menu and refuses self, sleepers and no_accept targets',
    /present\(arg,environment\(me\)\)/.test(give) && /请选择你要给予/.test(give) &&
    /你自己给自己东西干吗/.test(give) && /等人家醒了再说/.test(give) && /人家现在不想要什么东西/.test(give) &&
    /你正骑着它呢/.test(give) && /不能被分开给人/.test(give));
  check('wiki: drop refuses no_drop items, split items and zero/over-counts',
    /你要丢下什么东西/.test(drop) && /不能被丢弃/.test(drop) && /不能被分开丢弃/.test(drop) &&
    /东西的数量至少是一个/.test(drop) && /你没有那么多的/.test(drop));
  check('wiki: sleep refuses wrong rooms, combat, near-coma and conditions that break rest',
    /这里不是你能睡的地方/.test(sleepc) && /战斗中不能睡觉/.test(sleepc) &&
    /你现在接近昏迷，睡不着觉/.test(sleepc) && /min_qi_needed/.test(sleepc) && /辗转难眠/.test(sleepc));
  check('wiki: get refuses own body, other bodies and bad counts with distinct prompts',
    /你要搜自己的身/.test(getc) && /你不能搜身/.test(getc) &&
    /东西的个数至少是一个/.test(getc) && /这里没有那麽多的/.test(getc) && /你找不到 " \+ from/.test(getc));
  check('wiki: special refuses busy, unknown ids and missing skill files with distinct prompts',
    /不能使用特技/.test(special) && /你不会这种特技啊/.test(special) &&
    /好像没有这种特技/.test(special) && /什么特技都不会哦/.test(special) && /还没有出生呐/.test(special));
  check('wiki: pretend without an argument or with an absent target asks 你想假装谁',
    /if \(! arg\)\s*return notify_fail\("你想假装谁？/.test(mask) &&
    /present\(arg, environment\(me\)\)[\s\S]{0,120}! living\(who\)[\s\S]{0,80}你想假装谁？/.test(mask));
  check('wiki: the mask needs 100 pretending levels, an adult target and a speaking non-wizard',
    /query_skill\("pretending", 1\) < 100\)[\s\S]{0,60}你拿着面具摸来摸去/.test(mask) &&
    /query\("age"\) >= 60[\s\S]{0,80}你太老了，难以扮得像/.test(mask) &&
    /! query_temp\("owner"\)\)[\s\S]{0,60}你现在并没有使用面具/.test(mask) &&
    /wizardp\(who\)\)[\s\S]{0,60}你无法假扮巫师/.test(mask) &&
    /! who->query\("can_speak"\)\)[\s\S]{0,60}好像太难了点/.test(mask));
  check('wiki: study refuses while fighting and in no_learn/no_study rooms, but not in no_fight rooms',
    /is_fighting\(\)[\s\S]{0,80}你无法在战斗中专心下来研读新知/.test(study) &&
    /environment\(me\)->query\("no_learn"\) \|\| environment\(me\)->query\("no_study"\)[\s\S]{0,60}你无法在这个地方安心读书/.test(study) &&
    /times < 1 \|\| times > 9999[\s\S]{0,60}读书次数最少一次/.test(study));
  check('wiki: study checks inventory, literacy and the skill range with distinct prompts',
    /present\(book_name, me\)[\s\S]{0,60}没这本书可读啊/.test(study) &&
    /query_skill\("literate", 1\)[\s\S]{0,60}你是个文盲/.test(study) &&
    /skill\/max_skill"\)\)[\s\S]{0,120}太浅了/.test(study) &&
    /skill\/min_skill"\)\)[\s\S]{0,120}理解还太浅/.test(study));
  check('wiki: book study is capped by combat experience for martial skills',
    /can_improve_skill\(sname\)[\s\S]{0,120}总是无法领会/.test(study));
  check('wiki: get all is wizard-only and non-equipped items are capped at 20',
    /wiz_level\(me\) < 3\)[\s\S]{0,60}每次只能拿一样东西/.test(getc) &&
    /sizeof\(obs\) >= MAX_ITEM_CARRIED[\s\S]{0,120}你身上的东西实在是太多了/.test(getc) &&
    /#define MAX_ITEM_CARRIED\s+20/.test(mudcfg) &&
    /present\(arg, env\)\)\s*\|\| living\(obj\)[\s\S]{0,60}你附近没有这样东西/.test(getc));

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
        '在这里不能攻击他人。', '你正在战斗中,无法专心干活!', '正在战斗中，不能使用', '你要打开什么？', '你太累了，还是休息一会儿吧。',
        '你想攻击谁？', '这里没有这个人。', '你现在不需要用金创药。', '你必须先找一把剑才能练剑法。',
        '没有这个玩家。', '你必须跟馆主领了这工作才能在这里干!', '那人警惕性好高，你难以下手。', '你还是专心拱猪吧！', '你想假装谁？',
        '你拿着面具摸来摸去，就是不会使用。', '你太老了，难以扮得像。', '你现在并没有使用面具。', '你无法假扮巫师。',
        '假扮「某人」？好像太难了点。', '你要读什么？', '没这本书可读啊？', '你无法从这样东西学到任何东西。',
        '你无法在战斗中专心下来研读新知！', '你无法在这个地方安心读书。',
        '你刚刚才读过书（如果你要连续读书，可以指明读书的次数）。', '读书次数最少一次，最多也不能超过一万次。',
        '你研读了一会儿，但是发现上面所说的对你而言都太浅了，没有学到任何东西。',
        '你研读了一会儿，但是却发现你对这门技能的理解还太浅，结果毫无收获。',
        '也许是缺乏实战经验，总是无法领会。', '你是个文盲，先学点文化(literate)吧。',
        '你现在太累了，结果一行也没有看下去。', '你要捡起什麽东西？', '你附近没有这样东西。',
        '这里没有这样东西。', '每次只能拿一样东西。', '你身上的东西实在是太多了，没法再拿东西了。',
        '你刚刚才练习过（如果你要连续练习，可以指明练习的次数）。', '你已经在战斗中了，学一点实战经验吧。',
        '你无法在这个地方安心练习。', '练习次数必须大于1次，但不能超过9999次。',
        '你只能练习用 enable 指定的特殊技能。', '你好像还没有学过这项技能吧？最好先去请教别人。',
        '你对这方面的技能还是一窍不通，最好从先从基本学起。',
        '你的基本功夫火候不够，难以继续提升这门特殊武功。',
        '也许是缺乏实战经验，你的练习总没法进步。',
        '你刚刚才学习过（如果你要连续学习，可以指明学习的次数）。', '学习次数最少一次，最多也不能超过一万次。',
        '临阵磨枪？来不及啦。', '你要向谁求教？', '嗯....你得先把某某弄醒再说。',
        '这项技能你恐怕必须找别人学了。', '这项技能你的程度已经不输你师父了。',
        '某某皱了皱眉头，不禁想起你过去的叛师经历。', '依你目前的能力，没有办法学习这种技能。',
        '你的潜能不够学习这么多次了。', '你现在没有必要再单独学习某某了。',
        '你不散了某某，怎么学习这门内功？',
        '你要吃什么东西？', '你要喝什么东西？', '你要使用什么东西？',
        '你翻遍了身上带的东西，也没找到想要的。', '你身上没有这样容具，附近也没有。', '你要抢劫啊？',
        '某某里面什么都没有啊。', '你身上没有这样东西，附近也没有。', '某某已经用完了。', '怎么用某某？',
        '你要往哪个方向走？', '你的负荷过重，动弹不得。', '你的动作还没有完成，不能移动。', '你哪里也去不了。',
        '这个方向没有出路。', '这个方向没法骑在座骑上过去。', '你要赶什么？', '你要往哪个方向赶？',
        '你看清楚了，这不是能驱使的车辆！', '你不能往这个方向赶车。', '你现在正在和人家动手，没空赶车。',
        '你上一个动作还没有完成，先等等吧。', '什么？跟随某某。', '跟随自己？',
        '只有同一个队伍的玩家才可以跟随。', '你要关闭什么？', '这个方向没有门。',
        '大门已经是开着的了。', '大门已经是关着的了。', '你要敲什么？',
        '你要看什么？', '你要看哪里的东西？', '这人好像并没有漏出来你想看的东西啊。',
        '那里没有这样东西。', '这里只有灰蒙蒙地一片，什么也没有。',
        '你想偷袭谁？', '你已经在战斗中了，还想偷袭？', '你的动作还没有完成，不能偷袭。',
        '看清楚一点，那并不是生物。', '某某都已经这样了，你还用得着偷袭吗？',
        '人家比武你要偷袭？真是太不要脸了。', '指令格式：ansuan <人物> at <方向>',
        '这个方向没有此人。', '那里禁止暗算。', '你无法集中精力，暗算不了别人。',
        '某某附近有帮手，不方便下手暗算。',
        '只有乞丐才能乞讨！', '这里不是你叫化子能来讨饭的地方！', '你已经在向人家乞讨了！',
        '你想乞讨的对象不在这里。', '你不能向乞丐乞讨！', '一边打架一边要饭？你真是活腻了！',
        '你要穿戴什么？', '你要装备什么武器？', '你要拿出什么东西？', '你要脱掉什么？', '你要放下什么？',
        '你已经装备著了。', '你已经装备着了。', '你并没有装备这样东西。',
        '你并没有装备这样东西作为武器。', '你本来就什么都没有拿啊？', '你不是正拿着它吗？',
        '你双手都拿着武器，没有办法再拿着某某了。', '你正装备着它呢！',
        '这是女人的衣衫，你一个大男人也想穿，羞也不羞？',
        '你要给谁什么东西？', '毛病！你自己给自己东西干吗？', '你还是得等人家醒了再说吧。',
        '人家现在不想要什么东西。', '你正骑着它呢。', '你要丢下什么东西？',
        '某某不能被丢弃。', '某某不能被分开丢弃。', '某某不能被分开给人。',
        '东西的数量至少是一个。', '你没有那么多的某某。',
        '这里不是你能睡的地方！', '战斗中不能睡觉！', '你现在接近昏迷，睡不着觉。',
        '你想合上眼睛好好睡上一觉，可是',
        '你现在忙着呢，不能使用特技。', '你不会这种特技啊！', '好像没有这种特技...',
        '某某现在好像什么特技都不会哦。', '某某还没有出生呐，会什么特技？',
        '你找不到某某这样东西。', '毛病！你要搜自己的身？', '你不能搜身。',
        '东西的个数至少是一个。', '这里没有那麽多的某某。', '系统特殊物品刷新，你身上的…消失了！'];
      check('wiki: errors page carries the high-frequency practice and combat prompts at ' + width,
        wanted.every((s) => text.includes(s)), wanted.filter((s) => !text.includes(s)));
      const total = await page.locator('#errors-body tr[data-s]').count();
      check('wiki: errors page count matches its rows at ' + width,
        Number(await page.locator('#errors-count').innerText()) === total, total);
      for (const [q, expect] of [['体力', '你的体力太低了。'], ['真气', '你的真气不够。'], ['武器', '你使用的武器不对。'],
        ['内功火候', '你的内功火候太浅。'], ['攻击他人', '在这里不能攻击他人。'], ['专心', '你正在战斗中,无法专心干活!'],
        ['敲', '你要打开什么？'], ['太累', '你太累了，还是休息一会儿吧。'],
        ['精神', '你的体力太低了。'], ['打架', '你正在战斗中,无法专心干活!'],
        ['不能使用', '正在战斗中，不能使用'], ['弄坏了胃', '你边打架边吃东西也不怕弄坏了胃！'],
        ['特殊物品刷新', '系统特殊物品刷新，你身上的…消失了！'],
        ['攻击谁', '你想攻击谁？'], ['没有这个人', '这里没有这个人。'], ['金创药', '你现在不需要用金创药。'],
        ['找一把剑', '你必须先找一把剑才能练剑法。'], ['没有这个玩家', '没有这个玩家。'],
        ['领了这工作', '你必须跟馆主领了这工作才能在这里干!'], ['警惕性', '那人警惕性好高，你难以下手。'],
        ['拱猪', '你还是专心拱猪吧！'], ['修为不够', '你的内功火候太浅。'], ['内力不够了', '你的内力不够。'],
        ['假装', '你想假装谁？'], ['摸来摸去', '你拿着面具摸来摸去'],
        ['太老', '你太老了，难以扮得像。'], ['并没有使用面具', '你现在并没有使用面具。'],
        ['假扮巫师', '你无法假扮巫师。'], ['太难了点', '好像太难了点。'],
        ['读什么', '你要读什么？'], ['没这本书', '没这本书可读啊？'], ['学到任何东西', '你无法从这样东西学到任何东西。'],
        ['安心读书', '你无法在这个地方安心读书。'], ['刚刚才读过书', '你刚刚才读过书'],
        ['一万次', '读书次数最少一次'], ['太浅了', '上面所说的对你而言都太浅了'],
        ['理解还太浅', '理解还太浅'], ['无法领会', '总是无法领会'], ['文盲', '你是个文盲'],
        ['一行也没有看下去', '你现在太累了，结果一行也没有看下去。'],
        ['捡起', '你要捡起什麽东西？'], ['附近没有', '你附近没有这样东西。'],
        ['每次只能拿一样', '每次只能拿一样东西。'], ['东西实在是太多', '你身上的东西实在是太多了'],
        ['这里没有这样东西', '这里没有这样东西。'],
        ['练习次数', '练习次数必须大于1次'], ['enable 指定', '你只能练习用 enable 指定的特殊技能。'],
        ['一窍不通', '你对这方面的技能还是一窍不通'], ['练习总没法进步', '你的练习总没法进步。'],
        ['练习过', '你刚刚才练习过'], ['安心练习', '你无法在这个地方安心练习。'],
        ['学习次数', '学习次数最少一次'], ['临阵磨枪', '临阵磨枪？来不及啦。'], ['向谁求教', '你要向谁求教？'],
        ['弄醒', '你得先把'], ['找别人学', '必须找别人学了。'], ['不输你师父', '已经不输你师父了。'],
        ['叛师', '叛师经历。'], ['没有办法学习', '依你目前的能力'], ['潜能不够学习', '你的潜能不够学习这么多次了。'],
        ['没有必要再单独学习', '你现在没有必要再单独学习'], ['怎么学习', '你不散了某某，怎么学习这门内功？'],
        ['吃什么东西', '你要吃什么东西？'], ['喝什么东西', '你要喝什么东西？'], ['使用什么东西', '你要使用什么东西？'],
        ['翻遍了身上', '你翻遍了身上带的东西'], ['抢劫', '你要抢劫啊？'], ['里面什么都没有', '某某里面什么都没有啊。'],
        ['附近也没有', '你身上没有这样东西，附近也没有。'], ['已经用完了', '某某已经用完了。'], ['怎么用', '怎么用某某？'],
        ['负荷过重', '你的负荷过重，动弹不得。'], ['不能移动', '你的动作还没有完成，不能移动。'],
        ['哪里也去不了', '你哪里也去不了。'], ['没有出路', '这个方向没有出路。'],
        ['座骑上过去', '这个方向没法骑在座骑上过去。'], ['赶什么', '你要赶什么？'],
        ['赶车', '你不能往这个方向赶车。'], ['跟随自己', '跟随自己？'],
        ['同一个队伍', '只有同一个队伍的玩家才可以跟随。'],
        ['关闭什么', '你要关闭什么？'], ['没有门', '这个方向没有门。'],
        ['已经是开着的了', '大门已经是开着的了。'], ['已经是关着的了', '大门已经是关着的了。'],
        ['敲什么', '你要敲什么？'], ['看哪里的东西', '你要看哪里的东西？'],
        ['漏出来', '这人好像并没有漏出来'], ['灰蒙蒙', '这里只有灰蒙蒙地一片'], ['看什么', '你要看什么？'],
        ['偷袭谁', '你想偷袭谁？'], ['还想偷袭', '你已经在战斗中了，还想偷袭？'],
        ['不能偷袭', '你的动作还没有完成，不能偷袭。'], ['并不是生物', '看清楚一点，那并不是生物。'],
        ['用得着偷袭', '某某都已经这样了，你还用得着偷袭吗？'], ['比武你要偷袭', '人家比武你要偷袭？'],
        ['ansuan', '指令格式：ansuan <人物> at <方向>'], ['这个方向没有此人', '这个方向没有此人。'],
        ['禁止暗算', '那里禁止暗算。'], ['暗算不了别人', '你无法集中精力，暗算不了别人。'],
        ['附近有帮手', '某某附近有帮手，不方便下手暗算。'],
        ['只有乞丐', '只有乞丐才能乞讨！'], ['叫化子', '这里不是你叫化子能来讨饭的地方！'],
        ['已经在向人家乞讨', '你已经在向人家乞讨了！'], ['乞讨的对象', '你想乞讨的对象不在这里。'],
        ['向乞丐乞讨', '你不能向乞丐乞讨！'], ['一边打架一边要饭', '一边打架一边要饭？'],
        ['穿戴什么', '你要穿戴什么？'], ['装备什么武器', '你要装备什么武器？'], ['拿出什么东西', '你要拿出什么东西？'],
        ['脱掉什么', '你要脱掉什么？'], ['放下什么', '你要放下什么？'], ['装备著了', '你已经装备著了。'],
        ['装备着了', '你已经装备着了。'], ['并没有装备这样东西', '你并没有装备这样东西。'],
        ['作为武器', '你并没有装备这样东西作为武器。'], ['什么都没有拿', '你本来就什么都没有拿'],
        ['正拿着它', '你不是正拿着它吗？'], ['双手都拿着武器', '你双手都拿着武器'],
        ['正装备着它', '你正装备着它呢！'], ['女人的衣衫', '这是女人的衣衫'],
        ['给谁什么东西', '你要给谁什么东西？'], ['给自己东西', '你自己给自己东西干吗？'],
        ['等人家醒了', '你还是得等人家醒了再说吧。'], ['不想要什么东西', '人家现在不想要什么东西。'],
        ['骑着它', '你正骑着它呢。'], ['丢下什么', '你要丢下什么东西？'], ['不能被丢弃', '某某不能被丢弃。'],
        ['分开丢弃', '某某不能被分开丢弃。'], ['分开给人', '某某不能被分开给人。'],
        ['数量至少是一个', '东西的数量至少是一个。'], ['没有那么多的', '你没有那么多的'],
        ['不是你能睡', '这里不是你能睡的地方！'], ['不能睡觉', '战斗中不能睡觉！'],
        ['接近昏迷', '你现在接近昏迷，睡不着觉。'], ['辗转难眠', '你想合上眼睛好好睡上一觉，可是'],
        ['不会这种特技', '你不会这种特技啊！'], ['没有这种特技', '好像没有这种特技...'],
        ['什么特技都不会', '某某现在好像什么特技都不会哦。'], ['会什么特技', '某某还没有出生呐，会什么特技？'],
        ['不能使用特技', '你现在忙着呢，不能使用特技。'],
        ['你找不到', '你找不到某某这样东西。'], ['搜自己的身', '你要搜自己的身？'],
        ['你不能搜身', '你不能搜身。'], ['个数至少是一个', '东西的个数至少是一个。'],
        ['没有那麽多', '这里没有那麽多的某某。'],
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
      await page.goto(base + 'wiki/?g=zjmud#/books');
      await page.waitForSelector('main h2', {timeout: 15000});
      const booksText = await page.locator('main').innerText();
      check('wiki: books page warns about no_learn rooms and corrects the help wording at ' + width,
        booksText.includes('no_learn') && booksText.includes('剁人场') && booksText.includes('与源码相反'));
      await page.goto(base + 'wiki/?g=zjmud#/weight');
      await page.waitForSelector('main h2', {timeout: 15000});
      const weightText = await page.locator('main').innerText();
      check('wiki: weight page explains the 20-item cap and wizard-only get all at ' + width,
        weightText.includes('20 件') && weightText.includes('MAX_ITEM_CARRIED') && weightText.includes('get all'));
      await page.goto(base + 'wiki/?g=zjmud#/train');
      await page.waitForSelector('main h2', {timeout: 15000});
      const trainText = await page.locator('main').innerText();
      check('wiki: train page explains practice, its gains and the basic-vs-special rule at ' + width,
        trainText.includes('练习：练招和「青出于蓝」') && trainText.includes('基本功夫÷5 + 1') &&
        trainText.includes('基本功夫必须比特殊功夫等级高') && trainText.includes('no_fight'));
      await page.goto(base + 'wiki/?g=zjmud#/quick');
      await page.waitForSelector('main h2', {timeout: 15000});
      const quickText = await page.locator('main').innerText();
      check('wiki: quick card explains the full look syntax at ' + width,
        quickText.includes('look 的完整写法') && quickText.includes('of me') &&
        quickText.includes('of here') && quickText.includes('漏出来'));
    } finally { await ctx.close(); }
  }
}
