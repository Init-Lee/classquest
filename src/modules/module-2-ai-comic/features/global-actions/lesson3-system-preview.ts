/**
 * 文件说明：模块 2 课时 3「系统初看」纯函数。
 * 职责：只根据档案里已经存在的字段，以及调用方已经知道的「参考图、起、承三张图是否打得开」，给三项各返回一个档位和一句事实说明。档位只有「材料齐全」「待补充」「需教师判断」。返回的是数据，不带 HTML，不写学生档案，也不生成快照。
 * 边界：这是字段与规则检查，不是教师评价，不代表目标已经达成。起承画面描述、选图与提示词核对只在材料齐全时标「材料齐全」，缺了就标「待补充」。前后衔接说明只要写了字，就固定标「需教师判断」，不能因为学生写了衔接说明就标成材料齐全。本函数不返回 √、×、分数或「已通过」，也不能替老师填写教师记录。不另写一套 G1—G4 门禁，只调用课时 3 已有选择器。本文件不实现 agent，也不发起远程调用。
 * 更新触发：三项档位规则、事实说明口径，或课时 3 的画面描述确认、提示词核对、选图复核、多版本选择依据规则变化时，需要同步更新本文件与阶段快照回归测试。
 */

import {
  doesModule2Lesson3SlotRequireVersionChoiceReview,
  getModule2Lesson3EffectiveReferenceVersion,
  isModule2Lesson3SlotVersionChoiceReviewValid,
  lesson3PanelSemanticSnapshotsEqual,
  module2Lesson3PanelDescriptionConfirmed,
  normalizeModule2Lesson3Text,
  snapshotModule2Lesson3PanelSemantic,
  verifyModule2Lesson3VersionPrompt,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import type {
  Lesson3PanelSlot,
  Lesson3PanelState,
  Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

export const MODULE2_LESSON3_SYSTEM_LEVELS = ["材料齐全", "待补充", "需教师判断"] as const

export type Module2Lesson3SystemLevel = (typeof MODULE2_LESSON3_SYSTEM_LEVELS)[number]

export interface Module2Lesson3SystemLook {
  level: Module2Lesson3SystemLevel
  /** 一句事实说明，纯文本。 */
  fact: string
}

export interface Module2Lesson3SystemPreviewOptions {
  referenceImageReadable: boolean
  openingImageReadable: boolean
  developmentImageReadable: boolean
}

export interface Module2Lesson3SystemPreview {
  /** 起、承两段画面描述是否都已填写并与已确认内容一致。 */
  descriptions: Module2Lesson3SystemLook
  /** 参考图与起承选图是否打得开、提示词核对、选图复核、多版本依据是否齐全。 */
  practice: Module2Lesson3SystemLook
  /** 前后衔接说明。写了字也只能是需教师判断。 */
  connection: Module2Lesson3SystemLook
}

const DESCRIPTIONS_READY = "起、承两段画面描述都已填写，并与各自已确认的描述一致。"
const PRACTICE_READY = "生效角色参考图可以打开，起、承选定图片可以打开，提示词核对已就绪，两格选图复核与当前选定一致，需要对比的格子已写下选择依据。"
const CONNECTION_NEEDS_TEACHER = "已经写下前后衔接说明。这段话是否说清接得上的地方和目前要处理的地方，需要教师看过画面再判断。"

const PANEL_LABEL: Record<Lesson3PanelSlot, string> = {
  opening: "第 1 格起",
  development: "第 2 格承",
}

function sentence(parts: string[]): string {
  return `${parts.join("；")}。`
}

function describePanelDescription(panel: Lesson3PanelState, label: string): string | null {
  if (module2Lesson3PanelDescriptionConfirmed(panel)) return null
  const desc = normalizeModule2Lesson3Text(panel.sceneDescription)
  if (desc === "") return `${label}的画面描述还是空的`
  if (panel.descriptionConfirmedAt === null || panel.descriptionConfirmedValue === null) {
    return `${label}的画面描述还没确认`
  }
  return `${label}的画面描述和已确认内容对不上`
}

function previewDescriptions(portfolio: Module2Portfolio): Module2Lesson3SystemLook {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return { level: "待补充", fact: "课时 3 还没有开始。" }
  const missing = [
    describePanelDescription(lesson3.panels.opening, PANEL_LABEL.opening),
    describePanelDescription(lesson3.panels.development, PANEL_LABEL.development),
  ].filter((item): item is string => item !== null)
  if (missing.length > 0) return { level: "待补充", fact: sentence(missing) }
  return { level: "材料齐全", fact: DESCRIPTIONS_READY }
}

function selectedPanelVersion(portfolio: Module2Portfolio, slot: Lesson3PanelSlot) {
  const selectedId = portfolio.selectedVersions[slot]
  if (!selectedId) return null
  return portfolio.imageVersions.find(item => item.id === selectedId && item.slot === slot) ?? null
}

function previewPractice(
  portfolio: Module2Portfolio,
  options: Module2Lesson3SystemPreviewOptions,
): Module2Lesson3SystemLook {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return { level: "待补充", fact: "课时 3 还没有开始。" }
  const missing: string[] = []
  const reference = getModule2Lesson3EffectiveReferenceVersion(portfolio)
  if (!reference) missing.push("还没有生效的角色参考图")
  else if (!options.referenceImageReadable) missing.push("生效角色参考图打不开")

  const readableBySlot: Record<Lesson3PanelSlot, boolean> = {
    opening: options.openingImageReadable,
    development: options.developmentImageReadable,
  }
  for (const slot of ["opening", "development"] as const) {
    const label = PANEL_LABEL[slot]
    const version = selectedPanelVersion(portfolio, slot)
    if (!version) {
      missing.push(`${label}还没有选定图片`)
    } else {
      if (!readableBySlot[slot]) missing.push(`${label}的选定图片打不开`)
      const prompt = verifyModule2Lesson3VersionPrompt(version, lesson3)
      if (!prompt.verified) missing.push(`${label}的提示词核对还没就绪`)
      const expected = snapshotModule2Lesson3PanelSemantic(portfolio, slot)
      const review = lesson3.panelReviews[slot]
      const matched = Boolean(
        expected
        && review
        && review.versionId === version.id
        && lesson3PanelSemanticSnapshotsEqual(review.semanticSnapshot, expected),
      )
      if (!matched) missing.push(`${label}的选图复核对不上当前选定`)
    }
    if (
      doesModule2Lesson3SlotRequireVersionChoiceReview(portfolio, slot)
      && !isModule2Lesson3SlotVersionChoiceReviewValid(portfolio, slot)
    ) {
      missing.push(`${label}有多个版本，选择依据还不完整`)
    }
  }
  if (missing.length > 0) return { level: "待补充", fact: sentence(missing) }
  return { level: "材料齐全", fact: PRACTICE_READY }
}

function previewConnection(portfolio: Module2Portfolio): Module2Lesson3SystemLook {
  const text = portfolio.lesson3
    ? normalizeModule2Lesson3Text(portfolio.lesson3.connectionReview.text)
    : ""
  if (text === "") return { level: "待补充", fact: "前后衔接说明还没写。" }
  return { level: "需教师判断", fact: CONNECTION_NEEDS_TEACHER }
}

/**
 * 三项按教案顺序返回。三张图是否打得开由调用方在解码之后传入。
 * 本函数不读图片字节。前后衔接说明非空时固定返回「需教师判断」。
 */
export function previewModule2Lesson3SystemLook(
  portfolio: Module2Portfolio,
  options: Module2Lesson3SystemPreviewOptions,
): Module2Lesson3SystemPreview {
  return {
    descriptions: previewDescriptions(portfolio),
    practice: previewPractice(portfolio, options),
    connection: previewConnection(portfolio),
  }
}
