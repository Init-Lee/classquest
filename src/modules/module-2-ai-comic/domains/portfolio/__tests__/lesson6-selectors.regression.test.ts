/**
 * 文件说明：课时 6 的当前选图与课时 5 进度提示回归。
 * 职责：锁定合法选图、失效引用的定位和初版投影边界。
 * 更新触发：当前四格或第五课核对规则变化时同步更新。
 */

import { describe, expect, it } from "vitest"
import { computeModule2Lesson6Entry, selectLesson6MainAssets } from "../lesson6-selectors"
import { makeLesson6Portfolio } from "./lesson6-fixtures"

const READY = { status: "ready" } as const

describe("课时 6 当前四图与核对提示", () => {
  it("换图后只取根级选图，保留四格初版与两轮选择记录", async () => {
    const portfolio = await makeLesson6Portfolio("two")
    const before = structuredClone(portfolio)
    const result = selectLesson6MainAssets(portfolio)
    expect(result.status).toBe("selected")
    if (result.status !== "selected") throw new Error("应当选齐四格")
    const current = portfolio.imageVersions.find(item => item.id === "fixture-turn-b")!
    const initial = portfolio.imageVersions.find(item => item.id === "fixture-turn")!
    expect(result.mainAssetIds.turn).toBe(current.mainAssetId)
    expect(result.mainAssetIds.turn).not.toBe(initial.mainAssetId)
    expect(computeModule2Lesson6Entry(portfolio, READY).lesson5Hint).toContain("连读")
    expect(portfolio).toEqual(before)
  })

  it.each(["unstarted", "zero", "one", "complete"] as const)("按 %s 的实际核实轮次提示，未开始不推断历史", async stage => {
    const portfolio = await makeLesson6Portfolio(stage)
    const { lesson5Hint } = computeModule2Lesson6Entry(portfolio, READY)
    if (stage === "unstarted") expect(lesson5Hint).toBe("第 5 课还有核对未完成。")
    if (stage === "zero") expect(lesson5Hint).toContain("2 轮")
    if (stage === "one") expect(lesson5Hint).toContain("1 轮")
    if (stage === "complete") expect(lesson5Hint).toBe("")
  })

  it("去掉选版登记时不能把课时 5 新图当作已核对的初版", async () => {
    const portfolio = await makeLesson6Portfolio("one")
    portfolio.lesson5!.selectionPromotions = []
    expect(computeModule2Lesson6Entry(portfolio, READY)).toMatchObject({ canEnter: false, reason: expect.stringContaining("初版") })
  })

  it("选图重复、生成上下文错误或伪造主图编号都定位到转格", async () => {
    const portfolio = await makeLesson6Portfolio("one")
    const version = portfolio.imageVersions.find(item => item.id === portfolio.selectedVersions.turn)!
    const invalidAssetId = "sha256:bad"
    const invalid = [
      { ...portfolio, imageVersions: [...portfolio.imageVersions, { ...version }] },
      {
        ...portfolio,
        imageVersions: portfolio.imageVersions.map(item => item !== version ? item : {
          ...version, lesson5Context: { ...version.lesson5Context!, sourceSnapshotId: "unrelated" },
        }),
      },
      {
        ...portfolio,
        imageVersions: portfolio.imageVersions.map(item => item !== version ? item : { ...version, mainAssetId: invalidAssetId }),
        assetIds: [...portfolio.assetIds, invalidAssetId],
      },
    ]
    for (const p of invalid) {
      expect(computeModule2Lesson6Entry(p, READY)).toMatchObject({
        canEnter: false, slot: "turn", repairPath: "/module/2/lesson/4/step/2",
      })
    }
  })

  it("初版仍在而起格的选图缺失时，给出具体的修复入口", async () => {
    const portfolio = await makeLesson6Portfolio()
    delete portfolio.selectedVersions.opening
    expect(computeModule2Lesson6Entry(portfolio)).toMatchObject({
      canEnter: false, loading: false, slot: "opening", repairPath: "/module/2/lesson/3/step/2",
    })
  })
})
