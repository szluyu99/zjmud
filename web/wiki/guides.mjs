import { journeyGuides } from './journeys.mjs';
// 攻略文章（静态页）：从源码规则和游戏数据整理的指南，输出到 /wiki/guide/。
// 每篇都有独立 URL、Article 结构化数据、目录、相关条目和回交互百科的链接。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, absUrl, KIND, layout } from './static-shell.mjs';
import { buildMaps } from './static.mjs';
import { makeMoreGuides } from './guides-more.mjs';

const code = (s) => '<code>' + esc(s) + '</code>';
const table = (head, body) => '<div class="tw"><table><thead><tr>' + head.map((h) => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + body + '</tbody></table></div>';
const ul = (items) => '<ul>' + items.map((x) => '<li>' + x + '</li>').join('') + '</ul>';
const callout = (s) => '<div class="note">' + s + '</div>';

export function writeGuides(data, gameId, out, opts = {}) {
  fs.mkdirSync(path.join(out, 'wiki', 'guide'), { recursive: true });
  const { maps, pfmItems, pfmByKey, famKeys, regSlugs } = buildMaps(data);
  const made = data.made || '';
  const idxPath = 'guide/index.html';
  const entityPath = (kind, key) => 'p/' + gameId + '/' + KIND[kind].dir + '/' + maps[kind][key] + '.html';
  const listHref = (from, name) => path.posix.relative(path.posix.dirname(from), 'p/' + gameId + '/list/' + name);
  const ref = (kind, key) => kind === 'fam' ? 'p/' + gameId + '/fam/' + maps.fam[key] + '.html' : kind === 'room' ? 'p/' + gameId + '/room/' + maps.room[key] + '.html' : entityPath(kind, key);
  const makeCtx = (from) => {
    const rel = (to) => path.posix.relative(path.posix.dirname(from), to);
    const wik = (to) => '../'.repeat(from.split('/').length - 1) + to;
    const a = (kind, key, text) => {
      if (!maps[kind] || !maps[kind][key]) return esc(text || key);
      return '<a href="' + rel(entityPath(kind, key)) + '">' + esc(text || key) + '</a>';
    };
    return {
      from,
      esc,
      a,
      aSkill: (k, t) => a('skill', k, t || skillName(k)),
      aNpc: (k, t) => a('npc', k, t || npcName(k)),
      aItem: (k, t) => a('item', k, t || itemName(k)),
      aRoom: (k, t) => a('room', k, t || roomName(k)),
      aFam: (k, t) => a('fam', k, t || k),
      aPfm: (k, t) => a('pfm', k, t || (pfmByKey.get(k) && pfmByKey.get(k).pfm.name) || k),
      arch: (name, text) => '<a href="' + listHref(from, name) + '">' + esc(text) + '</a>',
      npcsList: (famName, text) => maps.fam[famName] ? '<a href="' + listHref(from, 'npcs-' + maps.fam[famName] + '.html') + '">' + esc(text) + '</a>' : esc(text),
      regList: (rk, text) => regSlugs[rk] ? '<a href="' + listHref(from, 'rooms-' + regSlugs[rk] + '.html') + '">' + esc(text) + '</a>' : esc(text),
      guide: (s, t) => '<a href="' + rel('guide/' + s + '.html') + '">' + esc(t) + '</a>',
      inter: (frag) => wik('?g=' + gameId + frag),
      rel, wik,
    };
  };
  const skillName = (k) => (data.skills[k] && data.skills[k].name) || k;
  const npcName = (k) => (data.npcs[k] && data.npcs[k].name) || k.split('/').pop();
  const itemName = (k) => (data.items[k] && data.items[k].name) || k.split('/').pop();
  const roomName = (k) => (data.rooms[k] && data.rooms[k].s) || k.split('/').pop();
  const regionOf = (f) => String(f || '').split('/')[2] || '';
  const itemKind = (i) => i.book ? '秘籍' : (i.wp || i.dmg) ? '武器' : (i.ap || i.arm != null) ? '防具' : i.food ? '食物' : i.material ? '材料' : '其他';
  const plainHtml = (h) => String(h || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

  const guides = [
    {
      slug: 'start', title: '第一天怎么走：新手开局的七步',
      desc: '从选出生地、读基本功秘籍、找师父、赚第一笔钱到武馆打杂：按源码整理的《书剑江湖》新手开局步骤。',
      build(C) {
        const city = '/d/city/kedian';
        const basics = Object.entries(data.skills).filter(([, s]) => /^基本/.test(s.name) && (s.books || []).length)
          .sort((a, b) => a[0].localeCompare(b[0])).slice(0, 10);
        const teachCity = Object.entries(data.npcs).filter(([, n]) => n.teach && n.at[0] && regionOf(n.at[0]) === 'city')
          .sort((a, b) => (a[1].exp || 0) - (b[1].exp || 0)).slice(0, 8);
        const shops = Object.entries(data.npcs).filter(([, n]) => n.sell && n.sell.length && n.at[0] && regionOf(n.at[0]) === 'city').slice(0, 6);
        return {
          intro: '这一篇把百科里和开局有关的东西，按「新手最先该干的几件事」排了一遍。数字和条件都来自源码与游戏数据。',
          sections: [
            ['一、先选出生地，认路', '<p>出生地是投胎时自己选的：选「扬州人氏」会落在 ' + C.aRoom(city) + ' 一带，其余出生点可以在' + C.inter('#/birth', '出生与投胎') + '页看。看路可以打开' + '<a href="' + C.inter('#/atlas/city') + '">扬州全景图</a>；点地图上的格子会给出从最近的飞行点过去的走法。</p>'],
            ['二、把基本功练起来', '<p>基本功夫可以拿书读，先把这几本读了（点书名看在哪拿、怎么读）：</p>' +
              table(['基本武功', '可读的秘籍'], basics.map(([k, s]) => '<tr><td>' + C.aSkill(k) + '</td><td>' + (s.books || []).slice(0, 3).map((b) => C.aItem(b)).join('、') + '</td></tr>').join('')) +
              '<p class="muted">读书前要先会' + code('literate') + '（识字），读法见' + C.guide('books', '秘籍与读书') + '。</p>'],
            ['三、找个师父', '<p>拜师命令是' + code('apprentice <id>') + '（也可以写' + code('bai <id>') + '）。站到能收徒的师父面前输入；师父不收会在话里说明条件。下面是扬州城里收徒的师父，按经验从低到高：</p>' +
              table(['师父', '经验', '收徒条件', '在哪'], teachCity.map(([k, n]) => {
                const req = ((n.rc && n.rc.req) || []).map((r) => r.t).filter(Boolean);
                return '<tr><td>' + C.aNpc(k) + '</td><td>' + (n.exp ? Number(n.exp).toLocaleString('en-US') : '') + '</td><td>' + (req.length ? esc(req.join('；')) : '没有额外条件') + '</td><td>' + (n.at[0] ? C.aRoom(n.at[0]) : '') + '</td></tr>';
              }).join('')) + '<p class="muted">更多门派和收徒条件见' + C.guide('fams-learn', '门派与拜师') + '。</p>'],
            ['四、赚点钱', '<p>扬州能卖东西的商人：</p>' +
              table(['商人', '卖什么', '在哪'], shops.map(([k, n]) => '<tr><td>' + C.aNpc(k) + '</td><td>' + esc(n.sell.slice(0, 4).map((g) => itemName(g)).join('、')) + '</td><td>' + (n.at[0] ? C.aRoom(n.at[0]) : '') + '</td></tr>').join('')) +
              '<p class="muted">能稳定换钱的路子和数字见' + C.guide('money', '赚钱') + '。</p>'],
            ['五、武馆打杂', '<p>武馆是新手攒第一笔经验的地方。脚本是：</p>' +
              '<ol><li>走到武馆大厅，对大师兄输入 ' + code('ask lu kun about 工作') + ' 接杂活。</li>' +
              '<li>' + code('ask wu kan about 工具') + ' 领工具，再 ' + code('wield <工具 id>') + ' 拿在手上。</li>' +
              '<li>去派给你的房间，反复做那一个动作（' + code('pi 柴') + '、' + code('tiao 水') + '…），直到说可以去覆命。</li>' +
              '<li>' + code('give wu kan <工具>') + ' 还工具，再 ' + code('ask lu kun about 覆命') + ' 结算。</li>' +
              '<li>' + code('score') + ' 看经验和钱，' + code('skills') + ' 看武功。</li></ol>' +
              '<p class="muted">经验超过 10,000 可以先跳过武馆，直接拜师。完整说明见' + C.inter('#/wuguan', '武馆打杂') + '。</p>'],
            ['六、想好练什么', '<p>先看' + C.arch('pfms.html', '全部绝招') + '挑一门想练的绝招，再看' + C.arch('skills.html', '全部武功') + '里它的学习顺序；每门功夫页都写着谁教得最高、哪本书能读上去。绝招条件的读法见' + C.guide('pfms', '绝招总览') + '。</p>'],
            ['七、别白跑、别吃亏', ul([
              '每天 <b>18:00</b> 系统会清掉背包第一层的特殊物品，见' + C.guide('clean-1800', '18:00 清包') + '。',
              '门推不开、路走不过去时，很多门要 ' + code('knock') + '、' + code('enter') + '、' + code('jump') + '、' + code('push') + ' 这类动作，不是普通方向。',
              '去别的城市最快是在室外输入 ' + code('fly <城市>') + '，见' + C.guide('fly', '飞行与赶路') + '。',
              '命令忘了就翻' + C.inter('#/quick', '常用命令卡') + '；被提示拦住就看' + C.inter('#/errors', '常见提示对照') + '。',
            ])],
          ],
          related: [['门派与拜师', 'fams-learn'], ['秘籍与读书', 'books'], ['赚钱', 'money'], ['绝招总览', 'pfms'], ['常见问题', 'faq']],
        };
      },
    },
    {
      slug: 'fams-learn', title: '门派与拜师：怎么入门、谁肯收徒',
      desc: '书剑江湖门派与拜师指南：拜师命令、收徒条件怎么看，以及各门派收徒人数和最容易拜的师父。',
      build(C) {
        const byFam = new Map();
        for (const [k, n] of Object.entries(data.npcs)) {
          if (!n.teach || !n.fam || !n.fam.n) continue;
          const fn = n.fam.n;
          if (!byFam.has(fn)) byFam.set(fn, []);
          byFam.get(fn).push([k, n]);
        }
        const rows = [...byFam.entries()].sort((a, b) => b[1].length - a[1].length).map(([fn, list]) => {
          const sorted = list.slice().sort((a, b) => (a[1].exp || 0) - (b[1].exp || 0));
          const low = sorted[0];
          const req = ((low[1].rc && low[1].rc.req) || []).map((r) => r.t).filter(Boolean);
          return '<tr><td>' + C.aFam(fn, fn) + '</td><td>' + C.npcsList(fn, list.length + ' 位') + '</td>' +
            '<td>' + C.aNpc(low[0]) + '</td><td>' + (req.length ? esc(req.join('；')) : '没有额外条件') + '</td>' +
            '<td>' + ((low[1].at || [])[0] ? C.aRoom(low[1].at[0]) : '') + '</td></tr>';
        }).join('');
        return {
          intro: '拜师入门、跟谁学什么武功，是开局最影响体验的一步。这里把源码里能读到「收徒」标记和条件的师父按门派排好，点进去能看到每个人的原话和能力。',
          sections: [
            ['怎么拜师', '<p>站到能收徒的师父面前输入 ' + code('apprentice <id>') + '（也可以写 ' + code('bai <id>') + '）。师父不收会在话里说明条件；收徒条件与「这门武功要多少级」是两回事。</p>' +
              '<ul><li>先看目标<a href="' + C.inter('#/npcs') + '">人物页</a>：能收徒的人有收徒标记，门派页有完整门槛。</li>' +
              '<li>拜师之后可以请教武功；会教到几级取决于每位师父，见武功详情页的「谁会教」。</li>' +
              '<li>想换门派的代价（判师、被旧门派派人追）见' + C.inter('#/school', '师徒') + '页。</li></ul>'],
            ['哪些门派有人收徒', '<p>资料里共有 ' + byFam.size + ' 个门派有明确收徒的师父。表里的「最好进的师父」取该门派经验最低的收徒者，条件照源码原文列出：</p>' +
              table(['门派', '收徒人数', '最好进的师父', '条件', '常在'], rows) +
              '<p class="muted">完整门派列表（包括没有人收徒的门派）见' + C.arch('fams.html', '门派一览') + '。</p>'],
            ['入门之后', ul([
              '跟师父做' + '<a href="' + C.inter('#/shimen') + '">师门任务</a>' + '拿经验、潜能和门派贡献（学成之后的主要成长线）。',
              '想比较哪家能教到更高、哪家内功加成更好，看' + C.inter('#/choose', '选门派') + '对比。',
              '门中人物和师承关系：' + C.arch('fams.html', '门派一览') + '、' + '<a href="' + C.inter('#/tree') + '">师承</a>和' + '<a href="' + C.inter('#/graph') + '">师承图</a>。',
            ])],
          ],
          related: [['第一天怎么走', 'start'], ['秘籍与读书', 'books'], ['绝招总览', 'pfms'], ['常见问题', 'faq']],
        };
      },
    },
    {
      slug: 'lonely-sword', title: '风清扬与独孤九剑：在哪找、怎么学、八式怎么解锁',
      desc: '独孤九剑的获取条件、风清扬的位置、六道门槛、八式问话与三个绝招的等级要求。',
      build(C) {
        const feng = '/kungfu/class/huashan/feng';
        const peak = '/d/huashan/luoyan';
        return {
          intro: '华山最高峰落雁峰上住着风清扬。他不收徒，但愿意把独孤九剑教给「天资够、心性也对」的人；学会之后还能逐式请教八个「破」字诀，让绝招在对应兵器面前威力翻倍。',
          sections: [
            ['在哪找风清扬', ul([
              C.aNpc(feng, '风清扬') + ' 只在 ' + C.aRoom(peak, '落雁峰') + '；峰顶 ' + code('northdown') + ' 回栈道。',
              '正式拜师一律被拒：他对任何人的 ' + code('attempt_apprentice') + ' 都说「我不收徒」。',
              '学剑走请教：' + code('xue feng lonely-sword <次数>') + '（' + code('xue') + ' 是 ' + code('learn') + ' 的别名）。',
              '房间动作「向风请教」实际是 ' + code('ask feng qingyang about 破剑式') + '，属于八式解锁，不是拜师。',
            ])],
            ['他肯不肯教：按顺序过六道门', table(['顺序', '条件', '结果'], [
              '<tr><td>1</td><td>性格是<b>阴险奸诈</b>或<b>心狠手辣</b></td><td>直接赶走，并记下这次问过</td></tr>',
              '<tr><td>2</td><td>正气 ' + code('shen < -1,000') + '</td><td>「邪魔外道」，赶走</td></tr>',
              '<tr><td>3</td><td>正气 ' + code('shen > 10,000') + '</td><td>「大侠你自己上路吧」，也赶走</td></tr>',
              '<tr><td>4</td><td>先天悟性 ' + code('int < 24') + '</td><td>「呆头鹅」，赶走</td></tr>',
              '<tr><td>5</td><td>' + code('int < 30') + '</td><td>「有点小聪明，还是差得远」，赶走</td></tr>',
              '<tr><td>6</td><td>基本剑法 ' + code('sword < 60') + '</td><td>嫌你对剑法理解太差；这条<b>不记仇</b>，练够还能再来</td></tr>',
            ].join('')) +
              '<p class="muted">' + code('int') + ' 在 30–33 之间只肯教基本剑法；' + code('int ≥ 34') + ' 才正式教独孤九剑（先传总诀式，再逐一分解八式）。</p>'],
            ['三个绝招', table(['绝招', '门槛', '做什么'], [
              '<tr><td>' + code('perform jue') + '<br>总诀式</td><td>独孤九剑 ≥ 20、拿剑、内力 ≥ 50、不在战斗、不在 ' + code('no_fight') + ' 房间</td><td>演练：扣 40–49 内力与 ' + code('random(20)+45−悟性') + '（最少 5）精神，涨基本剑法与独孤九剑</td></tr>',
              '<tr><td>' + code('perform po') + '<br>破兵式</td><td>独孤九剑 ≥ 50、拿剑、对手正在战斗</td><td>看对手当前兵器或空手招式决定「破什么」；命中后连攻 3–7 剑，还可能打掉对手兵器</td></tr>',
              '<tr><td>' + code('perform yi') + '<br>剑意</td><td>独孤九剑 ≥ 120、拿剑、内力 ≥ 200、' + code('sword') + ' 必须激发为 ' + code('lonely-sword') + '</td><td>伤害 ' + code('攻击力×2 + random(攻击力)') + '、60 创伤；没打中且对手 martial-cognize + 独孤九剑 > 150 时会被反制</td></tr>',
            ].join(''))],
            ['八式怎么解锁：问一次 10 点潜能，一半概率成功', '<p>' + code('ask feng qingyang about <式名>') + ' 要求已经会一点独孤九剑。每问一次扣 <b>10 点潜能</b>（' + code('learned_points') + '），' + code('random(2)') + ' 决定成败：失败只说「有了点心得」，潜能照扣；成功才把对应兵器类型写进 ' + code('can_perform/lonely-sword') + '。</p>' +
              table(['问的式名', '解锁的对手兵器／招式类型'], [
                ['破剑式', 'sword'], ['破刀式', 'blade'], ['破枪式', 'staff'], ['破鞭式', 'hammer、club、dagger'],
                ['破索式', 'whip'], ['破掌式', 'unarmed、finger、claw、strike、hand、cuff'], ['破箭式', 'throwing'], ['破气式', 'force'],
              ].map(([n, t]) => '<tr><td>' + esc(n) + '</td><td>' + code(t) + '</td></tr>').join('')) +
              '<p class="muted">解锁后 ' + code('perform po') + ' 遇到对应类型时攻击力翻倍。已经学过的类型再问，他会说「你不是已经用了么」。</p>'],
          ],
          related: [['全部武功', 'list:skills.html'], ['绝招总览', 'pfms'], ['侠客岛与太玄功', 'xiakedao'], ['第一天怎么走', 'start']],
        };
      },
    },
    {
      slug: 'xiakedao', title: '侠客岛怎么去：路线、屏风、石室与太玄功',
      desc: '侠客岛上岛路线、屏风捷径、二十四间石室 study wall 判定、识字的限制和太玄功学习条件。',
      build(C) {
        const beach = '/d/xiakedao/haitan', hall = '/d/xiakedao/dating', wall = '/d/xiakedao/shibi', inner = '/d/xiakedao/neiting';
        return {
          intro: '南海尽头有一座不设门槛的侠客岛：从佛山一路往南坐船就能上岛，岛上二十四间石室刻着《侠客行》诗句。最反常识的一点是——<b>识了字反而练不成太玄功</b>，必须保持 ' + code('literate 0') + ' 才能从石壁笔划里悟进去。',
          sections: [
            ['上岛：佛山南门一直往南，坐船 7 秒', ul([
              '陆路：佛山南门 ' + code('south') + ' → 平原小路 → 南海渔村 → 往西到渔港，' + code('enter boat') + ' 上船；等 7 秒到 ' + C.aRoom(beach, '海滩') + '。',
              '回程：在海滩再 ' + code('enter boat') + '，10 秒后回到渔港。上船没有经验、威望或令牌检查，源码里就是普通的房间动作。',
              '岛上：海滩 ' + code('south') + ' 进树林 1–8（东西出口都指回自己，只能南北走）→ 山门 → 山路 1–4 → 瀑布 ' + code('jump pubu') + '（轻功 ≥ 50 才跳得进去）→ 甬道 1→2→石洞 1 → 东面洞门 ' + code('enter') + ' 进迎宾馆。',
              '从迎宾馆往南：石洞 2 → 东 石洞 3 → 南 石洞 4 → 西 石洞 5 → 南进 ' + C.aRoom(hall, '大厅') + '。',
            ])],
            ['屏风捷径与一个只漏扣内力的拼写错误', ul([
              '大厅南面屏风可以 ' + code('push pingfeng') + '：<b>当前内力 ≥ 100</b> 时推开，临时打开往南的甬道；内力不够会把当前内力直接清零。',
              '甬道 3 往南是石门，' + code('enter') + ' 进 ' + C.aRoom(wall, '石壁') + '，再往西就是 ' + C.aRoom(inner, '内厅') + '；内厅 ' + code('enter') + ' 进第一座石洞，之后六座石洞串起二十四间石室。',
              '源码在推开屏风后调用 ' + code('me->deletet("neili", -100)') + '，全库没有 ' + code('deletet') + ' 这个函数。所以<b>这 100 点内力不会扣</b>；但后面的 ' + code('call_out("close", 5)') + ' 照常挂上，<b>5 秒后屏风自动合上</b>。',
            ])],
            ['二十四间石室：study wall 的判定', '<p>石室 1–24 共用同一段规则，命令是 ' + code('study wall') + '（' + code('think wall') + ' 同义）：</p>' + ul([
              '硬门槛：实战经验 ≥ <b>500,000</b>；潜能 − 已学 ≥ <b>10</b>；精、气都要 <b>大于 101</b>；不能正忙。',
              '每次先扣 <b>100 精、100 气</b>，自己忙 1 秒；只有真正悟进去时才再扣 <b>10 点潜能</b>。',
              '识字等级 <b>≥ 1 就完全不长</b>：1–99 级觉得是「前辈高人的秘籍」，100–199 级「大有寓意」，≥200 级只觉得诗写得好——都只耗精气和时间。',
              '只有 ' + code('literate 0') + ' 才进入参悟分支：' + code('random(10) > 2') + '（70%）成功，涨太玄功 ' + code('10 + random(悟性×5)') + '；否则「似有所悟，偏偏抓不住要领」。',
              '太玄功本身还要求：基本内功 ≥ 10、臂力 ≥ 25、悟性 ≥ 19、根骨 ≥ 25、身法 ≥ 25，并且仍然不许识字。',
            ])],
            ['太玄功能怎么用', ul([
              '可以激发到 ' + code('unarmed') + '、' + code('dodge') + '、' + code('parry') + '、' + code('force') + ' 四种用途。',
              '绝招「太玄劲」：太玄功 ≥ 120、基本内功 ≥ 200、内力 ≥ 150、空手，并且 ' + code('unarmed') + ' 已激发／准备为 ' + code('taixuan-gong') + '。消耗 120 内力，连打 6 下。',
            ])],
            ['悬崖、谷底与密道', ul([
              '望云台（山路 8 再 ' + code('southup') + '）的丛小草：' + code('take cao') + ' 要轻功 ≥ <b>150</b>，拿到「腐心草」没有属性或回复效果；轻功不到 150 去拿会摔到<b>谷底</b>，扣 50 气血＋50 创伤。',
              '瀑布边「跳下去」' + code('plump xuanya') + '：轻功 <b>&lt; 100 直接死亡</b>，≥100 落到<b>崖底</b>湖里。',
              '所有「推／拍／埋」开门的判定用的都是<b>当前内力</b>，失败会把当前内力直接清零；成功的开门都会在 5 秒后自动关闭。',
            ])],
          ],
          related: [['秘籍与读书', 'books'], ['全部区域', 'list:rooms.html'], ['奇遇与传说', 'myth'], ['常见问题', 'faq']],
        };
      },
    },
    {
      slug: 'clean-1800', title: '每天 18:00 清包：哪些东西会被系统收走',
      desc: '书剑江湖每天 18:00 守护进程 autonpc 清理的特殊物品名单、消息与规则。',
      build(C) {
        const cl = (data.myth || {}).clear || {};
        const items = cl.items || [];
        return {
          intro: '背包里的六脉神剑谱、九阴真经怎么突然没了？这不是被偷，也不是报错：守护进程 ' + code('autonpc') + ' 每天 <b>18:00</b> 会清理一批特殊物品。',
          sections: [
            ['什么时候、清什么', '<p>每天 <b>18:00</b>，源码 ' + code('adm/daemons/autonpc.c') + ' 的 ' + code('clear_special') + ' 会把 ' + items.length + ' 件特殊物品从玩家背包第一层删掉，并提示「' + esc(cl.message || '系统特殊物品刷新，你身上的X消失了！') + '」。</p>'],
            ['清理范围', '<p>' + esc(cl.scope || '只清直接放在某个玩家背包第一层的；放进箱子等容器、放在地上或 NPC 身上的都不动（放进别的玩家背包里也照样会被清）。') + '</p>'],
            ['完整名单（' + items.length + ' 件）', table(['物品', '源码路径'], items.map((f) => '<tr><td>' + C.aItem(f) + '</td><td><code>' + esc(f) + '</code></td></tr>').join(''))],
            ['怎么避免损失', ul([
              '提前读掉或当天用掉，尤其是秘籍：读法见' + C.guide('books', '秘籍与读书') + '。',
              '放进箱子等容器、放在地上或 NPC 身上不会被清；放进别的玩家背包也照样会被清。',
              '更多定时规则见' + C.guide('myth', '奇遇与传说') + '、' + C.inter('#/today', '今天能做什么') + '。',
            ])],
          ],
          related: [['秘籍与读书', 'books'], ['奇遇与传说', 'myth'], ['常见问题', 'faq']],
        };
      },
    },
    {
      slug: 'books', title: '秘籍与读书：全部秘籍能读到几级、要什么门槛',
      desc: '书剑江湖秘籍与读书规则：先学 literate、经验门槛、等级区间、耗神公式和全部 154 本秘籍清单。',
      build(C) {
        const books = Object.entries(data.items).filter(([, i]) => i.book && i.book.s).sort((a, b) => {
          const ba = a[1].book, bb = b[1].book;
          return skillName(ba.s).localeCompare(skillName(bb.s), 'zh') || ba.min - bb.min || ba.max - bb.max || a[1].name.localeCompare(b[1].name, 'zh');
        });
        const srcOf = (f, i) => {
          const bits = [];
          if ((i.sold || []).length) bits.push('卖：' + i.sold.slice(0, 2).map((x) => C.aNpc(x)).join('、') + (i.sold.length > 2 ? ' 等 ' + i.sold.length + ' 家' : ''));
          if ((i.carried || []).length) bits.push(C.aNpc(i.carried[0]) + ' 身上');
          if ((i.found || []).length) bits.push(C.aRoom(i.found[0]) + ' 地上');
          if ((i.drop || []).length) bits.push(C.aNpc(i.drop[0]) + ' 掉落');
          if (!bits.length && (i.orig || []).length) bits.push('源码提到，未识别固定来源');
          return bits.length ? bits.join('；') : '<span class="muted">资料里没有直接来源</span>';
        };
        return {
          intro: '全库 <b>' + books.length + '</b> 本带标准读书字段的秘籍，对应 ' + new Set(books.map(([, i]) => i.book.s)).size + ' 门武功；另有 3 本自己写读书命令的（葵花宝典、降龙十八掌秘笈、武穆遗书）和一本随机挑子剑法的六脉神剑谱。书不是读了就涨。',
          sections: [
            ['读书的硬条件', ul([
              '先会 ' + code('literate') + '（识字）：' + code('study') + ' 会先检查，没学过直接提示「先学点文化」。',
              '战斗中不能读；' + code('no_learn') + '／' + code('no_study') + ' 的房间也不能读。',
              '同一秒内第二次 ' + code('study') + ' 会被「你刚刚才读过书」挡回；要连着读就在命令里带次数。',
              '输入 ' + code('study 书 次数') + '，次数 1–9999；一次命令最多读 100 行，读完自动接着读。',
              '实战经验低于书里的 ' + code('skill/exp_required') + ' 时读不懂；书里还有 ' + code('skill/need') + ' 要求先会的功夫，差一点也不行。',
              '当前武功等级必须落在书里的 ' + code('min_skill') + '–' + code('max_skill') + ' 区间里；高于上限嫌太浅，低于下限领会不了。',
              '每行耗神 = ' + code('(skill/jing_cost × 20 + skill/difficulty − 当前悟性) ÷ 20') + '，结果低于 10 按 10 算。',
              '每行涨的熟练度 = ' + code('识字等级 ÷ 10 + 1') + '；识字越高，读同一本书涨得越快。',
            ])],
            ['全部秘籍（' + books.length + ' 本）', table(['秘籍', '武功', '可读等级', '门槛', '每行', '出处'], books.map(([f, i]) => {
              const bk = i.book;
              return '<tr><td>' + C.aItem(f) + '</td><td>' + C.aSkill(bk.s) + '</td><td>' + bk.min + ' → ' + bk.max + ' 级</td>' +
                '<td>' + (bk.exp ? '经验 ≥ ' + Number(bk.exp).toLocaleString('en-US') : '无经验门槛') + '</td>' +
                '<td>' + (bk.jing != null ? '耗神 ' + bk.jing + '、难度 ' + bk.diff : '难度 ' + (bk.diff != null ? bk.diff : '—')) + '</td>' +
                '<td>' + srcOf(f, i) + '</td></tr>';
            }).join(''))],
            ['注意事项', ul([
              '九阴真经（' + C.aItem('/d/tulong/obj/zhenjing') + '）源码里「梵文 ≥199 且太玄功 ≥199 才能读」的判断被整段注释掉了，不受梵文门槛限制；它同样在每天 18:00 的清理名单里，见' + C.guide('clean-1800', '18:00 清包') + '。',
              '六脉神剑谱读完会随机喂六门子剑法之一，且只有当前不在任何环境里时才从枯荣身上掉。',
            ])],
          ],
          related: [['18:00 清包', 'clean-1800'], ['全部武功', 'list:skills.html'], ['侠客岛与太玄功', 'xiakedao'], ['第一天怎么走', 'start']],
        };
      },
    },
    {
      slug: 'money', title: '赚钱：单机版能稳定换到钱的路子',
      desc: '书剑江湖赚钱指南：卖店、在线奖励、给 NPC 擦鞋、护镖、钓鱼、野外搜索和矿山运货的源码数值。',
      build(C) {
        return {
          intro: '浏览器单机版里没有别的玩家，寄售和拍卖没有人接盘，所以能稳定换到钱的只有少数几条路。下面按「现在就能做」到「要本钱」排，数字都从源码读出来。',
          sections: [
            ['能稳定换钱的', table(['路子', '门槛', '大概收入', '注意'], [
              '<tr><td><b>卖东西给商店</b> ' + code('sellob') + '</td><td>物品能卖</td><td>按价值的 <b>50%</b>，最低 2 文；有耐久的按剩耐折算</td><td>钱、活物、标了不卖的、吃剩的东西不收</td></tr>',
              '<tr><td><b>在线奖励</b> ' + code('getreward -online') + '</td><td>累计在线满 30 分钟</td><td>铜钱 = 秒数，经验同样多、潜能一半；最多按 12 小时算，约 <b>43,200 文</b></td><td>领完在线时长清零，重新攒</td></tr>',
              '<tr><td><b>给 NPC 擦鞋</b> ' + code('swab') + '</td><td>刷子 200 文、鞋油 90 文（10 次）</td><td>每人 30–59 文；经验 &lt;10 万时另给 10–14 经验</td><td>同一个 NPC 240 秒一次，掉 10 威望</td></tr>',
              '<tr><td><b>护镖</b></td><td>500,000 经验、存款 1,000,000 文、2–4 人</td><td>押金 50 两黄金，成功退押金再补 5 两（约 <b>50,000 文</b>）</td><td>一天 5 次；失败押金赔掉</td></tr>',
              '<tr><td><b>钓鱼卖店</b></td><td>钓竿、鱼饵</td><td>按鱼的标价卖店给半价</td><td>钓鱼流程见' + C.inter('#/life', '生活技能') + '</td></tr>',
              '<tr><td><b>野外搜索</b> ' + code('search') + '</td><td>人在户外；每轮扣 25 气血 + 25 精神</td><td>低阅历常翻到铜钱、银子、金疮药；一次最多 7 轮，单轮命中约 <b>7%–28.5%</b></td><td>同房间搜过会越来越难；阅历过 1 万后搜不到钱</td></tr>',
              '<tr><td><b>矿山运货</b> ' + code('ask 监工 about 运货') + '</td><td>阅历 1,000；经验 5 万（关外 3 万）</td><td>按 <b>数量 × 10 文</b>，另给经验、潜能和阅历</td><td>车要自己赶到长安工部；丢货要赔</td></tr>',
            ].join(''))],
            ['不算收入、但值得知道的', ul([
              '屠人赛给的是积分，能换丹药，不直接给钱。',
              '师门任务给经验、潜能和门派贡献，不给钱。',
              '赌场押大小赢面只有 <b>105 / 216</b>，庄家抽水，是负期望。',
              '寄售与拍卖要有人买才成交；单机版只有你一个人，挂上去也没人接。',
              '当铺源码里是坏的，没有老板也没有典当动作，别去。',
            ])],
            ['存钱与花钱', '<p>到城里钱庄找老板：存钱 ' + code('cun <金额>') + '、取钱 ' + code('qu <金额>') + '，另有 ' + code('check') + ' 查余额、' + code('duihuan') + ' 换零钱；身上现金不算存款。押镖要押金、死亡要赔经验、修理要材料费、买药和干粮要现钱。</p>'],
          ],
          related: [['第一天怎么走', 'start'], ['常见问题', 'faq'], ['物品列表', 'list:items.html']],
        };
      },
    },
    {
      slug: 'fly', title: '飞行与赶路：fly 指令的 45 个落脚点',
      desc: '书剑江湖 fly 飞行指令的限制、耗时与全部 45 个落脚点，以及 flyon 御剑飞行的现状。',
      build(C) {
        const points = (data.fly || []).slice().sort((a, b) => String(a.key).localeCompare(String(b.key)));
        return {
          intro: code('fly <城市>') + ' 是这一版最常用的赶路方式：在室外吹声口哨招来白雕，<b>6 秒</b>后落到目标城市的入口；有 VIP 只要 <b>2 秒</b>。它<b>不看御剑术等级</b>，也不需要任何道具。',
          sections: [
            ['fly 的限制', ul([
              '必须在<b>室外</b>房间（' + code('outdoors') + '）；在房间里会被回「在房间里不能乱跑」。房间带 ' + code('no_magic') + ' 或 ' + code('no_fly') + ' 也不行。',
              '不能忙（' + code('is_busy()') + '）、不能有 ' + code('doing') + '、不能战斗中、不能正躺着、不能在牢里。',
              '负重超过上限、或负重值异常都不能动。',
              '已经在飞行中时不能再飞；飞行期间自动任务和自动师门也会暂停。',
              '落到的是城市入口，不是任意房间；到地方后用' + C.inter('#/route', '路线规划') + '继续走。',
            ])],
            ['全部落脚点（' + points.length + ' 个）', table(['指令', '落脚点'], points.map((p) => '<tr><td>' + code('fly ' + p.key) + '</td><td>' + C.aRoom(p.room) + '</td></tr>').join(''))],
            ['御剑术与 flyon', ul([
              code('flyon <飞剑>') + ' 要求御剑术（' + code('fly') + ' 技能）<b>≥100 级</b>，身上拿着那件东西，并且它带 ' + code('item_owner()') + '、' + code('apply_damage()') + ' 且 ' + code('weapon_level() ≥9') + '；不能忙、不能战斗。',
              '成功后只做三件事：说一句踏上飞剑、给剑挂标记、给人物挂 ' + code('is_flying') + '。源码里没有别的地方读这两个标记，也没找到位移代码——<b>御剑飞行是半成品</b>，真正赶路仍然是 ' + code('fly') + '。',
              '御剑术可以在 ' + C.aNpc('/clone/npc/learn_fly', '云游仙人') + ' 处学：先 ' + code('give') + ' 二十两白银换 ' + code('mark/御剑术') + '，再 ' + code('learn 云游仙人 fly') + '。',
            ])],
          ],
          related: [['第一天怎么走', 'start'], ['全部区域', 'list:rooms.html'], ['常见问题', 'faq']],
        };
      },
    },
    {
      slug: 'pfms', title: '绝招总览：perform 与 exert 怎么读条件',
      desc: '书剑江湖绝招索引：绝招总数、按武功分布、使用条件字段含义与全部绝招入口。',
      build(C) {
        const bySkill = new Map();
        for (const it of pfmItems) { if (!bySkill.has(it.skillId)) bySkill.set(it.skillId, []); bySkill.get(it.skillId).push(it); }
        const top = [...bySkill.entries()].sort((a, b) => b[1].length - a[1].length || skillName(a[0]).localeCompare(skillName(b[0]), 'zh')).slice(0, 20);
        const ex = pfmByKey.get('huashan-sword/feilong');
        return {
          intro: '武功文件里的绝招（' + code('pfm') + '）是从源码抽出来的：一共 <b>' + pfmItems.length + '</b> 个，分布在 ' + bySkill.size + ' 门武功里。每个绝招的静态页都列出所属武功、方式、条件、内力消耗和忙时。',
          sections: [
            ['读条件', '<p>条件（' + code('req') + '）照源码原文列，常见写法有「华山剑法 ≥ 150」「基本内功（有效） ≥ 150」「内力 ≥ 400」「手里要拿基本剑法类兵器」。方式（' + code('k') + '）区分 ' + code('perform') + ' 攻击型绝招和 ' + code('exert') + ' 运功型：</p>' +
              (ex ? '<p>例：' + C.aSkill('huashan-sword', '华山剑法') + ' 的 ' + C.aPfm(ex.key, ex.pfm.name) + '（' + esc(ex.pfm.k || '') + '）条件为 ' + esc((ex.pfm.req || []).join('；')) + '，内力消耗 ' + (ex.pfm.neili != null ? ex.pfm.neili : '—') + '、忙时 ' + (ex.pfm.busy != null ? ex.pfm.busy : '—') + '。</p>' : '') +
              '<p class="muted">能否使用还取决于激发栏位、兵器和门派限制；完整条件以各武功页与游戏内为准。</p>'],
            ['绝招最多的武功（前 20）', table(['武功', '绝招数', '绝招'], top.map(([sid, list]) =>
              '<tr><td>' + C.aSkill(sid) + '</td><td>' + list.length + '</td><td>' + list.map((it) => C.aPfm(it.key, it.pfm.name)).join('、') + '</td></tr>').join(''))],
            ['怎么用', ul([
              '先到武功页看这门功夫能激发到哪些栏位，以及绝招条件里的技能等级、内力和兵器要求。',
              '全部绝招按武功分组列在' + C.arch('pfms.html', '全部绝招') + '；也可以从' + C.arch('skills.html', '全部武功') + '进入各门武功。',
              '更完整的' + C.inter('#/pfm', '绝招索引') + '、' + C.inter('#/effects', '效果总表') + '和触发来源见' + C.inter('#/unlock', '绝招解锁') + '。',
            ])],
          ],
          related: [['全部绝招', 'list:pfms.html'], ['全部武功', 'list:skills.html'], ['第一天怎么走', 'start'], ['风清扬与独孤九剑', 'lonely-sword']],
        };
      },
    },
    {
      slug: 'myth', title: '奇遇与传说：按时间发生的事件、挑战者与飞贼',
      desc: '书剑江湖奇遇指南：定时奇遇、传说故事、挑战者、飞贼和每天 18:00 清理的源码规则。',
      build(C) {
        const M = data.myth || {};
        const ev = M.events || [], stories = M.stories || [], ch = M.challenge || {}, th = M.thief || {};
        const gainText = (gs) => (gs || []).map((g) => g.n || itemName(g.v || g.v) || '').filter(Boolean).slice(0, 2).join('、');
        const cl = M.clear || {};
        return {
          intro: '除了固定任务，书剑江湖里还有按钟点发生的奇遇、传说故事、整点挑战者和随机飞贼。下面是源码里能核实的规则。',
          sections: [
            ['按钟点发生的奇遇（' + ev.length + ' 个）', table(['奇遇', '时间', '地点', '可能结果'], ev.map((e) =>
              '<tr><td>' + esc(e.name) + '</td><td>' + esc(e.when || '') + '</td><td>' + (e.room ? C.aRoom(e.room) : '') + '</td><td>' +
                esc((e.tiers || []).map((t) => (t.title || '') + (t.odds ? ' ' + t.odds : '') + (gainText(t.gain) ? '（' + gainText(t.gain) + '）' : '')).join('；')) + '</td></tr>').join(''))],
            ['传说故事（' + stories.length + ' 个）', '<p>这些是源码里的短剧情，触发后会按台词走一遍并给出奖励或知会全服。交互版有完整台词。</p>' +
              table(['传说', '奖励'], stories.slice(0, 30).map((s) => '<tr><td>' + esc(s.name) + '</td><td>' + esc(gainText(s.gifts) || '—') + '</td></tr>').join(''))],
            ['挑战者与飞贼', ul([
              (ch.when ? '<b>挑战者</b>：' + esc(ch.when) + '，在 ' + (ch.where || []).map((f) => C.aRoom(f)).join('、') + '，输入 ' + code(ch.cmd || 'accept') + ' 应战。' + esc(ch.level || '') + ' ' + esc(ch.reward || '') : ''),
              (th.when ? '<b>飞贼</b>：' + esc(th.when) + '，' + esc(th.where || '') + '；' + esc(th.life || '') + '；' + esc(th.drop || '') : ''),
            ])],
            ['每天 18:00 的特殊物品清理', '<p>守护进程 ' + code('autonpc') + ' 每天 <b>18:00</b> 清掉背包第一层的 ' + ((cl.items || []).length) + ' 件特殊物品，提示「' + esc(cl.message || '系统特殊物品刷新，你身上的X消失了！') + '」。完整名单和避免方法和见' + C.guide('clean-1800', '18:00 清包') + '。</p>'],
          ],
          related: [['18:00 清包', 'clean-1800'], ['秘籍与读书', 'books'], ['常见问题', 'faq']],
        };
      },
    },
    {
      slug: 'faq', title: '常见问题：新手最容易误会的十几件事',
      desc: '书剑江湖常见问题速查：清包、拜师、内力、读书、死亡、飞行、存钱和几个开关。',
      build(C) {
        const qa = [
          ['第一次进游戏该干什么？', '先去武馆打杂攒第一笔钱和经验，再按成长路线换阶段；步骤见' + C.guide('start', '第一天怎么走') + '。'],
          ['背包里的六脉神剑谱、九阴真经怎么突然没了？', '守护进程 ' + code('autonpc') + ' 每天 <b>18:00</b> 清理 ' + (((data.myth || {}).clear || {}).items || []).length + ' 件特殊物品：直接放在背包第一层的会被删掉；放进箱子等容器、放在地上或 NPC 身上的不动（放进别的玩家背包也照样会被清）。完整名单见' + C.guide('clean-1800', '18:00 清包') + '。'],
          ['怎么拜师、入门派？', '站到能收徒的师父面前输入 ' + code('apprentice <id>') + '（也可以写 ' + code('bai <id>') + '）；师父不收会在话里说明条件，见' + C.guide('fams-learn', '门派与拜师') + '。'],
          ['去别的城市怎么最快？', '在室外输入 ' + code('fly <城市>') + ' 招白雕，6 秒落地，VIP 2 秒；' + ((data.fly || []).length) + ' 个落脚点与限制见' + C.guide('fly', '飞行与赶路') + '。'],
          ['怎么涨内力上限？', '基本内功学到 10 级并 ' + code('enable force') + ' 一门内功，在能打坐的房间 ' + code('dazuo') + '；当前内力练到上限的 2 倍转成上限 +1，中断会浪费这一轮。'],
          ['读书前要先会什么？', '任何书都要求先会 ' + code('literate') + '（读书写字），找能教的师父请教到 1 级以上；识字越高每行涨得越快。'],
          ['潜能怎么变成武功？', '三条路：请教师父、读秘籍、自己练。'],
        ];
        const qa2 = [
          ['钱怎么存、怎么取？', '到城里钱庄找老板：存钱用 ' + code('cun <金额>') + '、取钱用 ' + code('qu <金额>') + '，另有 ' + code('check') + ' 查余额、' + code('duihuan') + ' 换零钱；身上现金不算存款。'],
          ['门推不开、路走不过去？', '很多门要 ' + code('knock') + '、' + code('enter') + '、' + code('jump') + '、' + code('push') + ' 这类动作，不是普通方向。'],
          ['侠客岛推开屏风怎么没扣内力？', code('deletet') + ' 是拼写错误，100 点内力确实没扣；但后面的 5 秒自动关门照常执行，门会合上。见' + C.guide('xiakedao', '侠客岛怎么去') + '。'],
          ['为什么 ' + code('set auto_say NO') + ' 没关掉？', '开关类只看这个值存不存在／非零，字符串 ' + code('"NO"') + ' 仍算开。要用 ' + code('unset auto_say') + '。'],
          ['称号、绰号能写多长？', '称号 30 个字、绰号 10 个字，都按<b>字符</b>算（一个汉字算 1 个），不是字节。'],
          ['拍卖行到底能不能用？', '能。源码里 ' + code('canpaimai') + ' 的检查被注释掉了，拍卖是开着的；单机版只有你一个人，挂上去没人接盘。'],
          ['商城什么时候打折？', '每年 <b>1 月 1–3 日</b>，不是每月；分类列表本身不套折扣。'],
          ['每日签到为什么第 7 天起只有 80%？', '连签天数到 6 就压回 6，再 +1 后停在第 7 天，所以第 7 天起固定 80%。'],
        ];
        const qaTable = (items) => table(['问题', '一句话答案'], items.map(([q, a]) => '<tr><td><b>' + q + '</b></td><td>' + a + '</td></tr>').join(''));
        return {
          intro: '把最容易误会、最常被问到的几件事压成一句话。答案都以源码与本机实测为准；和旧攻略冲突时，以这里和交互版链接页为准。',
          sections: [['入门、武功与修炼', qaTable(qa)], ['物品、钱与几个开关', qaTable(qa2)]],
          related: [['第一天怎么走', 'start'], ['门派与拜师', 'fams-learn'], ['秘籍与读书', 'books'], ['赚钱', 'money'], ['18:00 清包', 'clean-1800']],
        };
      },
    },
  ];
  guides.push(...makeMoreGuides({ data, code, table, ul, callout, esc, skillName, npcName, itemName, roomName, regionOf }));

  const urls = [];
  guides.push(...journeyGuides(data));
  const list = [];
  const meta = [];
  const searchDocs = [];
  for (const g of guides) {
    const p = 'guide/' + g.slug + '.html';
    const C = makeCtx(p);
    const built = g.build(C);
    const sections = built.sections;
    const toc = sections.length >= 2 ? '<nav class="toc" aria-label="目录"><b>本文目录</b><ul>' +
      sections.map(([t], i) => '<li><a href="#s' + i + '">' + esc(t) + '</a></li>').join('') + '</ul></nav>' : '';
    const body = '<article class="article"><h1>' + esc(g.title) + '</h1><p class="lead">' + esc(g.desc) + '</p>' + toc +
      (g.slug.startsWith('path-') ? '<p><a data-interactive href="' + C.inter('#/journey/' + g.slug.slice(5)) + '">在交互百科里打开分步攻略</a></p>' : '') +
      '<p>' + built.intro + '</p>' +
      sections.map(([t, h], i) => '<h2 id="s' + i + '"' + (i < built.stageCount ? ' data-stage-key="' + i + '"' : '') + '>' + esc(t) + '</h2>' + h).join('') +
      (built.related && built.related.length ? '<h2>相关条目</h2><p class="linklist">' + built.related.map(([label, t]) => t.startsWith('list:') ? C.arch(t.slice(5), label) : C.guide(t, label)).join(' ') + '</p>' : '') +
      '<p class="go"><a class="btn" href="' + C.rel('p/' + gameId + '/index.html') + '">回资料总目录 →</a></p></article>';
    const ld = {
      '@context': 'https://schema.org', '@type': 'Article',
      headline: g.title, description: g.desc, url: absUrl(p),
      datePublished: String(made).slice(0, 10), dateModified: String(made).slice(0, 10), inLanguage: 'zh-CN',
      author: { '@type': 'Organization', name: '书剑江湖百科' },
      publisher: { '@type': 'Organization', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
      mainEntityOfPage: { '@type': 'WebPage', '@id': absUrl(p) },
      isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
    };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: g.title, desc: g.desc, made, ogType: 'article', published: String(made).slice(0, 10), updated: String(made).slice(0, 10),
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '攻略', to: idxPath }, { name: g.title }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    list.push(g);
    meta.push({ slug: g.slug, title: g.title, desc: g.desc });
    const secDocs = [{ id: '', title: '简介', text: plainHtml(built.intro) }];
    sections.forEach(([t, h], i) => secDocs.push({ id: 's' + i, title: t, text: plainHtml(h) }));
    searchDocs.push({ slug: g.slug, title: g.title, desc: g.desc, sections: secDocs.filter((x) => x.text) });
  }
  // 攻略索引
  {
    const p = idxPath;
    const C = makeCtx(p);
    const body = '<h1>攻略与指南</h1><p class="lead">从源码规则和游戏数据整理的静态指南，按主题读完就能上手；每篇都能点进具体的武功、人物、物品和地点页。</p>' +
      '<div class="cards">' + list.map((g) => '<a class="card" href="' + C.rel('guide/' + g.slug + '.html') + '"><b>' + esc(g.title) + '</b><span>' + esc(g.desc) + '</span></a>').join('') + '</div>' +
      '<p class="muted">全部实体页从' + C.arch('index.html', '分类归档') + '或<a href="' + C.rel('p/' + gameId + '/index.html') + '">资料总目录</a>进入。</p>';
    const ld = {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: '攻略与指南 · 书剑江湖百科',
      description: '书剑江湖百科攻略指南索引。', url: absUrl(p),
      isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
    };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: '攻略与指南', desc: '书剑江湖攻略与指南索引：新手开局、拜师、独孤九剑、侠客岛、秘籍、赚钱等。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '攻略与指南' }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
  }
  return { urls, meta, searchDocs };
}
