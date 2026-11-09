/**
 * 文件说明：课时 2 第 3 关里四个小步的页面停留。
 * 职责：记住学生正在看哪一步、已经点「下一步」走到哪一步。只写在这次浏览器会话里，刷新后还能回到这一步；不写入学习档案，也不是成绩。
 * 更新触发：四小步的回看范围，或刷新后恢复哪一步的规则变化时，需要同步更新本文件。
 */

export type ReferenceSubstep = 1 | 2 | 3 | 4

export interface ReferenceSubstepStay {
  current: ReferenceSubstep
  reached: ReferenceSubstep
}

const PREFIX = "classquest.module2.lesson2.referenceSubstep."

const EMPTY_STAY: ReferenceSubstepStay = { current: 1, reached: 1 }

function clampSubstep(value: unknown): ReferenceSubstep | null {
  if (value === 1 || value === 2 || value === 3 || value === 4) return value
  return null
}

/** 当前步不能超过已经走到的步。缺了已走到的记录时，用当前步补上。 */
export function normalizeReferenceSubstepStay(input: { current?: unknown; reached?: unknown }): ReferenceSubstepStay {
  const current = clampSubstep(input.current) ?? 1
  const reached = clampSubstep(input.reached) ?? current
  if (current > reached) return { current: reached, reached }
  return { current, reached }
}

function sessionStore(): Storage | null {
  try {
    if (typeof sessionStorage === "undefined") return null
    return sessionStorage
  } catch {
    return null
  }
}

/** 没有记录、档案还没有编号，或这次会话读不到时，停在第 1 步。 */
export function readReferenceSubstepStay(portfolioId: string): ReferenceSubstepStay {
  if (!portfolioId) return EMPTY_STAY
  try {
    const raw = sessionStore()?.getItem(PREFIX + portfolioId)
    if (!raw) return EMPTY_STAY
    const parsed = JSON.parse(raw) as { current?: unknown; reached?: unknown }
    return normalizeReferenceSubstepStay(parsed)
  } catch {
    return EMPTY_STAY
  }
}

/** 记不住时这一页仍可继续，刷新后会回到第 1 步。 */
export function writeReferenceSubstepStay(portfolioId: string, stay: ReferenceSubstepStay): void {
  if (!portfolioId) return
  try {
    const safe = normalizeReferenceSubstepStay(stay)
    sessionStore()?.setItem(PREFIX + portfolioId, JSON.stringify(safe))
  } catch {
    // 浏览器不允许写入会话时，不改学习档案。
  }
}
