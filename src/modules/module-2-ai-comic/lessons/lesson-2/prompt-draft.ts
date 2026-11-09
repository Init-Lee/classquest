/**
 * 文件说明：课时 2 角色参考图的提示词。
 * 职责：按中文模板把称呼、特征和配色收成一段可编辑提示词。视觉词写成完整风格句；有颜色名时写成「名称（#HEX）」，没有名称只用色码，并说明这是整体配色方向。人类和非人类都用同一套中性句子，不要求站立或正面。
 * 更新触发：提示词模板、风格句或颜色写法变化时，需要同步更新本文件与回归测试。
 */

import {
  canonicalizeModule2Hex,
  normalizeModule2Lesson2List,
  normalizeModule2Lesson2Text,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import type { Lesson2PaletteColor } from "@/modules/module-2-ai-comic/domains/portfolio/types"

export interface Lesson2PromptDraftInput {
  label: string
  traits: readonly string[]
  words: readonly string[]
  palette: readonly Lesson2PaletteColor[]
}

function colorPhrase(color: Lesson2PaletteColor): string {
  const hex = canonicalizeModule2Hex(color.hex)
  if (!hex) return ""
  const name = normalizeModule2Lesson2Text(color.label)
  return name ? `${name}（${hex}）` : hex
}

/** 只用学生选过的视觉词。没有词时不编造画法。 */
function styleSentence(words: readonly string[]): string {
  const closing = "让角色清楚、好认，方便后面的画面继续参考。"
  if (words.length === 0) return `视觉风格：尚未选择。请把画法保持统一，${closing}`
  return `视觉风格：请用${words.join("、")}来画这张参考图。请把这些画法用在整张图上，并保持统一，${closing}`
}

/** 有名称写成「名称（#HEX）」，没有名称只用色码。不补学生没保存的颜色。 */
function colorSentence(colors: readonly string[]): string {
  const direction = "这是整体配色方向，不要求每幅画都用上全部颜色。"
  if (colors.length === 0) return `主要配色方向：尚未填写。${direction}`
  return `主要配色方向：${colors.join("，")}。${direction}`
}

/** 按当前角色、风格和颜色组装一次提示词。调用方决定何时写入档案；学生改过之后，角色或颜色再变时不要用它静默改写框里的字。 */
export function buildModule2Lesson2PromptDraft(input: Lesson2PromptDraftInput): string {
  const label = normalizeModule2Lesson2Text(input.label)
  const traits = normalizeModule2Lesson2List(input.traits)
  const words = normalizeModule2Lesson2List(input.words)
  const colors = input.palette.map(colorPhrase).filter(color => color !== "")
  return [
    "我要为自己的四格漫画制作一张角色参考图。",
    `角色：${label}。`,
    `要清楚表现的外观特征：${traits.join("；")}。`,
    styleSentence(words),
    colorSentence(colors),
    "画面要求：简单背景，角色清楚可见，主要特征不被遮挡，便于后续画面参考。",
    "请先画一个清楚的角色形象，不制作四格剧情，也不添加文字、标题或对话框。",
    "建议画幅1:1，约1024×1024；请同时在工具的尺寸设置中选择合适大小。",
  ].join("\n")
}
