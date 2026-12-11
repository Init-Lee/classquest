/**
 * 文件说明：模块 2 课时 3 图片上传与单一保存协调器闭环回归测试（A05–A10、A16、A23）。
 * 职责：基于 fake-indexeddb、真实保存协调器、课时 3 面板上传服务与 .cqpack 打包读回链路，完整实测逐张提示词核对往返（A05）、实际附图不默认填入（A06）、异步准备期间改文字切页签不丢字不串槽位（A07）、导入/重置/换源/进退教师模式取消隔离（A08）、operationId 幂等与提交失败恢复及缩略图失败不回滚（A09）、同字节资产去重但版本提示词独立保留（A10）、上传与改字中立即导出等待一致 revision 且无临时 blob 地址（A16），以及课时 2 参考图上传零退化回归（A23）。
 * 更新触发：image-submit.ts、image-versions.ts、module2-save-coordinator.ts、Module2Provider.tsx、upload-panel-image.ts 或学习包快照等待规则变化时，需要同步更新本文件。
 */

import { readFileSync } from "node:fs"
import { IDBFactory } from "fake-indexeddb"
import { describe, expect, it, vi } from "vitest"
import { Module2SaveCoordinator } from "@/modules/module-2-ai-comic/app/providers/module2-save-coordinator"
import { createModule2MemoryPersistence } from "@/modules/module-2-ai-comic/app/providers/module2-teacher-mode"
import {
  MODULE2_IMAGE_STUDENT_MESSAGES,
  type Module2Lesson2ImageUploadCapture,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import {
  addModule2ImageVersion,
  buildModule2Lesson2ImageVersion,
  captureModule2Lesson2UploadContext,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import { computeModule2Lesson2Gates, snapshotModule2Lesson2Settings } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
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
import { computeModule2Lesson3Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  confirmModule2Lesson3Context,
  confirmModule2Lesson3Descriptions,
  initializeModule2Lesson3,
  setModule2Lesson3ConnectionText,
  setModule2Lesson3PromptDraft,
  setModule2Lesson3SceneDescription,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import type {
  Lesson3PanelSlot,
  Module2Portfolio,
  Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import type { PrepareModule2ImageDeps } from "@/modules/module-2-ai-comic/features/assets/asset-service"
import { sha256Hex } from "@/modules/module-2-ai-comic/features/assets/sha256"
import {
  captureModule2Lesson3PanelUpload,
  uploadModule2Lesson3PanelImage,
  type Module2Lesson3PanelUploadRequest,
} from "@/modules/module-2-ai-comic/features/assets/upload-panel-image"
import { uploadModule2ReferenceImage } from "@/modules/module-2-ai-comic/features/assets/upload-reference-image"
import { readCqpackArchive } from "@/modules/module-2-ai-comic/features/learning-package/package-read"
import { prepareModule2LearningPackage } from "@/modules/module-2-ai-comic/features/learning-package/prepare-learning-package"
import { unzipCqpack } from "@/modules/module-2-ai-comic/features/learning-package/package-zip"
import { resolveLesson3ReferenceBadgeText } from "@/modules/module-2-ai-comic/lessons/lesson-3/guards"
import { createModule2DbProvider, MODULE2_STORES } from "@/modules/module-2-ai-comic/infra/persistence/indexeddb/connection"
import { Module2AssetRepository } from "@/modules/module-2-ai-comic/infra/persistence/repositories/asset.repository"
import { Module2PortfolioRepository } from "@/modules/module-2-ai-comic/infra/persistence/repositories/portfolio.repository"

const BASE_TIME = "2026-11-18T08:00:00.000Z"
const STEP2_TIME = "2026-11-18T08:05:00.000Z"
const OPEN_CONFIRM_TIME = "2026-11-18T08:12:00.000Z"
const DEV_CONFIRM_TIME = "2026-11-18T08:18:00.000Z"
const EXPORT_TIME = "2026-11-18T08:30:00.000Z"

const LEGACY_V1_PATH = ".cursor/skills/build-classquest-module2-lesson2/assets/legacy-v1-completed.json"

/** 三份字节不同的合法 1×1 PNG（分别用作课时 2 参考图、课时 3 起格图、课时 3 承格图）。 */
const REF_PNG_BYTES = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="),
  ch => ch.charCodeAt(0),
)
const OPEN_PNG_BYTES = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC"),
  ch => ch.charCodeAt(0),
)
const DEV_PNG_BYTES = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="),
  ch => ch.charCodeAt(0),
)

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>(done => { resolve = done })
  return { promise, resolve }
}

function must<T extends { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }>(res: T): Module2Portfolio {
  if (!res.ok) throw new Error(res.reason)
  return res.portfolio
}

function createFakePrepareDeps(options: { beforeDecode?: () => Promise<void> } = {}): PrepareModule2ImageDeps {
  return {
    decode: async () => {
      if (options.beforeDecode) await options.beforeDecode()
      return { width: 1, height: 1, close() {} }
    },
    hasAlpha: () => false,
    render: async () => new Blob([OPEN_PNG_BYTES], { type: "image/jpeg" }),
  }
}

async function makeStoredPngAsset(bytes: Uint8Array, createdAt = BASE_TIME): Promise<Module2StoredAsset> {
  const sha256 = await sha256Hex(bytes)
  return {
    assetId: `sha256:${sha256}`,
    blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "image/png" }),
    mime: "image/png",
    byteLength: bytes.byteLength,
    width: 1,
    height: 1,
    sha256,
    createdAt,
  }
}

function setupDb() {
  const factory = new IDBFactory()
  const getDb = createModule2DbProvider(factory)
  return {
    factory,
    getDb,
    repo: new Module2PortfolioRepository(getDb),
    assets: new Module2AssetRepository(getDb),
  }
}

async function countStoredAssets(getDb: () => Promise<IDBDatabase>): Promise<number> {
  const db = await getDb()
  return new Promise((resolve, reject) => {
    const req = db.transaction(MODULE2_STORES.assets).objectStore(MODULE2_STORES.assets).count()
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

/** 构造已完成课时 1 + 课时 2（含已选角色参考图 ref-1）并推进到课时 3 第 3 关前的初始档案。 */
async function buildLesson3Step3Portfolio() {
  const rawV1 = JSON.parse(readFileSync(LEGACY_V1_PATH, "utf8")) as Record<string, unknown>
  const decoded = readModule2Portfolio(rawV1)
  if (!decoded.ok) throw new Error(decoded.errors.join("\n"))

  const refAsset = await makeStoredPngAsset(REF_PNG_BYTES)
  let p = must(initializeModule2Lesson2(decoded.value, BASE_TIME))
  p = must(setModule2Lesson2CharacterLabel(p, "林禾"))
  p = must(setModule2Lesson2CharacterTraits(p, ["短黑发", "深蓝拉链外套", "浅色圆领衫"]))
  p = must(confirmModule2Lesson2Character(p, BASE_TIME))
  p = must(setModule2Lesson2Palette(p, [
    { hex: "#1E293B", label: "夜蓝" },
    { hex: "#F8FAFC", label: "亮白" },
    { hex: "#64748B", label: "阴影灰" },
  ]))
  p = must(markModule2Lesson2PalettePromptCopied(p, BASE_TIME))
  p = must(confirmModule2Lesson2Appearance(p, BASE_TIME))

  const refVersion = buildModule2Lesson2ImageVersion({
    id: "ref-1",
    slot: "character-reference",
    sourceSnapshotId: p.sourceSnapshot!.id,
    mainAssetId: refAsset.assetId,
    originalAssetId: refAsset.assetId,
    prompt: "初中生林禾角色参考图，短黑发，深蓝拉链外套，简洁浅灰背景",
    referenceAssetIds: [],
    createdAt: BASE_TIME,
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
    choiceReason: "五官与深蓝外套清晰，可作为起承两格共同参考。",
  }, BASE_TIME))
  p = must(confirmModule2Lesson2SharedSettings(p, BASE_TIME))

  p = must(initializeModule2Lesson3(p, BASE_TIME))
  p = must(confirmModule2Lesson3Context(p, BASE_TIME))
  p = must(setModule2Lesson3SceneDescription(p, "opening", "夜晚十点半卧室，林禾伸手拉紧窗帘，窗外路灯白光仍照在枕头上。"))
  p = must(setModule2Lesson3SceneDescription(p, "development", "第二天下午楼门口，陈叔叔扶着自行车指向台阶，林禾停下手机倾听。"))
  p = must(setModule2Lesson3PromptDraft(p, "opening", "自动整理的起格草稿（未发给工具的原版）", { rebuildBasis: true }))
  p = must(setModule2Lesson3PromptDraft(p, "development", "自动整理的承格草稿（未发给工具的原版）", { rebuildBasis: true }))
  p = must(confirmModule2Lesson3Descriptions(p, STEP2_TIME))

  return { portfolio: p, refAsset }
}

async function setupLesson3Coordinator(
  overrides: {
    commitImage?: Module2PortfolioRepository["saveImageVersion"]
    putThumbnail?: Module2AssetRepository["putThumbnail"]
  } = {},
) {
  const env = setupDb()
  const { portfolio, refAsset } = await buildLesson3Step3Portfolio()
  const saved = await env.repo.replaceAtomically(portfolio, [refAsset])
  const hydrated = { ...portfolio, revision: saved.revision }

  const coordinator = new Module2SaveCoordinator({
    save: next => env.repo.savePortfolio(next),
    replace: (next, incoming) => env.repo.replaceAtomically(next, incoming),
    clear: () => env.repo.clearActivePortfolio(),
    commitImage: (next, incoming, options) =>
      (overrides.commitImage ?? env.repo.saveImageVersion.bind(env.repo))(next, incoming, options),
    assets: {
      getAsset: id => env.assets.getAsset(id),
      getThumbnail: (id, ver) => env.assets.getThumbnail(id, ver),
      putThumbnail: record => (overrides.putThumbnail ?? env.assets.putThumbnail.bind(env.assets))(record),
      release: () => undefined,
    },
  })
  coordinator.hydrate(hydrated)

  const uploadPanel = (
    bytes: Uint8Array,
    input: Module2Lesson3PanelUploadRequest,
    prepareDeps: PrepareModule2ImageDeps = createFakePrepareDeps(),
  ) => uploadModule2Lesson3PanelImage({
    file: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "image/png" }),
    input,
    captureUpload: req => captureModule2Lesson3PanelUpload(coordinator, req),
    submit: (prepared, capture) => coordinator.submitPreparedImage(prepared, capture),
    trackWork: work => coordinator.trackImageWork(work),
    prepareDeps,
  })

  return { env, coordinator, refAsset, uploadPanel }
}

describe("课时 3 图片通路扩展与保存协调器回归（A05–A10、A16、A23）", () => {
  it("A05：外部临时改过 prompt 后分别上传起和承，各自保存核对后的实际 prompt 与确认时间，不改草稿不自动选定，导出导入 .cqpack 后一一对应", async () => {
    const { env, coordinator, uploadPanel } = await setupLesson3Coordinator()

    const openRes = await uploadPanel(OPEN_PNG_BYTES, {
      slot: "opening",
      prompt: "外部工具实测修改后的起格提示词：近景拉窗帘，一道冷白路灯光落在枕头边沿，单格无文字",
      promptConfirmedAt: OPEN_CONFIRM_TIME,
      toolName: "豆包绘图",
    })
    const devRes = await uploadPanel(DEV_PNG_BYTES, {
      slot: "development",
      prompt: "外部工具实测修改后的承格提示词：下午小区楼门口暖阳，戴眼镜的陈叔叔扶自行车指台阶，单格无文字",
      promptConfirmedAt: DEV_CONFIRM_TIME,
      toolName: "即梦",
    })

    expect(openRes.status).toBe("saved")
    expect(devRes.status).toBe("saved")

    const current = coordinator.getCurrent()!
    const openVer = current.imageVersions.find(v => v.id === openRes.versionId)!
    const devVer = current.imageVersions.find(v => v.id === devRes.versionId)!

    expect(openVer).toMatchObject({
      slot: "opening",
      recordOrigin: "lesson3-upload",
      lesson2Context: null,
      prompt: "外部工具实测修改后的起格提示词：近景拉窗帘，一道冷白路灯光落在枕头边沿，单格无文字",
      promptConfirmedAt: OPEN_CONFIRM_TIME,
      toolLabel: "豆包绘图",
    })
    expect(devVer).toMatchObject({
      slot: "development",
      recordOrigin: "lesson3-upload",
      lesson2Context: null,
      prompt: "外部工具实测修改后的承格提示词：下午小区楼门口暖阳，戴眼镜的陈叔叔扶自行车指台阶，单格无文字",
      promptConfirmedAt: DEV_CONFIRM_TIME,
      toolLabel: "即梦",
    })
    // 页面待生成草稿保持原样，未被实际 prompt 反写
    expect(current.lesson3?.panels.opening.promptDraft).toBe("自动整理的起格草稿（未发给工具的原版）")
    expect(current.lesson3?.panels.development.promptDraft).toBe("自动整理的承格草稿（未发给工具的原版）")

    // 上传不等于选定，选定不等于完成
    expect(current.selectedVersions.opening).toBeUndefined()
    expect(current.selectedVersions.development).toBeUndefined()
    expect(computeModule2Lesson3Gates(current).step3).toBe(false)
    expect(current.lesson3?.completed).toBe(false)

    // 经 .cqpack 导出再导入新仓库恢复后，各自实际 prompt 与确认时间完全对应
    const packed = await prepareModule2LearningPackage({
      flush: () => coordinator.flush(),
      readSnapshot: id => env.repo.readExportSnapshot(id),
      now: new Date(EXPORT_TIME),
    })
    expect(packed.ok).toBe(true)
    if (!packed.ok) return

    const restored = await readCqpackArchive(packed.bytes, EXPORT_TIME)
    const dstEnv = setupDb()
    await dstEnv.repo.replaceAtomically(restored.portfolio, restored.assets)
    const loaded = await dstEnv.repo.getActivePortfolio()

    const loadedOpen = loaded?.imageVersions.find(v => v.id === openRes.versionId)
    const loadedDev = loaded?.imageVersions.find(v => v.id === devRes.versionId)
    expect(loadedOpen?.prompt).toBe(openVer.prompt)
    expect(loadedOpen?.promptConfirmedAt).toBe(OPEN_CONFIRM_TIME)
    expect(loadedOpen?.lesson3Context?.slot).toBe("opening")
    expect(loadedDev?.prompt).toBe(devVer.prompt)
    expect(loadedDev?.promptConfirmedAt).toBe(DEV_CONFIRM_TIME)
    expect(loadedDev?.lesson3Context?.slot).toBe("development")
  })

  it("A06：参考图可用≠实际已附；未附图时如实存空数组 []，明确勾选附课时 2 参考图时如实记录该参考图资产 ID", async () => {
    const { env, coordinator, refAsset, uploadPanel } = await setupLesson3Coordinator()

    // 档案中当时确实存在已选定可用的课时 2 参考图 ref-1
    expect(coordinator.getCurrent()?.selectedVersions["character-reference"]).toBe("ref-1")

    // 1. 不附参考图上传（省略 referenceAssetIds）：绝不自动把 refAsset.assetId 填进去
    const withoutRef = await uploadPanel(OPEN_PNG_BYTES, {
      slot: "opening",
      prompt: "纯文字生成的起格提示词",
      promptConfirmedAt: OPEN_CONFIRM_TIME,
    })
    // 2. 明确勾选附了课时 2 角色参考图上传（并测试工具名首尾空白清洗）
    const withRef = await uploadPanel(DEV_PNG_BYTES, {
      slot: "development",
      prompt: "附了角色参考图生成的承格提示词",
      promptConfirmedAt: DEV_CONFIRM_TIME,
      referenceAssetIds: [refAsset.assetId, refAsset.assetId],
      toolName: "  可灵 AI  ",
    })

    expect(withoutRef.status).toBe("saved")
    expect(withRef.status).toBe("saved")

    const current = coordinator.getCurrent()!
    const vNoRef = current.imageVersions.find(v => v.id === withoutRef.versionId)!
    const vWithRef = current.imageVersions.find(v => v.id === withRef.versionId)!

    expect(vNoRef.referenceAssetIds).toEqual([])
    // 虽然本次未附参考图，历史上下文仍忠实记录当时存在可用参考图，二者语义严格区分
    expect(vNoRef.lesson3Context?.availableReference).toEqual({
      versionId: "ref-1",
      mainAssetId: refAsset.assetId,
    })

    expect(vWithRef.referenceAssetIds).toEqual([refAsset.assetId])
    expect(vWithRef.toolLabel).toBe("可灵 AI")

    // 3. 第 3 关承格同时勾选附了角色参考图 + 第 1 格“起”已选画面上传：去重保存双参考图资产 ID 并与徽章联动
    const openVerAssetId = vNoRef.mainAssetId
    const withDualRefs = await uploadPanel(DEV_PNG_BYTES, {
      slot: "development",
      prompt: "同时附了角色参考图与第1格起画面的承格提示词",
      promptConfirmedAt: DEV_CONFIRM_TIME,
      referenceAssetIds: [refAsset.assetId, openVerAssetId, refAsset.assetId],
      toolName: "即梦",
    })
    expect(withDualRefs.status).toBe("saved")
    const afterDual = coordinator.getCurrent()!
    const vDual = afterDual.imageVersions.find(v => v.id === withDualRefs.versionId)!
    expect(vDual.referenceAssetIds).toEqual([refAsset.assetId, openVerAssetId])
    expect(resolveLesson3ReferenceBadgeText(vNoRef, afterDual)).toBe("未附参考图")
    expect(resolveLesson3ReferenceBadgeText(vWithRef, afterDual)).toBe("已附角色参考图")
    expect(resolveLesson3ReferenceBadgeText(vDual, afterDual)).toBe("已附角色图+“起”画面")

    const packed = await prepareModule2LearningPackage({
      flush: () => coordinator.flush(),
      readSnapshot: id => env.repo.readExportSnapshot(id),
      now: new Date(EXPORT_TIME),
    })
    expect(packed.ok).toBe(true)
    if (!packed.ok) return
    const restored = await readCqpackArchive(packed.bytes, EXPORT_TIME)
    expect(restored.portfolio.imageVersions.find(v => v.id === withoutRef.versionId)?.referenceAssetIds).toEqual([])
    expect(restored.portfolio.imageVersions.find(v => v.id === withRef.versionId)?.referenceAssetIds).toEqual([refAsset.assetId])
    expect(restored.portfolio.imageVersions.find(v => v.id === withDualRefs.versionId)?.referenceAssetIds).toEqual([
      refAsset.assetId,
      openVerAssetId,
    ])
  })

  it("A07：图片异步准备与提交期间修改两格描述、草稿和衔接文字并切换页签，文字绝不丢失，图片仍落入捕获时的 slot 且冻结快照不被改写", async () => {
    const decodeStarted = deferred()
    const releaseDecode = deferred()
    const commitStarted = deferred()
    const releaseCommit = deferred()

    const { env, coordinator, refAsset } = await setupLesson3Coordinator({
      commitImage: async (next, incoming, options) => {
        commitStarted.resolve()
        await releaseCommit.promise
        return env.repo.saveImageVersion(next, incoming, options)
      },
    })

    const originalOpeningDesc = coordinator.getCurrent()!.lesson3!.panels.opening.sceneDescription
    const externalRefs: string[] = []
    let activeTabInUi: Lesson3PanelSlot = "opening"

    // 学生在“起”页签点击“确认记录并保存这张”
    const uploadPromise = uploadModule2Lesson3PanelImage({
      file: new Blob([OPEN_PNG_BYTES], { type: "image/png" }),
      input: {
        slot: activeTabInUi,
        prompt: "点击瞬间冻结的起格实际提示词",
        promptConfirmedAt: OPEN_CONFIRM_TIME,
        referenceAssetIds: externalRefs,
        toolName: "豆包",
      },
      captureUpload: req => captureModule2Lesson3PanelUpload(coordinator, req),
      submit: (prepared, capture) => coordinator.submitPreparedImage(prepared, capture),
      trackWork: work => coordinator.trackImageWork(work),
      prepareDeps: createFakePrepareDeps({
        beforeDecode: async () => {
          decodeStarted.resolve()
          await releaseDecode.promise
        },
      }),
    })

    await decodeStarted.promise

    // 异步解码期间：外部数组被突变、UI 切到“承”页签、学生连续修改起/承描述、提示词草稿与衔接反思
    externalRefs.push(refAsset.assetId)
    activeTabInUi = "development"
    expect(activeTabInUi).toBe("development")

    coordinator.update(p => must(setModule2Lesson3SceneDescription(p, "opening", "准备期间新改的起格画面描述")))
    coordinator.update(p => must(setModule2Lesson3PromptDraft(p, "opening", "准备期间新改的起格草稿")))
    coordinator.update(p => must(setModule2Lesson3SceneDescription(p, "development", "切到承页签后新改的承格画面描述")))
    coordinator.update(p => must(setModule2Lesson3ConnectionText(p, "准备期间顺手记下的衔接观察草稿")))

    releaseDecode.resolve()
    await commitStarted.promise

    // 进入数据库图片提交期间：学生又继续输入了最新反思文字
    coordinator.update(p => must(setModule2Lesson3ConnectionText(p, "提交途中最终定稿的衔接观察文字")))
    releaseCommit.resolve()

    const submitted = await uploadPromise
    const flushed = await coordinator.flush()
    expect(submitted.status).toBe("saved")

    // 1. 期间所有文字修改 100% 保留，没有被上传开始时的旧 portfolio 覆盖
    expect(flushed.lesson3?.panels.opening.sceneDescription).toBe("准备期间新改的起格画面描述")
    expect(flushed.lesson3?.panels.opening.promptDraft).toBe("准备期间新改的起格草稿")
    expect(flushed.lesson3?.panels.development.sceneDescription).toBe("切到承页签后新改的承格画面描述")
    expect(flushed.lesson3?.connectionReview.text).toBe("提交途中最终定稿的衔接观察文字")

    // 2. 新图片严格落入捕获时的 opening 槽位，绝没有因切页签变成 development，且冻结快照仍是点击瞬间的值
    const savedVer = flushed.imageVersions.find(v => v.id === submitted.versionId)!
    expect(savedVer.slot).toBe("opening")
    expect(savedVer.prompt).toBe("点击瞬间冻结的起格实际提示词")
    expect(savedVer.referenceAssetIds).toEqual([])
    expect(savedVer.lesson3Context?.slot).toBe("opening")
    expect(savedVer.lesson3Context?.sceneDescriptionSnapshot).toBe(originalOpeningDesc)

    const onDisk = await env.repo.getActivePortfolio()
    expect(onDisk?.lesson3?.connectionReview.text).toBe("提交途中最终定稿的衔接观察文字")
    expect(onDisk?.imageVersions.find(v => v.id === submitted.versionId)?.slot).toBe("opening")
  })

  it("A08：上传进行中发生导入学习包、重置档案、切换小说来源或进入/退出教师模式时旧任务立即作废；教师演示上传只留内存不污染学生库", async () => {
    // 1. 上传准备中导入新档案（replace）
    {
      const gate = deferred()
      const { env, coordinator, refAsset, uploadPanel } = await setupLesson3Coordinator()
      const inflight = uploadPanel(
        OPEN_PNG_BYTES,
        { slot: "opening", prompt: "将被取消的起格提示词", promptConfirmedAt: OPEN_CONFIRM_TIME },
        createFakePrepareDeps({ beforeDecode: () => gate.promise }),
      )
      const { portfolio: otherPortfolio } = await buildLesson3Step3Portfolio()
      const imported = {
        ...otherPortfolio,
        id: "m2p-imported-new",
        student: { clazz: "初一（2）班", studentName: "新同学", classSeatCode: "0202" },
      }
      const replacing = coordinator.replace(imported, [refAsset])
      gate.resolve()
      const res = await inflight
      await replacing
      expect(res.status).toBe("cancelled")
      expect(res.message).toBe(MODULE2_IMAGE_STUDENT_MESSAGES.contextSwitched)
      expect(coordinator.getCurrent()?.id).toBe("m2p-imported-new")
      expect(coordinator.getCurrent()?.imageVersions.filter(v => v.recordOrigin === "lesson3-upload")).toEqual([])
      // 库里只有导入档案自带的那 1 张参考图资产，被取消的漫画图未落盘
      expect(await countStoredAssets(env.getDb)).toBe(1)
    }

    // 2. 上传准备中重置档案（clear）
    {
      const gate = deferred()
      const { env, coordinator, uploadPanel } = await setupLesson3Coordinator()
      const inflight = uploadPanel(
        OPEN_PNG_BYTES,
        { slot: "opening", prompt: "重置前上传", promptConfirmedAt: OPEN_CONFIRM_TIME },
        createFakePrepareDeps({ beforeDecode: () => gate.promise }),
      )
      const clearing = coordinator.clear()
      gate.resolve()
      expect((await inflight).status).toBe("cancelled")
      await clearing
      expect(coordinator.getCurrent()).toBeNull()
      expect(await env.repo.getActivePortfolio()).toBeNull()
    }

    // 3. 上传准备中切换小说来源（sourceSnapshot.id 变化）
    {
      const gate = deferred()
      const { coordinator, uploadPanel } = await setupLesson3Coordinator()
      const inflight = uploadPanel(
        DEV_PNG_BYTES,
        { slot: "development", prompt: "换源前上传", promptConfirmedAt: DEV_CONFIRM_TIME },
        createFakePrepareDeps({ beforeDecode: () => gate.promise }),
      )
      coordinator.update(p => ({
        ...p,
        sourceSnapshot: p.sourceSnapshot && { ...p.sourceSnapshot, id: "src-switched-2" },
      }))
      gate.resolve()
      const res = await inflight
      expect(res.status).toBe("cancelled")
      expect(coordinator.getCurrent()?.imageVersions.filter(v => v.recordOrigin === "lesson3-upload")).toEqual([])
    }

    // 4. 学生上传准备中进入教师模式（finishOpenImageCommitThenInvalidate），以及教师模式下演示上传课时 3 图片与退出教师模式隔离
    {
      const studentGate = deferred()
      const { env, coordinator: studentCoordinator, refAsset, uploadPanel: studentUpload } = await setupLesson3Coordinator()
      const beforeStudentPortfolio = await env.repo.getActivePortfolio()
      const beforeAssetCount = await countStoredAssets(env.getDb)

      const studentInflight = studentUpload(
        OPEN_PNG_BYTES,
        { slot: "opening", prompt: "进教师前学生上传", promptConfirmedAt: OPEN_CONFIRM_TIME },
        createFakePrepareDeps({ beforeDecode: () => studentGate.promise }),
      )
      // 进入教师模式：使学生未提交的在途图片任务作废
      await studentCoordinator.finishOpenImageCommitThenInvalidate()
      studentGate.resolve()
      expect((await studentInflight).status).toBe("cancelled")

      // 教师模式内存协调器演示上传课时 3 起格图片
      const teacherMemory = createModule2MemoryPersistence()
      const teacherCoordinator = new Module2SaveCoordinator(teacherMemory, () => undefined, { session: "teacher" })
      const { portfolio: demoSeed } = await buildLesson3Step3Portfolio()
      teacherCoordinator.hydrate(demoSeed)
      await teacherCoordinator.holdMemoryAsset(refAsset)

      const demoSaved = await uploadModule2Lesson3PanelImage({
        file: new Blob([OPEN_PNG_BYTES], { type: "image/png" }),
        input: {
          slot: "opening",
          prompt: "教师课堂演示核对的起格提示词",
          promptConfirmedAt: OPEN_CONFIRM_TIME,
          referenceAssetIds: [refAsset.assetId],
          toolName: "演示工具",
        },
        captureUpload: req => captureModule2Lesson3PanelUpload(teacherCoordinator, req),
        submit: (prepared, capture) => teacherCoordinator.submitPreparedImage(prepared, capture),
        trackWork: work => teacherCoordinator.trackImageWork(work),
        prepareDeps: createFakePrepareDeps(),
      })
      expect(demoSaved.status).toBe("saved")
      const demoVer = teacherCoordinator.getCurrent()?.imageVersions.find(v => v.id === demoSaved.versionId)
      expect(demoVer?.recordOrigin).toBe("lesson3-upload")
      expect(await teacherMemory.assets.getAsset(demoVer!.mainAssetId)).not.toBeNull()

      // 教师发起第二张上传，尚在解码准备中就退出教师模式 -> 在途任务取消、内存清空、objectURL 释放
      const teacherExitGate = deferred()
      const revokedUrls: string[] = []
      const origRevoke = URL.revokeObjectURL?.bind(URL)
      URL.revokeObjectURL = (url: string) => { revokedUrls.push(String(url)) }
      teacherMemory.assets.rememberObjectUrl?.("blob:teacher-lesson3-demo")

      const teacherInflight = uploadModule2Lesson3PanelImage({
        file: new Blob([DEV_PNG_BYTES], { type: "image/png" }),
        input: {
          slot: "development",
          prompt: "退出教师模式前的在途演示图",
          promptConfirmedAt: DEV_CONFIRM_TIME,
        },
        captureUpload: req => captureModule2Lesson3PanelUpload(teacherCoordinator, req),
        submit: (prepared, capture) => teacherCoordinator.submitPreparedImage(prepared, capture),
        trackWork: work => teacherCoordinator.trackImageWork(work),
        prepareDeps: createFakePrepareDeps({ beforeDecode: () => teacherExitGate.promise }),
      })

      await teacherCoordinator.finishOpenImageCommitThenInvalidate()
      teacherCoordinator.hydrate(null)
      teacherCoordinator.releaseHeldImages()
      teacherExitGate.resolve()

      const cancelledTeacher = await teacherInflight
      if (origRevoke) URL.revokeObjectURL = origRevoke

      expect(cancelledTeacher.status).toBe("cancelled")
      expect(revokedUrls).toEqual(["blob:teacher-lesson3-demo"])
      expect(await teacherMemory.assets.getAsset(demoVer!.mainAssetId)).toBeNull()

      // 学生 IndexedDB 全程零污染
      const afterStudentPortfolio = await env.repo.getActivePortfolio()
      expect(afterStudentPortfolio?.id).toBe(beforeStudentPortfolio?.id)
      expect(afterStudentPortfolio?.revision).toBe(beforeStudentPortfolio?.revision)
      expect(afterStudentPortfolio?.imageVersions).toHaveLength(1)
      expect(await countStoredAssets(env.getDb)).toBe(beforeAssetCount)
    }
  })

  it("A09：相同 operationId 重复提交幂等只建一版；事务抛错无假保存且原图文保留可重试；缩略图缓存失败不回滚正式记录", async () => {
    let shouldFailCommit = true
    let shouldFailThumb = false
    let commitAttempts = 0

    const { env, coordinator } = await setupLesson3Coordinator({
      commitImage: async (next, incoming, options) => {
        commitAttempts += 1
        if (shouldFailCommit) {
          throw new DOMException("存储空间不足", "QuotaExceededError")
        }
        return env.repo.saveImageVersion(next, incoming, options)
      },
      putThumbnail: async (record) => {
        if (shouldFailThumb) {
          throw new Error("模拟缩略图缓存写入失败")
        }
        return env.assets.putThumbnail(record)
      },
    })

    const captured = captureModule2Lesson3PanelUpload(coordinator, {
      slot: "opening",
      prompt: "核对无误的起格实际提示词",
      promptConfirmedAt: OPEN_CONFIRM_TIME,
      toolName: "豆包",
    })
    expect(captured.ok).toBe(true)
    if (!captured.ok) return

    const openAsset = await makeStoredPngAsset(OPEN_PNG_BYTES)
    const prepared = {
      original: openAsset,
      main: openAsset,
      mainIsOriginal: true,
      thumbnail: { blob: openAsset.blob, width: 1, height: 1 },
      displayWidth: 1,
      displayHeight: 1,
    }

    // 1. 首次事务失败：返回 failed，不发布假 saved，原有文字与课时 2 参考图毫发无损，无残留资产
    const failed = await coordinator.submitPreparedImage(prepared, captured.capture)
    expect(failed.status).toBe("failed")
    expect(failed.message).toBe(MODULE2_IMAGE_STUDENT_MESSAGES.saveFailed)
    expect(coordinator.getCurrent()?.imageVersions.map(v => v.id)).toEqual(["ref-1"])
    expect((await env.repo.getActivePortfolio())?.imageVersions.map(v => v.id)).toEqual(["ref-1"])
    expect(await countStoredAssets(env.getDb)).toBe(1)

    // 2. 空间恢复，同时注入缩略图缓存写入失败 + 同一 operationId 并发与顺序重复提交
    shouldFailCommit = false
    shouldFailThumb = true
    const [retryA, retryB] = await Promise.all([
      coordinator.submitPreparedImage(prepared, captured.capture),
      coordinator.submitPreparedImage(prepared, captured.capture),
    ])
    const retryC = await coordinator.submitPreparedImage(prepared, captured.capture)

    expect(retryA.status).toBe("saved")
    expect(retryB.status).toBe("saved")
    expect(retryC.status).toBe("saved")
    expect(retryB.versionId).toBe(retryA.versionId)
    expect(retryC.versionId).toBe(retryA.versionId)
    // 第一次失败 + 第二次成功，后续同 operationId 直接命中幂等重放，不再重复写库
    expect(commitAttempts).toBe(2)

    // 缩略图缓存失败绝不回滚已提交的原图、主图与版本记录
    const disk = await env.repo.getActivePortfolio()
    expect(disk?.imageVersions).toHaveLength(2)
    expect(await env.assets.getAsset(openAsset.assetId)).not.toBeNull()
  })

  it("A10：相同图片字节（同 SHA-256）以不同真实生成记录上传时，底层二进制资产按 SHA 去重，但各自 ImageVersion 与实际 prompt 独立保留", async () => {
    const { env, coordinator, refAsset, uploadPanel } = await setupLesson3Coordinator()

    const first = await uploadPanel(OPEN_PNG_BYTES, {
      slot: "opening",
      prompt: "第一次实际提示词：夜里窗帘没拉严，冷白光落在枕头",
      promptConfirmedAt: OPEN_CONFIRM_TIME,
      referenceAssetIds: [],
    })
    const second = await uploadPanel(OPEN_PNG_BYTES, {
      slot: "development",
      prompt: "第二次实际提示词（同字节测试图但用于承格且附了参考图）",
      promptConfirmedAt: DEV_CONFIRM_TIME,
      referenceAssetIds: [refAsset.assetId],
    })

    expect(first.status).toBe("saved")
    expect(second.status).toBe("saved")
    expect(second.versionId).not.toBe(first.versionId)

    const disk = await env.repo.getActivePortfolio()!
    const v1 = disk.imageVersions.find(v => v.id === first.versionId)!
    const v2 = disk.imageVersions.find(v => v.id === second.versionId)!

    expect(v1.mainAssetId).toBe(v2.mainAssetId)
    expect(v1.slot).toBe("opening")
    expect(v2.slot).toBe("development")
    expect(v1.prompt).toBe("第一次实际提示词：夜里窗帘没拉严，冷白光落在枕头")
    expect(v2.prompt).toBe("第二次实际提示词（同字节测试图但用于承格且附了参考图）")
    expect(v1.referenceAssetIds).toEqual([])
    expect(v2.referenceAssetIds).toEqual([refAsset.assetId])

    // 资产库里只有：课时 2 参考图 + 这张共享字节的漫画图 = 共 2 份二进制资产
    expect(disk.assetIds).toHaveLength(2)
    expect(await countStoredAssets(env.getDb)).toBe(2)

    const packed = await prepareModule2LearningPackage({
      flush: () => coordinator.flush(),
      readSnapshot: id => env.repo.readExportSnapshot(id),
      now: new Date(EXPORT_TIME),
    })
    expect(packed.ok).toBe(true)
    if (!packed.ok) return
    const zipEntries = unzipCqpack(packed.bytes)
    expect(zipEntries.filter(e => e.path.startsWith("assets/"))).toHaveLength(2)
    const restored = await readCqpackArchive(packed.bytes, EXPORT_TIME)
    expect(restored.portfolio.imageVersions).toHaveLength(3)
    expect(restored.portfolio.imageVersions.find(v => v.id === first.versionId)?.prompt).toBe(v1.prompt)
    expect(restored.portfolio.imageVersions.find(v => v.id === second.versionId)?.prompt).toBe(v2.prompt)
  })

  it("A16：修改文字与课时 3 图片异步上传进行中立即导出 .cqpack，等待在途任务完成后拿到同一 revision 的一致图文且无临时 blob 地址", async () => {
    const decodeGate = deferred()
    let snapshotReadCount = 0
    const { env, coordinator, uploadPanel } = await setupLesson3Coordinator()

    // 1. 学生修改了文字（排队保存中）
    coordinator.update(p => must(setModule2Lesson3ConnectionText(p, "导出前刚刚输入的衔接说明，必须与在途新图处于同一快照")))

    // 2. 学生紧接着点击确认上传一张起格图（uploadPanel 在任何 await 前已同步调用 trackImageWork）
    const uploading = uploadPanel(
      OPEN_PNG_BYTES,
      {
        slot: "opening",
        prompt: "在途上传的起格实际提示词",
        promptConfirmedAt: OPEN_CONFIRM_TIME,
      },
      createFakePrepareDeps({ beforeDecode: () => decodeGate.promise }),
    )

    // 3. 图片尚在解码（还未进入协调器队列）时，学生立刻点击“保存学习包”
    const exporting = prepareModule2LearningPackage({
      flush: () => coordinator.flush(),
      readSnapshot: async (id) => {
        snapshotReadCount += 1
        return env.repo.readExportSnapshot(id)
      },
      now: new Date(EXPORT_TIME),
    })

    // 解码放行前，导出决不能提前去读快照
    await Promise.resolve()
    expect(snapshotReadCount).toBe(0)

    decodeGate.resolve()
    const [uploadRes, packRes] = await Promise.all([uploading, exporting])
    expect(uploadRes.status).toBe("saved")
    expect(packRes.ok).toBe(true)
    if (!packRes.ok) return
    expect(snapshotReadCount).toBe(1)

    const entries = unzipCqpack(packRes.bytes)
    const rawPortfolioJson = new TextDecoder().decode(entries.find(e => e.path === "portfolio.json")!.bytes)
    expect(rawPortfolioJson).not.toContain("blob:")
    expect(rawPortfolioJson).not.toContain("data:image")

    const restored = await readCqpackArchive(packRes.bytes, EXPORT_TIME)
    expect(restored.portfolio.revision).toBe(coordinator.getCurrent()?.revision)
    expect(restored.portfolio.lesson3?.connectionReview.text).toBe("导出前刚刚输入的衔接说明，必须与在途新图处于同一快照")
    expect(restored.portfolio.imageVersions.some(v => v.id === uploadRes.versionId && v.prompt === "在途上传的起格实际提示词")).toBe(true)
  })

  it("A23：课时 2 参考图上传通路与课时 3 面板上传并存时 100% 向后兼容零退化", async () => {
    const { env, coordinator, uploadPanel } = await setupLesson3Coordinator()
    const current = coordinator.getCurrent()!
    const l2Ctx = captureModule2Lesson2UploadContext(current)!

    // 使用课时 2 原有捕获签名（省略 origin）与 uploadModule2ReferenceImage 上传第二张角色参考图
    const l2Capture: Module2Lesson2ImageUploadCapture = coordinator.createImageCapture({
      prompt: "第二版角色参考图提示词",
      slot: "character-reference",
      note: "",
      toolLabel: "",
      referenceAssetIds: [],
      activate: true,
      sourceSnapshotId: l2Ctx.sourceSnapshotId,
      lesson2Context: l2Ctx,
    })
    expect(l2Capture.origin).toBe("lesson2-upload")

    const newRefAsset = await makeStoredPngAsset(DEV_PNG_BYTES)
    vi.stubGlobal("createImageBitmap", async () => ({ width: 1, height: 1, close() {} }))
    vi.stubGlobal("OffscreenCanvas", class {
      width: number
      height: number
      constructor(w: number, h: number) {
        this.width = w
        this.height = h
      }
      getContext() {
        return {
          imageSmoothingEnabled: true,
          imageSmoothingQuality: "high",
          fillStyle: "#ffffff",
          clearRect() {},
          fillRect() {},
          drawImage() {},
          getImageData: () => ({ data: new Uint8ClampedArray([255, 255, 255, 255]) }),
        }
      }
      async convertToBlob() {
        return newRefAsset.blob
      }
    })

    let l2Saved
    try {
      l2Saved = await uploadModule2ReferenceImage(
        new Blob([DEV_PNG_BYTES], { type: "image/png" }),
        l2Capture,
        (prepared, cap) => coordinator.submitPreparedImage(prepared, cap),
      )
    } finally {
      vi.unstubAllGlobals()
    }
    expect(l2Saved.status).toBe("saved")

    // 再上传一张课时 3 起格图
    const l3Saved = await uploadPanel(OPEN_PNG_BYTES, {
      slot: "opening",
      prompt: "课时 3 起格实际提示词",
      promptConfirmedAt: OPEN_CONFIRM_TIME,
    })
    expect(l3Saved.status).toBe("saved")

    const disk = await env.repo.getActivePortfolio()!
    const savedL2Ver = disk.imageVersions.find(v => v.id === l2Saved.versionId)!
    const savedL3Ver = disk.imageVersions.find(v => v.id === l3Saved.versionId)!

    expect(savedL2Ver).toMatchObject({
      slot: "character-reference",
      recordOrigin: "lesson2-upload",
      lesson3Context: null,
      promptConfirmedAt: null,
      lesson4Context: null,
      lesson5Context: null,
    })
    expect(savedL2Ver.lesson2Context?.sourceSnapshotId).toBe(current.sourceSnapshot?.id)
    expect(savedL3Ver).toMatchObject({
      slot: "opening",
      recordOrigin: "lesson3-upload",
      lesson2Context: null,
      promptConfirmedAt: OPEN_CONFIRM_TIME,
    })
    expect(computeModule2Lesson2Gates(disk).completed).toBe(true)

    // 核对 Module2Provider 暴露课时 3 新入口的同时保持分层约束
    const providerCode = readFileSync("src/modules/module-2-ai-comic/app/providers/Module2Provider.tsx", "utf8")
    expect(providerCode).toContain("captureLesson3PanelImageUpload")
    expect(providerCode).toContain("submitPreparedImage")
    expect(providerCode).toContain("submitPreparedReferenceImage")
    expect(providerCode).not.toContain("features/assets/asset-service")
    expect(providerCode).not.toContain("prepareModule2Image")
  })
})
