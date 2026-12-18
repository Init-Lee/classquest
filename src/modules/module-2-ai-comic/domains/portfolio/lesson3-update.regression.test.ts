/**
 * 文件说明：模块 2 课时 3「画出起和承」v3 数据迁移、纯函数门禁、按格多版本选择依据、失效矩阵、旧图提示词补核对与学习包往返回归测试。
 * 职责：覆盖设计包验收场景 A01、A03、A04、A11、A12、A13、A14（纯函数部分）、A15（学习包往返）、A24、A25 以及按格多版本选择依据（单版免填、多版必填、两格独立保存、换选版本触发重新核对、旧 v3 兼容）的全部数据与领域逻辑，锁定历史 v3 仍能单独校验、当前档案经统一解码迁到 v6、G1—G4 不信缓存重算、草稿修改不污染历史记录、旧图补核对三态及 .cqpack 往返不丢字段。
 * 更新触发：types.ts、validate.ts、migrate.ts 的 schema 版本、lesson3-selectors.ts、lesson3-update.ts 或学习包往返规则变化时，需要同步更新本文件。
 */

import { readFileSync } from "node:fs"
import { Zip, ZipPassThrough, strToU8, zipSync } from "fflate"
import { IDBFactory } from "fake-indexeddb"
import { describe, expect, it } from "vitest"
import { createModule2DbProvider } from "@/modules/module-2-ai-comic/infra/persistence/indexeddb/connection"
import { Module2PortfolioRepository } from "@/modules/module-2-ai-comic/infra/persistence/repositories/portfolio.repository"
import {
  addModule2ImageVersion,
  buildModule2Lesson2ImageVersion,
  captureModule2Lesson3UploadContext,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import {
  computeModule2Lesson1Gates,
  confirmModule2SourceImportDraft,
  confirmModule2Storyboard,
  confirmModule2VisualDirection,
  saveModule2SourceImportDraft,
  setModule2SceneSentence,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
import {
  acknowledgeModule2Lesson2Context,
  confirmModule2Lesson2Appearance,
  confirmModule2Lesson2Character,
  confirmModule2Lesson2ReferenceReview,
  confirmModule2Lesson2SharedSettings,
  initializeModule2Lesson2,
  markModule2Lesson2PalettePromptCopied,
  readModule2Portfolio,
  selectModule2Lesson2ReferenceVersion,
  setModule2Lesson2CharacterLabel,
  setModule2Lesson2CharacterTraits,
  setModule2Lesson2Palette,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import {
  computeModule2Lesson2Gates,
  snapshotModule2Lesson2Settings,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  computeModule2Lesson3Gates,
  computeModule2Lesson3PanelGate,
  computeModule2Lesson3UpstreamDiff,
  doesModule2Lesson3SlotRequireVersionChoiceReview,
  getModule2Lesson3EffectiveNarrative,
  getModule2Lesson3EffectiveReferenceVersion,
  getModule2Lesson3EffectiveSettings,
  getModule2Lesson3NarrativeModification,
  isModule2Lesson3PromptDraftStale,
  isModule2Lesson3ReferenceModified,
  isModule2Lesson3SettingsModified,
  isModule2Lesson3SlotVersionChoiceReviewValid,
  snapshotModule2Lesson3Sentences,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  confirmModule2Lesson3BothPanels,
  confirmModule2Lesson3Completion,
  confirmModule2Lesson3Connection,
  confirmModule2Lesson3Context,
  confirmModule2Lesson3Descriptions,
  confirmModule2Lesson3PanelDescription,
  confirmModule2Lesson3PanelReview,
  initializeModule2Lesson3,
  resetModule2Lesson3ReferenceVersion,
  resetModule2Lesson3WorkingNarrative,
  resetModule2Lesson3WorkingSharedSettings,
  reviewModule2LegacyVersionPrompt,
  selectModule2Lesson3PanelVersion,
  selectModule2Lesson3ReferenceVersion,
  setModule2Lesson3ConnectionText,
  setModule2Lesson3PromptDraft,
  setModule2Lesson3SceneDescription,
  setModule2Lesson3WorkingNarrative,
  setModule2Lesson3WorkingSharedSettings,
  updateModule2Lesson3VersionChoiceReview,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import {
  decodeModule2Portfolio,
  validateModule2PortfolioV2,
  validateModule2PortfolioV3,
} from "@/modules/module-2-ai-comic/domains/portfolio/validate"
import type {
  ImageVersion,
  Lesson3PanelSlot,
  Module2Portfolio,
  Module2PortfolioV2,
  Module2StoredAsset,
  SourceImportDraft,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { sha256Hex } from "@/modules/module-2-ai-comic/features/assets/sha256"
import { CqpackError } from "@/modules/module-2-ai-comic/features/learning-package/package-contract"
import { readCqpackArchive } from "@/modules/module-2-ai-comic/features/learning-package/package-read"
import { prepareModule2LearningPackage } from "@/modules/module-2-ai-comic/features/learning-package/prepare-learning-package"
import { unzipCqpack, utf8Bytes } from "@/modules/module-2-ai-comic/features/learning-package/package-zip"

const NOW = "2026-11-12T08:00:00.000Z"
const STEP2_TIME = "2026-11-12T08:10:00.000Z"
const STEP3_TIME = "2026-11-12T08:20:00.000Z"
const STEP4_TIME = "2026-11-12T08:30:00.000Z"
const LATER = "2026-11-12T09:00:00.000Z"
const LEGACY_V1_PATH = ".cursor/skills/build-classquest-module2-lesson2/assets/legacy-v1-completed.json"

const ONE_PIXEL_PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="),
  char => char.charCodeAt(0),
)

// 构造不同字节的合法 PNG（附加私有/无关注释尾部不影响 IHDR 魔数与尺寸？注意 package-read 会调 checkImageLimits + readImageHeader，用不同颜色或 tEXt 前保持合法 PNG，这里用两份真实的 1x1 PNG 字节）
const SECOND_PIXEL_PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC"),
  char => char.charCodeAt(0),
)

function legacyV1Raw(): Record<string, unknown> {
  return JSON.parse(readFileSync(LEGACY_V1_PATH, "utf8")) as Record<string, unknown>
}

function must<T extends { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }>(res: T): Module2Portfolio {
  if (!res.ok) throw new Error(res.reason)
  return res.portfolio
}

function unwrapLesson1(res: { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }): Module2Portfolio {
  if (!res.ok) throw new Error(res.reason)
  return res.portfolio
}

function mustRead(input: unknown): Module2Portfolio {
  const res = readModule2Portfolio(input)
  if (!res.ok) throw new Error(res.errors.join("\n"))
  return res.value
}

async function makePngAsset(bytes: Uint8Array = ONE_PIXEL_PNG): Promise<Module2StoredAsset> {
  const sha256 = await sha256Hex(bytes)
  return {
    assetId: `sha256:${sha256}`,
    blob: new Blob([bytes], { type: "image/png" }),
    mime: "image/png",
    byteLength: bytes.byteLength,
    width: 1,
    height: 1,
    sha256,
    createdAt: NOW,
  }
}

/** 构造一份课时 1 + 课时 2 已真实完成（含角色参考图 ref-1）的 v3 档案。 */
function buildLesson2CompletedPortfolio(refAssetId: string): Module2Portfolio {
  let p = must(initializeModule2Lesson2(mustRead(legacyV1Raw()), NOW))
  p = must(setModule2Lesson2CharacterLabel(p, "林禾"))
  p = must(setModule2Lesson2CharacterTraits(p, ["短黑发", "深蓝拉链外套", "浅色圆领衫"]))
  p = must(confirmModule2Lesson2Character(p, NOW))
  p = must(setModule2Lesson2Palette(p, [
    { hex: "#1E293B", label: "夜蓝" },
    { hex: "#F8FAFC", label: "亮白" },
    { hex: "#64748B", label: "阴影灰" },
  ]))
  p = must(markModule2Lesson2PalettePromptCopied(p, NOW))
  p = must(confirmModule2Lesson2Appearance(p, NOW))

  const sourceId = p.sourceSnapshot!.id
  const refVersion = buildModule2Lesson2ImageVersion({
    id: "ref-1",
    slot: "character-reference",
    sourceSnapshotId: sourceId,
    mainAssetId: refAssetId,
    originalAssetId: refAssetId,
    prompt: "初中生林禾角色参考图，短黑发，深蓝拉链外套，浅色圆领衫，简洁背景",
    referenceAssetIds: [],
    createdAt: NOW,
    toolLabel: "豆包",
    note: "",
    lesson2Context: {
      sourceSnapshotId: p.lesson2!.context.sourceSnapshotId,
      storyboardSnapshot: { ...p.lesson2!.context.storyboardSnapshot },
      settingsSnapshot: snapshotModule2Lesson2Settings(p.lesson2!),
    },
  })
  p = addModule2ImageVersion(p, refVersion).portfolio
  p = must(selectModule2Lesson2ReferenceVersion(p, "ref-1"))
  p = must(confirmModule2Lesson2ReferenceReview(p, {
    featuresVisible: true,
    noObviousConflict: true,
    reusableForLaterFrames: true,
    choiceReason: "五官与深蓝外套清楚，适合作为后续起承两格参考。",
  }, NOW))
  p = must(confirmModule2Lesson2SharedSettings(p, NOW))
  return p
}

/** 构造一张课时 3 新上传并核对过提示词的漫画图版本。 */
function buildLesson3UploadedVersion(
  portfolio: Module2Portfolio,
  params: {
    id: string
    slot: Lesson3PanelSlot
    assetId: string
    prompt: string
    referenceAssetIds?: string[]
    confirmedAt?: string
  },
): ImageVersion {
  const confirmedAt = params.confirmedAt ?? STEP3_TIME
  const refId = portfolio.selectedVersions["character-reference"]
  const refVer = refId ? portfolio.imageVersions.find(v => v.id === refId) ?? null : null
  return {
    id: params.id,
    slot: params.slot,
    sourceSnapshotId: portfolio.sourceSnapshot!.id,
    mainAssetId: params.assetId,
    originalAssetId: params.assetId,
    prompt: params.prompt,
    referenceAssetIds: params.referenceAssetIds ? [...params.referenceAssetIds] : [],
    createdAt: confirmedAt,
    toolLabel: "外部绘图工具",
    note: "",
    recordOrigin: "lesson3-upload",
    lesson2Context: null,
    lesson3Context: {
      sourceSnapshotId: portfolio.sourceSnapshot!.id,
      slot: params.slot,
      sentencesSnapshot: snapshotModule2Lesson3Sentences(portfolio),
      settingsSnapshot: snapshotModule2Lesson2Settings(portfolio.lesson2!),
      sceneDescriptionSnapshot: portfolio.lesson3?.panels[params.slot].sceneDescription ?? "",
      availableReference: refVer ? { versionId: refVer.id, mainAssetId: refVer.mainAssetId } : null,
      confirmedAt,
    },
    promptConfirmedAt: confirmedAt,
  }
}

/** 走完课时 3 全四关并确认完成的完整 v3 档案。 */
function buildCompletedLesson3Portfolio(refAssetId: string, comicAssetId: string): Module2Portfolio {
  let p = buildLesson2CompletedPortfolio(refAssetId)
  p = must(initializeModule2Lesson3(p, NOW))
  p = must(confirmModule2Lesson3Context(p, NOW))
  p = must(setModule2Lesson3SceneDescription(p, "opening", "夜晚十点半卧室，林禾伸手拉紧窗帘，窗外路灯刺眼白光仍落在枕头上。"))
  p = must(setModule2Lesson3SceneDescription(p, "development", "第二天下午楼门口，陈叔叔扶着自行车指向台阶，林禾停下看手机。"))
  p = must(setModule2Lesson3PromptDraft(p, "opening", "起格自动整理的提示词草稿", { rebuildBasis: true }))
  p = must(setModule2Lesson3PromptDraft(p, "development", "承格自动整理的提示词草稿", { rebuildBasis: true }))
  p = must(confirmModule2Lesson3Descriptions(p, STEP2_TIME))

  const openVer = buildLesson3UploadedVersion(p, {
    id: "l3-open-1",
    slot: "opening",
    assetId: comicAssetId,
    prompt: "实际发给工具的起格提示词：夜间卧室拉窗帘，白光落在枕头，单格无文字",
    referenceAssetIds: [refAssetId],
  })
  const devVer = buildLesson3UploadedVersion(p, {
    id: "l3-dev-1",
    slot: "development",
    assetId: comicAssetId,
    prompt: "实际发给工具的承格提示词：下午楼门口陈叔叔扶车指台阶，林禾停下手机，单格无文字",
    referenceAssetIds: [],
  })
  p = addModule2ImageVersion(p, openVer).portfolio
  p = addModule2ImageVersion(p, devVer).portfolio
  p = must(selectModule2Lesson3PanelVersion(p, "opening", "l3-open-1", STEP3_TIME))
  p = must(selectModule2Lesson3PanelVersion(p, "development", "l3-dev-1", STEP3_TIME))
  p = must(confirmModule2Lesson3BothPanels(p, STEP3_TIME))
  p = must(setModule2Lesson3ConnectionText(
    p,
    "接得上的地方是林禾短黑发与深蓝外套前后一致；未发现明显问题，因为第一格枕头亮斑交代了夜晚困扰，第二格下午陈叔叔指台阶清楚补充了他人对照明的需要。",
  ))
  p = must(confirmModule2Lesson3Completion(p, STEP4_TIME))
  return p
}

/** 构造一份合法 v2 `.cqpack` 二进制包（模拟升级前学生保存的旧课时 2 学习包）。 */
async function buildLegacyV2Cqpack(v3Base: Module2Portfolio, assets: Module2StoredAsset[]): Promise<Uint8Array> {
  const v2Raw = JSON.parse(JSON.stringify(v3Base)) as Record<string, unknown>
  v2Raw.schemaVersion = 2
  delete v2Raw.lesson3
  delete v2Raw.lesson4
  delete v2Raw.lesson5
  delete v2Raw.lesson6
  for (const img of v2Raw.imageVersions as Record<string, unknown>[]) {
    delete img.lesson3Context
    delete img.lesson4Context
    delete img.lesson5Context
    delete img.promptConfirmedAt
  }
  const v2Checked = validateModule2PortfolioV2(v2Raw)
  if (!v2Checked.ok) throw new Error(v2Checked.errors.join("\n"))
  const v2Portfolio: Module2PortfolioV2 = v2Checked.value

  const portfolioBytes = utf8Bytes(JSON.stringify(v2Portfolio))
  const portfolioSha = await sha256Hex(portfolioBytes)
  const manifestAssets = []
  const entries: Record<string, Uint8Array> = {}
  for (const asset of assets) {
    const bytes = new Uint8Array(await asset.blob.arrayBuffer())
    const path = `assets/${asset.sha256}.png`
    entries[path] = bytes
    manifestAssets.push({
      id: asset.assetId,
      path,
      mime: asset.mime,
      byteLength: asset.byteLength,
      width: asset.width,
      height: asset.height,
      sha256: asset.sha256,
    })
  }
  const manifest = {
    packageType: "classquest-module2-learning-package",
    version: 1,
    moduleId: "module-2-ai-comic",
    exportedAt: NOW,
    portfolioId: v2Portfolio.id,
    snapshotRevision: v2Portfolio.revision,
    portfolio: { path: "portfolio.json", byteLength: portfolioBytes.byteLength, sha256: portfolioSha },
    assets: manifestAssets,
  }
  entries["manifest.json"] = utf8Bytes(JSON.stringify(manifest))
  entries["portfolio.json"] = portfolioBytes
  return zipSync(entries)
}

describe("A01：合法 v1 与 v2 导入迁移到 v6", () => {
  it("合法 v1 与含课时 2 参考图的合法 v2 .cqpack 导入后无损迁为 v6，lesson3 初始为 null，图片完整恢复", async () => {
    // 1. 合法 v1 解码迁移链 v1 -> v2 -> v3
    const v1 = legacyV1Raw()
    const fromV1 = mustRead(v1)
    expect(fromV1.schemaVersion).toBe(6)
    expect(fromV1.lesson6).toBeNull()
    expect(fromV1.lesson2).toBeNull()
    expect(fromV1.lesson3).toBeNull()
    expect(fromV1.lesson1.completed).toBe(true)

    // 2. 含课时 2 角色参考图的合法 v2 学习包导入并写入仓库
    const refAsset = await makePngAsset(ONE_PIXEL_PNG)
    const l2Done = { ...buildLesson2CompletedPortfolio(refAsset.assetId), revision: 5 }
    const v2PackBytes = await buildLegacyV2Cqpack(l2Done, [refAsset])

    const imported = await readCqpackArchive(v2PackBytes, LATER)
    expect(imported.portfolio.schemaVersion).toBe(6)
    expect(imported.portfolio.lesson6).toBeNull()
    expect(imported.portfolio.lesson3).toBeNull()
    expect(imported.portfolio.lesson2?.completed).toBe(true)
    expect(imported.portfolio.selectedVersions["character-reference"]).toBe("ref-1")
    expect(imported.portfolio.imageVersions[0]).toMatchObject({
      id: "ref-1",
      recordOrigin: "lesson2-upload",
      lesson3Context: null,
      promptConfirmedAt: null,
      lesson4Context: null,
      lesson5Context: null,
    })
    expect(imported.assets).toHaveLength(1)

    const factory = new IDBFactory()
    const repo = new Module2PortfolioRepository(createModule2DbProvider(factory))
    await repo.replaceAtomically(imported.portfolio, imported.assets)
    const loaded = await repo.getActivePortfolio()
    expect(loaded?.schemaVersion).toBe(6)
    expect(loaded?.lesson3).toBeNull()
    expect(loaded?.lesson2?.character.label).toBe("林禾")
  })
})

describe("A03：初始化一次，刷新、导入、回看不覆盖已有内容", () => {
  it("未完成前课时拒绝初始化；首次进入起稿一次，再次初始化、读回、学习包往返均保留已改描述、草稿和版本", async () => {
    const v1Only = mustRead(legacyV1Raw())
    expect(initializeModule2Lesson3(v1Only, NOW).ok).toBe(false)

    const refAsset = await makePngAsset(ONE_PIXEL_PNG)
    const comicAsset = await makePngAsset(SECOND_PIXEL_PNG)
    let p = buildLesson2CompletedPortfolio(refAsset.assetId)

    const init = initializeModule2Lesson3(p, NOW)
    expect(init.ok && init.outcome).toBe("initialized")
    if (!init.ok) return
    p = init.portfolio
    // 首次使用前课对应分镜句起稿，但未自动标为确认
    expect(p.lesson3?.panels.opening.sceneDescription).toBe(p.storyboard.frames.opening.sceneSentence)
    expect(p.lesson3?.panels.opening.descriptionConfirmedAt).toBeNull()

    p = must(setModule2Lesson3SceneDescription(p, "opening", "学生自己改写的起格描述"))
    p = must(setModule2Lesson3PromptDraft(p, "opening", "学生手动调整过的提示词草稿"))
    const openVer = buildLesson3UploadedVersion(p, {
      id: "open-v1",
      slot: "opening",
      assetId: comicAsset.assetId,
      prompt: "外部实际用过的提示词",
    })
    p = addModule2ImageVersion(p, openVer).portfolio

    // 模拟刷新/回看再次调用 initializeModule2Lesson3
    const secondInit = initializeModule2Lesson3(p, LATER)
    expect(secondInit.ok && secondInit.outcome).toBe("already-started")
    if (!secondInit.ok) return
    expect(secondInit.portfolio).toBe(p)
    expect(secondInit.portfolio.lesson3?.panels.opening.sceneDescription).toBe("学生自己改写的起格描述")
    expect(secondInit.portfolio.lesson3?.panels.opening.promptDraft).toBe("学生手动调整过的提示词草稿")

    // A15 / A03：只完成一格（未完成课时 3）保存学习包并恢复，草稿、版本、实际提示词 100% 往返保留
    const withRev = { ...p, revision: 3 }
    const packed = await prepareModule2LearningPackage({
      flush: async () => withRev,
      readSnapshot: async () => ({
        revision: 3,
        portfolio: withRev,
        assets: [refAsset, comicAsset],
        missingAssetIds: [],
      }),
      now: new Date(LATER),
    })
    expect(packed.ok).toBe(true)
    if (!packed.ok) return
    const restored = await readCqpackArchive(packed.bytes, LATER)
    expect(restored.portfolio.lesson3?.completed).toBe(false)
    expect(restored.portfolio.lesson3?.panels.opening.sceneDescription).toBe("学生自己改写的起格描述")
    expect(restored.portfolio.lesson3?.panels.opening.promptDraft).toBe("学生手动调整过的提示词草稿")
    expect(restored.portfolio.imageVersions.find(v => v.id === "open-v1")?.prompt).toBe("外部实际用过的提示词")
  })
})

describe("A04：按格闭环门禁（G2 仅需「起」、G3 需「起」+「承」）与精确失效边界", () => {
  it("G2 仅需「起」闭环即可通过（此时「承」为空也过 G2）；只改待生成 promptDraft 不失效旧成果；改「承」描述不使 G2 失效，改「起」描述使 G2/G3/G4 联动待复核但保留「承」草稿与图片", async () => {
    const refAsset = await makePngAsset(ONE_PIXEL_PNG)
    const comicAsset = await makePngAsset(SECOND_PIXEL_PNG)

    // 0. 验证单格闭环解锁 G2：即使「承」描述被清空，只要「起」走完描述确认 + 提示词核对 + 选图复核，G2 即通过！
    let openingOnly = buildLesson2CompletedPortfolio(refAsset.assetId)
    openingOnly = must(initializeModule2Lesson3(openingOnly, NOW))
    openingOnly = must(confirmModule2Lesson3Context(openingOnly, NOW))
    openingOnly = must(setModule2Lesson3SceneDescription(openingOnly, "development", ""))
    openingOnly = must(setModule2Lesson3SceneDescription(openingOnly, "opening", "夜晚十点半卧室，林禾拉窗帘，枕头上有路灯白光。"))
    openingOnly = must(confirmModule2Lesson3PanelDescription(openingOnly, "opening", STEP2_TIME))
    const onlyOpenVer = buildLesson3UploadedVersion(openingOnly, {
      id: "only-open-1",
      slot: "opening",
      assetId: comicAsset.assetId,
      prompt: "起格实际提示词",
      referenceAssetIds: [refAsset.assetId],
    })
    openingOnly = addModule2ImageVersion(openingOnly, onlyOpenVer).portfolio
    openingOnly = must(selectModule2Lesson3PanelVersion(openingOnly, "opening", "only-open-1", STEP3_TIME))
    expect(computeModule2Lesson3PanelGate(openingOnly, "opening")).toBe(true)
    expect(computeModule2Lesson3PanelGate(openingOnly, "development")).toBe(false)
    expect(computeModule2Lesson3Gates(openingOnly)).toEqual({
      step1: true,
      step2: true,
      step3: false,
      step4: false,
      completed: false,
    })

    const done = buildCompletedLesson3Portfolio(refAsset.assetId, comicAsset.assetId)
    expect(computeModule2Lesson3Gates(done).completed).toBe(true)
    expect(done.lesson3?.completed).toBe(true)

    // 1. 只改待生成 promptDraft：不重写旧图，也不清掉 G2/G3/G4 已完成状态
    const oldOpeningPrompt = done.imageVersions.find(v => v.id === "l3-open-1")!.prompt
    const draftEdited = must(setModule2Lesson3PromptDraft(done, "opening", "准备给下一张测试图用的全新草稿"))
    expect(computeModule2Lesson3Gates(draftEdited)).toEqual({
      step1: true,
      step2: true,
      step3: true,
      step4: true,
      completed: true,
    })
    expect(draftEdited.lesson3?.completed).toBe(true)
    expect(draftEdited.imageVersions.find(v => v.id === "l3-open-1")?.prompt).toBe(oldOpeningPrompt)

    // 2. 改“承”格画面描述：仅使 G3、G4 失效，已通过的 G2（「起」）依然保持 true！
    const devDescEdited = must(setModule2Lesson3SceneDescription(
      draftEdited,
      "development",
      "第二天下午小区楼门口，陈叔叔扶着自行车指向昏暗台阶，林禾停下脚步倾听。",
    ))
    expect(computeModule2Lesson3Gates(devDescEdited)).toEqual({
      step1: true,
      step2: true,
      step3: false,
      step4: false,
      completed: false,
    })
    expect(devDescEdited.lesson3?.panels.opening.descriptionConfirmedAt).toBe(STEP2_TIME)
    expect(devDescEdited.lesson3?.panelReviews.opening?.versionId).toBe("l3-open-1")

    // 3. 改“起”格画面描述：保留全部图、历史 prompt、承格描述确认与承格选图复核；使起格描述确认、起格选图复核及 G2/G3/G4 联动失效
    const descEdited = must(setModule2Lesson3SceneDescription(
      draftEdited,
      "opening",
      "夜晚十点半，林禾站在窗边拉紧深色窗帘，枕头上仍有一道明亮路灯白光。",
    ))
    expect(isModule2Lesson3PromptDraftStale(descEdited, "opening")).toBe(true)
    // 不自动覆盖学生刚改过的草稿
    expect(descEdited.lesson3?.panels.opening.promptDraft).toBe("准备给下一张测试图用的全新草稿")
    expect(descEdited.imageVersions).toHaveLength(3)
    expect(descEdited.imageVersions.find(v => v.id === "l3-open-1")?.prompt).toBe(oldOpeningPrompt)
    // 另一格（development）描述确认与选图复核完好保留
    expect(descEdited.lesson3?.panels.development.descriptionConfirmedAt).toBe(STEP2_TIME)
    expect(descEdited.lesson3?.panelReviews.development?.versionId).toBe("l3-dev-1")
    // 本格（opening）与最终衔接确认已失效
    expect(descEdited.lesson3?.panels.opening.descriptionConfirmedAt).toBeNull()
    expect(descEdited.lesson3?.panelReviews.opening).toBeNull()
    expect(descEdited.lesson3?.connectionReview.confirmedAt).toBeNull()
    expect(descEdited.lesson3?.completed).toBe(false)
    expect(computeModule2Lesson3Gates(descEdited)).toEqual({
      step1: true,
      step2: false,
      step3: false,
      step4: false,
      completed: false,
    })
  })
})

describe("A11 & A14：上传未选、选错 slot、不可读资产、伪造 completed 与非强制找错反思", () => {
  it("上传但未选图、选错 slot、外部传入资产不可读或伪造 completed:true 均不能通过；正确选图并写有依据的衔接说明即可完成", async () => {
    const refAsset = await makePngAsset(ONE_PIXEL_PNG)
    const comicAsset = await makePngAsset(SECOND_PIXEL_PNG)
    let p = buildLesson2CompletedPortfolio(refAsset.assetId)
    p = must(initializeModule2Lesson3(p, NOW))
    p = must(confirmModule2Lesson3Context(p, NOW))
    p = must(confirmModule2Lesson3Descriptions(p, STEP2_TIME))

    const openVer = buildLesson3UploadedVersion(p, {
      id: "l3-open-1",
      slot: "opening",
      assetId: comicAsset.assetId,
      prompt: "起格实际提示词",
    })
    const devVer = buildLesson3UploadedVersion(p, {
      id: "l3-dev-1",
      slot: "development",
      assetId: comicAsset.assetId,
      prompt: "承格实际提示词",
    })
    p = addModule2ImageVersion(p, openVer).portfolio
    p = addModule2ImageVersion(p, devVer).portfolio

    // 只上传未选定：G3 为 false
    expect(computeModule2Lesson3Gates(p).step3).toBe(false)

    // 尝试用 API 把 opening 图选到 development 槽位：直接拒绝
    expect(selectModule2Lesson3PanelVersion(p, "development", "l3-open-1", STEP3_TIME).ok).toBe(false)

    // 即使手工篡改 JSON 把错误 slot 塞入 selectedVersions 并伪造 completed:true，G3/G4 仍为 false，readModule2Portfolio 清掉伪造完成
    const forgedWrongSlot: Module2Portfolio = {
      ...p,
      selectedVersions: { ...p.selectedVersions, opening: "l3-open-1", development: "l3-open-1" },
      lesson3: { ...p.lesson3!, completed: true, completedAt: STEP4_TIME },
    }
    expect(computeModule2Lesson3Gates(forgedWrongSlot).step3).toBe(false)
    expect(mustRead(forgedWrongSlot).lesson3?.completed).toBe(false)

    // 正确选图并确认两格
    p = must(selectModule2Lesson3PanelVersion(p, "opening", "l3-open-1", STEP3_TIME))
    p = must(selectModule2Lesson3PanelVersion(p, "development", "l3-dev-1", STEP3_TIME))
    expect(computeModule2Lesson3Gates(p).step3).toBe(true)

    // 外部 IO 核实发现漫画资产缺失或尚在核对中：门禁不放行
    expect(computeModule2Lesson3Gates(p, { readabilityVerified: false }).step1).toBe(false)
    expect(computeModule2Lesson3Gates(p, { readableAssetIds: new Set([refAsset.assetId]) }).step3).toBe(false)
    expect(computeModule2Lesson3Gates(p, { readableAssetIds: new Set([refAsset.assetId, comicAsset.assetId]) }).step3).toBe(true)

    // A14：反思写“未发现明显问题”并给画面依据，不强制找错也不要求两轮生成
    p = must(setModule2Lesson3ConnectionText(p, "未发现明显问题，因为两格林禾衣服一致，且从夜间枕头白光自然推进到下午楼门口陈叔叔指出需要路灯。"))
    p = must(confirmModule2Lesson3Completion(p, STEP4_TIME))
    expect(computeModule2Lesson3Gates(p).completed).toBe(true)
  })
})

describe("A12 & A13：完成后变更共同设定/参考图/分镜/选图，以及旧图在新设定下明确复核继续沿用", () => {
  it("前课角色特征、色卡 hex、换选图或起承分镜变化时保留原图与草稿，使相应确认失效；旧图经明确复核可继续使用且历史 lesson3Context 不变", async () => {
    const refAsset = await makePngAsset(ONE_PIXEL_PNG)
    const comicAsset = await makePngAsset(SECOND_PIXEL_PNG)
    const done = buildCompletedLesson3Portfolio(refAsset.assetId, comicAsset.assetId)
    const originalOpenContext = JSON.parse(
      JSON.stringify(done.imageVersions.find(v => v.id === "l3-open-1")!.lesson3Context),
    )

    // 1. 只改色卡显示名（hex 不变）与增加 revision：课时 2 外观需重新点确认前先测课时 2 已确认下的纯显示名/revision 无额外失效
    const bumpedRevision = { ...done, revision: done.revision + 5 }
    expect(computeModule2Lesson3Gates(bumpedRevision).completed).toBe(true)

    // 2. 前课更改角色特征并重新完成课时 2（共同设定语义变化）
    let settingChanged = must(setModule2Lesson2CharacterTraits(done, ["短黑发", "深蓝拉链外套", "黑色运动裤"]))
    // 刚改课时 2 未重新确认时，课时 3 派生 completed 立即同步清为 false，不会残留脏 completed:true
    expect(settingChanged.lesson3?.completed).toBe(false)
    expect(settingChanged.lesson3?.completedAt).toBeNull()

    settingChanged = must(confirmModule2Lesson2Character(settingChanged, LATER))
    settingChanged = must(confirmModule2Lesson2ReferenceReview(settingChanged, {
      featuresVisible: true,
      noObviousConflict: true,
      reusableForLaterFrames: true,
      choiceReason: "更新裤子特征后参考图依然适用。",
    }, LATER))
    settingChanged = must(confirmModule2Lesson2SharedSettings(settingChanged, LATER))

    // 此时前课课时 2 恢复有效，但课时 3 因共同设定快照变化，G1/G3/G4 均为 false，且能算出 settingsChanged 差异
    const diff = computeModule2Lesson3UpstreamDiff(settingChanged)
    expect(diff.settingsChanged).toBe(true)
    expect(computeModule2Lesson3Gates(settingChanged).step1).toBe(false)
    expect(settingChanged.imageVersions.map(v => v.id)).toEqual(["ref-1", "l3-open-1", "l3-dev-1"])

    // A13：重新确认 G1 后，两格描述确认仍在，依次对旧图明确复核后阶梯解锁 G2（「起」）与 G3（「承」），历史 lesson3Context 绝不改变
    let reconfirmed = must(confirmModule2Lesson3Context(settingChanged, LATER))
    expect(computeModule2Lesson3Gates(reconfirmed)).toEqual({
      step1: true,
      step2: false,
      step3: false,
      step4: false,
      completed: false,
    })
    reconfirmed = must(confirmModule2Lesson3PanelReview(reconfirmed, "opening", LATER))
    expect(computeModule2Lesson3Gates(reconfirmed)).toEqual({
      step1: true,
      step2: true,
      step3: false,
      step4: false,
      completed: false,
    })
    reconfirmed = must(confirmModule2Lesson3PanelReview(reconfirmed, "development", LATER))
    expect(computeModule2Lesson3Gates(reconfirmed).step3).toBe(true)
    // 历史生成上下文原封不动，没有被改成“黑色运动裤”
    expect(reconfirmed.imageVersions.find(v => v.id === "l3-open-1")?.lesson3Context).toEqual(originalOpenContext)

    // 最终衔接仍需重新确认才能完成 G4
    expect(computeModule2Lesson3Gates(reconfirmed).completed).toBe(false)
    reconfirmed = must(confirmModule2Lesson3Completion(reconfirmed, LATER))
    expect(computeModule2Lesson3Gates(reconfirmed).completed).toBe(true)

    // 3. 新增第二版并更换“起”格选图：保留全部旧图与描述，此时 opening 有 2 版，未补齐多版本选择依据前拦截 G4 完成
    const openVer2 = buildLesson3UploadedVersion(reconfirmed, {
      id: "l3-open-2",
      slot: "opening",
      assetId: comicAsset.assetId,
      prompt: "第二版起格实际提示词",
      confirmedAt: LATER,
    })
    let withSecondOpen = addModule2ImageVersion(reconfirmed, openVer2).portfolio
    withSecondOpen = must(selectModule2Lesson3PanelVersion(withSecondOpen, "opening", "l3-open-2", LATER))
    expect(withSecondOpen.imageVersions.map(v => v.id)).toContain("l3-open-1")
    expect(computeModule2Lesson3Gates(withSecondOpen)).toEqual({
      step1: true,
      step2: true,
      step3: true,
      step4: false,
      completed: false,
    })
    expect(confirmModule2Lesson3Completion(withSecondOpen, LATER).ok).toBe(false)
    // 补齐第 1 格多版本选择依据后即可确认完成 G4
    withSecondOpen = must(updateModule2Lesson3VersionChoiceReview(withSecondOpen, "opening", {
      comparisonVersionId: "l3-open-1",
      selectedVersionId: "l3-open-2",
      adjustmentSummary: "在提示词里强调路灯白光清楚照在枕头上",
      choiceReason: "v2 比 v1 完整露出了床头枕头上的白光亮斑",
    }, LATER))
    withSecondOpen = must(confirmModule2Lesson3Completion(withSecondOpen, LATER))
    expect(computeModule2Lesson3Gates(withSecondOpen).completed).toBe(true)

    // 4. 只改课时 1 的“转”句：课时 1/2 门禁未重确认前阻塞 G1，但不删除课时 3 起承内容；前课复核恢复后课时 3 起承确认仍在
    const turnEdited = setModule2SceneSentence(withSecondOpen, "turn", "当晚下楼观察路灯与树影遮挡。", LATER)
    expect(turnEdited.lesson3?.completed).toBe(false)
    expect(turnEdited.lesson3?.panels.opening.sceneDescription).toBe(withSecondOpen.lesson3?.panels.opening.sceneDescription)
    let turnRestored = must(confirmModule2Storyboard(turnEdited, LATER))
    turnRestored = unwrapLesson1(confirmModule2VisualDirection(turnRestored, LATER))
    turnRestored = must(acknowledgeModule2Lesson2Context(turnRestored))
    turnRestored = must(confirmModule2Lesson2ReferenceReview(turnRestored, {
      featuresVisible: true,
      noObviousConflict: true,
      reusableForLaterFrames: true,
      choiceReason: "只改了转句，参考图仍然适用。",
    }, LATER))
    turnRestored = must(confirmModule2Lesson2SharedSettings(turnRestored, LATER))
    // 起承两句、描述、选图与设定快照均未变，G1—G4 恢复有效
    expect(computeModule2Lesson3Gates(turnRestored).step3).toBe(true)
    expect(computeModule2Lesson3Gates(turnRestored).completed).toBe(true)

    // 5. 前课换了新小说来源：保留课时 3 全部草稿，标记 source 需复核且阻塞门禁
    const newDraft: SourceImportDraft = {
      origin: "manual",
      filename: null,
      sourceFileSha256: null,
      importedAt: LATER,
      sourceConfirmedAt: null,
      student: { ...turnRestored.student },
      storyTitle: "全新的走廊灯光故事",
      parts: { opening: "新起", development: "新承", turn: "新转", ending: "新合" },
      isTeachingSample: false,
      importNote: "",
    }
    const switched = confirmModule2SourceImportDraft(saveModule2SourceImportDraft(turnRestored, newDraft), {
      snapshotId: "src-new",
      student: turnRestored.student,
      now: LATER,
    })
    expect(switched.ok).toBe(true)
    if (switched.ok) {
      expect(switched.portfolio.lesson3?.panels.opening.sceneDescription).toBe(withSecondOpen.lesson3?.panels.opening.sceneDescription)
      expect(switched.portfolio.lesson3?.reviewNeeded.source).toBe(true)
      expect(computeModule2Lesson3Gates(switched.portfolio).step1).toBe(false)
    }
  })
})

describe("A24：导入未来 schemaVersion:7 或损坏/缺资产包不覆盖当前档案", () => {
  it("未来版本学习包与缺资产包均被拒绝，本机当前活动档案与 revision 完全保留", async () => {
    const refAsset = await makePngAsset(ONE_PIXEL_PNG)
    const comicAsset = await makePngAsset(SECOND_PIXEL_PNG)
    const current = buildCompletedLesson3Portfolio(refAsset.assetId, comicAsset.assetId)

    const factory = new IDBFactory()
    const repo = new Module2PortfolioRepository(createModule2DbProvider(factory))
    await repo.replaceAtomically(current, [refAsset, comicAsset])
    const savedBefore = await repo.getActivePortfolio()
    expect(savedBefore?.revision).toBe(13)

    // 1. 构造高于当前 v6 的未来版本 .cqpack，确认不会覆盖本机档案
    const futureObj = { ...JSON.parse(JSON.stringify(savedBefore)) as Record<string, unknown>, schemaVersion: 7 }
    const futureBytes = utf8Bytes(JSON.stringify(futureObj))
    const futureSha = await sha256Hex(futureBytes)
    const futureManifest = {
      packageType: "classquest-module2-learning-package",
      version: 1,
      moduleId: "module-2-ai-comic",
      exportedAt: LATER,
      portfolioId: savedBefore!.id,
      snapshotRevision: savedBefore!.revision,
      portfolio: { path: "portfolio.json", byteLength: futureBytes.byteLength, sha256: futureSha },
      assets: [],
    }
    const futurePack = zipSync({
      "manifest.json": strToU8(JSON.stringify(futureManifest)),
      "portfolio.json": futureBytes,
    })

    await expect(readCqpackArchive(futurePack, LATER)).rejects.toMatchObject({
      name: "CqpackError",
      code: "future",
    })

    // 2. 构造缺资产文件的损坏包
    const goodPrepared = await prepareModule2LearningPackage({
      flush: async () => savedBefore!,
      readSnapshot: () => repo.readExportSnapshot(),
      now: new Date(LATER),
    })
    expect(goodPrepared.ok).toBe(true)
    if (!goodPrepared.ok) return
    const entries = unzipCqpack(goodPrepared.bytes).filter(entry => !entry.path.startsWith("assets/"))
    const chunks: Uint8Array[] = []
    const zip = new Zip((err, data) => {
      if (!err && data.length) chunks.push(data)
    })
    for (const entry of entries) {
      const f = new ZipPassThrough(entry.path)
      zip.add(f)
      f.push(entry.bytes, true)
    }
    zip.end()
    const missingAssetPack = new Uint8Array(chunks.reduce((sum, c) => sum + c.length, 0))
    let offset = 0
    for (const c of chunks) {
      missingAssetPack.set(c, offset)
      offset += c.length
    }
    await expect(readCqpackArchive(missingAssetPack, LATER)).rejects.toBeInstanceOf(CqpackError)

    // 确认库中当前档案未被覆盖或篡改
    const savedAfter = await repo.getActivePortfolio()
    expect(savedAfter?.id).toBe(savedBefore?.id)
    expect(savedAfter?.revision).toBe(savedBefore?.revision)
    expect(savedAfter?.lesson3?.completed).toBe(true)
  })
})

describe("A25：旧漫画图提示词补核对（confirmed-existing / supplemented / unknown）与学习包往返", () => {
  it("准确旧记录确认、空/不准记录补录、无法核实三态分别存入 versionPromptReviews；旧版本自身记录只读不变；仅前两种可过 G3，unknown 可存草稿与学习包且往返不丢", async () => {
    const refAsset = await makePngAsset(ONE_PIXEL_PNG)
    const comicAsset = await makePngAsset(SECOND_PIXEL_PNG)

    // 在进入课时 3 前，模拟历史遗留的两张 legacy-v1 起承漫画图（一张有旧 prompt，一张旧 prompt 为空）
    let base = buildLesson2CompletedPortfolio(refAsset.assetId)
    const legacyOpen: ImageVersion = {
      id: "legacy-open",
      slot: "opening",
      sourceSnapshotId: base.sourceSnapshot!.id,
      mainAssetId: comicAsset.assetId,
      originalAssetId: comicAsset.assetId,
      prompt: "旧版留存的起格提示词：夜里卧室路灯照在枕头上",
      referenceAssetIds: [],
      createdAt: NOW,
      toolLabel: "",
      note: "旧图备注",
      recordOrigin: "legacy-v1",
      lesson2Context: null,
      lesson3Context: null,
      promptConfirmedAt: null,
      lesson4Context: null,
      lesson5Context: null,
    }
    const legacyDevEmpty: ImageVersion = {
      id: "legacy-dev",
      slot: "development",
      sourceSnapshotId: base.sourceSnapshot!.id,
      mainAssetId: comicAsset.assetId,
      originalAssetId: comicAsset.assetId,
      prompt: "",
      referenceAssetIds: [],
      createdAt: NOW,
      toolLabel: "",
      note: "",
      recordOrigin: "legacy-v1",
      lesson2Context: null,
      lesson3Context: null,
      promptConfirmedAt: null,
      lesson4Context: null,
      lesson5Context: null,
    }
    base = addModule2ImageVersion(base, legacyOpen).portfolio
    base = addModule2ImageVersion(base, legacyDevEmpty).portfolio
    base = {
      ...base,
      selectedVersions: {
        ...base.selectedVersions,
        opening: "legacy-open",
        development: "legacy-dev",
      },
    }

    // 旧档案已选起承图不代表课时 3 已完成
    expect(computeModule2Lesson3Gates(base).completed).toBe(false)

    let p = must(initializeModule2Lesson3(base, NOW))
    p = must(confirmModule2Lesson3Context(p, NOW))
    p = must(confirmModule2Lesson3Descriptions(p, STEP2_TIME))

    // 未做提示词补核对时，对旧图复核会被明确拦截并给出课堂提示
    const unreviewedRes = confirmModule2Lesson3PanelReview(p, "opening", STEP3_TIME)
    expect(unreviewedRes.ok).toBe(false)
    if (!unreviewedRes.ok) {
      expect(unreviewedRes.reason).toContain("这张旧图还缺可核对的提示词")
    }

    // 空旧 prompt 不能选 confirmed-existing
    expect(reviewModule2LegacyVersionPrompt(p, {
      versionId: "legacy-dev",
      status: "confirmed-existing",
    }, STEP3_TIME).ok).toBe(false)

    // 1) legacy-open 选 confirmed-existing；2) legacy-dev 先选 unknown
    p = must(reviewModule2LegacyVersionPrompt(p, {
      versionId: "legacy-open",
      status: "confirmed-existing",
      note: "核对过工具历史记录，与当时一致",
    }, STEP3_TIME))
    p = must(reviewModule2LegacyVersionPrompt(p, {
      versionId: "legacy-dev",
      status: "unknown",
      note: "换过电脑，找不到当时的记录了",
    }, STEP3_TIME))

    // 旧图自身字段严禁被篡改
    expect(p.imageVersions.find(v => v.id === "legacy-open")).toEqual(legacyOpen)
    expect(p.imageVersions.find(v => v.id === "legacy-dev")).toEqual(legacyDevEmpty)

    // opening 可以复核通过并解锁 G2，但 development 因 unknown 不能通过 G3
    p = must(confirmModule2Lesson3PanelReview(p, "opening", STEP3_TIME))
    expect(computeModule2Lesson3Gates(p).step2).toBe(true)
    const unknownReviewAttempt = confirmModule2Lesson3PanelReview(p, "development", STEP3_TIME)
    expect(unknownReviewAttempt.ok).toBe(false)
    expect(computeModule2Lesson3Gates(p).step3).toBe(false)

    // unknown 状态下依然是合法的 v3 档案，可以保存草稿和导出导入 .cqpack，且往返不丢
    expect(decodeModule2Portfolio(JSON.parse(JSON.stringify(p))).ok).toBe(true)
    const draftWithRev = { ...p, revision: 4 }
    const draftPack = await prepareModule2LearningPackage({
      flush: async () => draftWithRev,
      readSnapshot: async () => ({
        revision: 4,
        portfolio: draftWithRev,
        assets: [refAsset, comicAsset],
        missingAssetIds: [],
      }),
      now: new Date(STEP3_TIME),
    })
    expect(draftPack.ok).toBe(true)
    if (!draftPack.ok) return
    const roundTrippedUnknown = await readCqpackArchive(draftPack.bytes, LATER)
    expect(roundTrippedUnknown.portfolio.lesson3?.versionPromptReviews["legacy-dev"]).toEqual({
      status: "unknown",
      originalPromptSnapshot: "",
      actualPromptText: null,
      reviewedAt: STEP3_TIME,
      note: "换过电脑，找不到当时的记录了",
    })
    expect(roundTrippedUnknown.portfolio.lesson3?.versionPromptReviews["legacy-open"]?.status).toBe("confirmed-existing")

    // 3) 学生后来在外部工具找回了记录，改为 supplemented 补录实际文本 -> 可通过 G3 与 G4
    let supplemented = must(reviewModule2LegacyVersionPrompt(roundTrippedUnknown.portfolio, {
      versionId: "legacy-dev",
      status: "supplemented",
      actualPromptText: "下午小区楼门口，戴眼镜的陈叔叔扶自行车指着台阶，短黑发初中生停下手机",
      note: "从手机截图找回了当时的生成词",
    }, LATER))
    // 原版本 prompt 依然保持空字符串，promptConfirmedAt 依然为 null
    expect(supplemented.imageVersions.find(v => v.id === "legacy-dev")?.prompt).toBe("")
    expect(supplemented.imageVersions.find(v => v.id === "legacy-dev")?.promptConfirmedAt).toBeNull()

    supplemented = must(confirmModule2Lesson3PanelReview(supplemented, "development", LATER))
    expect(computeModule2Lesson3Gates(supplemented).step3).toBe(true)
    supplemented = must(setModule2Lesson3ConnectionText(supplemented, "两格衔接清楚，补录提示词后记录完整。"))
    supplemented = must(confirmModule2Lesson3Completion(supplemented, LATER))
    expect(computeModule2Lesson3Gates(supplemented).completed).toBe(true)

    // 补核对再次修改时，最终衔接确认必须失效
    const changedReviewAgain = must(reviewModule2LegacyVersionPrompt(supplemented, {
      versionId: "legacy-dev",
      status: "supplemented",
      actualPromptText: "下午小区楼门口，陈叔叔扶车指台阶，林禾停下手机（修正一处漏字）",
      note: "再次核对原截图修正一处字词",
    }, "2026-11-12T09:30:00.000Z"))
    expect(changedReviewAgain.lesson3?.connectionReview.confirmedAt).toBeNull()
    expect(computeModule2Lesson3Gates(changedReviewAgain)).toEqual({
      step1: true,
      step2: true,
      step3: true,
      step4: false,
      completed: false,
    })
  })
})

describe("课时 3 第 1 关就地工作设定（不反写前课 + 留痕 + 兼容旧结构 v3）", () => {
  it("不含新工作设定字段的既有 v3 lesson3 JSON 仍能无损通过 validateModule2PortfolioV3 并保留门禁确认", async () => {
    const refAsset = await makePngAsset(ONE_PIXEL_PNG)
    const comicAsset = await makePngAsset(SECOND_PIXEL_PNG)
    const done = buildCompletedLesson3Portfolio(refAsset.assetId, comicAsset.assetId)

    const legacyV3Json = asHistoricalV3Document(done)
    const rawL3 = legacyV3Json.lesson3 as Record<string, unknown>
    delete rawL3.workingNarrative
    delete rawL3.workingSharedSettings
    delete rawL3.workingReferenceVersionId

    const validated = validateModule2PortfolioV3(legacyV3Json)
    expect(validated.ok).toBe(true)
    if (!validated.ok) return
    expect(validated.value.lesson3?.workingNarrative).toBeNull()
    expect(validated.value.lesson3?.workingSharedSettings).toBeNull()
    expect(validated.value.lesson3?.workingReferenceVersionId).toBeNull()
    expect(computeModule2Lesson3Gates(validated.value).completed).toBe(true)
  })

  it("就地修改起承分镜、共同设定与角色参考图时，课时 1 和课时 2 原数据与完成态 100% 不变，留痕与上下文同步生效，并可一键恢复", async () => {
    const refAsset = await makePngAsset(ONE_PIXEL_PNG)
    const refAsset2 = await makePngAsset(SECOND_PIXEL_PNG)
    let p = buildLesson2CompletedPortfolio(refAsset.assetId)

    // 快照冻结前课课时 1 与课时 2 的原始记录
    const originalStoryboard = JSON.parse(JSON.stringify(p.storyboard))
    const originalLesson1 = JSON.parse(JSON.stringify(p.lesson1))
    const originalLesson2 = JSON.parse(JSON.stringify(p.lesson2))
    const originalLesson2SelectedRef = p.selectedVersions["character-reference"]

    // 在档案中追加第二张角色参考图版本 ref-2（模拟第 1 关上传新参考图）
    const refVer2 = buildModule2Lesson2ImageVersion({
      id: "ref-2",
      slot: "character-reference",
      sourceSnapshotId: p.sourceSnapshot!.id,
      mainAssetId: refAsset2.assetId,
      originalAssetId: refAsset2.assetId,
      prompt: "课时 3 第 1 关补充上传的新角色参考图",
      referenceAssetIds: [],
      createdAt: LATER,
      toolLabel: "",
      note: "课时 3 上传",
      lesson2Context: {
        sourceSnapshotId: p.lesson2!.context.sourceSnapshotId,
        storyboardSnapshot: { ...p.lesson2!.context.storyboardSnapshot },
        settingsSnapshot: snapshotModule2Lesson2Settings(p.lesson2!),
      },
    })
    p = addModule2ImageVersion(p, refVer2).portfolio
    p = must(initializeModule2Lesson3(p, NOW))

    // 1. 就地修改起、承分镜句（尚未改过第 2 关描述时，自动同步起稿描述）
    expect(setModule2Lesson3WorkingNarrative(p, { opening: "   ", development: "有内容" }).ok).toBe(false)
    p = must(setModule2Lesson3WorkingNarrative(p, {
      opening: "本课微调起句：深夜十一点，林禾拉紧窗帘但枕头仍被路灯照亮。",
      development: "本课微调承句：次日下午楼门口，陈叔叔扶车指出台阶太暗。",
    }))
    expect(getModule2Lesson3NarrativeModification(p)).toEqual({
      modified: true,
      openingModified: true,
      developmentModified: true,
    })
    expect(getModule2Lesson3EffectiveNarrative(p).opening).toContain("本课微调起句")
    expect(p.lesson3?.panels.opening.sceneDescription).toContain("本课微调起句")

    // 2. 就地修改四格共同设定（角色名、3-5 特征、2-3 视觉词、3-5 色卡校验）
    expect(setModule2Lesson3WorkingSharedSettings(p, {
      characterLabel: "林禾",
      traits: ["只有两条", "不够三条"],
      visualWords: ["清晰线条", "冷暖对比"],
      palette: [{ hex: "#1E293B", label: "" }, { hex: "#F8FAFC", label: "" }, { hex: "#64748B", label: "" }],
    }, LATER).ok).toBe(false)

    p = must(setModule2Lesson3WorkingSharedSettings(p, {
      characterLabel: "林禾（本课微调）",
      traits: ["短黑发微卷", "深蓝拉链外套", "白色帆布鞋", "灰色双肩包"],
      visualWords: ["柔和水彩", "低饱和色"],
      palette: [
        { hex: "#2B3A55", label: "深夜蓝" },
        { hex: "#F2E5E5", label: "柔白" },
        { hex: "#CE7777", label: "暖砖红" },
      ],
    }, LATER))
    expect(isModule2Lesson3SettingsModified(p)).toBe(true)
    expect(getModule2Lesson3EffectiveSettings(p)?.characterLabel).toBe("林禾（本课微调）")

    // 3. 就地切换本课角色参考图为 ref-2
    p = must(selectModule2Lesson3ReferenceVersion(p, "ref-2"))
    expect(isModule2Lesson3ReferenceModified(p)).toBe(true)
    expect(getModule2Lesson3EffectiveReferenceVersion(p)?.id).toBe("ref-2")

    // 核心铁律验证：课时 1 与课时 2 原数据、原选图指针与完成态 100% 未被改动！
    expect(p.storyboard).toEqual(originalStoryboard)
    expect(p.lesson1).toEqual(originalLesson1)
    expect(p.lesson2).toEqual(originalLesson2)
    expect(p.selectedVersions["character-reference"]).toBe(originalLesson2SelectedRef)
    expect(computeModule2Lesson1Gates(p).completed).toBe(true)
    expect(computeModule2Lesson2Gates(p).completed).toBe(true)

    // 4. 确认第 1 关后，捕获第 3 关上传上下文冻结的是课时 3 当前生效的新分镜、新设定与新参考图 ref-2
    p = must(confirmModule2Lesson3Context(p, LATER))
    expect(computeModule2Lesson3Gates(p).step1).toBe(true)
    const uploadCtx = captureModule2Lesson3UploadContext(p, "opening", LATER)
    expect(uploadCtx?.sentencesSnapshot.opening).toContain("本课微调起句")
    expect(uploadCtx?.settingsSnapshot.characterLabel).toBe("林禾（本课微调）")
    expect(uploadCtx?.settingsSnapshot.visualWords).toEqual(["柔和水彩", "低饱和色"])
    expect(uploadCtx?.availableReference).toEqual({
      versionId: "ref-2",
      mainAssetId: refAsset2.assetId,
    })

    // 5. 学习包往返完整保留 workingNarrative / workingSharedSettings / workingReferenceVersionId
    const withRev = { ...p, revision: 9 }
    const packed = await prepareModule2LearningPackage({
      flush: async () => withRev,
      readSnapshot: async () => ({
        revision: 9,
        portfolio: withRev,
        assets: [refAsset, refAsset2],
        missingAssetIds: [],
      }),
      now: new Date(LATER),
    })
    expect(packed.ok).toBe(true)
    if (!packed.ok) return
    const unpacked = await readCqpackArchive(packed.bytes, LATER)
    expect(isModule2Lesson3SettingsModified(unpacked.portfolio)).toBe(true)
    expect(isModule2Lesson3ReferenceModified(unpacked.portfolio)).toBe(true)
    expect(getModule2Lesson3NarrativeModification(unpacked.portfolio).modified).toBe(true)

    // 6. 一键恢复课时 1 原句、课时 2 原设定与原参考图，留痕自动收口清除，且使已确认 G1 进入待重确认状态
    let restored = must(resetModule2Lesson3WorkingNarrative(unpacked.portfolio))
    restored = must(resetModule2Lesson3WorkingSharedSettings(restored))
    restored = must(resetModule2Lesson3ReferenceVersion(restored))
    expect(restored.lesson3?.workingNarrative).toBeNull()
    expect(restored.lesson3?.workingSharedSettings).toBeNull()
    expect(restored.lesson3?.workingReferenceVersionId).toBeNull()
    expect(getModule2Lesson3NarrativeModification(restored).modified).toBe(false)
    expect(isModule2Lesson3SettingsModified(restored)).toBe(false)
    expect(isModule2Lesson3ReferenceModified(restored)).toBe(false)
    expect(computeModule2Lesson3Gates(restored).step1).toBe(false)
  })
})

describe("课时 3 第 4 关按格多版本选择依据门禁、换选失效与旧 v3 兼容", () => {
  it("单版本免填过 G4；多版本必选拦截与通过；起承两格独立保存互不覆盖；更换选定版本触发重新核对；兼容旧 optionalIteration 并完整往返 .cqpack", async () => {
    const refAsset = await makePngAsset(ONE_PIXEL_PNG)
    const comicAsset = await makePngAsset(SECOND_PIXEL_PNG)

    // 1. 两格均为单版本时：无需填写对比记录即可直接通过 G4
    let p = buildCompletedLesson3Portfolio(refAsset.assetId, comicAsset.assetId)
    expect(doesModule2Lesson3SlotRequireVersionChoiceReview(p, "opening")).toBe(false)
    expect(doesModule2Lesson3SlotVersionChoiceReviewRequire(p)).toEqual([false, false])
    expect(isModule2Lesson3SlotVersionChoiceReviewValid(p, "opening")).toBe(true)
    expect(isModule2Lesson3SlotVersionChoiceReviewValid(p, "development")).toBe(true)
    expect(computeModule2Lesson3Gates(p).completed).toBe(true)

    // 2. 给「起」和「承」分别添加第 2 个版本并选定 v2：此时两格均变为 count >= 2，未填依据前拦截 G4
    const openV2 = buildLesson3UploadedVersion(p, {
      id: "l3-open-2",
      slot: "opening",
      assetId: comicAsset.assetId,
      prompt: "起格 v2 实际提示词：补充写清枕头白光",
      confirmedAt: LATER,
    })
    const devV2 = buildLesson3UploadedVersion(p, {
      id: "l3-dev-2",
      slot: "development",
      assetId: comicAsset.assetId,
      prompt: "承格 v2 实际提示词：补充写清陈叔叔指台阶",
      confirmedAt: LATER,
    })
    p = addModule2ImageVersion(p, openV2).portfolio
    p = addModule2ImageVersion(p, devV2).portfolio
    p = must(selectModule2Lesson3PanelVersion(p, "opening", "l3-open-2", LATER))
    p = must(selectModule2Lesson3PanelVersion(p, "development", "l3-dev-2", LATER))

    expect(doesModule2Lesson3SlotRequireVersionChoiceReview(p, "opening")).toBe(true)
    expect(doesModule2Lesson3SlotRequireVersionChoiceReview(p, "development")).toBe(true)
    expect(isModule2Lesson3SlotVersionChoiceReviewValid(p, "opening")).toBe(false)
    expect(isModule2Lesson3SlotVersionChoiceReviewValid(p, "development")).toBe(false)
    expect(computeModule2Lesson3Gates(p).step3).toBe(true)
    expect(computeModule2Lesson3Gates(p).completed).toBe(false)
    expect(confirmModule2Lesson3Connection(p, LATER).ok).toBe(false)

    // 非法对比版本（与选定版相同或跨槽位）直接拒绝
    expect(updateModule2Lesson3VersionChoiceReview(p, "opening", {
      comparisonVersionId: "l3-open-2",
      adjustmentSummary: "微调",
      choiceReason: "更好",
    }, LATER).ok).toBe(false)
    expect(updateModule2Lesson3VersionChoiceReview(p, "opening", {
      comparisonVersionId: "l3-dev-1",
      adjustmentSummary: "微调",
      choiceReason: "更好",
    }, LATER).ok).toBe(false)

    // 先实时保存草稿（只填一句，另一句为空）：草稿合法可落盘，但门禁仍为 false
    p = must(updateModule2Lesson3VersionChoiceReview(p, "opening", {
      comparisonVersionId: "l3-open-1",
      adjustmentSummary: "补充写清窗帘缝隙白光落在床头枕头上",
      choiceReason: "   ",
    }, LATER))
    expect(decodeModule2Portfolio(JSON.parse(JSON.stringify(p))).ok).toBe(true)
    expect(isModule2Lesson3SlotVersionChoiceReviewValid(p, "opening")).toBe(false)
    expect(confirmModule2Lesson3Connection(p, LATER).ok).toBe(false)

    // 填齐「起」格两句：此时「起」有效，但「承」未填仍拦截 G4
    p = must(updateModule2Lesson3VersionChoiceReview(p, "opening", {
      comparisonVersionId: "l3-open-1",
      adjustmentSummary: "补充写清窗帘缝隙白光落在床头枕头上",
      choiceReason: "v2 比 v1 完整露出了枕头亮斑，构图更清楚",
    }, LATER))
    expect(isModule2Lesson3SlotVersionChoiceReviewValid(p, "opening")).toBe(true)
    expect(isModule2Lesson3SlotVersionChoiceReviewValid(p, "development")).toBe(false)
    expect(confirmModule2Lesson3Connection(p, LATER).ok).toBe(false)

    // 填齐「承」格两句：两格独立保存互不覆盖，确认完成后通过 G4
    p = must(updateModule2Lesson3VersionChoiceReview(p, "development", {
      comparisonVersionId: "l3-dev-1",
      adjustmentSummary: "附了本课角色参考图并写明陈叔叔扶车指台阶",
      choiceReason: "v2 角色短黑发深蓝外套更稳，台阶位置一眼能看懂",
    }, LATER))
    expect(p.lesson3?.connectionReview.versionChoiceReviews.opening?.choiceReason).toContain("枕头亮斑")
    expect(p.lesson3?.connectionReview.versionChoiceReviews.development?.choiceReason).toContain("台阶位置")

    p = must(confirmModule2Lesson3Connection(p, LATER))
    expect(computeModule2Lesson3Gates(p).completed).toBe(true)

    // 修改任一格 versionChoiceReviews 语义内容时，使旧 confirmedAt 失效，直到重新点击完成确认
    const editedReason = must(updateModule2Lesson3VersionChoiceReview(p, "opening", {
      comparisonVersionId: "l3-open-1",
      adjustmentSummary: "补充写清窗帘缝隙白光落在床头枕头上",
      choiceReason: "v2 比 v1 完整露出了枕头亮斑与拉窗帘手势",
    }, "2026-11-12T09:10:00.000Z"))
    expect(editedReason.lesson3?.connectionReview.confirmedAt).toBeNull()
    expect(computeModule2Lesson3Gates(editedReason).completed).toBe(false)
    p = must(confirmModule2Lesson3Connection(editedReason, "2026-11-12T09:15:00.000Z"))
    expect(computeModule2Lesson3Gates(p).completed).toBe(true)

    // 3. 后续更换该格选定版本（从 v2 换选回 v1）：原 versionChoiceReviews.opening 因 selectedVersionId 不匹配而失效，触发重新核对
    const switchedBackToV1 = must(selectModule2Lesson3PanelVersion(p, "opening", "l3-open-1", "2026-11-12T09:20:00.000Z"))
    expect(isModule2Lesson3SlotVersionChoiceReviewValid(switchedBackToV1, "opening")).toBe(false)
    expect(isModule2Lesson3SlotVersionChoiceReviewValid(switchedBackToV1, "development")).toBe(true)
    expect(computeModule2Lesson3Gates(switchedBackToV1).completed).toBe(false)
    expect(confirmModule2Lesson3Connection(switchedBackToV1, "2026-11-12T09:21:00.000Z").ok).toBe(false)

    // 重新核对绑定新选定 v1（对比 v2）后可再次完成 G4
    let reboundV1 = must(updateModule2Lesson3VersionChoiceReview(switchedBackToV1, "opening", {
      comparisonVersionId: "l3-open-2",
      selectedVersionId: "l3-open-1",
      adjustmentSummary: "对比两版构图远近后改选初版",
      choiceReason: "v1 全景更完整地交代了夜晚卧室窗户与床的位置关系",
    }, "2026-11-12T09:22:00.000Z"))
    reboundV1 = must(confirmModule2Lesson3Connection(reboundV1, "2026-11-12T09:23:00.000Z"))
    expect(computeModule2Lesson3Gates(reboundV1).completed).toBe(true)

    // 4. .cqpack 学习包往返 100% 保留两格 versionChoiceReviews
    const withRev = { ...reboundV1, revision: 16 }
    const packed = await prepareModule2LearningPackage({
      flush: async () => withRev,
      readSnapshot: async () => ({
        revision: 16,
        portfolio: withRev,
        assets: [refAsset, comicAsset],
        missingAssetIds: [],
      }),
      now: new Date("2026-11-12T09:25:00.000Z"),
    })
    expect(packed.ok).toBe(true)
    if (!packed.ok) return
    const unpacked = await readCqpackArchive(packed.bytes, "2026-11-12T09:30:00.000Z")
    expect(unpacked.portfolio.lesson3?.connectionReview.versionChoiceReviews).toEqual({
      opening: {
        comparisonVersionId: "l3-open-2",
        selectedVersionId: "l3-open-1",
        adjustmentSummary: "对比两版构图远近后改选初版",
        choiceReason: "v1 全景更完整地交代了夜晚卧室窗户与床的位置关系",
        updatedAt: "2026-11-12T09:22:00.000Z",
      },
      development: {
        comparisonVersionId: "l3-dev-1",
        selectedVersionId: "l3-dev-2",
        adjustmentSummary: "附了本课角色参考图并写明陈叔叔扶车指台阶",
        choiceReason: "v2 角色短黑发深蓝外套更稳，台阶位置一眼能看懂",
        updatedAt: LATER,
      },
    })
    expect(computeModule2Lesson3Gates(unpacked.portfolio).completed).toBe(true)

    // 5. 旧结构 v3（无 versionChoiceReviews、带旧 optionalIteration）经 validateModule2PortfolioV3 无损兼容归一化
    const singleVerDone = buildCompletedLesson3Portfolio(refAsset.assetId, comicAsset.assetId)
    const oldBrowserV3 = asHistoricalV3Document(singleVerDone)
    const oldConn = (oldBrowserV3.lesson3 as Record<string, unknown>).connectionReview as Record<string, unknown>
    delete oldConn.versionChoiceReviews
    oldConn.optionalIteration = {
      slot: "opening",
      beforeVersionId: "l3-open-1",
      afterVersionId: "l3-open-1",
      problem: "旧版遗留问题",
      changedConditions: "旧版遗留条件",
      judgment: "旧版遗留判断",
    }
    const compatChecked = validateModule2PortfolioV3(oldBrowserV3)
    expect(compatChecked.ok).toBe(true)
    if (compatChecked.ok) {
      expect(compatChecked.value.lesson3?.connectionReview.versionChoiceReviews).toEqual({
        opening: null,
        development: null,
      })
      expect(computeModule2Lesson3Gates(compatChecked.value).completed).toBe(true)
    }
  })
})

/** 把当前档案还原成历史 v3 文档，供旧结构兼容测试调用 v3 白名单。 */
function asHistoricalV3Document(portfolio: Module2Portfolio): Record<string, unknown> {
  const raw = JSON.parse(JSON.stringify(portfolio)) as Record<string, unknown>
  raw.schemaVersion = 3
  delete raw.lesson4
  delete raw.lesson5
  delete raw.lesson6
  if (Array.isArray(raw.imageVersions)) {
    for (const image of raw.imageVersions) {
      if (image && typeof image === "object") {
        delete (image as Record<string, unknown>).lesson4Context
        delete (image as Record<string, unknown>).lesson5Context
      }
    }
  }
  return raw
}

function doesModule2Lesson3SlotVersionChoiceReviewRequire(p: Module2Portfolio): [boolean, boolean] {
  return [
    doesModule2Lesson3SlotRequireVersionChoiceReview(p, "opening"),
    doesModule2Lesson3SlotRequireVersionChoiceReview(p, "development"),
  ]
}
