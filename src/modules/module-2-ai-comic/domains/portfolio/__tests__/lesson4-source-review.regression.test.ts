/**
 * 文件说明：课时 4 首次开启时，旧版小说选图的复验。
 * 职责：利用虚构的 v3 学习包区分可沿用、需拦截、无需处理的画面。
 * 更新触发：图片归属、旧包迁移或前三课门禁变化时同步更新。
 */
import { describe, expect, it } from "vitest"
import { loadLesson6Source } from "./lesson6-fixtures"
import { computeModule2Lesson3Gates } from "../lesson3-selectors"
import { canStartModule2Lesson4, confirmModule2Lesson4Context } from "../lesson4-update"
import { getLesson4SourceReview, startLesson4WithReviewedImages } from "../lesson4-source-review"
import { decodeModule2Portfolio } from "../validate"
import type { Module2Portfolio } from "../types"

const now = "2026-12-18T04:00:00.000Z"
const slots = ["character-reference", "opening", "development"] as const
async function fixture(affected: readonly string[]) {
  const { portfolio: p } = await loadLesson6Source()
  const previous = { ...p.sourceSnapshot!, id: "prior-novel", storyTitle: "先前的版本" }
  p.sourceHistory = [previous]
  for (const v of p.imageVersions) {
    if (!affected.includes(v.slot)) continue
    v.sourceSnapshotId = previous.id
    const context = v.lesson2Context ?? v.lesson3Context
    if (context) context.sourceSnapshotId = previous.id
  }
  return { p, previous, options: { readabilityVerified: true, readableAssetIds: new Set(p.assetIds) } }
}

function review(p: Module2Portfolio) {
  const result = getLesson4SourceReview(p, { readabilityVerified: true, readableAssetIds: new Set(p.assetIds) })
  if (result?.kind !== "review") throw new Error("没有出现逐图确认")
  return result
}

describe("首次进入课时 4 时的旧版选图", () => {
  it.each([...slots.map(slot => [slot]), [...slots]].map(affected => ({ affected })))(
    "学生确认后才允许使用旧版的 $affected", async ({ affected }) => {
      const { p, options } = await fixture(affected)
      const initial = structuredClone(p)
      expect(computeModule2Lesson3Gates(p, options).completed).toBe(true)
      expect(canStartModule2Lesson4(p, options)).toBe(false)
      const pending = review(p)
      expect(pending.items.map(v => v.slot)).toEqual(affected)
      const ids = new Set(pending.items.map(v => v.version.id))
      const result = startLesson4WithReviewedImages(p, pending.key, ids, options, now)
      expect(p).toEqual(initial)
      expect(result.lesson4?.step).toBe(1)
      expect(result.lesson4?.contextConfirmation).toBeNull()
      expect(result.lesson4?.completed).toBe(false)
      expect(result.imageVersions).toEqual(p.imageVersions.map(v =>
        ids.has(v.id) ? { ...v, sourceSnapshotId: p.sourceSnapshot!.id } : v))
      for (const k of ["selectedVersions", "assetIds", "lesson1", "lesson2", "lesson3", "sourceHistory"] as const) {
        expect(result[k]).toEqual(initial[k])
      }
      expect(computeModule2Lesson3Gates(result, options).completed).toBe(true)
      expect(getLesson4SourceReview(result, options)).toBeNull()
      expect(() => startLesson4WithReviewedImages(result, pending.key, ids, options, now)).toThrow()
      const decoded = decodeModule2Portfolio(JSON.parse(JSON.stringify(result)))
      expect(decoded.ok).toBe(true)
      expect(confirmModule2Lesson4Context(result, now, options).ok).toBe(true)
    })

  it("不碰未选用的旧版和已经正常的档案", async () => {
    const { p, options, previous } = await fixture([])
    expect(getLesson4SourceReview(p, options)).toBeNull()
    p.imageVersions.push({ ...p.imageVersions[0], id: "unused", sourceSnapshotId: previous.id })
    expect(getLesson4SourceReview(p, options)).toBeNull()
    expect(canStartModule2Lesson4(p, options)).toBe(true)
  })

  it("不能确认其他学生、教学样例或无法追溯的画面", async () => {
    const { p, previous, options } = await fixture(["opening"])
    previous.student = { ...previous.student, classSeatCode: "9999" }
    expect(getLesson4SourceReview(p, options)?.kind).toBe("blocked")
    previous.student = { ...p.student }
    previous.isTeachingSample = true
    expect(getLesson4SourceReview(p, options)?.kind).toBe("blocked")
    p.sourceHistory = []
    expect(getLesson4SourceReview(p, options)?.kind).toBe("blocked")
  })

  it("未读到图片或尚未完成第三课时保持原有门禁", async () => {
    const { p, options } = await fixture(["opening"])
    expect(getLesson4SourceReview(p, { readabilityVerified: false })).toBeNull()
    expect(getLesson4SourceReview(p, { ...options, readableAssetIds: new Set() })).toBeNull()
    p.lesson3!.connectionReview.confirmedAt = null
    expect(getLesson4SourceReview(p, options)).toBeNull()
  })

  it("拒绝遗漏、替换选图或使用旧的确认状态", async () => {
    const { p, options } = await fixture(slots)
    const pending = review(p)
    const ids = new Set(pending.items.map(i => i.version.id))
    const apply = () => startLesson4WithReviewedImages(p, pending.key, ids, options, now)
    const first = pending.items[0].version.id
    ids.delete(first)
    expect(apply).toThrow()
    ids.add("not-selected")
    expect(apply).toThrow()
    ids.delete("not-selected")
    ids.add(first)
    p.revision++
    expect(apply).toThrow()
    expect(p.lesson4).toBeNull()
  })
})
