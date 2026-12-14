// 近期新增/加固的 wiki 页面：守门、挂机任务、内部模块、经济价格链、动态产出，以及 320px 移动端回归。
// 单独放成模块，WIKI_ONLY=1 的百科回归也会跑到（smoke.mjs 里的 zjmudExtras 只在完整游戏流程里跑）。
export async function wikiRecentPagesChecks(browser, BASE, check) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN' });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(e.message));
  const open = async (route) => {
    const prevTxt = await pg.evaluate(() => (document.querySelector('main')?.innerText || '').slice(0, 80)).catch(() => '');
    await pg.goto(BASE + 'wiki/?g=zjmud#' + route, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction((h) => decodeURIComponent(location.hash) === decodeURIComponent(h), '#' + route, { timeout: 10000 }).catch(() => {});
    // 路由切换后正文可能还是上一页；等它换成新内容，避免读到上一页。
    await pg.waitForFunction(([h, prev]) => decodeURIComponent(location.hash) === decodeURIComponent(h) &&
      ((document.querySelector('main')?.innerText || '').slice(0, 80) !== prev), ['#' + route, prevTxt], { timeout: 6000 }).catch(() => {});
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
  const fbTxt = await open('/fuben');
  check('zjmud: 副本页列出源码掉落名单、概率和宝箱',
    /副本里能拿到什么/.test(fbTxt) && /30% 出一件/.test(fbTxt) && /大宝箱/.test(fbTxt) && /金砂/.test(fbTxt) && /canglong/.test(fbTxt),
    fbTxt.slice(fbTxt.indexOf('副本里能拿到什么'), fbTxt.indexOf('副本里能拿到什么') + 160));
  const jsTxt = await open('/item/%2Fclone%2Fshizhe%2Fjinsha');
  check('zjmud: 副本掉落的物品页回链到副本名单',
    /金砂/.test(jsTxt) && /副本掉落/.test(jsTxt) && /大宝箱/.test(jsTxt) && /75%/.test(jsTxt),
    jsTxt.slice(0, 160));
  const hfTxt = await open('/npc/%2Fd%2Ffuben%2Fnpc%2Fhanfei');
  check('zjmud: 副本 NPC 页也列出随机掉落名单',
    /悍匪/.test(hfTxt) && /倒下会掉/.test(hfTxt) && /葡萄/.test(hfTxt) && /30%/.test(hfTxt) && /random_ob/.test(hfTxt),
    hfTxt.slice(hfTxt.indexOf('倒下会掉'), hfTxt.indexOf('倒下会掉') + 120));
  const lfTxt = await open('/learn/' + encodeURIComponent('关外胡家'));
  check('zjmud: 没有数值门槛的师父会照原文列出拒绝文案',
    /胡斐/.test(lfTxt) && /只有拒绝文案/.test(lfTxt) && /你不是我们胡家的人/.test(lfTxt),
    lfTxt.slice(0, 160));
  const fbItems = await open('/items?f=fuben');
  check('zjmud: 物品页能筛出副本掉落并给出概率说明',
    /副本掉落/.test(fbItems) && /葡萄/.test(fbItems) && /金砂/.test(fbItems) && /switch 分支折算/.test(fbItems),
    fbItems.slice(0, 160));
  await open('/item/%2Fclone%2Fmedicine%2Fdieda');
  const itemSrc = await pg.evaluate(() => [...document.querySelectorAll('a.srclink')].map((a) => a.href).find((h) => /clone\/medicine\/dieda\.c$/.test(h)) || '');
  check('zjmud: 详情页出处链回仓库里的源码文件',
    /^https:\/\/github\.com\/szluyu99\/zjmud\/blob\/main\/games\/zjmud\/mudlib\/clone\/medicine\/dieda\.c$/.test(itemSrc),
    itemSrc);
  const gsTxt = await open('/gossip');
  const gsRows = await pg.evaluate(() => document.querySelectorAll('#gossip-body tr').length);
  check('zjmud: 江湖闲话按地方汇总 NPC 台词',
    /江湖闲话/.test(gsTxt) && /台词/.test(gsTxt) && gsRows >= 150,
    'rows=' + gsRows + ' ' + gsTxt.slice(0, 120));
  const lkTxt = await open('/looks');
  const lkRows = await pg.evaluate(() => document.querySelectorAll('#looks-body tr').length);
  check('zjmud: 房间细节汇总额外 look、动作和钓鱼点',
    /房间细节/.test(lkTxt) && lkRows >= 300 && /能钓鱼/.test(lkTxt),
    'rows=' + lkRows + ' ' + lkTxt.slice(0, 120));
  const ckTxt = await open('/check');
  check('zjmud: 没出口房间按入口和场景给出判断',
    /只进不出|运行时场景|孤岛/.test(ckTxt) && /按静态出口和入口计数分类/.test(ckTxt),
    ckTxt.slice(ckTxt.indexOf('没出口'), ckTxt.indexOf('没出口') + 160));
  const footTxt = await pg.evaluate(() => (document.getElementById('wikifoot')?.innerText || '').replace(/\s+/g, ' '));
  check('zjmud: 页面底部写明数据构建时间与口径入口',
    /资料构建于/.test(footTxt) && /版本变化/.test(footTxt) && /数据口径/.test(footTxt),
    footTxt.slice(0, 160));
  const boxTxt = await open('/item/%2Fclone%2Fbox%2Fchuji_box');
  check('zjmud: 宝箱页列出打开时会随机得到的名单',
    /打开会得到什么/.test(boxTxt) && /白银/.test(boxTxt) && /新丁剑/.test(boxTxt) && /随机取一件/.test(boxTxt),
    boxTxt.slice(0, 160));
  const onTxt = await open('/oldnew');
  const onRows = await pg.evaluate(() => document.querySelectorAll('main table tbody tr').length);
  check('zjmud: 旧版对照页并列零引用文件与现役同名版本',
    /旧版与现役对照/.test(onTxt) && /有同名替代/.test(onTxt) && onRows >= 100,
    'rows=' + onRows + ' ' + onTxt.slice(0, 120));
  const tpTxt = await open('/topics');
  check('zjmud: 问话总表补上会给物品、教武功和打记号的汇总',
    /问话和交付会改变什么/.test(tpTxt) && /给物品/.test(tpTxt) && /教武功/.test(tpTxt) && /打记号/.test(tpTxt),
    tpTxt.slice(0, 160));
  const tplTxt = await open('/npc/%2Fkungfu%2Fclass%2Fgenerate%2Fquestnpc');
  check('zjmud: 生成人物模板页标明名字和描述是运行时拼的',
    /生成人物/.test(tplTxt) && /模板/.test(tplTxt),
    tplTxt.slice(0, 160));
  const medTxt = await open('/medicine');
  const medRows = await pg.evaluate(() => document.querySelectorAll('#med-body tr').length);
  check('zjmud: 丹药页列出源码里的回复量、上限和冷却',
    /丹药与药效/.test(medTxt) && medRows >= 80 && /白虎夺命丹/.test(medTxt) && /冷却/.test(medTxt),
    'rows=' + medRows + ' ' + medTxt.slice(0, 140));
  const spTxt = await open('/special');
  check('zjmud: 天赋特技页写清出生随机、主动与被动效果',
    /天赋特技/.test(spTxt) && /1\/30/.test(spTxt) && /杀气/.test(spTxt) && /驻颜/.test(spTxt) && /special hatred/.test(spTxt),
    spTxt.slice(0, 160));
  const foodTxt = await open('/food');
  const foodRows = await pg.evaluate(() => document.querySelectorAll('#food-body tr').length);
  check('zjmud: 食物饮水页列出每口回复量和口数',
    /食物与饮水/.test(foodTxt) && foodRows >= 150 && /烤鸡腿/.test(foodTxt) && /口/.test(foodTxt),
    'rows=' + foodRows + ' ' + foodTxt.slice(0, 140));
  check('zjmud: 食物饮水页写清 eat/drink 一次会连吃几口',
    /一次 eat／drink 到底吃几口/.test(foodTxt) && /不是一口/.test(foodTxt) && /固定 \+30/.test(foodTxt) &&
      /plant/.test(foodTxt) && /auto_drinkout/.test(foodTxt) && /drunk_apply/.test(foodTxt) && /臂力 × 10 \+ 100/.test(foodTxt),
    foodTxt.slice(0, 140));
  const medItem = await open('/item/%2Fclone%2Fmedicine%2Fbaihu');
  check('zjmud: 丹药物品页把药效写出来',
    /白虎夺命丹/.test(medItem) && /药效（源码）/.test(medItem) && /气血回满/.test(medItem) && /冷却 120 秒/.test(medItem),
    medItem.slice(0, 180));
  const oddItem = await open('/item/%2Fclone%2Fbaoshi%2Fagate');
  check('zjmud: 单位乱码按源码原样说明，不冒充正常单位',
    /玛瑙/.test(oddItem) && /乱码字符/.test(oddItem) && /Щ/.test(oddItem),
    oddItem.slice(0, 160));
  const actItem = await open('/item/%2Fclone%2Fbook%2Fkuihua');
  check('zjmud: 物品页列出源码注册的命令',
    /葵花宝典/.test(actItem) && /能打什么命令/.test(actItem) && /study/.test(actItem) && /du/.test(actItem),
    actItem.slice(0, 180));
  const lockItem = await open('/item/%2Fclone%2Fvip%2Fxiandan');
  check('zjmud: 物品页列出不能捡、不能卖等限制',
    /醍醐仙丹/.test(lockItem) && /不能做的事/.test(lockItem) && /商店不收/.test(lockItem) && /不能捡起/.test(lockItem),
    lockItem.slice(0, 180));
  const matItem = await open('/item/%2Fclone%2Fweapon%2Fchangjian');
  check('zjmud: 物品页写出源码材质',
    /长剑/.test(matItem) && /材质/.test(matItem) && /钢/.test(matItem),
    matItem.slice(0, 160));
  const qmTxt = await open('/questmap');
  const qmRows = await pg.evaluate(() => document.querySelectorAll('main table tbody tr').length);
  check('zjmud: 任务链页串起师门、跑腿和随机任务',
    /任务链/.test(qmTxt) && /师门任务链/.test(qmTxt) && /跑腿任务链/.test(qmTxt) && /随机任务链/.test(qmTxt) && qmRows >= 50,
    'rows=' + qmRows + ' ' + qmTxt.slice(0, 140));
  check('zjmud: 跑腿任务收货人链到人物页', /唐槐/.test(qmTxt), qmTxt.slice(qmTxt.indexOf('收货人 id'), qmTxt.indexOf('收货人 id') + 120));
  const foodItem = await open('/item/%2Fclone%2Ffood%2Fjitui');
  check('zjmud: 食物页给出通用的 eat 命令',
    /烤鸡腿/.test(foodItem) && /能打什么命令/.test(foodItem) && /eat ji tui/.test(foodItem),
    foodItem.slice(0, 180));
  const duanTxt = await open('/learn/' + encodeURIComponent('段氏皇族'));
  check('zjmud: 段正淳的收徒门槛写明 permit_recruit 只挡叛徒',
    /段正淳/.test(duanTxt) && /permit_recruit/.test(duanTxt) && /叛出/.test(duanTxt),
    duanTxt.slice(0, 180));
  const auditTxt = await open('/audit');
  check('zjmud: 一致性审计给出断引用逐条判断',
    /逐条判断/.test(auditTxt) && /旧道路编号|旧出口/.test(auditTxt) && /运行时生成/.test(auditTxt) && /include 头文件/.test(auditTxt),
    auditTxt.slice(0, 180));
  const bareItem = await open('/item/%2Fclone%2Fcloth%2Fcloth');
  check('zjmud: 无标价、无描述的物品会说明是源码没写',
    /布衣/.test(bareItem) && /源码没标价/.test(bareItem) && /没有写这件东西的 long 描述/.test(bareItem),
    bareItem.slice(0, 180));
  const bareNpc = await open('/npc/%2Fd%2Ffuben%2Fqianchipu%2Fnpc%2Fsldz');
  check('zjmud: 无描述、无经验的 NPC 会说明是非战斗人物',
    /试炼弟子/.test(bareNpc) && /没有写这个人的长描述/.test(bareNpc) && /非战斗人物/.test(bareNpc),
    bareNpc.slice(0, 180));
  const cityTxt = await open('/cities');
  const cityRows = await pg.evaluate(() => document.querySelectorAll('main table tbody tr').length);
  check('zjmud: 城市一览按区域汇总商人、问话人和任务',
    /城市与区域一览/.test(cityTxt) && cityRows >= 40 && /商人/.test(cityTxt) && /师门任务/.test(cityTxt),
    'rows=' + cityRows + ' ' + cityTxt.slice(0, 140));
  const sameTxt = await open('/sameitems');
  const sameRows = await pg.evaluate(() => document.querySelectorAll('#same-body tr').length);
  check('zjmud: 同名物品页把同名不同文件并列',
    /同名物品对照/.test(sameTxt) && sameRows >= 200 && /布衣/.test(sameTxt) && /藏宝图/.test(sameTxt),
    'rows=' + sameRows + ' ' + sameTxt.slice(0, 140));
  const clothTxt = await open('/item/%2Fclone%2Fcloth%2Fcloth');
  check('zjmud: 物品页链接同名的其他几件',
    /布衣/.test(clothTxt) && /同名的其他几件/.test(clothTxt) && /看同名物品对照/.test(clothTxt),
    clothTxt.slice(0, 180));
  const sameRoomTxt = await open('/samerooms');
  const sameRoomRows = await pg.evaluate(() => document.querySelectorAll('#sameroom-body tr').length);
  check('zjmud: 同名地点页把同名不同文件的地点和区域并列',
    /同名地点对照/.test(sameRoomTxt) && sameRoomRows >= 300 && /山路/.test(sameRoomTxt) && /客店/.test(sameRoomTxt),
    'rows=' + sameRoomRows + ' ' + sameRoomTxt.slice(0, 140));
  const roomSameTxt = await open('/room/%2Fd%2Fbaituo%2Fshanlu');
  check('zjmud: 地点页链接同名的其他几间',
    /山路/.test(roomSameTxt) && /同名的其他地点|同名地点/.test(roomSameTxt) && /看全部同名地点/.test(roomSameTxt),
    roomSameTxt.slice(0, 180));
  const abTxt = await open('/about');
  check('zjmud: 关于页补上人物 CSV 与源码仓库链接',
    /人物表 csv/.test(abTxt) && /github.com\/szluyu99\/zjmud/.test(await pg.content()) && !!(await pg.$('#dl-npcs')), abTxt.slice(0, 140));
  const homeTxt = await open('/');
  check('zjmud: 首页补上杂学与小玩意入口',
    /杂学与小玩意/.test(homeTxt) && /秘籍与读书/.test(homeTxt) && /弓箭与射击/.test(homeTxt) && /冷门手艺/.test(homeTxt),
    homeTxt.slice(0, 160));
  const arcTxt = await open('/archery');
  check('zjmud: 弓箭页列出弓的威力、shot 判定和百步穿杨',
    /弓箭与射击/.test(arcTxt) && /短弓/.test(arcTxt) && /百步穿杨/.test(arcTxt) && /inarrow/.test(arcTxt) && /凤尾箭/.test(arcTxt) && /250,000/.test(arcTxt) && /accuracy|准确度/.test(arcTxt),
    arcTxt.slice(0, 200));
  const bowTxt = await open('/item/%2Fclone%2Fweapon%2Fbow');
  check('zjmud: 弓的物品页链到弓箭页', /短弓/.test(bowTxt) && /#\/archery/.test(await pg.content()), bowTxt.slice(0, 140));
  const qkTxt = await open('/qiankun');
  check('zjmud: 乾坤大挪移页写清悟性上限、挪伤害和走火入魔',
    /乾坤大挪移/.test(qkTxt) && /310/.test(qkTxt) && /大挪移/.test(qkTxt) && /走火入魔/.test(qkTxt) && /九阳神功/.test(qkTxt) && /\(悟性 − 22\) × 50/.test(qkTxt) && /梵文/.test(qkTxt),
    qkTxt.slice(0, 220));
  const qkSkillTxt = await open('/skill/qiankun-danuoyi');
  check('zjmud: 乾坤大挪移武功页链到专题', /乾坤大挪移/.test(qkSkillTxt) && /#\/qiankun/.test(await pg.content()), qkSkillTxt.slice(0, 120));
  const zyTxt = await open('/zuoyou');
  check('zjmud: 左右互搏页写清层数、悟性上限和双剑合璧',
    /左右互搏/.test(zyTxt) && /360/.test(zyTxt) && /双剑合璧/.test(zyTxt) && /random\(等级\) < 100/.test(zyTxt) && /35 − 悟性/.test(zyTxt) && /周伯通/.test(zyTxt),
    zyTxt.slice(0, 200));
  const zySkillTxt = await open('/skill/zuoyou-hubo');
  check('zjmud: 左右互搏武功页链到专题', /左右互搏/.test(zySkillTxt) && /#\/zuoyou/.test(await pg.content()), zySkillTxt.slice(0, 120));
  const absTxt = await open('/absorb');
  check('zjmud: 吸功与斗转页写清免伤、吸取、后患和斗转反弹',
    /吸功与斗转/.test(absTxt) && /xixing-fanshi/.test(absTxt) && /3000/.test(absTxt) && /1 \+ \(等级−90\)÷10/.test(absTxt) &&
      /1 \+ \(等级−120\)÷10/.test(absTxt) && /perform yi/.test(absTxt) && /move man/.test(absTxt),
    absTxt.slice(0, 260));
  const absSkillTxt = await open('/skill/beiming-shengong');
  check('zjmud: 吸功武功页链到吸功专题', /北冥神功/.test(absSkillTxt) && /#\/absorb/.test(await pg.content()), absSkillTxt.slice(0, 120));
  const absBookTxt = await open('/item/%2Fclone%2Fbook%2Fbojuan');
  check('zjmud: 北冥帛卷物品页链到吸功专题', /帛卷/.test(absBookTxt) && /#\/absorb/.test(await pg.content()), absBookTxt.slice(0, 140));
  const nlTxt = await open('/neili');
  check('zjmud: 内力上限页列出公式、38 门内功与突破方式',
    /内功与内力上限/.test(nlTxt) && /等级² × 系数 ÷ 20000/.test(nlTxt) && /query_current_neili_limit/.test(nlTxt) &&
      /临济十二庄/.test(nlTxt) && /小还丹/.test(nlTxt) && /玄黄紫清丹/.test(nlTxt) && /330/.test(nlTxt) && /38 门/.test(nlTxt),
    nlTxt.slice(0, 240));
  const nlSkillTxt = await open('/skill/jiuyang-shengong');
  check('zjmud: 内功武功页链到内力上限专题', /九阳神功/.test(nlSkillTxt) && /#\/neili/.test(await pg.content()), nlSkillTxt.slice(0, 120));
  const ulTxt = await open('/unlock');
  check('zjmud: 绝招解锁页列出标记与设置点',
    /绝招怎么解锁/.test(ulTxt) && /49/.test(ulTxt) && /47/.test(ulTxt) && /can_perform\/huashan-sword\/feilong/.test(ulTxt) &&
      /慕容博/.test(ulTxt) && /lonely-sword/.test(ulTxt) && /taiji-quan\/tu/.test(ulTxt) && /玉影流月剑/.test(ulTxt),
    ulTxt.slice(0, 260));
  const ulPfmTxt = await open('/pfm');
  check('zjmud: 绝招索引链到解锁页', /绝招/.test(ulPfmTxt) && /#\/unlock/.test(await pg.content()), ulPfmTxt.slice(0, 120));
  const sfTxt = await open('/switchforce');
  check('zjmud: 内功切换页写清清零、兼容与 abandon',
    /内功切换与遗忘/.test(sfTxt) && /当前内力/.test(sfTxt) && /valid_force/.test(sfTxt) && /不拦/.test(sfTxt) &&
      /未写 valid_force/.test(sfTxt) && /abandon beiming-shengong 50 1/.test(sfTxt) && /199,999/.test(sfTxt) && /北冥神功/.test(sfTxt),
    sfTxt.slice(0, 260));
  const sfSkillTxt = await open('/skill/jiuyang-shengong');
  check('zjmud: 内功武功页链到切换页', /九阳神功/.test(sfSkillTxt) && /#\/switchforce/.test(await pg.content()), sfSkillTxt.slice(0, 120));
  const prTxt = await open('/pretend');
  check('zjmud: 易容页写清门槛、面具和巡捕识破',
    /易容与面具/.test(prTxt) && /pretending/.test(prTxt) && /100 级/.test(prTxt) && /年龄 ≥60/.test(prTxt) &&
      /pretend none/.test(prTxt) && /random\(易容术\) > 50/.test(prTxt) && /百变神通/.test(prTxt) && /阿朱/.test(prTxt),
    prTxt.slice(0, 260));
  const peTxt = await open('/persuade');
  check('zjmud: 渡世济人页写清判定、收益与技能来源',
    /渡世济人/.test(peTxt) && /persuade/.test(peTxt) && /sp = 渡世济人等级 \+ 福缘×5/.test(peTxt) &&
      /random\(sp \+ dp\) > dp/.test(peTxt) && /remove_all_enemy/.test(peTxt) && /3 秒/.test(peTxt) && /实践中提高/.test(peTxt) && /峨嵋派/.test(peTxt),
    peTxt.slice(0, 260));
  const peSkillTxt = await open('/skill/persuading');
  check('zjmud: 渡世济人武功页链到专题', /渡世济人/.test(peSkillTxt) && /#\/persuade/.test(await pg.content()), peSkillTxt.slice(0, 120));
  const mdTxt2 = await open('/meditate');
  check('zjmud: 门派静修页写清少林与峨嵋两条命令',
    /门派静修/.test(mdTxt2) && /jingxiu/.test(mdTxt2) && /jingzuo/.test(mdTxt2) && /禅宗心法 ≥200/.test(mdTxt2) &&
      /大乘涅磐功 ≥40/.test(mdTxt2) && /120 秒/.test(mdTxt2) && /40 \+ random\(10\)/.test(mdTxt2) &&
      /random\(skillslvl\)/.test(mdTxt2) && /block_msg\/all/.test(mdTxt2) && /1–45 秒/.test(mdTxt2),
    mdTxt2.slice(0, 260));
  const paTxt = await open('/paint');
  check('zjmud: 绘画与地图页写清收益、作画和建房死路',
    /绘画与地图/.test(paTxt) && /map here/.test(paTxt) && /20 \+ random\(30\)/.test(paTxt) && /been_known/.test(paTxt) &&
      /draw here/.test(paTxt) && /30–79/.test(paTxt) && /query_autoload/.test(paTxt) && /price_build/.test(paTxt) && /鲁班/.test(paTxt),
    paTxt.slice(0, 260));
  const inTxt = await open('/inspect');
  check('zjmud: 打探页写清耗神、判定与精度',
    /打探与道听途说/.test(inTxt) && /check/.test(inTxt) && /checking/.test(inTxt) && /最大精神 ÷ \(道听途说÷10\) − 10/.test(inTxt) &&
      /30 \+ random\(10\)/.test(inTxt) && /random\(sp\) < random\(dp\)/.test(inTxt) && /precise = 1000 ÷/.test(inTxt) &&
      /□/.test(inTxt) && /skills\|cha/.test(inTxt),
    inTxt.slice(0, 260));
  const fcTxt = await open('/famcmd');
  check('zjmud: 门派专属命令页列出丐帮/峨嵋/少林与失效折扣',
    /门派专属命令/.test(fcTxt) && /beg/.test(fcTxt) && /check/.test(fcTxt) && /steal/.test(fcTxt) && /sleep/.test(fcTxt) &&
      /persuade/.test(fcTxt) && /jingzuo/.test(fcTxt) && /jingxiu/.test(fcTxt) && /pay = 2000/.test(fcTxt) &&
      /player_pay\(me, 10000 \+ item->value\(\)\)/.test(fcTxt) && /assist/.test(fcTxt),
    fcTxt.slice(0, 260));
  const begTxt = await open('/beg');
  check('zjmud: 乞讨页写明实际指令名是 gbeg，help 里的 beg 只是旧文案',
    /gbeg <人>/.test(begTxt) && /按文件名注册/.test(begTxt) && /输 beg 找不到/.test(begTxt) && /cmds\/std\/gbeg\.c/.test(begTxt) && /beg <某物> from <某人>/.test(begTxt) && /present\(arg, environment\(me\)\)/.test(begTxt),
    begTxt.slice(0, 260));
  const brkTxt = await open('/breakup');
  check('zjmud: 任督二脉页分清 breakup 与 beat 两套系统',
    /先分清 breakup 和 beat/.test(brkTxt) && /cmds\/skill\/breakup\.c/.test(brkTxt) && /cmds\/skill\/beat\.c/.test(brkTxt) && /两套系统互不替代/.test(brkTxt) && /冲脉丹/.test(brkTxt),
    brkTxt.slice(0, 300));
  const merTxt = await open('/meridian');
  check('zjmud: 经脉页说明 beat 的 help 写着 breakup',
    /beat 的 help 仍写着 breakup/.test(merTxt) && /#\/breakup/.test(await pg.content()),
    merTxt.slice(0, 180));
  const menTxt = await open('/mentor');
  check('zjmud: 玩家导师页写清圣贤堂六命令、资格上限、learnto 与出师礼盒',
    /玩家导师与圣贤堂/.test(menTxt) && /xunshi/.test(menTxt) && /daoshizg/.test(menTxt) && /资格×3\+3/.test(menTxt) &&
      /learnto master/.test(menTxt) && /259,200 秒（72 小时）/.test(menTxt) && /九转金丹 2%/.test(menTxt) &&
      /至少要 100w 经验/.test(menTxt) && /结缘殿/.test(menTxt) && /d\/city\/shengxiantang\.c/.test(menTxt),
    menTxt.slice(0, 320));
  const schTxt = await open('/school');
  check('zjmud: 师徒页链到玩家导师页',
    /玩家之间的师徒/.test(schTxt) && /#\/mentor/.test(await pg.content()),
    schTxt.slice(-160));
  const birthTxt = await open('/birth');
  check('zjmud: 出生投胎页写清四性格、洗点、十四处出生地与四个世家',
    /出生与投胎/.test(birthTxt) && /世外桃源/.test(birthTxt) && /光明磊落/.test(birthTxt) && /韦小宝/.test(birthTxt) &&
      /washto 臂力 悟性 根骨 身法/.test(birthTxt) && /13–30/.test(birthTxt) && /和必须 80/.test(birthTxt) &&
      /十四处普通出生地/.test(birthTxt) && /两广人氏/.test(birthTxt) && /欧阳世家/.test(birthTxt) && /慕容世家/.test(birthTxt) &&
      /2–4 个汉字/.test(birthTxt) && /born_player/.test(birthTxt) && /youth/.test(birthTxt) && /ghost/.test(birthTxt),
    birthTxt.slice(0, 340));
  const startBirth = await open('/start');
  check('zjmud: 新手指引不再假定出生在扬州，链到出生投胎页',
    /出生地是投胎时自己选的/.test(startBirth) && /#\/birth/.test(await pg.content()) && /照着打第一遍/.test(startBirth) && /ask lu kun about 工作/.test(startBirth) && /#\/quick/.test(await pg.content()) && /#\/errors/.test(await pg.content()),
    startBirth.slice(0, 180));
  const faqTxt = await open('/faq');
  check('zjmud: 常见问题页把易误会的行为说清并链到详细页',
    /常见问题/.test(faqTxt) && /set auto_say NO/.test(faqTxt) && /称号 30 个字/.test(faqTxt) && /拼写错误/.test(faqTxt) &&
      /1 月 1–3 日/.test(faqTxt) && /第 7 天起固定 80%/.test(faqTxt) && /普通宠物能养吗/.test(faqTxt) && /圣诞贺卡怎么拿/.test(faqTxt) && /你还没有出生/.test(faqTxt) && /#\/verify/.test(await pg.content()) && /#\/xiakedao/.test(await pg.content()),
    faqTxt.slice(0, 180));
  await pg.fill('#faq-q', '折扣');
  const faqShown = await pg.evaluate(() => document.querySelectorAll('#faq-body tr:not([hidden])').length);
  check('zjmud: 常见问题可以按症状筛选', faqShown >= 1 && faqShown < 16, 'shown=' + faqShown);
  const errTxt = await open('/errors');
  check('zjmud: 常见提示页按原文给出原因和下一步',
    /常见提示对照/.test(errTxt) && /你还没有出生/.test(errTxt) && /驭兽术（training）太低了/.test(errTxt) && /没有这个城市/.test(errTxt) && /你下什么下/.test(errTxt) &&
      /#\/beast/.test(await pg.content()) && /#\/dead/.test(await pg.content()),
    errTxt.slice(0, 180));
  await pg.fill('#errors-q', '内力');
  const errShown = await pg.evaluate(() => document.querySelectorAll('#errors-body tr:not([hidden])').length);
  check('zjmud: 常见提示可以按原文筛选', errShown >= 1 && errShown < 16, 'shown=' + errShown);
  const quickTxt = await open('/quick');
  const quickRows = await pg.evaluate(() => document.querySelectorAll('main table.verify tbody tr').length);
  check('zjmud: 常用命令卡列出动作、查看、交互、战斗与系统命令',
    /常用命令卡/.test(quickTxt) && quickRows >= 25 && /lookmore/.test(quickTxt) && /perform/.test(quickTxt) && /unset auto_say/.test(quickTxt) && /go north/.test(quickTxt) && /team talk/.test(quickTxt) && /aliasd\.c/.test(quickTxt) && /#\/cmd\/inventory/.test(await pg.content()) && !/#\/cmd\/(enter|out|climb|jump|swim|flee)/.test(await pg.content()),
    'rows=' + quickRows);
  const wgTxt = await open('/wuguan');
  check('zjmud: 武馆打杂页写清六种杂活、工具、工钱与断掉的支线',
    /武馆打杂（新手工作）/.test(wgTxt) && /鲁坤/.test(wgTxt) && /吴坎/.test(wgTxt) && /clean 马房/.test(wgTxt) && /pi 柴/.test(wgTxt) &&
      /16–20 次/.test(wgTxt) && /基本内功 ÷ 2 \+ 50/.test(wgTxt) && /add_exp_combat/.test(wgTxt) &&
      /jobask/.test(wgTxt) && /need_answer/.test(wgTxt) && /襄阳武馆/.test(wgTxt) && /dizi1\.c/.test(wgTxt) &&
      /练武场：空手打沙袋、打木桩/.test(wgTxt) && /da zhuang/.test(wgTxt) && /chuo shadai/.test(wgTxt) && /zhua shadai/.test(wgTxt) &&
      /claw/.test(wgTxt) && /30 级/.test(wgTxt) && /漏了这项检查/.test(wgTxt) && /tiao chuang/.test(wgTxt) && /dodge ≥ 100/.test(wgTxt) && /破祠堂/.test(wgTxt) &&
      /tiao shakeng/.test(wgTxt) && /武馆教头/.test(wgTxt) && /180 级/.test(wgTxt) && /xue jiaotou/.test(wgTxt) && /learned_points/.test(wgTxt) && /583,200/.test(wgTxt),
    wgTxt.slice(0, 340));
  const loTxt = await open('/lonely');
  check('zjmud: 风清扬与独孤九剑页写清学剑门槛、三个绝招与八式解锁',
    /风清扬与独孤九剑/.test(loTxt) && /落雁峰/.test(loTxt) && /shen < −1,000/.test(loTxt) && /int ≥ 34/.test(loTxt) &&
      /总诀式/.test(loTxt) && /破兵式/.test(loTxt) && /剑意/.test(loTxt) && /10 点潜能/.test(loTxt) &&
      /破剑式/.test(loTxt) && /hammer/.test(loTxt) && /can_perform/.test(loTxt) && /攻击力翻倍/.test(loTxt),
    loTxt.slice(0, 340));
  const xkTxt = await open('/xiakedao');
  check('zjmud: 侠客岛页写清上岛路线、石室判定与不识字才能练的太玄功',
    /侠客岛与太玄功/.test(xkTxt) && /enter boat/.test(xkTxt) && /study wall/.test(xkTxt) && /literate 0/.test(xkTxt) &&
      /500,000/.test(xkTxt) && /deletet/.test(xkTxt) && /5 秒后/.test(xkTxt) && /内力仍是 500/.test(xkTxt) && !/门关不上|一直开着/.test(xkTxt) && /太玄劲/.test(xkTxt) && /二十四间石室/.test(xkTxt) && /70%/.test(xkTxt) &&
      /take cao/.test(xkTxt) && /plump xuanya/.test(xkTxt) && /push men/.test(xkTxt) && /腐心草/.test(xkTxt) && /当前内力/.test(xkTxt),
    xkTxt.slice(0, 340));
  const flTxt = await open('/flower');
  check('zjmud: 小花园种花页写清花种、四步、二次浇水概率与源码坑',
    /小花园种花/.test(flTxt) && /花农/.test(flTxt) && /10,000–150,000/.test(flTxt) && /zhonghua/.test(flTxt) && /peiyu/.test(flTxt) &&
      /random\(14\)==1/.test(flTxt) && /13\/14 失败/.test(flTxt) && /翡翠兰/.test(flTxt) && /random\(10000\)==1/.test(flTxt) &&
      /无名花分支没有发花/.test(flTxt) && /xiaohuayuan\.c/.test(flTxt),
    flTxt.slice(0, 340));
  const tlTxt = await open('/tulong');
  check('zjmud: 屠龙倚天页写清两场整点事件、四关、门槛与奖励',
    /屠龙刀与倚天剑/.test(tlTxt) && /20:30/.test(tlTxt) && /21:30/.test(tlTxt) && /shangchuan/.test(tlTxt) &&
      /常金鹏/.test(tlTxt) && /袁光波/.test(tlTxt) && /麦鲸/.test(tlTxt) && /郭三拳/.test(tlTxt) &&
      /get blade from ding/.test(tlTxt) && /王盘扬刀威名扬/.test(tlTxt) &&
      /何太冲/.test(tlTxt) && /win_he/.test(tlTxt) && /2,800,000/.test(tlTxt) && /bossd\.c/.test(tlTxt) &&
      /刀剑对砍/.test(tlTxt) && /duikan yitian sword/.test(tlTxt) && /jiali/.test(tlTxt) && /九阴真经/.test(tlTxt) &&
      /降龙十八掌秘笈/.test(tlTxt) && /武穆遗书/.test(tlTxt) && /craft-cognize/.test(tlTxt) && /阴险狡诈/.test(tlTxt),
    tlTxt.slice(0, 340));
  const evTl = await open('/events');
  check('zjmud: 限时页链到屠龙与倚天',
    /#\/tulong/.test(await pg.content()) && /屠龙与倚天/.test(evTl),
    evTl.slice(-160));
  const arTxt = await open('/arena');
  check('zjmud: 擂台比武页写清上台、公平子判定、输赢与拿不到的名次',
    /擂台比武/.test(arTxt) && /公平子/.test(arTxt) && /bihua/.test(arTxt) && /10,000/.test(arTxt) && /70%/.test(arTxt) &&
      /competition_with/.test(arTxt) && /咕噜咕噜/.test(arTxt) && /d\/city\/wudou\.c/.test(arTxt) && /fight_rank/.test(arTxt) && /referee\.c/.test(arTxt),
    arTxt.slice(0, 340));
  const deadAr = await open('/dead');
  check('zjmud: 没接上的功能页列出无死亡武斗场',
    /武斗场（无死亡混战）/.test(deadAr) && /#\/arena/.test(await pg.content()),
    deadAr.slice(-200));
  const rvTxt = await open('/river');
  check('zjmud: 松花江页写清冰封、坐船、一苇渡江与开冻淹死',
    /松花江与过江/.test(rvTxt) && /11–4 月/.test(rvTxt) && /5–10 月/.test(rvTxt) && /give 1 silver to chuan fu/.test(rvTxt) &&
      /cross/.test(rvTxt) && /≥100/.test(rvTxt) && /50 内力/.test(rvTxt) && /淹死/.test(rvTxt) && /bingmian\.c/.test(rvTxt),
    rvTxt.slice(0, 320));
  const snTxt = await open('/snow');
  check('zjmud: 关外雪地页写清踏雪窗口、收益与雪地寒冷伤害',
    /关外雪地与踏雪/.test(snTxt) && /amble/.test(snTxt) && /10、11、12、1、2 月/.test(snTxt) && /90%/.test(snTxt) &&
      /50 \+ random\(50\)/.test(snTxt) && /taxue-wuhen/.test(snTxt) && /4–6 秒/.test(snTxt) && /关外人氏/.test(snTxt) &&
      /ill_dongshang/.test(snTxt) && /gwxuedi\.h/.test(snTxt),
    snTxt.slice(0, 340));
  const mzTxt = await open('/meizhuang');
  check('zjmud: 梅庄页写清敲门暗号、两条暗门、密室与吸星大法拓本',
    /梅庄密道与密室/.test(mzTxt) && /4 → 2 → 5 → 3/.test(mzTxt) && /zuan table/.test(mzTxt) && /push eye/.test(mzTxt) &&
      /climb ti zi/.test(mzTxt) && /jump shu jia/.test(mzTxt) && /tear hong chou/.test(mzTxt) && /血棋衣/.test(mzTxt) &&
      /pull floor/.test(mzTxt) && /move man/.test(mzTxt) && /吸星大法/.test(mzTxt) && /红玉钥匙/.test(mzTxt) && /古皇陵/.test(mzTxt),
    mzTxt.slice(0, 360));
  const seTxt = await open('/secret');
  check('zjmud: 隐藏入口页列出丐帮四处洞、门派门禁与巨木旗机关',
    /隐藏入口与门派捷径/.test(seTxt) && /enter dong/.test(seTxt) && /underbj/.test(seTxt) && /underqz/.test(seTxt) && /underxs/.test(seTxt) &&
      /push shibei/.test(seTxt) && /enter mash/.test(seTxt) && /血刀门/.test(seTxt) && /雪山寺/.test(seTxt) &&
      /巨木旗/.test(seTxt) && /total_steps/.test(seTxt) && /恒真/.test(seTxt) &&
      /杖法通解/.test(seTxt) && /break wall/.test(seTxt) && /had_staffbook/.test(seTxt) && /80–139/.test(seTxt) &&
      /福州向阳老宅/.test(seTxt) && /break men/.test(seTxt) && /use fire/.test(seTxt) && /林震南/.test(seTxt) &&
      /1\/10/.test(seTxt) && /房梁/.test(seTxt) && /袈裟/.test(seTxt) &&
      /燕子坞/.test(seTxt) && /tan qin/.test(seTxt) && /break qin/.test(seTxt) && /光复大燕/.test(seTxt) &&
      /还施水阁/.test(seTxt) && /旧竹片/.test(seTxt) && /易筋经文学篇/.test(seTxt) && /tap table/.test(seTxt) &&
      /岳夫人/.test(seTxt) && /push tai/.test(seTxt) && /玉女剑谱/.test(seTxt) && /had_yunu/.test(seTxt) &&
      /mianbi/.test(seTxt) && /break wall/.test(seTxt) && /五岳剑派失传绝招/.test(seTxt) &&
      /上报四重恩/.test(seTxt) && /pull stone up/.test(seTxt) && /study1 table/.test(seTxt) && /knock bell/.test(seTxt) &&
      /摔死/.test(seTxt) && /英雄令/.test(seTxt) && /俗家弟子/.test(seTxt) &&
      /桃花岛：墓碑机关与墓室明珠/.test(seTxt) && /push bei left/.test(seTxt) && /30 秒/.test(seTxt) &&
      /pick zhu/.test(seTxt) && /10,000/.test(seTxt) && /守墓家奴/.test(seTxt) &&
      /万劫谷/.test(seTxt) && /push rock/.test(seTxt) && /neili_factor/.test(seTxt) && /正好等于 9/.test(seTxt) && /knock duan/.test(seTxt) &&
      /另外五处门/.test(seTxt) && /重阳令/.test(seTxt) && /temp\/marks/.test(seTxt) && /群玉楼雅室/.test(seTxt) &&
      /push hei zi/.test(seTxt) && /break dong/.test(seTxt) && /负数/.test(seTxt),
    seTxt.slice(0, 340));
  const orgTxt = await open('/org');
  check('zjmud: 帮会页写清王陵争霸的每日限制、石人数值与贡献',
    /王陵争霸/.test(orgTxt) && /wlzb/.test(orgTxt) && /每人每天一次/.test(orgTxt) && /石人武士/.test(orgTxt) &&
      /3,000,000/.test(orgTxt) && /50,000/.test(orgTxt) && /WARS_D/.test(orgTxt) && /暂未开放/.test(orgTxt) &&
      /zhudi/.test(orgTxt) && /chubei/.test(orgTxt) && /发不起来/.test(orgTxt),
    orgTxt.slice(0, 340));
  const outTxt = await open('/logout');
  check('zjmud: 退出页写清手动 save 的 30 秒冷却与重生点规则',
    /手动存盘 save/.test(outTxt) && /30 秒/.test(outTxt) && /valid_startroom/.test(outTxt) && /startroom/.test(outTxt) && /档案储存完毕/.test(outTxt),
    outTxt.slice(0, 340));
  const ywTxt = await open('/yaowang');
  check('zjmud: 药王庄页写清种海棠 30 次、四部位用法与按等级找药',
    /药王庄：七心海棠与找药/.test(ywTxt) && /find zhongzi/.test(ywTxt) && /find shuipiao/.test(ywTxt) && /≥200/.test(ywTxt) &&
      /9/.test(ywTxt) && /15/.test(ywTxt) && /fill tong/.test(ywTxt) && /sa shui/.test(ywTxt) && /30/.test(ywTxt) &&
      /5–10 分钟/.test(ywTxt) && /nopoison/.test(ywTxt) && /当场死亡/.test(ywTxt) && /zhao yao/.test(ywTxt) &&
      /生生造化丹/.test(ywTxt) && /liwu\.c/.test(ywTxt),
    ywTxt.slice(0, 360));
  const slTxt = await open('/sleep');
  check('zjmud: 睡觉与客栈页写清房间、租金和恢复',
    /睡觉与客栈/.test(slTxt) && /sleep_room/.test(slTxt) && /no_sleep_room/.test(slTxt) && /rent_paid/.test(slTxt) &&
      /12 \+ random\(10\)/.test(slTxt) && /eff_qi/.test(slTxt) && /eff_jing/.test(slTxt) && /last_sleep/.test(slTxt) &&
      /120 秒/.test(slTxt) && /丐帮/.test(slTxt) && /10 两白银/.test(slTxt) && /悦宾客栈/.test(slTxt) && /50 两白银/.test(slTxt),
    slTxt.slice(0, 260));
  const scTxt = await open('/scholar');
  check('zjmud: 识字算术梵文页列出门槛与被卡的书',
    /识字、算术与梵文/.test(scTxt) && /literate/.test(scTxt) && /mathematics/.test(scTxt) && /sanscrit/.test(scTxt) &&
      /350/.test(scTxt) && /300/.test(scTxt) && /≥150/.test(scTxt) && /≥200/.test(scTxt) &&
      /九章算术/.test(scTxt) && /鬼谷神算/.test(scTxt) && /阴阳八卦/.test(scTxt) && /圣火令/.test(scTxt) && /乾坤大挪移/.test(scTxt),
    scTxt.slice(0, 260));
  const gcTxt = await open('/guardcmd');
  check('zjmud: 护卫堵路页写清 guard 三种用法与判定',
    /护卫、守物与堵路/.test(gcTxt) && /guarded/.test(gcTxt) && /60%/.test(gcTxt) && /75%/.test(gcTxt) &&
      /30 \+ random\(20\)/.test(gcTxt) && /50%/.test(gcTxt) && /no_guard/.test(gcTxt) &&
      /fp÷2 \+ random\(fp\)/.test(gcTxt) && /gp×5÷6/.test(gcTxt) && /4 倍/.test(gcTxt) && /3 倍/.test(gcTxt) && /2 倍/.test(gcTxt) &&
      /防止任何人拿走/.test(gcTxt) && /不方便下手暗算/.test(gcTxt),
    gcTxt.slice(0, 260));
  const gcFight = await open('/fight');
  check('zjmud: 打斗页链到护卫堵路页', /#\/guardcmd/.test(await pg.content()), gcFight.slice(0, 100));
  const gcGuard = await open('/guard');
  check('zjmud: 守门页链到玩家护卫堵路页', /#\/guardcmd/.test(await pg.content()), gcGuard.slice(0, 100));
  const wtrTxt = await open('/water');
  check('zjmud: 水源与洗毒页列出水房、fill 与 wash 判定',
    /水源与洗毒/.test(wtrTxt) && /43 间/.test(wtrTxt) && /resource\/water/.test(wtrTxt) &&
      /max_liquid/.test(wtrTxt) && /drink_func/.test(wtrTxt) && /10000/.test(wtrTxt) && /4000/.test(wtrTxt) && /1000/.test(wtrTxt) &&
      /120 \+ random\(120\)/.test(wtrTxt) && /布料 \+30%/.test(wtrTxt) && /钢铁 −70%/.test(wtrTxt) && /random\(毒技\) < 30/.test(wtrTxt) &&
      /龙井/.test(wtrTxt) && /白鹤泉/.test(wtrTxt) && /#\/poison/.test(await pg.content()),
    wtrTxt.slice(0, 260));
  const wtrPoison = await open('/poison');
  check('zjmud: 毒药页链到水源洗毒页', /#\/water/.test(await pg.content()), wtrPoison.slice(0, 100));
  const wtrFood = await open('/food');
  check('zjmud: 食物饮水页链到水源洗毒页', /#\/water/.test(await pg.content()), wtrFood.slice(0, 100));
  const mineTxt = await open('/mine');
  check('zjmud: 矿山运货页写清两处矿场、赶车与交货',
    /矿山、搬石与运货/.test(mineTxt) && /10,000/.test(mineTxt) && /1,500–25,000/.test(mineTxt) && /臂力 ≥28/.test(mineTxt) && /臂力 ≥25/.test(mineTxt) &&
      /16 步/.test(mineTxt) && /10 步/.test(mineTxt) && /44 点/.test(mineTxt) && /57 点/.test(mineTxt) &&
      /1,000 斤/.test(mineTxt) && /3,000 斤/.test(mineTxt) &&
      /drive cart 方向/.test(mineTxt) && /random\(驾车技术 \+ 100\) < 50/.test(mineTxt) &&
      /\(丢失量 \+ 99\) ÷ 100/.test(mineTxt) && /\(丢失量 \+ 99\) ÷ 20/.test(mineTxt) && /20 \+ random\(15\)/.test(mineTxt),
    mineTxt.slice(0, 260));
  const mineMoney = await open('/money');
  check('zjmud: 赚钱页链到矿山运货页', /#\/mine/.test(await pg.content()), mineMoney.slice(0, 100));
  const wwTxt = await open('/weiwang');
  check('zjmud: 威望页列出门槛、涨跌与公式',
    /江湖威望/.test(wwTxt) && /≥10,000/.test(wwTxt) && /≥100,000/.test(wwTxt) && /≥5,000/.test(wwTxt) && /≥70/.test(wwTxt) &&
      /鬼话连篇/.test(wwTxt) && /心狠手辣/.test(wwTxt) && /30–59/.test(wwTxt) && /10–19/.test(wwTxt) && /10,000（只一次）/.test(wwTxt) &&
      /−10/.test(wwTxt) && /−100/.test(wwTxt) && /直接清零/.test(wwTxt) && /−10%/.test(wwTxt) && /20–39 \+ 等级×2/.test(wwTxt) &&
      /杀手威望 × 10/.test(wwTxt) && /#\/shimen/.test(await pg.content()),
    wwTxt.slice(0, 260));
  const wwFight = await open('/fight');
  check('zjmud: 打斗页链到威望页', /#\/weiwang/.test(await pg.content()), wwFight.slice(0, 100));
  check('zjmud: 打斗页写清 halt 与 surrender 的边界',
    /停手、认输与投降/.test(wwFight) && /remove_all_enemy\(0\)/.test(wwFight) && /−50/.test(wwFight) && /废话少说，纳命来/.test(wwFight) && /is_killing\(\)/.test(wwFight),
    wwFight.slice(-260));
  const capTxt = await open('/cap');
  check('zjmud: 上限页写清精力、潜能和体会上限公式',
    /精力、潜能与体会上限/.test(capTxt) && /magic_points/.test(capTxt) && /悟性（int）×20/.test(capTxt) &&
      /improve\/jingli/.test(capTxt) && /animaout/.test(capTxt) && /learned_points/.test(capTxt) && /20,000/.test(capTxt) && /悟性 × 300/.test(capTxt) &&
      /close_room/.test(capTxt) && /≥1,100/.test(capTxt) && /8,000/.test(capTxt) && /10,000/.test(capTxt) && /443/.test(capTxt) && /881/.test(capTxt) &&
      /#\/derive/.test(await pg.content()) && /#\/neili/.test(await pg.content()),
    capTxt.slice(0, 260));
  const capDerive = await open('/derive');
  check('zjmud: 推演页链到上限页', /#\/cap/.test(await pg.content()), capDerive.slice(0, 100));
  const hireTxt = await open('/hire');
  check('zjmud: 雇帮手页写清价目、门槛与跟随规则',
    /侠客岛雇帮手/.test(hireTxt) && /15 个等级/.test(hireTxt) && /86,400 秒/.test(hireTxt) && /1,000/.test(hireTxt) && /10,000/.test(hireTxt) && /50,000/.test(hireTxt) &&
      /DPS ≤30/.test(hireTxt) && /WPK ≤30/.test(hireTxt) && /1\/2 到 1.5 倍/.test(hireTxt) && /讨价还价/.test(hireTxt) &&
      /7,000,000 文/.test(hireTxt) && /nopoison/.test(hireTxt) && /#\/guardcmd/.test(await pg.content()) && /#\/weiwang/.test(await pg.content()),
    hireTxt.slice(0, 260));
  const lgTxt = await open('/logout');
  check('zjmud: 退出断线页写清 quit、900 秒与发呆 1,200 秒',
    /退出、断线与发呆/.test(lgTxt) && /killer/.test(lgTxt) && /competitor/.test(lgTxt) && /dps_count/.test(lgTxt) &&
      /900 秒（15 分钟）/.test(lgTxt) && /1,200/.test(lgTxt) && /20 分钟/.test(lgTxt) &&
      /keep_idle/.test(lgTxt) && /learned_idle_force/.test(lgTxt) && /360,000/.test(lgTxt) && /10 点潜能/.test(lgTxt) &&
      /#\/web/.test(await pg.content()) && /#\/penalty/.test(await pg.content()) && /#\/settings/.test(await pg.content()),
    lgTxt.slice(0, 260));
  check('zjmud: 退出页写清 suicide 的拦截条件与 30 秒倒数',
    /删档 suicide/.test(lgTxt) && /注释掉的/.test(lgTxt) && /200,000/.test(lgTxt) && /check_password\("YES"/.test(lgTxt) &&
      /30 秒倒数/.test(lgTxt) && /remove_user/.test(lgTxt) && /p_dizi/.test(lgTxt) && /inherit_to/.test(lgTxt),
    lgTxt.slice(0, 260));
  const lgPk = await open('/pk');
  check('zjmud: 屠人赛页链到退出断线页', /#\/logout/.test(await pg.content()), lgPk.slice(0, 100));
  const shTxt = await open('/shen');
  check('zjmud: 正神页写清杀人衰减与正邪门槛',
    /正神与侠义/.test(shTxt) && /shen_delta = −死者 shen ÷ 10/.test(shTxt) && /−40,000/.test(shTxt) && /\+400/.test(shTxt) && /−10%/.test(shTxt) &&
      /10,000/.test(shTxt) && /−8,000/.test(shTxt) && /−1,000/.test(shTxt) && /100,000/.test(shTxt) &&
      /大乘涅槃功/.test(shTxt) && /伏魔/.test(shTxt) && /绝户/.test(shTxt) && /祭血神刀/.test(shTxt) && /正气丹/.test(shTxt) && /邪气丹/.test(shTxt) &&
      /#\/rank/.test(await pg.content()) && /#\/fight/.test(await pg.content()) && /#\/shimen/.test(await pg.content()),
    shTxt.slice(0, 260));
  const shRank = await open('/rank');
  check('zjmud: 名号页链到正神页', /#\/shen/.test(await pg.content()), shRank.slice(0, 100));
  const flyTxt = await open('/fly');
  check('zjmud: 飞行页写清 45 个落脚点、限制与御剑门槛',
    /飞行：白雕与御剑/.test(flyTxt) && /45 个/.test(flyTxt) && /fly <城市>|fly &lt;城市&gt;|fly 城市/.test(flyTxt) && /outdoors/.test(flyTxt) &&
      /no_magic/.test(flyTxt) && /no_fly/.test(flyTxt) && /6 秒/.test(flyTxt) && /2 秒/.test(flyTxt) && /zjvip\/times/.test(flyTxt) &&
      /flyon/.test(flyTxt) && /≥100 级/.test(flyTxt) && /≥9/.test(flyTxt) && /is_flying/.test(flyTxt) && /半成品/.test(flyTxt) && /二十两白银/.test(flyTxt) &&
      /#\/weight/.test(await pg.content()) && /#\/route/.test(await pg.content()),
    flyTxt.slice(0, 260));
  const flyMount = await open('/mount');
  check('zjmud: 车马坐骑页链到飞行页', /#\/fly/.test(await pg.content()), flyMount.slice(0, 100));
  const bstTxt = await open('/beast');
  check('zjmud: 魔幻兽页写清定制、成长与半成品',
    /魔幻兽/.test(bstTxt) && /100 两黄金/.test(bstTxt) && /1,000,000 文/.test(bstTxt) && /驭兽术 ≥30/.test(bstTxt) && /21 选 1/.test(bstTxt) &&
      /can_whistle/.test(bstTxt) && /\/data\/beast/.test(bstTxt) && /huanshou_di/.test(bstTxt) && /huanshou_shao/.test(bstTxt) && /其实不需要任何哨子/.test(bstTxt) && /whistle testma/.test(bstTxt) && /2–8 个字符/.test(bstTxt) && /2–60 个字符/.test(bstTxt) &&
      /36,000/.test(bstTxt) && /396,000/.test(bstTxt) && /432,000/.test(bstTxt) && /upgrade/.test(bstTxt) && /−100/.test(bstTxt) && /8,000/.test(bstTxt) &&
      /teach/.test(bstTxt) && /whistle/.test(bstTxt) && /shape/.test(bstTxt) && /modify/.test(bstTxt) && /一个都没有定义/.test(bstTxt) && /完全(?:不校验|被跳过)/.test(bstTxt) && /receive_change/.test(bstTxt) && /rideto/.test(bstTxt) && /8 倍/.test(bstTxt) &&
      /#\/mount/.test(await pg.content()),
    bstTxt.slice(0, 260));
  const bstMount = await open('/mount');
  check('zjmud: 车马坐骑页链到魔幻兽页', /#\/beast/.test(await pg.content()), bstMount.slice(0, 100));
  check('zjmud: 车马坐骑页写清驯兽命令与不存在的 help 项',
    /nofollow/.test(bstMount) && /release 野兽/.test(bstMount) && /attack 目标/.test(bstMount) &&
      /ting 动物/.test(bstMount) && /cmds\/std\/ting\.c/.test(bstMount) && /kill_ob/.test(bstMount) &&
      /stay/.test(bstMount) && /wei\(feed\)/.test(bstMount) && /找不到同名指令文件/.test(bstMount),
    bstMount.slice(-320));
  const rageTxt = await open('/deep');
  check('zjmud: 练功之外页写清 burning 燃烧怒气的门槛与加成',
    /burning\|fenu/.test(rageTxt) && /怒气 ≥1,000/.test(rageTxt) && /500 \+ random\(300\)/.test(rageTxt) &&
      /基本内功 ÷ 5/.test(rageTxt) && /1 \+ 基本内功 \+ random\(100\)/.test(rageTxt) && /apply_condition\("burning"\)/.test(rageTxt),
    rageTxt.slice(-260));
  const chTxt = await open('/cheat');
  check('zjmud: 金手指页列出全部参数与效果',
    /金手指（单机专用）/.test(chTxt) && /jinshouzhi/.test(chTxt) && /yuanbao/.test(chTxt) && /pay_player/.test(chTxt) && /银票/.test(chTxt) &&
      /combat_exp/.test(chTxt) && /potential/.test(chTxt) && /gongxian/.test(chTxt) && /max_neili/.test(chTxt) && /max_jingli/.test(chTxt) &&
      /set_skill/.test(chTxt) && /clear_condition\(0\)/.test(chTxt) && /没有次数限制/.test(chTxt) &&
      /#\/web/.test(await pg.content()) && /#\/cap/.test(await pg.content()),
    chTxt.slice(0, 260));
  const chWeb = await open('/web');
  check('zjmud: 浏览器版页链到金手指', /#\/cheat/.test(await pg.content()), chWeb.slice(0, 100));
  const gzTxt = await open('/skill/guzheng-jifa');
  check('zjmud: 琴箫和轩辕箭的武功页链到专题页',
    /古筝技法/.test(gzTxt) && /#\/music/.test(await pg.content()), gzTxt.slice(0, 120));
  const xuTxt = await open('/skill/xuanyuan-arrow');
  check('zjmud: 轩辕箭武功页链到弓箭页', /轩辕箭/.test(xuTxt) && /#\/archery/.test(await pg.content()), xuTxt.slice(0, 120));
  const oddTxt = await open('/oddjobs');
  check('zjmud: 冷门手艺页写清针灸、包扎、擦鞋和驱蜂的判定',
    /冷门手艺与小道具/.test(oddTxt) && /针灸/.test(oddTxt) && /tear/.test(oddTxt) && /擦鞋/.test(oddTxt) && /驱蜂/.test(oddTxt) && /姚春/.test(oddTxt) && /blood_soaked/.test(oddTxt) && /化尸粉/.test(oddTxt) && /布阵箱/.test(oddTxt) && /九阳真经/.test(oddTxt),
    oddTxt.slice(0, 220));
  const healTxt2 = await open('/heal');
  check('zjmud: 恢复页链到冷门手艺', /#\/oddjobs/.test(await pg.content()), healTxt2.slice(0, 100));
  check('zjmud: 恢复页写清帐篷睡觉的限制与回满效果',
    /帐篷：野外睡一觉/.test(healTxt2) && /sleep_room/.test(healTxt2) && /丐帮弟子不能睡帐篷/.test(healTxt2) && /eff_jing/.test(healTxt2), healTxt2.slice(-220));
  const tentTxt = await open('/item/%2Fclone%2Fmisc%2Fsleepbag');
  check('zjmud: 帐篷物品页链到恢复页', /帐篷/.test(tentTxt) && /#\/heal/.test(await pg.content()), tentTxt.slice(0, 140));
  const musTxt = await open('/music');
  check('zjmud: 琴箫页列出乐器、技法与七首曲目的效果',
    /琴箫与曲谱/.test(musTxt) && /古筝技法/.test(musTxt) && /笑傲江湖曲/.test(musTxt) && /碧海潮生曲/.test(musTxt) && /舞蛇曲/.test(musTxt) && /play xiaoao-jianghu/.test(musTxt) && /欧阳锋/.test(musTxt),
    musTxt.slice(0, 200));
  const zhengTxt = await open('/item/%2Fd%2Fbaituo%2Fobj%2Fzheng');
  check('zjmud: 乐器物品页链到琴箫页', /古筝/.test(zhengTxt) && /#\/music/.test(await pg.content()), zhengTxt.slice(0, 160));
  const mailTxt = await open('/mail');
  check('zjmud: 驿站信箱页写清拿信箱、五个命令和送达规则',
    /驿站与信箱/.test(mailTxt) && /杜宽/.test(mailTxt) && /forward/.test(mailTxt) && /没有这个人存在/.test(mailTxt) && /squest/.test(mailTxt),
    mailTxt.slice(0, 200));
  const idTxt = await open('/idclash');
  const idRows = await pg.evaluate(() => document.querySelectorAll('#idclash-body tr').length);
  check('zjmud: 同名 id 页列出被多份文件共用的 id',
    /同名 id 与命令冲突/.test(idTxt) && idRows >= 500 && /cloth/.test(idTxt) && /布衣/.test(idTxt) && /145/.test(idTxt),
    'rows=' + idRows + ' ' + idTxt.slice(0, 140));
  const mdTxt = await open('/muding');
  check('zjmud: 木鼎页列出抓虫权重、冰蚕条件与练毒制毒公式',
    /毒虫与木鼎/.test(mdTxt) && /星宿派储藏室/.test(mdTxt) && /冰蚕/.test(mdTxt) && /465,000/.test(mdTxt) && /160,000/.test(mdTxt) && /liandu/.test(mdTxt) && /make du/.test(mdTxt) && /神木王鼎/.test(mdTxt),
    mdTxt.slice(0, 220));
  const bookTxt = await open('/books');
  const bookRows = await pg.evaluate(() => document.querySelectorAll('#book-body tr').length);
  const bookBool = {
    h: /秘籍与读书/.test(bookTxt), wood: /十八木偶/.test(bookTxt), lvl: /60 → 99 级/.test(bookTxt),
    lit: /literate/.test(bookTxt), src: /study\.c/.test(bookTxt), rows: bookRows >= 140,
    special: /自己写读书命令的三本书/.test(bookTxt) && /自宫/.test(bookTxt) && /武穆遗书/.test(bookTxt),
    srcmore: /问话给/.test(bookTxt) && /标价/.test(bookTxt) && /十八泥偶可以捏成木偶/.test(bookTxt) && /大悲老人/.test(bookTxt),
    jiuyin: /九阴真经/.test(bookTxt) && /不是侠客岛真经/.test(bookTxt) && /不受梵文门槛限制/.test(bookTxt) && /同样在每天 18:00/.test(bookTxt),
    eighteen: /每天 18:00 会被系统收走的秘籍/.test(bookTxt) && /六脉神剑谱/.test(bookTxt) && /圣火令/.test(bookTxt) && /背包第一层/.test(bookTxt),
  };
  check('zjmud: 秘籍页按武功列出可读等级、门槛和每行耗神',
    bookBool.h && bookBool.wood && bookBool.lvl && bookBool.lit && bookBool.src && bookBool.rows && bookBool.special && bookBool.srcmore && bookBool.jiuyin && bookBool.eighteen,
    JSON.stringify(bookBool) + ' ' + bookTxt.slice(0, 160));
  check('zjmud: 秘籍页写清六脉神剑谱随机喂子剑法与掉落条件',
    /六脉神剑谱：一本会随机挑子剑法的书/.test(bookTxt) && /500,000/.test(bookTxt) && /≥ 240/.test(bookTxt) &&
      /枯荣大师/.test(bookTxt) && /少冲剑/.test(bookTxt) && /不在任何环境里/.test(bookTxt),
    bookTxt.slice(0, 260));
  const trainTxt = await open('/deep');
  check('zjmud: 练功之外页写清六脉神剑合成的条件与成功率',
    /以六脉神剑为例/.test(trainTxt) && /悟性 ≥ 32/.test(trainTxt) && /3,000/.test(trainTxt) &&
      /70% 失败/.test(trainTxt) && /取平均/.test(trainTxt) && /六门子剑法都保留/.test(trainTxt),
    trainTxt.slice(0, 260));
  const tdTxt = await open('/item//d/tulong/obj/tulongdao');
  check('zjmud: 18:00 清理名单里的物品页有定时清理提示',
    /定时清理/.test(tdTxt) && /18:00/.test(tdTxt) && /背包第一层/.test(tdTxt) && /奇遇与传说/.test(tdTxt),
    tdTxt.slice(0, 260));
  const krTxt = await open('/npc//kungfu/class/tianlongsi/kurong');
  check('zjmud: 枯荣页写明六脉神剑谱的掉落条件',
    /掉六脉神剑谱/.test(krTxt) && /不在任何环境里/.test(krTxt) && /18:00/.test(krTxt),
    krTxt.slice(0, 260));
  const gearTxt = await open('/gear');
  check('zjmud: 装备页补上 arm 的装备位与攻防口径',
    /指令 arm/.test(gearTxt) && /十个防具位/.test(gearTxt) && /真气附加伤害/.test(gearTxt) && /十分之一/.test(gearTxt) && /couple\/child/.test(gearTxt),
    gearTxt.slice(0, 260));
  check('zjmud: 装备页写清背包与细看四个指令',
    /背包与查看：i \/ inventory、id、lookmore、showitem/.test(gearTxt) && /每页 20 件/.test(gearTxt) &&
      /负重百分比/.test(gearTxt) && /id here/.test(gearTxt) && /combat\/MKS/.test(gearTxt) &&
      /寻找张天师开光/.test(gearTxt) && /战斗经验 ≥ 300,000/.test(gearTxt),
    gearTxt.slice(0, 260));
  check('zjmud: 装备页写清穿脱与换装规则',
    /穿脱与换装：wear \/ wield \/ remove \/ unwield/.test(gearTxt) && /wear all/.test(gearTxt) && /item_owner\(\)/.test(gearTxt) &&
      /armor_type/.test(gearTxt) && /no_wear/.test(gearTxt) && /female_only/.test(gearTxt) && /没有 unwield all/.test(gearTxt),
    gearTxt.slice(0, 260));
  const panelTxt = await open('/panel');
  check('zjmud: 状态面板页写清 hp 与 score 的口径',
    /状态面板：hp 与 score/.test(panelTxt) && /query_gain_qi\(\)/.test(panelTxt) && /eff_qi/.test(panelTxt) &&
      /learned_points/.test(panelTxt) && /learned_experience/.test(panelTxt) && /query_neili_limit\(\)/.test(panelTxt) &&
      /suit_eff/.test(panelTxt) && /relife\/zhuanshi/.test(panelTxt) && /combat\/MKS/.test(panelTxt) &&
      /wiz_level > 3/.test(panelTxt),
    panelTxt.slice(0, 260));
  check('zjmud: 状态面板页写清客户端状态条 hp1',
    /客户端状态条：hp1/.test(panelTxt) && /ZJHPTXT/.test(panelTxt) && /query_current_neili_limit\(\)/.test(panelTxt) &&
      /exert recover/.test(panelTxt) && /exert regenerate/.test(panelTxt) && /learned_points/.test(panelTxt),
    panelTxt.slice(0, 260));
  const skillsTxt = await open('/skills');
  check('zjmud: 武功页补上 checkskill 的查询范围',
    /checkskill/.test(skillsTxt) && /快速攻击/.test(skillsTxt) && /演练所需/.test(skillsTxt) && /内功功能/.test(skillsTxt),
    skillsTxt.slice(0, 260));
  const forgeTxt = await open('/forge');
  check('zjmud: 铸造页写清自制兵器四个随身动作与当前限制',
    /随身动作：summon、hide、miss、stab/.test(forgeTxt) && /can_summon/.test(forgeTxt) && /ULTRA_LEVEL/.test(forgeTxt) &&
      /25,000 点再加 10/.test(forgeTxt) && /婚礼戒指/.test(forgeTxt) && /张天师/.test(forgeTxt),
    forgeTxt.slice(0, 260));
  check('zjmud: 铸造页补上 touch 彩蛋的门槛与效果',
    /隐藏彩蛋：touch 满级自制装备/.test(forgeTxt) && /wizardp\(me\)/.test(forgeTxt) && /25,010/.test(forgeTxt) &&
      /receive_damage\("qi", 50 \+ random\(50\)\)/.test(forgeTxt) && /1\/1000/.test(forgeTxt) && /nopoison/.test(forgeTxt),
    forgeTxt.slice(0, 260));
  check('zjmud: 铸造页补上描述、装备描述共用的字面检查',
    /描述的规矩/.test(forgeTxt) && /不能以「你」字打头/.test(forgeTxt) && /描述必须使用汉字/.test(forgeTxt) && /\$N/.test(forgeTxt),
    forgeTxt.slice(0, 260));
  const fishTxt = await open('/fishing');
  check('zjmud: 钓鱼页列出钓点、鱼种、拉杆时机和经验窗口',
    /钓鱼/.test(fishTxt) && /钓点与鱼/.test(fishTxt) && /龙虾/.test(fishTxt) && /25%/.test(fishTxt) && /30000–100000/.test(fishTxt) && /draw diao gan/.test(fishTxt) && /烤鱼/.test(fishTxt),
    fishTxt.slice(0, 200));
  const sameNpcTxt = await open('/samenpcs');  const sameNpcRows = await pg.evaluate(() => document.querySelectorAll('#samenpc-body tr').length);
  check('zjmud: 同名人物页把同名不同文件并列',
    /同名人物对照/.test(sameNpcTxt) && sameNpcRows >= 100 && /店小二/.test(sameNpcTxt) && /小贩/.test(sameNpcTxt),
    'rows=' + sameNpcRows + ' ' + sameNpcTxt.slice(0, 140));
  const npcSameTxt = await open('/npc/%2Fd%2Fbaituo%2Fnpc%2Fxiaoer');
  check('zjmud: 人物页链接同名的其他几份',
    /店小二/.test(npcSameTxt) && /看全部同名人物/.test(npcSameTxt),
    npcSameTxt.slice(0, 180));
  const topTxt = await open('/tops');
  check('zjmud: 排行页补上在线十大高手 top 的评价公式与旧指令名',
    /在线十大高手（topten）/.test(topTxt) && /大于 3,000/.test(topTxt) && /全部武功等级之和 ÷ 10/.test(topTxt) && /最大内力 ÷ 10/.test(topTxt) && /臂力 \+ 悟性 \+ 身法 \+ 根骨/.test(topTxt) && /经验 ÷ 2500/.test(topTxt) && /按 1 分算/.test(topTxt) && /您的评价是：N/.test(topTxt) && /cmds\/usr\/top\.c/.test(topTxt),
    topTxt.slice(topTxt.indexOf('在线十大高手'), topTxt.indexOf('在线十大高手') + 180));
  check('zjmud: 近期页面没有脚本错误', errs.length === 0, errs.slice(0, 2));
  await ctx.close();

  const mobCtx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, locale: 'zh-CN' });
  const mobP = await mobCtx.newPage();
  const mobErrs = [];
  mobP.on('pageerror', (e) => mobErrs.push(e.message));
  const mobBad = [];
  for (const r of ['', 'skills', 'music', 'archery', 'zuoyou', 'qiankun', 'absorb', 'neili', 'unlock', 'switchforce', 'pretend', 'persuade', 'meditate', 'paint', 'inspect', 'famcmd', 'sleep', 'scholar', 'guardcmd', 'water', 'mine', 'weiwang', 'cap', 'hire', 'logout', 'shen', 'fly', 'beast', 'cheat', 'oddjobs', 'books', 'muding', 'idclash', 'mail', 'npcs', 'samenpcs', 'items', 'sameitems', 'samerooms', 'fishing', 'quest', 'questmap', 'cities', 'jj', 'guard', 'afk', 'internal', 'gap', 'audit', 'economy', 'cmd', 'fight', 'fams', 'today', 'tops', 'beg', 'mount', 'breakup', 'meridian', 'mentor', 'birth', 'wuguan', 'lonely', 'xiakedao', 'flower', 'tulong', 'arena', 'river', 'snow', 'meizhuang', 'secret', 'yaowang', 'gossip', 'looks', 'oldnew', 'topics', 'medicine', 'special', 'food']) {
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
