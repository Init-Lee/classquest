/**
 * 文件说明：第六课对话在草稿和快照中沿用可见配文，每位说话人一行。
 * 更新触发：角色名、分隔符、行数或可选对答规则变化时同步检查编辑与画布。
 */
import type { Lesson6Caption } from "./types"

export interface DialogueLine {
  speaker: string
  words: string
}
export type DialoguePair = [DialogueLine, DialogueLine]
const lineBreak = /\r\n?|[\n\u2028\u2029]/u
const visible = /[^\s\p{Default_Ignorable_Code_Point}]/u

function splitLine(line: string): DialogueLine {
  const at = line.indexOf("：")
  // 旧稿可能只写了一句话。先保留在台词框中，交由作者补说话人。
  return at < 0 ? { speaker: "", words: line } : { speaker: line.slice(0, at), words: line.slice(at + 1) }
}

export function parseLesson6Dialogue(text: string): DialoguePair | null {
  const parts = text.split(lineBreak)
  if (parts.length > 2) return null
  return [splitLine(parts[0]), splitLine(parts[1] ?? "")]
}

/** 保留正在输入的半句和空行位置。两栏清空后移除第二行，第一句未写完时仍能存草稿。 */
export function formatLesson6Dialogue([first, second]: DialoguePair): string {
  const line = ({ speaker, words }: DialogueLine) => speaker || words ? speaker + "：" + words : ""
  const reply = line(second)
  return line(first) + (reply ? "\n" + reply : "")
}

export function lesson6DialogueIssue(caption: Lesson6Caption, index: number): string {
  if (caption.kind !== "speech") return ""
  const label = "第 " + (index + 1) + " 格"
  const lines = parseLesson6Dialogue(caption.text)
  if (!lines) return label + "的对话最多两句，请把文字整理成两行。"
  for (const [i, { speaker, words }] of lines.entries()) {
    if (i === 1 && !speaker && !words && !lineBreak.test(caption.text)) continue
    const who = visible.test(speaker)
    const said = visible.test(words)
    const which = i === 0 ? "第一句" : "第二句"
    if (!who && !said) return label + (i === 0 ? "请填第一句的说话人和台词。想留白可以选旁白。" : "请补全第二句或清空这一行。")
    if (!who || /[:：]/u.test(speaker)) return label + "的" + which + "还缺说话人。"
    if (!said) return label + "的" + which + "还缺台词。"
  }
  return ""
}
