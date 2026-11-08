/**
 * 文件说明：课时 2 页面用到的草稿、门禁和讲解样例回归。
 * 职责：锁定中性提示词模板、教师可浏览但学生不能越级，以及讲解样例不把课时 1 写成已完成、正文不全时不编造。
 * 更新触发：提示词模板、四关门禁或讲解样例接入规则变化时，需要同步更新本文件。
 */

import { describe, expect, it } from "vitest"
import { applyModule2Lesson2TeachingDemo } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import { createNewModule2Portfolio, type Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import {
  canEnterModule2Lesson2Step,
  lesson2CharacterBlockReason,
} from "@/modules/module-2-ai-comic/lessons/lesson-2/guards"
import {
  buildModule2Lesson2PromptDraft,
  lesson2PromptDraftNeedsAttention,
} from "@/modules/module-2-ai-comic/lessons/lesson-2/prompt-draft"

const NOW = "2026-11-08T09:00:00.000Z"

function seed() {
  return {
    storyTitle: "关灯这件事",
    novelParts: { opening: "起段", development: "承段", turn: "转段", ending: "合段" },
    sceneSentences: { opening: "画面起", development: "画面承", turn: "画面转", ending: "画面合" },
    words: ["清晰线条", "冷暖对比"],
    reason: "人物动作和台阶阴影是否容易辨认",
    referenceStyleId: "clear",
  }
}

describe("课时 2 提示词草稿", () => {
  it("人类和非人类都用中性模板，重复特征只留一次", () => {
    const text = buildModule2Lesson2PromptDraft({
      label: "路灯",
      traits: [" 暖黄色灯罩 ", "细长灯杆", "暖黄色灯罩"],
      words: ["清晰线条", "冷暖对比"],
      palette: [{ hex: "#f2e8d5", label: "米白" }, { hex: "#34495E", label: "" }],
    })
    expect(text).toContain("角色：路灯。")
    expect(text).toContain("要清楚表现的外观特征：暖黄色灯罩；细长灯杆。")
    expect(text).toContain("视觉风格：清晰线条、冷暖对比。")
    expect(text).toContain("主要配色方向：米白（#F2E8D5），#34495E。")
    expect(text).toContain("请先画一个清楚的角色形象")
    expect(text).not.toContain("站立")
    expect(text).not.toContain("正面")
    expect(lesson2PromptDraftNeedsAttention("我改过", text)).toBe(true)
    expect(lesson2PromptDraftNeedsAttention(text, text)).toBe(false)
    expect(lesson2PromptDraftNeedsAttention("", text)).toBe(false)
  })
})

describe("课时 2 关卡与讲解样例", () => {
  it("教师可以浏览四关，空档案的学生不能进入", () => {
    for (const stepId of [1, 2, 3, 4]) {
      expect(canEnterModule2Lesson2Step(null, stepId, true)).toBe(true)
      expect(canEnterModule2Lesson2Step(null, stepId, false)).toBe(false)
    }
    expect(canEnterModule2Lesson2Step(null, 5, true)).toBe(false)
  })

  it("称呼或特征不够时说明缺什么", () => {
    const portfolio = createNewModule2Portfolio(undefined, NOW)
    const loaded = applyModule2Lesson2TeachingDemo(portfolio, seed(), NOW)
    if (!loaded.ok || !loaded.portfolio.lesson2) throw new Error("样例没有载入")
    expect(lesson2CharacterBlockReason(loaded.portfolio.lesson2)).toContain("角色称呼")
    expect(loaded.portfolio.lesson1.completed).toBe(false)
    expect(loaded.portfolio.student.studentName).toBe("")
    expect(loaded.portfolio.student.clazz).toBe("")
    expect(loaded.portfolio.sourceSnapshot?.isTeachingSample).toBe(true)
    expect(loaded.portfolio.lesson2.appearance.words).toEqual(["清晰线条", "冷暖对比"])
    expect(loaded.portfolio.lesson2.appearance.palette.map(color => color.hex)).toEqual(["#34495E", "#F2E8D5", "#D8A66A"])
    expect(loaded.portfolio.lesson2.appearance.confirmedAt).toBeNull()
    const again = applyModule2Lesson2TeachingDemo(loaded.portfolio, seed(), NOW)
    expect(again.ok && again.outcome).toBe("already-started")
    expect(again.ok && again.portfolio).toBe(loaded.portfolio)
  })

  it("讲解样例正文不完整时不写入", () => {
    const empty = seed()
    empty.novelParts.turn = "  "
    const result = applyModule2Lesson2TeachingDemo(createNewModule2Portfolio(undefined, NOW), empty, NOW)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.reason).toContain("不能补写")
  })

  it("已有学生小说时拒绝改成讲解样例", () => {
    const portfolio: Module2Portfolio = createNewModule2Portfolio(undefined, NOW)
    portfolio.sourceSnapshot = {
      id: "src-student",
      origin: "manual",
      filename: null,
      sourceFileSha256: null,
      importedAt: NOW,
      studentConfirmedAt: NOW,
      sourceConfirmedAt: null,
      student: { clazz: "", studentName: "", classSeatCode: "" },
      storyTitle: "我的故事",
      parts: { opening: "起", development: "承", turn: "转", ending: "合" },
      isTeachingSample: false,
      importNote: "",
    }
    const result = applyModule2Lesson2TeachingDemo(portfolio, seed(), NOW)
    expect(result.ok).toBe(false)
    expect(portfolio.lesson2).toBeNull()
  })
})
