// 关键步骤按游戏脚本整理，等级、师父、绝招详情仍从当次导出读取。
export const journeys = {
  'lonely-sword': {
    title: '独孤九剑', guide: 'lonely-sword', steps: [
      ['先看性格和正气', '阴险奸诈、心狠手辣会被拒绝。正气需在 −1000 到 10000 之间。别急着试错，风清扬会记住部分失败的请求。'],
      ['备剑上华山', '先天悟性至少 34，基本剑法至少 60。悟性 30–33 即使过了前几关也只能请教基本剑法。', '/d/huashan/luoyan'],
      ['向风清扬请教', '他不收徒。持剑请教，继续提升时基本剑法不能落后。', '/d/huashan/luoyan', 'xue feng lonely-sword 1'],
      ['练总诀式', '九剑 20 级起，手持剑、内力至少 50，在允许战斗的地点脱离战斗后演练。', '', 'perform jue'],
      ['按对手解锁破式', '破剑、破刀、破枪、破鞭、破索、破掌、破箭、破气分别请教。每次备好 10 潜能，只有心得提示时还没学成。', '/d/huashan/luoyan', 'ask feng qingyang about 破剑式'],
    ],
  },
  'six-finger': {
    title: '六脉神剑', guide: 'books', steps: [
      ['找枯荣与剑谱', '天龙寺枯荣倒下时，原谱尚未落入任何环境才会掉落。注意每天 18 点的背包清理。', '/kungfu/class/tianlongsi/kurong'],
      ['研读六脉神剑谱', '经验至少 50 万，基本内功 240，每次耗神 100。每次随机选一门，重复抽到已满级的剑法不代表其他五门练完了。', '', 'study sixfinger book'],
      ['核对六剑', '少商、商阳、中冲、关冲、少泽、少冲都要达到 120 级。', '', 'skills'],
      ['准备演练', '悟性 32、根骨 26、内力上限 3000。识字、密宗心法、禅宗心法各至少 200。另把基本指法练到 120。'],
      ['决定是否合成', '成功后会删除六门子剑法，以平均等级合成六脉神剑。演练有随机失败判定，确认接受这个结果后再输入。', '', 'yanlian six-finger'],
    ],
  },
  'dragon-strike': {
    title: '降龙十八掌', guide: 'tulong', steps: [
      ['先打基础', '有效内功 150、基本掌法 30、膂力 31、根骨 24、内力上限 1500。之后基本掌法不能低于降龙十八掌。'],
      ['师承路线', '向洪七公讨教需获传授许可或达到丐帮九袋长老，正气至少 −1000。他会先把不足 10 级的十八路掌法补到 10 级，再由你融会贯通。', '/kungfu/class/gaibang/hong'],
      ['秘籍路线（与拜师二选一）', '从刀剑对砍取得降龙十八掌秘笈。另需识字、经验 10 万和基本内功 150。对砍会销毁两把神兵。', '', 'du miji'],
      ['练成后检查激发', '对照下方招式门槛。例如雷霆一击要有效内功 250、降龙十八掌 170、当前内力 500。'],
    ],
  },
  'jiuyang-shengong': {
    title: '九阳神功', guide: 'train', steps: [
      ['核对资质', '基本内功 100、先天悟性 25、根骨 29。无性角色超过 49 级会遇到额外限制。'],
      ['藏经阁奇遇', '九阳奇遇从尚未学会、未领过本次奇遇、实战经验达到 10 万且不足 150 万的合格角色中选人。带标记者优先，后备名单随机抽取。获选并触发结局会授至 50 级并赠经书。'],
      ['达到 30 级后可读经', '九阳真经要求经验 10 万，每次耗神 120，书中上限 180 级。先用 inventory 确认拿到的是九阳真经。', '', 'study jiuyang zhenjing'],
      ['选择运功方向', '疗伤与战气、护体分开查。遇到内功不兼容时先看当前激发，避免误用 abandon。', '', 'enable'],
    ],
  },
  'jiuyin-shengong': {
    title: '九阴神功', guide: 'tulong', steps: [
      ['辨清书和武功', '刀剑对砍的九阴真经可研读易筋锻骨、幻阴步等，不能据此推断可直接读出九阴神功。'],
      ['核对性格', '必须光明磊落；武学修养至少 50。未转世时还要求实战经验 300 万。膂力满足先天 22 或后天 63 其中之一即可。'],
      ['黄裳的请教限制', '须通过大宗师判定，黄裳在 180 级起拒绝继续教。人物出现由房间脚本触发，能否遇到仍要看游戏现场。', '/kungfu/class/ultra/huang'],
      ['突破停滞', '未转世且武学修养不到 300 时，修养不能低于当前神功。还需跟上对应基本功。无性角色超过 199 级受限。'],
    ],
  },
  'taixuan-gong': {
    title: '太玄功', guide: 'xiakedao', steps: [
      ['识字前做决定', '石壁路线要求识字为 0。若计划走这条路线，先别学读书写字。先天臂力、根骨、身法各 25，悟性 19，基本内功 10。'],
      ['从南海渔港上船', '等船到海滩，再进大厅。', '/d/xiakedao/haigang', 'enter boat'],
      ['开屏风', '备足 100 当前内力再推，内力不足会清零。趁门开向南穿甬道，经石门、石壁到内厅，再入石洞。', '', 'push pingfeng'],
      ['逐次参悟', '任一石室，经验 50 万，可用潜能 10，精和气都大于 101。每次耗 100 精气，忙 1 秒；有识字等级时只会读诗。', '', 'study wall'],
    ],
  },
  plum: {
    title: '梅庄密道与吸星大法', guide: 'meizhuang', steps: [
      ['按暗号敲门', '依次输入 knock 4、knock 2、knock 5、knock 3。敲错重来，门开后 10 秒内往北。', '/d/meizhuang/gate'],
      ['进入桌下暗道', '基本轻功至少 30，石灵威必须不在迎客亭。失败消耗精神和气血。', '/d/meizhuang/keting', 'zuan table'],
      ['拉开木板', '经过密道前两段，在第三段拉开木板，5 秒内下去。', '/d/meizhuang/didao3', 'pull floor'],
      ['抄录拓本', '沿后半段密道往北到牢房。每次房间重置只能抄一次，阅读要求经验 10 万，每行耗神 70，最高 200 级。', '/d/meizhuang/laofang', 'move man'],
    ],
  },
  blades: {
    title: '王盘山到万安寺', guide: 'tulong', steps: [
      ['赶上开船窗口', '经验至少 100 万。20:30–20:35 上船，约 20:40 到王盘山。', '/d/beijing/haigang', 'shangchuan'],
      ['扬刀立威会场', '依次挑战常金鹏、袁光波、麦鲸、郭三拳。注意毒盐和溺水状态，过关再取鼎中的刀。'],
      ['前往万安寺', '21:30–22:00 从黄土路往北。提前备剑，何太冲会检查武器。', '/d/heimuya/road3'],
      ['抢到倚天剑', '依次挑战何太冲、阿三、阿二、阿大。阿大倒下掉剑后，鹿杖客和鹤笔翁会出现并攻击，预留撤离余力。', '/d/tulong/yitian/was_lou4'],
      ['对砍前确认', '两件都要在身上，加力大于 200。操作会永久毁掉两把武器，换得断刀断剑、九阴真经、降龙十八掌秘笈、武穆遗书。', '', 'duikan yitian sword'],
    ],
  },
};

export function journeyGuides(data) {
  return Object.entries(journeys).map(([id, j]) => ({
    slug: 'path-' + id, title: j.title + ' · 分步攻略',
    desc: j.steps.map(([label]) => label).join(' → '),
    build(C) {
      const s = data.skills[id];
      const sections = j.steps.map(([label, note, ref, cmd]) => {
        const npc = data.npcs[ref], dest = npc ? npc.at?.[0] : ref;
        const route = data.rooms[dest] ? C.aRoom(dest) + ' · <a href="' +
          C.inter('#/route?to=' + encodeURIComponent(dest)) + '">规划到这里</a>' : '';
        return [label, '<p>' + C.esc(note) + '</p>' + (cmd ? '<p><code>' + C.esc(cmd) + '</code></p>' : '') +
          [npc && C.aNpc(ref), route].filter(Boolean).join(' · ')];
      });
      if (s) {
        const teachers = s.teach.filter(([f]) => data.npcs[f]?.teach);
        if (teachers.length) sections.push(['可拜师的传授者', teachers.map(([f]) => C.aNpc(f)).join(' · ')]);
        sections.push(['激发与绝招', '<p>' + C.aSkill(id) + ' → ' + s.enable.map(k => C.aSkill(k)).join(' / ') +
          '</p><ul>' + s.pfm.map(x => '<li>' + C.aPfm(x.key, x.name) + ' · ' + C.esc(x.req?.join('、') || '查看招式条件') + '</li>').join('') + '</ul>']);
      }
      return { stageCount: j.steps.length, intro: '按游戏源码整理。章节可以逐项勾选，进度仅保存在本机。' + C.guide(j.guide, '查看专题原文'), sections };
    },
  }));
}
