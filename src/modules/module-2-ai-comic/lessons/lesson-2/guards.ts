/**
 * 文件说明：模块 2 课时 2 关卡门禁与按钮缺项说明。
 * 职责：判断关卡可否进入、四关进度的完成标记，以及进入下一关前缺什么。教师可浏览四关，不把浏览当成学生完成。
 * 更新触发：四关先后关系、教师放行、缺项短句、第 2 关复制提示词或课时入口变化时，需要同步更新本文件。
 */

import { canAccessModule2Lesson, isModule2LessonAvailable } from "@/modules/module-2-ai-comic/app/lesson-registry"
import {
  canResumeModule2Lesson2,
  canonicalizeModule2Hex,
  computeModule2Lesson2Gates,
  getModule2Lesson2FurthestStep,
  normalizeModule2Lesson2List,
  normalizeModule2Lesson2Text,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import type { Lesson2State, Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { MODULE2_LESSON2_STEPS } from "@/modules/module-2-ai-comic/lessons/lesson-2/config"

export const MODULE2_LESSON2_ENTRY_PATH = "/module/2/lesson/2"

export function isValidModule2Lesson2Step(stepId: number): boolean {
  return MODULE2_LESSON2_STEPS.some(step => step.id === stepId)
}

/** 已经开始的课时 2 可以回来，即使课时 1 后来又改过。教师不要求课时 1 完成。 */
export function canOpenModule2Lesson2(portfolio: Module2Portfolio | null, isTeacherMode = false): boolean {
  if (!isModule2LessonAvailable(2)) return false
  if (isTeacherMode) return true
  if (canResumeModule2Lesson2(portfolio)) return true
  return canAccessModule2Lesson(portfolio, 2, false)
}

export function canEnterModule2Lesson2Step(
  portfolio: Module2Portfolio | null,
  stepId: number,
  isTeacherMode = false,
): boolean {
  if (!isValidModule2Lesson2Step(stepId)) return false
  if (!canOpenModule2Lesson2(portfolio, isTeacherMode)) return false
  if (isTeacherMode) return true
  return stepId <= getModule2Lesson2FurthestStep(portfolio)
}

export function isModule2Lesson2StepComplete(portfolio: Module2Portfolio | null, stepId: number): boolean {
  const gates = computeModule2Lesson2Gates(portfolio)
  if (stepId === 1) return gates.step1
  if (stepId === 2) return gates.step2
  if (stepId === 3) return gates.step3
  if (stepId === 4) return gates.step4
  return false
}

export function getModule2Lesson2GuardReason(stepId: number): string {
  if (stepId === 2) return "请先确认角色称呼和 3—5 个外观特征。"
  if (stepId === 3) return "请先确认配色和风格。"
  if (stepId === 4) return "请先选定参考图，并完成三项自查和选图理由。"
  return "请先完成前一关。"
}

export function getModule2Lesson2RouteRedirect(
  portfolio: Module2Portfolio | null,
  stepId: number,
  isTeacherMode = false,
): string | null {
  if (canEnterModule2Lesson2Step(portfolio, stepId, isTeacherMode)) return null
  if (!canOpenModule2Lesson2(portfolio, isTeacherMode)) return "/module/2"
  return `/module/2/lesson/2/step/${getModule2Lesson2FurthestStep(portfolio)}`
}

export function lesson2CharacterBlockReason(lesson2: Lesson2State | null): string {
  if (!lesson2) return "课时 2 还没有开始。"
  const label = normalizeModule2Lesson2Text(lesson2.character.label)
  const traits = normalizeModule2Lesson2List(lesson2.character.traits)
  const traitBad = traits.length < 3 || traits.length > 5
  if (!label && traitBad) return "请写下角色称呼，并写下 3—5 个看得见的外观特征。"
  if (!label) return "请写下角色称呼。"
  if (traits.length < 3) return `还需要 ${3 - traits.length} 个不同的外观特征。请写看得见的样子。`
  if (traits.length > 5) return "外观特征请留在 5 个以内。"
  return ""
}

export function lesson2AppearanceBlockReason(lesson2: Lesson2State | null): string {
  if (!lesson2) return "课时 2 还没有开始。"
  const character = lesson2CharacterBlockReason(lesson2)
  if (character) return character
  if (lesson2.character.confirmedAt === null) return "请先确认角色外观。"
  const words = normalizeModule2Lesson2List(lesson2.appearance.words)
  const colors = lesson2.appearance.palette
    .map(color => canonicalizeModule2Hex(color.hex))
    .filter((hex): hex is string => hex !== null)
  const uniqueColors = [...new Set(colors)]
  const wordBad = words.length < 2 || words.length > 3
  const colorBad = uniqueColors.length < 3 || uniqueColors.length > 5
  const reasonBad = normalizeModule2Lesson2Text(lesson2.appearance.reason) === ""
  if (wordBad) return "请保留 2—3 个不同的视觉词。"
  if (colorBad) return "请选择 3—5 个不同的颜色。"
  if (reasonBad) return "请写一句选择理由。"
  return ""
}

/**
 * 只给第 2 关「进入下一关」用。复制提示词不写进上面的外观缺项，避免第 3 关被这句挡住。
 * 视觉词、颜色和理由仍按原有顺序先说明。
 */
export function lesson2StyleContinueBlockReason(lesson2: Lesson2State | null): string {
  const appearance = lesson2AppearanceBlockReason(lesson2)
  if (appearance) return appearance
  if (!lesson2?.palettePromptCopiedAt) return "请先复制提示词。"
  return ""
}

export function lesson2ReferenceBlockReason(
  portfolio: Module2Portfolio | null,
  checks: { featuresVisible: boolean; noObviousConflict: boolean; reusableForLaterFrames: boolean; choiceReason: string },
): string {
  const lesson2 = portfolio?.lesson2 ?? null
  if (!portfolio || !lesson2) return "课时 2 还没有开始。"
  const appearance = lesson2AppearanceBlockReason(lesson2)
  if (appearance) return appearance
  if (lesson2.appearance.confirmedAt === null) return "请先确认配色和风格。"
  const versionId = portfolio.selectedVersions["character-reference"]
  const version = portfolio.imageVersions.find(item => item.id === versionId && item.slot === "character-reference")
  if (!version) return "请先选定一张角色参考图。"
  if (normalizeModule2Lesson2Text(version.prompt) === "") return "这张图还没有实际使用的提示词。"
  if (!checks.featuresVisible || !checks.noObviousConflict || !checks.reusableForLaterFrames) return "三项自查都需要确认。"
  if (normalizeModule2Lesson2Text(checks.choiceReason) === "") return "请写下选图理由。"
  return ""
}
