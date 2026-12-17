// 任务规划（plan/）静态页的 slug 映射：物品名与武功名去重后各一页。
import { nameSlug } from './static-shell.mjs';

export function planNamesOf(data) {
  const seen = new Set();
  for (const i of Object.values(data.items || {})) if (i && i.name) seen.add(i.name);
  for (const s of Object.values(data.skills || {})) if (s && s.name) seen.add(s.name);
  return [...seen].sort((a, b) => String(a).localeCompare(String(b), 'zh'));
}
export function planSlugMap(data) {
  const m = new Map();
  for (const n of planNamesOf(data)) m.set(n, nameSlug(n, 'plan'));
  return m;
}
export { askTopicsOf, askSlugMap } from './ask-pages.mjs';
