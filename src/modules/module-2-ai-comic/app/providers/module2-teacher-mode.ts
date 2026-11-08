/**
 * 文件说明：模块 2 教师讲解模式写入策略。
 * 职责：提供不碰数据库的内存档案、内存图片和内存缩略图；导入、重置等学生档案变更在教师模式下一律 no-op。退出或重置时释放 objectURL 和内存 Blob。
 * 更新触发：教师模式旁路、内存图片边界、预览释放或学生档案保护规则变化时，需要同步更新本文件。
 */

import type { Module2PersistenceBoundary } from "@/modules/module-2-ai-comic/app/providers/module2-save-coordinator"
import type { AssetId, Module2StoredAsset } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import type { Module2ThumbnailRecord } from "@/modules/module-2-ai-comic/infra/persistence/repositories/asset.repository"

export function createModule2MemoryPersistence(): Module2PersistenceBoundary {
  let revision = 0
  const assets = new Map<AssetId, Module2StoredAsset>()
  const thumbnails = new Map<string, Module2ThumbnailRecord>()
  const objectUrls: string[] = []
  return {
    save: async () => ({ revision: (revision += 1) }),
    replace: async () => ({ revision: (revision += 1) }),
    clear: async () => undefined,
    commitImage: async (_portfolio, incoming) => {
      const written: AssetId[] = []
      const reused: AssetId[] = []
      for (const asset of incoming) {
        const existing = assets.get(asset.assetId)
        if (!existing) {
          assets.set(asset.assetId, asset)
          written.push(asset.assetId)
          continue
        }
        if (existing.sha256 !== asset.sha256 || existing.byteLength !== asset.byteLength) {
          throw new Error("同一资产 ID 对应不同内容")
        }
        reused.push(asset.assetId)
      }
      return { revision: (revision += 1), writtenAssetIds: written, reusedAssetIds: reused }
    },
    assets: {
      getAsset: async (assetId) => assets.get(assetId) ?? null,
      getThumbnail: async (assetId, presetVersion) => thumbnails.get(`${assetId}:${presetVersion}`) ?? null,
      putThumbnail: async (record) => {
        thumbnails.set(`${record.assetId}:${record.presetVersion}`, record)
      },
      rememberObjectUrl: (url) => {
        objectUrls.push(url)
      },
      release: () => {
        assets.clear()
        thumbnails.clear()
        while (objectUrls.length > 0) {
          const url = objectUrls.pop()
          if (url && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(url)
        }
      },
    },
  }
}

/** 教师模式下返回 false 且不执行 mutation；学生模式执行并返回 true。 */
export async function runModule2StudentArchiveMutation(
  isTeacherMode: boolean,
  mutation: () => Promise<void>,
): Promise<boolean> {
  if (isTeacherMode) return false
  await mutation()
  return true
}
