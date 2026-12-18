/**
 * 文件说明：第六课单句、双句、未填完的对话与旧配文恢复。
 * 更新触发：角色姓名、冒号、台词行数或旧稿转换规则变化。
 */
import { describe, expect, it } from "vitest"
import { formatLesson6Dialogue, lesson6DialogueIssue, parseLesson6Dialogue } from "../lesson6-dialogue"
import type { Lesson6Caption } from "../types"

function issue(text: string, kind: Lesson6Caption["kind"] = "speech") {
  return lesson6DialogueIssue({ text, kind, position: "below", scale: "regular" }, 2)
}

describe("第六课角色对话", () => {
  it("第二句可留空，自动加入冒号，原话中的冒号和时间原样保留", () => {
    const a = { speaker: "小禾", words: "已经 20:00 了。" }
    const b = { speaker: "陈叔", words: "你看：台阶在这里。" }
    const one = formatLesson6Dialogue([a, { speaker: "", words: "" }])
    const two = formatLesson6Dialogue([a, b])
    expect(one).toBe("小禾：已经 20:00 了。")
    expect(two).toBe(one + "\n陈叔：你看：台阶在这里。")
    expect(parseLesson6Dialogue(two)).toEqual([a, b])
    expect(issue(one)).toBe("")
    expect(issue(two)).toBe("")
  })

  it("切到对话时保留原有台词，旧稿缺角色交由作者补全", () => {
    expect(parseLesson6Dialogue("灯还亮着。")).toEqual([
      { speaker: "", words: "灯还亮着。" }, { speaker: "", words: "" },
    ])
    expect(issue("灯还亮着。")).toContain("说话人")
    expect(issue("", "narration")).toBe("")
    expect(issue("")).toContain("第一句")
  })

  it("半句可往返恢复但不能试读，提示具体格号和行号", () => {
    for (const text of ["陈叔：", "：是吗？", "\n陈叔：是的。", "小禾：你好。\n陈叔：", "小禾：你好。\n：你好。"]) {
      expect(formatLesson6Dialogue(parseLesson6Dialogue(text)!)).toBe(text)
      expect(issue(text)).toContain("第 3 格")
      expect(issue(text)).toContain(text.startsWith("小禾") ? "第二句" : "第一句")
    }
    expect(issue("小禾：  \u200b")).toContain("台词")
    expect(issue("小禾：你好。\n\u200d：你好。")).toContain("说话人")
  })

  it("超过两行的旧文字不截断，整理后才允许继续", () => {
    const text = "甲：灯太亮。\n乙：别关！\n甲：那调个方向。"
    expect(parseLesson6Dialogue(text)).toBeNull()
    expect(issue(text)).toContain("两行")
    expect(issue("甲：灯太亮。\r\n乙：别关！")).toBe("")
  })
})
