/**
 * 文件说明：模块 2 课时 3 单格全流程工作台（第 2 关「起」与第 3 关「承」）的 4 步子步骤会话停留辅助。
 * 职责：在当前浏览器会话（sessionStorage）中按 `portfolioId + slot` 隔离记住学生正在浏览的子步骤与已到达的最远子步骤，不写进 portfolio 持久库，也不代表成绩或关卡门禁；同时提供按“画面描述是否已确认”与“本格是否已有已存版本/旧图”计算子步骤可点击状态及有效子步骤的纯函数。
 * 更新触发：当单格工作台 4 个子步骤的标题、解锁回看规则、旧图直达选图规则或会话存储键格式变化时，需要同步更新本文件与 lesson3-page.regression.test.ts。
 */

import type { Lesson3PanelSlot } from "@/modules/module-2-ai-comic/domains/portfolio/types"

export type PanelSubstep = 1 | 2 | 3 | 4

export interface PanelSubstepStay {
  current: PanelSubstep
  reached: PanelSubstep
}

export interface PanelSubstepAccessInput {
  stay: PanelSubstepStay
  descriptionConfirmed: boolean
  savedVersionCount: number
  isTeacherMode?: boolean
}

const STORAGE_PREFIX = "classquest.module2.lesson3.panelSubstep."

function clampPanelSubstep(value: unknown): PanelSubstep | null {
  if (value === 1 || value === 2 || value === 3 || value === 4) return value
  return null
}

/** 规范化子步骤停留：current 不能超过 reached，缺省时回退到第 1 步。 */
export function normalizePanelSubstepStay(input: { current?: unknown; reached?: unknown }): PanelSubstepStay {
  const current = clampPanelSubstep(input.current) ?? 1
  const reached = clampPanelSubstep(input.reached) ?? current
  if (current > reached) return { current: reached, reached }
  return { current, reached }
}

/** 生成按 portfolioId + slot 严格隔离的 sessionStorage 键名。 */
export function buildLesson3PanelSubstepKey(portfolioId: string, slot: Lesson3PanelSlot): string {
  return `${STORAGE_PREFIX}${portfolioId}.${slot}`
}

function sessionStore(): Storage | null {
  try {
    if (typeof sessionStorage === "undefined") return null
    return sessionStorage
  } catch {
    return null
  }
}

/** 按 portfolioId + slot 读取本次浏览器会话中的子步骤停留；无记录或不可读时返回 null。 */
export function readPanelSubstepStay(portfolioId: string, slot: Lesson3PanelSlot): PanelSubstepStay | null {
  if (!portfolioId) return null
  try {
    const raw = sessionStore()?.getItem(buildLesson3PanelSubstepKey(portfolioId, slot))
    if (!raw) return null
    const parsed = JSON.parse(raw) as { current?: unknown; reached?: unknown }
    return normalizePanelSubstepStay(parsed)
  } catch {
    return null
  }
}

/** 按 portfolioId + slot 写入本次浏览器会话中的子步骤停留；存储受限时静默降级，不触碰学习档案。 */
export function writePanelSubstepStay(
  portfolioId: string,
  slot: Lesson3PanelSlot,
  stay: PanelSubstepStay,
): void {
  if (!portfolioId) return
  try {
    const safe = normalizePanelSubstepStay(stay)
    sessionStore()?.setItem(buildLesson3PanelSubstepKey(portfolioId, slot), JSON.stringify(safe))
  } catch {
    // 浏览器隐私模式不允许写入 sessionStorage 时不中断课堂流程。
  }
}

/** 清除指定档案在本次浏览器会话中记录的起/承子步骤停留（供教师重置或清空演示状态使用）。 */
export function clearPanelSubstepStay(portfolioId: string): void {
  if (!portfolioId) return
  try {
    const store = sessionStore()
    store?.removeItem(buildLesson3PanelSubstepKey(portfolioId, "opening"))
    store?.removeItem(buildLesson3PanelSubstepKey(portfolioId, "development"))
  } catch {
    // 忽略 sessionStorage 受限环境。
  }
}

/**
 * 判定指定子步骤当前是否可点击切换：
 * - 初次尚未确认本格画面描述时（非教师模式），子步骤 2/3/4 禁用，先写好并确认第 1 小步；
 * - 一旦本格画面描述已确认：
 *   - 子步骤 1、2 直接可点；
 *   - 若本格已有已保存版本或旧图（savedVersionCount > 0），子步骤 3 和 4 直接可点，不强迫重新上传才能选旧图复核；
 *   - 若尚无已存版本，子步骤 3 在已从第 2 小步推进（reached >= 3）后可点，子步骤 4 在至少保存过 1 张版本后可点；
 * - 教师讲解模式放行全部 4 个子步骤供课堂演示浏览。
 */
export function isPanelSubstepUnlocked(
  step: PanelSubstep,
  input: PanelSubstepAccessInput,
): boolean {
  if (step === 1) return true
  if (input.isTeacherMode) return true
  if (!input.descriptionConfirmed) return false
  if (step === 2) return true
  if (step === 3) return input.stay.reached >= 3 || input.savedVersionCount > 0
  return input.savedVersionCount > 0
}

/** 计算当前应渲染的有效子步骤：若会话记录停留在因描述失效而重新锁定的子步骤，自动收回第 1 小步。 */
export function resolveEffectivePanelSubstep(input: PanelSubstepAccessInput): PanelSubstep {
  if (isPanelSubstepUnlocked(input.stay.current, input)) {
    return input.stay.current
  }
  return 1
}
