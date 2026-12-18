/**
 * 文件说明：模块 2 课时 2 数据闭环回归。
 * 职责：用旧 v1 完成档案核对迁移、损坏拒绝、往返、视觉方向独立、门禁重算和复核语义，对应验收 A01—A10 的可观察结果。
 * 更新触发：课时 2 字段、迁移、门禁或失效规则变化时，需要同步更新本文件。
 */

import { readFileSync } from "node:fs"
import { IDBFactory } from "fake-indexeddb"
import { describe, expect, it } from "vitest"
import { createModule2DbProvider } from "@/modules/module-2-ai-comic/infra/persistence/indexeddb/connection"
import { Module2PortfolioRepository } from "@/modules/module-2-ai-comic/infra/persistence/repositories/portfolio.repository"
import { addModule2ImageVersion, buildModule2Lesson2ImageVersion } from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import {
  confirmModule2SourceImportDraft,
  confirmModule2Storyboard,
  saveModule2SourceImportDraft,
  setModule2SceneSentence,
  setModule2VisualWords,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
import {
  acknowledgeModule2Lesson2Context,
  confirmModule2Lesson2Appearance,
  confirmModule2Lesson2Character,
  confirmModule2Lesson2ReferenceReview,
  confirmModule2Lesson2SharedSettings,
  clearUnconfirmedModule2Lesson2StarterPalette,
  initializeModule2Lesson2,
  markModule2Lesson2PalettePromptCopied,
  readModule2Portfolio,
  selectModule2Lesson2ReferenceVersion,
  setModule2Lesson2CharacterLabel,
  setModule2Lesson2CharacterTraits,
  setModule2Lesson2Palette,
  setModule2Lesson2PromptDraft,
  setModule2Lesson2VisualReason,
  setModule2Lesson2VisualWords,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import {
  canResumeModule2Lesson2,
  computeModule2Lesson2Gates,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { decodeModule2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/validate"
import type { Module2Portfolio, Module2StoredAsset, SourceImportDraft } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { sha256Hex } from "@/modules/module-2-ai-comic/features/assets/sha256"
import { prepareModule2LearningPackage } from "@/modules/module-2-ai-comic/features/learning-package/prepare-learning-package"
import { readCqpackArchive } from "@/modules/module-2-ai-comic/features/learning-package/package-read"
import { unzipCqpack } from "@/modules/module-2-ai-comic/features/learning-package/package-zip"

const NOW = "2026-10-27T08:00:00.000Z"
const LATER = "2026-10-27T09:00:00.000Z"
const LEGACY_PATH = ".cursor/skills/build-classquest-module2-lesson2/assets/legacy-v1-completed.json"

function legacyRaw(): Record<string, unknown> {
  return JSON.parse(readFileSync(LEGACY_PATH, "utf8")) as Record<string, unknown>
}

function mustPortfolio(result: { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }): Module2Portfolio {
  if (!result.ok) throw new Error(result.reason)
  return result.portfolio
}

function mustDecoded(input: unknown): Module2Portfolio {
  const result = decodeModule2Portfolio(input)
  if (!result.ok) throw new Error(result.errors.join("\n"))
  return result.value
}

function mustRead(input: unknown): Module2Portfolio {
  const result = readModule2Portfolio(input)
  if (!result.ok) throw new Error(result.errors.join("\n"))
  return result.value
}

function startedFromLegacy(): Module2Portfolio {
  return mustPortfolio(initializeModule2Lesson2(mustRead(legacyRaw()), NOW))
}

/** 旧档已有修订号，先确认导入，再用本机返回的修订号继续第二课。 */
async function restoreLegacy(repo: Module2PortfolioRepository): Promise<Module2Portfolio> {
  const previous = mustRead(legacyRaw())
  const { revision } = await repo.replaceAtomically(previous, [])
  return mustPortfolio(initializeModule2Lesson2({ ...previous, revision }, NOW))
}

function draftFrom(portfolio: Module2Portfolio, storyTitle: string): SourceImportDraft {
  const source = portfolio.sourceSnapshot
  if (!source) throw new Error("没有来源")
  return {
    origin: source.origin,
    filename: source.filename,
    sourceFileSha256: source.sourceFileSha256,
    importedAt: source.importedAt,
    sourceConfirmedAt: source.sourceConfirmedAt,
    student: { ...source.student },
    storyTitle,
    parts: { ...source.parts },
    isTeachingSample: source.isTeachingSample,
    importNote: source.importNote,
  }
}

const ONE_PIXEL_PNG = Uint8Array.from(atob(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
), char => char.charCodeAt(0))

async function referenceAsset(): Promise<Module2StoredAsset> {
  const sha256 = await sha256Hex(ONE_PIXEL_PNG)
  return {
    assetId: `sha256:${sha256}`,
    blob: new Blob([ONE_PIXEL_PNG], { type: "image/png" }),
    mime: "image/png",
    byteLength: ONE_PIXEL_PNG.byteLength,
    width: 1,
    height: 1,
    sha256,
    createdAt: NOW,
  }
}

function attachReference(portfolio: Module2Portfolio, assetId: string, prompt = "花园小径的实际提示词"): Module2Portfolio {
  const sourceId = portfolio.sourceSnapshot?.id
  const lesson2 = portfolio.lesson2
  if (!sourceId || !lesson2) throw new Error("还不能挂参考图")
  const version = buildModule2Lesson2ImageVersion({
    id: "ref-1",
    slot: "character-reference",
    sourceSnapshotId: sourceId,
    mainAssetId: assetId,
    originalAssetId: assetId,
    prompt,
    referenceAssetIds: [],
    createdAt: NOW,
    toolLabel: "外部工具",
    note: "",
    lesson2Context: {
      sourceSnapshotId: lesson2.context.sourceSnapshotId,
      storyboardSnapshot: { ...lesson2.context.storyboardSnapshot },
      settingsSnapshot: {
        characterLabel: "小禾",
        traits: ["深色短发", "蓝色外套", "浅色内搭"],
        visualWords: ["温暖", "简洁"],
        paletteHexes: ["#34495E", "#F2E8D5", "#D8A66A"],
        referenceStyleId: null,
        supportingNote: "",
      },
    },
  })
  const added = addModule2ImageVersion(portfolio, version).portfolio
  return mustPortfolio(selectModule2Lesson2ReferenceVersion(added, version.id))
}

function readyCharacter(portfolio: Module2Portfolio): Module2Portfolio {
  const labeled = mustPortfolio(setModule2Lesson2CharacterLabel(portfolio, "小禾"))
  const traits = mustPortfolio(setModule2Lesson2CharacterTraits(labeled, ["深色短发", "蓝色外套", "浅色内搭"]))
  return mustPortfolio(confirmModule2Lesson2Character(traits, NOW))
}

function readyAppearance(portfolio: Module2Portfolio): Module2Portfolio {
  const character = readyCharacter(portfolio)
  // 夹具里学生已经选好的三色，用来走完后面的关。不是页面上的起步建议。
  const colored = mustPortfolio(setModule2Lesson2Palette(character, [
    { hex: "#34495E", label: "" },
    { hex: "#F2E8D5", label: "" },
    { hex: "#D8A66A", label: "" },
  ]))
  const copied = mustPortfolio(markModule2Lesson2PalettePromptCopied(colored, NOW))
  return mustPortfolio(confirmModule2Lesson2Appearance(copied, NOW))
}

function completedLesson2(portfolio: Module2Portfolio, assetId: string): Module2Portfolio {
  const withImage = attachReference(readyAppearance(portfolio), assetId)
  const reviewed = mustPortfolio(confirmModule2Lesson2ReferenceReview(withImage, {
    featuresVisible: true,
    noObviousConflict: true,
    reusableForLaterFrames: true,
    choiceReason: "特征清楚，后面四格可以接着用。",
  }, NOW))
  return mustPortfolio(confirmModule2Lesson2SharedSettings(reviewed, NOW))
}

describe("A01 合法 v1 升级", () => {
  it("保留原字段、历史和 revision，lesson2 与 lesson3 为空，不自动完成课时 2", () => {
    const raw = legacyRaw()
    const before = JSON.stringify(raw)
    const decoded = mustDecoded(raw)
    expect(JSON.stringify(raw)).toBe(before)
    expect(decoded.schemaVersion).toBe(6)
    expect(decoded.id).toBe(raw.id)
    expect(decoded.revision).toBe(12)
    expect(decoded.lesson2).toBeNull()
    expect(decoded.lesson3).toBeNull()
    expect(decoded.lesson1.completedAt).toBe("2026-10-27T07:00:00.000Z")
    expect(decoded.student).toEqual(raw.student)
    expect(decoded.sourceHistory.map(item => item.id)).toEqual(["m2src-fixture-history"])
    expect(decoded.visualDirection.words).toEqual(["温暖", "简洁"])
    expect(decoded.assetIds).toEqual([])
    expect(computeModule2Lesson2Gates(decoded).completed).toBe(false)
  })

  it("旧图片版本只追加 legacy-v1，不改编号；再次解码不重复迁移", () => {
    const raw = legacyRaw()
    const assetId = `sha256:${"cd".repeat(32)}`
    raw.assetIds = [assetId]
    raw.imageVersions = [{
      id: "legacy-image",
      slot: "other",
      sourceSnapshotId: "m2src-fixture-current",
      mainAssetId: assetId,
      originalAssetId: assetId,
      prompt: "旧提示词",
      referenceAssetIds: [],
      createdAt: "2026-10-27T07:00:00.000Z",
      toolLabel: "",
      note: "",
    }]
    const once = mustDecoded(raw)
    expect(once.imageVersions[0]).toMatchObject({
      id: "legacy-image",
      prompt: "旧提示词",
      recordOrigin: "legacy-v1",
      lesson2Context: null,
      lesson3Context: null,
      promptConfirmedAt: null,
      lesson4Context: null,
    })
    expect(once.assetIds).toEqual([assetId])
    const twice = mustDecoded(once)
    expect(twice.imageVersions[0]?.recordOrigin).toBe("legacy-v1")
    expect(twice.revision).toBe(once.revision)
    expect(twice.lesson2).toBeNull()
    expect(twice.lesson3).toBeNull()
  })

  it("缺 completedAt 时读回保持 null，不用当前时间补造", () => {
    const raw = legacyRaw()
    const lesson1 = raw.lesson1 as { completedAt: string | null }
    lesson1.completedAt = null
    const read = mustRead(raw)
    expect(read.lesson1.completed).toBe(true)
    expect(read.lesson1.completedAt).toBeNull()
  })
})

describe("A02 损坏、未来版本和坏引用", () => {
  it("坏 v1、未来高版本和缺资产引用被拒绝，输入对象不变", () => {
    const broken = legacyRaw()
    const snapshot = broken.sourceSnapshot as { storyTitle: string }
    snapshot.storyTitle = " "
    const brokenBefore = JSON.stringify(broken)
    const brokenResult = decodeModule2Portfolio(broken)
    expect(brokenResult.ok).toBe(false)
    expect(JSON.stringify(broken)).toBe(brokenBefore)

    const future = { ...legacyRaw(), schemaVersion: 7, extra: { keep: true } }
    const futureBefore = JSON.stringify(future)
    const futureResult = decodeModule2Portfolio(future)
    expect(futureResult.ok).toBe(false)
    if (!futureResult.ok) expect(futureResult.reason).toBe("future-version")
    expect(JSON.stringify(future)).toBe(futureBefore)

    const missingAsset = legacyRaw()
    missingAsset.imageVersions = [{
      id: "dangling",
      slot: "other",
      sourceSnapshotId: "m2src-fixture-current",
      mainAssetId: `sha256:${"ab".repeat(32)}`,
      originalAssetId: `sha256:${"ab".repeat(32)}`,
      prompt: "",
      referenceAssetIds: [],
      createdAt: "2026-10-27T07:00:00.000Z",
      toolLabel: "",
      note: "",
    }]
    expect(decodeModule2Portfolio(missingAsset).ok).toBe(false)
  })

  it("缺上下文的 v2 不会被补成 legacy-v1", () => {
    const portfolio = mustDecoded(legacyRaw())
    const assetId = `sha256:${"ef".repeat(32)}`
    const bad = {
      ...portfolio,
      assetIds: [assetId],
      imageVersions: [{
        id: "upload-without-origin",
        slot: "character-reference",
        sourceSnapshotId: portfolio.sourceSnapshot?.id,
        mainAssetId: assetId,
        originalAssetId: assetId,
        prompt: "提示词",
        referenceAssetIds: [],
        createdAt: NOW,
        toolLabel: "",
        note: "",
        lesson2Context: null,
      }],
    }
    const before = JSON.stringify(bad)
    const result = decodeModule2Portfolio(JSON.parse(before) as unknown)
    expect(result.ok).toBe(false)
    expect(JSON.stringify(bad)).toBe(before)
    const explicitUpload = decodeModule2Portfolio({
      ...bad,
      imageVersions: [{ ...bad.imageVersions[0], recordOrigin: "lesson2-upload", lesson2Context: null }],
    })
    expect(explicitUpload.ok).toBe(false)
  })

  it("拒绝写入后，库里的旧档案保持原 revision", async () => {
    const factory = new IDBFactory()
    const repo = new Module2PortfolioRepository(createModule2DbProvider(factory))
    const portfolio = await restoreLegacy(repo)
    await repo.savePortfolio(portfolio)
    const saved = await repo.getActivePortfolio()
    await expect(repo.savePortfolio({ ...saved, schemaVersion: 7 } as unknown as Module2Portfolio)).rejects.toMatchObject({ kind: "invalid" })
    const loaded = await repo.getActivePortfolio()
    expect(loaded?.revision).toBe(saved?.revision)
    expect(loaded?.lesson2?.startedAt).toBe(NOW)
    expect(loaded?.student.studentName).toBe("测试学生甲（虚构）")
  })
})

describe("A03 保存、读取、导出、导入", () => {
  it("课时 2 字段、确认、版本和资产都还在，包外层仍是 version 1", async () => {
    const factory = new IDBFactory()
    const repo = new Module2PortfolioRepository(createModule2DbProvider(factory))
    const asset = await referenceAsset()
    const portfolio = completedLesson2(await restoreLegacy(repo), asset.assetId)
    await repo.saveImageVersion(portfolio, [asset])
    const loaded = await repo.getActivePortfolio()
    expect(loaded?.schemaVersion).toBe(6)
    expect(loaded?.lesson2?.character.label).toBe("小禾")
    expect(loaded?.lesson2?.appearance.palette.map(color => color.hex)).toEqual(["#34495E", "#F2E8D5", "#D8A66A"])
    expect(loaded?.lesson2?.completed).toBe(true)
    expect(loaded?.imageVersions[0]?.prompt).toBe("花园小径的实际提示词")
    expect(loaded?.imageVersions[0]?.recordOrigin).toBe("lesson2-upload")
    expect(loaded?.imageVersions[0]?.lesson2Context?.sourceSnapshotId).toBe(loaded?.sourceSnapshot?.id)
    expect(loaded?.visualDirection.words).toEqual(["温暖", "简洁"])

    const prepared = await prepareModule2LearningPackage({
      flush: async () => loaded!,
      readSnapshot: async () => repo.readExportSnapshot(),
      now: new Date("2026-10-27T10:00:00.000Z"),
    })
    expect(prepared.ok).toBe(true)
    if (!prepared.ok || !loaded) return
    const entries = unzipCqpack(prepared.bytes)
    const manifest = JSON.parse(new TextDecoder().decode(entries.find(entry => entry.path === "manifest.json")!.bytes)) as { version: number }
    const packed = JSON.parse(new TextDecoder().decode(entries.find(entry => entry.path === "portfolio.json")!.bytes)) as Module2Portfolio
    expect(manifest.version).toBe(1)
    expect(packed.schemaVersion).toBe(6)
    expect(packed.lesson2?.sharedConfirmation?.selectedVersionId).toBe("ref-1")
    const imported = await readCqpackArchive(prepared.bytes, LATER)
    expect(imported.preview.lesson2Started).toBe(true)
    expect(imported.preview.lesson2Completed).toBe(true)
    expect(imported.preview.referenceVersionCount).toBe(1)
    expect(imported.preview.lesson2Label).toBe("已完成")
    expect(imported.assets).toHaveLength(1)
    expect(new Uint8Array(await imported.assets[0].blob.arrayBuffer())).toEqual(new Uint8Array(await asset.blob.arrayBuffer()))
    expect(imported.portfolio.lesson2?.referenceReview?.choiceReason).toBe("特征清楚，后面四格可以接着用。")
    expect(imported.portfolio.revision).toBe(loaded.revision)
  })
})

describe("A04 首次复制视觉方向", () => {
  it("改本课后，课时 1 视觉方向和完成态不变，数组不共享", () => {
    const started = startedFromLegacy()
    const lesson2 = started.lesson2
    if (!lesson2) throw new Error("没有课时 2")
    expect(lesson2.initialVisualDirection.words).toEqual(["温暖", "简洁"])
    expect(lesson2.initialVisualDirection.confirmedAt).toBe("2026-10-27T07:00:00.000Z")
    expect(lesson2.appearance.words).toEqual(["温暖", "简洁"])
    expect(lesson2.appearance.reason).toBe(started.visualDirection.reason)
    expect(lesson2.appearance.confirmedAt).toBeNull()
    expect(lesson2.character.confirmedAt).toBeNull()
    expect(lesson2.appearance.palette).toEqual([])
    expect(lesson2.palettePromptCopiedAt).toBeNull()
    expect(computeModule2Lesson2Gates(started).step2).toBe(false)
    expect(lesson2.appearance.words).not.toBe(lesson2.initialVisualDirection.words)
    expect(lesson2.initialVisualDirection.words).not.toBe(started.visualDirection.words)

    const changed = mustPortfolio(setModule2Lesson2VisualWords(started, ["清冷", "细线"]))
    expect(changed.visualDirection).toEqual(started.visualDirection)
    expect(changed.lesson1.completed).toBe(true)
    expect(changed.lesson1.completedAt).toBe(started.lesson1.completedAt)
    expect(changed.lesson2?.initialVisualDirection.words).toEqual(["温暖", "简洁"])
    expect(changed.lesson2?.appearance.words).toEqual(["清冷", "细线"])
    expect(changed.lesson2?.appearance.words).not.toBe(changed.lesson2?.initialVisualDirection.words)
  })
})

describe("A05 不重复初始化，课时 1 改视觉词不锁课时 2", () => {
  it("再次进入、读回，或课时 1 后来改视觉词，都不覆盖本课", () => {
    const started = startedFromLegacy()
    const again = initializeModule2Lesson2(started, LATER)
    expect(again.ok && again.outcome).toBe("already-started")
    if (!again.ok) return
    expect(again.portfolio).toBe(started)
    expect(again.portfolio.lesson2?.startedAt).toBe(NOW)

    const reread = mustRead(started)
    expect(reread.lesson2?.startedAt).toBe(NOW)
    expect(reread.lesson2?.appearance.words).toEqual(["温暖", "简洁"])

    const lesson1Changed = setModule2VisualWords(started, ["另外", "一个"], LATER)
    expect(lesson1Changed.lesson1.completed).toBe(false)
    expect(canResumeModule2Lesson2(lesson1Changed)).toBe(true)
    expect(lesson1Changed.lesson2?.appearance.words).toEqual(["温暖", "简洁"])
    expect(lesson1Changed.lesson2?.initialVisualDirection.words).toEqual(["温暖", "简洁"])
    expect(computeModule2Lesson2Gates(readyAppearance(lesson1Changed)).step2).toBe(true)
    const replay = initializeModule2Lesson2(lesson1Changed, "2026-10-27T11:00:00.000Z")
    expect(replay.ok && replay.outcome).toBe("already-started")
  })
})

describe("A06 角色、风格、配色变化", () => {
  it("旧提示词和图片还在，核对失效后可以再核对同一张图", async () => {
    const asset = await referenceAsset()
    const done = completedLesson2(startedFromLegacy(), asset.assetId)
    const prompt = done.imageVersions[0]?.prompt
    const changed = mustPortfolio(setModule2Lesson2CharacterTraits(done, ["深色短发", "蓝色外套", "红围巾"]))
    expect(changed.imageVersions[0]?.prompt).toBe(prompt)
    expect(changed.imageVersions.map(version => version.id)).toEqual(["ref-1"])
    expect(changed.selectedVersions["character-reference"]).toBe("ref-1")
    expect(changed.lesson2?.referenceReview).toBeNull()
    expect(changed.lesson2?.sharedConfirmation).toBeNull()
    expect(changed.lesson1.completed).toBe(true)
    expect(computeModule2Lesson2Gates(changed).step3).toBe(false)

    const reconfirmedCharacter = mustPortfolio(confirmModule2Lesson2Character(changed, LATER))
    const appearanceStillConfirmed = mustPortfolio(confirmModule2Lesson2Appearance(reconfirmedCharacter, LATER))
    const reviewed = mustPortfolio(confirmModule2Lesson2ReferenceReview(appearanceStillConfirmed, {
      featuresVisible: true,
      noObviousConflict: true,
      reusableForLaterFrames: true,
      choiceReason: "同一张图仍然能看清新特征。",
    }, LATER))
    expect(reviewed.imageVersions[0]?.prompt).toBe(prompt)
    expect(computeModule2Lesson2Gates(reviewed).step3).toBe(true)
  })
})

describe("A07 只改理由、色名、草稿或 revision", () => {
  it("不改历史提示词；理由和色名不清掉已核图，草稿和 revision 不制造失效", async () => {
    const asset = await referenceAsset()
    const done = completedLesson2(startedFromLegacy(), asset.assetId)
    const reasonOnly = mustPortfolio(setModule2Lesson2VisualReason(done, "这些颜色让雨后的花园更安静。"))
    expect(reasonOnly.imageVersions[0]?.prompt).toBe("花园小径的实际提示词")
    expect(reasonOnly.lesson2?.referenceReview?.versionId).toBe("ref-1")
    expect(reasonOnly.lesson2?.appearance.confirmedAt).toBeNull()
    expect(reasonOnly.lesson2?.sharedConfirmation).toBeNull()
    const appearanceAgain = mustPortfolio(confirmModule2Lesson2Appearance(reasonOnly, LATER))
    expect(appearanceAgain.lesson2?.referenceReview?.versionId).toBe("ref-1")
    expect(appearanceAgain.imageVersions[0]?.prompt).toBe("花园小径的实际提示词")
    expect(computeModule2Lesson2Gates(appearanceAgain).step3).toBe(true)
    expect(computeModule2Lesson2Gates(appearanceAgain).completed).toBe(false)

    const renamed = mustPortfolio(setModule2Lesson2Palette(done, [
      { hex: "#34495E", label: "深蓝灰" },
      { hex: "#F2E8D5", label: "米白" },
      { hex: "#D8A66A", label: "暖橙" },
    ]))
    expect(renamed.lesson2?.referenceReview?.versionId).toBe("ref-1")
    expect(renamed.lesson2?.appearance.confirmedAt).toBeNull()
    expect(renamed.imageVersions[0]?.prompt).toBe(done.imageVersions[0]?.prompt)

    const drafted = mustPortfolio(setModule2Lesson2PromptDraft(done, "下一张才使用的草稿"))
    expect(drafted.imageVersions[0]?.prompt).toBe("花园小径的实际提示词")
    expect(drafted.lesson2?.referenceReview).toEqual(done.lesson2?.referenceReview)
    expect(drafted.selectedVersions).toEqual(done.selectedVersions)
    expect(computeModule2Lesson2Gates(drafted).completed).toBe(true)

    const bumped = { ...done, revision: done.revision + 1 }
    expect(computeModule2Lesson2Gates(bumped).completed).toBe(true)
    expect(bumped.imageVersions[0]?.prompt).toBe(done.imageVersions[0]?.prompt)
  })
})

describe("A08 小说和分镜变化", () => {
  it("同样的小说不额外失效；真的换来源后，旧图按当前上下文重新核对就能继续用", () => {
    const assetId = `sha256:${"11".repeat(32)}`
    const done = completedLesson2(startedFromLegacy(), assetId)
    const same = confirmModule2SourceImportDraft(
      saveModule2SourceImportDraft(done, draftFrom(done, done.sourceSnapshot!.storyTitle)),
      { snapshotId: "should-not-be-used", student: done.student, now: LATER },
    )
    expect(same.ok && same.outcome).toBe("same-source")
    if (!same.ok) return
    expect(same.portfolio.lesson2?.context.sourceSnapshotId).toBe(done.lesson2?.context.sourceSnapshotId)
    expect(same.portfolio.lesson2?.referenceReview?.versionId).toBe("ref-1")
    expect(computeModule2Lesson2Gates(same.portfolio).completed).toBe(true)
    expect(same.portfolio.imageVersions[0]?.sourceSnapshotId).toBe(done.imageVersions[0]?.sourceSnapshotId)
    expect(same.portfolio.imageVersions[0]?.prompt).toBe(done.imageVersions[0]?.prompt)

    const switched = confirmModule2SourceImportDraft(
      saveModule2SourceImportDraft(done, draftFrom(done, "另一本虚构小说")),
      { snapshotId: "m2src-next", student: done.student, now: LATER },
    )
    expect(switched.ok && switched.outcome).toBe("switched")
    if (!switched.ok) return
    expect(switched.portfolio.lesson2?.context.sourceSnapshotId).toBe(done.sourceSnapshot?.id)
    expect(switched.portfolio.lesson2?.character.label).toBe("小禾")
    expect(switched.portfolio.imageVersions[0]?.prompt).toBe("花园小径的实际提示词")
    expect(computeModule2Lesson2Gates(switched.portfolio).completed).toBe(false)
    expect(acknowledgeModule2Lesson2Context(switched.portfolio).ok).toBe(false)

    const storyboard = mustPortfolio(confirmModule2Storyboard(switched.portfolio, LATER))
    const acknowledged = mustPortfolio(acknowledgeModule2Lesson2Context(storyboard))
    expect(acknowledged.lesson2?.context.sourceSnapshotId).toBe("m2src-next")
    expect(acknowledged.lesson2?.referenceReview).toBeNull()
    expect(acknowledged.lesson2?.character.confirmedAt).toBe(done.lesson2?.character.confirmedAt)
    expect(acknowledged.lesson2?.appearance.confirmedAt).toBe(done.lesson2?.appearance.confirmedAt)
    expect(acknowledged.imageVersions[0]?.sourceSnapshotId).toBe(done.sourceSnapshot?.id)
    const reused = mustPortfolio(confirmModule2Lesson2ReferenceReview(acknowledged, {
      featuresVisible: true,
      noObviousConflict: true,
      reusableForLaterFrames: true,
      choiceReason: "旧图在新来源下仍然能用。",
    }, LATER))
    const finished = mustPortfolio(confirmModule2Lesson2SharedSettings(reused, LATER))
    expect(computeModule2Lesson2Gates(finished).completed).toBe(true)
    expect(finished.imageVersions[0]?.prompt).toBe("花园小径的实际提示词")
  })

  it("四句改走又改回并重新确认后，不额外清掉原来的核对", () => {
    const assetId = `sha256:${"22".repeat(32)}`
    const done = completedLesson2(startedFromLegacy(), assetId)
    const original = done.storyboard.frames.opening.sceneSentence
    const changed = setModule2SceneSentence(done, "opening", "临时改成另一句。", LATER)
    expect(computeModule2Lesson2Gates(changed).completed).toBe(false)
    expect(changed.lesson2?.referenceReview?.versionId).toBe("ref-1")
    expect(changed.imageVersions[0]?.prompt).toBe(done.imageVersions[0]?.prompt)
    const restored = setModule2SceneSentence(changed, "opening", original, LATER)
    const reconfirmed = mustPortfolio(confirmModule2Storyboard(restored, LATER))
    expect(reconfirmed.lesson2?.referenceReview?.versionId).toBe("ref-1")
    expect(computeModule2Lesson2Gates(reconfirmed).completed).toBe(true)
    const repeated = acknowledgeModule2Lesson2Context(reconfirmed)
    expect(repeated.ok && repeated.portfolio.lesson2?.referenceReview?.versionId).toBe("ref-1")
  })
})

describe("文本与颜色规范化", () => {
  it("NFC 等价称呼保留确认，#RGB 展开成大写六位", () => {
    const labeled = mustPortfolio(setModule2Lesson2CharacterLabel(startedFromLegacy(), "e\u0301"))
    const confirmed = mustPortfolio(confirmModule2Lesson2Character(
      mustPortfolio(setModule2Lesson2CharacterTraits(labeled, ["深色短发", "蓝色外套", "浅色内搭"])),
      NOW,
    ))
    const typedAgain = mustPortfolio(setModule2Lesson2CharacterLabel(confirmed, "e\u0301"))
    expect(typedAgain.lesson2?.character.confirmedAt).toBe(NOW)
    expect(typedAgain.lesson2?.character.label).toBe("e\u0301")
    expect(typedAgain.lesson2?.referenceReview).toBeNull()

    const palette = mustPortfolio(setModule2Lesson2Palette(startedFromLegacy(), [
      { hex: "#abc", label: " 蓝 " },
      { hex: "#34495E", label: "" },
      { hex: "#F2E8D5", label: "" },
    ]))
    expect(palette.lesson2?.appearance.palette[0]).toEqual({ hex: "#AABBCC", label: " 蓝 " })
  })
})

describe("A09 草稿、数量和伪造完成", () => {
  it("未完成草稿可以保存，门禁按真实字段重算", async () => {
    const factory = new IDBFactory()
    const repo = new Module2PortfolioRepository(createModule2DbProvider(factory))
    const started = await restoreLegacy(repo)
    expect(decodeModule2Portfolio(started).ok).toBe(true)
    expect(computeModule2Lesson2Gates(started).completed).toBe(false)
    const forged = {
      ...started,
      lesson2: started.lesson2 ? { ...started.lesson2, completed: true, completedAt: NOW } : null,
    }
    expect(decodeModule2Portfolio(forged).ok).toBe(true)
    const read = mustRead(forged)
    expect(read.lesson2?.completed).toBe(false)
    expect(read.lesson2?.completedAt).toBeNull()

    const oneWord = mustPortfolio(setModule2Lesson2VisualWords(readyCharacter(started), ["只有一个"]))
    expect(confirmModule2Lesson2Appearance(oneWord, NOW).ok).toBe(false)
    const fourWords = mustPortfolio(setModule2Lesson2VisualWords(readyCharacter(started), ["一", "二", "三", "四"]))
    expect(confirmModule2Lesson2Appearance(fourWords, NOW).ok).toBe(false)
    expect(computeModule2Lesson2Gates(fourWords).step2).toBe(false)
    expect(setModule2Lesson2VisualWords(started, ["1", "2", "3", "4", "5", "6", "7"]).ok).toBe(false)

    const collapsed = mustPortfolio(setModule2Lesson2Palette(started, [
      { hex: "#fff", label: "白" },
      { hex: "#FFFFFF", label: "重复白" },
      { hex: "#111111", label: "黑" },
    ]))
    expect(collapsed.lesson2?.appearance.palette.map(color => color.hex)).toEqual(["#FFFFFF", "#111111"])
    expect(setModule2Lesson2Palette(started, [
      { hex: "#111111", label: "" },
      { hex: "#222222", label: "" },
      { hex: "#333333", label: "" },
      { hex: "#444444", label: "" },
      { hex: "#555555", label: "" },
      { hex: "#666666", label: "" },
    ]).ok).toBe(false)

    await repo.savePortfolio(started)
    const loaded = await repo.getActivePortfolio()
    expect(loaded?.lesson2?.character.label).toBe("")
    expect(loaded?.lesson2?.completed).toBe(false)
    expect(loaded?.schemaVersion).toBe(6)
  })
})

describe("A10 选图槽位、缺版本和不匹配的核对", () => {
  it("不能把错误槽位、缺失引用或不匹配核对当成完成，导出也不会带着伪造完成", async () => {
    const assetId = `sha256:${"33".repeat(32)}`
    const done = completedLesson2(startedFromLegacy(), assetId)
    const current = done.imageVersions[0]
    if (!current?.lesson2Context || !done.lesson2?.referenceReview || !done.lesson2.sharedConfirmation) {
      throw new Error("缺少参考图")
    }
    const opening = buildModule2Lesson2ImageVersion({
      id: "opening-1",
      slot: "opening",
      sourceSnapshotId: current.sourceSnapshotId,
      mainAssetId: current.mainAssetId,
      originalAssetId: current.originalAssetId,
      prompt: current.prompt,
      referenceAssetIds: [...current.referenceAssetIds],
      createdAt: current.createdAt,
      toolLabel: current.toolLabel,
      note: current.note,
      lesson2Context: current.lesson2Context,
    })
    const withOpening = addModule2ImageVersion(done, opening).portfolio
    const wrongSlot = {
      ...withOpening,
      selectedVersions: { ...withOpening.selectedVersions, "character-reference": "opening-1" },
      lesson2: {
        ...withOpening.lesson2!,
        completed: true,
        referenceReview: { ...done.lesson2.referenceReview, versionId: "opening-1" },
        sharedConfirmation: { ...done.lesson2.sharedConfirmation, selectedVersionId: "opening-1" },
      },
    }
    expect(computeModule2Lesson2Gates(wrongSlot).completed).toBe(false)
    expect(mustRead(wrongSlot).lesson2?.completed).toBe(false)

    const missing = {
      ...done,
      selectedVersions: { "character-reference": "missing-version" },
    }
    expect(decodeModule2Portfolio(missing).ok).toBe(false)

    const mismatched = {
      ...done,
      lesson2: done.lesson2?.referenceReview ? {
        ...done.lesson2,
        completed: true,
        referenceReview: {
          ...done.lesson2.referenceReview,
          settingsSnapshot: { ...done.lesson2.referenceReview.settingsSnapshot, characterLabel: "另一个人" },
        },
      } : null,
    }
    expect(computeModule2Lesson2Gates(mismatched).step3).toBe(false)
    expect(mustRead(mismatched).lesson2?.completed).toBe(false)

    const factory = new IDBFactory()
    const repo = new Module2PortfolioRepository(createModule2DbProvider(factory))
    const started = await restoreLegacy(repo)
    const { revision } = await repo.savePortfolio(started)
    const forged = { ...started, revision }
    forged.lesson2 = forged.lesson2 ? { ...forged.lesson2, completed: true, completedAt: NOW } : null
    await repo.savePortfolio(forged)
    const prepared = await prepareModule2LearningPackage({
      flush: async () => (await repo.getActivePortfolio())!,
      readSnapshot: async () => repo.readExportSnapshot(),
      now: new Date("2026-10-27T10:00:00.000Z"),
    })
    expect(prepared.ok).toBe(true)
    if (!prepared.ok) return
    const packed = JSON.parse(new TextDecoder().decode(
      unzipCqpack(prepared.bytes).find(entry => entry.path === "portfolio.json")!.bytes,
    )) as Module2Portfolio
    expect(packed.lesson2?.completed).toBe(false)
    expect(packed.lesson2?.completedAt).toBeNull()
  })
})

describe("第 2 关复制提示词和旧起步三色", () => {
  it("未确认的旧起步三色进入页面时清空，已改过或已确认的留下，课时 1 不动", () => {
    const started = startedFromLegacy()
    const seeded = mustPortfolio(setModule2Lesson2Palette(started, [
      { hex: "#34495e", label: "" },
      { hex: "#F2E8D5", label: " " },
      { hex: "#D8A66A", label: "" },
    ]))
    const cleared = clearUnconfirmedModule2Lesson2StarterPalette(seeded)
    expect(cleared.lesson2?.appearance.palette).toEqual([])
    expect(cleared.lesson2?.appearance.words).toEqual(started.lesson2?.appearance.words)
    expect(cleared.lesson2?.appearance.reason).toBe(started.lesson2?.appearance.reason)
    expect(cleared.visualDirection).toBe(started.visualDirection)
    expect(cleared.lesson1).toBe(started.lesson1)

    const named = mustPortfolio(setModule2Lesson2Palette(started, [
      { hex: "#34495E", label: "深蓝灰" },
      { hex: "#F2E8D5", label: "" },
      { hex: "#D8A66A", label: "" },
    ]))
    expect(clearUnconfirmedModule2Lesson2StarterPalette(named)).toBe(named)

    const reordered = mustPortfolio(setModule2Lesson2Palette(started, [
      { hex: "#F2E8D5", label: "" },
      { hex: "#34495E", label: "" },
      { hex: "#D8A66A", label: "" },
    ]))
    expect(clearUnconfirmedModule2Lesson2StarterPalette(reordered)).toBe(reordered)

    const confirmed = readyAppearance(started)
    expect(clearUnconfirmedModule2Lesson2StarterPalette(confirmed)).toBe(confirmed)
    expect(confirmed.lesson2?.appearance.palette.map(color => color.hex)).toEqual(["#34495E", "#F2E8D5", "#D8A66A"])
    expect(confirmed.visualDirection).toEqual(started.visualDirection)
  })

  it("没复制不能确认配色；复制记号记在课时 2，旧档案缺这个字段仍能读回", () => {
    const started = startedFromLegacy()
    const colored = mustPortfolio(setModule2Lesson2Palette(readyCharacter(started), [
      { hex: "#112233", label: "" },
      { hex: "#445566", label: "" },
      { hex: "#778899", label: "" },
    ]))
    const blocked = confirmModule2Lesson2Appearance(colored, NOW)
    expect(blocked.ok).toBe(false)
    if (!blocked.ok) expect(blocked.reason).toBe("请先复制提示词。")
    expect(colored.visualDirection).toEqual(started.visualDirection)
    expect(colored.lesson2?.appearance.palette).toHaveLength(3)

    const copied = mustPortfolio(markModule2Lesson2PalettePromptCopied(colored, NOW))
    expect(copied.lesson2?.palettePromptCopiedAt).toBe(NOW)
    expect(copied.lesson1).toEqual(colored.lesson1)
    expect(copied.visualDirection).toBe(colored.visualDirection)
    const again = markModule2Lesson2PalettePromptCopied(copied, LATER)
    expect(again.ok && again.portfolio).toBe(copied)
    expect(confirmModule2Lesson2Appearance(copied, NOW).ok).toBe(true)

    const raw = JSON.parse(JSON.stringify(started)) as { lesson2: { palettePromptCopiedAt?: string } }
    delete raw.lesson2.palettePromptCopiedAt
    const read = mustRead(raw)
    expect(read.lesson2?.palettePromptCopiedAt).toBeNull()
    expect(read.lesson2?.appearance.words).toEqual(started.lesson2?.appearance.words)
    expect(read.visualDirection.words).toEqual(started.visualDirection.words)
    const bad = JSON.parse(JSON.stringify(started)) as { lesson2: { palettePromptCopiedAt: string } }
    bad.lesson2.palettePromptCopiedAt = "昨天"
    expect(decodeModule2Portfolio(bad).ok).toBe(false)
  })
})
