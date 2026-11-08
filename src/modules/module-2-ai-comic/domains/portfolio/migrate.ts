/**
 * 文件说明：模块 2 档案 v1 到 v2 的纯迁移。
 * 职责：在 v1 已经严格校验之后，升级 schema、令 lesson2 为 null，并为旧图片版本补上 legacy-v1 与空的生成上下文。不改身份、编号、revision、资产清单和历史时间。
 * 更新触发：v1 字段、图片版本来源标记或“迁移不得补造”的规则变化时，需要同步更新本文件与回归测试。
 */

import type {
  ImageVersion,
  Module2Portfolio,
  Module2PortfolioV1,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

/** 幂等的前提是调用方只把校验过的 v1 交进来。输出是新对象，不修改输入。 */
export function migrateModule2PortfolioV1ToV2(portfolio: Module2PortfolioV1): Module2Portfolio {
  const imageVersions: ImageVersion[] = portfolio.imageVersions.map(version => ({
    id: version.id,
    slot: version.slot,
    sourceSnapshotId: version.sourceSnapshotId,
    mainAssetId: version.mainAssetId,
    originalAssetId: version.originalAssetId,
    prompt: version.prompt,
    referenceAssetIds: [...version.referenceAssetIds],
    createdAt: version.createdAt,
    toolLabel: version.toolLabel,
    note: version.note,
    recordOrigin: "legacy-v1",
    lesson2Context: null,
  }))
  return {
    schemaVersion: 2,
    id: portfolio.id,
    moduleId: portfolio.moduleId,
    revision: portfolio.revision,
    createdAt: portfolio.createdAt,
    updatedAt: portfolio.updatedAt,
    student: { ...portfolio.student },
    sourceSnapshot: portfolio.sourceSnapshot
      ? { ...portfolio.sourceSnapshot, student: { ...portfolio.sourceSnapshot.student }, parts: { ...portfolio.sourceSnapshot.parts } }
      : null,
    sourceImportDraft: portfolio.sourceImportDraft
      ? { ...portfolio.sourceImportDraft, student: { ...portfolio.sourceImportDraft.student }, parts: { ...portfolio.sourceImportDraft.parts } }
      : null,
    sourceHistory: portfolio.sourceHistory.map(snapshot => ({
      ...snapshot,
      student: { ...snapshot.student },
      parts: { ...snapshot.parts },
    })),
    lesson1: {
      ...portfolio.lesson1,
      reviewNeeded: { ...portfolio.lesson1.reviewNeeded },
    },
    lesson2: null,
    storyboard: {
      ...portfolio.storyboard,
      frames: {
        opening: { ...portfolio.storyboard.frames.opening },
        development: { ...portfolio.storyboard.frames.development },
        turn: { ...portfolio.storyboard.frames.turn },
        ending: { ...portfolio.storyboard.frames.ending },
      },
    },
    visualDirection: {
      ...portfolio.visualDirection,
      words: [...portfolio.visualDirection.words],
    },
    assetIds: [...portfolio.assetIds],
    imageVersions,
    selectedVersions: { ...portfolio.selectedVersions },
    iterations: portfolio.iterations.map(iteration => ({ ...iteration })),
  }
}
