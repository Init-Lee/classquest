/**
 * 文件说明：模块 2 课时 5 的路由门禁、轮次进度和页面状态口径。
 * 职责：判断学生能否打开课时 5 和每一关；把已核实轮次显示成 0/2、1/2、2/2；重复用图给出温和提示。系统状态只用「材料齐全 / 待补充 / 需教师判断」。
 * 更新触发：课时 5 五关解锁规则、旧草稿续学、直通连读条件、重复用图提示或页面状态口径变化时，需要同步更新本文件与页面回归测试。
 */

import { canAccessModule2Lesson, isModule2LessonAvailable } from "@/modules/module-2-ai-comic/app/lesson-registry"
import { computeModule2Lesson1Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
import { computeModule2Lesson2Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { computeModule2Lesson3Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  computeModule2Lesson4Gates,
  getModule2Lesson4FurthestStep,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  canEnterModule2Lesson5ReadThrough,
  canResumeModule2Lesson5,
  computeModule2Lesson5Completed,
  getModule2Lesson5FurthestStep,
  isLesson5SubstantiveText,
  listCountedLesson5Rounds,
  mapLegacyLesson5FourStep,
  verifyLesson5CriticalAssetsOnce,
  type Lesson5GateOptions,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import { assessModule2Lesson5Entry } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-update"
import {
  MODULE2_FOUR_PARTS,
  type FourPart,
  type Module2Lesson5StepId,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { LESSON5_PANEL_META, MODULE2_LESSON5_STEPS } from "@/modules/module-2-ai-comic/lessons/lesson-5/config"

export const MODULE2_LESSON5_ENTRY_PATH = "/module/2/lesson/5"

export type Lesson5PageLevel = "材料齐全" | "待补充" | "需教师判断"

export interface Lesson5PageStatusItem {
  label: string
  level: Lesson5PageLevel
  fact: string
}

export function isValidModule2Lesson5Step(stepId: number): boolean {
  return MODULE2_LESSON5_STEPS.some(step => step.id === stepId)
}

export function canOpenModule2Lesson5(portfolio: Module2Portfolio | null, isTeacherMode = false): boolean {
  if (!isModule2LessonAvailable(5)) return false
  if (isTeacherMode) return true
  if (canResumeModule2Lesson5(portfolio)) return true
  return canAccessModule2Lesson(portfolio, 5, false)
}

export function canEnterModule2Lesson5Step(
  portfolio: Module2Portfolio | null,
  stepId: number,
  isTeacherMode = false,
  options: Lesson5GateOptions = {},
): boolean {
  if (!isValidModule2Lesson5Step(stepId)) return false
  if (!canOpenModule2Lesson5(portfolio, isTeacherMode)) return false
  if (isTeacherMode) return true
  if (!portfolio) return false
  return stepId <= getModule2Lesson5FurthestStep(portfolio, options)
}

export function getModule2Lesson5RouteRedirect(
  portfolio: Module2Portfolio | null,
  stepId: number,
  isTeacherMode = false,
  options: Lesson5GateOptions = {},
): string | null {
  if (canEnterModule2Lesson5Step(portfolio, stepId, isTeacherMode, options)) return null
  if (!canOpenModule2Lesson5(portfolio, isTeacherMode)) return "/module/2"
  const furthest = portfolio ? getModule2Lesson5FurthestStep(portfolio, options) : 1
  return `/module/2/lesson/5/step/${furthest}`
}

export function getModule2Lesson5OpenBlockDetail(
  portfolio: Module2Portfolio | null,
  options: Lesson5GateOptions = {},
): { message: string; backPath: string; backLabel: string } {
  if (!portfolio || !computeModule2Lesson1Gates(portfolio).completed) {
    return {
      message: "请先完成课时 1，再依次完成后面的课，然后带着四格来改。",
      backPath: "/module/2/lesson/1",
      backLabel: "前往课时 1",
    }
  }
  if (!computeModule2Lesson2Gates(portfolio).completed) {
    return {
      message: "请先完成课时 2，确认角色和共同设定。",
      backPath: "/module/2/lesson/2",
      backLabel: "前往课时 2",
    }
  }
  if (!computeModule2Lesson3Gates(portfolio, options).completed) {
    return {
      message: "请先完成课时 3，选定第 1 格“起”和第 2 格“承”。",
      backPath: "/module/2/lesson/3",
      backLabel: "前往课时 3",
    }
  }
  if (!computeModule2Lesson4Gates(portfolio, options).completed) {
    const step = getModule2Lesson4FurthestStep(portfolio, options)
    return {
      message: "课时 4 的四格连读还没完成。请先回到能继续的那一关，补上缺的画面或 Check 1。",
      backPath: `/module/2/lesson/4/step/${step}`,
      backLabel: step === 4 ? "去完成四格连读" : step === 3 ? "去画合" : step === 2 ? "去画转" : "回到课时 4",
    }
  }
  const entry = assessModule2Lesson5Entry(portfolio, options)
  return {
    message: entry.ok ? "可以从我的四格开始。" : entry.reason,
    backPath: "/module/2/lesson/4/step/4",
    backLabel: "回课时 4 检查",
  }
}

/** 刷新、首页和学习包恢复都落在已经做到的那一关，不超过当前能进的最远关。 */
export function getModule2Lesson5ResumeStep(
  portfolio: Module2Portfolio | null,
  options: Lesson5GateOptions = {},
): Module2Lesson5StepId {
  if (!portfolio?.lesson5) return 1
  if (computeModule2Lesson5Completed(portfolio, options)) return 5
  const raw = portfolio.lesson5.contentVersion === 1
    ? mapLegacyLesson5FourStep(portfolio.lesson5)
    : portfolio.lesson5.step
  const furthest = getModule2Lesson5FurthestStep(portfolio, options)
  return raw > furthest ? furthest : raw
}

export function getModule2Lesson5GuardReason(stepId: number): string {
  if (stepId === 2) return "请先在第 1 关选一格，并写清哪里容易看错。"
  if (stepId === 3) return "请先想好这次改哪一处，再去画。"
  if (stepId === 4) return "请先带回一张和修改前不同的新图。已有两轮核实记录时，可以直接去第 5 关连读。"
  if (stepId === 5) return "核实满两轮之后才能连读。不必为了过关再上传一张。"
  return "请先完成前一关。"
}

export function lesson5RoundProgressLabel(
  portfolio: Module2Portfolio | null,
  options: Lesson5GateOptions = {},
): "0/2" | "1/2" | "2/2" {
  if (!portfolio) return "0/2"
  const count = listCountedLesson5Rounds(portfolio, options).length
  if (count >= 2) return "2/2"
  if (count === 1) return "1/2"
  return "0/2"
}

/** 两格用了同一张主图时只提醒，不替学生决定改哪格。 */
export function lesson5RepeatedPanelNotice(portfolio: Module2Portfolio): string | null {
  const sourceId = portfolio.sourceSnapshot?.id
  const groups = new Map<string, FourPart[]>()
  for (const slot of MODULE2_FOUR_PARTS) {
    const versionId = portfolio.selectedVersions[slot]
    const version = portfolio.imageVersions.find(item => item.id === versionId && item.slot === slot)
    if (!version || !sourceId || version.sourceSnapshotId !== sourceId) continue
    const list = groups.get(version.mainAssetId) ?? []
    list.push(slot)
    groups.set(version.mainAssetId, list)
  }
  for (const slots of groups.values()) {
    if (slots.length < 2) continue
    const orders = slots.map(slot => String(LESSON5_PANEL_META[slot].order))
    return `第 ${orders.join("、")} 格用了同一张。读者能看出变化吗？`
  }
  return null
}

export function lesson5VersionsShareMainImage(
  portfolio: Module2Portfolio,
  leftId: string | null | undefined,
  rightId: string | null | undefined,
): boolean {
  if (!leftId || !rightId) return false
  const left = portfolio.imageVersions.find(item => item.id === leftId)
  const right = portfolio.imageVersions.find(item => item.id === rightId)
  if (!left || !right) return false
  return left.id === right.id || left.mainAssetId === right.mainAssetId
}

/**
 * 页面上的系统初看。
 * 两轮材料齐时是「材料齐全」；连读说明写了也只是「需教师判断」；缺了是「待补充」。
 */
export function describeLesson5PageStatus(
  portfolio: Module2Portfolio | null,
  options: Lesson5GateOptions = {},
): Lesson5PageStatusItem[] {
  if (!portfolio?.lesson5) {
    return [
      { label: "两轮修改", level: "待补充", fact: "还没从四格开始。" },
      { label: "连读结论", level: "待补充", fact: "还没写下连读之后的判断。" },
    ]
  }
  const counted = listCountedLesson5Rounds(portfolio, options).length
  const assets = verifyLesson5CriticalAssetsOnce(portfolio, options)
  const assetGap = assets.issues.some(item => item.code !== "rounds")
  const roundsReady = counted >= 2 && !assetGap
  const text = portfolio.lesson5.readThrough.text
  return [
    {
      label: "两轮修改",
      level: roundsReady ? "材料齐全" : "待补充",
      fact: roundsReady
        ? "已经有两轮能打开的修改，问题、调整、画面依据和选择理由都在。"
        : "还要补齐两轮能打开的修改，并写清四项依据。同一张图不算一轮。",
    },
    {
      label: "连读结论",
      level: isLesson5SubstantiveText(text) ? "需教师判断" : "待补充",
      fact: isLesson5SubstantiveText(text)
        ? "连读说明已经写下，由老师一起看，系统不打分。"
        : "还没写下把四格连起来读之后的判断。",
    },
  ]
}

export function lesson5CanOpenReadThrough(
  portfolio: Module2Portfolio | null,
  options: Lesson5GateOptions = {},
): boolean {
  if (!portfolio) return false
  return canEnterModule2Lesson5ReadThrough(portfolio, options)
}
