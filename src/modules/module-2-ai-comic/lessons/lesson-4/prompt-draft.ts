/**
 * 文件说明：模块 2 课时 4 单格漫画（转 / 合）待生成提示词草稿组装器。
 * 职责：依据课时 4 当前生效的转/合分镜短句、本格单一瞬间画面描述以及四格共同设定（角色固定特征、关键道具/配角补充、风格预设词、色调氛围色卡），按六段教学结构组装中文提示词草稿；绝不硬编码特定人物、性别或故事内容。
 * 更新触发：当课时 4 提示词草稿的段落顺序、共同设定映射口径或画面禁用元素约束调整时，需要同步更新本文件与页面回归测试。
 */

import {
  canonicalizeModule2Hex,
  normalizeModule2Lesson2List,
  normalizeModule2Lesson2Text,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { normalizeModule2Lesson3Text } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  getModule2Lesson4EffectiveSentences,
  getModule2Lesson4EffectiveSettings,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import type {
  Lesson2PaletteColor,
  Lesson4PanelSlot,
  Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

export interface Lesson4PromptDraftInput {
  slot: Lesson4PanelSlot
  sceneSentence: string
  sceneDescription: string
  characterLabel: string
  traits: readonly string[]
  supportingNote: string
  visualWords: readonly string[]
  palette: readonly Lesson2PaletteColor[]
}

function formatPaletteColor(color: Lesson2PaletteColor): string {
  const hex = canonicalizeModule2Hex(color.hex)
  if (!hex) return ""
  const label = normalizeModule2Lesson2Text(color.label)
  return label ? `${label}（${hex}）` : hex
}

function buildNarrativeLine(slot: Lesson4PanelSlot, sceneSentence: string): string {
  const clean = normalizeModule2Lesson3Text(sceneSentence)
  if (slot === "turn") {
    return clean
      ? `本格叙事任务（第 3 格·转）：承接前两格，展现改变事情走向的关键动作、发现或选择——${clean}`
      : "本格叙事任务（第 3 格·转）：承接前两格，展现改变事情走向的关键动作、发现或选择。"
  }
  return clean
    ? `本格叙事任务（第 4 格·合）：回应前文铺垫与转折，呈现事情有了结果的结局瞬间——${clean}`
    : "本格叙事任务（第 4 格·合）：回应前文铺垫与转折，呈现事情有了结果的结局瞬间。"
}

function buildMomentLine(sceneDescription: string): string {
  const clean = normalizeModule2Lesson3Text(sceneDescription)
  if (!clean) {
    return "单一瞬间画面描述：（请先填写这一格要定格的具体瞬间：谁在哪里、正在做什么、必须看见哪处关键变化）"
  }
  return `单一瞬间画面描述：${clean}`
}

function buildCharacterAndPropsLine(label: string, traits: readonly string[], supportingNote: string): string {
  const cleanLabel = normalizeModule2Lesson2Text(label)
  const cleanTraits = normalizeModule2Lesson2List(traits)
  const cleanSupporting = normalizeModule2Lesson2Text(supportingNote)

  const rolePart = cleanLabel ? `主要角色为「${cleanLabel}」` : "主要角色沿用已确认的角色参考图形象"
  const traitsPart = cleanTraits.length > 0
    ? `角色固定外观特征保持：${cleanTraits.join("；")}。`
    : "角色固定外观特征请与角色参考图保持一致。"
  const supportingPart = cleanSupporting
    ? `关键道具、时代背景与配角补充：${cleanSupporting}。`
    : ""

  return `角色固定特征与关键道具：${rolePart}，${traitsPart}${supportingPart}`
}

function buildStyleAndAtmosphereLine(
  visualWords: readonly string[],
  palette: readonly Lesson2PaletteColor[],
): string {
  const cleanWords = normalizeModule2Lesson2List(visualWords)
  const cleanColors = palette.map(formatPaletteColor).filter(item => item !== "")

  const stylePart = cleanWords.length > 0
    ? `采用${cleanWords.join("、")}的统一漫画视觉风格`
    : "保持全篇四格统一的漫画视觉画法"
  const palettePart = cleanColors.length > 0
    ? `色调氛围参考：${cleanColors.join("，")}（请结合本格场景自然呈现环境色调，与前两格保持整体统一）。`
    : "色调氛围与前两格保持协调，自然呈现本格场景色彩。"

  return `风格预设与色调氛围：${stylePart}；${palettePart}`
}

function buildLightingHintLine(slot: Lesson4PanelSlot): string {
  return slot === "turn"
    ? "构图与焦点提示：突出体现“转折”的核心动作或新发现，确保关键物品与人物表情清晰可辨，与上一格拉开叙事推进感。"
    : "构图与焦点提示：突出体现“结局回应”的关键细节与人物状态，让读者仅看画面也能认出前后的改变。"
}

function buildForbiddenAndConstraintLine(): string {
  return "画面禁用元素与构图约束：生成单格漫画画面（只画这一格的单一瞬间，禁止拼成多格分镜条）；禁止在画面内生成中文对白文字、气泡字、旁白字幕或标题水印（文字排版留到后续课时完成）；建议优先采用方形构图。"
}

export function buildModule2Lesson4PromptDraft(input: Lesson4PromptDraftInput): string {
  return [
    buildNarrativeLine(input.slot, input.sceneSentence),
    buildMomentLine(input.sceneDescription),
    buildCharacterAndPropsLine(input.characterLabel, input.traits, input.supportingNote),
    buildStyleAndAtmosphereLine(input.visualWords, input.palette),
    buildLightingHintLine(input.slot),
    buildForbiddenAndConstraintLine(),
  ].join("\n")
}

export function buildModule2Lesson4PromptDraftFromPortfolio(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  overrideDescription?: string,
): string {
  const sentences = getModule2Lesson4EffectiveSentences(portfolio)
  const sceneSentence = sentences[slot]
  const sceneDescription = overrideDescription ?? portfolio.lesson4?.panels[slot].sceneDescription ?? sceneSentence
  const settings = getModule2Lesson4EffectiveSettings(portfolio)

  return buildModule2Lesson4PromptDraft({
    slot,
    sceneSentence,
    sceneDescription,
    characterLabel: settings?.characterLabel ?? "",
    traits: settings?.traits ?? [],
    supportingNote: settings?.supportingNote ?? "",
    visualWords: settings?.visualWords ?? portfolio.visualDirection.words,
    palette: settings?.palette ?? [],
  })
}
