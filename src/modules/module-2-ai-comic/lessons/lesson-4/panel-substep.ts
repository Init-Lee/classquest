/**
 * 文件说明：模块 2 课时 4 转/合单格工作台四子步的会话停留状态管理。
 * 职责：按档案 ID、当前会话（学生/教师隔离）和漫画槽位在 sessionStorage 维护 `{ current, reached }` 子步停留状态，并提供解锁与有效停留计算纯函数；不写入学习档案，也不参与完成度计算。
 * 更新触发：当四个子步骤的解锁条件、回退规则或存储键命名调整时，需要同步更新本文件与页面回归测试。
 */

import type { Lesson4PanelSlot } from "@/modules/module-2-ai-comic/domains/portfolio/types"

export type PanelSubstep = 1 | 2 | 3 | 4

export interface PanelSubstepStay {
  current: PanelSubstep
  reached: PanelSubstep
}

const STORAGE_PREFIX = "classquest.module2.lesson4.panelSubstep."

function clamp(value: unknown): PanelSubstep | null {
  if (value === 1 || value === 2 || value === 3 || value === 4) return value
  return null
}

export function normalizeLesson4PanelSubstepStay(input: { current?: unknown; reached?: unknown }): PanelSubstepStay {
  const current = clamp(input.current) ?? 1
  const reached = clamp(input.reached) ?? current
  const safeReached = (reached < current ? current : reached) as PanelSubstep
  return { current, reached: safeReached }
}

export function buildLesson4PanelSubstepKey(
  portfolioId: string,
  slot: Lesson4PanelSlot,
  isTeacherMode = false,
): string {
  const scope = isTeacherMode ? "teacher" : "student"
  return `${STORAGE_PREFIX}${scope}.${portfolioId}.${slot}`
}

function sessionStore(): Storage | null {
  try {
    if (typeof sessionStorage === "undefined") return null
    return sessionStorage
  } catch {
    return null
  }
}

export function readLesson4PanelSubstepStay(
  portfolioId: string,
  slot: Lesson4PanelSlot,
  isTeacherMode = false,
): PanelSubstepStay | null {
  if (!portfolioId) return null
  try {
    const raw = sessionStore()?.getItem(buildLesson4PanelSubstepKey(portfolioId, slot, isTeacherMode))
    if (!raw) return null
    return normalizeLesson4PanelSubstepStay(JSON.parse(raw) as { current?: unknown; reached?: unknown })
  } catch {
    return null
  }
}

export function writeLesson4PanelSubstepStay(
  portfolioId: string,
  slot: Lesson4PanelSlot,
  stay: PanelSubstepStay,
  isTeacherMode = false,
): void {
  if (!portfolioId) return
  try {
    sessionStore()?.setItem(
      buildLesson4PanelSubstepKey(portfolioId, slot, isTeacherMode),
      JSON.stringify(normalizeLesson4PanelSubstepStay(stay)),
    )
  } catch {
    // 隐私模式无法写入 sessionStorage 时退回内存态，不影响页面使用。
  }
}

export function clearLesson4PanelSubstepStay(
  portfolioId: string,
  isTeacherMode = false,
): void {
  if (!portfolioId) return
  try {
    const store = sessionStore()
    if (!store) return
    store.removeItem(buildLesson4PanelSubstepKey(portfolioId, "turn", isTeacherMode))
    store.removeItem(buildLesson4PanelSubstepKey(portfolioId, "ending", isTeacherMode))
  } catch {
    // 忽略隐私模式异常
  }
}

export function isLesson4PanelSubstepUnlocked(
  step: PanelSubstep,
  input: {
    stay: PanelSubstepStay
    descriptionConfirmed: boolean
    savedVersionCount: number
    isTeacherMode?: boolean
  },
): boolean {
  if (step === 1) return true
  if (input.isTeacherMode) return true
  if (!input.descriptionConfirmed) return false
  if (step === 2) return true
  if (step === 3) return input.stay.reached >= 3 || input.savedVersionCount > 0
  return input.savedVersionCount > 0
}

export function resolveEffectiveLesson4PanelSubstep(input: {
  stay: PanelSubstepStay
  descriptionConfirmed: boolean
  savedVersionCount: number
  isTeacherMode?: boolean
}): PanelSubstep {
  const normalized = normalizeLesson4PanelSubstepStay(input.stay)
  if (isLesson4PanelSubstepUnlocked(normalized.current, { ...input, stay: normalized })) {
    return normalized.current
  }
  if (!input.descriptionConfirmed && !input.isTeacherMode) return 1
  if (normalized.current === 4 && input.savedVersionCount === 0) {
    return normalized.reached >= 3 ? 3 : 2
  }
  return 2
}
