/**
 * 课时 6 教学示例的试读、修改和定稿状态。学生档案及图片不参与这些转换。
 */
import { describe, expect, it } from "vitest"
import { createTeachingSession, updateTeachingSession as update } from "./lesson6-teaching"

const start = () => createTeachingSession({
  title: "关灯这件事",
  panels: ["能把灯关了吗？", "陈叔叔担心台阶太暗。", "灯还亮着。也许该改的是它照向哪里。", "台阶看清了。"]
    .map(caption => ({ caption, original: "", alt: "", image: {} as ImageBitmap })),
})

describe("第六课教学示例", () => {
  it("可以从第 4 关直接讲解，默认示例有试读前后对照、两人对话和空署名", () => {
    const state = start()
    const { draft, before, feedback, statement } = state.record
    expect(draft.byline).toBe("")
    expect(draft.captions.development.text.split("\n")).toHaveLength(2)
    expect(before?.captions.turn.text).toBe("灯还亮着。")
    expect(draft.captions.turn.text).toContain("照向哪里")
    expect(feedback).toContain("第三格")
    expect(statement).toContain("AI")
    expect(state.record.finalized).toBe(false)
    expect(update(state, { type: "finalize" }).record.finalized).toBe(true)
  })

  it("标题、配文变化后不能沿用旧定稿。交还后能改稿，读者版不跟着变", () => {
    const current = update(start(), { type: "finalize" })
    const draft = { ...current.record.draft, title: "台阶上的光" }
    const edited = update(current, { type: "draft", draft, adjusting: false })
    expect(edited.record).toMatchObject({ confirmed: false, finalized: false, before: null })
    expect(update(edited, { type: "confirm" })).toBe(edited)
    expect(update(edited, { type: "finalize" })).toBe(edited)
    const handed = update(edited, { type: "returned" })
    const next = structuredClone(draft)
    next.captions.opening.text = ""
    const revised = update(handed, { type: "draft", adjusting: true, draft: next })
    expect(revised.record.before?.captions.opening.text).toBe("能把灯关了吗？")
    expect(revised.record.draft.captions.opening.text).toBe("")
    const checked = update(revised, { type: "confirm" })
    expect(update(checked, { type: "finalize" }).record.finalized).toBe(true)
    const changedAgain = update(checked, { type: "draft", adjusting: true, draft })
    expect(changedAgain.trial).toBe("needed")
    expect(changedAgain.record.confirmed).toBe(false)
    expect(current.record.draft.title).toBe("关灯这件事")
  })

  it("有理由保留原句也能确认。反馈要重新确认，改说明仅重做定稿", () => {
    const returned = update(start(), { type: "returned" })
    const empty = update(returned, { type: "feedback", value: " " })
    expect(update(empty, { type: "confirm" })).toBe(empty)
    const kept = update(empty, { type: "feedback", value: "读者说出了改灯的原因，因此我保留这句话。" })
    const checked = update(kept, { type: "confirm" })
    expect(checked.record.before).toEqual(checked.record.draft)
    const final = update(checked, { type: "finalize" })
    const changed = update(final, { type: "statement", value: "" })
    expect(changed.record).toMatchObject({ confirmed: true, finalized: false })
    expect(update(changed, { type: "finalize" })).toBe(changed)
    const revised = update(changed, { type: "statement", value: "我用台阶上的光交代结尾。" })
    expect(update(revised, { type: "finalize" }).record.finalized).toBe(true)
    expect(update(final, { type: "feedback", value: "新理由" }).record).toMatchObject({
      confirmed: false, finalized: false,
    })
    expect(start().record).not.toEqual(final.record)
  })
})
