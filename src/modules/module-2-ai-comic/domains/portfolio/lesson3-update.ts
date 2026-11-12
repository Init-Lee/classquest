/**
 * 文件说明：模块 2 课时 3「画出起和承」的初始化、编辑更新、失效控制、旧图补核对与派生缓存同步纯函数。
 * 职责：严格实现 data-and-state.md 的初始化边界（仅首次初始化一次，刷新/导入/回看不覆盖）、G1—G4 确认动作、失效矩阵（改描述、只改待生成 promptDraft、换选图、前课设定或分镜变化、改衔接反思）与旧漫画图提示词补核对（confirmed-existing / supplemented / unknown，绝不篡改原 ImageVersion 的历史记录）。
 * 更新触发：课时 3 初始化、描述与草稿更新、选图与旧图复核、旧图提示词补核对或完成确认规则变化时，需要同步更新本文件、lesson3-selectors.ts 与回归测试。
 */

import {
  buildModule2Lesson3PromptDraftBasis,
  canStartModule2Lesson3,
  computeModule2Lesson3Gates,
  deriveModule2Lesson3ReviewNeeded,
  getModule2Lesson3FurthestStep,
  isModule2Lesson3PrerequisiteValid,
  lesson3ContextSnapshotsEqual,
  lesson3PanelSemanticSnapshotsEqual,
  module2Lesson3PanelDescriptionConfirmed,
  module2Lesson3PanelSelectionReady,
  normalizeModule2Lesson3Text,
  sameModule2Lesson3Text,
  snapshotModule2Lesson3Context,
  snapshotModule2Lesson3PanelSemantic,
  twoFrameSentencesEqual,
  verifyModule2Lesson3VersionPrompt,
  type Module2Lesson3GateOptions,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import { MODULE2_FIELD_LIMITS } from "@/modules/module-2-ai-comic/domains/portfolio/validate"
import {
  MODULE2_LESSON3_SLOTS,
  type Lesson3ConnectionReview,
  type Lesson3OptionalIterationRecord,
  type Lesson3PanelReview,
  type Lesson3PanelSlot,
  type Lesson3PanelState,
  type Lesson3VersionPromptReview,
  type Module2Lesson3State,
  type Module2Lesson3StepId,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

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
  if (!lesson3) return portfolio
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
    return portfolio
  }

  return {
    ...portfolio,
    lesson3: {
      ...lesson3,
      step,
      completed: gates.completed,
      completedAt,
      reviewNeeded,
    },
  }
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
      optionalIteration: null,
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

/* ---------------- 第 1 关：明确两格叙事任务 ---------------- */

/**
 * 确认沿用前课原作、起承两句分镜、共同设定与角色参考图（G1）。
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
  if (!isModule2Lesson3PrerequisiteValid(portfolio, options)) {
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

/* ---------------- 第 2 关：完善画面描述与待生成提示词草稿 ---------------- */

/**
 * 修改单格画面描述：
 * - 保留全部图片版本、历史 prompt、另一格描述及另一格确认状态；
 * - 若语义文本发生变化，仅使该格描述确认、该格选图复核与最终衔接确认失效；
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
 * 确认起、承两格画面描述已准备好（G2）。
 * 只检查 G1 已通过且两段描述非空，不按固定关键词、句式或字数卡学生。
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

  const openingAlready = module2Lesson3PanelDescriptionConfirmed(lesson3.panels.opening)
  const developmentAlready = module2Lesson3PanelDescriptionConfirmed(lesson3.panels.development)
  if (openingAlready && developmentAlready) {
    return { ok: true, portfolio }
  }

  const nextLesson3: Module2Lesson3State = {
    ...lesson3,
    panels: {
      opening: openingAlready
        ? lesson3.panels.opening
        : {
            ...lesson3.panels.opening,
            descriptionConfirmedAt: now,
            descriptionConfirmedValue: lesson3.panels.opening.sceneDescription,
          },
      development: developmentAlready
        ? lesson3.panels.development
        : {
            ...lesson3.panels.development,
            descriptionConfirmedAt: now,
            descriptionConfirmedValue: lesson3.panels.development.sceneDescription,
          },
    },
  }
  return { ok: true, portfolio: commitLesson3(portfolio, nextLesson3, options) }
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
  const gatesBeforeG3 = computeModule2Lesson3Gates(portfolio, options)
  if (!gatesBeforeG3.step2) {
    return fail("请先确认第 1 关共同设定和第 2 关两格画面描述。")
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

/** 一次确认“两格已选定，检查衔接”（对两格当前已选图执行复核校验）。 */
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
  if (!computeModule2Lesson3Gates(current, options).step3) {
    return fail("请确保“起”和“承”都已选定可读图片并完成提示词核对。")
  }
  return { ok: true, portfolio: current }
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

/** 设置或清除第 4 关选填的本课真实修改记录（不阻塞本课完成，但要求引用同格真实存在的两个不同版本）。 */
export function setModule2Lesson3OptionalIteration(
  portfolio: Module2Portfolio,
  record: Lesson3OptionalIterationRecord | null,
  options: Module2Lesson3GateOptions = {},
): Module2Lesson3UpdateResult {
  const lesson3 = portfolio.lesson3
  if (!lesson3) return fail("课时 3 还没有开始。")
  if (record !== null) {
    if (record.beforeVersionId === record.afterVersionId) {
      return fail("修改前后需要选择两个不同的图片版本。")
    }
    const before = portfolio.imageVersions.find(item => item.id === record.beforeVersionId)
    const after = portfolio.imageVersions.find(item => item.id === record.afterVersionId)
    if (!before || !after || before.slot !== record.slot || after.slot !== record.slot) {
      return fail("修改记录引用的版本必须属于同一格（起或承）。")
    }
    if (
      record.problem.length > MODULE2_FIELD_LIMITS.iterationText
      || record.changedConditions.length > MODULE2_FIELD_LIMITS.iterationText
      || record.judgment.length > MODULE2_FIELD_LIMITS.iterationText
    ) {
      return fail(`修改记录单项不能超过 ${MODULE2_FIELD_LIMITS.iterationText} 个字。`)
    }
  }

  const nextLesson3: Module2Lesson3State = {
    ...lesson3,
    connectionReview: {
      ...lesson3.connectionReview,
      optionalIteration: record ? { ...record } : null,
    },
  }
  return { ok: true, portfolio: commitLesson3(portfolio, nextLesson3, options) }
}

/**
 * 确认第 4 关「保存并完成本课」（G4）：
 * - 要求 G3 已满足（两格选图、slot、可读、提示词核对与当前语义复核均通过）；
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
