// 零引用秘籍（12 本无同名替代）的核对说明与来源结论；构建时写入 meta，交互页和静态页共用。
export const DEAD_BOOK_NOTES = {
  '/clone/book/bojuan': '对应北冥神功 10–19 级；源码全库零引用，没有 NPC、房间或任务生成它。北冥神功可由逍遥派逍遥子教到 270 级，不需要靠这本书。',
  '/clone/book/daodejing': '对应道学心法 0–99 级；全库零引用。道学心法有 33 位师父可教，另有道德经上/下卷、章节本和全真/武当藏经可读。',
  '/clone/book/quanpu': '对应基本拳脚 50–99 级；全库零引用。基本拳脚有 63 位师父可教，另有拳脚入门/详解/秘要等书可读。',
  '/clone/book/shenzhaojing': '对应神照经 40–180 级；全库零引用。神照经没有师父和可读入口，只在师门任务约 0.01% 的随机传功池里，不能靠这本书获取。',
  '/clone/book/sun_book': '对应一阳指 10–99 级；全库零引用。一阳指有 3 位师父可教，一灯大师可在任务后教学。',
  '/clone/book/ylbian': '对应云龙鞭法 30–59 级；全库零引用。云龙鞭法只在师门任务约 0.01% 随机传功池里，云龙门没有收徒入口。',
  '/clone/book/yljian': '对应云龙剑 80–119 级；全库零引用。云龙门弟子持有云龙剑但云龙门无收徒入口，也没有其它书籍来源。',
  '/clone/book/yljianpu': '对应云龙剑 20–49 级；全库零引用，与 /clone/book/yljian 同名且均无来源。',
  '/clone/book/yljing': '对应云龙心法 0–99 级；全库零引用，与上/下卷同名且均无来源。',
  '/clone/book/yljing1': '对应云龙心法 0–49 级（上卷）；全库零引用。',
  '/clone/book/yljing2': '对应云龙心法 50–99 级（下卷）；全库零引用。',
  '/d/yanziwu/obj/dodgebook': '对应基本轻功 0–100 级；全库零引用。基本轻功有 200 位师父可教，另有轻功入门/详解/秘要等书可读。',
};
export const isDeadBook = (f) => Object.prototype.hasOwnProperty.call(DEAD_BOOK_NOTES, f);
