/**
 * 文件说明：模块 2 课时 4 的纯读取、候选计数、出图轮次比较和门禁重算。
 * 职责：从根级 selectedVersions 与课时 3 有效设定推导转/合可用参考图；按“同一来源快照 + 可读主图”计数；发现待核对轮次和当前选图的差异；完成前重验角色参考图、四格选图和 Check 1 对比图。不写档案，也不做页面。
 * 更新触发：转/合允许来源、候选计数、轮次漂移、有效角色参考图同源规则、Check 1 或四关门禁变化时，需要同步更新本文件、lesson4-update.ts 与回归测试。
 */

import {
  canonicalizeModule2Hex,
  normalizeModule2Lesson2List,
  normalizeModule2Lesson2Text,
  settingsSnapshotsEqual,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  getModule2Lesson3EffectiveNarrative,
  getModule2Lesson3EffectiveReferenceVersionId,
  getModule2Lesson3EffectiveSettings,
  normalizeModule2Lesson3Text,
  snapshotModule2Lesson3EffectiveSettings,
  type Lesson3EffectiveSharedSettings,
  type Module2Lesson3GateOptions,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import { isLesson5UploadHiddenFromPriorCandidates, projectPortfolioAtLesson4Baseline } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-projection"
import {
  MODULE2_LESSON4_ENDING_SOURCE_ROLES,
  MODULE2_LESSON4_TURN_SOURCE_ROLES,
  createModule2Id,
  type AssetId,
  type ImageVersion,
  type Lesson2PaletteColor,
  type Lesson2SettingsSnapshot,
  type Lesson3VersionChoiceReview,
  type Lesson3VersionPromptReview,
  type Lesson3WorkingSharedSettings,
  type Lesson4Check1,
  type Lesson4ContextSnapshot,
  type Lesson4GenerationRoundBasis,
  type Lesson4PanelReview,
  type Lesson4PanelSemanticSnapshot,
  type Lesson4PanelSlot,
  type Lesson4PanelState,
  type Lesson4ReviewNeeded,
  type Lesson4RoundSource,
  type Lesson4SourcePointer,
  type Lesson4SourceRole,
  type Lesson4TwoFrameSentences,
  type Module2Lesson4State,
  type Module2Lesson4StepId,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

export type Module2Lesson4GateOptions = Module2Lesson3GateOptions

export interface Module2Lesson4Gates {
  step1: boolean
  step2: boolean
  step3: boolean
  step4: boolean
  completed: boolean
}

export interface Lesson4RoundMismatch {
  role: Lesson4SourceRole
  roundVersionId: string
  currentVersionId: string | null
}

export interface Lesson4RoundDrift {
  status: "missing" | "aligned" | "drifted"
  mismatches: Lesson4RoundMismatch[]
  /** 给学生看的短句。没有差异时为 null。 */
  message: string | null
}

export interface Lesson4AssetCheckIssue {
  code: "reference" | "opening" | "development" | "turn" | "ending" | "turn-comparison" | "ending-comparison"
  message: string
}

const SOURCE_LABEL: Record<Lesson4SourceRole, string> = {
  "character-reference": "角色参考图",
  opening: "起",
  development: "承",
  turn: "转",
}

export function lesson4SourceRolesForSlot(slot: Lesson4PanelSlot): readonly Lesson4SourceRole[] {
  return slot === "turn" ? MODULE2_LESSON4_TURN_SOURCE_ROLES : MODULE2_LESSON4_ENDING_SOURCE_ROLES
}

export function isLesson4SourceRoleAllowed(slot: Lesson4PanelSlot, role: string): role is Lesson4SourceRole {
  return (lesson4SourceRolesForSlot(slot) as readonly string[]).includes(role)
}

/** 按出现顺序对附图资产去重。两个来源共用一张图时，这里只剩一个 assetId。 */
export function dedupeLesson4SourceAssetIds(sources: readonly Lesson4SourcePointer[]): AssetId[] {
  const result: AssetId[] = []
  const seen = new Set<AssetId>()
  for (const source of sources) {
    if (seen.has(source.assetId)) continue
    seen.add(source.assetId)
    result.push(source.assetId)
  }
  return result
}

export function sameLesson4AssetIdSet(left: readonly AssetId[], right: readonly AssetId[]): boolean {
  if (left.length !== right.length) return false
  const rightSet = new Set(right)
  if (rightSet.size !== right.length) return false
  return left.every(id => rightSet.has(id)) && new Set(left).size === left.length
}

function sameText(left: string, right: string): boolean {
  return normalizeModule2Lesson3Text(left) === normalizeModule2Lesson3Text(right)
}

function snapshotWorkingSettings(working: Lesson3WorkingSharedSettings): Lesson2SettingsSnapshot {
  const paletteHexes: string[] = []
  for (const color of working.palette) {
    const hex = canonicalizeModule2Hex(color.hex)
    if (!hex || paletteHexes.includes(hex)) continue
    paletteHexes.push(hex)
  }
  return {
    characterLabel: normalizeModule2Lesson2Text(working.characterLabel),
    traits: normalizeModule2Lesson2List(working.traits),
    visualWords: normalizeModule2Lesson2List(working.visualWords),
    paletteHexes,
    referenceStyleId: working.referenceStyleId,
    supportingNote: normalizeModule2Lesson2Text(working.supportingNote),
  }
}

export interface Lesson4NarrativeModificationState {
  modified: boolean
  turnModified: boolean
  endingModified: boolean
}

export type Module2Lesson4VersionPromptVerification =
  | {
      verified: true
      kind: "lesson4-upload"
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

export function getModule2Lesson4UpstreamSentences(portfolio: Module2Portfolio): Lesson4TwoFrameSentences {
  return {
    turn: portfolio.storyboard.frames.turn.sceneSentence,
    ending: portfolio.storyboard.frames.ending.sceneSentence,
  }
}

export function getModule2Lesson4EffectiveSentences(portfolio: Module2Portfolio): Lesson4TwoFrameSentences {
  const working = portfolio.lesson4?.workingNarrative
  if (working) return { turn: working.turn, ending: working.ending }
  return getModule2Lesson4UpstreamSentences(portfolio)
}

export function getModule2Lesson4NarrativeModification(
  portfolio: Module2Portfolio,
): Lesson4NarrativeModificationState {
  const upstream = getModule2Lesson4UpstreamSentences(portfolio)
  const effective = getModule2Lesson4EffectiveSentences(portfolio)
  const turnModified = !sameText(upstream.turn, effective.turn)
  const endingModified = !sameText(upstream.ending, effective.ending)
  return {
    modified: turnModified || endingModified,
    turnModified,
    endingModified,
  }
}

/** 读取课时 4 当前生效的共同设定（优先本课 workingSharedSettings，缺省继承课时 3 有效设定）。 */
export function getModule2Lesson4EffectiveSettings(
  portfolio: Module2Portfolio,
): Lesson3EffectiveSharedSettings | null {
  const working = portfolio.lesson4?.workingSharedSettings
  if (working) {
    return {
      characterLabel: working.characterLabel,
      traits: [...working.traits],
      supportingNote: working.supportingNote,
      visualWords: [...working.visualWords],
      palette: working.palette.map(item => ({ hex: item.hex, label: item.label })),
      referenceStyleId: working.referenceStyleId,
    }
  }
  return getModule2Lesson3EffectiveSettings(portfolio)
}

/** 判断课时 4 当前生效的共同设定是否相比课时 3 有效设定发生了本课微调。 */
export function isModule2Lesson4SettingsModified(portfolio: Module2Portfolio): boolean {
  const working = portfolio.lesson4?.workingSharedSettings
  if (!working) return false
  const lesson3Snap = snapshotModule2Lesson3EffectiveSettings(portfolio)
  if (!lesson3Snap) return true
  return !settingsSnapshotsEqual(snapshotWorkingSettings(working), lesson3Snap)
}

/** 课时 4 工作副本优先，否则沿用课时 3 当时生效的共同设定。 */
export function snapshotModule2Lesson4EffectiveSettings(
  portfolio: Module2Portfolio,
): Lesson2SettingsSnapshot | null {
  const working = portfolio.lesson4?.workingSharedSettings
  if (working) return snapshotWorkingSettings(working)
  return snapshotModule2Lesson3EffectiveSettings(portfolio)
}

function assetReadable(
  portfolio: Module2Portfolio,
  version: ImageVersion,
  options: Module2Lesson4GateOptions,
): boolean {
  if (options.readabilityVerified === false) return false
  const inventory = new Set(portfolio.assetIds)
  const required = [version.mainAssetId, version.originalAssetId, ...version.referenceAssetIds]
  for (const assetId of required) {
    if (!inventory.has(assetId)) return false
  }
  if (options.readableAssetIds) {
    if (!options.readableAssetIds.has(version.mainAssetId)) return false
    if (!options.readableAssetIds.has(version.originalAssetId)) return false
  }
  return true
}

/** 读取课时 4 当前选用的角色参考图版本 ID（优先本课 workingReferenceVersionId，否则继承课时 3 有效参考图 ID）。 */
export function getModule2Lesson4EffectiveReferenceVersionId(portfolio: Module2Portfolio): string | null {
  return portfolio.lesson4?.workingReferenceVersionId
    ?? getModule2Lesson3EffectiveReferenceVersionId(portfolio)
}

/** 判断课时 4 是否更换了不同于课时 3 有效角色参考图的版本。 */
export function isModule2Lesson4ReferenceModified(portfolio: Module2Portfolio): boolean {
  const workingId = portfolio.lesson4?.workingReferenceVersionId ?? null
  if (!workingId) return false
  return workingId !== getModule2Lesson3EffectiveReferenceVersionId(portfolio)
}

/**
 * 课时 4 有效角色参考图。
 * 先看本课 workingReferenceVersionId，否则回退课时 3 的有效参考；版本必须属于当前来源快照。
 */
export function getModule2Lesson4EffectiveReferenceVersion(
  portfolio: Module2Portfolio,
  options: Module2Lesson4GateOptions = {},
): ImageVersion | null {
  const sourceId = portfolio.sourceSnapshot?.id
  if (!sourceId) return null
  const versionId = getModule2Lesson4EffectiveReferenceVersionId(portfolio)
  if (!versionId) return null
  const version = portfolio.imageVersions.find(item => item.id === versionId)
  if (!version || version.slot !== "character-reference") return null
  if (version.sourceSnapshotId !== sourceId) return null
  if (!assetReadable(portfolio, version, options)) return null
  return version
}

function selectedPanelVersion(
  portfolio: Module2Portfolio,
  slot: "opening" | "development" | "turn" | "ending",
  options: Module2Lesson4GateOptions,
): ImageVersion | null {
  const sourceId = portfolio.sourceSnapshot?.id
  const versionId = portfolio.selectedVersions[slot]
  if (!sourceId || !versionId) return null
  const version = portfolio.imageVersions.find(item => item.id === versionId)
  if (!version || version.slot !== slot || version.sourceSnapshotId !== sourceId) return null
  if (!assetReadable(portfolio, version, options)) return null
  return version
}

function sourceSummary(portfolio: Module2Portfolio, role: Lesson4SourceRole): string {
  if (role === "character-reference") {
    const label = snapshotModule2Lesson4EffectiveSettings(portfolio)?.characterLabel ?? ""
    return normalizeModule2Lesson3Text(label) || "角色参考图"
  }
  if (role === "opening" || role === "development") {
    return normalizeModule2Lesson3Text(getModule2Lesson3EffectiveNarrative(portfolio)[role])
  }
  return normalizeModule2Lesson3Text(getModule2Lesson4EffectiveSentences(portfolio).turn)
}

export function listModule2Lesson4AvailableSources(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  options: Module2Lesson4GateOptions = {},
): Lesson4RoundSource[] {
  const sources: Lesson4RoundSource[] = []
  for (const role of lesson4SourceRolesForSlot(slot)) {
    const version = role === "character-reference"
      ? getModule2Lesson4EffectiveReferenceVersion(portfolio, options)
      : selectedPanelVersion(portfolio, role, options)
    if (!version) continue
    sources.push({
      role,
      slot: role,
      versionId: version.id,
      mainAssetId: version.mainAssetId,
      summary: sourceSummary(portfolio, role),
    })
  }
  return sources
}

export function lesson4AvailableSourcesComplete(
  slot: Lesson4PanelSlot,
  sources: readonly Lesson4RoundSource[],
): boolean {
  const roles = new Set(sources.map(source => source.role))
  return lesson4SourceRolesForSlot(slot).every(role => roles.has(role))
}

/** 用当前选图抄一份新的出图依据。参考图不齐时返回 null，调用方不得用残缺列表冒充一轮。 */
export function buildModule2Lesson4GenerationRound(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  now: string,
  options: Module2Lesson4GateOptions = {},
  roundId: string = createModule2Id("m2r4"),
): Lesson4GenerationRoundBasis | null {
  const sourceId = portfolio.sourceSnapshot?.id
  const settings = snapshotModule2Lesson4EffectiveSettings(portfolio)
  const lesson4 = portfolio.lesson4
  if (!sourceId || !settings || !lesson4) return null
  const availableSources = listModule2Lesson4AvailableSources(portfolio, slot, options)
  if (!lesson4AvailableSourcesComplete(slot, availableSources)) return null
  return {
    roundId,
    createdAt: now,
    sourceSnapshotId: sourceId,
    sceneSentence: normalizeModule2Lesson3Text(getModule2Lesson4EffectiveSentences(portfolio)[slot]),
    sceneDescription: normalizeModule2Lesson3Text(lesson4.panels[slot].sceneDescription),
    settingsSnapshot: settings,
    promptDraft: lesson4.panels[slot].promptDraft,
    availableSources,
  }
}

export function pointerFromRoundSource(source: Lesson4RoundSource): Lesson4SourcePointer {
  return {
    role: source.role,
    slot: source.slot,
    versionId: source.versionId,
    assetId: source.mainAssetId,
  }
}

export function lesson4SourcePointerKey(source: Lesson4SourcePointer): string {
  return `${source.role}\n${source.slot}\n${source.versionId}\n${source.assetId}`
}

/**
 * 候选只计当前故事快照下、槽位匹配、主图可读的版本。
 * 两个 versionId 共用同一个 mainAssetId 仍算两版。旧来源快照和不可读主图不计入。
 */
export function getModule2Lesson4CandidateVersions(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  options: Module2Lesson4GateOptions = {},
): ImageVersion[] {
  const sourceId = portfolio.sourceSnapshot?.id
  if (!sourceId) return []
  return portfolio.imageVersions.filter(version => {
    if (version.slot !== slot || version.sourceSnapshotId !== sourceId) return false
    if (isLesson5UploadHiddenFromPriorCandidates(portfolio, version)) return false
    return assetReadable(portfolio, version, options)
  })
}

export function countModule2Lesson4ReadablePanelVersions(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  options: Module2Lesson4GateOptions = {},
): number {
  return getModule2Lesson4CandidateVersions(portfolio, slot, options).length
}

export function inspectModule2Lesson4RoundDrift(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  options: Module2Lesson4GateOptions = {},
): Lesson4RoundDrift {
  const pending = portfolio.lesson4?.panels[slot].pendingGenerationRound ?? null
  if (!pending) return { status: "missing", mismatches: [], message: null }
  const current = new Map(listModule2Lesson4AvailableSources(portfolio, slot, options).map(source => [source.role, source]))
  const mismatches: Lesson4RoundMismatch[] = []
  const sourceId = portfolio.sourceSnapshot?.id ?? null
  if (pending.sourceSnapshotId !== sourceId) {
    for (const source of pending.availableSources) {
      mismatches.push({
        role: source.role,
        roundVersionId: source.versionId,
        currentVersionId: current.get(source.role)?.versionId ?? null,
      })
    }
  } else {
    const seen = new Set<Lesson4SourceRole>()
    for (const source of pending.availableSources) {
      seen.add(source.role)
      const now = current.get(source.role)
      if (!now || now.versionId !== source.versionId || now.mainAssetId !== source.mainAssetId) {
        mismatches.push({
          role: source.role,
          roundVersionId: source.versionId,
          currentVersionId: now?.versionId ?? null,
        })
      }
    }
    for (const role of lesson4SourceRolesForSlot(slot)) {
      if (seen.has(role)) continue
      const now = current.get(role)
      if (now) {
        mismatches.push({ role, roundVersionId: "未记录", currentVersionId: now.versionId })
      }
    }
  }
  if (mismatches.length === 0) return { status: "aligned", mismatches: [], message: null }
  const message = mismatches.map(item => {
    const name = SOURCE_LABEL[item.role]
    const currentLabel = item.currentVersionId ?? "未选"
    return `这一张作画时用的是${name} ${item.roundVersionId}，现在选的是${name} ${currentLabel}`
  }).join("；")
  return { status: "drifted", mismatches, message }
}

export function snapshotModule2Lesson4Context(
  portfolio: Module2Portfolio,
  options: Module2Lesson4GateOptions = {},
): Lesson4ContextSnapshot | null {
  const source = portfolio.sourceSnapshot
  const settings = snapshotModule2Lesson4EffectiveSettings(portfolio)
  const reference = getModule2Lesson4EffectiveReferenceVersion(portfolio, options)
  const opening = selectedPanelVersion(portfolio, "opening", options)
  const development = selectedPanelVersion(portfolio, "development", options)
  if (!source || !settings || !reference || !opening || !development) return null
  const priorNarrative = getModule2Lesson3EffectiveNarrative(portfolio)
  return {
    sourceSnapshotId: source.id,
    storyTitle: normalizeModule2Lesson3Text(source.storyTitle),
    priorPanels: { openingVersionId: opening.id, developmentVersionId: development.id },
    sentences: {
      turn: normalizeModule2Lesson3Text(getModule2Lesson4EffectiveSentences(portfolio).turn),
      ending: normalizeModule2Lesson3Text(getModule2Lesson4EffectiveSentences(portfolio).ending),
    },
    openingSentence: normalizeModule2Lesson3Text(priorNarrative.opening),
    developmentSentence: normalizeModule2Lesson3Text(priorNarrative.development),
    settingsSnapshot: settings,
    referenceVersionId: reference.id,
    referenceAssetId: reference.mainAssetId,
  }
}

function contextEqual(left: Lesson4ContextSnapshot, right: Lesson4ContextSnapshot): boolean {
  return left.sourceSnapshotId === right.sourceSnapshotId
    && sameText(left.storyTitle, right.storyTitle)
    && left.priorPanels.openingVersionId === right.priorPanels.openingVersionId
    && left.priorPanels.developmentVersionId === right.priorPanels.developmentVersionId
    && sameText(left.sentences.turn, right.sentences.turn)
    && sameText(left.sentences.ending, right.sentences.ending)
    && sameText(left.openingSentence, right.openingSentence)
    && sameText(left.developmentSentence, right.developmentSentence)
    && settingsSnapshotsEqual(left.settingsSnapshot, right.settingsSnapshot)
    && left.referenceVersionId === right.referenceVersionId
    && left.referenceAssetId === right.referenceAssetId
}

export function lesson4PanelDescriptionConfirmed(panel: Lesson4PanelState): boolean {
  const description = normalizeModule2Lesson3Text(panel.sceneDescription)
  if (description === "") return false
  if (panel.descriptionConfirmedAt === null || panel.descriptionConfirmedValue === null) return false
  return sameText(description, panel.descriptionConfirmedValue)
}

export function snapshotModule2Lesson4PanelSemantic(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  options: Module2Lesson4GateOptions = {},
): Lesson4PanelSemanticSnapshot | null {
  const lesson4 = portfolio.lesson4
  const sourceId = portfolio.sourceSnapshot?.id
  const settings = snapshotModule2Lesson4EffectiveSettings(portfolio)
  const reference = getModule2Lesson4EffectiveReferenceVersion(portfolio, options)
  if (!lesson4 || !sourceId || !settings || !reference) return null
  const turn = slot === "ending" ? selectedPanelVersion(portfolio, "turn", options) : null
  if (slot === "ending" && !turn) return null
  return {
    sourceSnapshotId: sourceId,
    sceneSentence: normalizeModule2Lesson3Text(getModule2Lesson4EffectiveSentences(portfolio)[slot]),
    sceneDescription: normalizeModule2Lesson3Text(lesson4.panels[slot].sceneDescription),
    settingsSnapshot: settings,
    referenceVersionId: reference.id,
    turnVersionId: turn?.id ?? null,
  }
}

function semanticEqual(left: Lesson4PanelSemanticSnapshot, right: Lesson4PanelSemanticSnapshot): boolean {
  return left.sourceSnapshotId === right.sourceSnapshotId
    && sameText(left.sceneSentence, right.sceneSentence)
    && sameText(left.sceneDescription, right.sceneDescription)
    && settingsSnapshotsEqual(left.settingsSnapshot, right.settingsSnapshot)
    && left.referenceVersionId === right.referenceVersionId
    && left.turnVersionId === right.turnVersionId
}

export function isModule2Lesson4PromptDraftStale(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
): boolean {
  const lesson4 = portfolio.lesson4
  const currentSettings = snapshotModule2Lesson4EffectiveSettings(portfolio)
  if (!lesson4 || !currentSettings) return false
  const panel = lesson4.panels[slot]
  const basis = panel.promptDraftBasis
  if (!basis) return false
  const currentSentence = normalizeModule2Lesson3Text(getModule2Lesson4EffectiveSentences(portfolio)[slot])
  const currentDescription = normalizeModule2Lesson3Text(panel.sceneDescription)
  return !sameText(basis.sceneSentence, currentSentence)
    || !sameText(basis.sceneDescription, currentDescription)
    || !settingsSnapshotsEqual(basis.settingsSnapshot, currentSettings)
}

/**
 * 检查课时 4 某张候选图版本的提示词核对状态：
 * - lesson4-upload：要求版本自身 prompt 非空、promptConfirmedAt 非空、lesson4Context 非空且槽位与来源快照一致；
 * - 旧版本历史图（如 legacy-v1）：查看 lesson4.versionPromptReviews[version.id]，
 *   仅 confirmed-existing（原提示词非空且一致）或 supplemented（补录提示词非空）可通过本格门禁，unknown 或未核对不放行。
 */
export function verifyModule2Lesson4VersionPrompt(
  version: ImageVersion,
  lesson4: Module2Lesson4State,
): Module2Lesson4VersionPromptVerification {
  if (version.recordOrigin === "lesson4-upload") {
    const ok = normalizeModule2Lesson3Text(version.prompt) !== ""
      && version.promptConfirmedAt !== null
      && version.lesson4Context !== null
      && version.lesson4Context.slot === version.slot
      && version.lesson4Context.sourceSnapshotId === version.sourceSnapshotId
    if (!ok || !version.promptConfirmedAt) {
      return { verified: false, reason: "empty-prompt", review: null }
    }
    return {
      verified: true,
      kind: "lesson4-upload",
      actualPrompt: version.prompt,
      confirmedAt: version.promptConfirmedAt,
    }
  }

  const review = lesson4.versionPromptReviews[version.id] ?? null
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
      || !sameText(review.originalPromptSnapshot, version.prompt)
      || !sameText(actual, existing)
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

export function lesson4PanelReviewMatches(
  input: Module2Portfolio,
  slot: Lesson4PanelSlot,
  options: Module2Lesson4GateOptions = {},
): boolean {
  const portfolio = projectPortfolioAtLesson4Baseline(input, options)
  const lesson4 = portfolio.lesson4
  if (!lesson4 || !lesson4PanelDescriptionConfirmed(lesson4.panels[slot])) return false
  const selected = selectedPanelVersion(portfolio, slot, options)
  const expected = snapshotModule2Lesson4PanelSemantic(portfolio, slot, options)
  const review: Lesson4PanelReview | null = lesson4.panelReviews[slot]
  if (!selected || !expected || !review) return false
  if (!verifyModule2Lesson4VersionPrompt(selected, lesson4).verified) return false
  if (review.versionId !== selected.id) return false
  return semanticEqual(review.semanticSnapshot, expected)
}

export function lesson4ChoiceReviewRequired(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  options: Module2Lesson4GateOptions = {},
): boolean {
  return countModule2Lesson4ReadablePanelVersions(portfolio, slot, options) >= 2
}

export function isLesson4ChoiceReviewValid(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  review: Lesson3VersionChoiceReview | null,
  options: Module2Lesson4GateOptions = {},
): boolean {
  if (!lesson4ChoiceReviewRequired(portfolio, slot, options)) return true
  const selectedId = portfolio.selectedVersions[slot]
  if (!review || !selectedId) return false
  if (review.selectedVersionId !== selectedId) return false
  if (review.comparisonVersionId === selectedId) return false
  if (review.adjustmentSummary.trim() === "" || review.choiceReason.trim() === "") return false
  const candidates = getModule2Lesson4CandidateVersions(portfolio, slot, options)
  return candidates.some(version => version.id === review.comparisonVersionId)
}

function check1Matches(
  input: Module2Portfolio,
  lesson4: Module2Lesson4State,
  options: Module2Lesson4GateOptions,
): boolean {
  const portfolio = projectPortfolioAtLesson4Baseline(input, options)
  const check1: Lesson4Check1 = lesson4.check1
  if (normalizeModule2Lesson3Text(check1.text) === "") return false
  if (!check1.confirmedAt || !check1.selectedPanels) return false
  const opening = portfolio.selectedVersions.opening
  const development = portfolio.selectedVersions.development
  const turn = portfolio.selectedVersions.turn
  const ending = portfolio.selectedVersions.ending
  if (!opening || !development || !turn || !ending) return false
  const selected = check1.selectedPanels
  if (
    selected.openingVersionId !== opening
    || selected.developmentVersionId !== development
    || selected.turnVersionId !== turn
    || selected.endingVersionId !== ending
  ) return false
  return isLesson4ChoiceReviewValid(portfolio, "turn", check1.versionChoiceReviews.turn, options)
    && isLesson4ChoiceReviewValid(portfolio, "ending", check1.versionChoiceReviews.ending, options)
}

/**
 * 教师讲解样例（isTeachingSample === true）在内存演示中的前三关上下文基础判定（与课时 3 口径一致）：
 * - 仅用于教师内存演示档案的前三关交互（step1 / step2 / step3）与单格就绪判定；
 * - 学生开启资格 canStartModule2Lesson4 与本课最终完成态 step4 / completed 绝不采用此分支，教学样例永远不能算作学生已完成。
 */
export function hasModule2Lesson4TeachingSampleContextBasis(
  portfolio: Module2Portfolio | null,
  options: Module2Lesson4GateOptions = {},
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
  const frontSentences = getModule2Lesson3EffectiveNarrative(portfolio)
  if (
    normalizeModule2Lesson3Text(frontSentences.opening) === ""
    || normalizeModule2Lesson3Text(frontSentences.development) === ""
  ) {
    return false
  }
  const backSentences = getModule2Lesson4EffectiveSentences(portfolio)
  if (
    normalizeModule2Lesson3Text(backSentences.turn) === ""
    || normalizeModule2Lesson3Text(backSentences.ending) === ""
  ) {
    return false
  }
  const settings = snapshotModule2Lesson4EffectiveSettings(portfolio)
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
  return Boolean(
    getModule2Lesson4EffectiveReferenceVersion(portfolio, options)
    && selectedPanelVersion(portfolio, "opening", options)
    && selectedPanelVersion(portfolio, "development", options),
  )
}

export function computeModule2Lesson4Gates(
  input: Module2Portfolio | null,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson4Gates {
  const portfolio = input ? projectPortfolioAtLesson4Baseline(input, options) : input
  const empty: Module2Lesson4Gates = { step1: false, step2: false, step3: false, step4: false, completed: false }
  const lesson4 = portfolio?.lesson4
  if (!portfolio || !lesson4) return empty
  const studentPrereqOk = Boolean(
    portfolio.lesson1.completed && portfolio.lesson2?.completed && portfolio.lesson3?.completed,
  )
  const teachingContextOk = hasModule2Lesson4TeachingSampleContextBasis(portfolio, options)
  if (!studentPrereqOk && !teachingContextOk) return empty
  const current = snapshotModule2Lesson4Context(portfolio, options)
  if (!current || !lesson4.contextConfirmation) return empty
  const sentences = current.sentences
  if (sentences.turn === "" || sentences.ending === "") return empty
  const step1 = contextEqual(lesson4.contextConfirmation, current)
  const step2 = step1 && lesson4PanelReviewMatches(portfolio, "turn", options)
  const step3 = step2 && lesson4PanelReviewMatches(portfolio, "ending", options)
  const step4 = studentPrereqOk
    && portfolio.sourceSnapshot?.isTeachingSample !== true
    && step3
    && check1Matches(portfolio, lesson4, options)
  return { step1, step2, step3, step4, completed: step4 }
}

/** 已经有课时 4 草稿就可以回来续学，即使前课后来又有改动。 */
export function canResumeModule2Lesson4(portfolio: Module2Portfolio | null): boolean {
  return Boolean(portfolio?.lesson4)
}

export function getModule2Lesson4FurthestStep(
  portfolio: Module2Portfolio | null,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson4StepId {
  const gates = computeModule2Lesson4Gates(portfolio, options)
  if (gates.step3) return 4
  if (gates.step2) return 3
  if (gates.step1) return 2
  return 1
}

export function deriveModule2Lesson4ReviewNeeded(
  input: Module2Portfolio,
  options: Module2Lesson4GateOptions = {},
): Lesson4ReviewNeeded {
  const portfolio = projectPortfolioAtLesson4Baseline(input, options)
  const lesson4 = portfolio.lesson4
  const none: Lesson4ReviewNeeded = {
    source: false,
    priorPanels: false,
    storyboard: false,
    sharedSettings: false,
    turnPanel: false,
    endingPanel: false,
    check1: false,
  }
  if (!lesson4) return none
  const sourceId = portfolio.sourceSnapshot?.id ?? null
  const confirmed = lesson4.contextConfirmation
  const current = snapshotModule2Lesson4Context(portfolio, options)
  const source = lesson4.boundSourceSnapshotId !== sourceId
    || (confirmed !== null && confirmed.sourceSnapshotId !== sourceId)
  const priorPanels = confirmed !== null && (
    !current
    || confirmed.priorPanels.openingVersionId !== current.priorPanels.openingVersionId
    || confirmed.priorPanels.developmentVersionId !== current.priorPanels.developmentVersionId
  )
  const storyboard = confirmed !== null && (
    !current
    || !sameText(confirmed.sentences.turn, current.sentences.turn)
    || !sameText(confirmed.sentences.ending, current.sentences.ending)
    || !sameText(confirmed.openingSentence, current.openingSentence)
    || !sameText(confirmed.developmentSentence, current.developmentSentence)
  )
  const sharedSettings = confirmed !== null && (
    !current
    || !settingsSnapshotsEqual(confirmed.settingsSnapshot, current.settingsSnapshot)
    || confirmed.referenceVersionId !== current.referenceVersionId
    || confirmed.referenceAssetId !== current.referenceAssetId
  )
  const turnSelected = Boolean(portfolio.selectedVersions.turn)
  const endingSelected = Boolean(portfolio.selectedVersions.ending)
  return {
    source,
    priorPanels,
    storyboard,
    sharedSettings,
    turnPanel: turnSelected && !lesson4PanelReviewMatches(portfolio, "turn", options),
    endingPanel: endingSelected && !lesson4PanelReviewMatches(portfolio, "ending", options),
    check1: lesson4.check1.confirmedAt !== null && !check1Matches(portfolio, lesson4, options),
  }
}

export interface Lesson4CriticalAssetReport {
  ok: boolean
  issues: Lesson4AssetCheckIssue[]
}

function pushMissing(
  issues: Lesson4AssetCheckIssue[],
  code: Lesson4AssetCheckIssue["code"],
  label: string,
): void {
  issues.push({ code, message: `暂时读不到${label}，请重新导入学习包或重新上传这张图。` })
}

/**
 * 完成前一次性重验：有效角色参考图、起承转合四张已选主图，以及 Check 1 点名的对比版本都要能读到。
 * 不判断画面好不好，也不改档案。
 */
export function verifyLesson4CriticalAssetsOnce(
  portfolio: Module2Portfolio,
  options: Module2Lesson4GateOptions = {},
): Lesson4CriticalAssetReport {
  const issues: Lesson4AssetCheckIssue[] = []
  if (!getModule2Lesson4EffectiveReferenceVersion(portfolio, options)) {
    pushMissing(issues, "reference", "当前角色参考图")
  }
  const panels: Array<{ slot: "opening" | "development" | "turn" | "ending"; label: string }> = [
    { slot: "opening", label: "第 1 格“起”" },
    { slot: "development", label: "第 2 格“承”" },
    { slot: "turn", label: "第 3 格“转”" },
    { slot: "ending", label: "第 4 格“合”" },
  ]
  for (const panel of panels) {
    if (!selectedPanelVersion(portfolio, panel.slot, options)) pushMissing(issues, panel.slot, panel.label)
  }
  const check1 = portfolio.lesson4?.check1
  for (const slot of ["turn", "ending"] as const) {
    const comparisonId = check1?.versionChoiceReviews[slot]?.comparisonVersionId
    if (!comparisonId) continue
    const version = portfolio.imageVersions.find(item => item.id === comparisonId)
    const sourceId = portfolio.sourceSnapshot?.id
    const readable = Boolean(
      version
      && version.slot === slot
      && sourceId
      && version.sourceSnapshotId === sourceId
      && assetReadable(portfolio, version, options),
    )
    if (!readable) {
      pushMissing(issues, slot === "turn" ? "turn-comparison" : "ending-comparison", `用来对比的${slot === "turn" ? "转" : "合"}`)
    }
  }
  return { ok: issues.length === 0, issues }
}

/** 供设定快照比较时复用色卡形状，避免调用方直接改工作副本。 */
export function cloneLesson4Palette(palette: readonly Lesson2PaletteColor[]): Lesson2PaletteColor[] {
  return palette.map(color => ({ hex: color.hex, label: color.label }))
}
