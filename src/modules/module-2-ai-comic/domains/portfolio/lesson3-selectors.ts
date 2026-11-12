/**
 * 文件说明：模块 2 课时 3「画出起和承」的纯比较选择器、门禁 G1—G4 重算与变更差异计算。
 * 职责：直接复用课时 1 与课时 2 选择器读取前课门禁、原作、四句分镜、共同设定和角色参考图；对 G1—G4 按真实字段、引用关系和语义快照重算，绝不相信 lesson3.completed 缓存；同时提供旧图提示词核对判定与前课变更差异查询。不依赖任何 IO、React 或 IndexedDB。
 * 更新触发：课时 3 门禁条件、快照比较口径、旧图提示词补核对规则、外部可读性选项或复核提示派生规则变化时，需要同步更新本文件、lesson3-update.ts 与相关回归测试。
 */

import { computeModule2Lesson1Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
import {
  computeModule2Lesson2Gates,
  normalizeModule2Lesson2Text,
  settingsSnapshotsEqual,
  snapshotModule2Lesson2Settings,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  MODULE2_LESSON3_SLOTS,
  type AssetId,
  type ImageVersion,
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

export function snapshotModule2Lesson3Sentences(portfolio: Module2Portfolio): Lesson3TwoFrameSentences {
  return {
    opening: normalizeModule2Lesson3Text(portfolio.storyboard.frames.opening.sceneSentence),
    development: normalizeModule2Lesson3Text(portfolio.storyboard.frames.development.sceneSentence),
  }
}

export function twoFrameSentencesEqual(left: Lesson3TwoFrameSentences, right: Lesson3TwoFrameSentences): boolean {
  return sameModule2Lesson3Text(left.opening, right.opening)
    && sameModule2Lesson3Text(left.development, right.development)
}

export function referenceSnapshotsEqual(left: Lesson3ReferenceSnapshot, right: Lesson3ReferenceSnapshot): boolean {
  return left.versionId === right.versionId && left.mainAssetId === right.mainAssetId
}

/** 获取当前选定的课时 2 角色参考图版本（必须存在于 imageVersions、槽位正确且资产在库存内）。 */
export function getModule2AvailableReferenceVersion(
  portfolio: Module2Portfolio,
  options: Module2Lesson3GateOptions = {},
): ImageVersion | null {
  const refVersionId = portfolio.selectedVersions["character-reference"]
  if (!refVersionId) return null
  const version = portfolio.imageVersions.find(item => item.id === refVersionId)
  if (!version || version.slot !== "character-reference") return null
  if (!isVersionAssetsInInventoryAndReadable(portfolio, version, options)) return null
  return version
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
 * 构建当前前课（原作、起承两句、共同设定、角色参考图）的语义快照。
 * 若前课尚未提供完整来源、课时 2 状态或可用参考图，返回 null。
 */
export function snapshotModule2Lesson3Context(
  portfolio: Module2Portfolio,
  options: Module2Lesson3GateOptions = {},
): Lesson3ContextSnapshot | null {
  const source = portfolio.sourceSnapshot
  const lesson2 = portfolio.lesson2
  if (!source || !lesson2) return null
  const refVersion = getModule2AvailableReferenceVersion(portfolio, options)
  if (!refVersion) return null
  return {
    sourceSnapshotId: source.id,
    storyTitle: normalizeModule2Lesson3Text(source.storyTitle),
    sentences: snapshotModule2Lesson3Sentences(portfolio),
    settingsSnapshot: snapshotModule2Lesson2Settings(lesson2),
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

/** 判断单格待生成 promptDraft 是否落后于当前描述或共同设定（供 UI 提示可重新整理，不自动覆盖）。 */
export function isModule2Lesson3PromptDraftStale(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
): boolean {
  const lesson3 = portfolio.lesson3
  const lesson2 = portfolio.lesson2
  if (!lesson3 || !lesson2) return false
  const panel = lesson3.panels[slot]
  const basis = panel.promptDraftBasis
  if (!basis) return false
  const currentSentence = normalizeModule2Lesson3Text(portfolio.storyboard.frames[slot].sceneSentence)
  const currentDescription = normalizeModule2Lesson3Text(panel.sceneDescription)
  const currentSettings: Lesson2SettingsSnapshot = snapshotModule2Lesson2Settings(lesson2)
  return !sameModule2Lesson3Text(basis.sceneSentence, currentSentence)
    || !sameModule2Lesson3Text(basis.sceneDescription, currentDescription)
    || !settingsSnapshotsEqual(basis.settingsSnapshot, currentSettings)
}

/**
 * 检查某张图片版本的提示词核对状态：
 * - lesson3-upload：要求版本自身 prompt 非空且 promptConfirmedAt 非空；
 * - 旧图（legacy-v1 / lesson2-upload）：查看 lesson3.versionPromptReviews[version.id]，
 *   仅 status 为 confirmed-existing（且原 prompt 快照与当前原 prompt 一致且非空）或 supplemented（且 actualPromptText 非空）可通过 G3；
 *   unknown 或未核对一律不能通过 G3。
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

/** 单格选图、槽位、可读性、提示词核对及当前语义复核是否全部匹配。 */
export function module2Lesson3PanelSelectionReady(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
  options: Module2Lesson3GateOptions = {},
): boolean {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return false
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

function connectionConfirmationMatches(
  portfolio: Module2Portfolio,
  lesson3: Module2Lesson3State,
  currentContext: Lesson3ContextSnapshot,
): boolean {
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
 * 课时 3 四关门禁重算（绝不信任 lesson3.completed 缓存）：
 * - G1：前课有效 + 参考图可用 + 起承两句非空 + contextConfirmation 与当前原作、起承两句、共同设定、参考图匹配。
 * - G2：G1 + 起承两段 sceneDescription 非空且与各自 descriptionConfirmedValue 匹配。
 * - G3：G2 + selectedVersions.opening/development 属于本档案且 slot 正确、资产可读 + 必要提示词核对通过 + 两格 panelReviews 匹配当前版本与语义快照。
 * - G4：G3 + 非空衔接反思 + 绑定当前两图、两段描述与共同设定上下文的最终确认匹配。
 */
export function computeModule2Lesson3Gates(
  portfolio: Module2Portfolio | null,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3Gates {
  const empty: Module2Lesson3Gates = {
    step1: false,
    step2: false,
    step3: false,
    step4: false,
    completed: false,
  }
  const lesson3 = portfolio?.lesson3
  if (!portfolio || !lesson3) return empty
  if (!isModule2Lesson3PrerequisiteValid(portfolio, options)) return empty

  const currentContext = snapshotModule2Lesson3Context(portfolio, options)
  if (!currentContext || !lesson3.contextConfirmation) return empty

  const step1 = lesson3ContextSnapshotsEqual(lesson3.contextConfirmation, currentContext)
  const step2 = step1
    && module2Lesson3PanelDescriptionConfirmed(lesson3.panels.opening)
    && module2Lesson3PanelDescriptionConfirmed(lesson3.panels.development)
  const step3 = step2
    && module2Lesson3PanelSelectionReady(portfolio, "opening", options)
    && module2Lesson3PanelSelectionReady(portfolio, "development", options)
  const step4 = step3 && connectionConfirmationMatches(portfolio, lesson3, currentContext)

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

/** 计算当前前课内容相对于课时 3 已确认上下文的具体差异，供复核提示展示。 */
export function computeModule2Lesson3UpstreamDiff(
  portfolio: Module2Portfolio,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpstreamDiff {
  const lesson3 = portfolio.lesson3
  const prereqOk = isModule2Lesson3PrerequisiteValid(portfolio, options)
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
  const lesson2 = portfolio.lesson2
  const ref = getModule2AvailableReferenceVersion(portfolio, options)

  const sourceChanged = !source
    || source.id !== confirmed.sourceSnapshotId
    || !sameModule2Lesson3Text(source.storyTitle, confirmed.storyTitle)
  const openingSentenceChanged = !sameModule2Lesson3Text(sentences.opening, confirmed.sentences.opening)
  const developmentSentenceChanged = !sameModule2Lesson3Text(sentences.development, confirmed.sentences.development)
  const settingsChanged = !lesson2
    || !settingsSnapshotsEqual(snapshotModule2Lesson2Settings(lesson2), confirmed.settingsSnapshot)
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
  portfolio: Module2Portfolio,
  lesson3: Module2Lesson3State,
  options: Module2Lesson3GateOptions = {},
): Lesson3ReviewNeeded {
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
  if (slot) {
    return portfolio.imageVersions.filter(version => version.slot === slot).length
  }
  return portfolio.imageVersions.filter(version =>
    (MODULE2_LESSON3_SLOTS as readonly string[]).includes(version.slot),
  ).length
}

/** 构造 promptDraftBasis 快照辅助函数。 */
export function buildModule2Lesson3PromptDraftBasis(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
  sceneDescription: string,
): Lesson3PromptDraftBasis | null {
  if (!portfolio.lesson2) return null
  return {
    sceneSentence: normalizeModule2Lesson3Text(portfolio.storyboard.frames[slot].sceneSentence),
    sceneDescription: normalizeModule2Lesson3Text(sceneDescription),
    settingsSnapshot: snapshotModule2Lesson2Settings(portfolio.lesson2),
  }
}
