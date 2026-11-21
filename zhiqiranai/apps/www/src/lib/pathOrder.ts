/* 个性化学习路径：顺序存储与排序工具 */

export const PATH_ORDER_KEY = "zqr:path";
export const PATH_CHANGE_EVENT = "zqr:path-change";

export function readPathOrder(): string[] {
  try {
    const raw = localStorage.getItem(PATH_ORDER_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function savePathOrder(ids: string[]) {
  try {
    localStorage.setItem(PATH_ORDER_KEY, JSON.stringify(ids));
  } catch {
    return;
  }
  window.dispatchEvent(new CustomEvent(PATH_CHANGE_EVENT, { detail: ids }));
}

export function clearPathOrder() {
  try {
    localStorage.removeItem(PATH_ORDER_KEY);
  } catch {
    return;
  }
  window.dispatchEvent(new CustomEvent(PATH_CHANGE_EVENT, { detail: [] }));
}

/** 按已保存顺序重排；未记录的条目保持原有相对顺序并排在后面 */
export function sortByPathOrder<T>(items: T[], idOf: (item: T) => string | undefined): T[] {
  const order = readPathOrder();
  if (!order.length) return items;

  const rank = new Map(order.map((id, index) => [id, index]));
  return [...items].sort((a, b) => {
    const ra = rank.get(idOf(a) ?? "") ?? Number.MAX_SAFE_INTEGER;
    const rb = rank.get(idOf(b) ?? "") ?? Number.MAX_SAFE_INTEGER;
    return ra - rb;
  });
}
