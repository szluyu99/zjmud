// 路线图（go）没推导出来的 571 间房：按源码核对的入口分类与进入方法。
// 390 间单独成组；剩下 181 间有源码条件门/动作线索，由 buildRoomEntries 按门/动作入口自动补全。
export const ROOM_ENTRY_CAT = {
  clue: '条件门/动作线索',
  event: '活动/定时系统',
  instance: '副本/试炼',
  special: '特殊入口',
  transport: '船渡/交通',
  system: '死亡/出生/处罚',
  none: '未找到静态入口',
};

export const ROOM_ENTRY_GROUPS = [
  { id: 'clue', cat: 'clue', label: '条件门 / 特殊动作入口线索', short: '条件入口', detail: '', files: [], auto: true },
  { id: 'shaolin_forest_rand', cat: 'special', label: '少林松树林随机段', short: '松树林随机移动', detail: '少林寺的松树林 9–13 间四个出口每次加载随机指向 <code>shulin6</code>–<code>shulin13</code>（<code>random(8)+6</code>），前面的 1–8 间也有 <code>random(10)+2</code> 出口。路线图抓到的只是某一次加载的随机结果，偶尔会漏掉其中一两间；从少林广场东侧松树林走进去，在林子里按方向随机移动即可到达。', files: ['d/shaolin/shulin9.c', 'd/shaolin/shulin10.c', 'd/shaolin/shulin11.c', 'd/shaolin/shulin12.c', 'd/shaolin/shulin13.c'], auto: true, match: /^\/d\/shaolin\/shulin(?:9|1[0-3])$/ },
  { id: 'dynamic', cat: 'special', label: '随机出口 / 动态场景', short: '运行时随机路径', detail: '源码出口由随机函数或运行时生成决定，静态抓取时可能没有连上；需要按对应源码在运行时进入。', files: [], auto: true },
  {"id":"arena","cat":"event","label":"门派竞技场","short":"门派竞技 · 周六报名","detail":"共 20 个门派竞技场，每处 5 间比赛房。周六 21:00–21:09（<code>MENPAI_DAY=6</code>、21 点前 9 分）在本门派「竞技场」入口用 <code>jjsign</code> 报名；要求本门弟子、年龄 ≥18、经验 ≥200000。21:10 自动进场，活动结束或落败后送回入口。","files":["include/jjenter.h","include/huodong.h","d/gaibang/jingji/enter.c"],"rooms":["/d/baituo/jingji/center","/d/baituo/jingji/east","/d/baituo/jingji/north","/d/baituo/jingji/south","/d/baituo/jingji/west","/d/dali/jingji/center","/d/dali/jingji/east","/d/dali/jingji/north","/d/dali/jingji/south","/d/dali/jingji/west","/d/emei/jingji/center","/d/emei/jingji/east","/d/emei/jingji/north","/d/emei/jingji/south","/d/emei/jingji/west","/d/gaibang/jingji/center","/d/gaibang/jingji/east","/d/gaibang/jingji/north","/d/gaibang/jingji/south","/d/gaibang/jingji/west","/d/guanwai/jingji/center","/d/guanwai/jingji/east","/d/guanwai/jingji/north","/d/guanwai/jingji/south","/d/guanwai/jingji/west","/d/gumu/jingji/center","/d/gumu/jingji/east","/d/gumu/jingji/north","/d/gumu/jingji/south","/d/gumu/jingji/west","/d/huashan/jingji/center","/d/huashan/jingji/east","/d/huashan/jingji/north","/d/huashan/jingji/south","/d/huashan/jingji/west","/d/huashan/jingji2/center","/d/huashan/jingji2/east","/d/huashan/jingji2/north","/d/huashan/jingji2/south","/d/huashan/jingji2/west","/d/lingjiu/jingji/center","/d/lingjiu/jingji/east","/d/lingjiu/jingji/north","/d/lingjiu/jingji/south","/d/lingjiu/jingji/west","/d/mingjiao/jingji/center","/d/mingjiao/jingji/east","/d/mingjiao/jingji/north","/d/mingjiao/jingji/south","/d/mingjiao/jingji/west","/d/quanzhen/jingji/center","/d/quanzhen/jingji/east","/d/quanzhen/jingji/north","/d/quanzhen/jingji/south","/d/quanzhen/jingji/west","/d/shaolin/jingji/center","/d/shaolin/jingji/east","/d/shaolin/jingji/north","/d/shaolin/jingji/south","/d/shaolin/jingji/west","/d/shenlong/jingji/center","/d/shenlong/jingji/east","/d/shenlong/jingji/north","/d/shenlong/jingji/south","/d/shenlong/jingji/west","/d/taohua/jingji/center","/d/taohua/jingji/east","/d/taohua/jingji/north","/d/taohua/jingji/south","/d/taohua/jingji/west","/d/wudang/jingji/center","/d/wudang/jingji/east","/d/wudang/jingji/north","/d/wudang/jingji/south","/d/wudang/jingji/west","/d/xiaoyao/jingji/center","/d/xiaoyao/jingji/east","/d/xiaoyao/jingji/north","/d/xiaoyao/jingji/south","/d/xiaoyao/jingji/west","/d/xingxiu/jingji/center","/d/xingxiu/jingji/east","/d/xingxiu/jingji/north","/d/xingxiu/jingji/south","/d/xingxiu/jingji/west","/d/xuedao/jingji/center","/d/xuedao/jingji/east","/d/xuedao/jingji/north","/d/xuedao/jingji/south","/d/xuedao/jingji/west","/d/xueshan/jingji/center","/d/xueshan/jingji/east","/d/xueshan/jingji/north","/d/xueshan/jingji/south","/d/xueshan/jingji/west","/d/yanziwu/jingji/center","/d/yanziwu/jingji/east","/d/yanziwu/jingji/north","/d/yanziwu/jingji/south","/d/yanziwu/jingji/west"]},
  {"id":"xiakedao_boat","cat":"transport","label":"侠客岛（南海渔港坐船）","short":"海港 enter boat · 7 秒到海滩","detail":"在南海渔港 <code>/d/xiakedao/haigang</code> 用 <code>enter boat</code> 上船，先到 <code>duchuan</code> 小舟等 7 秒，由 <code>home()</code> 送到海滩 <code>haitan</code>；岛上其余房间再由步行、攀爬、推门、辟水珠等进入。","files":["d/xiakedao/haigang.c","d/xiakedao/duchuan.c","d/xiakedao/haitan.c"],"rooms":["/d/xiakedao/chashi","/d/xiakedao/dahai","/d/xiakedao/dating","/d/xiakedao/dongmen","/d/xiakedao/gudi","/d/xiakedao/haitan","/d/xiakedao/lin1","/d/xiakedao/lin2","/d/xiakedao/lin3","/d/xiakedao/lin4","/d/xiakedao/lin5","/d/xiakedao/lin6","/d/xiakedao/lin7","/d/xiakedao/lin8","/d/xiakedao/midao6","/d/xiakedao/midao7","/d/xiakedao/midao8","/d/xiakedao/neiting","/d/xiakedao/pubu","/d/xiakedao/road1","/d/xiakedao/road2","/d/xiakedao/road3","/d/xiakedao/road4","/d/xiakedao/road5","/d/xiakedao/road6","/d/xiakedao/road7","/d/xiakedao/road8","/d/xiakedao/shanmen","/d/xiakedao/shibi","/d/xiakedao/shidong1","/d/xiakedao/shidong10","/d/xiakedao/shidong2","/d/xiakedao/shidong3","/d/xiakedao/shidong4","/d/xiakedao/shidong5","/d/xiakedao/shidong6","/d/xiakedao/shidong7","/d/xiakedao/shidong8","/d/xiakedao/shidong9","/d/xiakedao/shihole1","/d/xiakedao/shihole2","/d/xiakedao/shihole3","/d/xiakedao/shihole4","/d/xiakedao/shihole5","/d/xiakedao/shihole6","/d/xiakedao/shimen","/d/xiakedao/shiroom01","/d/xiakedao/shiroom02","/d/xiakedao/shiroom03","/d/xiakedao/shiroom04","/d/xiakedao/shiroom05","/d/xiakedao/shiroom06","/d/xiakedao/shiroom07","/d/xiakedao/shiroom08","/d/xiakedao/shiroom09","/d/xiakedao/shiroom10","/d/xiakedao/shiroom11","/d/xiakedao/shiroom12","/d/xiakedao/shiroom13","/d/xiakedao/shiroom14","/d/xiakedao/shiroom15","/d/xiakedao/shiroom16","/d/xiakedao/shiroom17","/d/xiakedao/shiroom18","/d/xiakedao/shiroom19","/d/xiakedao/shiroom20","/d/xiakedao/shiroom21","/d/xiakedao/shiroom22","/d/xiakedao/shiroom23","/d/xiakedao/shiroom24","/d/xiakedao/shufang","/d/xiakedao/wangyun","/d/xiakedao/wuchang","/d/xiakedao/wuqiku","/d/xiakedao/xiaodian","/d/xiakedao/xiuxis","/d/xiakedao/xiuxis2","/d/xiakedao/yadi","/d/xiakedao/yingbin","/d/xiakedao/yongdao1","/d/xiakedao/yongdao2","/d/xiakedao/yongdao3"]},
  {"id":"xiakedao_dead","cat":"none","label":"侠客岛旧密道 / 旧山路（无入口）","short":"旧场景残留","detail":"<code>midao1</code>–<code>5</code> 是一段封闭环路（midao5 只能 out 到内厅，但没有从内厅进去的出口）；<code>xkroad1/2</code> 是旧版南岭山路，只能从里面走出来，没有入口。","files":["d/xiakedao/midao1.c","d/xiakedao/midao5.c","d/xiakedao/xkroad1.c"],"rooms":["/d/xiakedao/midao1","/d/xiakedao/midao2","/d/xiakedao/midao3","/d/xiakedao/midao4","/d/xiakedao/midao5","/d/xiakedao/xkroad1","/d/xiakedao/xkroad2"]},
  {"id":"pk","cat":"event","label":"屠人赛","short":"屠人场入口 sign · 两场","detail":"每天两场：初级 20:00 开始（经验 3000–500 万）、高级 21:00 开始（经验 3000–20 亿）。比赛进入准备阶段（GET_READY，约 5 分钟）时到长安 <code>/d/pk/entry</code> 找乌老大用 <code>sign</code> 报名；报名时不能有饥饿、通缉、伤口等状态，也不能背着活人。到点后由 <code>pkd</code> 随机送进 <code>turen1</code>–<code>turen12</code> 自由混战。","files":["adm/daemons/pkd.c","d/pk/entry.c","d/pk/npc/wu.c"],"rooms":["/d/pk/turen1","/d/pk/turen10","/d/pk/turen11","/d/pk/turen12","/d/pk/turen2","/d/pk/turen3","/d/pk/turen4","/d/pk/turen5","/d/pk/turen6","/d/pk/turen7","/d/pk/turen8","/d/pk/turen9"]},
  {"id":"fuben_heifeng","cat":"instance","label":"黑风寨副本","short":"藏宝图 · 30 分钟","detail":"用「藏宝图」进：固定图 <code>clone/baotu/heifeng1</code> 在 <code>/d/city/jiaowai7</code> 使用；随机图 <code>/d/fuben/obj/heifeng1</code> 由东方使者 <code>ask shizhe about 藏宝图</code>（每周一次）或飞贼掉落，图上会标出随机房间。到标注房间用 <code>use</code> 打开入口，创建者再输入 <code>fuben &lt;编号&gt;</code> 进入，30 分钟后自动关闭。","files":["d/fuben/obj/heifeng1.c","clone/baotu/heifeng1.c","adm/daemons/fubend.c","adm/npc/shizhe.c"],"rooms":["/d/fuben/heifeng/enter","/d/fuben/heifeng/room1","/d/fuben/heifeng/room11","/d/fuben/heifeng/room12","/d/fuben/heifeng/room13","/d/fuben/heifeng/room14","/d/fuben/heifeng/room15","/d/fuben/heifeng/room16","/d/fuben/heifeng/room2","/d/fuben/heifeng/room3","/d/fuben/heifeng/room4"]},
  {"id":"fuben_wolong","cat":"instance","label":"卧龙堡副本","short":"卧龙令 / 藏宝图 · 30 分钟","detail":"用「卧龙令」或「卧龙堡藏宝图」进：卧龙令 <code>clone/vip/ling_wolong</code> 到 <code>/d/beijing/road1</code> 使用；藏宝图 <code>clone/baotu/wolong</code> 在 <code>/d/city/jiaowai7</code> 使用。创建实例后由创建者 <code>fuben &lt;编号&gt;</code> 进入，30 分钟后自动关闭。","files":["clone/vip/ling_wolong.c","clone/baotu/wolong.c","adm/daemons/fubend.c"],"rooms":["/d/fuben/wolong/enter","/d/fuben/wolong/room0","/d/fuben/wolong/room1","/d/fuben/wolong/room11","/d/fuben/wolong/room12","/d/fuben/wolong/room13","/d/fuben/wolong/room14","/d/fuben/wolong/room15","/d/fuben/wolong/room16","/d/fuben/wolong/room2","/d/fuben/wolong/room3","/d/fuben/wolong/room4"]},
  {"id":"fuben_qianchipu","cat":"instance","label":"千尺瀑 · 逆流而上","short":"千尺瀑 niliu · 个人试炼","detail":"从华山千尺幢 <code>/d/huashan/qianchi</code> 走到 <code>/d/fuben/qianchipu/qianchipu</code>，用 <code>niliu</code> 创建个人试炼房 <code>qianchipu2</code>；要求经验 ≥800000、未被通缉，按 <code>last_qianchi</code> 每日限制重来。","files":["d/fuben/qianchipu/qianchipu.c","d/fuben/qianchipu/qianchipu2.c","d/huashan/qianchi.c"],"rooms":["/d/fuben/qianchipu/qianchipu2"]},
  {"id":"fuben_xixia","cat":"instance","label":"西夏校场擂台","short":"西夏校场 tiaozhan · 需挑战令牌","detail":"灵州北大街往西到 <code>/d/fuben/xixia/jiaochang</code>，用 <code>tiaozhan 1</code>–<code>tiaozhan 8</code> 选难度；需要持有挑战令牌 <code>tiaozhan ling</code>（<code>clone/shizhe/ling_tiaozhan</code>）。会创建临时擂台 <code>jiaochang2</code> 并放入对应等级的西夏武士。","files":["d/fuben/xixia/jiaochang.c","d/fuben/xixia/jiaochang2.c","clone/shizhe/ling_tiaozhan.c"],"rooms":["/d/fuben/xixia/jiaochang2"]},
  {"id":"fuben_canglong_dead","cat":"none","label":"卧龙堡旧副本房间（不可创建）","short":"fubend 未注册 canglong","detail":"高级藏宝图 <code>canglong1</code> 的 <code>fuben_type</code> 写 <code>canglong</code>，但 <code>adm/daemons/fubend.c</code> 的 <code>fuben_list</code> 只有 heifeng 和 wolong，调用会返回「创建失败，无此副本」，这 17 间房间静态上无法被创建进入。","files":["d/fuben/obj/canglong1.c","adm/daemons/fubend.c","d/fuben/canglong/enter.c"],"rooms":["/d/fuben/canglong/enter","/d/fuben/canglong/room1","/d/fuben/canglong/room10","/d/fuben/canglong/room11","/d/fuben/canglong/room12","/d/fuben/canglong/room13","/d/fuben/canglong/room14","/d/fuben/canglong/room15","/d/fuben/canglong/room16","/d/fuben/canglong/room2","/d/fuben/canglong/room3","/d/fuben/canglong/room4","/d/fuben/canglong/room5","/d/fuben/canglong/room6","/d/fuben/canglong/room7","/d/fuben/canglong/room8","/d/fuben/canglong/room9"]},
  {"id":"death_realm","cat":"system","label":"死后阴间","short":"死亡后落到鬼门关","detail":"玩家死亡（未使用傀儡等免死）时由 <code>feature/damage.c</code> 移到 <code>DEATH_ROOM=/d/death/gate</code>；可以走到 gateway、鬼门大道 road1–3、小店/黑店 inn1/2，由白无常送回复活点 <code>/d/city/wumiao</code>。","files":["feature/damage.c","include/login.h","d/death/gate.c","d/death/npc/wgargoyle.c"],"rooms":["/d/death/gate","/d/death/gateway","/d/death/inn1","/d/death/inn2","/d/death/road1","/d/death/road2","/d/death/road3"]},
  {"id":"death_block","cat":"system","label":"小黑屋 / 申述室（处罚管理）","short":"违规处罚 / 管理员入口","detail":"不是普通玩家可自由进入的场景：登录检查（<code>adm/daemons/logind.c</code>）和管理员召唤会把违规账号放进 <code>block</code> 小黑屋，向南到 <code>shenxun</code> 申述室。","files":["adm/daemons/logind.c","cmds/imm/summon1.c","d/death/block.c","d/death/shenxun.c"],"rooms":["/d/death/block","/d/death/shenxun"]},
  {"id":"death_god_dead","cat":"none","label":"天堂 / 圣殿（旧场景，无入口）","short":"旧场景残留","detail":"<code>god1/god2</code> 只在 reset 后设置 up/down 出口（down 到武庙），全库没有任何房间、NPC 或动作把人送进来；属于未接上的旧天堂场景。","files":["d/death/god1.c","d/death/god2.c"],"rooms":["/d/death/god1","/d/death/god2"]},
  {"id":"register_birth","cat":"system","label":"新角色注册 / 出生","short":"新角色登录流程","detail":"新角色登录按 <code>include/login.h</code> 的 REGISTER_ROOM=<code>/d/register/entry</code> 进入世外桃源，四向去四间性格房，再到阎罗殿 <code>yanluodian</code> 出生。","files":["include/login.h","adm/daemons/logind.c","d/register/entry.c","d/register/yanluodian.c"],"rooms":["/d/register/entry","/d/register/roome","/d/register/roomn","/d/register/rooms","/d/register/roomw","/d/register/yanluodian"]},
  {"id":"register_prison","cat":"system","label":"新人监狱（默认监狱）","short":"DEFAULT_PRISON","detail":"<code>clone/user/user.c</code> 默认监狱 <code>DEFAULT_PRISON=/d/register/prison</code>；被官府或任务调用 <code>get_into_prison()</code> 处罚时落入，刑满由小鬼按时间放回武庙或鬼门关。","files":["clone/user/user.c","d/register/prison.c"],"rooms":["/d/register/prison"]},
  {"id":"newbie_dead","cat":"none","label":"旧注册流程拷贝","short":"旧拷贝无引用","detail":"登录和出生实际用的是 <code>/d/register</code>（REGISTER_ROOM/BORN_ROOM）；<code>/d/newbie</code> 这一套是旧拷贝，除自身外没有引用，进不去。","files":["include/login.h","adm/daemons/logind.c","d/newbie/entry.c"],"rooms":["/d/newbie/entry","/d/newbie/prison","/d/newbie/roome","/d/newbie/roomn","/d/newbie/rooms","/d/newbie/roomw","/d/newbie/yanluodian"]},
  {"id":"huanggon_dead","cat":"none","label":"皇宫旧场景（整片断开）","short":"整片无外部引用","detail":"<code>d/huanggon</code> 这一整套皇宫房间与外面没有任何出口或动作引用；<code>tinglang2</code> 的 south 还指向不存在的 taihedai。只有内部房间互通，属于旧地图残留。","files":["d/huanggon/houyuan.c","d/huanggon/tinglang2.c"],"rooms":["/d/huanggon/fang1","/d/huanggon/fang2","/d/huanggon/houhuayuan","/d/huanggon/houhuayuan2","/d/huanggon/houyuan","/d/huanggon/inwell","/d/huanggon/majuan","/d/huanggon/qihedian","/d/huanggon/shanfang","/d/huanggon/shufang","/d/huanggon/tinglang1","/d/huanggon/tinglang2","/d/huanggon/tinglang3","/d/huanggon/zoulang1"]},
  {"id":"city_kongzhong","cat":"special","label":"空中（飞行中转）","short":"fly 指令途中","detail":"在任意可飞行位置用 <code>fly &lt;地点&gt;</code>，会先移到 <code>/d/city/kongzhong</code>，普通 6 秒 / VIP 2 秒后落到目标城市入口。","files":["cmds/usr/fly.c"],"rooms":["/d/city/kongzhong"]},
  {"id":"city_houyuan2","cat":"special","label":"武馆后院（暗道 / 跳窗）","short":"zuan dong / tiao chuang","detail":"武馆破祠堂 <code>/d/city/wuguan/citang</code> 用 <code>zuan dong</code>，或冬暖阁 <code>woshi</code> 用 <code>tiao chuang</code>（需轻功 ≥100）进入后院 <code>houyuan2</code>；再从它的跳窗/钻洞动作回 citang/woshi。","files":["d/city/wuguan/citang.c","d/city/wuguan/woshi.c","d/city/wuguan/houyuan2.c"],"rooms":["/d/city/wuguan/houyuan2"]},
  {"id":"city_zhujuan","cat":"special","label":"猪圈（养猪大法）","short":"feed 玩家","detail":"只有学了 <code>feed-power</code> 的玩家在聊天房对发呆 ≥120 秒的其他玩家用 <code>feed &lt;玩家&gt;</code>（或 <code>feed all</code>）才能把人送进 <code>/d/city/zhujuan</code>；本人不能送自己。猪圈只能 <code>up</code> 回客栈。","files":["cmds/usr/feed.c","d/city/zhujuan.c"],"rooms":["/d/city/zhujuan"]},
  {"id":"city_dead_proto","cat":"none","label":"旧城市占位房","short":"原型占位 / 单向出口","detail":"<code>damo/quanzhou/shenlong/tianshan</code> 是早期原型房：描述写着「需要更多的说明……」，只有一条单向出口通向 road 编号，全库没有入口。","files":["d/city/damo.c","d/city/quanzhou.c","d/city/shenlong.c","d/city/tianshan.c"],"rooms":["/d/city/damo","/d/city/quanzhou","/d/city/shenlong","/d/city/tianshan"]},
  {"id":"city_dead_ferry","cat":"none","label":"旧扬州渡船","short":"船夫未放置","detail":"<code>d/city/duchuan</code> 对应的 <code>city/npc/chuanfu1/2</code> 没有放到任何房间；现在汉水渡船在 <code>d/shaolin/hanshui1/2</code>，这一间船房没有入口。","files":["d/city/duchuan.c","d/city/npc/chuanfu1.c"],"rooms":["/d/city/duchuan"]},
  {"id":"city_dead_tree","cat":"none","label":"旧大榕树树屋 / 市集","short":"旧版场景","detail":"<code>shiji/level_up/guest</code> 是旧版大榕树上的市集和树屋，城市出口已改成 guangchang 树洞；全库没有 climb/up 等入口指向它们。","files":["d/city/shiji.c","d/city/level_up.c","d/city/guest.c","d/city/guangchang.c"],"rooms":["/d/city/guest","/d/city/level_up","/d/city/shiji"]},
  {"id":"city_dead_wuguan","cat":"none","label":"旧扬州武馆房间","short":"旧武馆残留","detail":"<code>d/city/wuguan.c</code> 是旧武馆；xidajie2 的 north 指向 <code>wuguan/menlang</code>，不是它，而且它的 north 指向不存在的 <code>wuguan/damen</code>。现代武馆内景在 <code>d/city/wuguan/</code> 目录下，这一间是旧残留。","files":["d/city/wuguan.c","d/city/xidajie2.c"],"rooms":["/d/city/wuguan"]},
  {"id":"city_dead_martial","cat":"none","label":"扬州武斗场（入口注释）","short":"入口被注释","detail":"<code>ximenroad</code> 的 north 出口指向 wudou 的一行被注释掉了；wudou 自己也只靠动作 wudou 进 leitai2，所以两间都进不去。","files":["d/city/ximenroad.c","d/city/wudou.c","d/city/leitai2.c"],"rooms":["/d/city/wudou","/d/city/leitai2"]},
  {"id":"city_dead_misc","cat":"none","label":"城市其他旧房间","short":"旧房间无入口","detail":"这些城市旧房间没有入口或入口被注释掉。","files":["d/city/cangku.c","d/city/library.c","d/city/wanan.c","d/city/zuixianlou3.c","d/city/zuixianlou2.c"],"rooms":["/d/city/cangku","/d/city/library","/d/city/wanan","/d/city/zuixianlou3"],"perRoom":{"/d/city/cangku":"仓库没有出口也没有引用，init 只改 startroom；属于旧「被拐卖」场景残留。","/d/city/library":"图书馆只有 south 出口回丽春院，丽春院和全库没有入口指向它。","/d/city/wanan":"旧万安寺只有 north 回广场，广场没有路指向它；新的万安寺副本在 clone/fuben/wanansi 和 tulong/yitian。","/d/city/zuixianlou3":"醉仙楼二楼指向三楼的 up 出口被注释掉了，三楼没有其他入口。"}},
  {"id":"xingxiu_desert","cat":"special","label":"西域大沙漠（随机移动）","short":"沙漠内随机落点","detail":"从白驼山戈壁 <code>/d/baituo/gebi</code> 往东进 <code>/d/xingxiu/shamo10</code>，或从星宿一带进 <code>/d/xingxiu/shamo</code>；沙漠房间继承同一脚本，每次离开随机落到 <code>shamo1</code>–<code>shamo10</code>，所以 shamo2–9 都能随机走到。","files":["d/xingxiu/shamo.c","d/xingxiu/shamo10.c","d/baituo/gebi.c"],"rooms":["/d/xingxiu/shamo2","/d/xingxiu/shamo3","/d/xingxiu/shamo4","/d/xingxiu/shamo5","/d/xingxiu/shamo6","/d/xingxiu/shamo7","/d/xingxiu/shamo8","/d/xingxiu/shamo9"]},
  {"id":"xingxiu_dead","cat":"none","label":"白驼山旧入口","short":"目标房间文件不存在","detail":"<code>btshan</code> 的 westup 指向不存在的 btshan1 文件，east 指向 shamo4 但沙漠随机移动不会落进 btshan；没有其他入口。","files":["d/xingxiu/btshan.c","d/xingxiu/shamo.c"],"rooms":["/d/xingxiu/btshan"]},
  {"id":"beijing_forest_dead","cat":"none","label":"京西后林（入口注释）","short":"入口被注释","detail":"<code>ximenwai</code> 往南到 liandan_lin2 的出口被注释掉；<code>liandan_lin1</code> 往北/东/西的出口也被注释，lin2–8 只有自己的内部出口，进不去。","files":["d/beijing/ximenwai.c","d/beijing/liandan_lin1.c","d/beijing/liandan_lin2.c"],"rooms":["/d/beijing/liandan_lin2","/d/beijing/liandan_lin3","/d/beijing/liandan_lin4","/d/beijing/liandan_lin5","/d/beijing/liandan_lin6","/d/beijing/liandan_lin7","/d/beijing/liandan_lin8"]},
  {"id":"beijing_qingmu_dead","cat":"none","label":"青木堂占位房（尚未开放）","short":"占位文件","detail":"<code>qingmumen.c</code> 的 short/long 是乱码占位「青木堂 / 尚未开放」，只有 north 回杨柳胡同；真正的青木堂在 <code>qingmu_men/qingmu_dayuan</code> 一带。","files":["d/beijing/qingmumen.c","d/beijing/yangliu3.c"],"rooms":["/d/beijing/qingmumen"]},
  {"id":"tulong_event","cat":"event","label":"屠龙刀 · 王盘山事件","short":"东海之滨 20:30 上船","detail":"活动 20:30–20:35 在东海之滨 <code>/d/beijing/haigang</code> 用动作「上船」<code>shangchuan</code>（要求经验 ≥1,000,000），先在上海船 <code>/d/tulong/tulong/boat</code> 等约 10 分钟，再由 <code>arrive2</code> 送到王盘山 <code>daobian</code>；可走 gukou、huichang、boat2，剧情还会送进 boat3。","files":["d/beijing/haigang.c","d/tulong/tulong/daobian.c","d/tulong/tulong/npc/zhang.c"],"rooms":["/d/tulong/tulong/boat2","/d/tulong/tulong/boat3","/d/tulong/tulong/daobian","/d/tulong/tulong/gukou","/d/tulong/tulong/huichang"]},
  {"id":"tulong_yitian_dead","cat":"none","label":"倚天屠龙旧移动房","short":"旧版空房","detail":"<code>yitian/move1</code>–<code>3</code> 是旧版元大都/小路/树林空房，没有出口也没有任何引用；实际万安寺路线用的是同目录 road1–3。","files":["d/tulong/yitian/move1.c","d/tulong/yitian/move2.c","d/tulong/yitian/move3.c"],"rooms":["/d/tulong/yitian/move1","/d/tulong/yitian/move2","/d/tulong/yitian/move3"]},
  {"id":"quanzhou_ship","cat":"transport","label":"泉州—澎湖—台湾航线","short":"海港 enter chuan / 澎湖 enter zhou","detail":"泉州海港 <code>/d/quanzhou/haigang</code> 用 <code>enter chuan</code>，等 10 秒到澎湖 <code>penghu</code>；澎湖用 <code>enter zhou</code> 到赤嵌城 <code>chiqian</code>；赤嵌城可步行 north 鸡笼、south 打狗、eastup 日月潭，也能 <code>enter zhou</code> 回澎湖。","files":["d/quanzhou/haigang.c","d/quanzhou/penghu.c","d/quanzhou/chiqian.c"],"rooms":["/d/quanzhou/chiqian","/d/quanzhou/dagou","/d/quanzhou/jilong","/d/quanzhou/penghu","/d/quanzhou/riyuetang"]},
  {"id":"quanzhou_xijie_dead","cat":"none","label":"泉州西街（孤立旧街）","short":"孤立旧场景","detail":"<code>xijie</code> 的 west/north 指向不存在的 zahuopu/laozhai 文件，全库没有任何出口指向 xijie，属于旧版泉州街道残留。","files":["d/quanzhou/xijie.c"],"rooms":["/d/quanzhou/xijie"]},
  {"id":"quanzhou_pig_dead","cat":"none","label":"拱猪王宫（无入口）","short":"无引用场景","detail":"<code>gong</code> 设了 valid_startroom 和六个快捷出口，也有 leave 到巫师休息室，但全库没有任何创建或传送入口；只有名字叫拱猪王才能离开（普通玩家会被拦），静态上找不到正常入口。","files":["d/quanzhou/pig/gong.c"],"rooms":["/d/quanzhou/pig/gong"]},
  {"id":"gaibang_dead","cat":"none","label":"丐帮旧地道（无入口）","short":"旧地道残留","detail":"<code>undergb/zlandao1</code>–<code>2</code> 只能从里面上到土地庙或走到 undertre，土地庙没有下去的口；<code>underxc/xcandao1</code>–<code>2</code> 上到打谷场，打谷场没有下去的口，undertre 的 goto 直达表也没有这两条。","files":["d/gaibang/undergb.c","d/gaibang/underxc.c","d/city/pomiao.c","d/village/square.c","d/gaibang/undertre.c"],"rooms":["/d/gaibang/undergb","/d/gaibang/underxc","/d/gaibang/xcandao1","/d/gaibang/xcandao2","/d/gaibang/zlandao1","/d/gaibang/zlandao2"]},
  {"id":"tianlongsi_dead","cat":"none","label":"天龙寺旧青石大道 / 塔顶","short":"单向旧路 / 无入口","detail":"<code>dadao1</code>–<code>4</code> 是一条只出不进的旧路（通往 emei/qsjie2 和 damen，倒着没有入口）；<code>tading</code> 只有 down 回 ta1，ta1 没有 up，也没有动作送上去。","files":["d/tianlongsi/dadao1.c","d/tianlongsi/dadao4.c","d/tianlongsi/tading.c","d/tianlongsi/ta1.c"],"rooms":["/d/tianlongsi/dadao1","/d/tianlongsi/dadao2","/d/tianlongsi/dadao3","/d/tianlongsi/dadao4","/d/tianlongsi/tading"]},
  {"id":"meizhuang_dead","cat":"none","label":"梅庄湖岸 / 古皇陵 / 两间百木园","short":"单向出口 / 无入口","detail":"<code>hupan</code> 只有向西出到 nanhu1、向北进 xiaolu，但 nanhu1 没有向东到 hupan 的路；<code>lingmu</code> 只有 out 到 hupan 和 south 到 didao5，没有入口；<code>senlin9/10</code> 没有任何房间出口指向它们（百木园迷宫其余房间可达）。","files":["d/meizhuang/hupan.c","d/meizhuang/lingmu.c","d/meizhuang/senlin9.c","d/meizhuang/senlin10.c"],"rooms":["/d/meizhuang/hupan","/d/meizhuang/lingmu","/d/meizhuang/senlin10","/d/meizhuang/senlin9"]},
  {"id":"mingjiao_gudi","cat":"special","label":"昆仑谷底—仙境","short":"tiao → climb → enter dong","detail":"先在悬天石 <code>/d/mingjiao/xuantianshi</code> 用 <code>tiao</code> 到 <code>gudi1</code>，用 <code>climb</code>（轻功 &gt;40）到 <code>gudi2</code>；在 <code>gudi2</code> 用 <code>enter dong</code>（先天臂力 &lt;20 或巫师才进得去）到 <code>gudi3</code>，再走 west/south 到 gudi5/gudi4。","files":["d/mingjiao/gudi1.c","d/mingjiao/gudi2.c","d/mingjiao/gudi3.c","d/mingjiao/xuantianshi.c"],"rooms":["/d/mingjiao/gudi2","/d/mingjiao/gudi3","/d/mingjiao/gudi4","/d/mingjiao/gudi5"]},
  {"id":"baituo_storeroom","cat":"special","label":"白驼山庄储藏室","short":"open door · 需钥匙","detail":"白驼山庄院子 <code>/d/baituo/yuanzi</code> 对 <code>door</code> 用 <code>open door</code>；门上有锁（<code>lock</code> 标记），锁着时需要身上有 <code>key</code>。里面用 <code>open door</code> 回院子，院子可以用 <code>lock door</code> 重新锁上。","files":["d/baituo/yuanzi.c","d/baituo/storeroom.c"],"rooms":["/d/baituo/storeroom"]},
  {"id":"baituo_dead","cat":"none","label":"白驼山墓门 / 小宅落（旧场景）","short":"旧版白驼山残留","detail":"<code>mumen</code> 通往公主坟的 northeast 出口被注释，只剩 south；<code>zhailuo</code> 只有 west 到 liangong，liangong 没有 east 到 zhailuo，二者都无入口。","files":["d/baituo/mumen.c","d/baituo/zhailuo.c","d/baituo/liangong.c"],"rooms":["/d/baituo/mumen","/d/baituo/zhailuo"]},
  {"id":"taohua_boat","cat":"transport","label":"嘉兴海港—桃花岛航线","short":"老船夫 · 出海","detail":"嘉兴海港 <code>/d/quanzhou/jiaxinggang</code> 找老船夫 <code>ask lao chuanfu about 出海</code>（桃花岛弟子免费，其他人给至少一两金子或 10000 文）→ 在海上等 10 秒到 <code>dahai</code> → 海滩 <code>haitan</code> → 南到迷阵入口 <code>tao_in</code>；海滩 <code>enter chuan</code> 回嘉兴海港。","files":["d/quanzhou/jiaxinggang.c","d/taohua/npc/chuanfu.c","d/taohua/haitan.c"],"rooms":["/d/taohua/dahai","/d/taohua/haitan","/d/taohua/tao_in"]},
  {"id":"yanziwu_dead","cat":"none","label":"燕子坞孤房","short":"无入口 / 楼梯未接","detail":"<code>hu</code> 与 <code>muzhuang</code> 既无出口也无引用；<code>zuijing2</code> 只有 down 回 zuijing，zuijing 没有 up，三层楼梯没接上。","files":["d/yanziwu/hu.c","d/yanziwu/muzhuang.c","d/yanziwu/zuijing2.c","d/yanziwu/zuijing.c"],"rooms":["/d/yanziwu/hu","/d/yanziwu/muzhuang","/d/yanziwu/zuijing2"]},
  {"id":"huashan_kuihua","cat":"special","label":"华山山崖（葵花宝典）","short":"玉女祠 jump → 山崖 climb","detail":"玉女祠 <code>/d/huashan/yunuci</code> 用 <code>jump</code> 到 <code>kuihua_2</code>，再用 <code>climb</code>（轻功 &gt;100）爬到 <code>kuihua_1</code>；之后可由东侧松林出，或按剧情看窗偷听。","files":["d/huashan/yunuci.c","d/huashan/kuihua_2.c","d/huashan/kuihua_1.c"],"rooms":["/d/huashan/kuihua_1"]},
  {"id":"huashan_dead","cat":"none","label":"华山洞郎中的家","short":"无入口","detail":"<code>doctorroom</code> 只有 east 出口指向不存在的 <code>road1.c</code>，全库没有入口指向它，NPC 医生文件虽在但房间无入口。","files":["d/huashan/doctorroom.c"],"rooms":["/d/huashan/doctorroom"]},
  {"id":"shaolin_jianyu","cat":"special","label":"少林僧监","short":"违规被执法僧送入","detail":"少林执法（<code>d/shaolin/npc/da-shou.c</code> 打晕、<code>jlyuan.c</code> 杖责等）会把违规玩家送进 <code>/d/shaolin/jianyu</code>，南到 <code>jianyu1</code>。","files":["d/shaolin/npc/da-shou.c","d/shaolin/jlyuan.c","d/shaolin/jianyu.c"],"rooms":["/d/shaolin/jianyu","/d/shaolin/jianyu1"]},
  {"id":"shaolin_wuxing","cat":"special","label":"少林暗道 / 五行洞","short":"狱卒开门 → 五行洞","detail":"在 <code>jianyu1</code> 给狱卒（yu-zu）至少 1000 钱，狱卒打开南门 10 秒到 <code>andao1</code>；往南 <code>rukou</code> 进入五行洞（<code>wuxing0</code>–<code>4</code> 随机落点）。按五行相生方向走满五类计数即可从 <code>andao2</code> 上到鼓楼一层；走错会掉回僧监。","files":["d/shaolin/npc/yu-zu.c","d/shaolin/andao1.c","d/shaolin/rukou.c","d/shaolin/wuxing0.c"],"rooms":["/d/shaolin/andao1","/d/shaolin/andao2","/d/shaolin/rukou","/d/shaolin/wuxing0","/d/shaolin/wuxing1","/d/shaolin/wuxing2","/d/shaolin/wuxing3","/d/shaolin/wuxing4"]},
  {"id":"shaolin_bagua","cat":"special","label":"少林八卦阵阵心","short":"andao3 enter → 走八卦阵","detail":"<code>/d/shaolin/andao3</code> 用 <code>enter</code> 进八卦阵 <code>bagua0</code>；按八卦阵机关的正确顺序（坎→离→震→艮→艮→兑→巽→震→乾→震→兑→巽→离→坎→兑→艮→兑→坎，共 18 步，见 <code>bagua.h</code>）走，走完到阵心 <code>bagua</code>；走错会掉进僧监。","files":["d/shaolin/bagua.h","d/shaolin/bagua0.c","d/shaolin/bagua3.c","d/shaolin/bagua.c"],"rooms":["/d/shaolin/bagua"]},
  {"id":"shaolin_hantan","cat":"special","label":"少林万古寒潭","short":"辟水灵珠 enter tan","detail":"在八卦阵阵心 <code>/d/shaolin/bagua</code> 用 <code>enter tan</code>，必须携带 <code>pishui zhu</code>（辟水灵珠）；进 <code>hantan1</code> 后 10 秒沉到 <code>hantan2</code>，再 5 秒到 <code>hantan3</code>。没有辟水灵珠会被寒气逼回岸上。","files":["d/shaolin/bagua.c","d/shaolin/hantan1.c","d/shaolin/hantan2.c","d/shaolin/hantan3.c"],"rooms":["/d/shaolin/hantan1","/d/shaolin/hantan2","/d/shaolin/hantan3"]},
  {"id":"shaolin_hanshuim","cat":"transport","label":"汉水渡船","short":"船夫只渡货 · 10 秒","detail":"汉水南岸 <code>/d/shaolin/hanshui1</code> 或北岸 <code>hanshui2</code> 的船夫只渡货：身上要有自己的货，再给船夫至少 1000 钱（10 两），上船 <code>/d/shaolin/hanshuim</code> 约 10 秒后到对岸。","files":["d/shaolin/npc/chuanfu1.c","d/shaolin/npc/chuanfu2.c","d/shaolin/hanshuim.c"],"rooms":["/d/shaolin/hanshuim"]},
  {"id":"shaolin_jiebei_dead","cat":"none","label":"少林界碑（未连接占位）","short":"未连接占位","detail":"<code>jiebei.c</code> 描述直接写「界碑——未连接好的区域(jiebei)」，石碑写着道路尚未修好；只有内部两条出口，无入口。","files":["d/shaolin/jiebei.c"],"rooms":["/d/shaolin/jiebei"]},
  {"id":"changan_prison","cat":"system","label":"长安大牢","short":"通缉 / 捕快送入","detail":"被通缉时巡捕 <code>clone/npc/xunbu.c</code> 或张相关代码调用 <code>get_into_prison(0, \"/d/changan/prison\", 30)</code> 关进来；刑满由牢房逻辑放出。","files":["clone/npc/xunbu.c","kungfu/class/misc/zhang.c","d/changan/prison.c"],"rooms":["/d/changan/prison"]},
  {"id":"guanwai_songhuajiang","cat":"transport","label":"松花江面渡船","short":"船夫 1 两银子 · 10 秒","detail":"松花江夏秋化冻时，在船厂 <code>/d/guanwai/chuanchang</code> 或大门坎子 <code>damenkan</code> 给船夫 1 两银子，会先移到江面 <code>songhuajiang</code> 停 10 秒再到对岸（冬天结冰可直接走过去）。","files":["d/guanwai/npc/chuanfu.c","d/guanwai/npc/chuanfu1.c","d/guanwai/songhuajiang.c","d/guanwai/chuanchang.c"],"rooms":["/d/guanwai/songhuajiang"]},
  {"id":"lingzhou_wlroad","cat":"event","label":"西夏王陵争霸","short":"清新泉 wlzb · 帮会每日一次","detail":"帮会成员每天一次在清新泉 <code>/d/lingzhou/qingxinquan</code> 用 <code>wlzb</code> 申请王陵争霸，会临时创建通道 <code>wlroad</code> 并放入石人武士；击败或死亡结算帮会积分。","files":["d/lingzhou/qingxinquan.c","d/lingzhou/wlroad.c"],"rooms":["/d/lingzhou/wlroad"]},
  {"id":"lunjian_jingji","cat":"event","label":"华山论剑竞技场","short":"华山之巅 jjsign · 周日 21 点","detail":"周日（<code>LUNJIAN_DAY=0</code>）21:00–21:09 在华山之巅 <code>/d/lunjian/enter</code> 用 <code>jjsign</code> 报名（同一个 IP 只能一人）；21:10 开赛，最少 5 人，由守护进程两两创建临时 <code>/d/lunjian/jingji</code> 房间对战。","files":["d/lunjian/enter.c"],"rooms":["/d/lunjian/jingji"]},
  {"id":"single_dead","cat":"none","label":"其他单间残留 / 旧拷贝","short":"旧场景 / 错接","detail":"这些单间没有可进入的静态入口。","files":["d/gumu/chongyanggate.c","d/heimuya/bridge.c","d/huanghe/liupanshan.c","d/shenlong/caoping.c","d/wizard/wizard_room.c","d/wudang/langmei.c","d/xiaoyao/liangong.c","d/xueshan/guangcha.c"],"rooms":["/d/gumu/chongyanggate","/d/heimuya/bridge","/d/huanghe/liupanshan","/d/shenlong/caoping","/d/wizard/wizard_room","/d/wudang/langmei","/d/xiaoyao/liangong","/d/xueshan/guangcha"],"perRoom":{"/d/gumu/chongyanggate":"描述写「全真派暂不开放」，只有 southdown 回大校场，没有入口。","/d/heimuya/bridge":"小桥只有 northwest/east 通往白驼山，白驼山没有反向出口指向它。","/d/huanghe/liupanshan":"六盘山只有 northdown 到永登、eastdown 到村子，两处都没有路上去。","/d/shenlong/caoping":"空地 kongdi 的西出口代码指向 jingji/enter，不是 caoping；草坪只有 east 回空地，实际被错接成了不可达。","/d/wizard/wizard_room":"巫师休息室：巫师会客室的 up 出口被注释，只留 down；普通玩家只能靠巫师权限或拱猪王宫的 leave（而王宫本身无入口）到达。","/d/wudang/langmei":"langmei.c 是旧版榔梅园（east 指向不存在的 lameigt），真正可用的是 langmeiyuan.c，旧文件无入口。","/d/xiaoyao/liangong":"石屋只有 south 回林间小道，小道没有 north 到石屋。","/d/xueshan/guangcha":"guangcha.c 是旧版广场，所有出口写在它里面但其他房间都指向 guangchang.c；这个旧文件本身无入口。"}},
];

const DIRS = { north: '北', south: '南', east: '东', west: '西', northup: '北上', southup: '南上', northdown: '北下', southdown: '南下', eastup: '东上', westup: '西上', eastdown: '东下', westdown: '西下', northeast: '东北', northwest: '西北', southeast: '东南', southwest: '西南', enter: '进入', out: '出去', up: '上', down: '下' };
const h = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const code = (s) => '<code>' + h(s) + '</code>';

// 把房间表、howIn/gated 等入口数据合成为 { entries, groups }。
// 没有 go 的房间必须全部归类；没有单独成组的，视为「条件门/动作线索」，按真实入口边生成提示。
export function buildRoomEntries(rooms, howIn, gated) {
  const entries = {};
  for (const g of ROOM_ENTRY_GROUPS) {
    if (g.auto) continue;
    for (const f of g.rooms) {
      if (!rooms[f]) throw new Error('room-entry: 房间不存在 ' + f);
      entries[f] = { cat: g.cat, group: g.id, label: g.label, short: g.short, detail: (g.perRoom && g.perRoom[f]) || g.detail, files: g.files || [] };
    }
  }
  const go = new Set(Object.keys(rooms).filter((f) => rooms[f] && rooms[f].go));
  const adj = new Map();
  const add = (e) => { if (!adj.has(e.from)) adj.set(e.from, []); adj.get(e.from).push(e); };
  for (const [f, r] of Object.entries(rooms)) {
    for (const [d, t] of Object.entries(r.e || {})) if (rooms[t]) add({ from: f, to: t, kind: 'e', dir: d });
    for (const x of (r.x || [])) if (rooms[x.t]) add({ from: f, to: x.t, kind: 'x', data: x });
  }
  for (const [t, arr] of Object.entries(gated || {})) for (const g of arr) if (rooms[g.f] && rooms[t]) add({ from: g.f, to: t, kind: 'ga', data: g });
  for (const [t, arr] of Object.entries(howIn || {})) for (const hh of arr) if (rooms[hh.f] && rooms[t]) add({ from: hh.f, to: t, kind: 'hi', data: hh });
  const parent = new Map();
  const q = [...go];
  for (const f of go) parent.set(f, null);
  for (let i = 0; i < q.length; i++) {
    const cur = q[i];
    for (const e of adj.get(cur) || []) {
      if (parent.has(e.to)) continue;
      parent.set(e.to, e);
      q.push(e.to);
    }
  }
  const rn = (f) => (rooms[f] && rooms[f].s) || f.split('/').pop();
  const dphrase = (d) => ['enter', 'out', 'up', 'down'].includes(d) ? (DIRS[d] || d) : '往' + (DIRS[d] || d);
  const gaText = (e) => {
    const g = e.data, cmd = (g.c || '').replace(/^do_/, ''), req = (g.r || []).filter(Boolean).join('、');
    const base = ['enter', 'out', 'up', 'down'].includes(g.d) ? (DIRS[g.d] || g.d) : '往' + (DIRS[g.d] || g.d) + '进入';
    return '从「' + h(rn(e.from)) + '」' + base + (cmd ? '，先 ' + code(cmd) : '') + (req ? '（' + h(req) + '）' : '');
  };
  const hiText = (e) => {
    const hh = e.data, src = rooms[hh.f] ? rn(hh.f) : hh.f.split('/').pop();
    return (rooms[hh.f] ? '从「' + h(src) + '」用 ' : '由 ' + code(hh.f) + ' 的「') + (hh.a ? code(hh.a) : '动作') + (rooms[hh.f] ? ' 进入' : '」送入');
  };
  const edgeText = (e) => e.kind === 'ga' ? gaText(e) : e.kind === 'hi' ? hiText(e) : e.kind === 'x' ? '用 ' + code(e.data.c || '特殊动作') + ' 进入' : dphrase(e.dir);
  const stepText = (e) => e.kind === 'e' ? dphrase(e.dir) : e.kind === 'x' ? '用 ' + code(e.data.c || '动作') : e.kind === 'ga' ? ((e.data.c || '').replace(/^do_/, '') ? '先 ' + code((e.data.c || '').replace(/^do_/, '')) : dphrase(e.data.d)) : e.kind === 'hi' ? (e.data.a ? code(e.data.a) : '动作') : '';
  const rootOf = (f) => {
    let cur = f, guard = 0;
    while (guard++ < 500) {
      const e = parent.get(cur);
      if (!e || go.has(e.from)) return cur;
      cur = e.from;
    }
    return cur;
  };
  for (const f of Object.keys(rooms)) {
    if (rooms[f].go || entries[f]) continue;
    if (!parent.has(f)) {
      const g = ROOM_ENTRY_GROUPS.find((x) => x.auto && x.id !== 'clue' && (!x.match || x.match.test(f))) || ROOM_ENTRY_GROUPS.find((x) => x.id === 'dynamic');
      entries[f] = { cat: g.cat, group: g.id, label: g.label, short: g.short, detail: g.detail, files: g.files || [] };
      continue;
    }
    const root = rootOf(f);
    const rootEdge = root === f ? parent.get(f) : parent.get(root);
    let detail;
    if (root === f) {
      detail = edgeText(rootEdge) + '。进入后按房间出口继续走。';
    } else {
      const chain = [];
      let cur = f, guard = 0;
      while (cur !== root && guard++ < 500) { const e = parent.get(cur); if (!e) break; chain.unshift(e); cur = e.from; }
      const steps = chain.slice(0, 6).map(stepText).filter(Boolean);
      detail = '从「' + h(rn(root)) + '」进入（' + edgeText(rootEdge) + '）后，' + (steps.length ? '依次' + steps.join('、') + '走到这里。' : '沿房间出口走到这里。');
    }
    const srcFile = rootEdge && rootEdge.from ? rootEdge.from.replace(/^\//, '') + '.c' : '';
    entries[f] = { cat: 'clue', group: 'clue', label: '条件门 / 特殊动作', short: '源码有入口线索', detail, files: srcFile ? [srcFile] : [] };
  }
  const groups = ROOM_ENTRY_GROUPS.map((g) => {
    const list = Object.keys(entries).filter((f) => entries[f].group === g.id);
    const detail = g.id === 'clue' ? '这些房间在源码里有条件门、暗门或特殊动作入口（例如门派限制、钥匙、推门、攀爬、暗门、机关）。路线图只按普通出口推导，所以没把它们算进 go；每间房的入口方式见下表，进房间页也会显示「怎么进来的」和具体动作。' : g.detail;
    return { id: g.id, cat: g.cat, label: g.label, short: g.short, detail, files: g.files || [], count: list.length };
  }).filter((g) => g.count > 0);
  const links = [];
  const seenLink = new Set();
  const addLink = (from, to, cmd, note) => {
    if (!rooms[from] || !rooms[to]) return;
    const key = from + '|' + to + '|' + cmd;
    if (seenLink.has(key)) return;
    seenLink.add(key);
    links.push({ from, to, cmd: cmd || '', note: note || '' });
  };
  const gRooms = (id) => (ROOM_ENTRY_GROUPS.find((g) => g.id === id) || {}).rooms || [];
  for (const f of gRooms('arena')) if (/\/center$/.test(f)) addLink(f.replace(/\/center$/, '/enter'), f, 'jjsign', '周六 21:00–21:09 在本门竞技场报名，21:10 自动进场');
  for (const f of gRooms('pk')) addLink('/d/pk/entry', f, 'sign', '屠人赛准备阶段报名，开始后由 pkd 送入屠人场');
  addLink('/d/city/jiaowai7', '/d/fuben/heifeng/enter', 'use cangbao tu', '黑风寨藏宝图：到标注房间 use 打开入口，创建者 fuben 进入');
  addLink('/d/city/jiaowai7', '/d/fuben/wolong/enter', 'use cangbao tu', '卧龙堡藏宝图；也可到 /d/beijing/road1 用 wolong ling');
  addLink('/d/fuben/qianchipu/qianchipu', '/d/fuben/qianchipu/qianchipu2', 'niliu', '经验 ≥800000、未被通缉，每日可重来');
  addLink('/d/fuben/xixia/jiaochang', '/d/fuben/xixia/jiaochang2', 'tiaozhan', '需要挑战令牌 tiaozhan ling');
  addLink('/d/xiakedao/haigang', '/d/xiakedao/haitan', 'enter boat', '上船约 7 秒到海滩');
  addLink('/d/baituo/gebi', '/d/xingxiu/shamo10', 'east', '从戈壁东进沙漠');
  for (const f of gRooms('xingxiu_desert')) addLink('/d/xingxiu/shamo10', f, '往任一方向走', '沙漠内每走一步随机落到 shamo1–shamo10');
  addLink('/d/mingjiao/gudi1', '/d/mingjiao/gudi2', 'climb', '轻功 >40');
  addLink('/d/mingjiao/gudi2', '/d/mingjiao/gudi3', 'enter dong', '先天臂力 <20（或巫师）');
  addLink('/d/baituo/yuanzi', '/d/baituo/storeroom', 'open door', '门锁着时需要 key');
  addLink('/d/huashan/yunuci', '/d/huashan/kuihua_2', 'jump', '从玉女祠跳下山崖');
  addLink('/d/huashan/kuihua_2', '/d/huashan/kuihua_1', 'climb', '轻功 >100');
  addLink('/d/shaolin/jianyu1', '/d/shaolin/andao1', '给狱卒 1000 钱', '南门只开 10 秒');
  for (const f of gRooms('shaolin_wuxing')) if (/\/wuxing[0-4]$/.test(f)) addLink('/d/shaolin/rukou', f, 'south', '五行洞随机落点');
  addLink('/d/shaolin/rukou', '/d/shaolin/andao2', '走完五行相生', '五类计数相等，走错掉回僧监');
  addLink('/d/shaolin/andao3', '/d/shaolin/bagua', '走八卦阵', 'enter 入阵，按 18 步顺序走到阵心');
  addLink('/d/shaolin/bagua', '/d/shaolin/hantan1', 'enter tan', '需要辟水灵珠 pishui zhu');
  addLink('/d/shaolin/hantan1', '/d/shaolin/hantan2', '等 10 秒', '自动下沉');
  addLink('/d/shaolin/hantan2', '/d/shaolin/hantan3', '等 5 秒', '自动下沉');
  addLink('/d/shaolin/hanshui1', '/d/shaolin/hanshuim', '给船夫钱', '带自己的货、≥1000 钱，10 秒到对岸');
  addLink('/d/shaolin/hanshui2', '/d/shaolin/hanshuim', '给船夫钱', '带自己的货、≥1000 钱，10 秒到对岸');
  addLink('/d/city/wuguan/citang', '/d/city/wuguan/houyuan2', 'zuan dong', '从破祠堂角落的洞口钻进去');
  addLink('/d/city/wuguan/woshi', '/d/city/wuguan/houyuan2', 'tiao chuang', '轻功 ≥100');
  addLink('/d/beijing/haigang', '/d/tulong/tulong/daobian', 'shangchuan', '20:30–20:35 上船，经验 ≥100 万，约 10 分钟到王盘山');
  addLink('/d/tulong/tulong/huichang', '/d/tulong/tulong/boat3', '剧情', '扬刀立威剧情中送上大船');
  addLink('/d/quanzhou/haigang', '/d/quanzhou/penghu', 'enter chuan', '等 10 秒到澎湖');
  addLink('/d/quanzhou/penghu', '/d/quanzhou/chiqian', 'enter zhou', '等 10 秒到赤嵌城');
  addLink('/d/quanzhou/jiaxinggang', '/d/taohua/haitan', 'ask lao chuanfu about 出海', '桃花岛弟子免费，其他人给至少一两金子；10 秒到海滩');
  addLink('/d/taohua/haitan', '/d/taohua/dahai', 'enter chuan', '上船回嘉兴海港');
  addLink('/d/lingzhou/qingxinquan', '/d/lingzhou/wlroad', 'wlzb', '帮会成员每日一次');
  addLink('/d/lunjian/enter', '/d/lunjian/jingji', 'jjsign', '周日 21:00–21:09 报名，21:10 开赛');
  addLink('/d/guanwai/chuanchang', '/d/guanwai/songhuajiang', '给船夫 1 两银子', '夏秋化冻时坐船，10 秒到对岸');
  addLink('/d/guanwai/damenkan', '/d/guanwai/songhuajiang', '给船夫 1 两银子', '夏秋化冻时坐船，10 秒到对岸');
  return { entries, groups, links };
}
