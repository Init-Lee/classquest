/**
 * 文件说明：模块 2 课时 4「系统初看」纯函数。
 * 职责：只根据档案里已经存在的字段，以及调用方已经知道的「角色参考图、起、承、转、合五张图是否打得开」，给三项各返回一个档位和一句事实说明。档位只有「材料齐全」「待补充」「需教师判断」。返回的是数据，不带 HTML，不写学生档案，也不生成快照。
 * 边界：这是字段与规则检查，不是教师评价，不代表目标已经达成。转、合画面描述、选图与提示词核对只在材料齐全时标「材料齐全」，缺了就标「待补充」。Check 1 综合说明只要写了字，就固定标「需教师判断」，不能因为学生写了说明就标成材料齐全。本函数不返回 √、×、分数或「已通过」，也不能替老师填写教师记录。不另写一套门禁，只调用课时 4 已有选择器。本文件不实现 agent，也不发起远程调用。
 * 更新触发：三项档位规则、事实说明口径，或课时 4 的画面描述确认、提示词核对、选图复核、多版本选择依据规则变化时，需要同步更新本文件与阶段快照回归测试。
 */

import {
  countModule2Lesson4ReadablePanelVersions,
  getModule2Lesson4EffectiveReferenceVersion,
  isLesson4ChoiceReviewValid,
  lesson4ChoiceReviewRequired,
  lesson4PanelDescriptionConfirmed,
  lesson4PanelReviewMatches,
  verifyModule2Lesson4VersionPrompt,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import { normalizeModule2Lesson3Text } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import type {
  ImageVersion,
  Lesson4PanelSlot,
  Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

export const MODULE2_LESSON4_SYSTEM_LEVELS = ["材料齐全", "待补充", "需教师判断"] as const

export type Module2Lesson4SystemLevel = (typeof MODULE2_LESSON4_SYSTEM_LEVELS)[number]

export interface Module2Lesson4SystemLook {
  level: Module2Lesson4SystemLevel
  /** 一句事实说明，纯文本。 */
  fact: string
}

export interface Module2Lesson4SystemPreviewOptions {
  referenceImageReadable: boolean
  openingImageReadable: boolean
  developmentImageReadable: boolean
  turnImageReadable: boolean
  endingImageReadable: boolean
}

export interface Module2Lesson4SystemPreview {
  /** 转、合两段画面描述是否都已填写并与已确认内容一致。 */
  descriptions: Module2Lesson4SystemLook
  /** 参考图与四格选图是否打得开、转合提示词核对、选图复核、多版本依据是否齐全。 */
  practice: Module2Lesson4SystemLook
  /** Check 1 综合说明。写了字也只能是需教师判断。 */
  check1: Module2Lesson4SystemLook
}

const DESCRIPTIONS_READY = "“转”和“合”两段画面描述都已填写，并与各自已确认的描述一致。"
const PRACTICE_READY = "生效角色参考图可以打开，起、承、转、合选定图片可以打开，转与合的提示词核对已就绪，两格选图复核与当前选定一致，需要对比的格子已写下选择依据。"
const CHECK1_NEEDS_TEACHER = "已经写下 Check 1 综合说明。这段话是否说清转折与结局的画面依据、以及还需处理的地方，需要教师看过四格再判断。"

const PANEL_LABEL: Record<"opening" | "development" | Lesson4PanelSlot, string> = {
  opening: "第 1 格起",
  development: "第 2 格承",
  turn: "第 3 格转",
  ending: "第 4 格合",
}

function sentence(parts: string[]): string {
  return `${parts.join("；")}。`
}

function describePanelDescription(portfolio: Module2Portfolio, slot: Lesson4PanelSlot): string | null {
  const panel = portfolio.lesson4?.panels[slot]
  if (!panel) return `${PANEL_LABEL[slot]}还没有画面描述`
  if (lesson4PanelDescriptionConfirmed(panel)) return null
  const desc = normalizeModule2Lesson3Text(panel.sceneDescription)
  if (desc === "") return `${PANEL_LABEL[slot]}的画面描述还是空的`
  if (panel.descriptionConfirmedAt === null || panel.descriptionConfirmedValue === null) {
    return `${PANEL_LABEL[slot]}的画面描述还没确认`
  }
  return `${PANEL_LABEL[slot]}的画面描述和已确认内容对不上`
}

function previewDescriptions(portfolio: Module2Portfolio): Module2Lesson4SystemLook {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return { level: "待补充", fact: "课时 4 还没有开始。" }
  const missing = [
    describePanelDescription(portfolio, "turn"),
    describePanelDescription(portfolio, "ending"),
  ].filter((item): item is string => item !== null)
  if (missing.length > 0) return { level: "待补充", fact: sentence(missing) }
  return { level: "材料齐全", fact: DESCRIPTIONS_READY }
}

function selectedPanelVersion(
  portfolio: Module2Portfolio,
  slot: "opening" | "development" | Lesson4PanelSlot,
): ImageVersion | null {
  const selectedId = portfolio.selectedVersions[slot]
  if (!selectedId) return null
  return portfolio.imageVersions.find(item => item.id === selectedId && item.slot === slot) ?? null
}

function previewPractice(
  portfolio: Module2Portfolio,
  options: Module2Lesson4SystemPreviewOptions,
): Module2Lesson4SystemLook {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return { level: "待补充", fact: "课时 4 还没有开始。" }
  const missing: string[] = []
  const reference = getModule2Lesson4EffectiveReferenceVersion(portfolio)
  if (!reference) missing.push("还没有生效的角色参考图")
  else if (!options.referenceImageReadable) missing.push("生效角色参考图打不开")

  const readableBySlot = {
    opening: options.openingImageReadable,
    development: options.developmentImageReadable,
    turn: options.turnImageReadable,
    ending: options.endingImageReadable,
  } as const
  for (const slot of ["opening", "development", "turn", "ending"] as const) {
    const label = PANEL_LABEL[slot]
    const version = selectedPanelVersion(portfolio, slot)
    if (!version) missing.push(`${label}还没有选定图片`)
    else if (!readableBySlot[slot]) missing.push(`${label}的选定图片打不开`)
  }
  for (const slot of ["turn", "ending"] as const) {
    const label = PANEL_LABEL[slot]
    const version = selectedPanelVersion(portfolio, slot)
    if (version && !verifyModule2Lesson4VersionPrompt(version, lesson4).verified) {
      missing.push(`${label}的提示词核对还没就绪`)
    }
    if (version && !lesson4PanelReviewMatches(portfolio, slot)) {
      missing.push(`${label}的选图复核对不上当前选定`)
    }
    if (lesson4ChoiceReviewRequired(portfolio, slot) && !isLesson4ChoiceReviewValid(
      portfolio,
      slot,
      lesson4.check1.versionChoiceReviews[slot],
    )) {
      const readableCount = countModule2Lesson4ReadablePanelVersions(portfolio, slot)
      missing.push(`${label}有 ${readableCount} 个可读版本，选择依据还不完整`)
    }
  }
  if (missing.length > 0) return { level: "待补充", fact: sentence(missing) }
  return { level: "材料齐全", fact: PRACTICE_READY }
}

function previewCheck1(portfolio: Module2Portfolio): Module2Lesson4SystemLook {
  const text = portfolio.lesson4
    ? normalizeModule2Lesson3Text(portfolio.lesson4.check1.text)
    : ""
  if (text === "") return { level: "待补充", fact: "Check 1 综合说明还没写。" }
  return { level: "需教师判断", fact: CHECK1_NEEDS_TEACHER }
}

/**
 * 三项按教案顺序返回。五张图是否打得开由调用方在解码之后传入。
 * 本函数不读图片字节。Check 1 综合说明非空时固定返回「需教师判断」。
 */
export function previewModule2Lesson4SystemLook(
  portfolio: Module2Portfolio,
  options: Module2Lesson4SystemPreviewOptions,
): Module2Lesson4SystemPreview {
  return {
    descriptions: previewDescriptions(portfolio),
    practice: previewPractice(portfolio, options),
    check1: previewCheck1(portfolio),
  }
}
