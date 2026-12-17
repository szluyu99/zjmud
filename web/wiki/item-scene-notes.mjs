// 9 件「动态/场景物件」的获取方式核对：它们没有商店、掉落、任务等常规来源字段，
// 但在源码里能追到生成点（尸体、伐木、护镖、事件、房间摆设等）；构建时写进 data.itemSceneNotes，
// 交互页和静态物品页都在物品页顶部挂一条说明。只写源码能直接核到的事实，不猜概率以外的数值。
export const ITEM_SCENE_NOTES = {
  '/clone/box/lack_card': '不是商店货，也没有固定刷新点：玩家死亡时由尸体把随身物品收进尸体（<code>clone/misc/corpse.c</code>，创建尸体时 4/100 概率：random(100) 落在 25、50、75、99 之一），卡片直接放进尸体的背包里，要翻尸体（如 <code>get lack card from corpse</code>）才能拿到。持有后用 <code>xuyuan lack card</code> 许愿：50% 得初级宝箱、30% 中级、10% 高级、3% 超级、1%（掷出 99）VIP 宝箱，其余 6% 化成粉末；战斗中或忙时不能用。',
  '/clone/misc/card': '圣诞活动时期的旧物件：源码里除它自己以外没有任何文件创建或引用它，现在的版本没有发放入口。打开用 <code>dakai card</code>（显示带角色编号的贺卡）或 <code>chaikai card</code>（变出礼品盒并得到一张新的圣诞贺卡，盒内随机放入冰饮、菩提子、金块、新鲜熊胆或九花玉露丸等）；开出的新版 <code>/clone/misc/newcard</code> 才是活动里流转的那张。',
  '/clone/misc/part': '不是独立刷新的物品：用利器剁（<code>cut</code>）尸体或猎物的部位时，由可切割功能 <code>feature/cutable.c</code> 按尸体的 <code>default_clone</code> 生成（<code>clone/misc/corpse.c</code> 把默认部位物件设成它），按部位改名（手臂、手掌、眼珠等），可当食物吃掉。需要携带一具尸体或猎物再切。',
  '/d/city/npc/obj/box': '小庙里的功德箱（<code>/d/city/obj/box</code>）的旧副本文件：本版源码里扬州城隍庙 <code>d/city/wumiao.c</code> 摆放的是 <code>__DIR__"obj/box"</code>（即 <code>/d/city/obj/box</code>），这个 <code>npc/obj</code> 目录下的副本没有任何房间或 NPC 引用，全库零引用。两个文件都能 <code>put &lt;银两&gt; in xiang</code> 投钱，但旧副本的隐藏条件（经验 ≤ 5）和现役版本（经验 ≤ -500）不同，游戏里生效的是现役那份。',
  '/d/city/obj/box': '扬州城隍庙的固定摆设（<code>d/city/wumiao.c</code> 的 objects 表里 <code>__DIR__"obj/box"</code>，固定 1 个），不能拿也不能丢。用 <code>put &lt;银两&gt; in xiang</code> 能往里捐银（一次至少 5 两，且角色带 <code>begger</code> 标记时才会扣银并减少该标记）；角色经验 ≤ -500 且箱内累计金额 ≥ 10 时，每 2 次进入房间有 1 次看到箱里闪光并得到 10 两银子。',
  '/d/fuzhou/hubiao/obj/cart': '护镖任务的镖车，不是平时能捡的物件：在福州镖局接护镖任务、交押金时由 <code>d/fuzhou/hubiao/hubiao.h</code>（<code>cart=new(__DIR__"obj/cart")</code>）生成并跟着队伍走。只有押镖队伍成员能用 <code>driver &lt;方向&gt;</code>／<code>tui</code> 推车、<code>finish</code> 交镖；路人和劫镖者可以 <code>open cart</code> 抢镖（需经验 50 万，非 no_fight 房间）。任务结束镖车随任务销毁。',
  '/d/fuzhou/obj/jiasha': '旧版本留下的物件：全库除文件自身外没有任何地方创建或引用它，现在的游戏里没有获取途径。它保留着一个旧彩蛋动作：<code>move jiasha</code> 时，身上有 <code>passwd</code> 标记的玩家能从袈裟里得到《葵花宝典》（<code>/clone/book/kuihua</code>）；没有该标记的会被毒气毒死。',
  '/d/guanwai/npc/xiongdan': '新鲜熊胆有两个来源：一是关外长白山一带的熊被打死时由 <code>d/guanwai/npc/bear.c</code> 的 <code>die()</code> 直接放进熊的尸体里，要翻尸体拿；二是圣诞节拆开圣诞贺卡（<code>chaikai card</code>）的礼品盒，约 1/3 的概率放一份。拿到后 10 秒不吃会变成「熊胆干」（<code>/d/guanwai/npc/xiongdan1</code>），只可趁新鲜吃：内力上限 +2 并把当前内力、气血回满；熊胆干则可入药。',
  '/d/guanwai/obj/largewood': '不是商店或掉落物：在关外长白山伐木场（<code>d/guanwai/famu.c</code>／<code>famu1.c</code>）和人合作砍倒大树后，由伐木流程直接生成一份并落到地上，用 <code>get large wood</code> 拿走（可叠成一捆）。拿它对着火折等点火（<code>dian large wood</code>）可点燃成 100 秒照明的篝火（<code>/clone/misc/needfire</code>），每次烧一根。',
  '/d/tulong/obj/tulongdao': '剧情限定武学至宝，没有常规获取点：守护进程 <code>adm/daemons/bossd.c</code> 每天 20:30 在王盘山岛开启「扬刀立威」大会，先通知、船约 5 分钟到对岸，会场里的常金鹏（<code>d/tulong/tulong/npc/chang.c</code>）在会场里没有屠龙刀或九阴真经时带着刀；要从他手里拿只能 <code>get tulong blade from ding</code> 激战抢刀（或现场抢到刀的人身上拿）。身上带着刀时若不在战斗，约 2 小时后刀会自行飞走；每天 <b>18:00</b> 的 <code>autonpc</code> 定时清理也会把直接放在玩家背包里的屠龙刀删掉，放进箱子／地上不受影响。用 <code>duikan yitian sword</code> 对砍倚天剑（需加力 200 以上）可得断剑、九阴真经、降龙十八掌秘笈和武穆遗书，屠龙刀与倚天剑随即断折消失。',
};
export function itemSceneNotes() { return ITEM_SCENE_NOTES; }
