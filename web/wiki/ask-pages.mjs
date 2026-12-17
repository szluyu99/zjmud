// 任务向导（ask/）静态页的 slug 映射：按问话话题分页。
import { nameSlug } from './static-shell.mjs';

// 问话话题 → 话题页；按出现次数从多到少排
export function askTopicsOf(data) {
  const map = new Map();
  for (const [f, n] of Object.entries(data.npcs || {})) {
    for (const e of (n && n.qa) || []) {
      if (!e || !e.k) continue;
      let t = map.get(e.k);
      if (!t) { t = { k: String(e.k), people: new Set(), gifts: new Set(), cond: 0, n: 0 }; map.set(e.k, t); }
      t.n++;
      t.people.add(f);
      for (const g of [...(e.give || []), ...(e.items || [])]) if (data.items && data.items[g]) t.gifts.add(g);
      if ((e.cond || []).length) t.cond++;
    }
  }
  return [...map.values()].sort((a, b) => b.people.size - a.people.size || b.n - a.n || a.k.localeCompare(b.k, 'zh'));
}
export function askSlugMap(data) {
  const m = new Map();
  for (const t of askTopicsOf(data)) m.set(t.k, nameSlug(t.k, 'ask'));
  return m;
}
