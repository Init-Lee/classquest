/**
 * 文件说明：第六课恢复用学习包回归。
 * 职责：用虚构的两轮选图与真实试读、定稿操作核对同版导出、旧档再保存和坏包拦截。
 * 更新触发：学习包清单、恢复规则或定稿依据变化时同步调整。
 */

import { IDBFactory } from "fake-indexeddb"
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate"
import { beforeAll, describe, expect, it, vi } from "vitest"
import { loadLesson6Source, makeLesson6Portfolio } from "../../domains/portfolio/__tests__/lesson6-fixtures"
import { resolveLesson6Navigation } from "../../domains/portfolio/lesson6-navigation"
import { confirmLesson6Check, confirmLesson6Final, editLesson6, lesson6Work, startLesson6 } from "../../domains/portfolio/lesson6-update"
import type { Module2Portfolio, Module2StoredAsset } from "../../domains/portfolio/types"
import { createModule2DbProvider } from "../../infra/persistence/indexeddb/connection"
import { Module2PortfolioRepository } from "../../infra/persistence/repositories/portfolio.repository"
import { sha256Hex } from "../assets/sha256"
import { CqpackError, LEARNING_PACKAGE_MESSAGES, type CqpackManifest } from "./package-contract"
import { readCqpackArchive } from "./package-read"
import { zipCqpack } from "./package-zip"
import { prepareModule2LearningPackage } from "./prepare-learning-package"

const NOW = "2026-12-18T01:00:00.000Z"
const repository = () => new Module2PortfolioRepository(createModule2DbProvider(new IDBFactory()))

function finish(portfolio: Module2Portfolio) {
  const started = startLesson6(portfolio)
  const draft = structuredClone(started.lesson6!.draft)
  draft.captions.turn = { ...draft.captions.turn, kind: "speech", text: "小鸟：我能飞吗？\n阿木：能。" }
  const read = lesson6Work(editLesson6(started, { draft }))
  draft.captions.turn.text = "小鸟：我能飞吗？\n阿木：展开翅膀试试！"
  const edited = editLesson6(started, { draft, reflectionDraft: "同桌没看懂，我补了第二句。", statement: "保留窗边的留白。" })
  const checked = confirmLesson6Check(edited, read, NOW)
  return confirmLesson6Final(checked, checked.lesson6!, NOW)
}

async function exportSaved(repo: Module2PortfolioRepository) {
  const saved = await repo.getActivePortfolio()
  if (!saved) throw new Error("测试档案缺失")
  const result = await prepareModule2LearningPackage({
    flush: async () => saved, readSnapshot: id => repo.readExportSnapshot(id), now: new Date(NOW),
  })
  if (!result.ok) throw new Error(result.diagnostic)
  return result.bytes
}

async function restore(repo: Module2PortfolioRepository, bytes: Uint8Array) {
  const read = await readCqpackArchive(bytes, NOW)
  await repo.replaceAtomically(read.portfolio, read.assets)
  return read
}

let saved: Module2Portfolio
let assets: Module2StoredAsset[]
let bytes: Uint8Array

beforeAll(async () => {
  const source = await loadLesson6Source()
  assets = source.assets
  const [a, b, c] = assets.map(asset => asset.assetId)
  const portfolio = await makeLesson6Portfolio("complete", { turn: a, ending: b, turnB: c, turnC: b })
  const repo = repository()
  await repo.replaceAtomically(finish(portfolio), assets)
  saved = (await repo.getActivePortfolio())!
  bytes = await exportSaved(repo)
})

/** 模拟旧包或损坏包。修改内部档案时重算摘要，确保非法引用由业务校验识别。 */
async function variant(kind: "v5" | "摘要" | "路径" | "跨格引用" | "版本" | "旧稿") {
  const files = unzipSync(bytes)
  const manifest: CqpackManifest = JSON.parse(strFromU8(files["manifest.json"]))
  if (kind === "路径") files["../notes.json"] = strToU8("{}")
  if (kind === "摘要") manifest.portfolio.sha256 = "0".repeat(64)
  if (kind === "版本") manifest.snapshotRevision++
  if (kind === "v5" || kind === "跨格引用" || kind === "旧稿") {
    const p = structuredClone(saved)
    if (kind === "跨格引用") {
      const panels = p.lesson6!.final!.work.panels
      panels.turn = panels.opening
    }
    if (kind === "旧稿") p.lesson6 = null
    const data = kind === "v5" ? { ...p, schemaVersion: 5, lesson6: undefined } : p
    const body = strToU8(JSON.stringify(data))
    files["portfolio.json"] = body
    manifest.portfolio.byteLength = body.byteLength
    manifest.portfolio.sha256 = await sha256Hex(body)
  }
  files["manifest.json"] = strToU8(JSON.stringify(manifest))
  return zipSync(files, { level: 0 })
}

describe("第六课学习包恢复与导出", () => {
  it("恢复已定稿和 v5 两轮选图档，再导出后仍对应各自的材料", async () => {
    for (const old of [false, true]) {
      const repo = repository()
      await restore(repo, old ? await variant("v5") : bytes)
      const exported = await exportSaved(repo)
      const read = await restore(repository(), exported)
      const p = read.portfolio
      expect(p).toEqual({ ...saved, revision: saved.revision + 1, lesson6: old ? null : saved.lesson6 })
      expect(p.selectedVersions.turn).toBe("fixture-turn-b")
      expect(p.lesson5!.roundBindings).toHaveLength(2)
      expect(resolveLesson6Navigation(p, { status: "ready" }).completed).toBe(!old)
      expect(read.assets.map(a => a.assetId).sort()).toEqual([...saved.assetIds].sort())
      if (!old) {
        const check = p.lesson6!.final!.check2
        expect(check.read.draft.captions.turn.text).not.toBe(check.accepted.draft.captions.turn.text)
        expect(check.accepted).toEqual(p.lesson6!.final!.work)
      }
    }
  })

  it.each(["摘要", "路径", "跨格引用", "版本"] as const)("%s 异常在替换前拒绝，保留现档和图片", async kind => {
    const repo = repository()
    await restore(repo, bytes)
    const before = await repo.readExportSnapshot()
    const replace = vi.spyOn(repo, "replaceAtomically")
    await expect(restore(repo, await variant(kind))).rejects.toBeInstanceOf(CqpackError)
    expect(replace).not.toHaveBeenCalled()
    expect(await repo.readExportSnapshot()).toEqual(before)
  })

  it("冲突备份仍可保存本页未定稿的修改，保留上次定稿且不动本机档案", async () => {
    const repo = repository()
    await restore(repo, bytes)
    const current = (await repo.readExportSnapshot())!
    const draft = structuredClone(saved.lesson6!.draft)
    draft.title = "窗边又响起了鸟鸣"
    const local = editLesson6(saved, { draft })
    const result = await prepareModule2LearningPackage({
      flush: async () => local,
      readSnapshot: async () => ({ portfolio: local, revision: local.revision, assets: current.assets, missingAssetIds: [] }),
    })
    if (!result.ok) throw new Error(result.diagnostic)
    const read = await readCqpackArchive(result.bytes, NOW)
    expect(read.portfolio.lesson6!.draft.title).toBe(draft.title)
    expect(read.portfolio.lesson6!.final).toEqual(saved.lesson6!.final)
    expect(resolveLesson6Navigation(read.portfolio, { status: "ready" }).completed).toBe(false)
    expect(await repo.getActivePortfolio()).toEqual(current.portfolio)
  })

  it("同修订号的另一档案也不能打包", async () => {
    const zip = vi.fn(zipCqpack)
    const result = await prepareModule2LearningPackage({
      flush: async () => saved,
      readSnapshot: async () => ({
        portfolio: { ...saved, id: "m2p-elsewhere" }, revision: saved.revision, assets, missingAssetIds: [],
      }),
      zip,
    })
    expect(result).toMatchObject({ ok: false, message: LEARNING_PACKAGE_MESSAGES.stale })
    expect(zip).not.toHaveBeenCalled()
  })

  it("打包返回同一编号、同一修订号的有效旧稿时不提供下载", async () => {
    const old = await variant("旧稿")
    expect((await readCqpackArchive(old, NOW)).portfolio.lesson6).toBeNull()
    const result = await prepareModule2LearningPackage({
      flush: async () => saved,
      readSnapshot: async () => ({ portfolio: saved, revision: saved.revision, assets, missingAssetIds: [] }),
      zip: () => old,
    })
    expect(result).toMatchObject({ ok: false, message: LEARNING_PACKAGE_MESSAGES.stale })
  })
})
