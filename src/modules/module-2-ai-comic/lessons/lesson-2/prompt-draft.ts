/**
 * 文件说明：课时 2 角色参考图的提示词草稿。
 * 职责：按中文模板把称呼、特征和配色收成一段可编辑草稿。人类和非人类都用同一套中性句子，不要求站立或正面。
 * 更新触发：提示词模板、颜色写法或「草稿与当前设定是否一致」的比较规则变化时，需要同步更新本文件与回归测试。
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

/** 组装一次草稿。调用方决定何时写入档案，字段变化时不要用它静默覆盖手改内容。 */
export function buildModule2Lesson2PromptDraft(input: Lesson2PromptDraftInput): string {
  const label = normalizeModule2Lesson2Text(input.label)
  const traits = normalizeModule2Lesson2List(input.traits)
  const words = normalizeModule2Lesson2List(input.words)
  const colors = input.palette.map(colorPhrase).filter(color => color !== "")
  return [
    "我要为自己的四格漫画制作一张角色参考图。",
    `角色：${label}。`,
    `要清楚表现的外观特征：${traits.join("；")}。`,
    `视觉风格：${words.join("、")}。`,
    `主要配色方向：${colors.join("，")}。`,
    "画面要求：简单背景，角色清楚可见，主要特征不被遮挡，便于后续画面参考。",
    "请先画一个清楚的角色形象，不制作四格剧情，也不添加文字、标题或对话框。",
    "建议画幅1:1，约1024×1024；请同时在工具的尺寸设置中选择合适大小。",
  ].join("\n")
}

/** 草稿非空且和当前建议不一致时，只提醒，不代表可以覆盖。 */
export function lesson2PromptDraftNeedsAttention(draft: string, suggestion: string): boolean {
  return draft !== "" && draft !== suggestion
}
