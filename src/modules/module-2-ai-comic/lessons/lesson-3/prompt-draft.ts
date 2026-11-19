/**
 * 文件说明：模块 2 课时 3 单格漫画待生成提示词草稿组装器。
 * 职责：根据学生本人的四格共同设定（角色称呼、稳定外观特征、配角说明、视觉方向词、整体配色色卡）、课时 1 分镜句与本课当前格画面描述，按固定六段教学顺序组装中文待生成提示词草稿；兼容人类与非人类主角，绝不硬编码特定人物名、性别、地点、时段或画幅比例字符串。
 * 更新触发：当课时 3 提示词草稿的段落顺序、配色表述或单格无内嵌文字约束调整时，需要同步更新本文件与 lesson3-page.regression.test.ts。
 */

import {
  canonicalizeModule2Hex,
  normalizeModule2Lesson2List,
  normalizeModule2Lesson2Text,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  getModule2Lesson3EffectiveNarrative,
  getModule2Lesson3EffectiveSettings,
  normalizeModule2Lesson3Text,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import type {
  Lesson2PaletteColor,
  Lesson3PanelSlot,
  Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

export interface Lesson3PromptDraftInput {
  slot: Lesson3PanelSlot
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

function buildNarrativeLine(slot: Lesson3PanelSlot, sceneSentence: string): string {
  const cleanSentence = normalizeModule2Lesson3Text(sceneSentence)
  if (slot === "opening") {
    return cleanSentence
      ? `本格叙事任务（第 1 格·起）：交代故事开头的处境或困扰——${cleanSentence}`
      : "本格叙事任务（第 1 格·起）：交代故事开头的处境或困扰。"
  }
  return cleanSentence
    ? `本格叙事任务（第 2 格·承）：承接上一格，展现故事出现的新情况或推进——${cleanSentence}`
    : "本格叙事任务（第 2 格·承）：承接上一格，展现故事出现的新情况或推进。"
}

function buildMomentLine(sceneDescription: string): string {
  const cleanDesc = normalizeModule2Lesson3Text(sceneDescription)
  if (!cleanDesc) {
    return "单一瞬间画面描述：（请先在上方填写这一格要画出的具体瞬间：谁在哪里、正在做什么、必须看见什么关键物）"
  }
  return `单一瞬间画面描述：${cleanDesc}`
}

function buildCharacterLine(label: string, traits: readonly string[], supportingNote: string): string {
  const cleanLabel = normalizeModule2Lesson2Text(label)
  const cleanTraits = normalizeModule2Lesson2List(traits)
  const cleanSupporting = normalizeModule2Lesson2Text(supportingNote)

  const rolePart = cleanLabel ? `主要角色为「${cleanLabel}」` : "主要角色沿用前课已确认形象"
  const traitsPart = cleanTraits.length > 0
    ? `稳定外观特征保持：${cleanTraits.join("；")}。`
    : "稳定外观特征请与前课角色参考图保持一致。"
  const supportingPart = cleanSupporting ? `同场其他角色区分：${cleanSupporting}。` : ""

  return `角色稳定外观特征：${rolePart}，${traitsPart}${supportingPart}`
}

function buildStyleAndPaletteLine(
  visualWords: readonly string[],
  palette: readonly Lesson2PaletteColor[],
): string {
  const cleanWords = normalizeModule2Lesson2List(visualWords)
  const cleanColors = palette.map(formatPaletteColor).filter(item => item !== "")

  const stylePart = cleanWords.length > 0
    ? `采用${cleanWords.join("、")}的统一漫画视觉风格`
    : "保持全篇统一的漫画视觉画法"
  const palettePart = cleanColors.length > 0
    ? `整体配色方向参考：${cleanColors.join("，")}（这是四格整体配色基调，请结合本格实际场景自然呈现环境色，不必每格强行塞入全部颜色）。`
    : "整体配色方向与前课设定保持协调，结合本格实际场景自然呈现环境色。"

  return `画风与整体配色方向：${stylePart}；${palettePart}`
}

function buildLightingHintLine(): string {
  return "本格时间与光线提示：请严格依据上面的单一瞬间画面描述，自然呈现该场景对应的时段、环境光线与明暗层次，确保动作与关键物品清晰可辨。"
}

function buildConstraintLine(): string {
  return "画面约束：生成单格漫画画面（只定格这一格的单一瞬间，不要拼成多格分镜条）；不要在画面中直接生成中文对白文字、气泡字、旁白字幕或标题水印（文字排版留到后续课时完成）；建议优先采用方形构图。"
}

/**
 * 按 prompt-and-save.md 规定的六段固定顺序动态组装单格提示词草稿：
 * 1. 本格叙事任务 -> 2. 单一瞬间画面描述 -> 3. 角色稳定外观特征 ->
 * 4. 画风与整体配色方向 -> 5. 本格时间/光线提示 -> 6. 单格无内嵌文字约束。
 */
export function buildModule2Lesson3PromptDraft(input: Lesson3PromptDraftInput): string {
  return [
    buildNarrativeLine(input.slot, input.sceneSentence),
    buildMomentLine(input.sceneDescription),
    buildCharacterLine(input.characterLabel, input.traits, input.supportingNote),
    buildStyleAndPaletteLine(input.visualWords, input.palette),
    buildLightingHintLine(),
    buildConstraintLine(),
  ].join("\n")
}

/** 从当前档案与指定槽位读取课时 3 当前生效的分镜句与共同设定组装提示词草稿（可传入实时编辑中的 sceneDescription）。 */
export function buildModule2Lesson3PromptDraftFromPortfolio(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
  overrideDescription?: string,
): string {
  const effectiveNarrative = getModule2Lesson3EffectiveNarrative(portfolio)
  const sceneSentence = effectiveNarrative[slot]
  const sceneDescription = overrideDescription ?? portfolio.lesson3?.panels[slot].sceneDescription ?? sceneSentence
  const effectiveSettings = getModule2Lesson3EffectiveSettings(portfolio)

  return buildModule2Lesson3PromptDraft({
    slot,
    sceneSentence,
    sceneDescription,
    characterLabel: effectiveSettings?.characterLabel ?? "",
    traits: effectiveSettings?.traits ?? [],
    supportingNote: effectiveSettings?.supportingNote ?? "",
    visualWords: effectiveSettings?.visualWords ?? portfolio.visualDirection.words,
    palette: effectiveSettings?.palette ?? [],
  })
}
