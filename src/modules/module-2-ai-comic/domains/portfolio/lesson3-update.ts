/**
 * 文件说明：模块 2 课时 3「画出起和承」的初始化、本课工作设定就地微调、单格全流程编辑与确认、按格多版本选择依据更新、失效控制、旧图补核对与派生缓存同步纯函数。
 * 职责：严格实现课时 3 的初始化边界（仅首次初始化一次，刷新/导入/回看不覆盖）、第 1 关就地微调起承分镜句 / 四格共同设定 / 角色参考图（只写入 lesson3 工作设定，绝不反写课时 1 或课时 2 原数据与完成态）、单格画面描述确认（confirmModule2Lesson3PanelDescription，不强迫另一格同时非空）、单格选图与复核、按格多版本选择依据实时更新（updateModule2Lesson3VersionChoiceReview）、G1—G4 确认动作、单格独立失效规则与旧漫画图提示词补核对。
 * 更新触发：课时 3 初始化、第 1 关工作设定微调、单格描述与草稿更新、单格选图与旧图复核、旧图提示词补核对、多版本选择依据或完成确认规则变化时，需要同步更新本文件、lesson3-selectors.ts 与回归测试。
 */

import { syncModule2Lesson4Flags } from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import {
  canonicalizeModule2Hex,
  normalizeModule2Lesson2List,
  normalizeModule2Lesson2Text,
  settingsSnapshotsEqual,
  snapshotModule2Lesson2Settings,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  buildModule2Lesson3PromptDraftBasis,
  canStartModule2Lesson3,
  computeModule2Lesson3Gates,
  computeModule2Lesson3PanelGate,
  deriveModule2Lesson3ReviewNeeded,
  getModule2Lesson3EffectiveNarrative,
  getModule2Lesson3EffectiveReferenceVersionId,
  getModule2Lesson3EffectiveSettings,
  getModule2Lesson3FurthestStep,
  getModule2Lesson3UpstreamNarrative,
  hasModule2Lesson3TeachingSampleContextBasis,
  isModule2Lesson3PrerequisiteValid,
  isModule2Lesson3SlotVersionChoiceReviewValid,
  lesson3ContextSnapshotsEqual,
  lesson3PanelSemanticSnapshotsEqual,
  module2Lesson3PanelDescriptionConfirmed,
  module2Lesson3PanelSelectionReady,
  normalizeModule2Lesson3Text,
  sameModule2Lesson3Text,
  snapshotModule2Lesson3Context,
  snapshotModule2Lesson3EffectiveSettings,
  snapshotModule2Lesson3PanelSemantic,
  twoFrameSentencesEqual,
  verifyModule2Lesson3VersionPrompt,
  type Module2Lesson3GateOptions,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import { MODULE2_FIELD_LIMITS } from "@/modules/module-2-ai-comic/domains/portfolio/validate"
import {
  MODULE2_LESSON3_SLOTS,
  type Lesson2PaletteColor,
  type Lesson3ConnectionReview,
  type Lesson3PanelReview,
  type Lesson3PanelSlot,
  type Lesson3PanelState,
  type Lesson3TwoFrameSentences,
  type Lesson3VersionChoiceReview,
  type Lesson3VersionPromptReview,
  type Lesson3WorkingSharedSettings,
  type Module2Lesson3State,
  type Module2Lesson3StepId,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

const EMBEDDED_BINARY_PATTERN = /^\s*(?:data:|blob:)/i

export interface Module2Lesson3WorkingSharedSettingsInput {
  characterLabel: string
  traits: readonly string[]
  supportingNote?: string
  visualWords: readonly string[]
  palette: readonly Lesson2PaletteColor[]
}

export type Module2Lesson3UpdateResult =
  | { ok: true; portfolio: Module2Portfolio; outcome?: "initialized" | "already-started" }
  | { ok: false; reason: string }

function fail(reason: string): Module2Lesson3UpdateResult {
  return { ok: false, reason }
}

function clearConnectionConfirmation(connectionReview: Lesson3ConnectionReview): Lesson3ConnectionReview {
  if (
    connectionReview.confirmedAt === null
    && connectionReview.selectedPair === null
    && connectionReview.descriptionSnapshot === null
    && connectionReview.contextSnapshot === null
  ) {
    return connectionReview
  }
  return {
    ...connectionReview,
    confirmedAt: null,
    selectedPair: null,
    descriptionSnapshot: null,
    contextSnapshot: null,
  }
}

/**
 * 同步课时 3 的派生缓存（completed、completedAt、step 边界、reviewNeeded）。
 * 读回或前课变更导致的失效会清掉 completed: true 与 completedAt，绝不残留脏完成态。
 */
export function syncModule2Lesson3Flags(
  portfolio: Module2Portfolio,
  options: Module2Lesson3GateOptions & { now?: string; stampCompletedAt?: boolean } = {},
): Module2Portfolio {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return portfolio.lesson4 ? syncModule2Lesson4Flags(portfolio) : portfolio
  const gates = computeModule2Lesson3Gates(portfolio, options)
  const furthest = getModule2Lesson3FurthestStep(portfolio, options)
  const step: Module2Lesson3StepId = lesson3.step > furthest ? furthest : lesson3.step
  const completedAt = gates.completed
    ? (options.stampCompletedAt ? (lesson3.completedAt ?? options.now ?? null) : lesson3.completedAt)
    : null
  const reviewNeeded = deriveModule2Lesson3ReviewNeeded(portfolio, lesson3, options)

  if (
    lesson3.step === step
    && lesson3.completed === gates.completed
    && lesson3.completedAt === completedAt
    && lesson3.reviewNeeded.source === reviewNeeded.source
    && lesson3.reviewNeeded.storyboard === reviewNeeded.storyboard
    && lesson3.reviewNeeded.sharedSettings === reviewNeeded.sharedSettings
    && lesson3.reviewNeeded.openingPanel === reviewNeeded.openingPanel
    && lesson3.reviewNeeded.developmentPanel === reviewNeeded.developmentPanel
    && lesson3.reviewNeeded.connection === reviewNeeded.connection
  ) {
    return portfolio.lesson4 ? syncModule2Lesson4Flags(portfolio) : portfolio
  }

  const updated: Module2Portfolio = {
    ...portfolio,
    lesson3: {
      ...lesson3,
      step,
      completed: gates.completed,
      completedAt,
      reviewNeeded,
    },
  }
  return updated.lesson4 ? syncModule2Lesson4Flags(updated) : updated
}

function commitLesson3(
  portfolio: Module2Portfolio,
  lesson3: Module2Lesson3State,
  options: Module2Lesson3GateOptions & { now?: string; stampCompletedAt?: boolean } = {},
): Module2Portfolio {
  return syncModule2Lesson3Flags({ ...portfolio, lesson3 }, options)
}

function createInitialPanelState(initialSentence: string): Lesson3PanelState {
  return {
    sceneDescription: initialSentence,
    promptDraft: "",
    promptDraftBasis: null,
    descriptionConfirmedAt: null,
    descriptionConfirmedValue: null,
  }
}

export function createInitialModule2Lesson3State(
  portfolio: Module2Portfolio,
  now: string,
): Module2Lesson3State {
  const openingSeed = portfolio.storyboard.frames.opening.sceneSentence
  const developmentSeed = portfolio.storyboard.frames.development.sceneSentence
  const emptyReviewNeeded = {
    source: false,
    storyboard: false,
    sharedSettings: false,
    openingPanel: true,
    developmentPanel: true,
    connection: false,
  }
  return {
    contentVersion: 1,
    startedAt: now,
    step: 1,
    completed: false,
    completedAt: null,
    workingNarrative: null,
    workingSharedSettings: null,
    workingReferenceVersionId: null,
    contextConfirmation: null,
    panels: {
      opening: createInitialPanelState(openingSeed),
      development: createInitialPanelState(developmentSeed),
    },
    panelReviews: {
      opening: null,
      development: null,
    },
    connectionReview: {
      text: "",
      confirmedAt: null,
      selectedPair: null,
      descriptionSnapshot: null,
      contextSnapshot: null,
      versionChoiceReviews: {
        opening: null,
        development: null,
      },
    },
    versionPromptReviews: {},
    reviewNeeded: emptyReviewNeeded,
  }
}

/**
 * 首次进入课时 3 初始化：
 * - 已有 lesson3 时直接返回原对象（already-started），刷新、导入、回看绝不覆盖已有描述、promptDraft、版本与核对记录；
 * - 未开始时要求前课课时 1、课时 2 真实完成且角色参考图可用；
 * - 首次各格 sceneDescription 使用前课对应分镜句起稿，不自动标为已确认。
 */
export function initializeModule2Lesson3(
  portfolio: Module2Portfolio,
  now: string,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  if (portfolio.lesson3) {
    return { ok: true, outcome: "already-started", portfolio }
  }
  if (!canStartModule2Lesson3(portfolio, options)) {
    return fail("请先完成课时 1 和课时 2，并确认角色参考图可用后再开始课时 3。")
  }
  const lesson3 = createInitialModule2Lesson3State(portfolio, now)
  return {
    ok: true,
    outcome: "initialized",
    portfolio: commitLesson3(portfolio, lesson3, options),
  }
}

/* ---------------- 第 1 关：明确两格叙事任务与本课工作设定就地微调 ---------------- */

/**
 * 在课时 3 第 1 关就地修改本课采用的「起」「承」两句分镜：
 * - 只写入 lesson3.workingNarrative，绝不反写 portfolio.storyboard 或清除课时 1 / 课时 2 完成态；
 * - 若两句与课时 1 原句一致，自动收口为 workingNarrative = null；
 * - 若第 2 关对应格尚未手动改写且尚未确认，同步更新该格起稿描述；若已编辑或确认过描述，则完整保留原描述草稿并使对应格描述确认、选图复核与最终衔接确认进入待复核状态。
 */
export function setModule2Lesson3WorkingNarrative(
  portfolio: Module2Portfolio,
  sentences: Lesson3TwoFrameSentences,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return fail("课时 3 还没有开始。")

  const openingRaw = sentences.opening
  const developmentRaw = sentences.development
  if (
    openingRaw.length > MODULE2_FIELD_LIMITS.sceneSentence
    || developmentRaw.length > MODULE2_FIELD_LIMITS.sceneSentence
  ) {
    return fail(`单格分镜句不能超过 ${MODULE2_FIELD_LIMITS.sceneSentence} 个字。`)
  }
  if (EMBEDDED_BINARY_PATTERN.test(openingRaw) || EMBEDDED_BINARY_PATTERN.test(developmentRaw)) {
    return fail("分镜句中不能包含图片数据或临时地址。")
  }
  if (normalizeModule2Lesson3Text(openingRaw) === "" || normalizeModule2Lesson3Text(developmentRaw) === "") {
    return fail("请把“起”和“承”两格的分镜句都填写完整，不能为空。")
  }

  const prevEffective = getModule2Lesson3EffectiveNarrative(portfolio)
  const upstream = getModule2Lesson3UpstreamNarrative(portfolio)
  const openingChanged = !sameModule2Lesson3Text(prevEffective.opening, openingRaw)
  const developmentChanged = !sameModule2Lesson3Text(prevEffective.development, developmentRaw)
  const matchesUpstream = sameModule2Lesson3Text(openingRaw, upstream.opening)
    && sameModule2Lesson3Text(developmentRaw, upstream.development)

  const nextWorkingNarrative: Lesson3TwoFrameSentences | null = matchesUpstream
    ? null
    : { opening: openingRaw, development: developmentRaw }

  if (
    !openingChanged
    && !developmentChanged
    && (
      (nextWorkingNarrative === null && (lesson3.workingNarrative ?? null) === null)
      || (
        nextWorkingNarrative !== null
        && lesson3.workingNarrative != null
        && lesson3.workingNarrative.opening === nextWorkingNarrative.opening
        && lesson3.workingNarrative.development === nextWorkingNarrative.development
      )
    )
  ) {
    return { ok: true, portfolio }
  }

  const nextPanels = { ...lesson3.panels }
  const nextReviews = { ...lesson3.panelReviews }

  if (openingChanged) {
    const prevPanel = nextPanels.opening
    const untouchedSeed = prevPanel.descriptionConfirmedAt === null
      && prevPanel.descriptionConfirmedValue === null
      && sameModule2Lesson3Text(prevPanel.sceneDescription, prevEffective.opening)
    nextPanels.opening = untouchedSeed
      ? { ...prevPanel, sceneDescription: openingRaw }
      : { ...prevPanel, descriptionConfirmedAt: null, descriptionConfirmedValue: null }
    nextReviews.opening = null
  }

  if (developmentChanged) {
    const prevPanel = nextPanels.development
    const untouchedSeed = prevPanel.descriptionConfirmedAt === null
      && prevPanel.descriptionConfirmedValue === null
      && sameModule2Lesson3Text(prevPanel.sceneDescription, prevEffective.development)
    nextPanels.development = untouchedSeed
      ? { ...prevPanel, sceneDescription: developmentRaw }
      : { ...prevPanel, descriptionConfirmedAt: null, descriptionConfirmedValue: null }
    nextReviews.development = null
  }

  const nextLesson3: Module2Lesson3State = {
    ...lesson3,
    workingNarrative: nextWorkingNarrative,
    panels: nextPanels,
    panelReviews: nextReviews,
    connectionReview: (openingChanged || developmentChanged)
      ? clearConnectionConfirmation(lesson3.connectionReview)
      : lesson3.connectionReview,
  }

  return { ok: true, portfolio: commitLesson3(portfolio, nextLesson3, options) }
}

/** 一键恢复课时 1 原起、承分镜句。 */
export function resetModule2Lesson3WorkingNarrative(
  portfolio: Module2Portfolio,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  if (!portfolio.lesson3) return fail("课时 3 还没有开始。")
  return setModule2Lesson3WorkingNarrative(portfolio, getModule2Lesson3UpstreamNarrative(portfolio), options)
}

/**
 * 在课时 3 第 1 关就地微调本课沿用的四格共同设定（角色名称、3—5 条特征、2—3 个视觉词、3—5 个色卡）：
 * - 只写入 lesson3.workingSharedSettings，绝不反写 portfolio.lesson2 或清除课时 2 完成态；
 * - 若语义设定发生变化，保留第 2 关画面描述与全部图片版本，仅使两格选图复核与最终衔接确认进入待复核状态。
 */
export function setModule2Lesson3WorkingSharedSettings(
  portfolio: Module2Portfolio,
  input: Module2Lesson3WorkingSharedSettingsInput,
  now: string,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return fail("课时 3 还没有开始。")

  const rawLabel = input.characterLabel
  if (rawLabel.length > MODULE2_FIELD_LIMITS.characterLabel) {
    return fail(`主要角色名称不能超过 ${MODULE2_FIELD_LIMITS.characterLabel} 个字。`)
  }
  if (EMBEDDED_BINARY_PATTERN.test(rawLabel)) {
    return fail("角色名称中不能包含图片数据或临时地址。")
  }
  const cleanLabel = normalizeModule2Lesson2Text(rawLabel)
  if (cleanLabel === "") {
    return fail("请填写主要角色名称。")
  }

  for (const trait of input.traits) {
    if (trait.length > MODULE2_FIELD_LIMITS.trait) {
      return fail(`单条外观特征不能超过 ${MODULE2_FIELD_LIMITS.trait} 个字。`)
    }
    if (EMBEDDED_BINARY_PATTERN.test(trait)) {
      return fail("外观特征中不能包含图片数据或临时地址。")
    }
  }
  const normalizedTraits = normalizeModule2Lesson2List(input.traits)
  if (normalizedTraits.length < 3 || normalizedTraits.length > 5) {
    return fail("请填写 3—5 条非空且不重复的稳定外观特征。")
  }

  const prevEffective = getModule2Lesson3EffectiveSettings(portfolio)
  const rawSupporting = input.supportingNote ?? prevEffective?.supportingNote ?? ""
  if (rawSupporting.length > MODULE2_FIELD_LIMITS.supportingNote) {
    return fail(`配角区分说明不能超过 ${MODULE2_FIELD_LIMITS.supportingNote} 个字。`)
  }
  if (EMBEDDED_BINARY_PATTERN.test(rawSupporting)) {
    return fail("配角说明中不能包含图片数据或临时地址。")
  }

  for (const word of input.visualWords) {
    if (word.length > MODULE2_FIELD_LIMITS.visualWord) {
      return fail(`单个视觉方向词不能超过 ${MODULE2_FIELD_LIMITS.visualWord} 个字。`)
    }
    if (EMBEDDED_BINARY_PATTERN.test(word)) {
      return fail("视觉方向词中不能包含图片数据或临时地址。")
    }
  }
  const normalizedWords = normalizeModule2Lesson2List(input.visualWords)
  if (normalizedWords.length < 2 || normalizedWords.length > 3) {
    return fail("请保留 2—3 个非空且不重复的视觉方向词。")
  }

  if (input.palette.length < 3 || input.palette.length > 5) {
    return fail("请配置 3—5 个整体配色色卡。")
  }
  const normalizedPalette: Lesson2PaletteColor[] = []
  const seenHexes = new Set<string>()
  for (let i = 0; i < input.palette.length; i += 1) {
    const item = input.palette[i]!
    const hex = canonicalizeModule2Hex(item.hex)
    if (!hex) {
      return fail(`第 ${i + 1} 个颜色代码格式不正确，请使用 #RRGGBB 格式（例如 #3B82F6）。`)
    }
    if (seenHexes.has(hex)) {
      return fail(`第 ${i + 1} 个颜色代码（${hex}）与前面的颜色重复，请换用不同的颜色。`)
    }
    if (item.label.length > MODULE2_FIELD_LIMITS.colorLabel) {
      return fail(`第 ${i + 1} 个颜色名称不能超过 ${MODULE2_FIELD_LIMITS.colorLabel} 个字。`)
    }
    if (EMBEDDED_BINARY_PATTERN.test(item.label)) {
      return fail("颜色名称中不能包含图片数据或临时地址。")
    }
    seenHexes.add(hex)
    normalizedPalette.push({ hex, label: item.label.trim() })
  }

  const prevSnap = snapshotModule2Lesson3EffectiveSettings(portfolio)
  const candidateWorking: Lesson3WorkingSharedSettings = {
    characterLabel: cleanLabel,
    traits: normalizedTraits,
    supportingNote: rawSupporting.trim(),
    visualWords: normalizedWords,
    palette: normalizedPalette,
    referenceStyleId: prevEffective?.referenceStyleId ?? portfolio.lesson2?.appearance.referenceStyleId ?? null,
    updatedAt: now,
  }

  const tempPortfolio: Module2Portfolio = {
    ...portfolio,
    lesson3: { ...lesson3, workingSharedSettings: candidateWorking },
  }
  const nextSnap = snapshotModule2Lesson3EffectiveSettings(tempPortfolio)!
  const semanticChanged = !prevSnap || !settingsSnapshotsEqual(prevSnap, nextSnap)

  const matchesLesson2Exactly = Boolean(
    portfolio.lesson2
    && settingsSnapshotsEqual(nextSnap, snapshotModule2Lesson2Settings(portfolio.lesson2))
    && normalizedPalette.length === portfolio.lesson2.appearance.palette.length
    && normalizedPalette.every((color, idx) => {
      const up = portfolio.lesson2!.appearance.palette[idx]
      return Boolean(up && normalizeModule2Lesson2Text(color.label) === normalizeModule2Lesson2Text(up.label))
    }),
  )

  const nextLesson3: Module2Lesson3State = {
    ...lesson3,
    workingSharedSettings: matchesLesson2Exactly ? null : candidateWorking,
    panelReviews: semanticChanged
      ? { opening: null, development: null }
      : lesson3.panelReviews,
    connectionReview: semanticChanged
      ? clearConnectionConfirmation(lesson3.connectionReview)
      : lesson3.connectionReview,
  }

  return { ok: true, portfolio: commitLesson3(portfolio, nextLesson3, options) }
}

/** 一键恢复课时 2 原四格共同设定。 */
export function resetModule2Lesson3WorkingSharedSettings(
  portfolio: Module2Portfolio,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  const lesson2 = portfolio.lesson2
  if (!lesson3) return fail("课时 3 还没有开始。")
  if (!lesson2) return fail("未找到课时 2 的原始共同设定。")
  if (!lesson3.workingSharedSettings) return { ok: true, portfolio }

  const prevSnap = snapshotModule2Lesson3EffectiveSettings(portfolio)
  const upstreamSnap = snapshotModule2Lesson2Settings(lesson2)
  const semanticChanged = !prevSnap || !settingsSnapshotsEqual(prevSnap, upstreamSnap)

  const nextLesson3: Module2Lesson3State = {
    ...lesson3,
    workingSharedSettings: null,
    panelReviews: semanticChanged
      ? { opening: null, development: null }
      : lesson3.panelReviews,
    connectionReview: semanticChanged
      ? clearConnectionConfirmation(lesson3.connectionReview)
      : lesson3.connectionReview,
  }
  return { ok: true, portfolio: commitLesson3(portfolio, nextLesson3, options) }
}

/**
 * 在课时 3 第 1 关切换或选用本课使用的角色参考图版本：
 * - 只写入 lesson3.workingReferenceVersionId，绝不反写 selectedVersions["character-reference"] 或破坏课时 2 完成态；
 * - 若选回课时 2 原选参考图版本，自动收口为 workingReferenceVersionId = null；
 * - 更换参考图后保留描述确认与全部图片版本，使两格选图复核与最终衔接确认进入待复核状态。
 */
export function selectModule2Lesson3ReferenceVersion(
  portfolio: Module2Portfolio,
  versionId: string,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return fail("课时 3 还没有开始。")
  const targetVersion = portfolio.imageVersions.find(item => item.id === versionId)
  if (!targetVersion || targetVersion.slot !== "character-reference") {
    return fail("请选择有效的角色参考图版本。")
  }

  const prevRefId = getModule2Lesson3EffectiveReferenceVersionId(portfolio)
  const upstreamRefId = portfolio.selectedVersions["character-reference"] ?? null
  const nextWorkingRefId = versionId === upstreamRefId ? null : versionId

  if (prevRefId === versionId && (lesson3.workingReferenceVersionId ?? null) === nextWorkingRefId) {
    return { ok: true, portfolio }
  }

  const changed = prevRefId !== versionId
  const nextLesson3: Module2Lesson3State = {
    ...lesson3,
    workingReferenceVersionId: nextWorkingRefId,
    panelReviews: changed
      ? { opening: null, development: null }
      : lesson3.panelReviews,
    connectionReview: changed
      ? clearConnectionConfirmation(lesson3.connectionReview)
      : lesson3.connectionReview,
  }

  return { ok: true, portfolio: commitLesson3(portfolio, nextLesson3, options) }
}

/** 一键切回课时 2 原选角色参考图。 */
export function resetModule2Lesson3ReferenceVersion(
  portfolio: Module2Portfolio,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  if (!portfolio.lesson3) return fail("课时 3 还没有开始。")
  const upstreamRefId = portfolio.selectedVersions["character-reference"] ?? null
  if (!upstreamRefId) return fail("未找到课时 2 原选定的角色参考图。")
  return selectModule2Lesson3ReferenceVersion(portfolio, upstreamRefId, options)
}

/**
 * 确认沿用当前生效的原作、起承两句分镜、共同设定与角色参考图（G1）。
 * 若前课起承分镜句相对于此前确认发生了变化，保留两格已有描述草稿，但清除对应格的描述确认、选图复核及最终衔接确认；
 * 若共同设定或参考图变化，保留描述确认，清除两格选图复核与最终衔接确认。
 */
export function confirmModule2Lesson3Context(
  portfolio: Module2Portfolio,
  now: string,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return fail("课时 3 还没有开始。")
  if (
    !isModule2Lesson3PrerequisiteValid(portfolio, options)
    && !hasModule2Lesson3TeachingSampleContextBasis(portfolio, options)
  ) {
    return fail("请先完成前课分镜、共同设定与角色参考图核对。")
  }
  const currentContext = snapshotModule2Lesson3Context(portfolio, options)
  if (!currentContext) {
    return fail("暂时读不到前课设定或角色参考图。")
  }

  const prev = lesson3.contextConfirmation
  if (prev && lesson3ContextSnapshotsEqual(prev, currentContext)) {
    return { ok: true, portfolio: commitLesson3(portfolio, lesson3, options) }
  }

  const sourceChanged = Boolean(prev && (
    prev.sourceSnapshotId !== currentContext.sourceSnapshotId
    || !sameModule2Lesson3Text(prev.storyTitle, currentContext.storyTitle)
  ))
  const openingSentenceChanged = Boolean(prev && !sameModule2Lesson3Text(prev.sentences.opening, currentContext.sentences.opening))
  const developmentSentenceChanged = Boolean(prev && !sameModule2Lesson3Text(prev.sentences.development, currentContext.sentences.development))

  const nextPanels = { ...lesson3.panels }
  const nextReviews = { ...lesson3.panelReviews }

  if (sourceChanged || openingSentenceChanged) {
    nextPanels.opening = {
      ...nextPanels.opening,
      descriptionConfirmedAt: null,
      descriptionConfirmedValue: null,
    }
    nextReviews.opening = null
  }
  if (sourceChanged || developmentSentenceChanged) {
    nextPanels.development = {
      ...nextPanels.development,
      descriptionConfirmedAt: null,
      descriptionConfirmedValue: null,
    }
    nextReviews.development = null
  }

  if (prev && !lesson3ContextSnapshotsEqual(prev, currentContext)) {
    // 共同设定或参考图变化时，两格选图需要在新设定下重新明确复核，最终衔接需重确认；全部图片与草稿保留。
    nextReviews.opening = null
    nextReviews.development = null
  }

  const nextLesson3: Module2Lesson3State = {
    ...lesson3,
    contextConfirmation: {
      ...currentContext,
      confirmedAt: now,
    },
    panels: nextPanels,
    panelReviews: nextReviews,
    connectionReview: prev ? clearConnectionConfirmation(lesson3.connectionReview) : lesson3.connectionReview,
  }

  return { ok: true, portfolio: commitLesson3(portfolio, nextLesson3, options) }
}

/* ---------------- 第 2 关（起）与第 3 关（承）：单格画面描述、待生成提示词草稿、选图与复核 ---------------- */

/**
 * 修改单格画面描述：
 * - 保留全部图片版本、历史 prompt、另一格描述及另一格确认状态；
 * - 若语义文本发生变化，仅使该格描述确认、该格选图复核与最终衔接确认失效：
 *   - 改 opening 描述使 G2（及连带的 G3、G4）失效，但完整保留 development 的草稿、已确认描述与选图；
 *   - 改 development 描述仅使 G3、G4 失效，G2（「起」）依然保持通过；
 * - 不自动覆盖已编辑的 promptDraft。
 */
export function setModule2Lesson3SceneDescription(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
  sceneDescription: string,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return fail("课时 3 还没有开始。")
  if (sceneDescription.length > MODULE2_FIELD_LIMITS.sceneDescription) {
    return fail(`画面描述不能超过 ${MODULE2_FIELD_LIMITS.sceneDescription} 个字。`)
  }
  const currentPanel = lesson3.panels[slot]
  if (currentPanel.sceneDescription === sceneDescription) {
    return { ok: true, portfolio }
  }
  const semanticChanged = !sameModule2Lesson3Text(currentPanel.sceneDescription, sceneDescription)
  const nextPanel: Lesson3PanelState = {
    ...currentPanel,
    sceneDescription,
    descriptionConfirmedAt: semanticChanged ? null : currentPanel.descriptionConfirmedAt,
    descriptionConfirmedValue: semanticChanged ? null : currentPanel.descriptionConfirmedValue,
  }
  const nextLesson3: Module2Lesson3State = {
    ...lesson3,
    panels: {
      ...lesson3.panels,
      [slot]: nextPanel,
    },
    panelReviews: semanticChanged
      ? { ...lesson3.panelReviews, [slot]: null }
      : lesson3.panelReviews,
    connectionReview: semanticChanged
      ? clearConnectionConfirmation(lesson3.connectionReview)
      : lesson3.connectionReview,
  }
  return { ok: true, portfolio: commitLesson3(portfolio, nextLesson3, options) }
}

/**
 * 只修改单格待生成提示词草稿（或点击“按当前设定重新整理”写入新草稿与依据快照）：
 * - 严格遵循失效表：保留全部旧图片版本、历史 prompt、已确认描述、已确认选图与本课完成状态；
 * - 绝不使 G2 / G3 / G4 自动失效。
 */
export function setModule2Lesson3PromptDraft(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
  promptDraft: string,
  options: { rebuildBasis?: boolean } = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return fail("课时 3 还没有开始。")
  if (promptDraft.length > MODULE2_FIELD_LIMITS.prompt) {
    return fail(`提示词草稿不能超过 ${MODULE2_FIELD_LIMITS.prompt} 个字。`)
  }
  const currentPanel = lesson3.panels[slot]
  const nextBasis = options.rebuildBasis
    ? buildModule2Lesson3PromptDraftBasis(portfolio, slot, currentPanel.sceneDescription)
    : currentPanel.promptDraftBasis

  if (currentPanel.promptDraft === promptDraft && nextBasis === currentPanel.promptDraftBasis) {
    return { ok: true, portfolio }
  }

  return {
    ok: true,
    portfolio: {
      ...portfolio,
      lesson3: {
        ...lesson3,
        panels: {
          ...lesson3.panels,
          [slot]: {
            ...currentPanel,
            promptDraft,
            promptDraftBasis: nextBasis,
          },
        },
      },
    },
  }
}

/**
 * 按单格确认画面描述（用于第 2 关「起」与第 3 关「承」各自的子步骤 1）：
 * - 仅确认传入 slot 的 sceneDescription 到 descriptionConfirmedValue / descriptionConfirmedAt；
 * - 不强迫另一格同时非空或同时确认；
 * - 只检查 G1 已通过且该格描述非空，不按固定关键词、句式或字数卡学生。
 */
export function confirmModule2Lesson3PanelDescription(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
  now: string,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return fail("课时 3 还没有开始。")
  const gates = computeModule2Lesson3Gates(portfolio, options)
  if (!gates.step1) {
    return fail("请先在第 1 关确认沿用起、承两格任务与共同设定。")
  }
  const panel = lesson3.panels[slot]
  const slotLabel = slot === "opening" ? "第 1 格“起”" : "第 2 格“承”"
  if (normalizeModule2Lesson3Text(panel.sceneDescription) === "") {
    return fail(`请先把${slotLabel}的画面描述填写完整。`)
  }
  if (module2Lesson3PanelDescriptionConfirmed(panel)) {
    return { ok: true, portfolio }
  }

  const nextLesson3: Module2Lesson3State = {
    ...lesson3,
    panels: {
      ...lesson3.panels,
      [slot]: {
        ...panel,
        descriptionConfirmedAt: now,
        descriptionConfirmedValue: panel.sceneDescription,
      },
    },
  }
  return { ok: true, portfolio: commitLesson3(portfolio, nextLesson3, options) }
}

/**
 * 批量确认起、承两格画面描述（兼容批量夹具与多格同时确认场景）。
 */
export function confirmModule2Lesson3Descriptions(
  portfolio: Module2Portfolio,
  now: string,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return fail("课时 3 还没有开始。")
  const gates = computeModule2Lesson3Gates(portfolio, options)
  if (!gates.step1) {
    return fail("请先在第 1 关确认沿用起、承两格任务与共同设定。")
  }
  const openingText = normalizeModule2Lesson3Text(lesson3.panels.opening.sceneDescription)
  const developmentText = normalizeModule2Lesson3Text(lesson3.panels.development.sceneDescription)
  if (openingText === "" || developmentText === "") {
    return fail("请把“起”和“承”两格的画面描述都填写完整。")
  }
  const r1 = confirmModule2Lesson3PanelDescription(portfolio, "opening", now, options)
  if (!r1.ok) return r1
  return confirmModule2Lesson3PanelDescription(r1.portfolio, "development", now, options)
}

/* ---------------- 第 3 关：选图、复核与旧图提示词补核对 ---------------- */

/**
 * 旧漫画图提示词补核对（confirmed-existing / supplemented / unknown）：
 * - 只写入 lesson3.versionPromptReviews[versionId]；
 * - 绝不修改原 ImageVersion 的 prompt、promptConfirmedAt、recordOrigin、lesson2Context、lesson3Context；
 * - confirmed-existing 要求原图 prompt 非空，保存 originalPromptSnapshot；
 * - supplemented 要求补录的 actualPromptText 非空；
 * - unknown 允许保存草稿和学习包（actualPromptText 为 null），但不能通过 G3；
 * - 若该版本正是当前选中的起或承图，补核对记录改变会使最终衔接确认失效。
 */
export function reviewModule2LegacyVersionPrompt(
  portfolio: Module2Portfolio,
  input: {
    versionId: string
    status: "confirmed-existing" | "supplemented" | "unknown"
    actualPromptText?: string | null
    note?: string
  },
  now: string,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return fail("课时 3 还没有开始。")
  const version = portfolio.imageVersions.find(item => item.id === input.versionId)
  if (!version) return fail("找不到要核对的图片版本。")
  if (version.slot !== "opening" && version.slot !== "development") {
    return fail("只能核对“起”或“承”槽位的漫画图。")
  }
  if (version.recordOrigin === "lesson3-upload") {
    return fail("课时 3 新上传的图片已在上传时核对过提示词，无需使用旧图补核对。")
  }

  const note = input.note ?? ""
  if (note.length > MODULE2_FIELD_LIMITS.note) {
    return fail(`补核对说明不能超过 ${MODULE2_FIELD_LIMITS.note} 个字。`)
  }

  let actualPromptText: string | null = null
  if (input.status === "confirmed-existing") {
    if (normalizeModule2Lesson3Text(version.prompt) === "") {
      return fail("这张旧图原本没有留存提示词，请选择“补录实际记录”或“无法核实”。")
    }
    actualPromptText = version.prompt
  } else if (input.status === "supplemented") {
    const rawActual = input.actualPromptText ?? ""
    if (rawActual.length > MODULE2_FIELD_LIMITS.prompt) {
      return fail(`实际提示词不能超过 ${MODULE2_FIELD_LIMITS.prompt} 个字。`)
    }
    if (normalizeModule2Lesson3Text(rawActual) === "") {
      return fail("补录提示词时，请填写从外部工具核实到的实际提示词。")
    }
    actualPromptText = rawActual
  } else {
    actualPromptText = null
  }

  const entry: Lesson3VersionPromptReview = {
    status: input.status,
    originalPromptSnapshot: version.prompt,
    actualPromptText,
    reviewedAt: now,
    note,
  }

  const prev = lesson3.versionPromptReviews[version.id]
  const unchanged = Boolean(
    prev
    && prev.status === entry.status
    && prev.originalPromptSnapshot === entry.originalPromptSnapshot
    && prev.actualPromptText === entry.actualPromptText
    && prev.note === entry.note,
  )
  if (unchanged) return { ok: true, portfolio }

  const isCurrentlySelected = portfolio.selectedVersions.opening === version.id
    || portfolio.selectedVersions.development === version.id

  let nextPanelReviews = lesson3.panelReviews
  if (input.status === "unknown") {
    if (portfolio.selectedVersions.opening === version.id && nextPanelReviews.opening?.versionId === version.id) {
      nextPanelReviews = { ...nextPanelReviews, opening: null }
    }
    if (portfolio.selectedVersions.development === version.id && nextPanelReviews.development?.versionId === version.id) {
      nextPanelReviews = { ...nextPanelReviews, development: null }
    }
  }

  const nextLesson3: Module2Lesson3State = {
    ...lesson3,
    panelReviews: nextPanelReviews,
    versionPromptReviews: {
      ...lesson3.versionPromptReviews,
      [version.id]: entry,
    },
    connectionReview: isCurrentlySelected
      ? clearConnectionConfirmation(lesson3.connectionReview)
      : lesson3.connectionReview,
  }

  return { ok: true, portfolio: commitLesson3(portfolio, nextLesson3, options) }
}

/**
 * 为“起”或“承”选定一张图片版本（写入唯一选图指针 selectedVersions[slot]）：
 * - 校验版本存在于本档案且 slot 与目标格一致；
 * - 保留全部旧图片版本与两格描述；
 * - 若该图提示词已可核对且当前设定/描述已就绪，自动记录该格选图绑定快照；若提示词为 unknown 或未核对，保留选图指针供浏览和保存草稿，但不写入有效复核（不能通过 G3）；
 * - 更换选图会使最终衔接确认失效。
 */
export function selectModule2Lesson3PanelVersion(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
  versionId: string,
  now: string,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return fail("课时 3 还没有开始。")
  const version = portfolio.imageVersions.find(item => item.id === versionId)
  if (!version) return fail("找不到要选用的图片版本。")
  if (version.slot !== slot) {
    return fail(slot === "opening" ? "只能选用“起”格的图片版本。" : "只能选用“承”格的图片版本。")
  }

  const alreadySelected = portfolio.selectedVersions[slot] === versionId
  const nextPortfolioBase: Module2Portfolio = alreadySelected
    ? portfolio
    : {
        ...portfolio,
        selectedVersions: {
          ...portfolio.selectedVersions,
          [slot]: versionId,
        },
      }

  const promptCheck = verifyModule2Lesson3VersionPrompt(version, lesson3)
  const semantic = snapshotModule2Lesson3PanelSemantic(nextPortfolioBase, slot, options)
  const canBindReview = promptCheck.verified
    && semantic !== null
    && module2Lesson3PanelDescriptionConfirmed(lesson3.panels[slot])

  const nextReview: Lesson3PanelReview | null = canBindReview
    ? {
        versionId: version.id,
        semanticSnapshot: semantic,
        reviewedAt: now,
      }
    : null

  const existingReview = lesson3.panelReviews[slot]
  if (
    alreadySelected
    && existingReview !== null
    && nextReview !== null
    && existingReview.versionId === nextReview.versionId
    && lesson3PanelSemanticSnapshotsEqual(existingReview.semanticSnapshot, nextReview.semanticSnapshot)
  ) {
    return { ok: true, portfolio }
  }

  const nextLesson3: Module2Lesson3State = {
    ...lesson3,
    panelReviews: {
      ...lesson3.panelReviews,
      [slot]: nextReview,
    },
    connectionReview: alreadySelected
      ? lesson3.connectionReview
      : clearConnectionConfirmation(lesson3.connectionReview),
  }

  return { ok: true, portfolio: commitLesson3(nextPortfolioBase, nextLesson3, options) }
}

/**
 * 在设定、描述或前课上下文变化后，对当前选图（尤其是旧图）进行明确复核以继续沿用：
 * - 要求 G1 已确认且当前格画面描述已确认；
 * - 绑定当前最新的语义快照写入 panelReviews[slot]；
 * - 历史版本自身的 lesson3Context / lesson2Context / prompt / promptConfirmedAt 绝不改动；
 * - 若该旧图尚未完成有效提示词核对（如 unknown 或缺核对），明确提示补录后才能复核通过。
 */
export function confirmModule2Lesson3PanelReview(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
  now: string,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return fail("课时 3 还没有开始。")
  const gates = computeModule2Lesson3Gates(portfolio, options)
  if (!gates.step1) {
    return fail("请先在第 1 关确认沿用“起”“承”两格分镜与共同设定。")
  }
  if (!module2Lesson3PanelDescriptionConfirmed(lesson3.panels[slot])) {
    return fail(
      slot === "opening"
        ? "请先确认第 1 格“起”的画面描述。"
        : "请先确认第 2 格“承”的画面描述。",
    )
  }
  const selectedId = portfolio.selectedVersions[slot]
  if (!selectedId) {
    return fail(slot === "opening" ? "请先为“起”选用一张图片。" : "请先为“承”选用一张图片。")
  }
  const version = portfolio.imageVersions.find(item => item.id === selectedId)
  if (!version || version.slot !== slot) {
    return fail("当前选定的图片版本无效或槽位不匹配，请重新选图。")
  }

  const promptCheck = verifyModule2Lesson3VersionPrompt(version, lesson3)
  if (!promptCheck.verified) {
    return fail("这张旧图还缺可核对的提示词，请补录实际记录或选择记录完整的版本。")
  }

  const semantic = snapshotModule2Lesson3PanelSemantic(portfolio, slot, options)
  if (!semantic) {
    return fail("暂时无法读取当前设定或参考图，请核对后再试。")
  }

  const existing = lesson3.panelReviews[slot]
  if (
    existing
    && existing.versionId === version.id
    && lesson3PanelSemanticSnapshotsEqual(existing.semanticSnapshot, semantic)
  ) {
    return { ok: true, portfolio }
  }

  const nextLesson3: Module2Lesson3State = {
    ...lesson3,
    panelReviews: {
      ...lesson3.panelReviews,
      [slot]: {
        versionId: version.id,
        semanticSnapshot: semantic,
        reviewedAt: now,
      },
    },
    connectionReview: clearConnectionConfirmation(lesson3.connectionReview),
  }

  return { ok: true, portfolio: commitLesson3(portfolio, nextLesson3, options) }
}

/** 一次确认“起”与“承”两格当前已选图复核（兼容批量确认场景）。 */
export function confirmModule2Lesson3BothPanels(
  portfolio: Module2Portfolio,
  now: string,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  let current = portfolio
  for (const slot of MODULE2_LESSON3_SLOTS) {
    const res = confirmModule2Lesson3PanelReview(current, slot, now, options)
    if (!res.ok) return res
    current = res.portfolio
  }
  if (!computeModule2Lesson3PanelGate(current, "opening", options) || !computeModule2Lesson3PanelGate(current, "development", options)) {
    return fail("请确保“起”和“承”都已选定可读图片并完成提示词核对。")
  }
  return { ok: true, portfolio: current }
}

/**
 * 校验单格全流程闭环是否已满足进入下一关的过关条件（第 2 关 opening -> G2；第 3 关 development -> G3）：
 * - 若选定图曾因设定或描述更新导致 panelReviews[slot] 失效，必须先由学生在版本卡片点击复核按钮，此处不静默绕过复核。
 */
export function verifyModule2Lesson3PanelStepReady(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  if (!portfolio.lesson3) return fail("课时 3 还没有开始。")
  const gates = computeModule2Lesson3Gates(portfolio, options)
  if (!gates.step1) {
    return fail("请先在第 1 关确认沿用“起”“承”两格分镜与共同设定。")
  }
  if (slot === "development" && !gates.step2) {
    return fail("请先在第 2 关完成第 1 格“起”的画面描述、生成与选图。")
  }
  if (!computeModule2Lesson3PanelGate(portfolio, slot, options)) {
    const slotLabel = slot === "opening" ? "第 1 格“起”" : "第 2 格“承”"
    return fail(`请先确认${slotLabel}的画面描述，并选定一张记录完整且已复核的图片。`)
  }
  return { ok: true, portfolio: syncModule2Lesson3Flags(portfolio, options) }
}

/* ---------------- 第 4 关：检查前后衔接与完成确认 ---------------- */

/** 修改衔接反思文本：保留全部其他内容；若语义改变，仅使最终衔接确认失效。 */
export function setModule2Lesson3ConnectionText(
  portfolio: Module2Portfolio,
  text: string,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return fail("课时 3 还没有开始。")
  if (text.length > MODULE2_FIELD_LIMITS.connectionText) {
    return fail(`衔接说明不能超过 ${MODULE2_FIELD_LIMITS.connectionText} 个字。`)
  }
  if (lesson3.connectionReview.text === text) {
    return { ok: true, portfolio }
  }
  const changed = !sameModule2Lesson3Text(lesson3.connectionReview.text, text)
  const baseReview: Lesson3ConnectionReview = {
    ...lesson3.connectionReview,
    text,
  }
  const nextLesson3: Module2Lesson3State = {
    ...lesson3,
    connectionReview: changed ? clearConnectionConfirmation(baseReview) : baseReview,
  }
  return { ok: true, portfolio: commitLesson3(portfolio, nextLesson3, options) }
}

export interface Module2Lesson3VersionChoiceReviewInput {
  comparisonVersionId: string
  selectedVersionId?: string
  adjustmentSummary: string
  choiceReason: string
}

/**
 * 实时更新或清空指定格（opening / development）的多版本选择依据记录：
 * - 两格独立存放于 connectionReview.versionChoiceReviews[slot]，互不覆盖；
 * - 校验选定版本与对比版本均属于当前格真实存在的版本，且对比版不能等于选定版；
 * - 支持草稿实时同步（单句暂空可落盘），语义内容或对比版变化时自动清除旧 confirmedAt 确认快照，直至点击「保存并完成本课」一并确认绑定。
 */
export function updateModule2Lesson3VersionChoiceReview(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
  input: Module2Lesson3VersionChoiceReviewInput | null,
  now: string = new Date().toISOString(),
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return fail("课时 3 还没有开始。")

  const prevEntry = lesson3.connectionReview.versionChoiceReviews[slot]
  if (input === null) {
    if (prevEntry === null) return { ok: true, portfolio }
    const clearedReview: Lesson3ConnectionReview = {
      ...lesson3.connectionReview,
      versionChoiceReviews: {
        ...lesson3.connectionReview.versionChoiceReviews,
        [slot]: null,
      },
    }
    const nextLesson3: Module2Lesson3State = {
      ...lesson3,
      connectionReview: clearConnectionConfirmation(clearedReview),
    }
    return { ok: true, portfolio: commitLesson3(portfolio, nextLesson3, options) }
  }

  const selectedVersionId = input.selectedVersionId ?? portfolio.selectedVersions[slot] ?? ""
  const selectedVer = portfolio.imageVersions.find(item => item.id === selectedVersionId && item.slot === slot)
  if (!selectedVer) {
    return fail(slot === "opening" ? "请先为第 1 格“起”选定当前图片版本。" : "请先为第 2 格“承”选定当前图片版本。")
  }
  if (input.comparisonVersionId === selectedVersionId) {
    return fail("对比版本不能与当前最终选定版本相同。")
  }
  const compVer = portfolio.imageVersions.find(item => item.id === input.comparisonVersionId && item.slot === slot)
  if (!compVer) {
    return fail("对比版本必须属于同一格已保存的图片版本。")
  }
  if (
    input.adjustmentSummary.length > MODULE2_FIELD_LIMITS.iterationText
    || input.choiceReason.length > MODULE2_FIELD_LIMITS.iterationText
  ) {
    return fail(`单条说明不能超过 ${MODULE2_FIELD_LIMITS.iterationText} 个字。`)
  }
  if (
    EMBEDDED_BINARY_PATTERN.test(input.adjustmentSummary)
    || EMBEDDED_BINARY_PATTERN.test(input.choiceReason)
  ) {
    return fail("对比说明中不能包含图片数据或临时地址。")
  }

  if (
    prevEntry !== null
    && prevEntry.comparisonVersionId === input.comparisonVersionId
    && prevEntry.selectedVersionId === selectedVersionId
    && prevEntry.adjustmentSummary === input.adjustmentSummary
    && prevEntry.choiceReason === input.choiceReason
  ) {
    return { ok: true, portfolio }
  }

  const semanticChanged = prevEntry === null
    || prevEntry.comparisonVersionId !== input.comparisonVersionId
    || prevEntry.selectedVersionId !== selectedVersionId
    || !sameModule2Lesson3Text(prevEntry.adjustmentSummary, input.adjustmentSummary)
    || !sameModule2Lesson3Text(prevEntry.choiceReason, input.choiceReason)

  const nextEntry: Lesson3VersionChoiceReview = {
    comparisonVersionId: input.comparisonVersionId,
    selectedVersionId,
    adjustmentSummary: input.adjustmentSummary,
    choiceReason: input.choiceReason,
    updatedAt: now,
  }

  const baseReview: Lesson3ConnectionReview = {
    ...lesson3.connectionReview,
    versionChoiceReviews: {
      ...lesson3.connectionReview.versionChoiceReviews,
      [slot]: nextEntry,
    },
  }
  const nextLesson3: Module2Lesson3State = {
    ...lesson3,
    connectionReview: semanticChanged ? clearConnectionConfirmation(baseReview) : baseReview,
  }
  return { ok: true, portfolio: commitLesson3(portfolio, nextLesson3, options) }
}

/**
 * 确认第 4 关「保存并完成本课」（G4）：
 * - 要求 G3 已满足（两格选图、slot、可读、提示词核对与当前语义复核均通过）；
 * - 要求多版本格（版本数 >= 2）已填妥有效的对比版本与两句选择依据（单版本格免填）；
 * - 要求衔接说明非空（允许写“未发现明显问题”并给画面依据，绝不按固定词过滤或强迫找错）；
 * - 绑定当前两张选图、两格描述快照与共同设定上下文快照，并更新 completed / completedAt 派生缓存。
 */
export function confirmModule2Lesson3Completion(
  portfolio: Module2Portfolio,
  now: string,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return fail("课时 3 还没有开始。")
  if (!module2Lesson3PanelSelectionReady(portfolio, "opening", options) || !module2Lesson3PanelSelectionReady(portfolio, "development", options)) {
    return fail("请先完成前几关并确认“起”和“承”两格选图与提示词记录齐全。")
  }
  const gates = computeModule2Lesson3Gates(portfolio, options)
  if (!gates.step3) {
    return fail("请先完成前几关并确认“起”和“承”两格选图。")
  }
  if (!isModule2Lesson3SlotVersionChoiceReviewValid(portfolio, "opening")) {
    return fail("「第 1 格·起」上传了多个版本，请先补齐对比版本与两句选择依据。")
  }
  if (!isModule2Lesson3SlotVersionChoiceReviewValid(portfolio, "development")) {
    return fail("「第 2 格·承」上传了多个版本，请先补齐对比版本与两句选择依据。")
  }
  if (normalizeModule2Lesson3Text(lesson3.connectionReview.text) === "") {
    return fail("请结合两幅画面写下前后衔接检查说明。")
  }

  const openingId = portfolio.selectedVersions.opening
  const developmentId = portfolio.selectedVersions.development
  const currentContext = snapshotModule2Lesson3Context(portfolio, options)
  if (!openingId || !developmentId || !currentContext) {
    return fail("当前选图或共同设定不完整，无法确认完成。")
  }

  const descriptionSnapshot = {
    opening: normalizeModule2Lesson3Text(lesson3.panels.opening.sceneDescription),
    development: normalizeModule2Lesson3Text(lesson3.panels.development.sceneDescription),
  }

  const prev = lesson3.connectionReview
  if (
    prev.confirmedAt !== null
    && prev.selectedPair?.openingVersionId === openingId
    && prev.selectedPair?.developmentVersionId === developmentId
    && prev.descriptionSnapshot !== null
    && twoFrameSentencesEqual(prev.descriptionSnapshot, descriptionSnapshot)
    && prev.contextSnapshot !== null
    && lesson3ContextSnapshotsEqual(prev.contextSnapshot, currentContext)
  ) {
    return {
      ok: true,
      portfolio: commitLesson3(portfolio, lesson3, { ...options, now, stampCompletedAt: true }),
    }
  }

  const nextLesson3: Module2Lesson3State = {
    ...lesson3,
    connectionReview: {
      ...lesson3.connectionReview,
      confirmedAt: now,
      selectedPair: {
        openingVersionId: openingId,
        developmentVersionId: developmentId,
      },
      descriptionSnapshot,
      contextSnapshot: currentContext,
    },
  }

  return {
    ok: true,
    portfolio: commitLesson3(portfolio, nextLesson3, { ...options, now, stampCompletedAt: true }),
  }
}

/** 最终衔接与多版本依据完成确认别名。 */
export const confirmModule2Lesson3Connection = confirmModule2Lesson3Completion

/** 记住学生在课时 3 最近停留的关卡，超出最远可进关时自动收回。 */
export function rememberModule2Lesson3Step(
  portfolio: Module2Portfolio,
  step: Module2Lesson3StepId,
  options: Module2Lesson3GateOptions = {},
): Module2Portfolio {
  if (!portfolio.lesson3) return portfolio
  const furthest = getModule2Lesson3FurthestStep(portfolio, options)
  const bounded: Module2Lesson3StepId = step > furthest ? furthest : step
  if (portfolio.lesson3.step === bounded) return portfolio
  return syncModule2Lesson3Flags({
    ...portfolio,
    lesson3: { ...portfolio.lesson3, step: bounded },
  }, options)
}
