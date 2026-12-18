/**
 * 文件说明：课时 6 学生入口、直达和续学路径回归。
 * 职责：用虚构学生档案核对前课进度、真实草稿、读者核对与当前定稿在各入口的一致性。
 * 更新触发：关卡任务、续学策略、试读与定稿证据、学生开放范围变化时同步更新。
 */

import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import { Lesson6Editor } from "./Lesson6Editor"
import { lesson6VisibleDraft } from "../../domains/portfolio/lesson6-update"
import { canAccessModule2Lesson, MODULE2_LESSON_REGISTRY } from "../../app/lesson-registry"
import { buildModule2TopProgressItems } from "../../app/layout/module2-top-progress-state"
import { makeLesson6Portfolio } from "../../domains/portfolio/__tests__/lesson6-fixtures"
import {
  createNewModule2Portfolio,
  MODULE2_FOUR_PARTS,
  type FourPart,
  type Lesson6Caption,
  type Lesson6Composition,
  type Module2Portfolio,
} from "../../domains/portfolio/types"
import { resolveModule2HomeContinue } from "../../pages/module2-home-continue"
import { resolveLesson6Navigation, resolveLesson6Target } from "@/modules/module-2-ai-comic/domains/portfolio/lesson6-navigation"

const READY = { status: "ready" } as const
const STEP = "/module/2/lesson/6/step/"
const COMIC = "/module/2/comic"

afterEach(() => vi.unstubAllEnvs())

async function finishedWork(stage: "complete" | "one" = "complete"): Promise<Module2Portfolio> {
  const p = await makeLesson6Portfolio(stage)
  const panel = (slot: FourPart) => {
    const version = p.imageVersions.find(item => item.id === p.selectedVersions[slot])!
    return { versionId: version.id, mainAssetId: version.mainAssetId }
  }
  const caption = (text = ""): Lesson6Caption => ({ text, kind: "narration", position: "below", scale: "regular" })
  const accepted: Lesson6Composition = {
    layoutVersion: 1,
    sourceId: p.sourceSnapshot!.id,
    panels: { opening: panel("opening"), development: panel("development"), turn: panel("turn"), ending: panel("ending") },
    draft: {
      title: "发条鸟飞走了", byline: "测试样例　0418", layout: "grid2x2",
      captions: { opening: caption(), development: caption(), turn: caption("它展开翅膀。"), ending: caption() },
    },
  }
  const read = structuredClone(accepted)
  read.draft.captions.turn.text = "发条鸟在木箱旁边展开了翅膀。"
  const reflection = "同桌说画面里已经能看到木箱，我删掉了位置。"
  const check2 = { read, accepted, reflection, confirmedAt: "2026-12-17T02:45:00.000Z" }
  const statement = "我用一格留白让读者看到发条鸟飞向窗外。"
  return {
    ...p,
    lesson6: {
      contentVersion: 1, step: 4, basedOnSourceId: accepted.sourceId, draft: structuredClone(accepted.draft),
      check2, reflectionDraft: reflection, statement,
      final: { work: structuredClone(accepted), check2: structuredClone(check2), statement, confirmedAt: "2026-12-17T02:50:00.000Z" },
    },
  }
}

function expectResume(p: Module2Portfolio, step: number, completed = false) {
  const path = completed ? COMIC : STEP + step
  const nav = resolveLesson6Navigation(p, READY)
  expect(nav).toMatchObject({ canEnter: true, step, completed, path })
  expect(nav.previewLabel.trim()).not.toBe("")
  expect(resolveLesson6Target(nav, undefined)).toBe(path)
  expect(buildModule2TopProgressItems(p, 0, false, nav)[5]).toMatchObject({
    clickable: true, target: path, status: completed ? "completed" : "available",
  })
  const home = resolveModule2HomeContinue(p, nav)
  if (nav.lesson5Completed) expect(home.path).toBe(path)
  else {
    expect(home.path).toBe(resolveModule2HomeContinue(p).path)
    expect(home.path).toContain("/lesson/5/")
  }
  return nav
}

describe("第六课学生入口", () => {
  it.each(["unstarted", "zero", "one", "two", "complete"] as const)("第五课 %s 可以看示范，首页保留未完成的第五课", async stage => {
    const p = await makeLesson6Portfolio(stage)
    const nav = expectResume(p, 1)
    expect(nav.lesson5Completed).toBe(stage === "complete")
    expect(nav.started).toBe(false)
    for (const requested of ["2", "3", "4", "04", "4a", "-1", "999"]) {
      expect(resolveLesson6Target(nav, requested)).toBe(STEP + "1")
    }
  })

  it("空档、核图中、缺图和坏图均不能通过直达网址跳进编辑或查看定稿", async () => {
    const done = await finishedWork()
    for (const [p, assets] of [
      [null, READY],
      [createNewModule2Portfolio(), READY],
      [done, { status: "loading" }],
      [done, { status: "missing", slot: "opening" }],
      [done, { status: "failed", slot: "turn" }],
    ] as const) {
      const nav = resolveLesson6Navigation(p, assets)
      expect(nav).toMatchObject({ canEnter: false, completed: false })
      expect(nav.previewLabel.trim()).not.toBe("")
      expect(buildModule2TopProgressItems(p, 0, false, nav)[5]).toMatchObject({ clickable: false, target: null })
      expect(resolveModule2HomeContinue(p, nav).path).toBe(resolveModule2HomeContinue(p).path)
      for (const requested of [undefined, "1", "2", "3", "4"]) {
        expect(resolveLesson6Target(nav, requested)).toBe(nav.repairPath ?? "/module/2")
      }
    }
  })

  it("排版和试读共用的四格参考区只读，不提供返回前课选图的操作", async () => {
    const portfolio = await finishedWork()
    for (const slot of MODULE2_FOUR_PARTS) {
      const html = renderToStaticMarkup(createElement(Lesson6Editor, {
        portfolio, draft: lesson6VisibleDraft(portfolio), slot, select: vi.fn(), save: () => true,
      }))
      const reference = html.match(/<details\b[^>]*>([\s\S]*?)<\/details>/u)?.[1]
      expect(reference).toContain("看看原作和这格分镜")
      expect(reference).toContain("我的分镜")
      expect(reference).not.toMatch(/<(a|button|input|textarea|select)\b/u)
      expect(html).not.toMatch(/回到这一格选图|改选图片|\/module\/2\/lesson\/[1-5]/u)
    }
  })

  it.each(["complete", "one"] as const)("学生进入第六课后顶栏仅显示前课进度，第五课 %s", async stage => {
    const p = await finishedWork(stage)
    const nav = resolveLesson6Navigation(p, READY)
    const home = buildModule2TopProgressItems(p, 0, false, nav)
    const items = buildModule2TopProgressItems(p, 6, false, nav)
    expect(items.slice(0, 5).map(item => item.status)).toEqual(home.slice(0, 5).map(item => item.status))
    for (const item of items.slice(0, 5)) expect(item).toMatchObject({ clickable: false, target: null })
    expect(items[5]).toMatchObject({ clickable: true, target: COMIC })
    const blocked = resolveLesson6Navigation(p, { status: "missing", slot: "turn" })
    for (const list of [home, buildModule2TopProgressItems(p, 5, false, nav),
      buildModule2TopProgressItems(p, 6, true, nav), buildModule2TopProgressItems(p, 6, false, blocked)]) {
      expect(list.slice(0, 5).every(item => item.clickable && item.target)).toBe(true)
    }
  })

  it.each([false, true])("DEV=%s 时教师进入示例第 1 关，学生查看已核实的定稿", async dev => {
    vi.stubEnv("DEV", dev)
    const p = await finishedWork()
    const nav = resolveLesson6Navigation(p, READY)
    expect(buildModule2TopProgressItems(p, 0, true, nav)[5]).toMatchObject({
      clickable: true, status: "available", target: STEP + "1",
    })
    expect(buildModule2TopProgressItems(p, 0, false, nav)[5]).toMatchObject({
      clickable: true, status: "completed", target: COMIC,
    })
    expect(resolveModule2HomeContinue(p, nav)).toMatchObject({ label: "我的漫画", path: COMIC })
    expect(canAccessModule2Lesson(p, 6, false, nav)).toBe(true)
    expect(canAccessModule2Lesson(p, 6)).toBe(false)
    expect(canAccessModule2Lesson(null, 6, false, nav)).toBe(false)
  })

  it.each(["one", "complete"] as const)("课时 5 进度为 %s 时核对六课完成数，验图中、损坏和旧定稿不计入", async stage => {
    const p = await finishedWork(stage)
    const completed = (nav: ReturnType<typeof resolveLesson6Navigation>) => MODULE2_LESSON_REGISTRY
      .filter(lesson => lesson.isComplete(p, nav)).map(lesson => lesson.id)
    const earlier = stage === "complete" ? [1, 2, 3, 4, 5] : [1, 2, 3, 4]
    const ready = resolveLesson6Navigation(p, READY)
    expect(completed(ready)).toEqual([...earlier, 6])
    expect(completed(resolveLesson6Navigation(p, { status: "loading" }))).toEqual(earlier)
    expect(completed(resolveLesson6Navigation(p, { status: "failed", slot: "turn" }))).toEqual(earlier)
    p.lesson6!.draft.title = "改动的标题"
    expect(completed(resolveLesson6Navigation(p, READY))).toEqual(earlier)
  })
})

describe("草稿和读者试读决定可达任务", () => {
  it("仅有草稿先回排版，伪造关号不能跳过空标题，自改标题保留且可进入试读", async () => {
    const p = await finishedWork()
    const work = p.lesson6!
    work.check2 = null
    work.final = null
    work.reflectionDraft = ""
    work.statement = ""
    work.draft.title = "   "
    const untitled = expectResume(p, 2)
    expect(resolveLesson6Target(untitled, "3")).toBe(STEP + "2")
    expect(resolveLesson6Target(untitled, "4")).toBe(STEP + "2")
    work.step = 2
    work.draft.title = "飞向那扇窗"
    const titled = expectResume(p, 2)
    expect(resolveLesson6Target(titled, "1")).toBe(STEP + "1")
    expect(resolveLesson6Target(titled, "3")).toBe(STEP + "3")
    expect(resolveLesson6Target(titled, "4")).toBe(STEP + "2")
    expect(work.draft.title).toBe("飞向那扇窗")
    work.step = 3
    expectResume(p, 3)
    work.step = 2
    work.reflectionDraft = "同桌说已经看懂了。"
    expectResume(p, 3)
  })

  it("从试读版改为接受版可到定稿，反思或说明缺失仍需留在试读", async () => {
    const p = await finishedWork()
    const work = p.lesson6!
    work.final = null
    expect(work.check2!.read.draft).not.toEqual(work.check2!.accepted.draft)
    const checked = expectResume(p, 4)
    expect(resolveLesson6Target(checked, "3")).toBe(STEP + "3")
    expect(resolveLesson6Target(checked, "4")).toBe(STEP + "4")
    for (const field of ["statement", "reflectionDraft"] as const) {
      const missing = structuredClone(p)
      missing.lesson6![field] = "  "
      expect(resolveLesson6Target(expectResume(missing, 3), "4")).toBe(STEP + "3")
    }
  })

  it("换原作从示范开始，保留旧档文字但不能直接套用", async () => {
    const p = await finishedWork()
    p.lesson6!.basedOnSourceId = "former-source"
    const before = structuredClone(p)
    expect(resolveLesson6Target(expectResume(p, 1), "4")).toBe(STEP + "1")
    expect(p).toEqual(before)
  })

  it("修改标题、署名、可见配字样式或当前图后，原试读和定稿均不能继续生效", async () => {
    const p = await finishedWork()
    for (const change of [
      (q: Module2Portfolio) => { q.lesson6!.draft.title += "！" },
      (q: Module2Portfolio) => { q.student.studentName = "改过姓名" },
      (q: Module2Portfolio) => { q.student.classSeatCode = "0401" },
      (q: Module2Portfolio) => { q.lesson6!.check2!.accepted.draft.byline = "" },
      (q: Module2Portfolio) => { q.lesson6!.draft.captions.turn.text = "翅膀动了。" },
      (q: Module2Portfolio) => { q.lesson6!.draft.captions.turn.position = "top" },
      (q: Module2Portfolio) => { q.selectedVersions.turn = "fixture-turn" },
    ]) {
      const changed = structuredClone(p)
      change(changed)
      const nav = expectResume(changed, 3)
      expect(resolveLesson6Target(nav, "4")).toBe(STEP + "3")
      expect(changed.lesson6!.final).toEqual(p.lesson6!.final)
    }
  })
})

describe("当前定稿与历史记录分开", () => {
  it("缺少身份回第一课，姓名或学号变更需重读，调整旧笔名缓存不改变当前署名", async () => {
    const p = await finishedWork()
    p.lesson6!.draft.byline = "旧笔名"
    expectResume(p, 4, true)
    p.student.classSeatCode = "0402"
    const changed = expectResume(p, 3)
    expect(changed.review).toContain("署名")
    p.student.classSeatCode = ""
    const missing = resolveLesson6Navigation(p, READY)
    expect(missing).toMatchObject({ canEnter: false, completed: false, repairPath: "/module/2/lesson/1" })
    expect(resolveLesson6Target(missing, "4")).toBe("/module/2/lesson/1")
  })

  it("旧稿缺说话人时回排版，不能从定稿网址绕过对话检查", async () => {
    const p = await finishedWork()
    p.lesson6!.draft.captions.turn.kind = "speech"
    const nav = expectResume(p, 2)
    expect(nav.review).toContain("说话人")
    expect(resolveLesson6Target(nav, "3")).toBe(STEP + "2")
    expect(resolveLesson6Target(nav, "4")).toBe(STEP + "2")
  })

  it.each(["complete", "one"] as const)("第五课 %s 时有效定稿均可查看漫画，空字样式和保存修订号不影响结果", async stage => {
    const p = await finishedWork(stage)
    const nav = expectResume(p, 4, true)
    expect(nav.lesson5Completed).toBe(stage === "complete")
    p.revision++
    p.lesson6!.draft.captions.opening.scale = "large"
    expectResume(p, 4, true)
  })

  it("只改说明或最近一次定稿证据不匹配时，保留试读并回到定稿关", async () => {
    const p = await finishedWork()
    const changed = structuredClone(p)
    changed.lesson6!.statement += "这是我的第二稿。"
    expectResume(changed, 4)
    p.lesson6!.final!.check2.read.draft.title = "旧标题"
    expectResume(p, 4)
  })
})
