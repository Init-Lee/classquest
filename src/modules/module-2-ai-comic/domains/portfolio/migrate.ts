/**
 * 文件说明：模块 2 学习档案 v1 到 v6 的纯函数迁移链。
 * 职责：在各版本已通过独立严格白名单校验之后逐级升级。v5 迁 v6 只补未开始的第六课并映射旧四关草稿，保留来源、时间、选图与核对记录。
 * 更新触发：历史版本字段、图片版本新字段、课时根字段或“迁移不得补造历史事实”规则变化时，需要同步更新本文件、validate.ts 与回归测试。
 */

import { mapLegacyLesson5FourStep } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import type {
  ImageVersion,
  ImageVersionV2,
  ImageVersionV3,
  ImageVersionV4,
  Lesson2GenerationContext,
  Lesson2SettingsSnapshot,
  Lesson2State,
  Module2Lesson3State,
  Module2Lesson4State,
  Module2Portfolio,
  Module2PortfolioV1,
  Module2PortfolioV2,
  Module2PortfolioV3,
  Module2PortfolioV4,
  Module2PortfolioV5,
  Module2PortfolioV6,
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
export function migrateModule2PortfolioV2ToV3(portfolio: Module2PortfolioV2): Module2PortfolioV3 {
  const imageVersions: ImageVersionV3[] = portfolio.imageVersions.map(version => ({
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
export function migrateModule2PortfolioV1ToV3(portfolio: Module2PortfolioV1): Module2PortfolioV3 {
  return migrateModule2PortfolioV2ToV3(migrateModule2PortfolioV1ToV2(portfolio))
}

function cloneLesson3State(lesson3: Module2Lesson3State | null): Module2Lesson3State | null {
  if (!lesson3) return null
  return JSON.parse(JSON.stringify(lesson3)) as Module2Lesson3State
}

/**
 * 仅用于已通过 v3 严格校验的对象：升级到 v4。
 * 只补 lesson4: null 和旧图的 lesson4Context: null，不改旧字段、时间和来源。
 */
export function migrateModule2PortfolioV3ToV4(portfolio: Module2PortfolioV3): Module2PortfolioV4 {
  const imageVersions: ImageVersionV4[] = portfolio.imageVersions.map(version => ({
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
    lesson3Context: version.lesson3Context ? JSON.parse(JSON.stringify(version.lesson3Context)) : null,
    promptConfirmedAt: version.promptConfirmedAt,
    lesson4Context: null,
  }))
  return {
    schemaVersion: 4,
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
    lesson3: cloneLesson3State(portfolio.lesson3),
    lesson4: null,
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

function cloneLesson4State(lesson4: Module2Lesson4State | null): Module2Lesson4State | null {
  if (!lesson4) return null
  return JSON.parse(JSON.stringify(lesson4)) as Module2Lesson4State
}

/**
 * 仅用于已通过 v4 严格校验的对象：升级到 v5。
 * 只补 lesson5: null 和旧图的 lesson5Context: null，不改旧字段、时间、来源和 Check 1。
 */
export function migrateModule2PortfolioV4ToV5(portfolio: Module2PortfolioV4): Module2PortfolioV5 {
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
    lesson3Context: version.lesson3Context ? JSON.parse(JSON.stringify(version.lesson3Context)) : null,
    promptConfirmedAt: version.promptConfirmedAt,
    lesson4Context: version.lesson4Context ? JSON.parse(JSON.stringify(version.lesson4Context)) : null,
    lesson5Context: null,
  }))
  return {
    schemaVersion: 5,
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
    lesson3: cloneLesson3State(portfolio.lesson3),
    lesson4: cloneLesson4State(portfolio.lesson4),
    lesson5: null,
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

/** v5 已通过白名单校验。只映射旧四关，派生进度留给读回入口重算。 */
export function migrateModule2PortfolioV5ToV6(portfolio: Module2PortfolioV5): Module2PortfolioV6 {
  const copy = structuredClone(portfolio)
  if (copy.lesson5?.contentVersion === 1) {
    copy.lesson5.step = mapLegacyLesson5FourStep(copy.lesson5)
    copy.lesson5.contentVersion = 2
  }
  return { ...copy, schemaVersion: 6, lesson6: null }
}

export function migrateModule2PortfolioV3ToCurrent(portfolio: Module2PortfolioV3): Module2Portfolio {
  return migrateModule2PortfolioV5ToV6(migrateModule2PortfolioV4ToV5(migrateModule2PortfolioV3ToV4(portfolio)))
}

export function migrateModule2PortfolioV2ToCurrent(portfolio: Module2PortfolioV2): Module2Portfolio {
  return migrateModule2PortfolioV3ToCurrent(migrateModule2PortfolioV2ToV3(portfolio))
}

export function migrateModule2PortfolioV1ToCurrent(portfolio: Module2PortfolioV1): Module2Portfolio {
  return migrateModule2PortfolioV3ToCurrent(migrateModule2PortfolioV1ToV3(portfolio))
}
