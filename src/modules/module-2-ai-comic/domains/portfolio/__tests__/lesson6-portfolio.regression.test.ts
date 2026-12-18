/**
 * 文件说明：模块二档案从第五课到第六课的兼容与证据回归。
 * 职责：验证第五课旧四关、换原作和换图后的历史排版、损坏引用及真实打包器往返。
 * 更新触发：版本迁移、图片来源、排版字段或核对快照规则变化时同步调整。
 */

import { IDBFactory } from "fake-indexeddb"
import { beforeAll, describe, expect, it } from "vitest"
import { createManualNovelDraft } from "../../../features/source-import/novel-draft"
import { readCqpackArchive } from "../../../features/learning-package/package-read"
import { unzipCqpack } from "../../../features/learning-package/package-zip"
import { prepareModule2LearningPackage } from "../../../features/learning-package/prepare-learning-package"
import { createModule2DbProvider } from "../../../infra/persistence/indexeddb/connection"
import { Module2PortfolioRepository } from "../../../infra/persistence/repositories/portfolio.repository"
import { confirmModule2SourceImportDraft } from "../lesson1-update"
import { readModule2Portfolio } from "../lesson2-update"
import { migrateModule2PortfolioV5ToV6 } from "../migrate"
import {
  createEmptyFourParts,
  createNewModule2Portfolio,
  type FourPart,
  type Lesson6Caption,
  type Lesson6Composition,
  type Module2Lesson6State,
  type Module2Portfolio,
  type Module2PortfolioV5,
} from "../types"
import { decodeModule2Portfolio, validateModule2PortfolioV5, validateModule2PortfolioV6 } from "../validate"
import { loadLesson6Source, makeLesson6Portfolio } from "./lesson6-fixtures"

const NOW = "2026-12-17T03:00:00.000Z"

function historicalV5(portfolio: Module2Portfolio): Module2PortfolioV5 {
  const { lesson6, ...rest } = portfolio
  expect(lesson6).toBeNull()
  return { ...rest, schemaVersion: 5 }
}

function withFinal(portfolio: Module2Portfolio): Module2Portfolio & { lesson6: Module2Lesson6State } {
  const panel = (slot: FourPart) => {
    const version = portfolio.imageVersions.find(image => image.id === portfolio.selectedVersions[slot])!
    return { versionId: version.id, mainAssetId: version.mainAssetId }
  }
  const read: Lesson6Composition = {
    sourceId: portfolio.sourceSnapshot!.id,
    panels: { opening: panel("opening"), development: panel("development"), turn: panel("turn"), ending: panel("ending") },
    draft: {
      title: "窗边的翅膀", byline: "", layout: "grid2x2",
      captions: createEmptyFourParts<Lesson6Caption>(() => ({
        text: "", kind: "narration", position: "below", scale: "regular",
      })),
    },
    layoutVersion: 1,
  }
  const accepted = structuredClone(read)
  accepted.draft.captions.ending = { text: "我能飞了！", kind: "speech", position: "top", scale: "large" }
  const reflection = "同桌看出它在飞，我在最后一格加了一句。"
  const statement = "发条鸟飞出了阁楼。"
  const check2 = { read, accepted, reflection, confirmedAt: NOW }
  return {
    ...portfolio,
    lesson6: {
      contentVersion: 1, step: 4, basedOnSourceId: read.sourceId,
      draft: structuredClone(accepted.draft), statement, reflectionDraft: reflection, check2,
      final: { work: structuredClone(accepted), check2: structuredClone(check2), statement, confirmedAt: NOW },
    },
  }
}

describe("v5 档案与第五课旧四关兼容", () => {
  it("v5 严格校验保留旧关号，迁移后复核 v6，不改变旧档案或伪造第六课", async () => {
    const original = historicalV5(await makeLesson6Portfolio("complete"))
    original.lesson5 = { ...original.lesson5!, contentVersion: 1, step: 4 }
    const before = structuredClone(original)
    const parsed = validateModule2PortfolioV5(original)
    if (!parsed.ok) throw new Error(parsed.errors.join("\n"))
    expect(parsed.value).toEqual(before)
    const upgraded = migrateModule2PortfolioV5ToV6(parsed.value)
    expect(upgraded).toEqual({
      ...before, schemaVersion: 6, lesson6: null,
      lesson5: { ...before.lesson5, contentVersion: 2, step: 5 },
    })
    expect(upgraded.imageVersions[0]).not.toBe(parsed.value.imageVersions[0])
    expect(validateModule2PortfolioV6(original).ok).toBe(false)
    expect(validateModule2PortfolioV5(upgraded)).toMatchObject({ ok: false, reason: "future-version" })
    expect(readModule2Portfolio(original)).toEqual({ ok: true, value: upgraded })
    expect(decodeModule2Portfolio(upgraded)).toEqual({ ok: true, value: upgraded })
    expect(original).toEqual(before)
  })

  it("旧比较关映射到第四关，五关版第四关保留，损坏的旧稿在映射前拒绝", async () => {
    const base = historicalV5(await makeLesson6Portfolio("zero"))
    const historical = { ...base, lesson5: { ...base.lesson5!, contentVersion: 1, step: 3 } }
    const current = { ...base, lesson5: { ...base.lesson5!, contentVersion: 2, step: 4 } }
    for (const input of [historical, current]) {
      expect(decodeModule2Portfolio(input)).toMatchObject({
        ok: true, value: { schemaVersion: 6, lesson5: { contentVersion: 2, step: 4 }, lesson6: null },
      })
    }
    const invalid = { ...historical, lesson5: { ...historical.lesson5, step: 5 } }
    expect(validateModule2PortfolioV5(invalid).ok).toBe(false)
    expect(decodeModule2Portfolio(invalid)).toMatchObject({ ok: false, reason: "invalid" })
  })

  it("新档的第六课为空且不可省略，未知高版本不改写输入", () => {
    const created = createNewModule2Portfolio(undefined, NOW)
    expect(created).toMatchObject({ schemaVersion: 6, lesson6: null })
    const { lesson6, ...missing } = created
    expect(lesson6).toBeNull()
    expect(decodeModule2Portfolio(missing).ok).toBe(false)
    expect(decodeModule2Portfolio(Object.assign(Object.create({ lesson6: null }), missing)).ok).toBe(false)
    expect(decodeModule2Portfolio({ ...created, lesson4: undefined }).ok).toBe(false)
    expect(decodeModule2Portfolio({ ...created, lesson5: undefined }).ok).toBe(false)
    expect(decodeModule2Portfolio({ ...created, lesson4: { contentVersion: 0 } }).ok).toBe(false)
    const future = { ...created, schemaVersion: 7, lesson6: { future: "保留" } }
    const before = structuredClone(future)
    expect(decodeModule2Portfolio(future)).toMatchObject({ ok: false, reason: "future-version" })
    expect(future).toEqual(before)
  })
})

describe("第六课排版、试读和定稿的存档边界", () => {
  let base: ReturnType<typeof withFinal>
  beforeAll(async () => { base = withFinal(await makeLesson6Portfolio("complete")) })

  it("允许留白和未完成的草稿，确认后再修改正文、反馈或说明不抹去原证据", () => {
    const next = structuredClone(base)
    next.lesson6.draft.title = ""
    next.lesson6.draft.byline = "小羽"
    next.lesson6.draft.captions.ending.text = ""
    next.lesson6.reflectionDraft = ""
    next.lesson6.statement = ""
    next.lesson6.check2!.reflection = "这次只保留最后的画面。"
    next.lesson6.final!.work.draft.captions.opening.position = "bottom"
    expect(decodeModule2Portfolio(next)).toEqual({ ok: true, value: next })
    next.lesson6.check2 = null
    next.lesson6.final = null
    next.lesson6.step = 2
    expect(decodeModule2Portfolio(next)).toEqual({ ok: true, value: next })
  })

  it("先替换选图，再确认新原作，保留绑定旧原作和原图的快照", () => {
    const changed = structuredClone(base)
    changed.selectedVersions.turn = "fixture-turn-c"
    expect(decodeModule2Portfolio(changed)).toEqual({ ok: true, value: changed })
    expect(readModule2Portfolio(changed)).toMatchObject({
      ok: true, value: { selectedVersions: { turn: "fixture-turn-c" }, lesson6: base.lesson6 },
    })
    changed.sourceImportDraft = createManualNovelDraft(
      { filename: null, importedAt: NOW, sourceFileSha256: null },
      { storyTitle: "雨后的球场", parts: { opening: "大雨。", development: "雨停了。", turn: "场地干了。", ending: "开始比赛。" } },
    )
    const swapped = confirmModule2SourceImportDraft(changed, { snapshotId: "new", student: changed.student, now: NOW })
    if (!swapped.ok) throw new Error(swapped.reason)
    expect(swapped.outcome).toBe("switched")
    const decoded = readModule2Portfolio(swapped.portfolio)
    if (!decoded.ok) throw new Error(decoded.errors.join("\n"))
    expect(decoded.value.sourceSnapshot?.id).toBe("new")
    expect(decoded.value.lesson6).toEqual(base.lesson6)
    expect(decoded.value.lesson6!.final!.work.panels.turn.versionId).toBe("fixture-turn-b")
    // 换原作会按课时 4 的既有规则解除转、合的跨原作选定，保留旧版本与快照。
    expect(decoded.value.selectedVersions.turn).toBeUndefined()
    expect(decoded.value.selectedVersions.ending).toBeUndefined()
    expect(decoded.value.imageVersions).toEqual(changed.imageVersions)
    expect(decoded.value.sourceHistory).toContainEqual(base.sourceSnapshot)
    expect(decoded.value.lesson6!.final!.work).not.toBe(swapped.portfolio.lesson6!.final!.work)
  })

  it("同一槽位的另一幅合法图也不能在一次试读中途替换", () => {
    const next = structuredClone(base)
    const alternate = next.imageVersions.find(item => item.id === "fixture-turn-c")!
    next.lesson6.check2!.accepted.panels.turn = { versionId: alternate.id, mainAssetId: alternate.mainAssetId }
    expect(decodeModule2Portfolio(next)).toMatchObject({ ok: false, errors: [expect.stringContaining("试读期间")] })
  })

  it("不能将另一篇已归档原作的版本、生成记录或教学样例伪装为本篇作品", () => {
    const next = structuredClone(base)
    next.sourceHistory.push({ ...next.sourceSnapshot!, id: "other" })
    const turn = next.imageVersions.find(item => item.id === "fixture-turn-b")!
    turn.lesson5Context!.sourceSnapshotId = "other"
    expect(decodeModule2Portfolio(next).ok).toBe(false)
    turn.sourceSnapshotId = "other"
    expect(decodeModule2Portfolio(next).ok).toBe(false)
    const sample = { ...base, sourceSnapshot: { ...base.sourceSnapshot!, isTeachingSample: true } }
    expect(decodeModule2Portfolio(sample).ok).toBe(false)
  })

  it.each<[string, (state: Module2Lesson6State) => void]>([
    ["正文版本", state => Object.assign(state, { contentVersion: 2 })],
    ["关号", state => Object.assign(state, { step: 5 })],
    ["原作", state => { state.basedOnSourceId = "foreign" }],
    ["缺失确认键", state => { Reflect.deleteProperty(state, "check2") }],
    ["缺失四格键", state => { Reflect.deleteProperty(state.draft.captions, "opening") }],
    ["多余四格键", state => Object.assign(state.check2!.read.panels, { extra: null })],
    ["未知私有字段", state => Object.assign(state.draft, { moodleUser: "unknown" })],
    ["版式", state => Object.assign(state.draft, { layout: "single" })],
    ["类型", state => Object.assign(state.draft.captions.turn, { kind: "label" })],
    ["位置", state => Object.assign(state.draft.captions.turn, { position: "left" })],
    ["字号", state => Object.assign(state.draft.captions.turn, { scale: "tiny" })],
    ["文字类型", state => Object.assign(state.draft.captions.turn, { text: 1 })],
    ["笔名超长", state => { state.draft.byline = "名".repeat(65) }],
    ["内嵌图", state => { state.reflectionDraft = "data:image/png;base64,bad" }],
    ["临时地址", state => { state.draft.title = "blob:xxx" }],
    ["时间", state => { state.check2!.confirmedAt = "昨天" }],
    ["空反思", state => { state.final!.check2.reflection = " " }],
    ["空说明", state => { state.final!.statement = "" }],
    ["空标题", state => {
      state.final!.work.draft.title = ""
      state.final!.check2.accepted.draft.title = ""
    }],
    ["布局版本", state => Object.assign(state.check2!.read, { layoutVersion: 2 })],
    ["作品来源", state => { state.final!.work.sourceId = "foreign" }],
    ["不存在的版本", state => { state.check2!.read.panels.opening.versionId = "missing" }],
    ["错位", state => { state.check2!.read.panels.opening = state.check2!.read.panels.turn }],
    ["主图编号", state => { state.check2!.accepted.panels.turn.mainAssetId = "bad" }],
    ["错误主图", state => { state.final!.work.panels.turn.mainAssetId = state.final!.work.panels.ending.mainAssetId }],
    ["定稿与同次核对不符", state => { state.final!.work.draft.captions.ending.scale = "regular" }],
  ])("拒绝损坏的%s，输入不变", (_name, mutate) => {
    const input = structuredClone(base)
    mutate(input.lesson6)
    const before = structuredClone(input)
    expect(readModule2Portfolio(input)).toMatchObject({ ok: false, reason: "invalid" })
    expect(input).toEqual(before)
  })
})

it("真实打包器保存、在新库恢复并再导出，外层仍是 v1，旧图和定稿未丢失", async () => {
  const source = await loadLesson6Source()
  const [a, b, c] = source.assets.map(asset => asset.assetId)
  const portfolio = withFinal(await makeLesson6Portfolio("complete", { turn: a, ending: b, turnB: c, turnC: b }))
  portfolio.selectedVersions.turn = "fixture-turn-c"
  const repository = () => new Module2PortfolioRepository(createModule2DbProvider(new IDBFactory()))
  const first = repository()
  await first.replaceAtomically(portfolio, source.assets)
  async function exportAndRead(repo: Module2PortfolioRepository) {
    const saved = await repo.getActivePortfolio()
    if (!saved) throw new Error("未能恢复")
    const prepared = await prepareModule2LearningPackage({
      flush: async () => saved, readSnapshot: id => repo.readExportSnapshot(id), now: new Date(NOW),
    })
    if (!prepared.ok) throw new Error(prepared.diagnostic)
    const entries = unzipCqpack(prepared.bytes)
    const manifest = JSON.parse(new TextDecoder().decode(entries.find(item => item.path === "manifest.json")!.bytes))
    expect(manifest).toMatchObject({ version: 1, snapshotRevision: saved.revision })
    const roundTrip = await readCqpackArchive(prepared.bytes, NOW)
    expect(roundTrip.portfolio).toMatchObject({ schemaVersion: 6, revision: saved.revision, lesson6: portfolio.lesson6 })
    expect(roundTrip.portfolio.selectedVersions.turn).toBe("fixture-turn-c")
    expect(roundTrip.assets.map(asset => asset.assetId).sort()).toEqual([a, b, c].sort())
    return roundTrip
  }
  const imported = await exportAndRead(first)
  const second = repository()
  await second.replaceAtomically(imported.portfolio, imported.assets)
  await exportAndRead(second)
})
