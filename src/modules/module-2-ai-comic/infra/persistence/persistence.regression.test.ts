/**
 * 文件说明：模块 2 本机持久化事务回归测试（fake-indexeddb）。
 * 职责：在 fake-indexeddb 上验证跨 store 提交、注入 QuotaExceeded / abort 后整体回滚（旧档案与活动指针不变）、revision 单调递增、一致快照、资产按哈希去重、同 ID 不同字节拒绝、缩略图缓存读写、只清除当前活动档案，以及真实 v3 / 早期 v4 开发态存量 IndexedDB 升级读取与损坏记录下的重置/导入恢复能力。
 * 更新触发：portfolio / asset repository、事务运行器、store 结构、版本升级读取、清除当前档案、损坏自救恢复或回滚语义变化时，需要同步更新本文件。
 *
 * 注意：fake-indexeddb 只证明事务逻辑；真实浏览器的刷新恢复、配额行为仍需手动验证。
 */

import { readFileSync } from "node:fs"
import { unzipSync, strFromU8 } from "fflate"
import { afterEach, describe, expect, it, vi } from "vitest"
import { IDBFactory, IDBObjectStore } from "fake-indexeddb"
import { createModule2DbProvider, MODULE2_STORES, openModule2DB } from "./indexeddb/connection"
import { Module2PersistenceError } from "./indexeddb/transaction"
import { Module2AssetRepository } from "./repositories/asset.repository"
import { MODULE2_ACTIVE_PORTFOLIO_KEY, Module2PortfolioRepository } from "./repositories/portfolio.repository"
import { readCqpackArchive } from "@/modules/module-2-ai-comic/features/learning-package/package-read"
import { addModule2ImageVersion } from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import {
  createNewModule2Portfolio,
  type ImageVersion,
  type Module2Portfolio,
  type Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { sha256Hex } from "@/modules/module-2-ai-comic/features/assets/sha256"

const NOW = "2026-10-25T10:00:00.000Z"

function setup() {
  const factory = new IDBFactory()
  const getDb = createModule2DbProvider(factory)
  return {
    factory,
    getDb,
    repo: new Module2PortfolioRepository(getDb),
    assets: new Module2AssetRepository(getDb),
  }
}

async function makeAsset(seed: number, length = 32): Promise<Module2StoredAsset> {
  const bytes = Uint8Array.from({ length }, (_, index) => (index + seed * 7) & 0xff)
  const sha256 = await sha256Hex(bytes)
  return { assetId: `sha256:${sha256}`, blob: new Blob([bytes], { type: "image/png" }), mime: "image/png", byteLength: length, width: 4, height: 4, sha256, createdAt: NOW }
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

function withVersion(portfolio: Module2Portfolio, id: string, main: Module2StoredAsset, original = main): Module2Portfolio {
  const version: ImageVersion = {
    id, slot: "other", sourceSnapshotId: "src-1", mainAssetId: main.assetId, originalAssetId: original.assetId,
    prompt: "", referenceAssetIds: [], createdAt: NOW, toolLabel: "", note: "",
    recordOrigin: "lesson2-upload",
    lesson2Context: {
      sourceSnapshotId: "src-1",
      storyboardSnapshot: { opening: "", development: "", turn: "", ending: "" },
      settingsSnapshot: {
        characterLabel: "", traits: [], visualWords: [], paletteHexes: [], referenceStyleId: null, supportingNote: "",
      },
    },
    lesson3Context: null,
    promptConfirmedAt: null,
    lesson4Context: null,
    lesson5Context: null,
  }
  return addModule2ImageVersion(portfolio, version).portfolio
}

async function countAssets(getDb: () => Promise<IDBDatabase>): Promise<number> {
  const db = await getDb()
  return new Promise((resolve, reject) => {
    const request = db.transaction(MODULE2_STORES.assets).objectStore(MODULE2_STORES.assets).count()
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("档案保存与活动指针", () => {
  it("保存后可读回活动档案，每次成功保存 revision 单调递增", async () => {
    const { repo } = setup()
    const p = createNewModule2Portfolio(undefined, NOW)
    expect(await repo.getActivePortfolio()).toBeNull()
    expect((await repo.savePortfolio(p)).revision).toBe(1)
    expect((await repo.savePortfolio({ ...p, revision: 1 })).revision).toBe(2)
    expect((await repo.savePortfolio({ ...p, revision: 2 })).revision).toBe(3)
    const loaded = await repo.getActivePortfolio()
    expect(loaded?.id).toBe(p.id)
    expect(loaded?.revision).toBe(3)
  })

  it("两个标签同时保存相同修订号只有一个成功，迟到的图片、清除、换档后旧写均被拦截", async () => {
    const { repo, getDb } = setup()
    const other = new Module2PortfolioRepository(getDb)
    const p = portfolioWithSource()
    await repo.savePortfolio(p)
    const [a, b] = await Promise.all([repo.getActivePortfolio(), other.getActivePortfolio()])
    const writes = await Promise.allSettled([repo.savePortfolio(a!), other.savePortfolio(b!)])
    expect(writes.filter(x => x.status === "fulfilled")).toHaveLength(1)
    expect(writes.find(x => x.status === "rejected")).toMatchObject({ reason: { kind: "stale" } })
    const asset = await makeAsset(27)
    await expect(other.saveImageVersion(withVersion(b!, "late", asset), [asset])).rejects.toMatchObject({ kind: "stale" })
    expect(await countAssets(getDb)).toBe(0)
    await expect(other.clearActivePortfolio(b)).rejects.toMatchObject({ kind: "stale" })
    const current = await repo.getActivePortfolio()
    expect(current?.revision).toBe(2)
    const another = createNewModule2Portfolio()
    await expect(repo.savePortfolio(another)).rejects.toMatchObject({ kind: "stale" })
    await repo.replaceAtomically(another, [])
    await expect(other.savePortfolio(current!)).rejects.toMatchObject({ kind: "stale" })
    await expect(other.saveImageVersion(withVersion(current!, "inactive", asset), [asset], { activate: false }))
      .rejects.toMatchObject({ kind: "stale" })
    expect(await countAssets(getDb)).toBe(0)
    expect(await repo.getActivePortfolioId()).toBe(another.id)
    expect((await repo.replaceAtomically(p, [])).revision).toBe(3)
  })

  it("清除及重新导入同一作品不能让旧标签复活", async () => {
    const { repo } = setup()
    const p = createNewModule2Portfolio()
    await repo.savePortfolio(p)
    const stale = (await repo.getActivePortfolio())!
    await repo.clearActivePortfolio(stale)
    await expect(repo.savePortfolio(stale)).rejects.toMatchObject({ kind: "stale" })
    await repo.replaceAtomically(p, [])
    await expect(repo.savePortfolio(stale)).rejects.toMatchObject({ kind: "stale" })
  })

  it("activate:false 不改变活动指针", async () => {
    const { repo } = setup()
    const student = createNewModule2Portfolio(undefined, NOW)
    await repo.savePortfolio(student)
    await repo.savePortfolio({ ...createNewModule2Portfolio(undefined, NOW), id: "dev-fixture" }, { activate: false })
    expect(await repo.getActivePortfolioId()).toBe(student.id)
    expect((await repo.getPortfolio("dev-fixture"))?.revision).toBe(1)
  })

  it("校验不通过的档案拒绝写入，库中保持原样", async () => {
    const { repo } = setup()
    const p = createNewModule2Portfolio(undefined, NOW)
    await repo.savePortfolio(p)
    const broken = { ...p, schemaVersion: 7 } as unknown as Module2Portfolio
    await expect(repo.savePortfolio(broken)).rejects.toMatchObject({ kind: "invalid" })
    expect((await repo.getActivePortfolio())?.revision).toBe(1)
  })

  it("库中记录损坏时读取报错而不是静默返回空档案", async () => {
    const { repo, getDb } = setup()
    const p = createNewModule2Portfolio(undefined, NOW)
    await repo.savePortfolio(p)
    const db = await getDb()
    await new Promise<void>((resolve) => {
      const tx = db.transaction(MODULE2_STORES.portfolios, "readwrite")
      tx.objectStore(MODULE2_STORES.portfolios).put({ ...p, moduleId: "module-1-ai-story" })
      tx.oncomplete = () => resolve()
    })
    await expect(repo.getActivePortfolio()).rejects.toBeInstanceOf(Module2PersistenceError)
  })
})

describe("saveImageVersion 跨 store 事务", () => {
  it("资产、版本与库存在同一事务提交；原图与主图相同只写一份", async () => {
    const { repo, assets, getDb } = setup()
    const base = portfolioWithSource()
    await repo.savePortfolio(base)
    const asset = await makeAsset(1)
    const next = withVersion({ ...base, revision: 1 }, "v1", asset)
    const result = await repo.saveImageVersion(next, [asset, asset])
    expect(result).toMatchObject({ revision: 2, writtenAssetIds: [asset.assetId], reusedAssetIds: [] })
    expect(await countAssets(getDb)).toBe(1)
    const loaded = await repo.getActivePortfolio()
    expect(loaded?.imageVersions.map(v => v.id)).toEqual(["v1"])
    expect(loaded?.assetIds).toEqual([asset.assetId])
    const blob = await assets.getAssetBlob(asset.assetId)
    expect(new Uint8Array(await blob!.arrayBuffer())).toEqual(new Uint8Array(await asset.blob.arrayBuffer()))
  })

  it("重复上传同一张图按哈希去重：不新增资产，只新增版本", async () => {
    const { repo, getDb } = setup()
    const asset = await makeAsset(2)
    let p = withVersion(portfolioWithSource(), "v1", asset)
    await repo.saveImageVersion(p, [asset])
    p = withVersion({ ...p, revision: 1 }, "v2", asset)
    const second = await repo.saveImageVersion(p, [asset])
    expect(second.writtenAssetIds).toEqual([])
    expect(second.reusedAssetIds).toEqual([asset.assetId])
    expect(await countAssets(getDb)).toBe(1)
    expect((await repo.getActivePortfolio())?.imageVersions).toHaveLength(2)
  })

  it("写档案时注入 abort：资产与版本都不落盘，旧档案 revision 不变", async () => {
    const { repo, assets } = setup()
    const base = portfolioWithSource()
    await repo.savePortfolio(base)
    const asset = await makeAsset(3)
    const original = IDBObjectStore.prototype.put
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
      const request = original.call(this, value, key)
      if (this.name === MODULE2_STORES.portfolios) this.transaction.abort()
      return request
    })
    await expect(repo.saveImageVersion(withVersion({ ...base, revision: 1 }, "v1", asset), [asset])).rejects.toBeInstanceOf(Module2PersistenceError)
    vi.restoreAllMocks()
    expect(await assets.getAsset(asset.assetId)).toBeNull()
    const loaded = await repo.getActivePortfolio()
    expect(loaded?.revision).toBe(1)
    expect(loaded?.imageVersions).toEqual([])
  })

  it("待写入资产未登记在库存中时拒绝", async () => {
    const { repo } = setup()
    const asset = await makeAsset(4)
    await expect(repo.saveImageVersion(portfolioWithSource(), [asset])).rejects.toMatchObject({ kind: "invalid" })
  })
})

describe("原子替换（导入）", () => {
  it("assets、portfolio、activePortfolioId 同事务提交", async () => {
    const { repo, assets } = setup()
    await repo.savePortfolio(createNewModule2Portfolio(undefined, NOW))
    const asset = await makeAsset(5)
    const imported = withVersion(portfolioWithSource("乙"), "v1", asset)
    const result = await repo.replaceAtomically({ ...imported, revision: 7 }, [asset])
    expect(result.revision).toBe(8)
    expect(await repo.getActivePortfolioId()).toBe(imported.id)
    expect((await repo.getActivePortfolio())?.student.studentName).toBe("乙")
    expect(await assets.getAsset(asset.assetId)).not.toBeNull()
  })

  it("注入 QuotaExceeded：整体回滚，旧档案、活动指针不变，新资产不残留", async () => {
    const { repo, assets } = setup()
    const old = createNewModule2Portfolio(undefined, NOW)
    await repo.savePortfolio(old)
    const asset = await makeAsset(6)
    const imported = withVersion(portfolioWithSource("乙"), "v1", asset)
    const original = IDBObjectStore.prototype.put
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
      if (this.name === MODULE2_STORES.settings) throw new DOMException("模拟空间不足", "QuotaExceededError")
      return original.call(this, value, key)
    })
    await expect(repo.replaceAtomically(imported, [asset])).rejects.toMatchObject({ kind: "quota" })
    vi.restoreAllMocks()
    expect(await repo.getActivePortfolioId()).toBe(old.id)
    expect((await repo.getActivePortfolio())?.revision).toBe(1)
    expect(await repo.getPortfolio(imported.id)).toBeNull()
    expect(await assets.getAsset(asset.assetId)).toBeNull()
  })

  it("注入 abort：整体回滚，旧档案、活动指针不变，新资产不残留", async () => {
    const { repo, assets } = setup()
    const old = createNewModule2Portfolio(undefined, NOW)
    await repo.savePortfolio(old)
    const asset = await makeAsset(13)
    const imported = withVersion(portfolioWithSource("乙"), "v1", asset)
    const original = IDBObjectStore.prototype.put
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
      const request = original.call(this, value, key)
      if (this.name === MODULE2_STORES.settings) this.transaction.abort()
      return request
    })
    await expect(repo.replaceAtomically(imported, [asset])).rejects.toMatchObject({ kind: "aborted" })
    vi.restoreAllMocks()
    expect(await repo.getActivePortfolioId()).toBe(old.id)
    expect((await repo.getActivePortfolio())?.revision).toBe(1)
    expect(await repo.getPortfolio(imported.id)).toBeNull()
    expect(await assets.getAsset(asset.assetId)).toBeNull()
  })

  it("同一批次内同 ID 不同字节拒绝，什么都不写入", async () => {
    const { repo, getDb } = setup()
    const asset = await makeAsset(14)
    const tampered = new Uint8Array(await asset.blob.arrayBuffer())
    tampered[1] ^= 0xff
    const twin = { ...asset, blob: new Blob([tampered], { type: "image/png" }) }
    const imported = withVersion(portfolioWithSource(), "v1", asset)
    await expect(repo.replaceAtomically(imported, [asset, twin])).rejects.toMatchObject({ kind: "conflict" })
    expect(await countAssets(getDb)).toBe(0)
    expect(await repo.getActivePortfolioId()).toBeNull()
  })

  it("资产集合与库存不一致时拒绝", async () => {
    const { repo } = setup()
    const asset = await makeAsset(7)
    const imported = withVersion(portfolioWithSource(), "v1", asset)
    await expect(repo.replaceAtomically(imported, [])).rejects.toMatchObject({ kind: "invalid" })
    await expect(repo.replaceAtomically(portfolioWithSource(), [asset])).rejects.toMatchObject({ kind: "invalid" })
  })

  it("同 ID 同字节复用；同 ID 不同字节拒绝且不覆盖", async () => {
    const { repo, assets } = setup()
    const asset = await makeAsset(8)
    const first = withVersion(portfolioWithSource(), "v1", asset)
    await repo.saveImageVersion(first, [asset])

    const sameBytes = { ...asset, blob: new Blob([await asset.blob.arrayBuffer()], { type: "image/png" }) }
    await expect(repo.replaceAtomically(withVersion(portfolioWithSource("丙"), "v9", sameBytes), [sameBytes])).resolves.toMatchObject({ revision: 1 })

    const tamperedBytes = new Uint8Array(await asset.blob.arrayBuffer())
    tamperedBytes[0] ^= 0xff
    const forged = { ...asset, blob: new Blob([tamperedBytes], { type: "image/png" }) }
    const before = await repo.getActivePortfolioId()
    await expect(repo.replaceAtomically(withVersion(portfolioWithSource("丁"), "v10", forged), [forged])).rejects.toMatchObject({ kind: "conflict" })
    expect(await repo.getActivePortfolioId()).toBe(before)
    const stored = await assets.getAssetBlob(asset.assetId)
    expect(new Uint8Array(await stored!.arrayBuffer())).toEqual(new Uint8Array(await asset.blob.arrayBuffer()))
  })

  it("资产 ID 与摘要或字节数不符时拒绝", async () => {
    const { repo } = setup()
    const asset = await makeAsset(9)
    const wrongSize = { ...asset, byteLength: asset.byteLength + 1 }
    await expect(repo.replaceAtomically(withVersion(portfolioWithSource(), "v1", wrongSize), [wrongSize])).rejects.toMatchObject({ kind: "invalid" })
  })
})

describe("一致快照", () => {
  it("同一只读事务拿到 revision、档案与库存全部 Blob", async () => {
    const { repo } = setup()
    const a = await makeAsset(10)
    const b = await makeAsset(11, 48)
    let p = withVersion(portfolioWithSource(), "v1", a, b)
    await repo.saveImageVersion(p, [a, b])
    p = withVersion({ ...p, revision: 1 }, "v2", a)
    await repo.saveImageVersion(p, [a])
    const snapshot = await repo.readExportSnapshot()
    expect(snapshot?.revision).toBe(2)
    expect(snapshot?.portfolio.revision).toBe(2)
    expect(snapshot?.portfolio.imageVersions.map(v => v.id)).toEqual(["v1", "v2"])
    expect(snapshot?.assets.map(asset => asset.assetId).sort()).toEqual([a.assetId, b.assetId].sort())
    expect(snapshot?.missingAssetIds).toEqual([])
  })

  it("与并发保存交错时，快照内 revision 与档案内容来自同一次提交", async () => {
    const { repo } = setup()
    const p = createNewModule2Portfolio(undefined, NOW)
    await repo.savePortfolio(p)
    const [, snapshot] = await Promise.all([
      repo.savePortfolio({ ...p, revision: 1, lesson1: { ...p.lesson1, sampleObservation: "并发编辑" } }),
      repo.readExportSnapshot(),
    ])
    const expectedObservation = snapshot!.revision === 2 ? "并发编辑" : ""
    expect(snapshot!.portfolio.lesson1.sampleObservation).toBe(expectedObservation)
  })

  it("库存资产缺失时列出缺失清单，且之后的保存被拒绝", async () => {
    const { repo, factory } = setup()
    const a = await makeAsset(12)
    const p = withVersion(portfolioWithSource(), "v1", a)
    await repo.saveImageVersion(p, [a])
    const raw = await openModule2DB(factory)
    await new Promise<void>((resolve) => {
      const tx = raw.transaction(MODULE2_STORES.assets, "readwrite")
      tx.objectStore(MODULE2_STORES.assets).delete(a.assetId)
      tx.oncomplete = () => resolve()
    })
    raw.close()
    const snapshot = await repo.readExportSnapshot()
    expect(snapshot?.missingAssetIds).toEqual([a.assetId])
    await expect(repo.savePortfolio({ ...p, revision: 1 })).rejects.toMatchObject({ kind: "missing" })
  })
})

describe("清除当前活动档案", () => {
  it("没有活动档案时不报错", async () => {
    const { repo } = setup()
    await expect(repo.clearActivePortfolio()).resolves.toBeUndefined()
    expect(await repo.getActivePortfolio()).toBeNull()
  })

  it("只删除活动档案和不再被引用的图片，其他档案留下", async () => {
    const { repo, assets, getDb } = setup()
    const keptAsset = await makeAsset(21)
    const currentAsset = await makeAsset(22)
    const shared = await makeAsset(23)
    const kept = withVersion(portfolioWithSource("甲"), "kept", keptAsset)
    const olderShared = withVersion(portfolioWithSource("丙"), "shared-old", shared)
    const current = withVersion(withVersion(portfolioWithSource("乙"), "current", currentAsset), "shared-new", shared)
    await repo.saveImageVersion(kept, [keptAsset])
    await repo.replaceAtomically(olderShared, [shared])
    await repo.replaceAtomically(current, [currentAsset, shared])
    await assets.putThumbnail({
      assetId: currentAsset.assetId,
      presetVersion: 1,
      blob: new Blob([new Uint8Array([9])]),
      width: 1,
      height: 1,
      createdAt: NOW,
    })
    await repo.clearActivePortfolio()
    expect(await repo.getActivePortfolio()).toBeNull()
    expect(await repo.getActivePortfolioId()).toBeNull()
    expect(await repo.getPortfolio(current.id)).toBeNull()
    expect((await repo.getPortfolio(kept.id))?.student.studentName).toBe("甲")
    expect((await repo.getPortfolio(olderShared.id))?.student.studentName).toBe("丙")
    expect(await countAssets(getDb)).toBe(2)
    expect(await assets.getAsset(currentAsset.assetId)).toBeNull()
    expect(await assets.getAsset(keptAsset.assetId)).not.toBeNull()
    expect(await assets.getAsset(shared.assetId)).not.toBeNull()
    expect(await assets.getThumbnail(currentAsset.assetId, 1)).toBeNull()
  })
})

describe("缩略图缓存", () => {
  it("按 assetId + presetVersion 读写，可重建、不影响持久资产", async () => {
    const { assets } = setup()
    const assetId = `sha256:${"d".repeat(64)}`
    expect(await assets.getThumbnail(assetId, 1)).toBeNull()
    await assets.putThumbnail({ assetId, presetVersion: 1, blob: new Blob([new Uint8Array([1, 2])]), width: 2, height: 1, createdAt: NOW })
    expect((await assets.getThumbnail(assetId, 1))?.width).toBe(2)
    expect(await assets.getThumbnail(assetId, 2)).toBeNull()
  })
})

const LESSON3_COMPLETE_V3_CQPACK = "/Users/percyli/PycharmProjects/AI-Class/build_Plan/module-2/Module2-Lesson4/.cursor/skills/build-classquest-module2-lesson4/assets/fixtures/lesson3-complete-v3.cqpack"

describe("IndexedDB 存量 v3 / 早期 v4 读取升级与损坏自救恢复", () => {
  it("直接从 IndexedDB 读取真实 v3 档案（含结构化克隆 undefined 槽位键）可无损升至 v4 并正常继续保存", async () => {
    const { repo, getDb } = setup()
    const archiveBytes = readFileSync(LESSON3_COMPLETE_V3_CQPACK)
    const entries = unzipSync(archiveBytes)
    const rawV3Portfolio = JSON.parse(strFromU8(entries["portfolio.json"])) as Record<string, unknown>
    expect(rawV3Portfolio.schemaVersion).toBe(3)

    // 附加上浏览器 IndexedDB 结构化克隆常见的 undefined 自有属性
    rawV3Portfolio.selectedVersions = {
      ...(rawV3Portfolio.selectedVersions as Record<string, unknown>),
      turn: undefined,
      ending: undefined,
    }

    const unpacked = await readCqpackArchive(archiveBytes, NOW)
    const db = await getDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([MODULE2_STORES.assets, MODULE2_STORES.portfolios, MODULE2_STORES.settings], "readwrite")
      for (const asset of unpacked.assets) {
        tx.objectStore(MODULE2_STORES.assets).put(asset)
      }
      tx.objectStore(MODULE2_STORES.portfolios).put(rawV3Portfolio)
      tx.objectStore(MODULE2_STORES.settings).put({
        key: MODULE2_ACTIVE_PORTFOLIO_KEY,
        value: rawV3Portfolio.id,
      })
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })

    const loaded = await repo.getActivePortfolio()
    expect(loaded).not.toBeNull()
    expect(loaded?.schemaVersion).toBe(6)
    expect(loaded?.lesson1.completed).toBe(true)
    expect(loaded?.lesson2?.completed).toBe(true)
    expect(loaded?.lesson3?.completed).toBe(true)
    expect(loaded?.lesson4).toBeNull()
    expect(loaded?.lesson5).toBeNull()
    expect(loaded?.selectedVersions).toEqual({
      "character-reference": "ref-bird-v1",
      opening: "open-1",
      development: "dev-1",
    })

    // 继续编辑保存后落盘为正式 v6 且 revision 递增
    const saved = await repo.savePortfolio(loaded!)
    expect(saved.revision).toBeGreaterThan(Number(rawV3Portfolio.revision ?? 0))
    expect((await repo.getActivePortfolio())?.schemaVersion).toBe(6)
  })

  it("直接从 IndexedDB 读取早期 v4 开发态残留档案（lesson4 缺 boundSourceSnapshotId / versionPromptReviews、旧图片缺 lesson4Context）不报错且保留前三课", async () => {
    const { repo, getDb } = setup()
    const unpacked = await readCqpackArchive(readFileSync(LESSON3_COMPLETE_V3_CQPACK), NOW)
    const legacyV4Record = JSON.parse(JSON.stringify(unpacked.portfolio)) as Record<string, unknown>
    legacyV4Record.schemaVersion = 4
    delete legacyV4Record.lesson5
    delete legacyV4Record.lesson6
    for (const img of legacyV4Record.imageVersions as Record<string, unknown>[]) {
      delete img.lesson5Context
      delete img.lesson4Context
    }
    legacyV4Record.lesson4 = {
      contentVersion: 1,
      startedAt: NOW,
      step: 1,
      completed: false,
      completedAt: null,
      workingNarrative: null,
      workingSharedSettings: null,
      workingReferenceVersionId: null,
      contextConfirmation: null,
      panels: {
        turn: {
          sceneDescription: "昨晚填写的转格描述",
          promptDraft: "",
          promptDraftBasis: null,
          descriptionConfirmedAt: null,
          descriptionConfirmedValue: null,
          pendingGenerationRound: null,
        },
        ending: {
          sceneDescription: "",
          promptDraft: "",
          promptDraftBasis: null,
          descriptionConfirmedAt: null,
          descriptionConfirmedValue: null,
          pendingGenerationRound: null,
        },
      },
      panelReviews: { turn: null, ending: null },
      check1: {
        text: "",
        confirmedAt: null,
        selectedQuad: null,
      },
      reviewNeeded: {
        source: false,
        priorPanels: false,
        storyboard: false,
        sharedSettings: false,
        turnPanel: false,
        endingPanel: false,
        check1: false,
      },
    }

    const db = await getDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([MODULE2_STORES.assets, MODULE2_STORES.portfolios, MODULE2_STORES.settings], "readwrite")
      for (const asset of unpacked.assets) {
        tx.objectStore(MODULE2_STORES.assets).put(asset)
      }
      tx.objectStore(MODULE2_STORES.portfolios).put(legacyV4Record)
      tx.objectStore(MODULE2_STORES.settings).put({
        key: MODULE2_ACTIVE_PORTFOLIO_KEY,
        value: legacyV4Record.id,
      })
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })

    const loaded = await repo.getActivePortfolio()
    expect(loaded).not.toBeNull()
    expect(loaded?.schemaVersion).toBe(6)
    expect(loaded?.lesson1.completed).toBe(true)
    expect(loaded?.lesson2?.completed).toBe(true)
    expect(loaded?.lesson3?.completed).toBe(true)
    expect(loaded?.lesson4?.boundSourceSnapshotId).toBe(unpacked.portfolio.sourceSnapshot!.id)
    expect(loaded?.lesson4?.panels.turn.sceneDescription).toBe("昨晚填写的转格描述")
    expect(loaded?.lesson5).toBeNull()
  })

  it("活动档案真正损坏报错时，仍可通过「重置（clearActivePortfolio）」或「导入学习包（replaceAtomically）」完全恢复正常，且顶栏自救按钮与 Provider 错误清理已就位", async () => {
    // 1. 验证损坏记录通过「重置」恢复
    const resetEnv = setup()
    const brokenId = "m2p-corrupted-record"
    const db1 = await resetEnv.getDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db1.transaction([MODULE2_STORES.portfolios, MODULE2_STORES.settings], "readwrite")
      tx.objectStore(MODULE2_STORES.portfolios).put({
        id: brokenId,
        schemaVersion: 99,
        moduleId: "corrupted",
        revision: Number.NaN,
      })
      tx.objectStore(MODULE2_STORES.settings).put({
        key: MODULE2_ACTIVE_PORTFOLIO_KEY,
        value: brokenId,
      })
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })

    await expect(resetEnv.repo.getActivePortfolio()).rejects.toBeInstanceOf(Module2PersistenceError)
    await expect(resetEnv.repo.clearActivePortfolio()).resolves.toBeUndefined()
    expect(await resetEnv.repo.getActivePortfolio()).toBeNull()
    expect(await resetEnv.repo.getActivePortfolioId()).toBeNull()

    const freshDraft = createNewModule2Portfolio(undefined, NOW)
    await expect(resetEnv.repo.savePortfolio(freshDraft)).resolves.toMatchObject({ revision: 1 })
    expect((await resetEnv.repo.getActivePortfolio())?.id).toBe(freshDraft.id)

    // 2. 验证损坏记录（哪怕与导入包同 ID 且原 revision 为 NaN）通过「导入学习包」原子覆盖恢复
    const importEnv = setup()
    const unpacked = await readCqpackArchive(readFileSync(LESSON3_COMPLETE_V3_CQPACK), NOW)
    const db2 = await importEnv.getDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db2.transaction([MODULE2_STORES.portfolios, MODULE2_STORES.settings], "readwrite")
      tx.objectStore(MODULE2_STORES.portfolios).put({
        id: unpacked.portfolio.id,
        schemaVersion: 4,
        moduleId: "corrupted",
        revision: Number.NaN,
      })
      tx.objectStore(MODULE2_STORES.settings).put({
        key: MODULE2_ACTIVE_PORTFOLIO_KEY,
        value: unpacked.portfolio.id,
      })
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })

    await expect(importEnv.repo.getActivePortfolio()).rejects.toBeInstanceOf(Module2PersistenceError)
    const replaced = await importEnv.repo.replaceAtomically(unpacked.portfolio, unpacked.assets)
    expect(Number.isSafeInteger(replaced.revision) && replaced.revision >= 1).toBe(true)
    const restored = await importEnv.repo.getActivePortfolio()
    expect(restored?.id).toBe(unpacked.portfolio.id)
    expect(restored?.lesson3?.completed).toBe(true)

    // 3. 验证顶栏自救按钮与 Provider loadError 清理契约，不再因 !portfolio 灰置锁死重置按钮
    const globalActionsSource = readFileSync(
      "src/modules/module-2-ai-comic/features/global-actions/Module2GlobalActions.tsx",
      "utf8",
    )
    expect(globalActionsSource).toContain("const canReset = Boolean(portfolio || loadError)")
    expect(globalActionsSource).toContain("disabled={busy || !canReset}")
    expect(globalActionsSource).not.toContain("disabled={busy || !portfolio}")

    const providerSource = readFileSync(
      "src/modules/module-2-ai-comic/app/providers/Module2Provider.tsx",
      "utf8",
    )
    const replaceSection = providerSource.slice(
      providerSource.indexOf("const replaceStudentPortfolio"),
      providerSource.indexOf("const clearStudentPortfolio"),
    )
    const clearSection = providerSource.slice(
      providerSource.indexOf("const clearStudentPortfolio"),
      providerSource.indexOf("const activeCoordinator"),
    )
    expect(replaceSection).toContain("setLoadError(null)")
    expect(clearSection).toContain("setLoadError(null)")
  })
})
