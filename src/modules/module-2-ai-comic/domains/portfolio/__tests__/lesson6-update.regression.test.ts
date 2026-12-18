/**
 * 文件说明：课时 6 从本人排版到定稿的纯函数回归。
 * 职责：核对试读前后版本、改稿后的重验、换原作隔离和保存回调对当前版本的复核。
 * 更新触发：排版初值、反馈或说明、读者核对、续学入口、定稿依据变化时同步调整。
 */

import { beforeAll, describe, expect, it } from "vitest"
import { readModule2Portfolio } from "../lesson2-update"
import { lesson6Byline } from "../lesson6-composition"
import { resolveLesson6Navigation, resolveLesson6Target } from "../lesson6-navigation"
import {
  confirmLesson6Check,
  confirmLesson6Final,
  editLesson6,
  hasCurrentLesson6Check,
  lesson6VisibleDraft,
  lesson6Work,
  startLesson6,
} from "../lesson6-update"
import { createNewModule2Portfolio, type Module2Portfolio } from "../types"
import { makeLesson6Portfolio } from "./lesson6-fixtures"

const CHECK_AT = "2026-12-18T02:40:00.000Z"
const FINAL_AT = "2026-12-18T02:45:00.000Z"
const LATER = "2026-12-18T02:50:00.000Z"
const REFLECTION = "同学看出发条鸟飞走了，我决定让画面自己说话。"
const STATEMENT = "我把故事最后的动作留给画面。"
const ready = (p: Module2Portfolio) => resolveLesson6Navigation(p, { status: "ready" })

function withCheck(p: Module2Portfolio) {
  const started = startLesson6(p)
  const read = lesson6Work(started)
  const edited = editLesson6(started, { step: 3, reflectionDraft: REFLECTION, statement: STATEMENT })
  return confirmLesson6Check(edited, read, CHECK_AT)
}

function withFinal(p: Module2Portfolio) {
  const checked = withCheck(p)
  return confirmLesson6Final(checked, checked.lesson6!, FINAL_AT)
}

let initial: Module2Portfolio
let complete: Module2Portfolio

beforeAll(async () => {
  initial = await makeLesson6Portfolio("unstarted")
  complete = await makeLesson6Portfolio("complete")
})

describe("本人排版与草稿", () => {
  it("首次带原作标题与档案署名，四格独立、默认空白，续作和刷新保留自改内容", () => {
    const original = structuredClone(complete)
    const p = startLesson6(complete)
    expect(complete).toEqual(original)
    expect(p.lesson6).toMatchObject({
      step: 2, basedOnSourceId: p.sourceSnapshot!.id,
      draft: { title: p.sourceSnapshot!.storyTitle, byline: "测试样例　0418", layout: "grid2x2" },
      reflectionDraft: "", statement: "", check2: null, final: null,
    })
    const captions = Object.values(p.lesson6!.draft.captions)
    expect(new Set(captions).size).toBe(4)
    for (const caption of captions) {
      expect(caption).toEqual({ text: "", kind: "narration", position: "below", scale: "regular" })
    }
    const draft = structuredClone(p.lesson6!.draft)
    draft.title = "飞过窗台"
    draft.byline = "一片羽毛"
    draft.captions.turn.text = "翅膀动了！"
    const q = editLesson6(p, { draft })
    expect(q.lesson6!.draft.byline).toBe("测试样例　0418")
    draft.captions.turn.text = "撤销栏已变更"
    expect(q.lesson6!.draft.captions.turn.text).toBe("翅膀动了！")
    expect(startLesson6(q, true)).toBe(q)
    expect(editLesson6(q, {})).toBe(q)
    expect(ready(q)).toMatchObject({ step: 2, completed: false })
    const restored = readModule2Portfolio(q)
    if (!restored.ok) throw new Error(restored.message)
    expect(startLesson6(restored.value).lesson6).toEqual(q.lesson6)
    expect({ ...q, lesson6: null }).toEqual(original)
  })

  it("没有本人原作、前课过期、当前图不在库存时，不能开始或继续修改历史草稿", () => {
    const checked = withCheck(complete)
    const invalid = [
      createNewModule2Portfolio(),
      { ...checked, sourceSnapshot: { ...checked.sourceSnapshot!, isTeachingSample: true } },
      { ...checked, lesson4: { ...checked.lesson4!, check1: { ...checked.lesson4!.check1, confirmedAt: null } } },
      { ...checked, selectedVersions: { ...checked.selectedVersions, opening: undefined } },
      { ...checked, assetIds: [] },
    ]
    for (const p of invalid) {
      expect(() => startLesson6(p)).toThrow()
      expect(() => editLesson6(p, { statement: "新说明" })).toThrow()
      expect(() => lesson6Work(p)).toThrow()
      expect(() => confirmLesson6Check(p, null, LATER)).toThrow()
      expect(() => confirmLesson6Final(p, checked.lesson6!, LATER)).toThrow()
      expect(ready(p).completed).toBe(false)
    }
    expect(() => editLesson6(complete, { step: 4 })).toThrow("排版")
  })

  it("另一篇原作的草稿只能另存后重新开始，旧笔名、配文、反馈和说明均不带入", () => {
    const previous = startLesson6(initial).lesson6!
    previous.basedOnSourceId = "earlier"
    previous.draft.title = "旧标题"
    previous.draft.byline = "旧笔名"
    previous.draft.captions.turn.text = "旧对白"
    previous.reflectionDraft = "旧反馈"
    previous.statement = "旧说明"
    const p = {
      ...complete, lesson6: previous,
      sourceHistory: [...complete.sourceHistory, { ...complete.sourceSnapshot!, id: "earlier", storyTitle: "旧原作" }],
    }
    const original = structuredClone(p)
    expect(ready(p)).toMatchObject({ started: false, step: 1, completed: false })
    expect(() => startLesson6(p)).toThrow("另存")
    expect(() => editLesson6(p, { step: 2 })).toThrow("另存")
    expect(() => lesson6Work(p)).toThrow("另存")
    expect(() => lesson6VisibleDraft(p)).toThrow("当前原作")
    expect(startLesson6(p, true).lesson6).toEqual(startLesson6(complete).lesson6)
    expect(p).toEqual(original)
  })

  it("允许保存空标题，不能进入试读或用空标题确认，超出存储限制不返回坏档", () => {
    const p = startLesson6(complete)
    const read = lesson6Work(p)
    const draft = { ...p.lesson6!.draft, title: "  " }
    const empty = editLesson6(p, { draft, step: 4, reflectionDraft: REFLECTION })
    expect(ready(empty)).toMatchObject({ step: 2, furthest: 2, completed: false })
    expect(() => confirmLesson6Check(empty, read, CHECK_AT)).toThrow("标题")
    expect(() => editLesson6(p, { draft: { ...draft, title: "字".repeat(201) } })).toThrow()
    expect(() => editLesson6(p, { statement: "data:image/png;base64,invalid" })).toThrow()
  })
})

describe("同学读到的版本与作者接受的版本", () => {
  it("只按当前选图开始试读，交还后可改字并保存两个互不影响的版本", () => {
    const p = startLesson6(complete)
    const read = lesson6Work(p)
    expect(read.panels.turn.versionId).toBe(complete.selectedVersions.turn)
    expect(read.panels.turn.versionId).not.toBe(complete.lesson4!.check1.selectedPanels!.turnVersionId)
    expect(read.draft).not.toBe(p.lesson6!.draft)
    expect(read.draft.captions.turn).not.toBe(p.lesson6!.draft.captions.turn)
    const draft = structuredClone(p.lesson6!.draft)
    draft.captions.turn = { text: "发条鸟：终于能飞了！", kind: "speech", position: "bottom", scale: "large" }
    const changed = editLesson6(p, { step: 3, draft, reflectionDraft: "同学没看出它会说话，我加了一句。" })
    expect(changed.lesson6!.check2).toBeNull()
    const checked = confirmLesson6Check(changed, read, CHECK_AT)
    const proof = checked.lesson6!.check2!
    expect(proof.read).toEqual(read)
    expect(proof.accepted).toEqual(lesson6Work(changed))
    expect(proof.accepted.draft).not.toBe(changed.lesson6!.draft)
    expect(proof.read.draft.captions.turn.text).toBe("")
    expect(proof.accepted.draft.captions.turn.text).toBe("发条鸟：终于能飞了！")
    expect(proof.reflection).toBe(changed.lesson6!.reflectionDraft)
    expect(proof.confirmedAt).toBe(CHECK_AT)
    expect(hasCurrentLesson6Check(checked)).toBe(true)
    expect(ready(checked)).toMatchObject({ step: 3, completed: false })
    expect(() => confirmLesson6Final(checked, checked.lesson6!, FINAL_AT)).toThrow("作品说明")
    const explained = editLesson6(checked, { statement: STATEMENT })
    expect(ready(explained).step).toBe(4)
    const final = confirmLesson6Final(explained, explained.lesson6!, FINAL_AT)
    expect(final.lesson6!.final!.check2).toEqual(proof)
    expect(final.lesson6!.final!.check2).not.toBe(proof)
    expect(final.lesson6!.final!.work).toEqual(proof.accepted)
    expect(ready(final).completed).toBe(true)
  })

  it("没交还就刷新只留输入，未试读、没写反馈、换图或换原作均不能补造读者记录", () => {
    const p = startLesson6(complete)
    const read = lesson6Work(p)
    const empty = editLesson6(p, { step: 3, reflectionDraft: "  " })
    expect(() => confirmLesson6Check(empty, read, CHECK_AT)).toThrow("同学")
    const draft = editLesson6(p, { step: 3, reflectionDraft: REFLECTION, statement: STATEMENT })
    const restored = readModule2Portfolio(draft)
    if (!restored.ok) throw new Error(restored.message)
    expect(restored.value.lesson6).toMatchObject({ reflectionDraft: REFLECTION, check2: null, final: null })
    expect(() => confirmLesson6Check(restored.value, null, CHECK_AT)).toThrow("试读")
    expect(() => confirmLesson6Check(draft, lesson6Work(startLesson6(initial)), CHECK_AT)).toThrow("图片")
    expect(() => confirmLesson6Check(draft, { ...read, sourceId: "other" }, CHECK_AT)).toThrow("原作")
    expect(() => confirmLesson6Final(draft, draft.lesson6!, FINAL_AT)).toThrow("试读")
  })

  it.each(["未开始", "已完成"])("第五课%s都能四格留白定稿，不改前课记录，恢复后仍有效", stage => {
    const p = stage === "未开始" ? initial : complete
    const before = structuredClone(p)
    const saved = withFinal(p)
    expect(ready(saved)).toMatchObject({ step: 4, completed: true, lesson5Completed: stage === "已完成" })
    expect(saved.lesson6!.final!.work).toEqual(saved.lesson6!.check2!.read)
    expect(saved.lesson6!.final!.statement).toBe(STATEMENT)
    expect(saved.lesson6!.final!.confirmedAt).toBe(FINAL_AT)
    expect(saved.lesson6!.final!.work.draft).not.toHaveProperty("statement")
    expect({ ...saved, lesson6: null }).toEqual(before)
    expect(p).toEqual(before)
    const restored = readModule2Portfolio(saved)
    if (!restored.ok) throw new Error(restored.message)
    expect(ready(restored.value).completed).toBe(true)
    expect(ready(restored.value).path).toBe("/module/2/comic")
    expect(confirmLesson6Final(saved, saved.lesson6!, LATER)).toBe(saved)
  })
})

describe("改稿后的复核范围", () => {
  it("只改反馈复用原试读，必须确认新的反馈和定稿", () => {
    const done = withFinal(complete)
    const changed = editLesson6(done, { reflectionDraft: "同桌还看出了鸟在找出口，我仍然保留留白。" })
    expect(hasCurrentLesson6Check(changed)).toBe(true)
    expect(ready(changed)).toMatchObject({ step: 3, completed: false, review: expect.stringContaining("反馈") })
    expect(() => confirmLesson6Final(changed, changed.lesson6!, LATER)).toThrow("反馈")
    const checked = confirmLesson6Check(changed, null, LATER)
    expect(checked.lesson6!.check2).toEqual({
      ...done.lesson6!.check2, reflection: changed.lesson6!.reflectionDraft, confirmedAt: LATER,
    })
    expect(checked.lesson6!.final).toEqual(done.lesson6!.final)
    expect(ready(checked)).toMatchObject({ step: 4, completed: false })
    expect(confirmLesson6Check(checked, null, FINAL_AT)).toBe(checked)
    expect(ready(confirmLesson6Final(checked, checked.lesson6!, LATER)).completed).toBe(true)
  })

  it("只改说明回定稿，预览旧版时不能确认新说明，清空说明需先补齐", () => {
    const done = withFinal(complete)
    const changed = editLesson6(done, { statement: "说明改过了。" })
    expect(ready(changed)).toMatchObject({ step: 4, completed: false })
    expect(hasCurrentLesson6Check(changed)).toBe(true)
    expect(() => confirmLesson6Final(changed, done.lesson6!, LATER)).toThrow("重新查看")
    const finalized = confirmLesson6Final(changed, changed.lesson6!, LATER)
    expect(finalized.lesson6!.final!.check2).toEqual(done.lesson6!.check2)
    expect(finalized.lesson6!.final!.statement).toBe("说明改过了。")
    const empty = editLesson6(finalized, { statement: "\n " })
    expect(ready(empty).step).toBe(3)
    expect(() => confirmLesson6Final(empty, empty.lesson6!, LATER)).toThrow("作品说明")
  })

  it("保存序号、停留关卡、空白处隐藏样式和对象键顺序不使确认过期", () => {
    const p = withCheck(complete)
    const expected = structuredClone(p.lesson6!)
    const draft = structuredClone(p.lesson6!.draft)
    const { opening, development, turn, ending } = draft.captions
    draft.captions = { ending, turn, development, opening: { ...opening, position: "top", scale: "large" } }
    const edited = editLesson6({ ...p, revision: p.revision + 1, updatedAt: LATER }, { step: 2, draft })
    expect(hasCurrentLesson6Check(edited)).toBe(true)
    const done = confirmLesson6Final(edited, expected, FINAL_AT)
    expect(ready(done).completed).toBe(true)
    expect(ready(editLesson6(done, { draft: expected.draft })).completed).toBe(true)
  })

  it("图文改动需重读，保留旧记录，换回原图恢复有效，新的同版读者证据也要重新定稿", () => {
    const done = withFinal(complete)
    const changedImage = { ...done, selectedVersions: { ...done.selectedVersions, turn: "fixture-turn" } }
    const former = done.lesson6!
    const changedText = editLesson6(done, { draft: { ...former.draft, title: "改名" } })
    const changedByline = { ...done, student: { ...done.student, studentName: "小雨" } }
    const captured = structuredClone(former.draft)
    captured.captions.turn.text = "飞吧。"
    const changedCaption = editLesson6(done, { draft: captured })
    for (const p of [changedImage, changedText, changedByline, changedCaption]) {
      expect(hasCurrentLesson6Check(p)).toBe(false)
      expect(ready(p)).toMatchObject({ step: 3, completed: false, review: expect.stringContaining("重新试读") })
      expect(resolveLesson6Target(ready(p), "4")).toBe("/module/2/lesson/6/step/3")
      expect(() => confirmLesson6Check(p, null, LATER)).toThrow("试读")
      expect(() => confirmLesson6Final(p, former, LATER)).toThrow("试读")
      expect(p.lesson6!.check2).toEqual(former.check2)
      expect(p.lesson6!.final).toEqual(former.final)
    }
    expect(ready({ ...changedImage, selectedVersions: done.selectedVersions, revision: done.revision + 5 }).completed).toBe(true)
    const renewed = confirmLesson6Check(done, lesson6Work(done), LATER)
    expect(ready(renewed)).toMatchObject({ step: 4, completed: false })
    expect(() => confirmLesson6Final(renewed, former, LATER)).toThrow("重新查看")
  })
})

describe("本人署名与旧稿隔离", () => {
  it("只用本档案的姓名和四位学号。缺图时仍显示真实署名，旧笔名不影响当前已核对的图文", () => {
    const p = withFinal(complete)
    const draft = p.lesson6!.draft
    const signature = "测试样例　0418"
    expect(lesson6Byline(p.student)).toBe(signature)
    expect(draft.byline).toBe(signature)
    expect(p.lesson6!.check2!.read.draft.byline).toBe(signature)
    expect(p.lesson6!.check2!.accepted.draft.byline).toBe(signature)
    expect(p.lesson6!.final!.work.draft.byline).toBe(signature)
    const changed = editLesson6(p, { draft: { ...draft, byline: "不是档案中的名字" } })
    expect(changed.lesson6!.draft.byline).toBe(signature)
    expect(ready(changed).completed).toBe(true)
    const legacy = structuredClone(p)
    legacy.lesson6!.draft.byline = "旧笔名"
    legacy.sourceSnapshot!.student.studentName = "原作文件里的姓名"
    expect(lesson6VisibleDraft(legacy).byline).toBe(signature)
    expect(lesson6VisibleDraft({ ...legacy, selectedVersions: {} }).byline).toBe(signature)
    expect(lesson6Work(legacy).draft.byline).toBe(signature)
    expect(legacy.lesson6!.draft.byline).toBe("旧笔名")
    expect(startLesson6(legacy).lesson6!.draft.byline).toBe(signature)
    expect(editLesson6(legacy, { statement: "说明" }).lesson6!.draft.byline).toBe(signature)
    expect(ready(legacy).completed).toBe(true)
  })

  it("旧包保留读者反馈和旧定稿，署名不符时须用新姓名与学号重读", () => {
    const legacy = withFinal(complete)
    const state = legacy.lesson6!
    for (const draft of [
      state.draft, state.check2!.read.draft, state.check2!.accepted.draft, state.final!.work.draft,
      state.final!.check2.read.draft, state.final!.check2.accepted.draft,
    ]) draft.byline = "以前的笔名"
    const before = structuredClone(state)
    const restored = readModule2Portfolio(legacy)
    if (!restored.ok) throw new Error(restored.message)
    const loaded = restored.value
    expect(loaded.lesson6).toEqual(before)
    expect(ready(loaded)).toMatchObject({ step: 3, completed: false, review: expect.stringContaining("署名") })
    expect(lesson6VisibleDraft(loaded).byline).toBe("测试样例　0418")
    expect(() => confirmLesson6Check(loaded, state.check2!.read, LATER)).toThrow("署名")
    expect(() => confirmLesson6Check(loaded, null, LATER)).toThrow("试读")
    expect(() => confirmLesson6Final(loaded, state, LATER)).toThrow("试读")
    const checked = confirmLesson6Check(loaded, lesson6Work(loaded), LATER)
    expect(checked.lesson6!.draft.byline).toBe("测试样例　0418")
    expect(checked.lesson6!.reflectionDraft).toBe(REFLECTION)
    expect(checked.lesson6!.final).toEqual(before.final)
    const current = confirmLesson6Final(checked, checked.lesson6!, LATER)
    expect(current.lesson6!.final!.work.draft.byline).toBe("测试样例　0418")
    expect(ready(current).completed).toBe(true)
    expect(legacy.lesson6).toEqual(before)
  })

  it("换档或更正学号后不沿用旧署名，试读与接受版都需核对", () => {
    const saved = withFinal(complete)
    const oldRead = lesson6Work(saved)
    const second = {
      ...saved, id: "another-portfolio",
      student: { clazz: "初一（1）班", studentName: "  林禾  ", classSeatCode: "0103" },
    }
    expect(lesson6VisibleDraft(second).byline).toBe("林禾　0103")
    expect(hasCurrentLesson6Check(second)).toBe(false)
    expect(() => confirmLesson6Check(second, oldRead, LATER)).toThrow("署名")
    const mixed = structuredClone(saved)
    mixed.lesson6!.check2!.read.draft.byline = "以前的笔名"
    expect(hasCurrentLesson6Check(mixed)).toBe(false)
    expect(ready(mixed).completed).toBe(false)
    const invalid = [
      { ...saved.student, studentName: " " },
      { ...saved.student, classSeatCode: "418" },
      { ...saved.student, classSeatCode: "0318" },
      { ...saved.student, classSeatCode: "0400" },
    ]
    for (const student of invalid) {
      const p = { ...saved, student }
      expect(lesson6Byline(student)).toBe("")
      expect(lesson6VisibleDraft(p).byline).toBe("")
      expect(ready(p)).toMatchObject({ canEnter: false, completed: false, repairPath: "/module/2/lesson/1" })
      expect(() => lesson6Work(p)).toThrow("课时 1")
      expect(() => confirmLesson6Final(p, saved.lesson6!, LATER)).toThrow("课时 1")
    }
  })

  it("64 字姓名可组成 69 字署名并完整读回，旧笔名上限和姓名上限不放宽", () => {
    const name = "名".repeat(64)
    const student = { ...complete.student, studentName: name }
    const saved = withFinal({ ...complete, student })
    const restored = readModule2Portfolio(saved)
    if (!restored.ok) throw new Error(restored.message)
    expect(restored.value.lesson6!.final!.work.draft.byline).toBe(name + "　0418")
    expect(ready(restored.value).completed).toBe(true)
    // 更正姓名后，旧版合法的长署名仍属于可复核的历史。
    const corrected = readModule2Portfolio({ ...saved, student: complete.student })
    if (!corrected.ok) throw new Error(corrected.message)
    expect(ready(corrected.value).completed).toBe(false)
    expect(readModule2Portfolio({ ...saved, student: { ...student, studentName: name + "超" } }).ok).toBe(false)
    const invalid = structuredClone(saved)
    invalid.lesson6!.draft.byline = name + "超"
    expect(readModule2Portfolio(invalid).ok).toBe(false)
    invalid.lesson6!.draft.byline = name + "超　0418"
    expect(readModule2Portfolio(invalid).ok).toBe(false)
  })
})

describe("对话须在试读前补全", () => {
  it.each([
    ["opening", "", "第 1 格"],
    ["development", "没写说话人", "第 2 格"],
    ["turn", "小阳：", "第 3 格"],
    ["ending", "小阳：早上好！\n：你好！", "第 4 格"],
  ] as const)("第 %s 格不完整时保留草稿，试读和定稿都被拦截", (slot, text, label) => {
    const done = withFinal(complete)
    const draft = structuredClone(done.lesson6!.draft)
    draft.captions[slot] = { ...draft.captions[slot], kind: "speech", text }
    const edited = editLesson6(done, { draft })
    expect(readModule2Portfolio(edited).ok).toBe(true)
    expect(ready(edited)).toMatchObject({ step: 2, furthest: 2, completed: false, review: expect.stringContaining(label) })
    expect(hasCurrentLesson6Check(edited)).toBe(false)
    expect(() => lesson6Work(edited)).toThrow(label)
    expect(() => confirmLesson6Check(edited, lesson6Work(done), LATER)).toThrow(label)
    expect(() => confirmLesson6Final(edited, edited.lesson6!, LATER)).toThrow(label)
    expect(edited.lesson6!.final).toEqual(done.lesson6!.final)
  })

  it("历史无名对白允许恢复，但不能冒充现在的试读，补齐两句对话后可确认", () => {
    const previous = withFinal(complete)
    const evidence = previous.lesson6!.check2!
    evidence.read.draft.captions.opening.kind = "speech"
    evidence.read.draft.captions.opening.text = "早上好！"
    previous.lesson6!.final!.check2 = structuredClone(evidence)
    const restored = readModule2Portfolio(previous)
    if (!restored.ok) throw new Error(restored.message)
    const saved = restored.value
    expect(ready(saved)).toMatchObject({ step: 3, completed: false, review: expect.stringContaining("对话") })
    expect(saved.lesson6!.reflectionDraft).toBe(REFLECTION)
    expect(() => confirmLesson6Check(saved, evidence.read, LATER)).toThrow("说话人")
    expect(() => confirmLesson6Check(saved, null, LATER)).toThrow("试读")
    const draft = structuredClone(saved.lesson6!.draft)
    draft.captions.opening.kind = "speech"
    draft.captions.opening.text = "小阳：早上好！\n小丽：你好！"
    const edited = editLesson6(saved, { draft })
    const checked = confirmLesson6Check(edited, lesson6Work(edited), LATER)
    const finished = confirmLesson6Final(checked, checked.lesson6!, LATER)
    expect(ready(finished).completed).toBe(true)
    expect(finished.lesson6!.final!.work.draft.captions.opening.text).toBe(draft.captions.opening.text)
  })

  it("空对白在旧接受版或定稿里也不能当作已通过的空旁白", () => {
    const saved = withFinal(initial)
    const badAccepted = structuredClone(saved)
    badAccepted.lesson6!.check2!.accepted.draft.captions.turn.kind = "speech"
    expect(hasCurrentLesson6Check(badAccepted)).toBe(false)
    const badFinal = structuredClone(saved)
    badFinal.lesson6!.final!.work.draft.captions.turn.kind = "speech"
    expect(ready(badFinal).completed).toBe(false)
  })
})
