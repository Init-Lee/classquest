/**
 * 文件说明：模块 2 课时 2「系统初看」纯函数。
 * 职责：只根据档案里已经存在的字段，以及调用方已经知道的「参考图是否打得开」，给三项各返回一个档位和一句事实说明。档位只有「材料齐全」「待补充」「需教师判断」。返回的是数据，不带 HTML，不写学生档案，也不生成快照。
 * 边界：这是字段与规则检查，不是教师评价，不代表目标已经达成。特征与参考图、配色与表达只在材料齐全时标「材料齐全」，缺了就标「待补充」。共同与可变即使确认与当前值一致，也标「需教师判断」，不能把勾选写成已经理解。本函数不返回 √、×、分数或「已通过」，也不能替老师填写教师记录。不判断配色或视觉词是否适合故事。本文件不实现 agent，也不发起远程调用。
 * 更新触发：三项档位规则、事实说明口径，或课时 2 的特征数量、实际提示词、选图理由、共同确认和色卡规则变化时，需要同步更新本文件与阶段快照回归测试。
 */

import {
  normalizeModule2Lesson2List,
  normalizeModule2Lesson2Text,
  settingsSnapshotsEqual,
  snapshotModule2Lesson2Settings,
  snapshotModule2Lesson2Storyboard,
  storyboardSnapshotsEqual,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import type { Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"

export const MODULE2_LESSON2_SYSTEM_LEVELS = ["材料齐全", "待补充", "需教师判断"] as const

export type Module2Lesson2SystemLevel = (typeof MODULE2_LESSON2_SYSTEM_LEVELS)[number]

export interface Module2Lesson2SystemLook {
  level: Module2Lesson2SystemLevel
  /** 一句事实说明，纯文本。 */
  fact: string
}

export interface Module2Lesson2SystemPreview {
  /** 外观特征、实际提示词、参考图是否打得开、选图理由是否存在。 */
  features: Module2Lesson2SystemLook
  /** 共同设定的汇总和确认是否对得上当前值。确认了也不表示已经理解。 */
  shared: Module2Lesson2SystemLook
  /** 视觉词、规范颜色和理由是否齐全。不判断适切性。 */
  expression: Module2Lesson2SystemLook
}

const FEATURES_READY = "已有 3–5 个外观特征，实际提示词已保存，参考图可以打开，选图理由已填写。"
const SHARED_NEEDS_TEACHER = "共同设定的汇总和确认与当前角色、配色、参考图、四句一致。已经确认不能说明已经分清哪些要保持、哪些可以变。"
const EXPRESSION_READY = "已有 2–3 个视觉词、3–5 个规范颜色，选择理由已填写。"

function sentence(parts: string[]): string {
  return `${parts.join("；")}。`
}

function previewFeatures(portfolio: Module2Portfolio, referenceImageReadable: boolean): Module2Lesson2SystemLook {
  const lesson2 = portfolio.lesson2
  const traits = lesson2 ? normalizeModule2Lesson2List(lesson2.character.traits) : []
  const selectedId = portfolio.selectedVersions["character-reference"]
  const version = selectedId ? portfolio.imageVersions.find(item => item.id === selectedId) ?? null : null
  const prompt = version ? normalizeModule2Lesson2Text(version.prompt) : ""
  const review = lesson2?.referenceReview ?? null
  const reason = review ? normalizeModule2Lesson2Text(review.choiceReason) : ""
  const reasonMatches = Boolean(review && version && review.versionId === version.id && reason !== "")
  const missing: string[] = []
  if (traits.length < 3 || traits.length > 5) missing.push("外观特征不是 3–5 个")
  if (prompt === "") missing.push("还没有选定参考图的实际提示词")
  if (!referenceImageReadable) missing.push("参考图打不开")
  if (!reasonMatches) {
    missing.push(review && version && review.versionId !== version.id
      ? "选图理由对不上当前选定的图"
      : "选图理由还没写")
  }
  if (missing.length > 0) return { level: "待补充", fact: sentence(missing) }
  return { level: "材料齐全", fact: FEATURES_READY }
}

function previewShared(portfolio: Module2Portfolio): Module2Lesson2SystemLook {
  const lesson2 = portfolio.lesson2
  const shared = lesson2?.sharedConfirmation ?? null
  if (!lesson2 || !shared) return { level: "待补充", fact: "共同设定还没有确认。" }
  const missing: string[] = []
  if (!settingsSnapshotsEqual(shared.settingsSnapshot, snapshotModule2Lesson2Settings(lesson2))) {
    missing.push("确认时的角色和配色对不上现在的设定")
  }
  if (!storyboardSnapshotsEqual(shared.storyboardSnapshot, snapshotModule2Lesson2Storyboard(portfolio))) {
    missing.push("确认时的四句对不上现在的分镜")
  }
  const selectedId = portfolio.selectedVersions["character-reference"] ?? ""
  if (shared.selectedVersionId !== selectedId) missing.push("确认时的参考图对不上现在选定的图")
  const sourceId = portfolio.sourceSnapshot?.id ?? ""
  if (shared.sourceSnapshotId !== sourceId) missing.push("确认时的小说对不上现在的来源")
  if (missing.length > 0) return { level: "待补充", fact: sentence(missing) }
  return { level: "需教师判断", fact: SHARED_NEEDS_TEACHER }
}

function previewExpression(portfolio: Module2Portfolio): Module2Lesson2SystemLook {
  const lesson2 = portfolio.lesson2
  const words = lesson2 ? normalizeModule2Lesson2List(lesson2.appearance.words) : []
  const colors = lesson2 ? snapshotModule2Lesson2Settings(lesson2).paletteHexes : []
  const reason = lesson2 ? normalizeModule2Lesson2Text(lesson2.appearance.reason) : ""
  const missing: string[] = []
  if (words.length < 2 || words.length > 3) missing.push("视觉词不是 2–3 个")
  if (colors.length < 3 || colors.length > 5) missing.push("规范颜色不是 3–5 个")
  if (reason === "") missing.push("选择理由还没写")
  if (missing.length > 0) return { level: "待补充", fact: sentence(missing) }
  return { level: "材料齐全", fact: EXPRESSION_READY }
}

/**
 * 三项按教案顺序返回。referenceImageReadable 由调用方在解码之后传入。
 * 本函数不读图片字节，也不把打得开写成已经达标。
 */
export function previewModule2Lesson2SystemLook(
  portfolio: Module2Portfolio,
  options: { referenceImageReadable: boolean },
): Module2Lesson2SystemPreview {
  return {
    features: previewFeatures(portfolio, options.referenceImageReadable),
    shared: previewShared(portfolio),
    expression: previewExpression(portfolio),
  }
}
