// 第二批攻略专题：任务、副本、整点事件、生活技能、装备、打斗、称号、竞技、死亡、成长、修炼、命令、名词、坐骑、铸造宝石。
import { SKILL_ACQUIRE, ACQUIRE_CAT, ACQUIRE_NONE_GROUPS } from './skill-acquire.mjs';
import { ROOM_ENTRY_CAT } from './room-entry.mjs';
export function makeMoreGuides(ctx) {
  const { data, code, table, ul, callout, skillName, npcName, itemName, roomName, regionOf, esc } = ctx;
  const n = (x) => Number(x || 0).toLocaleString('en-US');
  const num = (x) => Number(x || 0).toLocaleString('en-US');
  const roomEntryTotal = Object.keys(data.roomEntry || {}).length;
  const itemKind = (i) => i.book ? '秘籍' : (i.wp || i.dmg) ? '武器' : (i.ap || i.arm != null) ? '防具' : i.food ? '食物' : i.material ? '材料' : '其他';
  const RE_ENTRIES = Object.entries(data.roomEntry || {});
  const RE_GROUPS = data.roomEntryGroups || [];
  const RE_CATS = ['clue', 'event', 'instance', 'transport', 'special', 'system', 'none'];
  const RE_COUNT = Object.fromEntries(RE_CATS.map((k) => [k, RE_ENTRIES.filter(([, e]) => e.cat === k).length]));
  const RE_BY_GROUP = new Map();
  for (const [f, e] of RE_ENTRIES) { if (!RE_BY_GROUP.has(e.group)) RE_BY_GROUP.set(e.group, []); RE_BY_GROUP.get(e.group).push([f, e]); }
  const reGroupBlocks = (C, cats) => RE_GROUPS.filter((g) => cats.includes(g.cat) && RE_BY_GROUP.has(g.id)).map((g) => {
    const rs = RE_BY_GROUP.get(g.id).slice().sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    const diff = rs.some(([, e]) => e.detail !== g.detail);
    const rows = rs.map(([f, e]) => '<tr><td>' + C.aRoom(f) + '<br><span class="muted"><code>' + esc(f) + '</code></span></td>' +
      '<td>' + esc(e.short) + '</td>' + (diff ? '<td>' + e.detail + '</td>' : '') + '</tr>').join('');
    const files = (g.files || []).map((f) => '<code>' + esc(f) + '</code>').join('、');
    return '<h3>' + esc(g.label) + '（' + rs.length + ' 间）</h3>' +
      '<p class="muted">' + esc(g.short) + (files ? ' · 依据：' + files : '') + '</p>' +
      '<div class="note">' + g.detail + '</div>' +
      table(diff ? ['房间', '入口方式', '说明'] : ['房间', '入口方式'], rows);
  }).join('');
  const RE_PAGES = [
    { slug: 'room-entry-clue', cats: ['clue'], tag: '一、条件门与动线线索' },
    { slug: 'room-entry-event', cats: ['event', 'instance'], tag: '二、活动与副本' },
    { slug: 'room-entry-move', cats: ['transport', 'special', 'system'], tag: '三、船渡与特殊入口' },
    { slug: 'room-entry-none', cats: ['none'], tag: '四、无静态入口旧场景' },
  ].map((x) => Object.assign(x, { count: x.cats.reduce((a, c) => a + RE_COUNT[c], 0) }));
  return [
    {
      slug: 'quest', title: '任务与师门任务：怎么领、奖励怎么算、一周几次',
      desc: '书剑江湖任务指南：师门任务、跑腿任务、七类随机任务，以及师门任务的领法、奖励档位、时限和周次数。',
      build(C) {
        const S = data.shimen || {}, Q = data.quests || { families: [], supplies: { rcv: [], objs: [] } }, RQ = data.rquest || { types: [] };
        const G = S.gates || {}, L = S.limits || {};
        const realDay = S.once && S.once.realPerMudDay ? Math.round(S.once.realPerMudDay) : 237;
        const secs = (d) => Math.round(d * realDay);
        const fmtS = (s) => Math.floor(s / 60) + ' 分 ' + (s % 60) + ' 秒';
        const rqRows = (RQ.types || []).map((t) => '<tr><td><b>' + C.esc(t.name) + '</b></td><td>' + C.esc(t.how || '') + (t.gate ? '<br><span class="muted">门槛：' + C.esc(t.gate) + '</span>' : '') + '</td><td>' + C.esc(t.reward || '') + '</td></tr>').join('');
        const famRows = ((Q.families || [])).slice(0, 30).map((x) => {
          const f = String(x.file || '').replace(/\.c$/, '');
          const npc = data.npcs[f];
          const room = npc && npc.at && npc.at[0];
          return '<tr><td>' + (data.fams[x.fam] ? C.aFam(x.fam) : C.esc(x.fam)) + '</td><td>' + (data.npcs[f] ? C.aNpc(f) : C.esc(f)) + '</td><td>' + (room ? C.aRoom(room) : '—') + '</td></tr>';
        }).join('');
        const tierRows = (S.tiers || []).map((t) => '<tr><td class="n">' + num(t.at) + ' 次以上</td><td class="n">+' + t.exp + '</td><td class="n">+' + t.pot + '</td><td class="n">+' + t.weiwang + '</td><td class="n">+' + t.score + '</td><td class="n">' + (t.mar ? '+' + t.mar : '—') + '</td></tr>').join('');
        return {
          intro: '游戏里能接的活分三类：门派里向师父／掌门领的「师门任务」、满城跑的「跑腿任务」，以及由守护进程随机生成、要靠打听消息找到的「随机任务」。拜师以后，师门任务是前期除了打坐之外最主要的经验来源。',
          sections: [
            ['三类任务', ul([
              '<b>师门任务</b>：' + ((Q.families || []).length) + ' 个门派的师父会派（见下表），做完给经验、潜能、威望、阅历和门派贡献。',
              '<b>跑腿任务</b>：' + ((Q.supplies && Q.supplies.rcv) || []).length + ' 个收货人、' + ((Q.supplies && Q.supplies.objs) || []).length + ' 种货单，照着货单买齐送到指定的人手上。',
              '<b>随机任务</b>：' + ((RQ.types || []).length) + ' 类守护进程任务（' + (RQ.types || []).map((t) => C.esc(t.name)).join('、') + '），由 <code>adm/daemons/quest/</code> 定时生成任务 NPC、物品和随机地点。',
            ])],
            ['师门任务：怎么领、怎么交', ul([
              '走到自己师父面前输入 ' + code('quest &lt;师父的 id&gt;') + ' 领任务；交差也是同一个命令。',
              '不带参数的 ' + code('quest') + ' 可以看当前任务的目标（或收信人）、大致位置和截止时间。',
              '送信：把信交给指定收信人拿回执，再回来交给师父。',
              '追杀：把指定那个人打倒，带着他人头／尸体回到师父面前交差。',
              '不想要了可以 ' + code('quest cancel') + '，但必须站在师父面前；放弃要扣威望、实战体会，并扣 10 点门派贡献。',
            ])],
            ['派什么活', table(['你的经验', '师父给什么'], [
              '<tr><td class="n">不到 ' + num(G.letterMax) + '</td><td>只让送信：收信人随机在大理、关外、星宿海、天山、终南山、西域一带，还会自己走几步。</td></tr>',
              '<tr><td class="n">' + num(G.letterMax) + ' – ' + num(G.noQuestMax) + '</td><td><b>不给活</b>：师父会说送信委屈了你、闯江湖又不放心，让你先练到 ' + num(G.noQuestMax) + ' 经验。</td></tr>',
              '<tr><td class="n">' + num(G.noQuestMax) + ' 以上</td><td>开始派追杀，但要先出师（历练过）、江湖阅历 ≥' + num(G.minScore) + '、威望 ≥' + num(G.minWeiwang) + '，且正邪立场跟师父对得上。</td></tr>',
            ].join('')) + '<p class="muted">追杀的对手分 ' + ((G.maxLevel || 0) + 1) + ' 档难度；另有约一成机会目标听到风声跑掉，会告诉你一个新地点。</p>'],
            ['多长时间、奖励怎么算', '<p>师父给的是<b>游戏里的天数</b>：一般 ' + (L.mudDays || 4) + ' 天，目标在西域时 ' + (L.westMudDays || 8) + ' 天。这个世界 1 个游戏日约 ' + realDay + ' 秒，换算约 ' + fmtS(secs(L.mudDays || 4)) + '（西域约 ' + fmtS(secs(L.westMudDays || 8)) + '）。超时打折：经验 ÷' + (S.over ? S.over.exp : '?') + '、潜能 ÷' + (S.over ? S.over.pot : '?') + '、威望 ÷' + (S.over ? S.over.weiwang : '?') + '、阅历 ÷' + (S.over ? S.over.score : '?') + '。</p>' +
              '<p>基础：经验 <code>10 + random(5) + 等级</code>、潜能 <code>5 + random(3) + 等级</code>、威望和阅历各 <code>2 + random(3) + 等级÷2</code>，再按连做次数和难度加码：</p>' +
              (tierRows ? table(['连做', '经验', '潜能', '威望', '阅历', '实战体会'], tierRows) : '') +
              '<p class="muted">结算时还会乘系数：经验 ×' + (S.limits ? (S.limits.multiply * 100 / S.limits.expDiv).toFixed(2) : '—') + '，潜能、威望、阅历各 ×' + (L.multiply || '—') + '。目标被同门帮手打死则主人奖励减半。每 ' + (S.special ? S.special.every : '—') + ' 次连续完成有额外奖励，连做 ' + num(S.special ? S.special.at : 0) + ' 次不失手给一颗九转金丹。</p>'],
            ['一周能做几次、哪些门派能领', '<p>师父那边一周最多派 <b>' + num(G.weeklyCap) + '</b> 次，跨自然周清零。同一门派帮手可以用 ' + code('assist &lt;同门&gt;') + ' 帮忙，对方 ' + code('right &lt;你的 id&gt;') + ' 同意后加入队伍；帮手结算时按参与击杀另拿一份。每完成一次 +1 门派贡献（<code>gongxian</code>），每 ' + (S.special ? S.special.every : '—') + ' 次连续完成另有额外奖励。</p>' +
              '<p>源码里能领师门任务的门派共 <b>' + ((Q.families || []).length) + '</b> 家：</p>' +
              table(['门派', '发任务的师父', '在哪'], famRows)],
            ['随机任务与传闻', '<p>随机任务由守护进程定时生成，时限 ' + (RQ.types && RQ.types.length ? Math.round(Math.min(...RQ.types.map((t) => t.live || 0).filter(Boolean)) / 60) + '–' + Math.round(Math.max(...RQ.types.map((t) => t.live || 0).filter(Boolean)) / 60) : '—') + ' 分钟；在客栈、酒馆问店小二 <code>ask 小二 about rumor</code>（也可问「消息」），有四类任务 ' + (RQ.rumorPct || 20) + '% 概率被他传开。听到任务名后 ' + code('ask 小二 about 任务名') + ' 能拿任务介绍，再问人物名或物品名会给位置线索。</p>' +
              (rqRows ? table(['任务', '怎么玩', '奖励'], rqRows) : '') +
              '<p class="muted">送货要' + C.esc(RQ.types && (RQ.types.find((t) => t.id === 'deliver') || {}).gate || '—') + '；探索要' + C.esc(RQ.types && (RQ.types.find((t) => t.id === 'explore') || {}).gate || '—') + '；调解纠纷要' + C.esc(RQ.types && (RQ.types.find((t) => t.id === 'judge') || {}).gate || '—') + '。</p>'],
          ],
          related: [['门派与拜师', 'fams-learn'], ['副本', 'fuben'], ['成长路线', 'roadmap'], ['全部人物', 'list:npcs.html']],
        };
      },
    },
    {
      slug: 'fuben', title: '副本：黑风寨、卧龙堡与藏宝图',
      desc: '书剑江湖副本指南：黑风寨和卧龙堡的入口道具、随机地点、组队限制、掉落与 30 分钟时限。',
      build(C) {
        const F = data.fuben || {}, list = F.list || [], week = F.week || {}, teams = F.teams || {};
        const maps = (F.maps || []).filter((m) => !m.legacy);
        const mapText = (m) => {
          if (m.broken) return '已失效';
          if (m.randomRegion) return '到随机地点的房间 <code>use ' + C.esc(m.id) + '</code>';
          if (m.price) return '商城 ' + m.price + ' 元宝，到 ' + (data.rooms[m.where] ? C.aRoom(m.where) : '<code>' + C.esc(m.where) + '</code>') + ' <code>use ' + C.esc(m.id) + '</code>';
          if (m.where && data.rooms[m.where]) return '到 ' + C.aRoom(m.where) + ' <code>use ' + C.esc(m.id) + '</code>';
          return '来源：' + C.esc(m.from || '—');
        };
        const loot = (F.loot || []);
        const lootRows = loot.map((x) => '<tr><td>' + C.esc(x.name || x.f) + '</td><td>' + C.esc(x.group || x.kind || '') + '</td><td class="n">' + (x.chance != null ? x.chance + '%' : '') + '</td><td>' + ((x.always || []).map((f) => data.items[f] ? C.aItem(f) : C.esc(f)).join('、')) + ((x.random || []).length ? ((x.always || []).length ? '；随机 ' : '随机 ') + x.random.map((f) => data.items[f] ? C.aItem(f) : C.esc(f)).join('、') : '') + ((x.gold || []).length ? '；黄金 ' + x.gold[0] + '–' + x.gold[1] : '') + '</td></tr>').join('');
        return {
          intro: '副本是限时的独立场景，里面有成批的敌人和宝箱。当前数据里有两个副本：黑风寨和卧龙堡，都从「入口道具」进，30 分钟后自动关闭。',
          sections: [
            ['两个副本', table(['副本', '时限', '最多人数'], list.map((f) => '<tr><td><b>' + C.esc(f.name) + '</b></td><td>' + Math.round((f.time || 0) / 60) + ' 分钟</td><td>' + f.team + ' 人</td></tr>').join('')) +
              '<p class="muted">组队限制：队友都得在洞口同一间房、身上没有杀人标记；同一 IP 不能一起进；队伍最多 ' + (teams.max || 5) + ' 人，只有队长能操作；最低经验不能低于最高的一半，两人经验差不能超过 ' + num(teams.maxGap) + '。</p>'],
            ['怎么进：藏宝图与卧龙令', ul([
              '<b>藏宝图 → 黑风寨</b>：两个来源。东方使者 <code>ask shizhe about 藏宝图</code>：会员剩余 ≥ ' + week.vipDays + ' 天、生日已满 ' + week.birthdayDays + ' 天、负重不超过 ' + week.encPct + '%，每周只能领一次；或者抓飞贼，他倒下时 ' + (F.feizeiDrop || 95) + '% 掉一张（在尸体里翻）。',
              '<b>卧龙令 → 卧龙堡</b>：商城 ' + ((maps.find((m) => m.key === 'wolong') || {}).price || 100) + ' 元宝；拿到后到指定房间 <code>use wolong ling</code>。',
              '藏宝图的地点不固定：每个实例随机落在 ' + C.esc((F.regions || []).join('、')) + ' 的一间有出口、能动武的户外房间。拿到先 <code>look</code>，描述会写「看上去好像就在……附近」；位置不对时 <code>use</code> 只会「毫无收获」，道具不消耗；位置对了才开出洞口并存掉道具。',
              '开图的人在洞口打 <code>fuben</code> 看本地副本列表，再 <code>fuben 副本编号</code> 进去——<b>只有开图的人能开</b>，队友由队长带进去。副本 30 分钟后自动关闭，里面的人被请回入口房间。',
            ])],
            ['入口道具表', table(['道具', '对应副本', '怎么用'], maps.map((m) => '<tr><td>' + C.esc(m.name) + '（<code>' + C.esc(m.id) + '</code>）</td><td>' + ((list.find((f) => f.key === m.key) || {}).name || C.esc(m.key)) + '</td><td>' + mapText(m) + (m.broken ? '（<span class="muted">开不了：创建失败，无此副本</span>）' : '') + '</td></tr>').join(''))],
            ['掉落一览（' + loot.length + ' 项）', table(['对象', '分组', '概率', '固定／随机掉落'], lootRows)],
          ],
          related: [['任务与师门任务', 'quest'], ['屠龙刀与倚天剑', 'tulong'], ['地图与出行', 'fly'], ['全部地点', 'list:rooms.html']],
        };
      },
    },
    {
      slug: 'tulong', title: '屠龙刀与倚天剑：两场整点事件',
      desc: '书剑江湖每天 20:30 东海之滨屠龙刀和 21:30 黑木崖倚天剑两场整点事件的入口、门槛、四关与刀剑对砍。',
      build(C) {
        const coast = '/d/beijing/haigang', road = '/d/heimuya/road3', temple = '/d/tulong/yitian/was_lou4';
        return {
          intro: '每天两场，都由 <code>adm/daemons/bossd.c</code> 的心跳开：<b>20:30</b> 在东海之滨开屠龙刀线，<b>21:30</b> 在黑木崖黄土路开倚天线。两场都要求实战经验 ≥ 100 万，开放 30 分钟，结束时把还在场景里的玩家踢回入口。',
          sections: [
            ['共同的开关', ul([
              '心跳判断的是<b>分钟 30、小时 20／21</b>，所以每天只在 20:30 和 21:30 各开一次。',
              '开启前会检查对应的刀／剑／九阴真经是否已经在外：任意一件还在场景里，这一场就不开。',
              '开门时标记开放，30 分钟后清场；中途进入要过经验 100 万的门槛。',
            ])],
            ['20:30 屠龙刀：东海之滨上船', table(['项目', '内容'], [
              '<tr><td>入口</td><td>' + C.aRoom(coast) + '，输入 <code>shangchuan</code> 上船</td></tr>',
              '<tr><td>门槛</td><td>实战经验 ≥ <b>1,000,000</b>；只在 20:30–20:35 这 5 分钟能上船</td></tr>',
              '<tr><td>行程</td><td>上船后在船上等 5 分钟，20:35 开船；再漂 5 分钟，20:40 左右到王盘山岛边</td></tr>',
              '<tr><td>路线</td><td>岛边 → 谷口 → 扬刀立威会场；会场上常金鹏身上带着屠龙刀，3 秒后会把刀掷进大铜鼎</td></tr>',
            ].join('')) + '<p>要拿刀得依次过四关，每一关都靠 <code>bi</code> 或直接动手：常金鹏（2,000,000 经验）→ 袁光波（800,000，吃毒盐中 <code>duyan</code>）→ 麦鲸（800,000，中 <code>nishui</code>）→ 郭三拳（1,000,000）。四个人都倒下后，<code>get blade from ding</code> 才会轮到张翠山出面，把屠龙刀交给你。</p><p class="muted">第一次拿到刀会全服传闻，并给 +20,000 经验、+500 潜能、+10,000 威望、+5,000 阅历；之后再拿只给刀。源码里四关按「前一个 NPC 还在不在场」串起来，顺序错了会被挡；郭三拳那段玩家最大内力 &gt;2000 时他直接倒下。</p>'],
            ['21:30 倚天剑：万安寺四楼', table(['项目', '内容'], [
              '<tr><td>入口</td><td>' + C.aRoom(road) + '，往北进万安寺</td></tr>',
              '<tr><td>门槛</td><td>实战经验 ≥ <b>1,000,000</b>；开放时间 21:30–22:00，关门后往北会被拦</td></tr>',
              '<tr><td>目标</td><td>上到 ' + (data.rooms[temple] ? C.aRoom(temple) : '万安寺四楼') + '，剑架上放着倚天剑</td></tr>',
            ].join('')) + '<p>赵敏会拦住取剑，要先依次 <code>bi</code> 她的手下：何太冲（必须手持剑类兵器，1,400,000 经验）→ 阿三（1,600,000）→ 阿二（1,800,000）→ 阿大（2,000,000）。阿大动手前会拔走倚天剑自己用；把他打到失去意识，倚天剑会随他掉落，赵敏离开，鹿杖客和鹤笔翁（各 2,800,000 经验）当场生成并攻击你。拿到剑后要尽快脱身。</p>'],
            ['刀剑对砍：藏着的五件东西', ul([
              '屠龙刀自带动作「对砍」，命令是 <code>duikan yitian sword</code>。触发条件是<b>加力 <code>jiali</code> 大于 200</b>，并且<b>倚天剑和屠龙刀都在你身上</b>。',
              '条件满足后两把神兵<b>当场销毁</b>，同时往你身上放五件东西：断了的倚天剑、断了的屠龙刀、《九阴真经》、《降龙十八掌秘笈》、《武穆遗书》。',
              '<b>九阴真经</b>：<code>research &lt;技能&gt; from zhenjing</code>，经验 ≥ 500,000、精／气 ≥ 100、潜能 ≥ 10；易筋锻骨另要识字、悟性 ≥ 26、基本内功 ≥ 100。',
              '<b>降龙十八掌秘笈</b>：<code>du miji</code>，臂力 ≥ 31、根骨 ≥ 24、基本内功 ≥ 150、内力上限 ≥ 1,500、基本掌法 ≥ 30、识字、经验 ≥ 100,000。',
              '<b>武穆遗书</b>：<code>du yishu</code>，识字 ≥ 200、精 ≥ 200、气 ≥ 80、潜能 ≥ 1。',
              '屠龙刀初始化时挂了 9,200 秒（约 2 小时 33 分）后的检查：刀在玩家身上会化作光芒飞走并销毁，想对砍别拖太久。',
            ])],
          ],
          related: [['奇遇与传说', 'myth'], ['副本', 'fuben'], ['全部物品', 'list:items.html'], ['秘籍与读书', 'books']],
        };
      },
    },
    {
      slug: 'meizhuang', title: '梅庄密道与密室：敲门暗号、暗门与吸星大法拓本',
      desc: '书剑江湖梅庄指南：4-2-5-3 敲门暗号、迎客亭与偏房暗门、密室血棋衣和密道牢房的吸星大法拓本。',
      build(C) {
        const gate = '/d/meizhuang/gate', keting = '/d/meizhuang/keting', neitang = '/d/meizhuang/neitang', didao3 = '/d/meizhuang/didao3', laofang = '/d/meizhuang/laofang';
        return {
          intro: '西湖梅庄不只是四庄主的住处：大门有暗号，迎客亭和偏房各藏一条暗道，密道尽头是关人的牢房，书架上还有一件能读书的血棋衣。这一篇只写「怎么进去、机关怎么开、里面有什么」。',
          sections: [
            ['进庄：两条路与四声敲门', ul([
              '杭州孤山 <code>westup</code> 到孤山石级，再往北经蜿蜒小径到 ' + (data.rooms[gate] ? C.aRoom(gate) : '梅庄大门') + '。',
              '或者从泉州南湖往西到 ' + (data.rooms['/d/meizhuang/hupan'] ? C.aRoom('/d/meizhuang/hupan') : '南湖') + '，往北同样能走到大门。',
              '大门关着时按节奏敲：<b>4 → 2 → 5 → 3</b>。源码用 <code>temp/step</code> 记顺序，敲错就从 0 重来；敲对后北门打开，<b>10 秒</b>后护院自动关门。',
            ])],
            ['地面上的两个暗门', table(['房间', '动作', '条件', '去哪'], [
              '<tr><td>' + (data.rooms[keting] ? C.aRoom(keting) : '迎客亭') + '</td><td><code>zuan table</code></td><td>石灵威不在房间里，且基本轻功 <b>≥30</b>；失败扣 10 精神、10 气血</td><td>密道第一段</td></tr>',
              '<tr><td>' + (data.rooms[neitang] ? C.aRoom(neitang) : '偏房') + '</td><td><code>push eye</code></td><td>基本内功 <b>≥100</b>；推鹦鹉壁画的眼睛，失败扣 10 精神、10 气血</td><td>密室</td></tr>',
            ].join(''))],
            ['密室：梯子、书架顶与红绸', ul([
              '密室里有一架<b>梯子</b>，先 <code>climb ti zi</code>，会给你记上 <code>temp/marks/跳1</code>。',
              '再 <code>jump shu jia</code>：带着这个标记且基本轻功 <b>≥100</b>，才能跳上书架顶部；离开密室会清掉标记。',
              '书架顶有一块<b>红绸</b>，<code>tear hong chou</code>。身上还没有「战衣」时，会掉出一件 <b>血棋衣</b>在书架顶。',
              '血棋衣是护甲：防御 <b>+20</b>，还能当书读基本指法，门槛经验 <b>10,000</b>、每行耗神 <b>20</b>、难度 <b>20</b>，最高读到 <b>100</b> 级。',
            ])],
            ['密道与牢房：吸星大法拓本', ul([
              '密道本身是迷宫：从迎客亭落到第一段后，主链是 <b>didao1 → didao2 → didao3</b>。',
              '在 ' + (data.rooms[didao3] ? C.aRoom(didao3) : 'didao3') + ' 先 <code>pull floor</code> 拉开木板，才会出现往下的出口；<b>5 秒</b>后木板自动弹回。',
              '下去后沿 <b>didao4 → didao5 → didao6 → didao7</b> 往北，最后进 ' + (data.rooms[laofang] ? C.aRoom(laofang) : '牢房') + '。',
              '牢房里 <code>move man</code> 或 <code>ban man</code>：把铁床上的人搬开，发现床板上刻着口诀，抄成一张拓本。拓本读的是<b>吸星大法</b>：经验 ≥100,000、每行耗神 <b>70</b>、难度 <b>45</b>，最高 <b>200</b> 级。房间每次重置只能抄一张。',
            ])],
            ['顺带两个小机关', ul([
              '琴音小院 <code>pull wood</code>：柴堆里掉出一把 <b>南海神木</b>（剑类物品）。',
              '琴音小院 <code>unlock men</code>：需要<b>红玉钥匙</b>（丁坚身上带着）；东门打开后进柳园，灌木里会重置出无忧红花和朱果。',
            ])],
          ],
          related: [['地图与出行', 'fly'], ['全部区域', 'list:rooms.html'], ['秘籍与读书', 'books'], ['侠客岛与太玄功', 'xiakedao']],
        };
      },
    },
    {
      slug: 'life', title: '生活技能：烹饪、采药配药、钓鱼与修理',
      desc: '书剑江湖生活技能指南：川菜技艺与菜谱、炼丹林采药配药门槛、钓鱼的鱼种和经验、装备修理与随身商店。',
      build(C) {
        const L = data.life || {}, cook = L.cooking || {}, alch = L.alchemy || {}, fish = L.fishing || {}, repair = L.repair || {};
        const dishes = cook.dishes || [];
        const gather = alch.gather || {}, pill = alch.pill || {};
        const fishSpots = Object.entries(data.rooms).filter(([, r]) => (r.fish || []).length);
        const fishKinds = Object.entries(data.items).filter(([, i]) => (i.fishAt || []).length);
        const smiths = Object.entries(data.npcs).filter(([k]) => /\/npc\/smith$/.test(k));
        return {
          intro: '这几件事不直接加战斗力，但能换钱、备药、把打坏的装备修回来。数字都按源码里的判断和消耗整理；材料、药品的价格会随商店和玩家行为变化。',
          sections: [
            ['烹饪：川菜技艺', '<p>烹饪不是通用技能，要先学会并激发 <b>' + (cook.skill && data.skills[cook.skill] ? C.aSkill(cook.skill) : C.esc(cook.skill || '烹饪技能')) + '</b>（激发类型 <code>cooking</code>）。会做 ' + dishes.length + ' 道菜：' + dishes.slice(0, 20).map((d) => C.esc(d.n)).join('、') + '。</p>'],
            ['采药与配药', ul([
              '采药在 ' + (gather.room ? C.aRoom(gather.room) : '炼丹林') + '，命令 <code>cai yao</code>：经验 ≥ ' + num(gather.expMin) + '、精 ≥ ' + (gather.jingMin || 40) + '、气 ≥ ' + (gather.qiMin || 40) + '，每次 ' + (gather.ticks || 10) + ' 拍（约 ' + (gather.ticks || 10) * (gather.tickSec || 1) + ' 秒），每拍扣 5 精神、5 气血，有蛇咬风险。',
              '配药门槛：经验 ≥ ' + num(pill.expMin || 2000000) + '、精 ≥ ' + (pill.jingMin || 80) + '、气 ≥ ' + (pill.qiMin || 80) + '；每次忙 ' + (pill.busy ? pill.busy[0] : 10) + ' 秒，消耗 ' + (pill.cost ? pill.cost[0] + '–' + (pill.cost[0] + pill.cost[1] - 1) : '—') + ' 文左右的材料，有失败概率。',
              '药材的固定来源可以在各物品页看到（药铺卖、地上、任务等）。',
            ])],
            ['钓鱼', ul([
              '钓鱼点共 <b>' + fishSpots.length + '</b> 处，鱼种 <b>' + fishKinds.length + '</b> 种（' + fishKinds.slice(0, 8).map(([, i]) => C.esc(i.name)).join('、') + '）。',
              '需要钓竿（' + (fish.rod && data.items[fish.rod] ? C.aItem(fish.rod) : '钓竿') + '）和鱼饵（' + (fish.bait && data.items[fish.bait] ? C.aItem(fish.bait) : '鱼饵') + '）；鱼价按重量折算（重量 ÷ ' + (fish.fish && fish.fish.valueDiv || 50) + '），离水后会腐败、消失。',
              '钓鱼给经验 ' + (fish.expGain ? fish.expGain[0] + '–' + (fish.expGain[0] + fish.expGain[1] - 1) : '—') + '、潜能约为经验的 1/' + (fish.potDiv || 4) + '，门槛经验 ' + num(fish.expMin) + '–' + num(fish.expMax) + '；钓到的鱼可以烤着吃（' + (fish.cooked && data.items[fish.cooked.path] ? C.aItem(fish.cooked.path) : '烤鱼') + '）。',
            ])],
            ['修理与随身商店', ul([
              '装备用坏可以找铁匠修理，城市里的铁匠：' + (smiths.length ? smiths.slice(0, 10).map(([k]) => C.aNpc(k)).join('、') : '见各城市') + '。修理要材料费，耐久越接近上限越稳定。',
              '随身商店按列表标价加价、库存有限，可以买常用道具；单机版没有其他玩家，卖店还是走商店最稳。',
            ])],
          ],
          related: [['赚钱', 'money'], ['装备与兵器适配', 'gear'], ['全部物品', 'list:items.html'], ['铸造与宝石', 'forge']],
        };
      },
    },
    {
      slug: 'gear', title: '装备与兵器适配：兵器类别、伤害和护甲',
      desc: '书剑江湖装备指南：14 类兵器对应的武功与代表兵器、防具护甲、装备选择和负重注意。',
      build(C) {
        const ALIAS = { pin: 'sword' };
        const CATS = ['sword', 'blade', 'whip', 'staff', 'club', 'axe', 'hammer', 'dagger', 'throwing', 'unarmed', 'cuff', 'strike', 'hand', 'claw'];
        const catName = (id) => (data.skills[id] ? data.skills[id].name.replace(/^基本/, '') : id);
        const skillsOf = {}, wepsOf = {};
        for (const [id, s] of Object.entries(data.skills || {})) for (const e of (s.enable || [])) { const c = ALIAS[e] || e; (skillsOf[c] = skillsOf[c] || []).push(id); }
        for (const [f, i] of Object.entries(data.items || {})) {
          if (!i.skt || !i.dmg) continue;
          const d = Math.max(+i.dmg[0] || 0, +i.dmg[1] || 0);
          if (d <= 0) continue;
          const c = ALIAS[i.skt] || i.skt;
          (wepsOf[c] = wepsOf[c] || []).push({ f, i, d });
        }
        const rows = CATS.map((c) => {
          const ss = (skillsOf[c] || []).filter((id) => data.skills[id]).map((id) => ({ id, s: data.skills[id] }))
            .sort((a, b) => (b.s.pfm || []).length - (a.s.pfm || []).length || (b.s.teach || []).length - (a.s.teach || []).length || a.s.name.localeCompare(b.s.name, 'zh'));
          const ws = (wepsOf[c] || []).slice().sort((a, b) => b.d - a.d || (a.i.value || 0) - (b.i.value || 0));
          if (!ss.length && !ws.length) return '';
          const dmgTxt = (i) => (+i.dmg[1] && +i.dmg[1] !== +i.dmg[0]) ? (+i.dmg[0] || 0) + '–' + i.dmg[1] : String(+i.dmg[0] || +i.dmg[1] || 0);
          return '<tr><td><b>' + C.esc(catName(c)) + '</b><br><code>' + C.esc(c) + '</code></td><td>' + (ss.slice(0, 6).map(({ id, s }) => C.aSkill(id) + (s.teach && s.teach.length ? '<span class="muted"> · ' + s.teach.length + ' 人教</span>' : '')).join('<br>') || '—') + '</td><td>' + (ws.slice(0, 5).map(({ f, i }) => C.aItem(f) + '<span class="muted"> · 伤害 ' + dmgTxt(i) + (i.w ? ' · 重 ' + i.w : '') + '</span>').join('<br>') || '<span class="muted">不用兵器</span>') + '</td></tr>';
        }).join('');
        const armors = Object.entries(data.items || {}).filter(([, i]) => i.arm != null && +i.arm > 0).sort((a, b) => (+b[1].arm) - (+a[1].arm) || (a[1].value || 0) - (b[1].value || 0)).slice(0, 12);
        const totalW = Object.values(wepsOf).reduce((a, l) => a + l.length, 0);
        return {
          intro: '每门武功在源码里用 <code>enable</code> 声明能挂哪种兵器，每件兵器用 <code>skill_type</code>（<code>skt</code>）声明自己属于哪一类；两边对上了才能发挥招式。这一篇按兵器类别把「能挂的武功」和「这一类伤害最高的兵器」排在一起，并列出护甲较高的防具。',
          sections: [
            ['按兵器类别对照（共 ' + totalW + ' 件有伤害的兵器）', table(['类别', '能挂的武功（前 6）', '代表兵器（按伤害）'], rows)],
            ['护甲较高的防具（前 12）', table(['防具', '护甲', '价值', '重量'], armors.map(([f, i]) => '<tr><td>' + C.aItem(f) + '</td><td class="n">' + i.arm + '</td><td class="n">' + (i.value ? num(i.value) : '—') + '</td><td class="n">' + (i.w != null ? i.w : '—') + '</td></tr>').join(''))],
            ['怎么用这张表', ul([
              '先看你练的武功 <code>enable</code> 了哪一类，再去那一类里挑伤害高的兵器；类别不对，兵器伤害再高也挂不上。',
              '「伤害」是兵器对象里的 <code>damage</code>／<code>damage2</code> 区间，最终一击还要加臂力、招式 <code>damage%</code>、加力和对方护甲，见' + C.guide('fight', '打斗规则') + '。',
              '拳脚、拳法、掌法、手法、爪法这几类不用兵器，伤害走空手的 <code>unarmed_damage</code> 与招式。',
              '负重超上限会走不动、买不下、捡不起，见交互版' + '<a href="' + C.inter('#/weight') + '">负重</a>页；装备对比见' + '<a href="' + C.inter('#/slot') + '">装备对比</a>。',
            ])],
          ],
          related: [['铸造与宝石', 'forge'], ['打斗规则', 'fight'], ['全部物品', 'list:items.html'], ['第一天怎么走', 'start']],
        };
      },
    },
    {
      slug: 'fight', title: '打斗规则：怎么开打、一招怎么判、伤害怎么算',
      desc: '书剑江湖打斗指南：fight/hit/kill/touxi/ansuan 的区别、躲闪与招架判定、11 层伤害流水线、加力与 PVP 缩放。',
      build(C) {
        const F = data.fight || {};
        const Cm = F.cmds || {};
        return {
          intro: '这里讲源码里那套判定：一招先看躲闪、再看招架，都没挡住才算打中；伤害由兵器、招式、加力、臂力和对方护甲一层层加减。<b>技能等级是三次方</b>，所以「等级差一点」在伤害上会差很多。',
          sections: [
            ['怎么开打：切磋、真打、偷袭、暗算', table(['指令', '性质', '关键条件', '结果'], [
              '<tr><td><code>fight 人物</code><br><span class="muted">别名 <code>qiecuo</code></span></td><td>切磋，点到为止</td><td>对方可以拒绝</td><td>只耗体力、不会真的受伤；不会说话的 NPC 会直接转成真打</td></tr>',
              '<tr><td><code>hit 人物</code></td><td>直接进招</td><td>不能打自己或自己的宠物；气血 ≥' + Math.round(((Cm.qiFrac && Cm.qiFrac[0]) || 30) / ((Cm.qiFrac && Cm.qiFrac[1]) || 100) * 100) + '% 上限</td><td>对方会说话时记下 <code>want_kill</code> 并开打</td></tr>',
              '<tr><td><code>kill 人物</code></td><td>真打，会受伤</td><td>单方面就能开战；玩家对玩家时双方都要 ≥' + (Cm.ageMin || 18) + ' 岁、经验 ≥' + n(Cm.expMin || 200000) + '</td><td>没先对对方用过 <code>kill</code> 不会真的打伤</td></tr>',
              '<tr><td><code>touxi 人物</code></td><td>同房间偷袭</td><td>同年龄／经验门槛</td><td>经验低时臂力 ×' + ((Cm.touxi && Cm.touxi.strMul) || 4) + ' 打一下，否则连打 ' + ((Cm.touxi && Cm.touxi.hits) || 3) + ' 下</td></tr>',
              '<tr><td><code>ansuan 人物 at 方向</code></td><td>隔房间暗算</td><td>精神 ≥' + ((Cm.ansuan && Cm.ansuan.jingMin) || 100) + '，目标不在比武、附近没有帮手</td><td>扑到目标房间打一下，对方没防备会忙 2–5 秒；被识破会遭追杀</td></tr>',
            ].join(''))],
            ['一招怎么判', '<ol><li><b>先看躲闪</b>：<code>random(ap + dp) &lt; dp</code> 就算躲开（dp 是对方的轻功防御值）。</li><li><b>没躲开再看招架</b>：<code>random(ap + pp) &lt; pp</code> 就算架住（pp 是对方的招架值）。</li><li><b>都没挡住</b>才真的挨打，然后走伤害计算。</li></ol>' +
              '<p>换成概率说：躲开的机率是 <code>dp ÷ (ap+dp)</code>，躲不开又架住的机率是 <code>ap ÷ (ap+dp) × pp ÷ (ap+pp)</code>，剩下才是被打中。提高轻功和提高招架是两条独立的保命路。</p>'],
            ['伤害流水线（简化）', ul([
              '基础伤害：兵器取 <code>apply/damage</code>，空手取 <code>apply/unarmed_damage</code>，先算 <code>(d + random(d)) ÷ 2</code>，再加招式自己的伤害百分比。',
              '额外伤害池来自臂力、怒气、加力和招式 <code>force</code> 百分比，最后只有约 <b>1/3</b> 进到最终伤害（带随机）。',
              '防守方依次执行轻功、招架、护甲／衣服、攻击方武功和兵器的钩子，每个钩子都能加减伤害或触发特效。',
              '性格修正：阴险奸诈攻击 +20%、心狠手辣伤害 +20%、光明磊落创伤 −20%；伤害和创伤还有递减：&gt;400 → <code>(x−400)÷4+300</code>，&gt;200 → <code>(x−200)÷2+200</code>。',
              '护甲减伤：减对方护甲加成和 <code>apply/armor ÷ 4</code>；玩家打玩家整体 ×' + (F.pvpDamage || 70) + '%；最低 1 点；还有会心一击 ×2 的判定。',
              '绝招／技能走的是另一条 <code>do_damage()</code>：臂力分 &lt;20、20–39、≥40 三段直接放大伤害，递减线是 &gt;500／&gt;1500。两套公式不要互相套用。',
            ])],
            ['加力与属性', '<p>加力（<code>jiali</code>）在出招时额外耗内力换伤害；设得越高每招越贵，上限受内力和武功限制。攻击值（ap）、躲闪值（dp）、招架值（pp）都用 <code>（技能等级³ ÷ 10000 + 经验折算）× 属性 ÷ 30</code>：攻击乘臂力、躲闪乘身法、招架乘根骨。</p><p class="muted">想把具体等级和属性代进去，用交互版' + '<a href="' + C.inter('#/calc') + '">战斗数值计算器</a>。</p>'],
            ['死亡与恢复', ul([
              '真死：实战经验 −' + (F.deathExpPct || 2) + '%，正神、威望、江湖阅历各 −10%，没推演的实战体会全部清零；经验超过 ' + n(F.deathPotentialExp || 337500) + ' 时没学掉的潜能清零、武功熟练度也扣。详见' + C.guide('death', '死亡、通缉与惩罚') + '。',
              '被玩家主动下杀手打晕且经验不到 ' + n(F.noDieExp || 150000) + ' 时会触发「神秘人出手相救」，不会真死。',
              '身上带着<b>替身傀儡</b>（' + (F.kuileiYuanbao || 100) + ' 元宝）时真死自动消耗 1 个，全部死亡损失免掉。',
            ])],
          ],
          related: [['绝招总览', 'pfms'], ['装备与兵器适配', 'gear'], ['死亡、通缉与惩罚', 'death'], ['全部武功', 'list:skills.html']],
        };
      },
    },
    {
      slug: 'titles', title: '称号、绰号与名号：显示顺序、费用和长度',
      desc: '书剑江湖称号指南：江湖称号的 300 两黄金手续费与 30 字上限、免费绰号 10 字、颜色代码、系统名号与等级分段。',
      build(C) {
        const W = data.titleCfg || {}, R = data.rank || {}, L = data.level || {};
        const gold = Math.round((W.fee || 3000000) / 10000);
        const colors = (W.colors || []).filter((x) => x.key !== 'NOR');
        const male = (R.gender && R.gender['男性'] && R.gender['男性'].tiers) || [];
        const bands = (L.bands || []).map((b) => '<tr><td class="n">' + b.from + '–' + b.to + ' 级</td><td class="n">×' + b.mul + ' + ' + num(b.add) + '</td><td class="n">' + num(b.needFrom) + '–' + num(b.needTo) + '</td></tr>').join('');
        return {
          intro: '名字前后能出现的字一共三样：系统按正气和等级给的名号、自己花钱设的<b>江湖称号</b>、以及几乎不用花钱的<b>绰号</b>。它们显示的地方不一样。',
          sections: [
            ['显示成什么样', '<p>别人 <code>look</code> 你时，你会被念成 <code>【剑客】「小李飞刀」李青云(lqc)</code>——最前面是称号，引号里是绰号，最后是名字和 id。<code>who</code> 列表里只显示<b>称号 + 名字 + id</b>，不显示绰号。</p>'],
            ['江湖称号：花钱自己设', table(['项目', '数值'], [
              '<tr><td>手续费</td><td>' + gold + ' 两黄金（' + num(W.fee || 0) + ' 文，直接从<b>钱庄存款</b>扣）</td></tr>',
              '<tr><td>确认</td><td>第一次只提示要收钱，<b>再打一次同样的命令</b>才真的扣</td></tr>',
              '<tr><td>能写多长</td><td>可见部分最多 <b>' + (W.titleMax || 30) + ' 个字</b>（按字符算，一个汉字算 1 个）；颜色代码不计入字数，但替换后的整串不能超过 100 个字符</td></tr>',
              '<tr><td>改一次能管多久</td><td>交一次钱，之后 ' + (W.freeMinutes || 60) + ' 分钟内随便改不再收费</td></tr>',
              '<tr><td>命令</td><td><code>title &lt;称号&gt;</code>；不打参数就显示现在的称号</td></tr>',
            ].join('')) + '<p class="muted">称号可以用颜色代码（如 <code>$RED$</code>），存款不够时提示「你钱庄的存款不够」。</p>'],
            ['绰号：免费，但要短', table(['项目', '数值'], [
              '<tr><td>能写多长</td><td>可见部分最多 <b>' + (W.nickMax || 10) + ' 个字</b>（按字符算，一个汉字算 1 个；颜色代码不计入字数），原始输入整串不能超过 80 个字符</td></tr>',
              '<tr><td>费用</td><td>不要钱</td></tr>',
              '<tr><td>命令</td><td><code>nick &lt;绰号&gt;</code>；<code>nick none</code> 取消</td></tr>',
            ].join(''))],
            ['系统名号怎么算', '<p>游戏里 <code>look</code> 一个人，头顶那个【…】是源码 <code>rankd</code> 算出来的：先看是不是擂台前三（【天下第一】【天下第二】【天下第三】），再看正气和 PK 数落在哪一档；门派有专属称号的，档位之内再按门派细分。</p>' +
              (male.length ? table(['条件', '名号'], male.slice(0, 12).map((t) => '<tr><td>' + C.esc(t.need) + '</td><td>' + C.esc(t.text) + '</td></tr>').join('')) : '') +
              '<p class="muted">性别、门派不同名号阶梯也不同；正神怎么加减见交互版' + '<a href="' + C.inter('#/shen') + '">正神与侠义</a>，完整名号见' + '<a href="' + C.inter('#/rank') + '">名号</a>页。</p>'],
            ['等级分段', (bands ? table(['等级', '每级所需熟练度', '升级门槛'], bands) : '') + '<p class="muted">等级只影响部分名号和属性成长；面板上的实际等级以游戏内 <code>score</code> 为准。</p>'],
            ['能用的颜色代码', colors.length ? '<p class="linklist">' + colors.map((c) => '<code>$' + C.esc(c.key) + '$</code> ' + C.esc(c.cn)).join('　') + '　<code>$NOR$</code> 恢复默认</p>' : ''],
          ],
          related: [['门派与师承', 'fams-learn'], ['每日与签到', 'roadmap'], ['常见问题', 'faq']],
        };
      },
    },
    {
      slug: 'pvp', title: '门派竞技、擂台与屠人赛：时间、门槛和奖励',
      desc: '书剑江湖 PVP 指南：门派竞技（周六 21 点）、门派擂台 120 间、屠人赛两场时间与积分兑换、报名限制。',
      build(C) {
        const J = data.jj || {}, P = data.pk || {}, A = data.arena || [];
        const arenas = J.arenas || [];
        const pkTiers = (P.tiers || []).map((t, i) => '<tr><td>' + C.esc(t.name) + '</td><td>' + C.esc(t.from) + '–' + C.esc(t.to) + '</td><td>' + num(t.expMin) + ' – ' + num(t.expMax) + '</td><td class="n">' + num((P.pointsPerTier || 30) * (i + 1)) + '</td></tr>').join('');
        const ex = (P.exchange || []).map((x) => '<tr><td>' + (data.items[x.id] ? C.aItem(x.id, x.name) : C.esc(x.name)) + '</td><td class="n">' + num(x.points) + '</td></tr>').join('');
        return {
          intro: '单机版虽然只有你一个玩家，门派竞技、擂台和屠人赛这些系统仍然保留，可以对 NPC 或按规则挑战。它们按固定时间开放，报名前先看经验门槛和限制。',
          sections: [
            ['门派竞技', table(['项目', '数值'], [
              '<tr><td>时间</td><td>每周第 ' + (J.day != null ? J.day : 6) + ' 天（周六）' + (J.hour != null ? J.hour : 21) + ' 点，提前 ' + (J.pre || 9) + ' 分钟准备，持续 ' + (J.span || 20) + ' 分钟</td></tr>',
              '<tr><td>场地</td><td>各门派竞技场 ' + arenas.length + ' 处（' + arenas.slice(0, 6).map((x) => C.esc(x.fam || x.key)).join('、') + ' 等）</td></tr>',
              '<tr><td>门槛</td><td>年龄 ≥ ' + ((arenas[0] && arenas[0].age) || 18) + ' 岁、经验 ≥ ' + num((arenas[0] && arenas[0].exp) || 200000) + '</td></tr>',
            ].join(''))],
            ['擂台', '<p>全图共有 <b>' + A.length + '</b> 个擂台／竞技场房间（分布在各城市和门派），可以按门派查看各自的场地。</p>'],
            ['屠人赛：每天两场自由混战', table(['场次', '时间', '经验范围', '每档积分'], pkTiers) +
              '<p>报名在长安永泰大道一带的屠人场入口，对乌老大输入 <code>sign</code>；经验不够 ' + num(P.signExp || 1000) + ' 不让报，每场还有经验上下限。报名时不能有饥饿、通缉、伤口等状态，背包里不能装着活人。</p>' +
              '<p>场里人数掉到 <b>5 人、3 人、2 人</b> 时各发一次积分，冠军再拿同样多积分和一颗九转金丹；跑出混战房或气血、精掉到 1 以下算淘汰。比赛里被打死不算真死。</p>'],
            ['积分换什么', '<p>回入口找乌老大 <code>duihuan</code> 兑换：</p>' + (ex ? table(['东西', '积分'], ex) : '')],
          ],
          related: [['死亡、通缉与惩罚', 'death'], ['成长路线', 'roadmap'], ['任务与师门任务', 'quest'], ['称号、绰号与名号', 'titles']],
        };
      },
    },
    {
      slug: 'death', title: '死亡、通缉与惩罚：真死掉什么、红名怎么算',
      desc: '书剑江湖死亡与通缉指南：真死损失、新手保护、替身傀儡、红名 killer 时长、悬赏通缉与牢狱。',
      build(C) {
        const F = data.fight || {}, P = data.penalty || {}, pk = P.pk || {};
        const pct = (d) => Math.round(100 / d) + '%';
        return {
          intro: '真死不是掉一点血：你会变成鬼魂被送到鬼门关，装备留在尸体里，还要按比例赔经验、威望和武功熟练度。杀了别的玩家则会被通缉，红名期间限制很多。',
          sections: [
            ['先看结论', ul([
              '被<b>玩家</b>主动下杀手打晕、而你实战经验不到 <b>' + n(F.noDieExp || 150000) + '</b> 时，会触发「神秘人出手相救」：<b>不会真死</b>，人被送到侠客岛石室，气血精神清零后复活。只挡玩家，不挡 NPC 和毒。',
              '真死：实战经验 −<b>' + (F.deathExpPct || 2) + '%</b>，正神、威望、江湖阅历各 −<b>' + pct(F.deathShenDiv || 10) + '</b>；没推演的实战体会全部清零。',
              '身上带着<b>替身傀儡</b>（元宝商城 ' + (F.kuileiYuanbao || 100) + ' 元宝）时会自动消耗 1 个，以上损失一条都不结算。',
            ])],
            ['真死会掉什么', table(['项目', '怎么扣'], [
              '<tr><td>实战经验</td><td>−' + (F.deathExpPct || 2) + '%（向下取整）</td></tr>',
              '<tr><td>正神／威望／江湖阅历</td><td>各 −' + pct(F.deathShenDiv || 10) + '</td></tr>',
              '<tr><td>实战体会</td><td>压回「已吸收」的值，没推演的全部清空</td></tr>',
              '<tr><td>潜能</td><td>实战经验<b>超过</b> ' + n(F.deathPotentialExp || 337500) + ' 时，没学掉的潜能全部清零</td></tr>',
              '<tr><td>武功等级</td><td>同样要经验超过该门槛；每门熟练度先扣 <code>((等级+1)² + 1) ÷ 5</code>，扣穿就掉 1 级</td></tr>',
              '<tr><td>自制装备</td><td>每件耐久 −20，扣到 0 就彻底损坏、自动脱下</td></tr>',
            ].join('')) + '<p>变成鬼魂之后，人被送到鬼门关，气血和精神都压到 1；尸体留在原地，身上穿的装备在尸体里，可以捡回来。</p>'],
            ['替身傀儡：唯一的免单方式', '<p><code>tishen kuilei</code>（元宝商城 <b>' + (F.kuileiYuanbao || 100) + ' 元宝</b>一个）在真死那一下自动消耗 1 个，公告「使用了替身傀儡免去了死亡惩罚」：经验、威望、阅历、体会、潜能、武功、装备耐久一条都不扣，也不进鬼门关、不留尸体；人被送回扬州武庙，气血和精神仍然是 1。傀儡不能丢、给、卖。</p>'],
            ['通缉：红名值怎么算', ul([
              '杀一个玩家加 <code>killer</code> ' + (pk.ticks || 900) + ' 点（每点 ' + (pk.tickSec || 2) + ' 秒，共 <b>' + Math.round((pk.ticks || 900) * (pk.tickSec || 2) / 60) + ' 分钟</b>），同时全服播报海捕文书；继续杀会在剩余时间上再加一次。',
              '跟侍卫、官兵动手：' + ((P.guards && P.guards.files) || []).length + ' 个侍卫只要 <code>fight</code> 一下就加 ' + ((P.guards && P.guards.ticks) || 500) + ' 点（约 ' + Math.round(((P.guards && P.guards.ticks) || 500) * (pk.tickSec || 2) / 60) + ' 分钟）。',
              '红名期间不能 <code>quit</code>、安全区照样挨刀、进不了副本、回不了家，巡捕会专门找红名。',
              '悬赏在扬州衙门大门 <code>' + C.esc((P.bounty && P.bounty.cmd) || 'bounty') + '</code>，' + (P.bounty ? P.bounty.min + '–' + P.bounty.max + ' 两黄金' : '按档收费') + '，每 1 两黄金加 ' + (P.bounty ? P.bounty.ticksPerGold : '?') + ' 格；赏金只是加刑期，没有收款人。',
            ])],
          ],
          related: [['打斗规则', 'fight'], ['PK 与竞技', 'pvp'], ['成长路线', 'roadmap'], ['常见问题', 'faq']],
        };
      },
    },
    {
      slug: 'roadmap', title: '成长路线：按经验分段，现在该做什么',
      desc: '书剑江湖成长路线：0–1 万、1–3 万、3–5 万空窗、5–20 万、50–2000 万各阶段能做的事与卡点。',
      build(C) {
        const E = data.escort || {}, S = data.shimen || {}, P = data.pk || {}, R = data.reborn || {}, F = data.fight || {}, J = data.jj || {};
        const gate = (J.arenas && J.arenas[0]) || { age: 18, exp: 200000 };
        const stages = [
          ['0 – 1 万', '出生、拜师入门、把一门内功和一门兵器武功学到能激发（<code>enable</code>），认路', '潜能少、门派还没拜', C.guide('start', '第一天怎么走')],
          ['1 – 3 万', '师门任务从「送信」开始派；打坐涨内力上限；顺手挖矿攒材料', '这个档位的经验只够送信', C.guide('quest', '任务与师门任务')],
          ['3 – 5 万', '师父这一段<b>不派活</b>（源码写死），只能自己练：请教、读书、打坐、打怪', '全游戏最明显的空窗期，别死磕任务', C.guide('train', '修炼')],
          ['5 – 20 万', '师门任务换成「追杀」，奖励翻倍；开始能报名门派竞技场（' + gate.age + ' 岁、' + num(gate.exp) + ' 经验）', '追杀目标实力跟你的经验挂钩，先补一门像样的武功', C.guide('quest', '任务与师门任务') + '、' + C.guide('pvp', 'PK 与竞技')],
          ['20 – 50 万', '竞技场、门派比武、屠人赛都能玩；装备和宝石开始有投入价值', '护镖要 ' + num(E.perPlayer && E.perPlayer.expMin || 500000) + ' 经验 + 存款 ' + num(E.perPlayer && E.perPlayer.balanceMin || 1000000) + ' 文', C.guide('forge', '铸造与宝石')],
          ['50 – 2000 万', '护镖（2–4 人组队）和屠人赛是主要收入；经脉、套装、铸造都在这段投', '护镖要押金 ' + num(E.depositWen || 500000) + ' 文，还得凑齐队伍；屠人赛报名要 ' + num(P.signExp || 1000) + ' 经验', C.guide('money', '赚钱')],
          [num(F.expLimit || 20000000) + ' 以上', '技能<b>不再自然成长</b>（源码 EXP_LIMIT），只能靠丹药、秘籍和请教继续往上', '想再涨得堆丹药或换路子', C.guide('train', '修炼')],
          ['5000 万（以后）', R && R.cost ? '转世重修：经验回 ' + num(R.cost.resetExp) + '、年龄回 ' + (R.cost.resetAge || 18) + ' 岁，换一份永久加成' : '转世重修', R && R.gates ? '四门宗师内功要有一门 ' + R.gates.masterSkill + ' 级，内力 ' + num(R.gates.maxNeili) + '、灵慧 ' + num(R.gates.magicPoints) : '', '<a href="' + C.inter('#/reborn') + '">转世</a>'],
        ];
        const basics = ['force', 'dodge', 'parry', 'sword', 'blade', 'unarmed'].map((sid) => {
          const s = data.skills[sid];
          if (!s) return '';
          const book = Object.entries(data.items).filter(([, i]) => i.book && i.book.s === sid).sort((a, b) => (b[1].book.max || 0) - (a[1].book.max || 0))[0];
          const src = book ? C.aItem(book[0]) + '（读到 ' + (book[1].book.max || 0) + ' 级）' : '只能请教：' + ((s.teach || []).length) + ' 位师父能教';
          const why = { force: '内力上限和内功加力都从这里来', dodge: '决定躲闪，被打中前先判它', parry: '躲不掉时判招架', sword: '用剑的门派最多', blade: '用刀的路子，和剑二选一', unarmed: '空手功夫，被卸了兵器也能打' }[sid];
          return '<tr><td>' + C.aSkill(sid) + '</td><td>' + C.esc(why) + '</td><td>' + src + '</td></tr>';
        }).join('');
        return {
          intro: '「我这个经验现在该干什么」的答案：游戏把不同的活按经验分了档，有的档位是空的、有的档位会突然不给你派任务。下面按经验从低到高排，数字都出自源码。',
          sections: [
            ['按经验分段', table(['经验', '这一段能做的事', '卡在哪', '看哪篇'], stages.map((r) => '<tr><td><b>' + r[0] + '</b></td><td>' + r[1] + '</td><td class="muted">' + r[2] + '</td><td>' + r[3] + '</td></tr>').join(''))],
            ['武功按什么顺序练', table(['基本功', '为什么先练它', '入门来源'], basics) + '<p class="muted">顺序是：先把<b>基本内功</b>和一门<b>兵器／空手</b>武功学到能 <code>enable</code>，再补<b>轻功</b>和<b>招架</b>，然后去练本门的高级武功和绝招。详细练法见' + C.guide('train', '修炼') + '。</p>'],
            ['几个容易踩的坑', ul([
              '经验到 <b>3 万到 5 万</b>之间，师门任务会停：师父会说「先去练功吧」，这不是 bug。',
              '技能自然成长的上限是 <b>EXP_LIMIT ' + num(F.expLimit || 20000000) + '</b>，过了这条线打怪不再涨功夫，只能靠丹药／秘籍／请教。',
              '护镖要 ' + num(E.perPlayer && E.perPlayer.expMin || 500000) + ' 经验、存款 ' + num(E.perPlayer && E.perPlayer.balanceMin || 1000000) + ' 文、队伍 2–4 人、每人一天 ' + (E.dailyJobs || 5) + ' 次。',
              '转世重修不是「重开」：武功、门派、装备、存款都不动，只有经验回到 ' + num(R && R.cost ? R.cost.resetExp : 2000000) + '、年龄回到 18 岁。',
            ])],
          ],
          related: [['第一天怎么走', 'start'], ['修炼', 'train'], ['任务与师门任务', 'quest'], ['赚钱', 'money']],
        };
      },
    },
    {
      slug: 'train', title: '修炼：请教、读书、练习和打坐练气',
      desc: '书剑江湖修炼指南：请教与读书每下涨多少、练习的青出于蓝规则、打坐为什么内力上限不涨、技能等级上限公式。',
      build(C) {
        const T = data.train || {};
        const learn = T.learn || {}, study = T.study || {}, neili = T.neili || {}, limit = T.limit || {};
        const expList = [100000, 500000, 1000000, 2000000, 3000000, 6000000, 10000000, 20000000, 50000000];
        const cube = limit.cubeDiv || 10;
        const lvOf = (e) => Math.floor(Math.pow(e * cube, 1 / 3));
        return {
          intro: '武功不是打出来的，是练出来的。游戏里有三条涨功的路，各自花的东西不一样：<b>请教</b>花潜能、<b>读书</b>花精神、<b>打坐练气</b>花气血。三条路都受同一条技能等级上限管着。',
          sections: [
            ['三条路各花什么', table(['路子', '命令', '花什么', '每下涨多少'], [
              '<tr><td>向人请教</td><td><code>learn|xue &lt;某人&gt; [about] &lt;技能&gt; &lt;次数&gt;</code></td><td>1 点潜能 + 精神</td><td>' + (learn.upBase || 5) + ' + random(⌊(悟性 + 等级÷' + (learn.intQuarter || 4) + ')÷2⌋)</td></tr>',
              '<tr><td>读书自学</td><td><code>study|du &lt;书&gt; [次数]</code></td><td>精神（还要识字）</td><td>识字等级÷' + (study.perLiterate || 10) + ' + 1</td></tr>',
              '<tr><td>打坐练气</td><td><code>exercise|dazuo</code></td><td>气血</td><td>激发内功等级÷' + (neili.levelDiv || 10) + ' + random(' + (neili.randSpan || 10) + ') + 消耗的气血</td></tr>',
            ].join(''))],
            ['请教：潜能换等级', ul([
              '每请教一次扣 <b>1 点潜能</b>（准确说是「潜能 − 已学点数」），潜能没攒下来之前学不动。',
              '每次涨 <code>' + (learn.upBase || 5) + ' + random(⌊(悟性 + 当前等级÷' + (learn.intQuarter || 4) + ')÷2⌋)</code>：悟性越高、等级越高，涨得越多。',
              '精神消耗 <code>(' + (learn.jingA || 100) + ' + 等级×' + (learn.jingB || 2) + ') ÷ 悟性</code>，精神不够会自动运功回气，再不够就停。',
              '教的等级不会超过师父；叛师过的人会被按次数打折；一次最多连请教 ' + (learn.maxTimes || 800) + ' 句。',
            ])],
            ['读书：识字等级决定速度', ul([
              '先得会识字（<code>literate</code>），文盲读不了书。',
              '每读一行涨 <code>识字等级÷' + (study.perLiterate || 10) + ' + 1</code>，识字越高越快；每行精神消耗 <code>max(' + (study.minCost || 10) + ', (书的 jing_cost×20 + 难度 − 悟性) ÷ 20)</code>。',
              '一本书有经验门槛、等级区间和前置武功要求；一次最多读 ' + (study.maxRounds || 100) + ' 行。全部 154 本书见' + C.guide('books', '秘籍与读书') + '。',
            ])],
            ['练习：青出于蓝', ul([
              '练习（<code>practice|lian</code>）把<b>已经 enable 的特殊武功</b>往上练；对应的基本功夫必须比特殊功夫等级高，否则只回「火候不够，难以继续提升」。',
              '格式 <code>practice &lt;技能种类&gt; &lt;次数&gt;</code>，每练一趟涨 <code>基本功夫÷5 + 1</code> 熟练度；练功房里再 ×6/5，天灵丹药效 ×2。',
              '每一趟要过武功自己的 <code>practice_skill()</code>：扣气血／精神／内力、检查兵器类型（剑法要拿剑、拳脚要空手）；返回 0 就中断。',
              '托管会自己运功回气；战斗、忙乱、同 1 秒内重复输入都不能开始；禁战斗的房间不能练。',
            ])],
            ['打坐练气：为什么内力上限不涨', ul([
              '坐下前三件事：基本内功 ≥ ' + (neili.forceMin || 10) + ' 级；已 <code>enable force</code> 一门内功且它也 ≥ ' + (neili.enableMin || 10) + ' 级；当前精不低于上限的 ' + (neili.jingPct || 60) + '%。',
              '每次心跳报一处穴道，第 ' + ((neili.steps || 4) + 1) + ' 次心跳才收功；气血也在这时才扣。一次消耗 <code>当前内力上限÷' + (neili.costDiv || 3) + '</code> 的气血。',
              '想涨<b>内力上限</b>，一轮练完时当前内力必须达到上限的 <b>' + (neili.gateMul || 2) + ' 倍</b>；没到就只涨当前内力，不会加上限——这是「打坐半天上限不涨」最常见的原因。',
              '到了 ' + (neili.gateMul || 2) + ' 倍才开始判断：上限到瓶颈就提示并把当前内力压回上限；否则上限 <b>+1</b>，当前内力清零回上限。',
              '中途 <code>halt</code> 停手不会触发上限 +1，等于白坐一轮。',
              '上限由内功决定：取你学过的内功里最高的 <code>(force 等级÷' + (neili.limitBaseDiv || 10) + ' + 这门内功等级) × ' + (neili.limitUnit || 20) + ' + 这门的内力加成</code>' + (neili.breakup ? '；打通任督二脉再 +30%' : '') + '。',
            ])],
            ['技能最高能到几级：由实战经验决定', '<p>武功和毒术都受同一条限制：<b>等级³ ÷ ' + cube + ' 不能超过实战经验</b>。反过来说：</p>' + table(['实战经验', '技能最高'], expList.map((e) => '<tr><td>' + num(e) + '</td><td>' + lvOf(e) + ' 级</td></tr>').join('')) + '<p class="muted">知识类和技术类不受这条限制。</p>'],
          ],
          related: [['秘籍与读书', 'books'], ['成长路线', 'roadmap'], ['绝招总览', 'pfms'], ['第一天怎么走', 'start']],
        };
      },
    },
    {
      slug: 'commands', title: '常用命令与设置：299 条指令、开关和 alias',
      desc: '书剑江湖命令与设置指南：指令分类、set 开关的语法与上限、alias、auto_say 的坑、常用命令分类速查。',
      build(C) {
        const cmds = data.cmd || [], st = data.settings || {};
        const labels = {};
        for (const c of cmds) labels[c.label || '其他'] = (labels[c.label || '其他'] || 0) + 1;
        const common = cmds.filter((c) => !c.wiz && (c.label === '常用' || c.label === '技艺' || c.label === '组队'));
        const terms = (st.terms || []).slice().sort((a, b) => (b.uses || 0) - (a.uses || 0)).slice(0, 18);
        const dom = st.domains || {};
        const domText = (k) => Object.keys(dom[k] || {}).map((x) => '<code>' + C.esc(x) + '</code>').join('、');
        return {
          intro: '游戏里能用的指令有 <b>' + cmds.length + '</b> 条（含巫师命令），可设的环境开关有 <b>' + ((st.terms || []).length) + '</b> 项。这一篇按类别列常用入口，并讲清 <code>set</code> 的语法、上限和最常见的坑。',
          sections: [
            ['指令分类', table(['类别', '数量'], Object.entries(labels).sort((a, b) => b[1] - a[1]).map(([k, v]) => '<tr><td>' + C.esc(k) + '</td><td class="n">' + v + '</td></tr>').join('')) +
              '<p class="muted">全部指令及用法见交互版' + '<a href="' + C.inter('#/cmd') + '">指令总表</a>和' + '<a href="' + C.inter('#/quick') + '">常用命令卡</a>。'],
            ['常用指令速览', table(['指令', '用法', '说明'], common.slice(0, 40).map((c) => '<tr><td><code>' + C.esc(c.id) + '</code></td><td><code>' + C.esc(c.usage || c.id) + '</code></td><td>' + C.esc((c.brief || '').replace(/^这个(指令|命令)(让你)?/, '').slice(0, 60)) + '</td></tr>').join(''))],
            ['set 与 alias：语法和上限', table(['项目', '规则'], [
              '<tr><td>看全部</td><td><code>set</code> 列出你已经设的项；一项都没设会说「你目前没有设定任何环境变数」</td></tr>',
              '<tr><td>开关</td><td><code>set brief</code> 就是打开，值默认 <code>YES</code></td></tr>',
              '<tr><td>取值</td><td><code>set wimpy 40</code>；字符串／数字类<b>必须给值</b>，否则「你必须指明这个参数的内容」</td></tr>',
              '<tr><td>列表类</td><td>逗号分隔；<code>set no_tell -a 某人</code> 追加、<code>-d</code> 删除，删空就自动取消</td></tr>',
              '<tr><td>上限</td><td>最多 <b>' + (st.maxVars || 40) + '</b> 项；单项取值最长 <b>' + (st.maxValLen || 256) + '</b> 字符</td></tr>',
              '<tr><td>取消</td><td><code>unset 名字</code>。开关类别用 <code>set 名字 NO</code> 来关：代码只看值存不存在／非零，字符串 <code>"NO"</code> 仍算开</td></tr>',
            ].join('')) + '<p class="muted">三个能选档位的开关：<code>combatd</code>（' + domText('combatd') + '）、<code>combatd2</code>（' + domText('combatd2') + '）、<code>jam_talk</code>（' + domText('jam_talk') + '）。</p>'],
            ['被读取最多的可设项（前 18）', terms.length ? table(['名字', '类型', '读它的文件'], terms.map((t) => '<tr><td><code>' + C.esc(t.name) + '</code></td><td>' + (t.wiz ? '巫师' : t.list ? '列表' : t.num ? '数字' : t.str ? '字符串' : '开关') + '</td><td class="n">' + (t.uses || '—') + '</td></tr>').join('')) : ''],
          ],
          related: [['常见问题', 'faq'], ['名词速查', 'glossary'], ['第一天怎么走', 'start'], ['门派与师承', 'fams-learn']],
        };
      },
    },
    {
      slug: 'glossary', title: '名词速查：面板上不一定显示的词',
      desc: '书剑江湖常用名词解释：气血、有效上限、内力、潜能、激发、加力、打坐、实战体会、威望、侠义、门派贡献等。',
      build(C) {
        const rows = [
          ['气血 / 精神', '<code>qi</code>／<code>jing</code>，当前值；掉到 0 以下进入昏死或死亡结算。'],
          ['有效上限', '<code>eff_qi</code>／<code>eff_jing</code>，受伤后的真实上限；创伤没治好，喝药也回不满。'],
          ['内力 / 精力', '<code>neili</code>／<code>jingli</code>，放绝招、加力和一些技能要消耗；上限靠打坐和内功。'],
          ['食物 / 饮水', '<code>food</code>／<code>water</code>，见底后不再回内力和精力，并进入饥饿掉血状态。'],
          ['实战经验', '<code>combat_exp</code>，打斗涨；决定等级压制、师门任务分段和很多门槛。'],
          ['潜能', '<code>potential</code>，练功、请教要花；有上限，满了就不再涨。'],
          ['激发 / enable', '把会的内功、轻功、招架或兵器武功挂到某个用途上；没激发只有「会」，判定时不算有效等级。'],
          ['加力 / jiali', '出招时额外耗内力换伤害；设得越高每招越贵，上限受内力和武功限制。'],
          ['打坐 / dazuo', '把当前内力练到上限的 2 倍转成内力上限 +1；中断会浪费这一轮。'],
          ['请教 / learn', '站在师父面前花潜能换技能等级，能教到几级由师父决定。'],
          ['读书 / study', '读秘籍涨识字或武功；受识字等级、悟性和经验门槛限制。'],
          ['绝招 / perform', '技能、内力、兵器都满足时发一次大伤害；每门绝招的门槛不同。'],
          ['空手 / unarmed', '不拿兵器时的武功类型；空手才能用某些拳脚和点穴绝招。'],
          ['内力上限', '<code>max_neili</code>，打坐、内功系数和丹药都能推高；当前内力另算。'],
          ['实战体会', '<code>experience</code>，打斗时先攒着，推演后才变成实战经验；死亡会清空未推演部分。'],
          ['江湖阅历', '<code>score</code>，做任务和打斗涨；影响护镖、比赛和部分判定。'],
          ['威望', '<code>weiwang</code>，师门任务和打斗涨；部分门派收徒会看。'],
          ['侠义 / 杀气', '<code>shen</code>／<code>killer</code>，正邪立场与通缉值；影响 NPC 态度和通缉。'],
          ['门派贡献', '<code>gongxian</code>，每完成一次师门任务 +1，放弃任务扣 10。'],
          ['膂力 / 悟性 / 根骨 / 身法', '四项先天属性；影响伤害、学习速度、气血和躲闪，天赋点和仙丹能加。'],
          ['忙乱', '<code>busy</code>，出招、被打中、放绝招后会进入；忙乱时躲闪和招架大幅下降。'],
          ['创伤', '<code>receive_wound</code> 扣的是有效上限，普通回复补不回来，要治愈创伤。'],
          ['鬼魂 / 鬼门关', '真死后的状态与地点，气血精神压到 1，装备留在尸体里。'],
          ['替身傀儡', '元宝道具，真死时自动消耗一个，免掉全部死亡损失。'],
        ];
        return {
          intro: '面板上不一定显示、但判定时一直在用的词。想知道具体公式，可以点相关攻略或进交互版对应页面。',
          sections: [
            ['常用词', table(['词', '一句话解释'], rows.map(([t, d]) => '<tr><td><b>' + t + '</b></td><td>' + d + '</td></tr>').join(''))],
            ['相关页面', ul([
              C.guide('fight', '打斗规则') + '、' + C.guide('train', '修炼') + '、' + C.guide('death', '死亡与通缉') + '、' + C.guide('titles', '称号与名号') + '。',
              '更多源码规则见交互版' + '<a href="' + C.inter('#/rules') + '">规则</a>、' + '<a href="' + C.inter('#/attr') + '">属性</a>、' + '<a href="' + C.inter('#/heal') + '">恢复</a>页。',
            ])],
          ],
          related: [['打斗规则', 'fight'], ['修炼', 'train'], ['死亡、通缉与惩罚', 'death'], ['常见问题', 'faq']],
        };
      },
    },
    {
      slug: 'mount', title: '车马坐骑：马厩坐车 36 条线路与骑兽规则',
      desc: '书剑江湖车马坐骑指南：21 个城市马厩、36 条线路车费、谁免费谁可讲价、坐骑与骑兽方向限制。',
      build(C) {
        const M = data.mount || {}, places = M.places || [], links = M.links || [], gates = M.gates || {}, T = M.train || {}, R = M.rideRules || {};
        const moneyTxt = (v) => { let a = v, s = ''; if (a >= 10000) { s += (a / 10000 | 0) + ' 两金'; a %= 10000; } if (a >= 100) { s += (s ? '，' : '') + (a / 100 | 0) + ' 两银'; a %= 100; } if (a) s += (s ? '又 ' : '') + a + ' 文'; return s || '1 文'; };
        const placeOf = {}; for (const p of places) placeOf[p.key] = p;
        const linkRows = links.map((l) => '<tr><td>' + C.esc(l.an) + '</td><td>' + C.esc(l.bn) + '</td><td class="n">' + moneyTxt(l.pay) + '</td></tr>').join('');
        const horses = (M.horses || []).map((h) => '<tr><td>' + C.esc(h.name || h.id || h) + '</td><td>' + (h.room && data.rooms[h.room] ? C.aRoom(h.room) : C.esc(h.room || h.where || '')) + '</td></tr>').join('');
        return {
          intro: '江湖很大，跑腿靠两样：城里的<b>马厩</b>能花钱坐车直达别的城，路边的野兽驯服了能当<b>坐骑</b>。天上还有白雕：<code>fly &lt;城市&gt;</code> 从室外直接飞到 45 个落脚点，见' + C.guide('fly', '飞行与赶路') + '。',
          sections: [
            ['一句话版', table(['项目', '规则'], [
              '<tr><td>坐车</td><td>进任意<b>马厩</b>，看牌子（<code>paizi</code>）知道能去哪、多少钱，然后 <code>goto 地点id</code>，比如 <code>goto beijing</code></td></tr>',
              '<tr><td>骑兽</td><td><code>ride 马</code> / <code>qi 马</code> 骑上，<code>xia</code> 下来；只能骑带 <code>ridable</code> 的活物</td></tr>',
              '<tr><td>驯兽</td><td>驭兽术 ≥ ' + (T.min || 10) + ' 级时 <code>train 野兽</code>，成功后它认你当主人，名字里带「马驴骡驼牛象狮虎豹鹿鲨雕」之一的会变成可骑</td></tr>',
              '<tr><td>带人</td><td>你驯服的跟班（非玩家、由 <code>come</code> 跟着你）会和你一起上车，' + (gates.delay || 2) + ' 秒后一起到</td></tr>',
            ].join(''))],
            ['谁不用付钱、谁可以讲价', table(['情况', '规则'], [
              '<tr><td>全免</td><td>巫师、<b>段氏皇族</b>、年龄 ≤ ' + (gates.freeAge || 14) + ' 岁</td></tr>',
              '<tr><td>讲价</td><td>讨价还价（<code>higgling</code>）≥ ' + (gates.higgle || 30) + ' 级：车费先按 <code>pay × ' + (gates.higgleCut || 100) + ' / (higgling + ' + (gates.higgleCut || 100) + ')</code> 打折，再取整到 10 文，最低 ' + (gates.minPay || 10) + ' 文</td></tr>',
              '<tr><td>没带钱</td><td><code>player_pay</code> 直接失败，车不会来</td></tr>',
            ].join(''))],
            ['车马行：' + places.length + ' 个城，' + links.length + ' 条线路', table(['起点', '终点', '车费'], linkRows)],
            (horses ? ['坐骑', table(['坐骑', '所在地'], horses)] : ['坐骑', '<p>常见坐骑在各城马厩里，可 <code>ride</code> 骑乘。</p>']),
            ['骑上以后哪些方向走不了', '<p>坐骑有方向限制：可走的方向是 ' + C.esc((gates.rideDirs || R.dirs || []).join('、') || '八个方向') + '；下马源码里有一个拼写错误但不影响下马。骑马不能 <code>fly</code>，赶路时先下马再飞。</p>'],
          ],
          related: [['飞行与赶路', 'fly'], ['赚钱', 'money'], ['全部区域', 'list:rooms.html'], ['常见问题', 'faq']],
        };
      },
    },
    {
      slug: 'forge', title: '铸造与宝石：材料、打造和镶嵌强化',
      desc: '书剑江湖铸造与宝石指南：铸造材料与类型、9 档打造等级、18 种宝石、合成与镶嵌强化规则。',
      build(C) {
        const F = data.forge || {}, G = data.gem || {};
        const mats = F.mats || [], types = F.types || [], levels = F.levels || [], tiers = F.tiers || [];
        const gems = G.gems || [], combine = G.combine || [], imbue = G.imbue || [], enchase = G.enchase || [];
        return {
          intro: '铸造能做出自制装备，宝石能镶嵌到装备上强化属性。两套系统都有明确的材料、等级和成功率；单机版里材料来源主要靠商城、挖矿、掉落和商店。',
          sections: [
            ['铸造材料（' + mats.length + ' 种）', table(['材料', '属性', '元宝价'], mats.slice(0, 16).map((m) => '<tr><td>' + (data.items[m.file] ? C.aItem(m.file, m.name) : C.esc(m.name)) + '</td><td>' + C.esc(m.attrib || '') + '</td><td class="n">' + (m.yuanbao ? num(m.yuanbao) : '—') + '</td></tr>').join('')) +
              '<p class="muted">可打造的类型共 ' + types.length + ' 种；打造等级 ' + levels.length + ' 档、' + tiers.length + ' 种品质。想出好装备先攒高属性材料。</p>'],
            ['宝石与合成', ul([
              '宝石共 <b>' + gems.length + '</b> 种，分不同属性类型；每颗宝石有品级、价值和可镶嵌部位。',
              '低级宝石可以合成高级：' + (combine.length ? combine.slice(0, 4).map((c) => C.esc(typeof c === 'string' ? c : (c.name || c.key || JSON.stringify(c)))).join('；') : '按配方合成') + '。',
              '镶嵌（enchase）和强化（enhance）能把宝石属性加到装备上；强化有成功率和失败代价。',
              '完整规则和每种宝石的数值见交互版' + '<a href="' + C.inter('#/gem') + '">宝石</a>页与' + '<a href="' + C.inter('#/forge') + '">铸造</a>页（共 ' + ((F.search || []).length) + ' 个搜索点、' + Object.keys(F.gates || {}).length + ' 个门槛）。',
            ])],
            ['自制装备注意事项', ul([
              '自制装备有耐久 <code>consistence</code>，真死时每件 −20，扣到 0 就彻底损坏、自动脱下。',
              '开光（保存／召唤）要找张天师，但全库没有入口，属于没接上的功能。',
              '材料不够时别硬点：打造失败会消耗材料。',
            ])],
          ],
          related: [['装备与兵器适配', 'gear'], ['赚钱', 'money'], ['生活技能', 'life'], ['全部物品', 'list:items.html']],
        };
      },
    },
    {
      slug: 'skill-acquire', title: '62 门没有师父和秘籍的武功：获取方式逐条核对',
      desc: '对书剑江湖里没有常规教学和秘籍的 62 门武功逐条核对源码：哪些有剧情、物品、事件或同门请教途径，哪些只有师门随机传功，哪些没有玩家入口。',
      build(C) {
        const order = ['obtainable', 'quest', 'none'];
        const entries = Object.entries(SKILL_ACQUIRE);
        const cnt = Object.fromEntries(order.map((k) => [k, entries.filter(([, a]) => a.cat === k).length]));
        const byCat = (k) => entries.filter(([, a]) => a.cat === k).sort((a, b) => a[1].short.localeCompare(b[1].short, 'zh') || a[0].localeCompare(b[0]));
        const rowsOf = (k) => byCat(k).map(([id, a]) =>
          '<tr><td>' + C.aSkill(id) + '<br><span class="muted"><code>' + esc(id) + '</code></span></td>' +
          '<td>' + esc(a.short) + '</td>' +
          '<td>' + a.detail + '<br><span class="muted">依据：' + (a.files || []).map((f) => '<code>' + esc(f) + '</code>').join('、') + '</span></td></tr>').join('');
        const tbl = (k) => table(['武功', '核对结论', '方式与源码依据'], rowsOf(k));
        const tbl2 = (grp) => table(['武功', '核对结论', '方式与源码依据'], byCat('none').filter(([, a]) => (a.group || 'npc_only') === grp).map(([id, a]) =>
          '<tr><td>' + C.aSkill(id) + '<br><span class="muted"><code>' + esc(id) + '</code></span></td><td>' + esc(a.short) + '</td>' +
          '<td>' + a.detail + '<br><span class="muted">依据：' + (a.files || []).map((f) => '<code>' + esc(f) + '</code>').join('、') + '</span></td></tr>').join(''));
        return {
          intro: '这 62 门武功在源码里既没有会教的师父、也没有秘籍或任务后教学记录。逐门核对后的结论是：<b>' + cnt.obtainable + '</b> 门有明确的玩家获取途径，<b>' + cnt.quest + '</b> 门只靠师门任务约 0.01% 的随机传功，<b>' + cnt.none + '</b> 门在源码里没有玩家可用入口。下面按类别列出每一门的方式和依据。只统计正常玩法里的源码入口，不含单机版资源菜单（金手指）。',
          sections: [
            ['汇总', table(['类别', '门数', '说明'], [
              '<tr><td><b>可获取</b></td><td class="n">' + cnt.obtainable + '</td><td>通过奇遇剧情、九阴真经／武穆遗书／六脉神剑谱研读、北京客店事件请教、少林小院鲁班、武当同门请教、拱猪房、推演等方式获得；点武功名看逐条条件。</td></tr>',
              '<tr><td><b>仅师门随机传功</b></td><td class="n">' + cnt.quest + '</td><td><code>adm/daemons/questd.c</code> 的随机传功池：完成师门任务约 0.01% 把未学会的武功直接赋到 50 级，不能指定，不是稳定途径。</td></tr>',
              '<tr><td><b>无玩家入口</b></td><td class="n">' + cnt.none + '</td><td>只有 NPC 持有（且持有门派本版无收徒入口／持有者不放行请教／未放置在房间）、内部类型、未接通槽位或暂未发现任何赋值/追求入口。</td></tr>',
            ].join('')) + '<p class="muted">核对只基于当前版本的源码静态检查；动态创建、运行时赋值或尚未启用的分支仍可能存在，不能据此断言游戏里绝对不存在。</p>'],
            ['一、可获取（' + cnt.obtainable + ' 门）', tbl('obtainable')],
            ['二、仅师门任务随机传功（' + cnt.quest + ' 门）', tbl('quest')],
            ['三、无玩家入口（' + cnt.none + ' 门）', '<p class="muted">按原因分五类：' + Object.entries(ACQUIRE_NONE_GROUPS).map(([k, g]) => {
              const n = byCat('none').filter(([, a]) => (a.group || 'npc_only') === k).length;
              return '<b>' + esc(g.label) + '</b> ' + n + ' 门';
            }).join('；') + '。</p>' + Object.entries(ACQUIRE_NONE_GROUPS).map(([k, g]) => {
              const list = byCat('none').filter(([, a]) => (a.group || 'npc_only') === k);
              if (!list.length) return '';
              return '<h3>' + esc(g.label) + '（' + list.length + ' 门）</h3><p class="muted">' + esc(g.desc) + '</p>' +
                tbl2(k);
            }).join('')],
          ],
          related: [['侠客岛与太玄功', 'xiakedao'], ['秘籍与读书', 'books'], ['屠龙刀与倚天剑', 'tulong'], ['全部武功', 'list:skills.html']],
        };
      },
    },
    {
      slug: 'room-entry', title: '地图路线没覆盖的 ' + roomEntryTotal + ' 间房：入口逐条核对',
      desc: '书剑江湖地图与路线缺口核对总览：' + roomEntryTotal + ' 间没有 go 路线的房间按入口类型汇总，并分发到条件门、活动副本、船渡特殊入口和无静态入口四个分类页。',
      build(C) {
        const summaryRows = RE_CATS.map((k) => {
          const gs = RE_GROUPS.filter((g) => g.cat === k);
          const page = RE_PAGES.find((p) => p.cats.includes(k));
          return '<tr><td><b>' + esc(ROOM_ENTRY_CAT[k] || k) + '</b></td><td class="n">' + RE_COUNT[k] + '</td><td>' +
            gs.map((g) => esc(g.label) + ' ' + g.count).join('；') + '</td><td>' + (page ? C.guide(page.slug, '看 ' + page.tag) : '') + '</td></tr>';
        }).join('');
        const pageCards = '<div class="cards">' + RE_PAGES.map((p) => '<a class="card" href="' + p.slug + '.html"><b>' + esc(p.tag) + '（' + p.count + ' 间）</b><span>' +
          esc(p.cats.map((c) => ROOM_ENTRY_CAT[c]).join('、')) + '——点进去逐间看入口方式、条件和源码依据</span></a>').join('') + '</div>';
        return {
          intro: '路线规划只按「从飞行点用普通出口和公开动作能走到」推导，所以全库 3354 间里有 <b>' + RE_ENTRIES.length + '</b> 间没有 go 路线。实际核对后：<b>' + RE_COUNT.clue + '</b> 间有源码条件门/暗门或动作线索，<b>' + (RE_COUNT.event + RE_COUNT.instance + RE_COUNT.transport + RE_COUNT.special + RE_COUNT.system) + '</b> 间有活动、副本、船渡、死亡、出生等特殊入口，<b>' + RE_COUNT.none + '</b> 间没有找到静态入口（旧场景残留、入口被注释或占位文件）。',
          sections: [
            ['总览', table(['类别', '房间数', '分组', '详细页'], summaryRows) +
              '<p class="muted">没有 go 路线不等于一定进不去；条件门、定时活动、NPC/道具送入和动态生成都要单独核对。逐间清单已拆到下面四篇分类页，避免单页过长；每间房自己的页面也会显示「入口核对」和路线规划里的特殊步骤。</p>'],
            ['分类逐间清单', pageCards],
            ['怎么读', ul([
              '条件门与动线线索：源码里有暗门、推门、敲墙、门派限制或特殊动作；入口通常从相邻房间触发。',
              '活动与副本：门派竞技、屠人赛、副本和事件按固定时间/道具/守护进程进入，不在普通地图路上。',
              '船渡与特殊入口：上船、渡船、沙漠随机移动、攀爬、阵法和死亡/出生/处罚等系统流程。',
              '无静态入口：源码里有房间但找不到正常入口，多为旧版本残留、入口被注释、占位文件或管理员场景；这里只归档说明，不保证游戏里能进。',
            ])],
          ],
          related: [['地图与出行', 'fly'], ['侠客岛与太玄功', 'xiakedao'], ['副本', 'fuben'], ['PK 与竞技', 'pvp'], ['死亡、通缉与惩罚', 'death'], ['未接通内容库', 'unconnected'], ['全部地点', 'list:rooms.html']],
        };
      },
    },
    ...RE_PAGES.map((page) => ({
      slug: page.slug,
      title: '地图未覆盖房间入口（' + page.tag + '）：' + page.count + ' 间',
      desc: '书剑江湖地图与路线缺口分类清单（' + page.tag + '）：' + page.cats.map((c) => ROOM_ENTRY_CAT[c]).join('、') + '，逐间列出进入方式、条件和源码依据。',
      build(C) {
        const groupsHere = RE_GROUPS.filter((g) => page.cats.includes(g.cat) && RE_BY_GROUP.has(g.id));
        const summary = table(['入口分组', '房间数', '入口简述'], groupsHere.map((g) => '<tr><td><b>' + esc(g.label) + '</b><br><span class="muted">' + esc(ROOM_ENTRY_CAT[g.cat] || g.cat) + '</span></td><td class="n">' + g.count + '</td><td>' + esc(g.short) + '</td></tr>').join(''));
        const sections = [['本页分组', summary], ...page.cats.map((cat) => {
          return [ROOM_ENTRY_CAT[cat] + '（' + RE_COUNT[cat] + ' 间）', reGroupBlocks(C, [cat]) || '<p class="muted">没有。</p>'];
        }), ['分类导航与说明', '<p class="muted">这些房间没有普通 go 路线，不等于一定进不去：按每组说明的条件、动作或活动进入。完整总览见 ' + C.guide('room-entry', '入口核对总览') + '；每间房的详细入口也写在对应房间页的「入口核对」里。</p>']];
        return {
          intro: '这是「地图路线没覆盖的 ' + roomEntryTotal + ' 间房入口核对」的分类逐间清单：' + page.cats.map((c) => ROOM_ENTRY_CAT[c]).join('、') + '，共 <b>' + page.count + '</b> 间。每行给出房间、入口方式和分组说明；房间名点进去可看静态房间页的出口、怎么进来的和入口核对。',
          sections,
          related: [['入口核对总览', 'room-entry'], ...RE_PAGES.filter((x) => x.slug !== page.slug).map((x) => [x.tag, x.slug]), ['地图与出行', 'fly'], ['全部地点', 'list:rooms.html']],
        };
      },
    })),

    {
      slug: 'unconnected', title: '未接通内容库：零引用技能、人物、物品与无入口房间',
      desc: '书剑江湖未接通内容归档：' + RE_COUNT.none + ' 间无静态入口房间、23 门零引用武功、93 位零引用人物和 322 件零引用物品，按有无同名替代分类列出。',
      build(C) {
        const deadSkills = ((data.gap && data.gap.skills && data.gap.skills.dead) || []);
        const deadNpcs = ((data.gap && data.gap.npcs && data.gap.npcs.dead) || []);
        const deadItems = ((data.gap && data.gap.items && data.gap.items.dead) || []);
        const nAlts = (data.deadNpc && data.deadNpc.alts) || {}, iAlts = (data.deadReview && data.deadReview.alts) || {};
        const nNo = deadNpcs.filter((x) => !nAlts[x.f]).length, iNo = deadItems.filter((x) => !iAlts[x.f]).length;
        const noneRooms = RE_ENTRIES.filter(([, e]) => e.cat === 'none').sort((a, b) => a[0].localeCompare(b[0]));
        const roomRows = noneRooms.map(([f, e]) => '<tr><td>' + C.aRoom(f) + '<br><span class="muted"><code>' + esc(f) + '</code></span></td><td>' + esc(e.label) + '</td><td>' + esc(e.short) + '</td></tr>').join('');
        const skillRows = deadSkills.map((x) => '<tr><td>' + C.aSkill(x.id, x.name || x.id) + '<br><span class="muted"><code>' + esc(x.id) + '</code></span></td><td>' + esc(x.type || '') + '</td></tr>').join('');
        const DN = data.deadNotes || { npc: {}, item: {} };
        const npcRows = deadNpcs.slice().sort((a, b) => a.name.localeCompare(b.name, 'zh') || a.f.localeCompare(b.f)).map((x) => {
          const alts = nAlts[x.f] || [];
          return '<tr><td>' + C.aNpc(x.f, x.name) + '</td><td><code>' + esc(x.f) + '</code></td><td>' + (alts.length ? '有同名替代' : '无替代') + '</td><td>' + (alts.length ? alts.map((a) => C.aNpc(a)).join('、') : '<span class="muted">—</span>') + '</td><td class="muted">' + esc((DN.npc && DN.npc[x.f]) || '') + '</td></tr>';
        }).join('');
        const itemRows = deadItems.slice().sort((a, b) => a.name.localeCompare(b.name, 'zh') || a.f.localeCompare(b.f)).map((x) => {
          const alts = iAlts[x.f] || [];
          return '<tr><td>' + C.aItem(x.f, x.name) + '</td><td><code>' + esc(x.f) + '</code></td><td>' + (alts.length ? '有同名替代' : '无替代') + '</td><td>' + (alts.length ? alts.map((a) => C.aItem(a)).join('、') : '<span class="muted">—</span>') + '</td><td class="muted">' + esc((DN.item && DN.item[x.f]) || '') + '</td></tr>';
        }).join('');
        const deadBookNotes = data.deadBookNotes || {};
        const deadBooks = deadItems.filter((x) => deadBookNotes[x.f]);
        const deadBookRows = deadBooks.map((x) => '<tr><td>' + C.aItem(x.f, x.name) + '<br><span class="muted"><code>' + esc(x.f) + '</code></span></td><td>' + esc(deadBookNotes[x.f]) + '</td></tr>').join('');
        return {
          intro: '这里归档源码里确实有文件、但本版没有找到正常玩家入口的内容：无入口房间 ' + RE_COUNT.none + ' 间、零引用武功 ' + deadSkills.length + ' 门、零引用人物 ' + deadNpcs.length + ' 位（无同名替代 ' + nNo + ' 位）、零引用物品 ' + deadItems.length + ' 件（无同名替代 ' + iNo + ' 件）。它们和已经接通可玩的内容分开列出；零引用不等于绝对拿不到，动态拼接路径、任务临时创建或未公开入口仍可能存在，以源码和实测为准。',
          sections: [
            ['汇总', table(['类别', '数量', '说明', '相关页'], [
              '<tr><td><b>无入口房间</b></td><td class="n">' + RE_COUNT.none + '</td><td>旧场景、入口被注释、占位文件或错接出口</td><td>' + C.guide('room-entry-none', '入口核对：无静态入口') + ' · ' + C.guide('room-entry', '入口核对总览') + '</td></tr>',
              '<tr><td><b>零引用武功</b></td><td class="n">' + deadSkills.length + '</td><td>全库没有教学、秘籍、NPC 会、任务赋值或创建引用</td><td>' + C.arch('skills.html', '全部武功') + ' · ' + C.guide('skill-acquire', '62 门武功获取核对') + '</td></tr>',
              '<tr><td><b>零引用人物</b></td><td class="n">' + deadNpcs.length + '</td><td>无固定位置、无创建调用、无引用；其中 ' + nNo + ' 位没有同名替代</td><td>' + C.arch('npcs.html', '全部人物') + '</td></tr>',
              '<tr><td><b>零引用物品</b></td><td class="n">' + deadItems.length + '</td><td>无来源、无创建调用、无引用；其中 ' + iNo + ' 件没有同名替代</td><td>' + C.arch('items.html', '全部物品') + '</td></tr>',
            ].join('')) + '<p class="muted">同名替代只说明同名现役版本还能拿到，不代表旧文件有入口；零引用文件与替代并列见交互版「旧版对照」，功能级死代码见「没接上的功能」。</p>'],
            ['无入口房间（' + RE_COUNT.none + ' 间）', table(['房间', '分组', '核对结论'], roomRows)],
            ['零引用武功（' + deadSkills.length + ' 门）', table(['武功', '类型'], skillRows || '<tr><td colspan="2" class="muted">没有。</td></tr>')],
            ['零引用人物（' + deadNpcs.length + ' 位）', table(['人物', '文件', '替代', '同名现役版本', '为什么没接通'], npcRows || '<tr><td colspan="5" class="muted">没有。</td></tr>')],
            ['零引用秘籍核对（' + deadBooks.length + ' 本）', deadBookRows ? table(['秘籍', '核对结论与替代来源'], deadBookRows) : '<p class="muted">没有登记。</p>'],
            ['零引用物品（' + deadItems.length + ' 件）', table(['物品', '文件', '替代', '同名现役版本', '为什么没接通'], itemRows || '<tr><td colspan="5" class="muted">没有。</td></tr>')],
          ],
          related: [['入口核对总览', 'room-entry'], ['无静态入口房间', 'room-entry-none'], ['62 门武功获取核对', 'skill-acquire'], ['全部地点', 'list:rooms.html'], ['全部人物', 'list:npcs.html'], ['全部物品', 'list:items.html']],
        };
      },
    },
  ];
}
