/**
 * 文件说明：模块 2 课时 3「画出起和承」的纯比较选择器、当前生效设定读取、单格闭环门禁、多版本选择依据门禁、G1—G4 重算与变更差异计算。
 * 职责：统一提供课时 3 当前生效的起/承分镜句、四格共同设定与角色参考图版本选择器（优先读取课时 3 就地微调的工作设定，缺省时沿用课时 1/2 原设定，并提供相比前课原设定的微调留痕判定）；提供单格全流程闭环门禁 computeModule2Lesson3PanelGate、按格多版本对比记录必选判定与有效性校验，并对 G1（明确任务）—G2（完成「起」闭环）—G3（完成「承」闭环）—G4（检查衔接与多版本依据完成）按真实字段、引用关系和语义快照重算，绝不相信 lesson3.completed 缓存；同时提供旧图提示词核对判定与确认快照变更差异查询。不依赖任何 IO、React 或 IndexedDB。
 * 更新触发：课时 3 就地工作设定、单格闭环、按格多版本对比门禁与四关门禁条件、快照比较口径、旧图提示词补核对规则、外部可读性选项或复核提示派生规则变化时，需要同步更新本文件、lesson3-update.ts 与相关回归测试。
 */

import { computeModule2Lesson1Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
import { isLesson5UploadHiddenFromPriorCandidates, projectPortfolioAtLesson4Baseline } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-projection"
import {
  canonicalizeModule2Hex,
  computeModule2Lesson2Gates,
  normalizeModule2Lesson2List,
  normalizeModule2Lesson2Text,
  settingsSnapshotsEqual,
  snapshotModule2Lesson2Settings,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  MODULE2_LESSON3_SLOTS,
  type AssetId,
  type ImageVersion,
  type Lesson2PaletteColor,
  type Lesson2SettingsSnapshot,
  type Lesson3ContextSnapshot,
  type Lesson3PanelReview,
  type Lesson3PanelSemanticSnapshot,
  type Lesson3PanelSlot,
  type Lesson3PanelState,
  type Lesson3PromptDraftBasis,
  type Lesson3ReferenceSnapshot,
  type Lesson3ReviewNeeded,
  type Lesson3TwoFrameSentences,
  type Lesson3VersionPromptReview,
  type Module2Lesson3State,
  type Module2Lesson3StepId,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

export interface Lesson3EffectiveSharedSettings {
  characterLabel: string
  traits: string[]
  supportingNote: string
  visualWords: string[]
  palette: Lesson2PaletteColor[]
  referenceStyleId: string | null
}

export interface Lesson3NarrativeModificationState {
  modified: boolean
  openingModified: boolean
  developmentModified: boolean
}

export interface Module2Lesson3Gates {
  step1: boolean
  step2: boolean
  step3: boolean
  step4: boolean
  completed: boolean
}

/**
 * 外部 IO 层（service / 仓库 / 页面）在已读取真实资产后可传入的可读性验证信息。
 * 领域层不直接读取 IndexedDB 或 Blob：
 * - 未传时仅按档案内引用完整性（assetIds 库存存在）判断；
 * - 传入 readableAssetIds 时，额外要求选定图与参考图的二进制资产位于可读集合中；
 * - 传入 readabilityVerified === false（如读取尚在进行中或失败）时，涉及资产可读性的门禁不放行。
 */
export interface Module2Lesson3GateOptions {
  readableAssetIds?: ReadonlySet<AssetId>
  readabilityVerified?: boolean
}

export interface Module2Lesson3UpstreamDiff {
  sourceChanged: boolean
  openingSentenceChanged: boolean
  developmentSentenceChanged: boolean
  settingsChanged: boolean
  referenceChanged: boolean
  prerequisiteInvalid: boolean
}

export type Module2VersionPromptVerification =
  | {
      verified: true
      kind: "lesson3-upload"
      actualPrompt: string
      confirmedAt: string
    }
  | {
      verified: true
      kind: "confirmed-existing" | "supplemented"
      actualPrompt: string
      reviewedAt: string
      originalPromptSnapshot: string
      note: string
    }
  | {
      verified: false
      reason: "missing-review" | "unknown" | "empty-prompt"
      review: Lesson3VersionPromptReview | null
    }

/** 比较用文本规范化：复用课时 2 的 NFC + trim，保留编辑框原始文本不动。 */
export function normalizeModule2Lesson3Text(value: string): string {
  return normalizeModule2Lesson2Text(value)
}

export function sameModule2Lesson3Text(left: string, right: string): boolean {
  return normalizeModule2Lesson3Text(left) === normalizeModule2Lesson3Text(right)
}

/** 读取课时 1 原分镜中的起、承两句（未经课时 3 微调的原始值）。 */
export function getModule2Lesson3UpstreamNarrative(portfolio: Module2Portfolio): Lesson3TwoFrameSentences {
  return {
    opening: portfolio.storyboard.frames.opening.sceneSentence,
    development: portfolio.storyboard.frames.development.sceneSentence,
  }
}

/** 读取课时 3 当前生效的起、承两句分镜（若在本课就地微调过则优先取 workingNarrative，否则沿用课时 1 原句）。 */
export function getModule2Lesson3EffectiveNarrative(portfolio: Module2Portfolio): Lesson3TwoFrameSentences {
  const working = portfolio.lesson3?.workingNarrative
  if (working) {
    return {
      opening: working.opening,
      development: working.development,
    }
  }
  return getModule2Lesson3UpstreamNarrative(portfolio)
}

/** 判断课时 3 当前生效的起、承分镜句是否相比课时 1 原句发生过本课微调（供留痕徽章与对照展示）。 */
export function getModule2Lesson3NarrativeModification(
  portfolio: Module2Portfolio,
): Lesson3NarrativeModificationState {
  const upstream = getModule2Lesson3UpstreamNarrative(portfolio)
  const effective = getModule2Lesson3EffectiveNarrative(portfolio)
  const openingModified = !sameModule2Lesson3Text(upstream.opening, effective.opening)
  const developmentModified = !sameModule2Lesson3Text(upstream.development, effective.development)
  return {
    modified: openingModified || developmentModified,
    openingModified,
    developmentModified,
  }
}

export function snapshotModule2Lesson3Sentences(portfolio: Module2Portfolio): Lesson3TwoFrameSentences {
  const effective = getModule2Lesson3EffectiveNarrative(portfolio)
  return {
    opening: normalizeModule2Lesson3Text(effective.opening),
    development: normalizeModule2Lesson3Text(effective.development),
  }
}

export function twoFrameSentencesEqual(left: Lesson3TwoFrameSentences, right: Lesson3TwoFrameSentences): boolean {
  return sameModule2Lesson3Text(left.opening, right.opening)
    && sameModule2Lesson3Text(left.development, right.development)
}

function canonicalEffectivePaletteHexes(palette: readonly Lesson2PaletteColor[]): string[] {
  const result: string[] = []
  for (const color of palette) {
    const hex = canonicalizeModule2Hex(color.hex)
    if (!hex || result.includes(hex)) continue
    result.push(hex)
  }
  return result
}

/** 读取课时 3 当前生效的四格共同设定（优先读取 lesson3.workingSharedSettings，否则沿用课时 2 共同设定）。 */
export function getModule2Lesson3EffectiveSettings(
  portfolio: Module2Portfolio,
): Lesson3EffectiveSharedSettings | null {
  const working = portfolio.lesson3?.workingSharedSettings
  if (working) {
    return {
      characterLabel: working.characterLabel,
      traits: [...working.traits],
      supportingNote: working.supportingNote,
      visualWords: [...working.visualWords],
      palette: working.palette.map(item => ({ ...item })),
      referenceStyleId: working.referenceStyleId,
    }
  }
  const lesson2 = portfolio.lesson2
  if (!lesson2) return null
  return {
    characterLabel: lesson2.character.label,
    traits: [...lesson2.character.traits],
    supportingNote: lesson2.character.supportingNote,
    visualWords: [...lesson2.appearance.words],
    palette: lesson2.appearance.palette.map(item => ({ ...item })),
    referenceStyleId: lesson2.appearance.referenceStyleId,
  }
}

/** 将课时 3 当前生效的四格共同设定收敛为稳定语义快照。 */
export function snapshotModule2Lesson3EffectiveSettings(
  portfolio: Module2Portfolio,
): Lesson2SettingsSnapshot | null {
  const effective = getModule2Lesson3EffectiveSettings(portfolio)
  if (!effective) return null
  return {
    characterLabel: normalizeModule2Lesson2Text(effective.characterLabel),
    traits: normalizeModule2Lesson2List(effective.traits),
    visualWords: normalizeModule2Lesson2List(effective.visualWords),
    paletteHexes: canonicalEffectivePaletteHexes(effective.palette),
    referenceStyleId: effective.referenceStyleId,
    supportingNote: normalizeModule2Lesson2Text(effective.supportingNote),
  }
}

/** 判断课时 3 当前生效的四格共同设定相比课时 2 初始设定是否在本课做过微调。 */
export function isModule2Lesson3SettingsModified(portfolio: Module2Portfolio): boolean {
  const lesson2 = portfolio.lesson2
  const working = portfolio.lesson3?.workingSharedSettings
  if (!lesson2 || !working) return false
  const effectiveSnap = snapshotModule2Lesson3EffectiveSettings(portfolio)
  const upstreamSnap = snapshotModule2Lesson2Settings(lesson2)
  if (!effectiveSnap) return false
  if (!settingsSnapshotsEqual(effectiveSnap, upstreamSnap)) return true
  if (working.palette.length !== lesson2.appearance.palette.length) return true
  return working.palette.some((color, index) => {
    const upstreamColor = lesson2.appearance.palette[index]
    return !upstreamColor || normalizeModule2Lesson2Text(color.label) !== normalizeModule2Lesson2Text(upstreamColor.label)
  })
}

export function referenceSnapshotsEqual(left: Lesson3ReferenceSnapshot, right: Lesson3ReferenceSnapshot): boolean {
  return left.versionId === right.versionId && left.mainAssetId === right.mainAssetId
}

/** 读取课时 3 当前生效的角色参考图版本 ID（优先取 lesson3.workingReferenceVersionId，否则继承课时 2 选定参考图）。 */
export function getModule2Lesson3EffectiveReferenceVersionId(portfolio: Module2Portfolio): string | null {
  return portfolio.lesson3?.workingReferenceVersionId
    ?? portfolio.selectedVersions["character-reference"]
    ?? null
}

/** 判断课时 3 当前采用的角色参考图是否相比课时 2 原选参考图在本课做过更换。 */
export function isModule2Lesson3ReferenceModified(portfolio: Module2Portfolio): boolean {
  const workingId = portfolio.lesson3?.workingReferenceVersionId ?? null
  if (!workingId) return false
  const upstreamId = portfolio.selectedVersions["character-reference"] ?? null
  return workingId !== upstreamId
}

/** 获取课时 3 当前生效且可用的角色参考图版本（必须存在于 imageVersions、槽位正确且资产在库存内可读）。 */
export function getModule2Lesson3EffectiveReferenceVersion(
  portfolio: Module2Portfolio,
  options: Module2Lesson3GateOptions = {},
): ImageVersion | null {
  const refVersionId = getModule2Lesson3EffectiveReferenceVersionId(portfolio)
  if (!refVersionId) return null
  const version = portfolio.imageVersions.find(item => item.id === refVersionId)
  if (!version || version.slot !== "character-reference") return null
  if (!isVersionAssetsInInventoryAndReadable(portfolio, version, options)) return null
  return version
}

/** 兼容别名：统一返回课时 3 当前生效且可用的角色参考图版本。 */
export function getModule2AvailableReferenceVersion(
  portfolio: Module2Portfolio,
  options: Module2Lesson3GateOptions = {},
): ImageVersion | null {
  return getModule2Lesson3EffectiveReferenceVersion(portfolio, options)
}

function isVersionAssetsInInventoryAndReadable(
  portfolio: Module2Portfolio,
  version: ImageVersion,
  options: Module2Lesson3GateOptions,
): boolean {
  if (options.readabilityVerified === false) return false
  const inventory = new Set(portfolio.assetIds)
  const required = [version.mainAssetId, version.originalAssetId, ...version.referenceAssetIds]
  for (const assetId of required) {
    if (!inventory.has(assetId)) return false
  }
  if (options.readableAssetIds) {
    if (!options.readableAssetIds.has(version.mainAssetId) || !options.readableAssetIds.has(version.originalAssetId)) {
      return false
    }
  }
  return true
}

/**
 * 构建课时 3 当前生效上下文（原作、起承两句、共同设定、角色参考图）的语义快照。
 * 若前课尚未提供完整来源、共同设定或可用参考图，返回 null。
 */
export function snapshotModule2Lesson3Context(
  portfolio: Module2Portfolio,
  options: Module2Lesson3GateOptions = {},
): Lesson3ContextSnapshot | null {
  const source = portfolio.sourceSnapshot
  const settingsSnapshot = snapshotModule2Lesson3EffectiveSettings(portfolio)
  if (!source || !settingsSnapshot) return null
  const refVersion = getModule2Lesson3EffectiveReferenceVersion(portfolio, options)
  if (!refVersion) return null
  return {
    sourceSnapshotId: source.id,
    storyTitle: normalizeModule2Lesson3Text(source.storyTitle),
    sentences: snapshotModule2Lesson3Sentences(portfolio),
    settingsSnapshot,
    referenceSnapshot: {
      versionId: refVersion.id,
      mainAssetId: refVersion.mainAssetId,
    },
  }
}

export function lesson3ContextSnapshotsEqual(left: Lesson3ContextSnapshot, right: Lesson3ContextSnapshot): boolean {
  return left.sourceSnapshotId === right.sourceSnapshotId
    && sameModule2Lesson3Text(left.storyTitle, right.storyTitle)
    && twoFrameSentencesEqual(left.sentences, right.sentences)
    && settingsSnapshotsEqual(left.settingsSnapshot, right.settingsSnapshot)
    && referenceSnapshotsEqual(left.referenceSnapshot, right.referenceSnapshot)
}

/** 前课是否真实有效（复用课时 1 与课时 2 的真实门禁，不复制第二套前课规则）。 */
export function isModule2Lesson3PrerequisiteValid(
  portfolio: Module2Portfolio | null,
  options: Module2Lesson3GateOptions = {},
): boolean {
  if (!portfolio) return false
  if (!computeModule2Lesson1Gates(portfolio).completed) return false
  if (!computeModule2Lesson2Gates(portfolio).completed) return false
  const sentences = snapshotModule2Lesson3Sentences(portfolio)
  if (sentences.opening === "" || sentences.development === "") return false
  return getModule2AvailableReferenceVersion(portfolio, options) !== null
}

/**
 * 教师讲解样例（isTeachingSample === true）在内存演示中的前三关上下文基础判定（与 lesson2-selectors 口径一致）：
 * - 仅用于教师内存演示档案的前三关交互（step1 / step2 / step3）及差异比较；
 * - 学生开启资格 canStartModule2Lesson3 与本课最终完成态 step4 / completed 绝不采用此分支，教学样例永远不能算作学生已完成。
 */
export function hasModule2Lesson3TeachingSampleContextBasis(
  portfolio: Module2Portfolio | null,
  options: Module2Lesson3GateOptions = {},
): boolean {
  const source = portfolio?.sourceSnapshot
  if (!portfolio || !source || source.isTeachingSample !== true) return false
  if (normalizeModule2Lesson3Text(source.storyTitle) === "") return false
  if (
    normalizeModule2Lesson3Text(source.parts.opening) === ""
    || normalizeModule2Lesson3Text(source.parts.development) === ""
    || normalizeModule2Lesson3Text(source.parts.turn) === ""
    || normalizeModule2Lesson3Text(source.parts.ending) === ""
  ) {
    return false
  }
  const sentences = snapshotModule2Lesson3Sentences(portfolio)
  if (sentences.opening === "" || sentences.development === "") return false
  const settings = snapshotModule2Lesson3EffectiveSettings(portfolio)
  if (
    !settings
    || settings.characterLabel === ""
    || settings.traits.length < 3
    || settings.traits.length > 5
    || settings.visualWords.length < 2
    || settings.visualWords.length > 3
    || settings.paletteHexes.length < 3
    || settings.paletteHexes.length > 5
  ) {
    return false
  }
  return getModule2AvailableReferenceVersion(portfolio, options) !== null
}

/** 首次为学生开启课时 3：要求前课（课时 1 与课时 2）真实完成且尚未建立 lesson3。 */
export function canStartModule2Lesson3(
  portfolio: Module2Portfolio | null,
  options: Module2Lesson3GateOptions = {},
): boolean {
  if (!portfolio || portfolio.lesson3 !== null) return false
  return isModule2Lesson3PrerequisiteValid(portfolio, options)
}

/** 已存在 lesson3 状态即可回来查看与复核，前课改动不会把已有草稿锁死在门外。 */
export function canResumeModule2Lesson3(portfolio: Module2Portfolio | null): boolean {
  return Boolean(portfolio?.lesson3)
}

/** 单格画面描述是否非空且与已确认值语义一致。 */
export function module2Lesson3PanelDescriptionConfirmed(panel: Lesson3PanelState): boolean {
  const desc = normalizeModule2Lesson3Text(panel.sceneDescription)
  if (desc === "") return false
  if (panel.descriptionConfirmedAt === null || panel.descriptionConfirmedValue === null) return false
  return sameModule2Lesson3Text(desc, panel.descriptionConfirmedValue)
}

/** 判断单格待生成 promptDraft 是否落后于当前生效分镜句、画面描述或共同设定（供 UI 提示可重新整理，不自动覆盖）。 */
export function isModule2Lesson3PromptDraftStale(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
): boolean {
  const lesson3 = portfolio.lesson3
  const currentSettings = snapshotModule2Lesson3EffectiveSettings(portfolio)
  if (!lesson3 || !currentSettings) return false
  const panel = lesson3.panels[slot]
  const basis = panel.promptDraftBasis
  if (!basis) return false
  const currentSentence = snapshotModule2Lesson3Sentences(portfolio)[slot]
  const currentDescription = normalizeModule2Lesson3Text(panel.sceneDescription)
  return !sameModule2Lesson3Text(basis.sceneSentence, currentSentence)
    || !sameModule2Lesson3Text(basis.sceneDescription, currentDescription)
    || !settingsSnapshotsEqual(basis.settingsSnapshot, currentSettings)
}

/**
 * 检查某张图片版本的提示词核对状态：
 * - lesson3-upload：要求版本自身 prompt 非空且 promptConfirmedAt 非空；
 * - 旧图（legacy-v1 / lesson2-upload）：查看 lesson3.versionPromptReviews[version.id]，
 *   仅 status 为 confirmed-existing（且原 prompt 快照与当前原 prompt 一致且非空）或 supplemented（且 actualPromptText 非空）可通过单格闭环门禁；
 *   unknown 或未核对一律不能通过单格闭环门禁。
 */
export function verifyModule2Lesson3VersionPrompt(
  version: ImageVersion,
  lesson3: Module2Lesson3State,
): Module2VersionPromptVerification {
  if (version.recordOrigin === "lesson3-upload") {
    const actualPrompt = normalizeModule2Lesson3Text(version.prompt)
    if (actualPrompt === "" || !version.promptConfirmedAt) {
      return { verified: false, reason: "empty-prompt", review: null }
    }
    return {
      verified: true,
      kind: "lesson3-upload",
      actualPrompt: version.prompt,
      confirmedAt: version.promptConfirmedAt,
    }
  }

  const review = lesson3.versionPromptReviews[version.id] ?? null
  if (!review) {
    return { verified: false, reason: "missing-review", review: null }
  }
  if (review.status === "unknown") {
    return { verified: false, reason: "unknown", review }
  }
  if (review.status === "confirmed-existing") {
    const existing = normalizeModule2Lesson3Text(version.prompt)
    const actual = review.actualPromptText !== null ? normalizeModule2Lesson3Text(review.actualPromptText) : ""
    if (
      existing === ""
      || actual === ""
      || !sameModule2Lesson3Text(review.originalPromptSnapshot, version.prompt)
      || !sameModule2Lesson3Text(actual, existing)
    ) {
      return { verified: false, reason: "empty-prompt", review }
    }
    return {
      verified: true,
      kind: "confirmed-existing",
      actualPrompt: version.prompt,
      reviewedAt: review.reviewedAt,
      originalPromptSnapshot: review.originalPromptSnapshot,
      note: review.note,
    }
  }

  // supplemented
  const supplementedText = review.actualPromptText !== null ? normalizeModule2Lesson3Text(review.actualPromptText) : ""
  if (supplementedText === "" || review.actualPromptText === null) {
    return { verified: false, reason: "empty-prompt", review }
  }
  return {
    verified: true,
    kind: "supplemented",
    actualPrompt: review.actualPromptText,
    reviewedAt: review.reviewedAt,
    originalPromptSnapshot: review.originalPromptSnapshot,
    note: review.note,
  }
}

export function snapshotModule2Lesson3PanelSemantic(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
  options: Module2Lesson3GateOptions = {},
): Lesson3PanelSemanticSnapshot | null {
  const currentContext = snapshotModule2Lesson3Context(portfolio, options)
  const lesson3 = portfolio.lesson3
  if (!currentContext || !lesson3) return null
  return {
    sourceSnapshotId: currentContext.sourceSnapshotId,
    sceneSentence: currentContext.sentences[slot],
    sceneDescription: normalizeModule2Lesson3Text(lesson3.panels[slot].sceneDescription),
    settingsSnapshot: currentContext.settingsSnapshot,
    referenceSnapshot: currentContext.referenceSnapshot,
  }
}

export function lesson3PanelSemanticSnapshotsEqual(
  left: Lesson3PanelSemanticSnapshot,
  right: Lesson3PanelSemanticSnapshot,
): boolean {
  return left.sourceSnapshotId === right.sourceSnapshotId
    && sameModule2Lesson3Text(left.sceneSentence, right.sceneSentence)
    && sameModule2Lesson3Text(left.sceneDescription, right.sceneDescription)
    && settingsSnapshotsEqual(left.settingsSnapshot, right.settingsSnapshot)
    && referenceSnapshotsEqual(left.referenceSnapshot, right.referenceSnapshot)
}

/**
 * 单格全流程闭环门禁检查（用于 G2「起」与 G3「承」）：
 * a) 该格 sceneDescription 非空，且与 descriptionConfirmedValue 语义一致；
 * b) selectedVersions[slot] 非空，存在于 imageVersions 且 slot 匹配，且库存与外部可读性检查通过；
 * c) 该选定版本的提示词核对已就绪（lesson3-upload 带确认时间，或旧图为 confirmed-existing / supplemented 且有效文本非空）；
 * d) panelReviews[slot] 与当前选定 versionId、当前该格描述及当前课时 3 生效共同设定语义快照完全匹配。
 */
export function computeModule2Lesson3PanelGate(
  input: Module2Portfolio | null,
  slot: Lesson3PanelSlot,
  options: Module2Lesson3GateOptions = {},
): boolean {
  const portfolio = input ? projectPortfolioAtLesson4Baseline(input, options) : input
  const lesson3 = portfolio?.lesson3
  if (!portfolio || !lesson3) return false
  if (!module2Lesson3PanelDescriptionConfirmed(lesson3.panels[slot])) return false

  const selectedId = portfolio.selectedVersions[slot]
  if (!selectedId) return false
  const version = portfolio.imageVersions.find(item => item.id === selectedId)
  if (!version || version.slot !== slot) return false
  if (!isVersionAssetsInInventoryAndReadable(portfolio, version, options)) return false

  const promptCheck = verifyModule2Lesson3VersionPrompt(version, lesson3)
  if (!promptCheck.verified) return false

  const expectedSemantic = snapshotModule2Lesson3PanelSemantic(portfolio, slot, options)
  const review: Lesson3PanelReview | null = lesson3.panelReviews[slot]
  if (!expectedSemantic || !review) return false
  if (review.versionId !== version.id) return false
  return lesson3PanelSemanticSnapshotsEqual(review.semanticSnapshot, expectedSemantic)
}

/** 单格描述确认、选图、槽位、可读性、提示词核对及当前语义复核是否全部匹配（委托 computeModule2Lesson3PanelGate）。 */
export function module2Lesson3PanelSelectionReady(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
  options: Module2Lesson3GateOptions = {},
): boolean {
  return computeModule2Lesson3PanelGate(portfolio, slot, options)
}

/** 判断指定格是否需要填写多版本选择依据记录（同格版本数 >= 2 时必填，<= 1 免填）。 */
export function doesModule2Lesson3SlotRequireVersionChoiceReview(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
): boolean {
  return countModule2Lesson3PanelVersions(portfolio, slot) >= 2
}

/**
 * 校验指定格的多版本选择依据记录是否有效：
 * - 同格版本数 <= 1：无需填写，直接视为满足；
 * - 同格版本数 >= 2：必须存在非空的 versionChoiceReviews[slot]，且：
 *   1) selectedVersionId === portfolio.selectedVersions[slot]；
 *   2) comparisonVersionId !== selectedVersionId，且 comparisonVersionId 存在于本档案该 slot 的 imageVersions 中；
 *   3) adjustmentSummary.trim() 非空且 choiceReason.trim() 非空。
 */
export function isModule2Lesson3SlotVersionChoiceReviewValid(
  input: Module2Portfolio,
  slot: Lesson3PanelSlot,
): boolean {
  const portfolio = projectPortfolioAtLesson4Baseline(input)
  if (!doesModule2Lesson3SlotRequireVersionChoiceReview(portfolio, slot)) {
    return true
  }
  const lesson3 = portfolio.lesson3
  const selectedId = portfolio.selectedVersions[slot]
  if (!lesson3 || !selectedId) return false

  const review = lesson3.connectionReview.versionChoiceReviews[slot]
  if (!review) return false
  if (review.selectedVersionId !== selectedId) return false
  if (review.comparisonVersionId === review.selectedVersionId) return false

  const comparisonExistsInSlot = portfolio.imageVersions.some(
    version => version.id === review.comparisonVersionId && version.slot === slot,
  )
  if (!comparisonExistsInSlot) return false

  return review.adjustmentSummary.trim().length > 0 && review.choiceReason.trim().length > 0
}

function connectionConfirmationMatches(
  portfolio: Module2Portfolio,
  lesson3: Module2Lesson3State,
  currentContext: Lesson3ContextSnapshot,
): boolean {
  if (!isModule2Lesson3SlotVersionChoiceReviewValid(portfolio, "opening")) return false
  if (!isModule2Lesson3SlotVersionChoiceReviewValid(portfolio, "development")) return false
  const conn = lesson3.connectionReview
  if (normalizeModule2Lesson3Text(conn.text) === "") return false
  if (conn.confirmedAt === null || !conn.selectedPair || !conn.descriptionSnapshot || !conn.contextSnapshot) {
    return false
  }
  const openingId = portfolio.selectedVersions.opening
  const developmentId = portfolio.selectedVersions.development
  if (!openingId || !developmentId) return false
  if (conn.selectedPair.openingVersionId !== openingId || conn.selectedPair.developmentVersionId !== developmentId) {
    return false
  }
  const currentDescriptions: Lesson3TwoFrameSentences = {
    opening: normalizeModule2Lesson3Text(lesson3.panels.opening.sceneDescription),
    development: normalizeModule2Lesson3Text(lesson3.panels.development.sceneDescription),
  }
  if (!twoFrameSentencesEqual(conn.descriptionSnapshot, currentDescriptions)) {
    return false
  }
  return lesson3ContextSnapshotsEqual(conn.contextSnapshot, currentContext)
}

/**
 * 课时 3 四关门禁重算（按格子全流程闭环切分，绝不信任 lesson3.completed 缓存）：
 * - G1（解锁第 2 关「画出第 1 格“起”」）：前课有效 + 本课生效角色参考图可读可用 + 生效起承两句非空 + contextConfirmation 匹配。
 * - G2（完成第 2 关「起」，解锁第 3 关「画出第 2 格“承”」）：G1 通过 + opening 单格闭环门禁通过。
 * - G3（完成第 3 关「承」，解锁第 4 关「检查前后衔接」）：G2 通过 + development 单格闭环门禁通过。
 * - G4（完成本课）：G3 通过 + 两格多版本选择依据满足（单版免填 / 多版有效）+ 非空衔接反思 + 绑定当前两图、两段描述与共同设定上下文的最终确认匹配。
 */
export function computeModule2Lesson3Gates(
  input: Module2Portfolio | null,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3Gates {
  const portfolio = input ? projectPortfolioAtLesson4Baseline(input, options) : input
  const empty: Module2Lesson3Gates = {
    step1: false,
    step2: false,
    step3: false,
    step4: false,
    completed: false,
  }
  const lesson3 = portfolio?.lesson3
  if (!portfolio || !lesson3) return empty
  const studentPrereqOk = isModule2Lesson3PrerequisiteValid(portfolio, options)
  const teachingContextOk = hasModule2Lesson3TeachingSampleContextBasis(portfolio, options)
  if (!studentPrereqOk && !teachingContextOk) return empty

  const currentContext = snapshotModule2Lesson3Context(portfolio, options)
  if (!currentContext || !lesson3.contextConfirmation) return empty

  const step1 = lesson3ContextSnapshotsEqual(lesson3.contextConfirmation, currentContext)
  const step2 = step1 && computeModule2Lesson3PanelGate(portfolio, "opening", options)
  const step3 = step2 && computeModule2Lesson3PanelGate(portfolio, "development", options)
  const step4 = studentPrereqOk
    && portfolio.sourceSnapshot?.isTeachingSample !== true
    && step3
    && connectionConfirmationMatches(portfolio, lesson3, currentContext)

  return {
    step1,
    step2,
    step3,
    step4,
    completed: step4,
  }
}

export function getModule2Lesson3FurthestStep(
  portfolio: Module2Portfolio | null,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3StepId {
  const gates = computeModule2Lesson3Gates(portfolio, options)
  if (gates.step3) return 4
  if (gates.step2) return 3
  if (gates.step1) return 2
  return 1
}

/** 计算当前生效设定内容相对于课时 3 已确认上下文的具体差异，供复核提示展示。 */
export function computeModule2Lesson3UpstreamDiff(
  portfolio: Module2Portfolio,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpstreamDiff {
  const lesson3 = portfolio.lesson3
  const prereqOk = isModule2Lesson3PrerequisiteValid(portfolio, options)
    || hasModule2Lesson3TeachingSampleContextBasis(portfolio, options)
  const confirmed = lesson3?.contextConfirmation
  if (!lesson3 || !confirmed) {
    return {
      sourceChanged: false,
      openingSentenceChanged: false,
      developmentSentenceChanged: false,
      settingsChanged: false,
      referenceChanged: false,
      prerequisiteInvalid: !prereqOk,
    }
  }
  const source = portfolio.sourceSnapshot
  const sentences = snapshotModule2Lesson3Sentences(portfolio)
  const effectiveSettings = snapshotModule2Lesson3EffectiveSettings(portfolio)
  const ref = getModule2Lesson3EffectiveReferenceVersion(portfolio, options)

  const sourceChanged = !source
    || source.id !== confirmed.sourceSnapshotId
    || !sameModule2Lesson3Text(source.storyTitle, confirmed.storyTitle)
  const openingSentenceChanged = !sameModule2Lesson3Text(sentences.opening, confirmed.sentences.opening)
  const developmentSentenceChanged = !sameModule2Lesson3Text(sentences.development, confirmed.sentences.development)
  const settingsChanged = !effectiveSettings
    || !settingsSnapshotsEqual(effectiveSettings, confirmed.settingsSnapshot)
  const referenceChanged = !ref
    || ref.id !== confirmed.referenceSnapshot.versionId
    || ref.mainAssetId !== confirmed.referenceSnapshot.mainAssetId

  return {
    sourceChanged,
    openingSentenceChanged,
    developmentSentenceChanged,
    settingsChanged,
    referenceChanged,
    prerequisiteInvalid: !prereqOk,
  }
}

export function deriveModule2Lesson3ReviewNeeded(
  input: Module2Portfolio,
  lesson3: Module2Lesson3State,
  options: Module2Lesson3GateOptions = {},
): Lesson3ReviewNeeded {
  const portfolio = projectPortfolioAtLesson4Baseline(input, options)
  const diff = computeModule2Lesson3UpstreamDiff(portfolio, options)
  const openingSelected = Boolean(portfolio.selectedVersions.opening)
  const developmentSelected = Boolean(portfolio.selectedVersions.development)

  const openingPanel = !module2Lesson3PanelDescriptionConfirmed(lesson3.panels.opening)
    || (openingSelected && !module2Lesson3PanelSelectionReady(portfolio, "opening", options))
  const developmentPanel = !module2Lesson3PanelDescriptionConfirmed(lesson3.panels.development)
    || (developmentSelected && !module2Lesson3PanelSelectionReady(portfolio, "development", options))

  const currentContext = snapshotModule2Lesson3Context(portfolio, options)
  const connection = lesson3.connectionReview.confirmedAt !== null
    && (!currentContext || !connectionConfirmationMatches(portfolio, lesson3, currentContext))

  return {
    source: diff.sourceChanged,
    storyboard: diff.openingSentenceChanged || diff.developmentSentenceChanged || diff.prerequisiteInvalid,
    sharedSettings: diff.settingsChanged || diff.referenceChanged,
    openingPanel,
    developmentPanel,
    connection,
  }
}

export function countModule2Lesson3PanelVersions(
  portfolio: Module2Portfolio,
  slot?: Lesson3PanelSlot,
): number {
  const visible = (version: ImageVersion) => !isLesson5UploadHiddenFromPriorCandidates(portfolio, version)
  if (slot) {
    return portfolio.imageVersions.filter(version => version.slot === slot && visible(version)).length
  }
  return portfolio.imageVersions.filter(version =>
    (MODULE2_LESSON3_SLOTS as readonly string[]).includes(version.slot) && visible(version),
  ).length
}

/** 构造 promptDraftBasis 快照辅助函数。 */
export function buildModule2Lesson3PromptDraftBasis(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
  sceneDescription: string,
): Lesson3PromptDraftBasis | null {
  const settingsSnapshot = snapshotModule2Lesson3EffectiveSettings(portfolio)
  if (!settingsSnapshot) return null
  return {
    sceneSentence: snapshotModule2Lesson3Sentences(portfolio)[slot],
    sceneDescription: normalizeModule2Lesson3Text(sceneDescription),
    settingsSnapshot,
  }
}
