/**
 * 文件说明：课时 2 教师讲解样例的读取。
 * 职责：读取现有《关灯这件事》静态样例，交给领域函数写入教师内存。读不到或正文不完整时失败，不编造小说、分镜或视觉词。
 * 更新触发：讲解样例使用的清单字段，或失败时给学生和老师看的短句变化时，需要同步更新本文件。
 */

import {
  applyModule2Lesson2TeachingDemo,
  type Module2Lesson2UpdateResult,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import { loadGuanDengSample } from "@/modules/module-2-ai-comic/lessons/lesson-1/sample/load-guan-deng-sample"
import { MODULE2_FOUR_PARTS, type FourPart, type Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"

const INCOMPLETE = "讲解样例没有读全，不能补写正文。表单先空着。"

function textOf(items: readonly { id?: string; sourcePart?: string; text?: string; sentence?: string }[], part: FourPart, field: "text" | "sentence"): string {
  const found = items.find(item => (field === "text" ? item.id : item.sourcePart) === part)
  return found?.[field] ?? ""
}

/** 已有课时 2 时领域函数会保持原样。失败时档案应保持调用前的空表单。 */
export async function loadLesson2TeachingDemo(portfolio: Module2Portfolio, now: string): Promise<Module2Lesson2UpdateResult> {
  const loaded = await loadGuanDengSample()
  if (!loaded.ok) return { ok: false, reason: INCOMPLETE }
  const style = loaded.sample.manifest.styles.find(item => item.words.length >= 2 && item.words.length <= 3 && item.observe.trim() !== "")
  if (!style) return { ok: false, reason: INCOMPLETE }
  const novelParts = {} as Record<FourPart, string>
  const sceneSentences = {} as Record<FourPart, string>
  for (const part of MODULE2_FOUR_PARTS) {
    novelParts[part] = textOf(loaded.sample.novelParts, part, "text")
    sceneSentences[part] = textOf(loaded.sample.manifest.panels, part, "sentence")
  }
  return applyModule2Lesson2TeachingDemo(portfolio, {
    storyTitle: loaded.sample.novelTitle,
    novelParts,
    sceneSentences,
    words: style.words,
    reason: style.observe,
    referenceStyleId: style.id,
  }, now)
}
