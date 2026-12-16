// 62 门「没有师父、没有秘籍、没有直接任务教学」的武功：逐条核对源码后的获取方式。
// 每条都依据游戏源码，结论只有三类：
//   obtainable = 玩家能通过具体途径获得（剧情奇遇、物品研读、事件请教、同门请教等）
//   quest      = 只有在完成师门任务时约 0.01% 随机传功
//   none       = 源码里没有玩家可用的获取入口（NPC 专用 / 无收徒入口的门派 / 未放置 NPC / 内部类型）
export const ACQUIRE_CAT = { obtainable: '可获取', quest: '仅师门随机传功', none: '无玩家入口' };
export const SKILL_ACQUIRE = {
  'art-cognize': {
    cat: 'none', short: '无入口：仅未放置的公孙大娘持有',
    detail: '全库只有两处使用：<code>feature/attribute.c</code> 读取它计算容貌评价，<code>wujian-shu</code> 要求它 ≥30；<code>kungfu/skill/art-cognize.c</code> 的 <code>valid_learn</code> 与 <code>valid_research</code> 都直接拒绝提升。全库没有 <code>improve_skill("art-cognize")</code>，唯一持有者公孙大娘（<code>d/changan/npc/gongsun.c</code>）也没有被任何房间 clone。',
    files: ['kungfu/skill/art-cognize.c', 'd/changan/npc/gongsun.c', 'kungfu/skill/wujian-shu.c'],
  },
  axe: {
    cat: 'none', short: '无入口：自创武功的类型名，无教学',
    detail: '<code>cmds/skill/create.c</code> 和 <code>cmds/skill/invent.c</code> 把 <code>axe</code> 当作自创武功时的基础类型（「斧法」）使用；4 个 NPC（南希仁、范松等）持有，但没有教学、<code>recognize_apprentice</code> 放行或秘籍记录，也没有玩家可独立请教基本斧法的入口。',
    files: ['cmds/skill/create.c', 'cmds/skill/invent.c', 'd/guiyun/npc/nanxiren.c'],
  },
  'baihua-quan': {
    cat: 'quest', short: '仅师门任务 0.01% 随机传功',
    detail: '持有者只有红花会陈家洛（<code>d/hangzhou/honghua/chen.c</code>），不收徒、没有 <code>recognize_apprentice</code> 或秘籍；<code>adm/daemons/questd.c</code> 把它放进师门任务的随机传功池：完成师门任务约 0.01% 概率直接把未学会的武功赋到 50 级，不能主动指定。',
    files: ['adm/daemons/questd.c', 'd/hangzhou/honghua/chen.c'],
  },
  certosina: {
    cat: 'obtainable', short: '向少林大驿道东小院的鲁班 learn',
    detail: '从少林大驿道（<code>/d/shaolin/yidao2</code>）往东进小院 <code>/d/room/xiaoyuan</code>，找鲁班（<code>/adm/npc/luban</code>，id <code>lu ban</code>）直接 <code>learn lu ban certosina 1</code>。他的 <code>recognize_apprentice</code> 无条件 <code>return 1</code>（问话「镶嵌技艺」虽被注释，但直接请教可用），可教到 500 级；<code>certosina</code> 的 <code>valid_learn</code> 直接放行。本机 wasm 实测新角色在小院 <code>learn lu ban certosina 1</code> 成功。',
    files: ['adm/npc/luban.c', 'd/room/xiaoyuan.c', 'd/shaolin/yidao2.c', 'kungfu/skill/certosina.c'],
  },
  'chinese-anthem': {
    cat: 'obtainable', short: '奇遇：story/anthem 随机传 200 级',
    detail: '<code>adm/daemons/story/anthem.c</code> 从在线玩家中随机选一个还没学会且不忙的人，播放义勇军进行曲剧情后直接 <code>set_skill("chinese-anthem", 200)</code>。属系统随机奇遇，不能主动领取。',
    files: ['adm/daemons/story/anthem.c'],
  },
  'craft-cognize': {
    cat: 'obtainable', short: '研读武穆遗书（刀剑对砍获得）',
    detail: '带着武穆遗书 <code>/d/tulong/obj/yishu</code>（屠龙刀与倚天剑加力 &gt;200 对砍后获得），用 <code>study/du yishu</code> 或 <code>research/yanjiu craft-cognize from yishu</code> 研读；需要识字 ≥200、精 ≥200、气 ≥80、潜能 ≥1，每次耗精/气与 1 点已学点数，上限 199 级。',
    files: ['d/tulong/obj/yishu.c', 'd/tulong/obj/tulongdao.c'],
  },
  'dongyang-dao': {
    cat: 'none', short: '无入口：仅日本鬼子模板 NPC 持有',
    detail: '只有生成 NPC 模板 <code>kungfu/class/generate/japanese.c</code> 设置 200 级；全库没有收徒、<code>recognize_apprentice</code>、秘籍、奇遇或任务奖励记录。',
    files: ['kungfu/class/generate/japanese.c'],
  },
  drawing: {
    cat: 'obtainable', short: '向少林大驿道东小院的鲁班 learn',
    detail: '和镶嵌技艺同一入口：到 <code>/d/room/xiaoyuan</code> 找鲁班（<code>/adm/npc/luban</code>，id <code>lu ban</code>）<code>learn lu ban drawing 1</code>；<code>recognize_apprentice</code> 无条件 return 1，教到 500 级，<code>drawing</code> 的 <code>valid_learn</code> 直接放行。问话「绘画技巧」被注释，但直接请教可用。本机 wasm 实测新角色在小院 <code>learn lu ban drawing 1</code> 成功。',
    files: ['adm/npc/luban.c', 'd/room/xiaoyuan.c', 'kungfu/skill/drawing.c'],
  },
  'duanyun-fu': {
    cat: 'none', short: '无入口：南希仁与范松持有，无教学',
    detail: '持有者是归云庄南希仁（无门派）与日月神教范松；日月神教没有收徒入口，南希仁也没有 <code>recognize_apprentice</code>，全库无秘籍、奇遇或任务记录。',
    files: ['d/guiyun/npc/nanxiren.c', 'd/heimuya/npc/fansong.c'],
  },
  'feed-power': {
    cat: 'obtainable', short: '赌场拱猪房：有人成猪时提升',
    detail: '去赌场二楼拱猪房（<code>/d/city/wproom</code> 等东西南北四间）打拱猪；一局里有人成猪时，同座没成猪的玩家由 <code>inherit/room/pigroom.c</code> 调用 <code>improve_skill("feed-power", 10000 × 猪数)</code> 提升。',
    files: ['inherit/room/pigroom.c', 'd/city/wproom.c'],
  },
  'fushang-neigong': {
    cat: 'none', short: '无入口：仅日本鬼子模板 NPC 持有',
    detail: '只有 <code>kungfu/class/generate/japanese.c</code> 的生成 NPC 持有；<code>valid_learn</code> 要求基本内功 ≥50，但没有教学、请教放行、秘籍或任务入口。',
    files: ['kungfu/class/generate/japanese.c', 'kungfu/skill/fushang-neigong.c'],
  },
  'hanxing-bada': {
    cat: 'quest', short: '仅师门任务 0.01% 随机传功',
    detail: '持有者只有红花会赵半山（无门派，无教学/秘籍）；<code>adm/daemons/questd.c</code> 把它列为师门任务随机传功池，完成师门任务约 0.01% 直接赋到 50 级，不能主动指定。',
    files: ['adm/daemons/questd.c', 'd/hangzhou/honghua/zhao.c'],
  },
  'hengshan-jian': {
    cat: 'none', short: '无入口：恒山派无收徒入口',
    detail: '10 位恒山派弟子和任我行持有；恒山派在本版源码里没有任何 <code>attempt_apprentice</code>/<code>recruit</code> 收徒入口，任我行也不教，全库无秘籍、奇遇或任务奖励。',
    files: ['d/hengshan/npc/he.c', 'd/heimuya/npc/renwoxing.c'],
  },
  'hengshan-sword': {
    cat: 'none', short: '无入口：衡山派无收徒入口',
    detail: '衡山派 7 位弟子和任我行持有；衡山派在本版没有任何收徒入口，也没有教学、<code>recognize_apprentice</code>、秘籍或奇遇记录。',
    files: ['d/henshan/npc/liu.c', 'd/heimuya/npc/renwoxing.c'],
  },
  houquan: {
    cat: 'none', short: '无入口：红花会/云龙门等持有，无教学',
    detail: '持有者是徐天川、红花会群雄（无门派）和云龙门弟子；云龙门在本版没有收徒入口，其他人没有教学或秘籍记录。',
    files: ['d/beijing/npc/xutianchuan.c', 'd/hangzhou/honghua/jiang.c', 'kungfu/class/yunlong/chen.c'],
  },
  'huanyin-zhi': {
    cat: 'obtainable', short: '奇遇：story/huanyin 随机传 10 级',
    detail: '<code>adm/daemons/story/huanyin.c</code> 随机选人（要求处于 <code>opinion/ultra</code>、有门派、未学过、没触发过 <code>story/huanyin</code>），播放幻阴指法剧情后把等级补到 10 级。不能主动领取。',
    files: ['adm/daemons/story/huanyin.c'],
  },
  'juemen-gun': {
    cat: 'none', short: '无入口：仅南希仁持有，无教学',
    detail: '全库只有归云庄南希仁（无门派）设置 70 级；没有教学、<code>recognize_apprentice</code>、秘籍、任务或奇遇记录。',
    files: ['d/guiyun/npc/nanxiren.c'],
  },
  'kuangfeng-blade': {
    cat: 'none', short: '无入口：陆正平、田伯光等持有，无教学',
    detail: '持有者陆正平、衡山派天松（或同文件 NPC）、灵州叶某，均无收徒/教学/秘籍记录；衡山派无收徒入口。',
    files: ['d/guiyun/npc/luzhengping.c', 'd/henshan/npc/tian.c', 'd/lingzhou/npc/ye.c'],
  },
  'kuihua-xinfa': {
    cat: 'none', short: '无入口：日月神教无收徒，且要无性才能学',
    detail: '持有者都在日月神教，而日月神教在本版没有可收徒的师父；<code>kuihua-xinfa</code> 的 <code>valid_learn</code> 还要求性别为「无性」（自宫），全库无教学、<code>recognize_apprentice</code> 放行或秘籍（《葵花宝典》只教 <code>pixie-jian</code>）。',
    files: ['kungfu/skill/kuihua-xinfa.c', 'd/heimuya/npc/dongfang.c', 'clone/book/kuihua.c'],
  },
  'kunlun-jian': {
    cat: 'none', short: '无入口：仅万安寺何太冲持有',
    detail: '只有 <code>/d/tulong/yitian/npc/he.c</code> 的何太冲设置 220 级；昆仑派只有这一位成员、没有收徒入口，何太冲也没有教学或秘籍记录。',
    files: ['d/tulong/yitian/npc/he.c'],
  },
  'liangyi-jian': {
    cat: 'obtainable', short: '武当派弟子可向宋青书同门请教（辈分不超过第3代）',
    detail: '宋青书（<code>/d/emei/npc/xiaosong</code>，id <code>song qingshu</code>，武当派第 3 代，两仪剑法 60 级）不收徒、不写 <code>recognize_apprentice</code>；按 <code>cmds/skill/learn.c</code>，同门派且玩家辈分不高于他（第 2/3 代，拜张三丰或宋远桥等第 2 代师父）时直接放行，可 <code>learn song qingshu liangyi-jian</code>（要求内力上限 ≥200、基本内功 ≥30）。第 4 代弟子（拜谷虚道长）会走 recognize 分支而学不到。',
    files: ['d/emei/npc/xiaosong.c', 'cmds/skill/learn.c', 'kungfu/skill/liangyi-jian.c'],
  },
  'lianhuan-mizongtui': {
    cat: 'none', short: '无入口：仅红花会无尘道人持有',
    detail: '只有红花会无尘道人（无门派）持有；没有教学、<code>recognize_apprentice</code>、秘籍、任务或奇遇记录。',
    files: ['d/hangzhou/honghua/wuchen.c'],
  },
  magic: {
    cat: 'none', short: '无入口：系统 NPC 技能（基本法术槽）',
    detail: '<code>cmds/skill/enable.c</code> 把 <code>magic</code> 列为「法术」技能种类；唯一持有者 <code>/d/item/npc/zhang.c</code> 张天师（200 级）没有被任何房间 clone，全库也没有教学、秘籍或 <code>recognize_apprentice</code> 放行，属于系统 NPC 技能。基本法术当前无法获得。',
    files: ['cmds/skill/enable.c', 'd/item/npc/zhang.c'],
  },
  'ningxue-shenzhao': {
    cat: 'obtainable', short: '奇遇：story/shenzhao 随机传 10 级',
    detail: '<code>adm/daemons/story/shenzhao.c</code> 随机选人（<code>opinion/ultra</code>、有门派、神 &gt;0、身法 &gt;45、未学过、没触发过 <code>story/shenzhao</code>），播放凝血神爪剧情后把等级补到 10 级。不能主动领取。',
    files: ['adm/daemons/story/shenzhao.c'],
  },
  piaoyibu: {
    cat: 'none', short: '无入口：梅庄三友持有，无教学',
    detail: '持有者是梅庄丹青生、黄钟公、秃笔翁（均无门派），全库没有教学、<code>recognize_apprentice</code>、秘籍或任务记录。',
    files: ['d/meizhuang/npc/danqing-sheng.c', 'd/meizhuang/npc/huangzhong-gong.c'],
  },
  'qiufeng-chenfa': {
    cat: 'obtainable', short: '救北京客店独臂神尼后向她 learn',
    detail: '到北京客店后院（<code>/d/beijing/kediandayuan</code>），拿剑或刀、临时伤害 ≥100，对 wall 输入 <code>thrust/ci/stab wall</code> 逐个击杀东客房里的 6 个喇嘛；喇嘛不在后往东进客房，独臂神尼的 <code>greeting</code> 会给你记上 <code>can_learn/dubi/shenxing-baibian</code>。之后她的 <code>recognize_apprentice</code> 返回 1，可 <code>learn dubi qiufeng-chenfa</code>（她 150 级；<code>valid_learn</code> 要求手持鞭类兵器、内力上限 ≥300、基本内功 ≥60）。同一事件也能向她学神行百变。',
    files: ['d/beijing/kediandayuan.c', 'd/beijing/kefang.c', 'd/beijing/npc/dubi.c', 'kungfu/skill/qiufeng-chenfa.c'],
  },
  renshu: {
    cat: 'none', short: '无入口：仅日本鬼子模板 NPC 持有',
    detail: '只有 <code>kungfu/class/generate/japanese.c</code> 的生成 NPC 持有；没有教学、秘籍、任务或奇遇入口。',
    files: ['kungfu/class/generate/japanese.c'],
  },
  'rulai-shenzhang': {
    cat: 'none', short: '无入口：仅红娘（婚配 NPC）持有',
    detail: '只有 <code>/adm/npc/hongniang.c</code> 的红娘（1000 级）持有；她不收徒、没有 <code>recognize_apprentice</code>，全库无秘籍或任务奖励记录。',
    files: ['adm/npc/hongniang.c'],
  },
  'sanfen-jianshu': {
    cat: 'obtainable', short: '奇遇：story/sanfenjian 随机传 50 级',
    detail: '<code>adm/daemons/story/sanfenjian.c</code> 随机选人（<code>opinion/ultra</code>、有门派、实战经验 ≥250 万、基本剑法 &gt;100、未学过、没触发过 <code>story/sanfenjian</code>），播放霍青桐剧情后把等级补到 50 级。不能主动领取。',
    files: ['adm/daemons/story/sanfenjian.c'],
  },
  'shedao-neigong': {
    cat: 'none', short: '无入口：神龙心法配套内功，无独立来源',
    detail: '<code>shedao-neigong.c</code> 与 <code>shenlong-xinfa.c</code> 的 <code>valid_force</code> 互相接受，但全库没有任何 NPC 持有它，也没有教学、秘籍、任务或奇遇记录；属于神龙心法的配套内功，只能算神龙心法体系的配套文件，玩家没有独立学习入口。',
    files: ['kungfu/skill/shedao-neigong.c', 'kungfu/skill/shenlong-xinfa.c'],
  },
  'shenghuo-xinfa': {
    cat: 'none', short: '无入口：波斯明教四使只放行梵文',
    detail: '持有者是波斯明教总舵的辉月使、流云使、妙风使等 4 人；他们的 <code>recognize_apprentice</code> 只允许 <code>sanscrit</code>，其余技能一律拒绝，且该门派没有收徒入口，全库无秘籍或任务记录。',
    files: ['d/tulong/yitian/npc/huiyue.c', 'd/tulong/yitian/npc/liuyun.c', 'kungfu/skill/shenghuo-xinfa.c'],
  },
  'shexing-lifan': {
    cat: 'obtainable', short: '研读九阴真经：research huanyinbu from 九阴真经',
    detail: '带着 <code>/d/tulong/obj/zhenjing</code>（或另一副本 zhenjing2）用 <code>research huanyinbu from 九阴真经</code> 研读（技能 id 是 <code>shexing-lifan</code>，命令里的名字是 <code>huanyinbu</code>）。要求实战经验 ≥50 万、精/气 ≥100、潜能 ≥10；每次扣 100 精、100 气、10 点已学点数，涨 <code>10 + random(悟性×5)</code>，上限 199 级。',
    files: ['d/tulong/obj/zhenjing.c', 'd/tulong/obj/zhenjing2.c'],
  },
  'shigu-bifa': {
    cat: 'none', short: '无入口：归云庄与梅庄秃笔翁持有',
    detail: '持有者是归云庄范一飞、朱聪和梅庄秃笔翁（均无门派）；没有教学、<code>recognize_apprentice</code>、秘籍或任务记录。',
    files: ['d/guiyun/npc/zhucong.c', 'd/meizhuang/npc/tubi-weng.c'],
  },
  'six-finger': {
    cat: 'obtainable', short: '六脉神剑谱读六门子剑法到 120，再演练合成',
    detail: '先拿 <code>/clone/book/six_book</code>（天龙寺枯荣倒下时，若这本谱不在任何环境里才会掉落；也在每天 18:00 清包名单里），<code>study sixfinger book</code> 每次随机学六门子剑法之一（经验 ≥50 万、基本内功 240、耗神 100、难度 45，最高 120 级）。把少商、商阳、中冲、关冲、少泽、少冲六门都练到 ≥120 后输入 <code>yanlian six-finger</code> 演练；最后一次判定要求悟性 ≥32、根骨 ≥26、识字 ≥200、密宗心法 ≥200、禅宗心法 ≥200、内力上限 ≥3000，且约 70% 会失败重来，成功时把六门平均等级合成六脉神剑并删除子剑法。',
    files: ['clone/book/six_book.c', 'kungfu/skill/six-finger.c', 'cmds/skill/yanlian.c', 'kungfu/class/tianlongsi/kurong.c'],
  },
  'songshan-sword': {
    cat: 'none', short: '无入口：嵩山派无收徒入口',
    detail: '嵩山派 14 位弟子和任我行持有；嵩山派在本版没有任何收徒入口，也没有教学、<code>recognize_apprentice</code>、秘籍或奇遇记录。',
    files: ['d/songshan/npc/zuo.c', 'd/heimuya/npc/renwoxing.c'],
  },
  'songshan-xinfa': {
    cat: 'none', short: '无入口：嵩山派无收徒入口',
    detail: '持有者是嵩山派弟子和万安寺何太冲；嵩山派没有收徒入口，何太冲没有教学或 <code>recognize_apprentice</code> 放行，全库无秘籍。',
    files: ['d/songshan/npc/bo.c', 'd/tulong/yitian/npc/he.c'],
  },
  'sword-cognize': {
    cat: 'obtainable', short: '装备剑用 derive 推演，或向封不平问剑道修养',
    detail: '装备剑类武器（<code>skill_type</code> 为 sword）后输入 <code>derive &lt;点数&gt; sword-cognize</code>（技能参数必须写英文 id <code>sword-cognize</code>，写中文会退回武学修养）；推演需实战经验 ≥10 万、待吸收体会 ≥100、气血/精神 ≥各自上限 70%、指定点数 ≥100。另一条路：华山剑宗门下 <code>ask feng buping about 剑道修养</code>（经验 ≥20 万、已有剑道修养 ≥10 且 &lt;200，每 60 秒一次，耗 100 点已学点数）。',
    files: ['cmds/skill/derive.c', 'kungfu/class/huashan/feng-buping.c', 'kungfu/skill/sword-cognize.c'],
  },
  'taishan-sword': {
    cat: 'none', short: '无入口：泰山派无收徒入口',
    detail: '泰山派 9 位弟子和任我行持有；泰山派在本版没有收徒入口，也没有教学、recognize_apprentice、秘籍或奇遇记录。',
    files: ['d/taishan/npc/tianmen.c', 'd/heimuya/npc/renwoxing.c'],
  },
  'taishan-xinfa': {
    cat: 'none', short: '无入口：泰山派无收徒入口',
    detail: '持有者都是泰山派弟子；泰山派在本版没有收徒入口，也没有教学、<code>recognize_apprentice</code> 或秘籍记录。',
    files: ['d/taishan/npc/tianbai.c'],
  },
  'taixuan-gong': {
    cat: 'obtainable', short: '侠客岛二十四石室 study wall（必须识字 0）',
    detail: '进入侠客岛石室后 <code>study wall</code>（<code>think wall</code> 同义）：必须识字等级为 <b>0</b>、实战经验 ≥50 万、潜能 − 已学 ≥10、精/气 &gt;101、先天臂力/根骨/身法 ≥25、悟性 ≥19、基本内功 ≥10；每次扣 100 精、100 气、忙 1 秒，<code>random(10)&gt;2</code>（70%）成功时再扣 10 点已学点数并涨 <code>10 + random(悟性×5)</code>。具体路线见《侠客岛怎么去》。',
    files: ['d/xiakedao/shiroom.h', 'kungfu/skill/taixuan-gong.c', 'inherit/skill/force.c'],
  },
  'tougu-zhen': {
    cat: 'none', short: '无入口：波斯明教四使只放行梵文',
    detail: '持有者是波斯明教总舵的辉月使、流云使、妙风使等 4 人；他们的 <code>recognize_apprentice</code> 只放行 <code>sanscrit</code>，其余一律拒绝，该门派没有收徒入口，也没有秘籍。',
    files: ['d/tulong/yitian/npc/huiyue.c', 'd/tulong/yitian/npc/liuyun.c'],
  },
  'wujian-shu': {
    cat: 'none', short: '无入口：唯一持有者未放置，且前置艺术修养拿不到',
    detail: '唯一持有者是公孙大娘（<code>d/changan/npc/gongsun.c</code>），她的文件没有被任何房间 clone；即使在场，<code>wujian-shu</code> 的 <code>valid_learn</code> 要求 <code>art-cognize</code> ≥30，而艺术修养全库没有提升入口。',
    files: ['kungfu/skill/wujian-shu.c', 'd/changan/npc/gongsun.c', 'kungfu/skill/art-cognize.c'],
  },
  'wuyun-jianfa': {
    cat: 'none', short: '无入口：梅庄丹青生、黄钟公持有',
    detail: '持有者是梅庄丹青生和黄钟公（均无门派）；没有教学、<code>recognize_apprentice</code>、秘籍或任务记录。',
    files: ['d/meizhuang/npc/danqing-sheng.c', 'd/meizhuang/npc/huangzhong-gong.c'],
  },
  'wuzheng-xinfa': {
    cat: 'none', short: '无入口：梅庄三友持有，无教学',
    detail: '持有者是梅庄丹青生、黄钟公、秃笔翁（均无门派）；没有教学、<code>recognize_apprentice</code>、秘籍或任务记录。',
    files: ['d/meizhuang/npc/danqing-sheng.c', 'd/meizhuang/npc/tubi-weng.c'],
  },
  xinfa: {
    cat: 'none', short: '无入口：心法激发槽位，没有可学来源',
    detail: '<code>cmds/skill/enable.c</code> 把 <code>xinfa</code> 列为「心法」激发槽，但 <code>enable xinfa &lt;武功&gt;</code> 要求玩家自己的 <code>xinfa</code> 等级 ≥1；<code>kungfu/skill/xinfa.c</code> 没有 <code>valid_learn</code> 之外的教学/秘籍/任务来源，全库没有 <code>set_skill("xinfa")</code> 或教学入口，属于未接通的心法激发槽位。',
    files: ['cmds/skill/enable.c', 'kungfu/skill/xinfa.c', 'kungfu/skill/jiuyin-shengong/exert/jiuyin.c'],
  },
  'xiyang-boji': {
    cat: 'none', short: '无入口：仅西洋人模板 NPC 持有',
    detail: '只有生成模板 <code>kungfu/class/generate/european.c</code> 设置该技能；没有教学、秘籍、任务或奇遇入口。',
    files: ['kungfu/class/generate/european.c'],
  },
  'xiyang-jian': {
    cat: 'none', short: '无入口：仅西洋人模板 NPC 持有',
    detail: '只有生成模板 <code>kungfu/class/generate/european.c</code> 设置该技能；没有教学、秘籍、任务或奇遇入口。',
    files: ['kungfu/class/generate/european.c'],
  },
  'xiyang-neigong': {
    cat: 'none', short: '无入口：仅西洋人模板 NPC 持有',
    detail: '只有生成模板 <code>kungfu/class/generate/european.c</code> 持有；<code>valid_learn</code> 要求基本内功 ≥40，但没有教学放行或秘籍。',
    files: ['kungfu/class/generate/european.c', 'kungfu/skill/xiyang-neigong.c'],
  },
  'xuanming-shengong': {
    cat: 'none', short: '无入口：鹤笔翁、鹿杖客持有，无教学',
    detail: '持有者是万安寺的鹤笔翁、鹿杖客；两人没有收徒或 <code>recognize_apprentice</code> 放行，全库无秘籍、任务或奇遇记录。',
    files: ['d/tulong/yitian/npc/hebiweng.c', 'd/tulong/yitian/npc/luzhangke.c'],
  },
  'xuanming-zhang': {
    cat: 'quest', short: '仅师门任务 0.01% 随机传功',
    detail: '持有者鹤笔翁、鹿杖客不收徒也没有秘籍；<code>adm/daemons/questd.c</code> 把它列在师门任务随机传功池，完成师门任务约 0.01% 直接赋到 50 级，不能主动指定。',
    files: ['adm/daemons/questd.c', 'd/tulong/yitian/npc/hebiweng.c'],
  },
  'xuanyuan-arrow': {
    cat: 'none', short: '无入口：16 位元兵持有，无教学或秘籍',
    detail: '16 个明教/万安寺元兵持有；全库没有教学、<code>recognize_apprentice</code>、秘籍或任务奖励记录（此前资料也注明没有教这门或对应的书）。',
    files: ['d/mingjiao/yuan/li4.c', 'kungfu/skill/xuanyuan-arrow.c'],
  },
  yanfly: {
    cat: 'none', short: '无入口：仅侠客岛史婆婆持有',
    detail: '只有侠客岛史婆婆（<code>d/xiakedao/npc/shipopo.c</code>，无门派）持有；她不收徒，也没有 <code>recognize_apprentice</code>、秘籍或任务记录。',
    files: ['d/xiakedao/npc/shipopo.c'],
  },
  'yijin-duangu': {
    cat: 'obtainable', short: '研读九阴真经：research yijin-duangu from 九阴真经',
    detail: '带着 <code>/d/tulong/obj/zhenjing</code>（或 zhenjing2）用 <code>research yijin-duangu from 九阴真经</code> 研读；要求实战经验 ≥50 万、识字 ≥1、悟性 ≥26、基本内功 ≥100、精/气 ≥100、潜能 ≥10；每次扣 100 精、100 气、10 点已学点数，涨 <code>10 + random(悟性×2)</code>，上限 199 级（无性 49 级封顶，狡黠多变 199、心狠手辣 169、阴险狡诈 139）。',
    files: ['d/tulong/obj/zhenjing.c', 'd/tulong/obj/zhenjing2.c', 'kungfu/skill/yijin-duangu.c'],
  },
  'yinfeng-dao': {
    cat: 'none', short: '无入口：波斯明教四使只放行梵文',
    detail: '持有者是波斯明教总舵的辉月使、流云使、妙风使等 4 人；他们的 <code>recognize_apprentice</code> 只放行 <code>sanscrit</code>，该门派没有收徒入口，全库无秘籍或任务记录。',
    files: ['d/tulong/yitian/npc/huiyue.c', 'd/tulong/yitian/npc/liuyun.c'],
  },
  yujiashu: {
    cat: 'none', short: '无入口：仅天竺人模板 NPC 持有',
    detail: '只有生成模板 <code>kungfu/class/generate/indian.c</code> 持有；<code>valid_learn</code> 要求基本内功 ≥100、男性，但没有教学放行、秘籍或任务入口。',
    files: ['kungfu/class/generate/indian.c', 'kungfu/skill/yujiashu.c'],
  },
  'yunlong-shenfa': {
    cat: 'quest', short: '仅师门任务 0.01% 随机传功',
    detail: '持有者分布在红花会、青城派、云龙门等，均无教学或秘籍；<code>adm/daemons/questd.c</code> 把它列在师门任务随机传功池，完成师门任务约 0.01% 直接赋到 50 级，不能主动指定。',
    files: ['adm/daemons/questd.c', 'd/hangzhou/honghua/chang1.c'],
  },
  'yunlong-shengong': {
    cat: 'none', short: '无入口：红花会/青城/云龙门持有，无教学',
    detail: '持有者是红花会群雄（无门派）、青城派和云龙门弟子；这两个门派在本版都没有收徒入口，全库无教学、<code>recognize_apprentice</code> 或秘籍。',
    files: ['d/hangzhou/honghua/chen.c', 'kungfu/class/yunlong/chen.c'],
  },
  'yunlong-shou': {
    cat: 'none', short: '无入口：红花会/青城/云龙门持有，无教学',
    detail: '持有者是红花会群雄（无门派）、青城派和云龙门弟子；没有教学、<code>recognize_apprentice</code> 或秘籍记录。',
    files: ['d/hangzhou/honghua/chang1.c', 'kungfu/class/yunlong/xuanzhen.c'],
  },
  'yunlong-zhua': {
    cat: 'none', short: '无入口：红花会/青城/云龙门持有，无教学',
    detail: '持有者与云龙手相同，都是红花会、青城派、云龙门的人；没有教学、<code>recognize_apprentice</code> 或秘籍记录。',
    files: ['d/hangzhou/honghua/chang1.c', 'kungfu/class/yunlong/xuanzhen.c'],
  },
  'zhongping-qiang': {
    cat: 'none', short: '无入口：全金发、郝某持有，无教学',
    detail: '持有者是全金发（无门派）与灵州郝某；没有教学、<code>recognize_apprentice</code>、秘籍或任务记录。',
    files: ['d/guiyun/npc/quanjinfa.c', 'd/lingzhou/npc/hao.c'],
  },
  'zhuihun-jian': {
    cat: 'quest', short: '仅师门任务 0.01% 随机传功',
    detail: '持有者只有红花会无尘道人（无门派、无教学/秘籍）；<code>adm/daemons/questd.c</code> 把它列入师门任务随机传功池，完成师门任务约 0.01% 直接赋到 50 级，不能主动指定。',
    files: ['adm/daemons/questd.c', 'd/hangzhou/honghua/wuchen.c'],
  },
  'zijinbagua-dao': {
    cat: 'obtainable', short: '奇遇：story/baguadao 随机传 50 级',
    detail: '<code>adm/daemons/story/baguadao.c</code> 随机选人（<code>opinion/ultra</code>、有门派且不是关外胡家、出生家族不是关外胡家、神 &lt;0、基本刀法 &gt;120、基本剑法 &gt;100、未学过、没触发过 <code>story/baguadao</code>），播放剧情后把等级补到 50 级。不能主动领取。',
    files: ['adm/daemons/story/baguadao.c'],
  },
};

// 41 门无玩家入口武功按原因再分五类，便于核对和后续逐类处理。
export const ACQUIRE_NONE_GROUPS = {
  sect: { label: '门派/门派 NPC 无收徒入口', desc: '持有者所属门派在本版源码里没有 attempt_apprentice/recruit 收徒入口，或只对特定技能放行（如波斯明教只放行梵文），玩家无法通过正常拜师获得。' },
  template: { label: '生成 NPC 模板专属', desc: '仅由日本、西洋、印度等生成 NPC 模板设置，没有教学、秘籍、任务或奇遇入口。' },
  npc_only: { label: '仅 NPC 持有、无教学/秘籍', desc: '有固定或剧情 NPC 持有，但持有者不收徒、不放行请教，全库没有秘籍、任务或奇遇记录。' },
  unplaced: { label: '持有者未放置/前置不可达', desc: '唯一持有者没有被任何房间生成或放置，或前置武功本身无获取入口。' },
  system: { label: '系统槽位/类型/无持有者', desc: '属于技能槽位、自创类型、配套内功文件或只被内部系统使用，没有玩家可学的独立入口。' },
};
const NONE_GROUP_OF = {
  'hengshan-jian': 'sect', 'hengshan-sword': 'sect', 'kuihua-xinfa': 'sect', 'kunlun-jian': 'sect',
  'shenghuo-xinfa': 'sect', 'songshan-sword': 'sect', 'songshan-xinfa': 'sect', 'taishan-sword': 'sect',
  'taishan-xinfa': 'sect', 'tougu-zhen': 'sect', 'yinfeng-dao': 'sect', 'yunlong-shengong': 'sect',
  'yunlong-shou': 'sect', 'yunlong-zhua': 'sect', houquan: 'sect', 'kuangfeng-blade': 'sect', 'duanyun-fu': 'sect',
  'dongyang-dao': 'template', 'fushang-neigong': 'template', renshu: 'template', 'xiyang-boji': 'template',
  'xiyang-jian': 'template', 'xiyang-neigong': 'template', yujiashu: 'template',
  'juemen-gun': 'npc_only', 'lianhuan-mizongtui': 'npc_only', piaoyibu: 'npc_only', 'rulai-shenzhang': 'npc_only',
  'shigu-bifa': 'npc_only', 'wuyun-jianfa': 'npc_only', 'wuzheng-xinfa': 'npc_only', 'xuanming-shengong': 'npc_only',
  'xuanyuan-arrow': 'npc_only', yanfly: 'npc_only', 'zhongping-qiang': 'npc_only',
  'art-cognize': 'unplaced', 'wujian-shu': 'unplaced',
  axe: 'system', magic: 'system', 'shedao-neigong': 'system', xinfa: 'system',
};
for (const [id, g] of Object.entries(NONE_GROUP_OF)) {
  if (SKILL_ACQUIRE[id] && SKILL_ACQUIRE[id].cat === 'none') SKILL_ACQUIRE[id].group = g;
}

