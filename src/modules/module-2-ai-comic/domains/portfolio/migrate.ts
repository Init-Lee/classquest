/**
 * 文件说明：模块 2 学习档案 v1 -> v2 -> v3 的纯函数迁移链。
 * 职责：在各版本已通过独立严格白名单校验之后，按 v1 -> v2 -> v3 顺序无损升级：v1 迁 v2 时补 lesson2: null 与 legacy-v1 来源；v2 迁 v3 时补 lesson3: null，并为旧图片版本补齐 lesson3Context: null 与 promptConfirmedAt: null（绝不伪造旧核对历史）。不改身份、编号、revision、资产清单和历史时间。
 * 更新触发：历史版本字段、图片版本新字段、课时根字段或“迁移不得补造历史事实”规则变化时，需要同步更新本文件、validate.ts 与回归测试。
 */

import type {
  ImageVersion,
  ImageVersionV2,
  Lesson2GenerationContext,
  Lesson2SettingsSnapshot,
  Lesson2State,
  Module2Portfolio,
  Module2PortfolioV1,
  Module2PortfolioV2,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

function cloneSettingsSnapshot(snapshot: Lesson2SettingsSnapshot): Lesson2SettingsSnapshot {
  return {
    characterLabel: snapshot.characterLabel,
    traits: [...snapshot.traits],
    visualWords: [...snapshot.visualWords],
    paletteHexes: [...snapshot.paletteHexes],
    referenceStyleId: snapshot.referenceStyleId,
    supportingNote: snapshot.supportingNote,
  }
}

function cloneLesson2GenerationContext(context: Lesson2GenerationContext | null): Lesson2GenerationContext | null {
  if (!context) return null
  return {
    sourceSnapshotId: context.sourceSnapshotId,
    storyboardSnapshot: { ...context.storyboardSnapshot },
    settingsSnapshot: cloneSettingsSnapshot(context.settingsSnapshot),
  }
}

function cloneLesson2State(lesson2: Lesson2State | null): Lesson2State | null {
  if (!lesson2) return null
  return {
    ...lesson2,
    initialVisualDirection: {
      ...lesson2.initialVisualDirection,
      words: [...lesson2.initialVisualDirection.words],
    },
    context: {
      sourceSnapshotId: lesson2.context.sourceSnapshotId,
      storyboardSnapshot: { ...lesson2.context.storyboardSnapshot },
    },
    character: {
      ...lesson2.character,
      traits: [...lesson2.character.traits],
    },
    appearance: {
      ...lesson2.appearance,
      words: [...lesson2.appearance.words],
      palette: lesson2.appearance.palette.map(color => ({ ...color })),
    },
    referenceReview: lesson2.referenceReview
      ? {
          ...lesson2.referenceReview,
          settingsSnapshot: cloneSettingsSnapshot(lesson2.referenceReview.settingsSnapshot),
          storyboardSnapshot: { ...lesson2.referenceReview.storyboardSnapshot },
        }
      : null,
    sharedConfirmation: lesson2.sharedConfirmation
      ? {
          ...lesson2.sharedConfirmation,
          storyboardSnapshot: { ...lesson2.sharedConfirmation.storyboardSnapshot },
          settingsSnapshot: cloneSettingsSnapshot(lesson2.sharedConfirmation.settingsSnapshot),
        }
      : null,
    reviewNeeded: { ...lesson2.reviewNeeded },
  }
}

/** 仅用于已通过 v1 严格校验的对象：升级到 v2，lesson2 为 null，旧图标记 legacy-v1。输出全新对象，不修改输入。 */
export function migrateModule2PortfolioV1ToV2(portfolio: Module2PortfolioV1): Module2PortfolioV2 {
  const imageVersions: ImageVersionV2[] = portfolio.imageVersions.map(version => ({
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

/** 仅用于已通过 v2 严格校验的对象：升级到 v3，补 lesson3: null，旧图补齐 lesson3Context: null 与 promptConfirmedAt: null。 */
export function migrateModule2PortfolioV2ToV3(portfolio: Module2PortfolioV2): Module2Portfolio {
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
    recordOrigin: version.recordOrigin,
    lesson2Context: cloneLesson2GenerationContext(version.lesson2Context),
    lesson3Context: null,
    promptConfirmedAt: null,
  }))
  return {
    schemaVersion: 3,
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
    lesson2: cloneLesson2State(portfolio.lesson2),
    lesson3: null,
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

/** 合法 v1 按迁移链先迁 v2 再迁 v3。输出全新对象，不修改输入。 */
export function migrateModule2PortfolioV1ToV3(portfolio: Module2PortfolioV1): Module2Portfolio {
  return migrateModule2PortfolioV2ToV3(migrateModule2PortfolioV1ToV2(portfolio))
}
