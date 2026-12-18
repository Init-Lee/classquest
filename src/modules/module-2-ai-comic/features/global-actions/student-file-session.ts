/**
 * 文件说明：学生顶栏与定稿页共用的下载前版本核对和学习包导出。
 * 职责：异步编码后同时核对本页与本机活动档案。冲突备份只读本页草稿，不写库。
 * 更新触发：切档、修订号、学习包打包或冲突备份规则变化。
 */
import type { Module2Portfolio, Module2StoredAsset } from "../../domains/portfolio/types"
import { module2PortfolioRepository } from "../../infra/persistence/module2-persistence"
import { downloadCqpack } from "../learning-package/download-cqpack"
import { zipWithPackWorker } from "../learning-package/pack-client"
import { prepareModule2LearningPackage } from "../learning-package/prepare-learning-package"

export type StudentFileSession = {
  flushPortfolio: () => Promise<Module2Portfolio>
  readLivePortfolio: () => Module2Portfolio | null
  readReferenceAsset: (id: string) => Promise<Module2StoredAsset | null>
}

export async function verifyStudentVersion(
  saved: Module2Portfolio, session: StudentFileSession, signal: AbortSignal,
) {
  signal.throwIfAborted()
  const current = await module2PortfolioRepository.getActivePortfolio()
  signal.throwIfAborted()
  if (session.readLivePortfolio() !== saved || current?.id !== saved.id || current.revision !== saved.revision) {
    throw new Error("作品已在本页或其他窗口更新。请核对最新版本后再下载。")
  }
}

export async function saveStudentPackage(session: StudentFileSession, signal: AbortSignal, conflict = false) {
  const initial = session.readLivePortfolio()
  if (!initial) throw new Error("请先打开自己的作品。")
  let saved: Module2Portfolio | undefined
  const prepared = await prepareModule2LearningPackage({
    flush: async () => {
      saved = conflict ? initial : await session.flushPortfolio()
      signal.throwIfAborted()
      if (saved.id !== initial.id) throw new Error("已切换作品，请重新保存。")
      return saved
    },
    readSnapshot: async id => {
      if (!conflict) return module2PortfolioRepository.readExportSnapshot(id)
      const assets: Module2StoredAsset[] = []
      const missingAssetIds: string[] = []
      for (const assetId of initial.assetIds) {
        signal.throwIfAborted()
        const asset = await session.readReferenceAsset(assetId)
        if (asset) assets.push(asset)
        else missingAssetIds.push(assetId)
      }
      return { portfolio: initial, revision: initial.revision, assets, missingAssetIds }
    },
    zip: zipWithPackWorker,
  })
  signal.throwIfAborted()
  if (!prepared.ok) return prepared
  if (!saved || session.readLivePortfolio() !== saved) throw new Error("本页作品已更新，请按最新内容重新备份。")
  if (!conflict) await verifyStudentVersion(saved, session, signal)
  signal.throwIfAborted()
  downloadCqpack(prepared.bytes, conflict ? "本页草稿-" + prepared.filename : prepared.filename)
  return prepared
}
