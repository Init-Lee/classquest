/**
 * 文件说明：课时 6 学生进入条件回归。
 * 职责：首页、顶栏和直达使用同一判断。前课与当前四图必须有效，课时 5 进度只影响提示。
 * 更新触发：学生入口、四图读取、前课复核或第五课完成规则调整时同步更新。
 */

import { describe, expect, it } from "vitest"
import { computeModule2Lesson4Gates } from "../lesson4-selectors"
import { computeModule2Lesson5Completed, listCountedLesson5Rounds } from "../lesson5-selectors"
import { createNewModule2Portfolio } from "../types"
import { loadLesson6Source, makeLesson6Portfolio } from "./lesson6-fixtures"

const READY = { status: "ready" } as const
const STAGES = [
  ["unstarted", 0, false],
  ["zero", 0, false],
  ["one", 1, false],
  ["two", 2, false],
  ["complete", 2, true],
] as const

describe("虚构学生夹具的真实前课状态", () => {
  it.each(STAGES)("%s 的初版、轮次、当前图和连读", async (stage, rounds, completed) => {
    const portfolio = await makeLesson6Portfolio(stage)
    expect(computeModule2Lesson4Gates(portfolio).completed).toBe(true)
    expect(portfolio.lesson5 === null).toBe(stage === "unstarted")
    expect(listCountedLesson5Rounds(portfolio)).toHaveLength(rounds)
    expect(computeModule2Lesson5Completed(portfolio)).toBe(completed)
    expect(portfolio.lesson4?.check1.selectedPanels?.turnVersionId).toBe("fixture-turn")
    expect(portfolio.selectedVersions.turn).toBe(rounds ? "fixture-turn-b" : "fixture-turn")
  })
})

describe("第六课入口按初版和当前选图判断", () => {
  it.each(STAGES)("%s 可进课时 6，保留前课所有数据", async (stage, _rounds, lesson5Completed) => {
    const { computeModule2Lesson6Entry } = await import("../lesson6-selectors")
    const portfolio = await makeLesson6Portfolio(stage)
    const before = structuredClone(portfolio)
    expect(computeModule2Lesson6Entry(portfolio, READY)).toMatchObject({
      canEnter: true, lesson5Completed, reason: "",
    })
    expect(portfolio).toEqual(before)
  })

  it("无档案、空档、教学原作、换源后仍有完成标记的档案均不得进入", async () => {
    const { computeModule2Lesson6Entry } = await import("../lesson6-selectors")
    const done = await makeLesson6Portfolio("complete")
    const teaching = { ...done, sourceSnapshot: { ...done.sourceSnapshot!, isTeachingSample: true } }
    const changed = { ...done, sourceSnapshot: { ...done.sourceSnapshot!, id: "different-story" } }
    for (const portfolio of [null, createNewModule2Portfolio(), teaching, changed]) {
      const entry = computeModule2Lesson6Entry(portfolio, READY)
      expect(entry.canEnter).toBe(false)
      expect(entry.reason.trim()).not.toBe("")
    }
  })

  it.each([1, 2, 3])("课时 %i 的确认失效时，前课完成缓存不能放行", async lesson => {
    const { computeModule2Lesson6Entry } = await import("../lesson6-selectors")
    const portfolio = await makeLesson6Portfolio("complete")
    if (lesson === 1) portfolio.storyboard.confirmedAt = null
    if (lesson === 2) portfolio.lesson2!.sharedConfirmation = null
    if (lesson === 3) portfolio.lesson3!.connectionReview.confirmedAt = null
    const entry = computeModule2Lesson6Entry(portfolio, READY)
    expect(entry.canEnter).toBe(false)
    expect(entry.reason).toContain("课时 " + lesson)
  })

  it("第四课尚未开始或有完成标记但缺 Check 1，均提示核对初版", async () => {
    const { computeModule2Lesson6Entry } = await import("../lesson6-selectors")
    const done = await makeLesson6Portfolio("complete")
    done.lesson4!.check1.confirmedAt = null
    for (const portfolio of [(await loadLesson6Source()).portfolio, done]) {
      const entry = computeModule2Lesson6Entry(portfolio, READY)
      expect(entry.canEnter).toBe(false)
      expect(entry.reason).toContain("课时 4")
      expect(entry.reason).toContain("初版")
    }
  })

  it("仅伪造第五课完成缓存，不影响入场，也不算真正完成", async () => {
    const { computeModule2Lesson6Entry } = await import("../lesson6-selectors")
    const portfolio = await makeLesson6Portfolio("two")
    portfolio.lesson5!.completed = true
    expect(computeModule2Lesson6Entry(portfolio, READY)).toMatchObject({ canEnter: true, lesson5Completed: false })
  })

  it("课时 5 换入的图无选定、跨格、跨故事或无主资产时，不能用初版替代", async () => {
    const { computeModule2Lesson6Entry } = await import("../lesson6-selectors")
    const portfolio = await makeLesson6Portfolio("one")
    const selected = portfolio.imageVersions.find(item => item.id === portfolio.selectedVersions.turn)!
    const without = structuredClone(portfolio)
    delete without.selectedVersions.turn
    const wrongSlot = { ...portfolio, selectedVersions: { ...portfolio.selectedVersions, turn: portfolio.selectedVersions.ending } }
    const differentStory = {
      ...portfolio,
      imageVersions: portfolio.imageVersions.map(item => item === selected ? { ...item, sourceSnapshotId: "other-story" } : item),
    }
    const noAsset = { ...portfolio, assetIds: portfolio.assetIds.filter(id => id !== selected.mainAssetId) }
    for (const invalid of [without, wrongSlot, differentStory, noAsset]) {
      expect(computeModule2Lesson6Entry(invalid, READY).canEnter).toBe(false)
    }
  })

  it("正在验图时不能抢先进入或报图损坏", async () => {
    const { computeModule2Lesson6Entry } = await import("../lesson6-selectors")
    const entry = computeModule2Lesson6Entry(await makeLesson6Portfolio(), { status: "loading" })
    expect(entry).toMatchObject({ canEnter: false, loading: true, slot: null })
  })

  it.each(["missing", "failed"] as const)("逐格定位主图异常 %s", async status => {
    const { computeModule2Lesson6Entry } = await import("../lesson6-selectors")
    const portfolio = await makeLesson6Portfolio("complete")
    const slots = ["opening", "development", "turn", "ending"] as const
    for (const [index, slot] of slots.entries()) {
      const entry = computeModule2Lesson6Entry(portfolio, { status, slot })
      expect(entry).toMatchObject({ canEnter: false, loading: false, slot })
      expect(entry.reason).toContain("第 " + (index + 1) + " 格")
    }
  })
})
