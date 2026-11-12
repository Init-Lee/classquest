/**
 * 文件说明：模块 2 图片版本与资产库存的纯函数修改。
 * 职责：把新的图片版本连同其原图、主图、实际附给外部工具的参考图资产编号加入档案库存（去重，不只保留选中图）；并为课时 2 上传构造带生成上下文与 v3 空课时 3 字段的版本对象。
 * 更新触发：图片版本字段、库存去重规则、版本来源、生成上下文的抄录规则或版本编号唯一性规则变化时，需要同步更新本文件与回归测试。
 */

import { snapshotModule2Lesson2Settings, snapshotModule2Lesson2Storyboard } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import type {
  AssetId,
  ImageVersion,
  Lesson2GenerationContext,
  Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

export interface AddImageVersionResult {
  portfolio: Module2Portfolio
  /** 本次真正新增到库存的资产编号（已在库存中的不计入）。 */
  addedAssetIds: AssetId[]
}

/**
 * 点击上传时抄下当前来源、四句和课时 2 设定。
 * 还没有来源时返回 null。课时 2 还没开始时，设定用空壳，不能写成旧版本。
 */
export function captureModule2Lesson2UploadContext(portfolio: Module2Portfolio): Lesson2GenerationContext | null {
  const sourceSnapshotId = portfolio.sourceSnapshot?.id
  if (!sourceSnapshotId) return null
  const empty = createModule2ImageGenerationContext(sourceSnapshotId)
  return {
    sourceSnapshotId,
    storyboardSnapshot: snapshotModule2Lesson2Storyboard(portfolio),
    settingsSnapshot: portfolio.lesson2 ? snapshotModule2Lesson2Settings(portfolio.lesson2) : empty.settingsSnapshot,
  }
}

/** 给必须携带的生成上下文一个空语义壳。调用方仍要填入真实来源编号，不能拿它冒充旧版本。 */
export function createModule2ImageGenerationContext(sourceSnapshotId: string): Lesson2GenerationContext {
  return {
    sourceSnapshotId,
    storyboardSnapshot: { opening: "", development: "", turn: "", ending: "" },
    settingsSnapshot: {
      characterLabel: "",
      traits: [],
      visualWords: [],
      paletteHexes: [],
      referenceStyleId: null,
      supportingNote: "",
    },
  }
}

/** 课时 2 上传必须自带生成上下文，标记为 lesson2-upload，且 lesson3Context 与 promptConfirmedAt 固定为 null。 */
export function buildModule2Lesson2ImageVersion(
  version: Omit<ImageVersion, "recordOrigin" | "lesson2Context" | "lesson3Context" | "promptConfirmedAt"> & {
    lesson2Context: Lesson2GenerationContext
  },
): ImageVersion {
  return {
    ...version,
    referenceAssetIds: [...version.referenceAssetIds],
    recordOrigin: "lesson2-upload",
    lesson2Context: {
      sourceSnapshotId: version.lesson2Context.sourceSnapshotId,
      storyboardSnapshot: { ...version.lesson2Context.storyboardSnapshot },
      settingsSnapshot: {
        ...version.lesson2Context.settingsSnapshot,
        traits: [...version.lesson2Context.settingsSnapshot.traits],
        visualWords: [...version.lesson2Context.settingsSnapshot.visualWords],
        paletteHexes: [...version.lesson2Context.settingsSnapshot.paletteHexes],
      },
    },
    lesson3Context: null,
    promptConfirmedAt: null,
  }
}

export function addModule2ImageVersion(portfolio: Module2Portfolio, version: ImageVersion): AddImageVersionResult {
  if (portfolio.imageVersions.some(item => item.id === version.id)) {
    throw new Error(`图片版本编号重复：${version.id}`)
  }
  const inventory = new Set(portfolio.assetIds)
  const addedAssetIds: AssetId[] = []
  for (const assetId of [version.originalAssetId, version.mainAssetId, ...version.referenceAssetIds]) {
    if (inventory.has(assetId)) continue
    inventory.add(assetId)
    addedAssetIds.push(assetId)
  }
  return {
    portfolio: {
      ...portfolio,
      assetIds: [...portfolio.assetIds, ...addedAssetIds],
      imageVersions: [...portfolio.imageVersions, version],
    },
    addedAssetIds,
  }
}
