// 物品来源分组：把物品数据里的 sold/carried/drop/… 字段统一成「标签 + 链接」，
// 供物品全书（item/where.html、books.html）和静态物品详情页共用，保证两处来源口径一致。
export function makeItemSources(data, link) {
  const mallList = (data.mall && data.mall.items) || [];
  const mallByPath = new Map(mallList.map((x) => [String(x.id || '').replace(/\.c$/, ''), x]));
  const mallOf = (f) => mallByPath.get(f) || null;
  return (f, i, p, maxLinks) => {
    const lim = maxLinks || 8;
    const gs = [];
    const add = (label, arr) => { if (arr && arr.length) gs.push([label, arr]); };
    const npcLink = (x) => link(p, 'npc', x);
    const roomLink = (x) => link(p, 'room', x);
    add('元宝商城', mallOf(f) ? [((mallOf(f).noShop ? '元宝商城（不摆出来）· ' : '元宝商城 · ') + (mallOf(f).yuanbao != null ? mallOf(f).yuanbao + ' 元宝' : ''))] : []);
    add('商店有卖', (i.sold || []).map(npcLink));
    add('身上带着', (i.carried || []).map(npcLink));
    add('打倒掉落', (i.drop || []).map(npcLink));
    add('地上捡到', (i.found || []).map(roomLink));
    add('随机刷出', (i.randFound || []).map(roomLink));
    add('钓鱼获得', (i.fishAt || []).map(roomLink));
    add('房间机关', i.roomAct ? ['房间机关触发'] : []);
    add('问话给', i.askGive ? ['问话索取或交物时给'] : []);
    add('剧情给', i.storyGive ? ['剧情动作给'] : []);
    add('活动发放', i.eventGift ? ['活动/系统发放'] : []);
    add('宝箱开出', i.boxGive ? ['宝箱或礼包开出'] : []);
    add('任务生成/奖励', i.quest ? [i.questRare ? '师门稀有奖励' : '师门任务奖励'] : (i.questSpawn ? ['任务生成'] : []));
    add('积分兑换', i.pointsShop ? ['积分商店兑换'] : []);
    add('计划购买', i.planBuy ? ['计划/托人买'] : []);
    add('连续签到', i.dailyGift ? ['连续签到奖励'] : []);
    add('婚礼赠送', i.marryGift ? ['婚礼赠送'] : []);
    add('分割获得', i.partOf ? ['分割获得'] : []);
    add('打倒交出', i.killGive ? ['打倒后交出'] : []);
    add('随机产出', i.randRoom ? ['随机产出'] : []);
    add('随机给', i.randNpc ? ['NPC 随机给'] : []);
    add('宝石合成', i.gemMake ? ['宝石合成'] : []);
    add('宝石产出', i.gemFrom ? ['宝石产出'] : []);
    add('配方炼制', i.recipe ? ['按配方配药/炼制'] : []);
    add('副本产出', i.fuben ? ['副本相关'] : []);
    add('源码生成', i.made ? ['源码生成/初始化'] : []);
    add('随机生成', i.dyn && i.dyn.how ? [i.dyn.how] : (i.dyn ? ['按源码随机生成'] : []));
    add('秘籍', i.book ? ['可读 ' + i.book.min + '–' + i.book.max + ' 级'] : []);
    return gs.map(([label, arr]) => ({ label, links: arr.slice(0, lim), more: Math.max(0, arr.length - lim) }));
  };
}
