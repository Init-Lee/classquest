/**
 * 文件说明：课时 2 第 2 关给外部 AI 的配色提示词。
 * 职责：用固定句子，把当前已接入小说、四句画面、第 1 关角色和本课视觉词填进去，供学生复制。不请求模型，也不把回复写入色卡。
 * 更新触发：提示词正文、四项填入规则或「尚未填写」的边界变化时，需要同步更新本文件与回归测试。
 */

import {
  normalizeModule2Lesson2List,
  normalizeModule2Lesson2Text,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { MODULE2_FOUR_PARTS, type FourPart, type Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"

const PART_LABEL: Record<FourPart, string> = {
  opening: "起",
  development: "承",
  turn: "转",
  ending: "合",
}

const NOT_FILLED = "尚未填写"

/** 除四项填入处外逐字使用。花括号只作替换标记，结果里不能留下。 */
const PALETTE_PROMPT_TEMPLATE = `我要把自己的小说改编成四格漫画，请帮助我确定适合故事的整体配色。

我的小说：
{小说正文}

四个画面的描述：
{四句分镜}

主要角色及外观：
{第1关确认的角色与外观特征}

我目前选择的视觉词：
{课时2的视觉词}

请推荐一套由三种主要颜色组成的配色方案。结合故事中的场景、情绪和叙事重点，说明为什么适合，不要只给通用的颜色寓意。

每种颜色按下面的格式单独一行输出：
颜色名称｜HEX颜色代码｜建议用在哪里｜与故事的联系

最后用一句话说明这套配色希望带给读者什么感受。
请尊重原作已经明确写出的颜色；未写明的部分可以提出建议。三种颜色是整体方向，不要求每幅画都出现全部颜色，也不限制其他必要颜色。只输出文字，不生成色卡图片。`

function labeledParts(values: Record<FourPart, string>): string {
  const lines = MODULE2_FOUR_PARTS.map((part) => {
    const text = normalizeModule2Lesson2Text(values[part])
    return `${PART_LABEL[part]}：${text || NOT_FILLED}`
  })
  const any = MODULE2_FOUR_PARTS.some(part => normalizeModule2Lesson2Text(values[part]) !== "")
  return any ? lines.join("\n") : NOT_FILLED
}

function novelText(portfolio: Module2Portfolio | null): string {
  const source = portfolio?.sourceSnapshot
  if (!source) return NOT_FILLED
  return labeledParts(source.parts)
}

function sceneText(portfolio: Module2Portfolio | null): string {
  const frames = portfolio?.storyboard.frames
  if (!frames) return NOT_FILLED
  return labeledParts({
    opening: frames.opening.sceneSentence,
    development: frames.development.sceneSentence,
    turn: frames.turn.sceneSentence,
    ending: frames.ending.sceneSentence,
  })
}

function characterText(portfolio: Module2Portfolio | null): string {
  const character = portfolio?.lesson2?.character
  if (!character) return NOT_FILLED
  const label = normalizeModule2Lesson2Text(character.label)
  const traits = normalizeModule2Lesson2List(character.traits)
  const note = normalizeModule2Lesson2Text(character.supportingNote)
  if (!label && traits.length === 0 && !note) return NOT_FILLED
  const lines = [
    `称呼：${label || NOT_FILLED}`,
    `外观特征：${traits.length > 0 ? traits.join("、") : NOT_FILLED}`,
  ]
  if (note) lines.push(`配角说明：${note}`)
  return lines.join("\n")
}

function visualWordsText(portfolio: Module2Portfolio | null): string {
  const words = normalizeModule2Lesson2List(portfolio?.lesson2?.appearance.words ?? [])
  return words.length > 0 ? words.join("、") : NOT_FILLED
}

/** 按当前档案填四项。没有的写「尚未填写」，不编造角色或颜色。 */
export function buildModule2Lesson2PalettePrompt(portfolio: Module2Portfolio | null): string {
  return PALETTE_PROMPT_TEMPLATE
    .replace("{小说正文}", novelText(portfolio))
    .replace("{四句分镜}", sceneText(portfolio))
    .replace("{第1关确认的角色与外观特征}", characterText(portfolio))
    .replace("{课时2的视觉词}", visualWordsText(portfolio))
}
