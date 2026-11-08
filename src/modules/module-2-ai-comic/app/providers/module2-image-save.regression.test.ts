/**
 * 文件说明：模块 2 图片保存闭环回归测试（A11–A17）。
 * 职责：用 fake-indexeddb 核对文字与新图同时留下、旧任务不写入新上下文、失败无半条记录、同图去重但仍有两个版本、导出等待在途任务、教师上传不改学生库，以及删掉缩略图后能从主图恢复。
 * 更新触发：图片提交队列、代次失效、教师内存图库、学习包等待或缩略图重建变化时，需要同步更新本文件。
 */

import { describe, expect, it } from "vitest"
import { IDBFactory } from "fake-indexeddb"
import { IMAGE_PRESETS } from "@/modules/module-2-ai-comic/constants/resource-limits"
import { Module2SaveCoordinator } from "@/modules/module-2-ai-comic/app/providers/module2-save-coordinator"
import { createModule2MemoryPersistence } from "@/modules/module-2-ai-comic/app/providers/module2-teacher-mode"
import {
  MODULE2_IMAGE_STUDENT_MESSAGES,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import type { Module2ImageUploadCapture, PreparedModule2Image } from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import { createModule2ImageGenerationContext } from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import { createNewModule2Portfolio, type Module2Portfolio, type Module2StoredAsset } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { uploadModule2ReferenceImage } from "@/modules/module-2-ai-comic/features/assets/upload-reference-image"
import { openModule2Thumbnail, getModule2ThumbnailUrl } from "@/modules/module-2-ai-comic/features/assets/asset-service"
import { sha256Hex } from "@/modules/module-2-ai-comic/features/assets/sha256"
import { prepareModule2LearningPackage } from "@/modules/module-2-ai-comic/features/learning-package/prepare-learning-package"
import { interpretCqpack } from "@/modules/module-2-ai-comic/features/learning-package/package-read"
import { unzipCqpack } from "@/modules/module-2-ai-comic/features/learning-package/package-zip"
import { createModule2DbProvider, MODULE2_STORES } from "@/modules/module-2-ai-comic/infra/persistence/indexeddb/connection"
import { Module2AssetRepository } from "@/modules/module-2-ai-comic/infra/persistence/repositories/asset.repository"
import { Module2PortfolioRepository } from "@/modules/module-2-ai-comic/infra/persistence/repositories/portfolio.repository"

const NOW = "2026-11-08T08:00:00.000Z"

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>(done => { resolve = done })
  return { promise, resolve }
}

function setup() {
  const factory = new IDBFactory()
  const getDb = createModule2DbProvider(factory)
  return {
    getDb,
    repo: new Module2PortfolioRepository(getDb),
    assets: new Module2AssetRepository(getDb),
  }
}

function portfolioWithSource(name = "甲"): Module2Portfolio {
  return {
    ...createNewModule2Portfolio({ clazz: "初一（1）班", studentName: name, classSeatCode: "0101" }, NOW),
    sourceSnapshot: {
      id: "src-1", origin: "manual", filename: null, sourceFileSha256: null, importedAt: NOW, studentConfirmedAt: NOW,
      sourceConfirmedAt: null, student: { clazz: "", studentName: "", classSeatCode: "" }, storyTitle: "题目",
      parts: { opening: "起", development: "承", turn: "转", ending: "合" }, isTeachingSample: false, importNote: "",
    },
  }
}

const ONE_PIXEL_PNG = Uint8Array.from(atob(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
), char => char.charCodeAt(0))

async function preparedImage(): Promise<PreparedModule2Image> {
  const sha256 = await sha256Hex(ONE_PIXEL_PNG)
  const asset: Module2StoredAsset = {
    assetId: `sha256:${sha256}`,
    blob: new Blob([ONE_PIXEL_PNG], { type: "image/png" }),
    mime: "image/png",
    byteLength: ONE_PIXEL_PNG.byteLength,
    width: 1,
    height: 1,
    sha256,
    createdAt: NOW,
  }
  return {
    original: asset,
    main: asset,
    mainIsOriginal: true,
    thumbnail: { blob: new Blob([ONE_PIXEL_PNG], { type: "image/png" }), width: 1, height: 1 },
    displayWidth: 1,
    displayHeight: 1,
  }
}

function observe(portfolio: Module2Portfolio, text: string): Module2Portfolio {
  return { ...portfolio, lesson1: { ...portfolio.lesson1, sampleObservation: text } }
}

async function countAssets(getDb: () => Promise<IDBDatabase>): Promise<number> {
  const db = await getDb()
  return new Promise((resolve, reject) => {
    const request = db.transaction(MODULE2_STORES.assets).objectStore(MODULE2_STORES.assets).count()
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function bindStudent(env: ReturnType<typeof setup>, commitImage?: Module2PortfolioRepository["saveImageVersion"]) {
  const repo = env.repo
  return new Module2SaveCoordinator({
    save: portfolio => repo.savePortfolio(portfolio),
    replace: (portfolio, assets) => repo.replaceAtomically(portfolio, assets),
    clear: () => repo.clearActivePortfolio(),
    commitImage: (portfolio, assets, options) => (commitImage ?? repo.saveImageVersion.bind(repo))(portfolio, assets, options),
    assets: env.assets,
  })
}

async function readyCoordinator(env = setup(), name = "甲") {
  const base = portfolioWithSource(name)
  const saved = await env.repo.savePortfolio(base)
  const coordinator = bindStudent(env)
  coordinator.hydrate({ ...base, revision: saved.revision })
  return { env, coordinator, base }
}

function captureOf(coordinator: Module2SaveCoordinator, prompt = "实际使用的提示词"): Module2ImageUploadCapture {
  const current = coordinator.getCurrent()
  if (!current?.sourceSnapshot) throw new Error("测试档案缺少来源")
  return coordinator.createImageCapture({
    prompt,
    slot: "character-reference",
    note: "",
    toolLabel: "外部工具",
    referenceAssetIds: [],
    activate: true,
    sourceSnapshotId: current.sourceSnapshot.id,
    lesson2Context: createModule2ImageGenerationContext(current.sourceSnapshot.id),
  })
}

describe("A11–A17 图片保存", () => {
  it("四句学生文案放在提交结果里，不出现存储或堆栈用词", async () => {
    const { coordinator } = await readyCoordinator()
    const capture = captureOf(coordinator)
    const phases: string[] = []
    const result = await uploadModule2ReferenceImage(
      new Blob(["这不是图片"]),
      capture,
      async () => { throw new Error("不应进入提交") },
      message => phases.push(message),
    )
    expect(phases).toEqual([MODULE2_IMAGE_STUDENT_MESSAGES.processing])
    expect(result.studentMessages).toEqual(MODULE2_IMAGE_STUDENT_MESSAGES)
    expect(result.message).not.toMatch(/schema|Blob|IndexedDB|JSON|stack/i)
    for (const sentence of Object.values(MODULE2_IMAGE_STUDENT_MESSAGES)) {
      expect(sentence).not.toMatch(/schema|Blob|IndexedDB|JSON|stack/i)
    }
    const missing = await openModule2Thumbnail({
      getAsset: async () => null,
      getThumbnail: async () => null,
      putThumbnail: async () => undefined,
    }, "sha256:missing")
    expect(missing).toEqual({ ok: false, message: MODULE2_IMAGE_STUDENT_MESSAGES.unreadable })
  })

  it("A11 处理期间连续改文字，最后输入和新图片都在，且不自动选图", async () => {
    const env = setup()
    const started = deferred()
    const release = deferred()
    const revisions: number[] = []
    const coordinator = new Module2SaveCoordinator({
      save: async (portfolio) => {
        const saved = await env.repo.savePortfolio(portfolio)
        revisions.push(saved.revision)
        return saved
      },
      replace: (portfolio, assets) => env.repo.replaceAtomically(portfolio, assets),
      clear: () => env.repo.clearActivePortfolio(),
      commitImage: async (portfolio, assets, options) => {
        started.resolve()
        await release.promise
        const saved = await env.repo.saveImageVersion(portfolio, assets, options)
        revisions.push(saved.revision)
        return saved
      },
      assets: env.assets,
    })
    const base = portfolioWithSource()
    const first = await env.repo.savePortfolio(base)
    coordinator.hydrate({ ...base, revision: first.revision })
    const capture = captureOf(coordinator, "冻结的实际提示词")
    const prepared = await preparedImage()
    const gate = deferred()
    const work = (async () => {
      await gate.promise
      coordinator.update(portfolio => observe(portfolio, "处理中输入"))
      return coordinator.submitPreparedImage(prepared, capture)
    })()
    coordinator.trackImageWork(work)
    coordinator.update(portfolio => observe(portfolio, "准备前输入"))
    const exporting = prepareModule2LearningPackage({
      flush: () => coordinator.flush(),
      readSnapshot: id => env.repo.readExportSnapshot(id),
      now: new Date(NOW),
    })
    gate.resolve()
    await started.promise
    coordinator.update(portfolio => observe(portfolio, "提交中输入"))
    release.resolve()
    const submitted = await work
    const packed = await exporting
    expect(submitted.status).toBe("saved")
    expect(coordinator.getCurrent()?.lesson1.sampleObservation).toBe("提交中输入")
    expect(coordinator.getCurrent()?.imageVersions).toHaveLength(1)
    expect(coordinator.getCurrent()?.imageVersions[0]?.prompt).toBe("冻结的实际提示词")
    expect(coordinator.getCurrent()?.imageVersions[0]?.recordOrigin).toBe("lesson2-upload")
    expect(coordinator.getCurrent()?.imageVersions[0]?.lesson2Context?.sourceSnapshotId).toBe("src-1")
    expect(coordinator.getCurrent()?.selectedVersions).toEqual({})
    expect(coordinator.getCurrent()?.lesson2).toBeNull()
    const disk = await env.repo.getActivePortfolio()
    expect(disk?.lesson1.sampleObservation).toBe("提交中输入")
    expect(disk?.imageVersions).toHaveLength(1)
    expect(disk?.revision).toBe(coordinator.getCurrent()?.revision)
    expect(revisions.every((revision, index) => index === 0 || revision > revisions[index - 1])).toBe(true)
    expect(packed.ok).toBe(true)
  })

  it("A12 上传期间导入、重置、换来源或切教师模式，旧任务不写进新上下文", async () => {
    const env = setup()
    const { coordinator } = await readyCoordinator(env)
    const prepared = await preparedImage()
    const capture = captureOf(coordinator)
    const gate = deferred()
    const work = (async () => {
      await gate.promise
      return coordinator.submitPreparedImage(prepared, capture)
    })()
    coordinator.trackImageWork(work)
    const imported = portfolioWithSource("导入后")
    imported.sourceSnapshot = imported.sourceSnapshot && { ...imported.sourceSnapshot, id: "src-new" }
    const replacing = coordinator.replace(imported)
    gate.resolve()
    const cancelled = await work
    await replacing
    expect(cancelled.status).toBe("cancelled")
    expect(cancelled.message).toBe(MODULE2_IMAGE_STUDENT_MESSAGES.contextSwitched)
    expect(coordinator.getCurrent()?.student.studentName).toBe("导入后")
    expect(coordinator.getCurrent()?.imageVersions).toEqual([])
    expect(await countAssets(env.getDb)).toBe(0)

    const resetEnv = setup()
    const resetReady = await readyCoordinator(resetEnv, "待重置")
    const resetCapture = captureOf(resetReady.coordinator)
    const resetGate = deferred()
    const resetWork = (async () => {
      await resetGate.promise
      return resetReady.coordinator.submitPreparedImage(prepared, resetCapture)
    })()
    resetReady.coordinator.trackImageWork(resetWork)
    const clearing = resetReady.coordinator.clear()
    resetGate.resolve()
    expect((await resetWork).status).toBe("cancelled")
    await clearing
    expect(resetReady.coordinator.getCurrent()).toBeNull()
    expect(await resetEnv.repo.getActivePortfolio()).toBeNull()

    const sourceEnv = setup()
    const sourceReady = await readyCoordinator(sourceEnv, "换来源")
    const sourceCapture = captureOf(sourceReady.coordinator)
    sourceReady.coordinator.update(portfolio => ({
      ...portfolio,
      sourceSnapshot: portfolio.sourceSnapshot && { ...portfolio.sourceSnapshot, id: "src-2" },
    }))
    const sourceResult = await sourceReady.coordinator.submitPreparedImage(prepared, sourceCapture)
    expect(sourceResult.status).toBe("cancelled")
    expect(sourceReady.coordinator.getCurrent()?.sourceSnapshot?.id).toBe("src-2")
    expect(sourceReady.coordinator.getCurrent()?.imageVersions).toEqual([])

    const switchEnv = setup()
    const studentReady = await readyCoordinator(switchEnv, "学生")
    const studentCapture = captureOf(studentReady.coordinator)
    await studentReady.coordinator.finishOpenImageCommitThenInvalidate()
    const switched = await studentReady.coordinator.submitPreparedImage(prepared, studentCapture)
    expect(switched.status).toBe("cancelled")
    expect((await switchEnv.repo.getActivePortfolio())?.imageVersions).toEqual([])
  })

  it("A12 已经进入事务的提交写完旧档案，再切换，不把图加到新档案", async () => {
    const env = setup()
    const started = deferred()
    const release = deferred()
    const coordinator = new Module2SaveCoordinator({
      save: portfolio => env.repo.savePortfolio(portfolio),
      replace: (portfolio, assets) => env.repo.replaceAtomically(portfolio, assets),
      clear: () => env.repo.clearActivePortfolio(),
      commitImage: async (portfolio, assets, options) => {
        started.resolve()
        await release.promise
        return env.repo.saveImageVersion(portfolio, assets, options)
      },
      assets: env.assets,
    })
    const base = portfolioWithSource("旧")
    const saved = await env.repo.savePortfolio(base)
    coordinator.hydrate({ ...base, revision: saved.revision })
    const pending = coordinator.submitPreparedImage(await preparedImage(), captureOf(coordinator))
    await started.promise
    const imported = portfolioWithSource("新")
    const replacing = coordinator.replace(imported)
    release.resolve()
    await replacing
    await pending
    expect(coordinator.getCurrent()?.student.studentName).toBe("新")
    expect(coordinator.getCurrent()?.imageVersions).toEqual([])
    expect((await env.repo.getActivePortfolio())?.id).toBe(imported.id)
    expect((await env.repo.getPortfolio(base.id))?.imageVersions).toHaveLength(1)
  })

  it("A13 事务失败没有半条记录，同一操作再次成功只新增一次", async () => {
    const env = setup()
    let fail = true
    let commits = 0
    const coordinator = new Module2SaveCoordinator({
      save: portfolio => env.repo.savePortfolio(portfolio),
      replace: (portfolio, assets) => env.repo.replaceAtomically(portfolio, assets),
      clear: () => env.repo.clearActivePortfolio(),
      commitImage: async (portfolio, assets, options) => {
        commits += 1
        if (fail) {
          fail = false
          throw new DOMException("满了", "QuotaExceededError")
        }
        return env.repo.saveImageVersion(portfolio, assets, options)
      },
      assets: env.assets,
    })
    const base = portfolioWithSource()
    const saved = await env.repo.savePortfolio(observe(base, "旧文字"))
    coordinator.hydrate({ ...observe(base, "旧文字"), revision: saved.revision })
    const prepared = await preparedImage()
    const capture = captureOf(coordinator)
    const failed = await coordinator.submitPreparedImage(prepared, capture)
    expect(failed.status).toBe("failed")
    expect(failed.message).toBe(MODULE2_IMAGE_STUDENT_MESSAGES.saveFailed)
    expect(coordinator.getCurrent()?.lesson1.sampleObservation).toBe("旧文字")
    expect(coordinator.getCurrent()?.imageVersions).toEqual([])
    expect((await env.repo.getActivePortfolio())?.imageVersions).toEqual([])
    expect(await countAssets(env.getDb)).toBe(0)
    const retried = await coordinator.submitPreparedImage(prepared, capture)
    const again = await coordinator.submitPreparedImage(prepared, capture)
    expect(retried.status).toBe("saved")
    expect(again.versionId).toBe(retried.versionId)
    expect((await env.repo.getActivePortfolio())?.imageVersions).toHaveLength(1)
    expect(commits).toBe(2)
  })

  it("A14 同一张图二进制只存一份，两个未选版本都留在学习包里", async () => {
    const env = setup()
    const { coordinator } = await readyCoordinator(env)
    const prepared = await preparedImage()
    const first = await coordinator.submitPreparedImage(prepared, captureOf(coordinator, "第一次提示词"))
    const second = await coordinator.submitPreparedImage(prepared, captureOf(coordinator, "第二次提示词"))
    expect(first.status).toBe("saved")
    expect(second.status).toBe("saved")
    expect(second.versionId).not.toBe(first.versionId)
    const disk = await env.repo.getActivePortfolio()
    expect(disk?.imageVersions.map(version => version.prompt)).toEqual(["第一次提示词", "第二次提示词"])
    expect(disk?.imageVersions[0]?.mainAssetId).toBe(disk?.imageVersions[1]?.mainAssetId)
    expect(disk?.assetIds).toHaveLength(1)
    expect(disk?.selectedVersions).toEqual({})
    const packed = await prepareModule2LearningPackage({
      flush: () => coordinator.flush(),
      readSnapshot: id => env.repo.readExportSnapshot(id),
      now: new Date(NOW),
    })
    expect(packed.ok).toBe(true)
    if (!packed.ok) return
    const entries = unzipCqpack(packed.bytes)
    expect(entries.filter(entry => entry.path.startsWith("assets/"))).toHaveLength(1)
    expect(entries.some(entry => entry.path.includes("thumb"))).toBe(false)
    const read = await interpretCqpack(entries, NOW)
    expect(read.portfolio.imageVersions).toHaveLength(2)
    expect(read.assets).toHaveLength(1)
  })

  it("A15 保存学习包会等正在处理的图片，不会导出旧文字", async () => {
    const env = setup()
    const started = deferred()
    const release = deferred()
    let snapshotReads = 0
    const coordinator = new Module2SaveCoordinator({
      save: portfolio => env.repo.savePortfolio(portfolio),
      replace: (portfolio, assets) => env.repo.replaceAtomically(portfolio, assets),
      clear: () => env.repo.clearActivePortfolio(),
      commitImage: async (portfolio, assets, options) => {
        started.resolve()
        await release.promise
        return env.repo.saveImageVersion(portfolio, assets, options)
      },
      assets: env.assets,
    })
    const base = portfolioWithSource()
    const saved = await env.repo.savePortfolio(base)
    coordinator.hydrate({ ...base, revision: saved.revision })
    const capture = captureOf(coordinator, "包里的提示词")
    const gate = deferred()
    const work = (async () => {
      await gate.promise
      return coordinator.submitPreparedImage(await preparedImage(), capture)
    })()
    coordinator.trackImageWork(work)
    const exporting = prepareModule2LearningPackage({
      flush: () => coordinator.flush(),
      readSnapshot: async (id) => {
        snapshotReads += 1
        const snapshot = await env.repo.readExportSnapshot(id)
        expect(snapshot?.portfolio.lesson1.sampleObservation).toBe("最新文字")
        expect(snapshot?.portfolio.imageVersions).toHaveLength(1)
        return snapshot
      },
      now: new Date(NOW),
    })
    coordinator.update(portfolio => observe(portfolio, "最新文字"))
    gate.resolve()
    await started.promise
    expect(snapshotReads).toBe(0)
    release.resolve()
    const packed = await exporting
    expect(packed.ok).toBe(true)
    if (!packed.ok) return
    expect(snapshotReads).toBe(1)
    const read = await interpretCqpack(unzipCqpack(packed.bytes), NOW)
    expect(read.portfolio.lesson1.sampleObservation).toBe("最新文字")
    expect(read.portfolio.imageVersions[0]?.prompt).toBe("包里的提示词")
  })

  it("A16 教师上传只留在内存，学生库和活动档案都不变，退出后释放预览", async () => {
    const env = setup()
    const base = portfolioWithSource("学生")
    await env.repo.savePortfolio(base)
    const beforeId = await env.repo.getActivePortfolioId()
    const beforeAssets = await countAssets(env.getDb)
    const beforeRevision = (await env.repo.getActivePortfolio())?.revision
    const memory = createModule2MemoryPersistence()
    const teacher = new Module2SaveCoordinator(memory, () => undefined, { session: "teacher" })
    teacher.hydrate(portfolioWithSource("讲解"))
    const saved = await teacher.submitPreparedImage(await preparedImage(), captureOf(teacher, "讲解提示词"))
    expect(saved.status).toBe("saved")
    expect(await env.repo.getActivePortfolioId()).toBe(beforeId)
    expect(await countAssets(env.getDb)).toBe(beforeAssets)
    expect((await env.repo.getActivePortfolio())?.revision).toBe(beforeRevision)
    expect((await env.repo.getActivePortfolio())?.student.studentName).toBe("学生")
    const assetId = teacher.getCurrent()?.imageVersions[0]?.mainAssetId
    expect(assetId).toBeTruthy()
    expect(await memory.assets.getAsset(assetId ?? "")).not.toBeNull()
    const revoked: string[] = []
    const original = URL.revokeObjectURL?.bind(URL)
    URL.revokeObjectURL = (url: string) => { revoked.push(String(url)) }
    memory.assets.rememberObjectUrl?.("blob:teacher-preview")
    teacher.releaseHeldImages()
    expect(revoked).toEqual(["blob:teacher-preview"])
    expect(await memory.assets.getAsset(assetId ?? "")).toBeNull()
    if (original) URL.revokeObjectURL = original
    expect(teacher.getCurrent()?.imageVersions).toHaveLength(1)
    expect(await countAssets(env.getDb)).toBe(beforeAssets)
  })

  it("A17 删掉缩略图缓存后从主图恢复，不依赖旧的预览地址", async () => {
    const env = setup()
    const { coordinator } = await readyCoordinator(env)
    const prepared = await preparedImage()
    const saved = await coordinator.submitPreparedImage(prepared, captureOf(coordinator))
    expect(saved.status).toBe("saved")
    const version = coordinator.getCurrent()?.imageVersions[0]
    expect(version).toBeTruthy()
    const db = await env.getDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MODULE2_STORES.thumbnailCache, "readwrite")
      tx.objectStore(MODULE2_STORES.thumbnailCache).clear()
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    expect(await env.assets.getThumbnail(version?.mainAssetId ?? "", IMAGE_PRESETS.thumbnailPresetVersion)).toBeNull()
    const main = await env.assets.getAsset(version?.mainAssetId ?? "")
    const oldUrl = "blob:old-preview"
    const revoked: string[] = []
    const originalCreate = URL.createObjectURL?.bind(URL)
    const originalRevoke = URL.revokeObjectURL?.bind(URL)
    URL.createObjectURL = () => "blob:rebuilt"
    URL.revokeObjectURL = (url: string) => { revoked.push(String(url)) }
    URL.revokeObjectURL(oldUrl)
    const url = await getModule2ThumbnailUrl(env.assets, version?.mainAssetId ?? "", {
      rebuild: async (asset) => {
        expect(asset.assetId).toBe(main?.assetId)
        expect(new Uint8Array(await asset.blob.arrayBuffer())).toEqual(new Uint8Array(await main!.blob.arrayBuffer()))
        return { blob: asset.blob, width: asset.width, height: asset.height }
      },
    })
    expect(url).toBe("blob:rebuilt")
    expect(revoked).toContain(oldUrl)
    const restored = await env.assets.getThumbnail(version?.mainAssetId ?? "", IMAGE_PRESETS.thumbnailPresetVersion)
    expect(restored?.blob.size).toBe(main?.blob.size)
    expect((await env.assets.getAsset(version?.mainAssetId ?? ""))?.sha256).toBe(main?.sha256)
    if (originalCreate) URL.createObjectURL = originalCreate
    if (originalRevoke) URL.revokeObjectURL = originalRevoke
  })

  it("Provider 只提交已准备图片，不引用图片准备服务", () => {
    const sources = import.meta.glob("./Module2Provider.tsx", { query: "?raw", import: "default", eager: true }) as Record<string, string>
    const code = sources["./Module2Provider.tsx"]
    expect(code).toContain("submitPreparedReferenceImage")
    expect(code).toContain("PreparedModule2Image")
    expect(code).not.toContain("features/assets/asset-service")
    expect(code).not.toContain("prepareModule2Image")
  })
})
