/**
 * 文件说明：仅为当前班级提供经校方核实的 Moodle Board 活动页。
 * 职责：精确匹配校内站点、安装目录和单个活动编号。配置缺失时由页面提示手动路径。
 * 更新触发：校内 Moodle 安装路径、班级活动或分列规则调整。
 */
export function lesson6BoardUrl(clazz: string, base?: string, boards?: string): string | null {
  const key = clazz.trim()
  if (!key || !boards || !base || !/^https:\/\/[\w.-]+(?::\d+)?(?:\/[\w-]+)*\/?$/u.test(base)) return null
  try {
    const root = new URL(base.endsWith("/") ? base : base + "/")
    const byClass: unknown = JSON.parse(boards)
    if (!byClass || typeof byClass !== "object" || Array.isArray(byClass) || !Object.hasOwn(byClass, key)) return null
    const value = (byClass as Record<string, unknown>)[key]
    if (typeof value !== "string" || !/^https:\/\//u.test(value)) return null
    const id = new URL(value).searchParams.get("id")
    if (!id || !/^[1-9]\d{0,14}$/u.test(id)) return null
    const expected = new URL("mod/board/view.php?id=" + id, root).href
    return value === expected ? expected : null
  } catch {
    return null
  }
}

export function lesson6BoardColumn(code: string): string {
  const seat = /^\d{4}$/u.test(code) ? Number(code.slice(-2)) : 0
  if (!seat) return "自己座号所在的列"
  return seat <= 15 ? "「01–15」列" : seat <= 30 ? "「16–30」列" : "「31 及以后」列"
}
