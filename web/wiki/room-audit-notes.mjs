// 一致性审计里对不上的 13 条出口／2 条常驻对象（共 18 条）的逐条判断；与 wiki.js 里的 BROKEN_WHY 同口径。
// 静态房间页据此在每个「目标源码不存在」的出口旁标出原因，并在页尾汇总本页对不上的地方。
export const BROKEN_WHY = {
  '/d/city/road1': '扬州旧道路编号；现役只有东／西／南／北大街这类文件，旧出口没删',
  '/d/city/road2': '同上，旧道路编号',
  '/d/city/road7': '同上，旧道路编号',
  '/d/city/road10': '同上，旧道路编号',
  '/d/city/wuguan/damen': '武馆目录里没有 damen，旧大门文件已不存在',
  '/d/city2/zhengmen': '源码里没有 d/city2 这个目录；旧城区的正门',
  '/d/huanggon/taihedai': '皇宫里没有 taihedai，旧殿门名',
  '/include/net/kunning': '把 include 头文件路径写成了房间路径',
  '/d/huashan/road1': '华山没有 road1，旧山道编号',
  '/d/quanzhou/zahuopu': '泉州没有 zahuopu，旧杂货铺文件',
  '/d/quanzhou/laozhai': '泉州没有 laozhai，旧寨子文件',
  '/d/wudang/lameigt': '武当只有 langmei／langmeiyuan，没有 lameigt，疑似旧门名',
  '/d/xingxiu/btshan1': '星宿没有 btshan1，只有 btshan，旧山路文件',
  '/d/meizhuang/obj/wall': '梅庄小屋里没有 wall 对象文件，旧场景残留',
  '/clone/misc/corpse': '尸体由战斗运行时克隆，常驻对象表里本来就没有它',
};

// 从 audit.detail 取某间房对不上的出口／常驻对象，附上判断文字
export function roomAuditIssues(data, f) {
  const D = (data.audit && data.audit.detail) || { exits: {}, objects: {} };
  const ae = (D.exits && D.exits[f]) || [], ao = (D.objects && D.objects[f]) || [];
  const out = [];
  for (const x of ae) out.push({ kind: 'exit', d: x.d, target: x.to, src: !!x.src, why: BROKEN_WHY[x.to] || (x.src ? '源码文件在，但房间表里没有（可能是运行时生成）' : '源码里也没有这个房间文件') });
  for (const x of ao) out.push({ kind: 'obj', target: x.o, src: !!x.src, why: BROKEN_WHY[x.o] || (x.src ? '运行时生成，资料表里没有' : '源码里也没有这个文件') });
  return out;
}
