/**
 * 文件说明：模块 2 课时 4 的初始化、出图轮次、选图和派生标记更新。
 * 职责：只在首次进入时建立 lesson4；记住尚未核对的出图轮次且不覆盖它；把“按原轮次保存”和“按当前选图另开一轮”写成明确结果；改选转或合时不删除已有图片。第 1 关的分镜、共同设定和角色参考图只写本课副本。读回时重算完成态和复核提示。
 * 更新触发：课时 4 初始化条件、轮次保留、选图失效矩阵、Check 1 确认或 sync 串联规则变化时，需要同步更新本文件、lesson4-selectors.ts 与回归测试。
 */

import {
  canonicalizeModule2Hex,
  normalizeModule2Lesson2List,
  normalizeModule2Lesson2Text,
  settingsSnapshotsEqual,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  getModule2Lesson3EffectiveReferenceVersionId,
  normalizeModule2Lesson3Text,
  snapshotModule2Lesson3EffectiveSettings,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  buildModule2Lesson4GenerationRound,
  computeModule2Lesson4Gates,
  deriveModule2Lesson4ReviewNeeded,
  getModule2Lesson4CandidateVersions,
  getModule2Lesson4EffectiveSentences,
  getModule2Lesson4FurthestStep,
  inspectModule2Lesson4RoundDrift,
  lesson4AvailableSourcesComplete,
  lesson4PanelDescriptionConfirmed,
  lesson4PanelReviewMatches,
  listModule2Lesson4AvailableSources,
  snapshotModule2Lesson4Context,
  snapshotModule2Lesson4EffectiveSettings,
  snapshotModule2Lesson4PanelSemantic,
  verifyModule2Lesson4VersionPrompt,
  type Module2Lesson4GateOptions,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import { syncModule2Lesson5Flags } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import {
  type Lesson2PaletteColor,
  type Lesson3VersionChoiceReview,
  type Lesson3VersionPromptReview,
  type Lesson3WorkingSharedSettings,
  type Lesson4GenerationRoundBasis,
  type Lesson4PanelSlot,
  type Lesson4PromptDraftBasis,
  type Lesson4TwoFrameSentences,
  type Module2Lesson4State,
  type Module2Lesson4StepId,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

const EMBEDDED_BINARY_PATTERN = /^\s*(?:data:|blob:)/i
import { MODULE2_FIELD_LIMITS } from "@/modules/module-2-ai-comic/domains/portfolio/validate"

export type Module2Lesson4UpdateResult =
  | { ok: true; portfolio: Module2Portfolio; outcome?: "initialized" | "already-started" | "kept" | "recorded" | "retargeted" }
  | { ok: false; reason: string }

export type Lesson4UploadBasisDecision = "keep-original-round" | "start-new-round"

function fail(reason: string): Module2Lesson4UpdateResult {
  return { ok: false, reason }
}

function emptyCheck1(): Module2Lesson4State["check1"] {
  return {
    text: "",
    confirmedAt: null,
    selectedPanels: null,
    versionChoiceReviews: { turn: null, ending: null },
  }
}

function emptyPanel(sentence: string): Module2Lesson4State["panels"]["turn"] {
  return {
    sceneDescription: sentence,
    promptDraft: "",
    promptDraftBasis: null,
    descriptionConfirmedAt: null,
    descriptionConfirmedValue: null,
    pendingGenerationRound: null,
  }
}

function clearCrossSourceSelections(portfolio: Module2Portfolio): Module2Portfolio {
  const sourceId = portfolio.sourceSnapshot?.id ?? null
  let selected = portfolio.selectedVersions
  let changed = false
  for (const slot of ["turn", "ending"] as const) {
    const versionId = selected[slot]
    if (!versionId) continue
    const version = portfolio.imageVersions.find(item => item.id === versionId)
    if (version && version.sourceSnapshotId === sourceId) continue
    const next = { ...selected }
    delete next[slot]
    selected = next
    changed = true
  }
  return changed ? { ...portfolio, selectedVersions: selected } : portfolio
}

/** 重算课时 4 的完成缓存、步骤边界和复核提示。不删除已上传图片，也不改旧版本的来源和日期。 */
export function syncModule2Lesson4Flags(
  portfolio: Module2Portfolio,
  options: Module2Lesson4GateOptions = {},
): Module2Portfolio {
  if (!portfolio.lesson4) return syncModule2Lesson5Flags(portfolio, options)
  const cleared = clearCrossSourceSelections(portfolio)
  const lesson4 = cleared.lesson4
  if (!lesson4) return cleared
  const gates = computeModule2Lesson4Gates(cleared, options)
  const furthest = getModule2Lesson4FurthestStep(cleared, options)
  const step: Module2Lesson4StepId = lesson4.step > furthest ? furthest : lesson4.step
  const completedAt = gates.completed ? lesson4.completedAt : null
  const reviewNeeded = deriveModule2Lesson4ReviewNeeded(cleared, options)
  const sameReview = (Object.keys(reviewNeeded) as Array<keyof typeof reviewNeeded>)
    .every(key => lesson4.reviewNeeded[key] === reviewNeeded[key])
  if (
    cleared === portfolio
    && lesson4.step === step
    && lesson4.completed === gates.completed
    && lesson4.completedAt === completedAt
    && sameReview
  ) {
    return syncModule2Lesson5Flags(portfolio, options)
  }
  return syncModule2Lesson5Flags({
    ...cleared,
    lesson4: { ...lesson4, step, completed: gates.completed, completedAt, reviewNeeded },
  }, options)
}

function commit(portfolio: Module2Portfolio, lesson4: Module2Lesson4State, options: Module2Lesson4GateOptions = {}): Module2Portfolio {
  return syncModule2Lesson4Flags({ ...portfolio, lesson4 }, options)
}

export function canStartModule2Lesson4(
  portfolio: Module2Portfolio,
  options: Module2Lesson4GateOptions = {},
): boolean {
  if (!portfolio.lesson1.completed || !portfolio.lesson2?.completed || !portfolio.lesson3?.completed) return false
  return snapshotModule2Lesson4Context(portfolio, options) !== null
}

export function initializeModule2Lesson4(
  portfolio: Module2Portfolio,
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson4UpdateResult {
  if (portfolio.lesson4) return { ok: true, outcome: "already-started", portfolio }
  if (!canStartModule2Lesson4(portfolio, options)) {
    return fail("请先完成课时 1、2、3，并确认角色参考图和前两格画面还能打开，再开始课时 4。")
  }
  const sourceId = portfolio.sourceSnapshot?.id
  if (!sourceId) return fail("请先确认这一课的小说。")
  const sentences = {
    turn: portfolio.storyboard.frames.turn.sceneSentence,
    ending: portfolio.storyboard.frames.ending.sceneSentence,
  }
  const lesson4: Module2Lesson4State = {
    contentVersion: 1,
    startedAt: now,
    step: 1,
    completed: false,
    completedAt: null,
    boundSourceSnapshotId: sourceId,
    workingNarrative: null,
    workingSharedSettings: null,
    workingReferenceVersionId: null,
    contextConfirmation: null,
    panels: {
      turn: emptyPanel(sentences.turn),
      ending: emptyPanel(sentences.ending),
    },
    panelReviews: { turn: null, ending: null },
    versionPromptReviews: {},
    check1: emptyCheck1(),
    reviewNeeded: {
      source: false,
      priorPanels: false,
      storyboard: false,
      sharedSettings: false,
      turnPanel: false,
      endingPanel: false,
      check1: false,
    },
  }
  return { ok: true, outcome: "initialized", portfolio: commit(portfolio, lesson4, options) }
}

export function confirmModule2Lesson4Context(
  portfolio: Module2Portfolio,
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  const snapshot = snapshotModule2Lesson4Context(portfolio, options)
  if (!snapshot) return fail("角色参考图或前两格画面还不完整，暂时不能确认后两格任务。")
  if (snapshot.sentences.turn === "" || snapshot.sentences.ending === "") {
    return fail("“转”和“合”的分镜句都不能是空白。")
  }
  return {
    ok: true,
    portfolio: commit(portfolio, {
      ...lesson4,
      contextConfirmation: { ...snapshot, confirmedAt: now },
    }, options),
  }
}

export function setModule2Lesson4SceneDescription(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  sceneDescription: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  if (sceneDescription.length > MODULE2_FIELD_LIMITS.sceneDescription) {
    return fail("画面描述太长了，请缩短后再保存。")
  }
  if (EMBEDDED_BINARY_PATTERN.test(sceneDescription)) {
    return fail("画面描述中不能包含图片数据或临时地址。")
  }
  const panel = lesson4.panels[slot]
  if (panel.sceneDescription === sceneDescription) {
    return { ok: true, portfolio }
  }
  const semanticChanged = normalizeModule2Lesson3Text(panel.sceneDescription) !== normalizeModule2Lesson3Text(sceneDescription)
  return {
    ok: true,
    portfolio: commit(portfolio, {
      ...lesson4,
      panels: {
        ...lesson4.panels,
        [slot]: {
          ...panel,
          sceneDescription,
          descriptionConfirmedAt: semanticChanged ? null : panel.descriptionConfirmedAt,
          descriptionConfirmedValue: semanticChanged ? null : panel.descriptionConfirmedValue,
        },
      },
      panelReviews: semanticChanged
        ? { ...lesson4.panelReviews, [slot]: null }
        : lesson4.panelReviews,
      check1: semanticChanged
        ? { ...lesson4.check1, confirmedAt: null, selectedPanels: null }
        : lesson4.check1,
    }, options),
  }
}

export function confirmModule2Lesson4PanelDescription(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  now: string,
): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  const description = normalizeModule2Lesson3Text(lesson4.panels[slot].sceneDescription)
  if (description === "") return fail("请先写下这一格的画面描述。")
  const panel = lesson4.panels[slot]
  return {
    ok: true,
    portfolio: commit(portfolio, {
      ...lesson4,
      panels: {
        ...lesson4.panels,
        [slot]: {
          ...panel,
          descriptionConfirmedAt: now,
          descriptionConfirmedValue: description,
        },
      },
    }),
  }
}

function writeRound(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  round: Lesson4GenerationRoundBasis,
  options: Module2Lesson4GateOptions,
): Module2Portfolio {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return portfolio
  return commit(portfolio, {
    ...lesson4,
    panels: {
      ...lesson4.panels,
      [slot]: { ...lesson4.panels[slot], pendingGenerationRound: round },
    },
  }, options)
}

/**
 * 进入“外部工具生成”时留下本轮依据。
 * 如果这一格还有没核对完的轮次，原样保留，不用当前选图覆盖。
 */
export function rememberModule2Lesson4GenerationRound(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  if (lesson4.panels[slot].pendingGenerationRound) {
    return { ok: true, outcome: "kept", portfolio }
  }
  const round = buildModule2Lesson4GenerationRound(portfolio, slot, now, options)
  if (!round) return fail("这一格的参考图还不齐，暂时不能记下出图依据。")
  return { ok: true, outcome: "recorded", portfolio: writeRound(portfolio, slot, round, options) }
}

/** 学生明确说“我是按现在选的图来画的”时，才用当前选图替换待核对轮次。 */
export function retargetModule2Lesson4GenerationRound(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson4UpdateResult {
  if (!portfolio.lesson4) return fail("课时 4 还没有开始。")
  const round = buildModule2Lesson4GenerationRound(portfolio, slot, now, options)
  if (!round) return fail("当前选图还不齐，暂时不能按新的依据开始一轮。")
  return { ok: true, outcome: "retargeted", portfolio: writeRound(portfolio, slot, round, options) }
}

export function resolveModule2Lesson4UploadBasis(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  decision: Lesson4UploadBasisDecision,
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson4UpdateResult & { round?: Lesson4GenerationRoundBasis } {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  if (decision === "keep-original-round") {
    const round = lesson4.panels[slot].pendingGenerationRound
    if (!round) return fail("还没有留下这一轮的作画依据，请先进入外部工具生成。")
    return { ok: true, outcome: "kept", portfolio, round }
  }
  const retargeted = retargetModule2Lesson4GenerationRound(portfolio, slot, now, options)
  if (!retargeted.ok) return retargeted
  const round = retargeted.portfolio.lesson4?.panels[slot].pendingGenerationRound
  if (!round) return fail("没能按当前选图开始新的一轮。")
  return { ok: true, outcome: "retargeted", portfolio: retargeted.portfolio, round }
}

export function selectModule2Lesson4PanelVersion(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  versionId: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson4UpdateResult {
  if (!portfolio.lesson4) return fail("课时 4 还没有开始。")
  const sourceId = portfolio.sourceSnapshot?.id
  const version = portfolio.imageVersions.find(item => item.id === versionId)
  if (!sourceId || !version || version.slot !== slot || version.sourceSnapshotId !== sourceId) {
    return fail("这张图不属于当前故事的这一格，不能选成当前画面。")
  }
  if (portfolio.selectedVersions[slot] === versionId) return { ok: true, portfolio }
  return {
    ok: true,
    portfolio: syncModule2Lesson4Flags({
      ...portfolio,
      selectedVersions: { ...portfolio.selectedVersions, [slot]: versionId },
    }, options),
  }
}

export function confirmModule2Lesson4PanelReview(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  const versionId = portfolio.selectedVersions[slot]
  const semantic = snapshotModule2Lesson4PanelSemantic(portfolio, slot, options)
  if (!versionId || !semantic) return fail("请先选定这一格还能打开的画面，再确认。")
  const version = portfolio.imageVersions.find(item => item.id === versionId)
  if (!version) return fail("找不到当前选定的画面版本。")
  const promptCheck = verifyModule2Lesson4VersionPrompt(version, lesson4)
  if (!promptCheck.verified) {
    return fail(
      promptCheck.reason === "unknown"
        ? "这张旧图标记为无法核实提示词，请补录实际提示词或改选其他已核对版本。"
        : "请先完成这张旧图的提示词补核对，再确认选用。",
    )
  }
  return {
    ok: true,
    portfolio: commit(portfolio, {
      ...lesson4,
      panelReviews: {
        ...lesson4.panelReviews,
        [slot]: { versionId, semanticSnapshot: semantic, reviewedAt: now },
      },
    }, options),
  }
}

export interface Lesson4Check1ChoiceInput {
  comparisonVersionId: string
  adjustmentSummary: string
  choiceReason: string
}

export function confirmModule2Lesson4Check1(
  portfolio: Module2Portfolio,
  input: {
    text: string
    turnChoice?: Lesson4Check1ChoiceInput | null
    endingChoice?: Lesson4Check1ChoiceInput | null
  },
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  const text = input.text
  if (text.length > MODULE2_FIELD_LIMITS.connectionText) return fail("Check 1 说明太长了，请缩短后再保存。")
  if (normalizeModule2Lesson3Text(text) === "") return fail("请写下这一次四格连读的说明。")
  const opening = portfolio.selectedVersions.opening
  const development = portfolio.selectedVersions.development
  const turn = portfolio.selectedVersions.turn
  const ending = portfolio.selectedVersions.ending
  if (!opening || !development || !turn || !ending) return fail("四格都选定并且能打开以后，才能保存 Check 1。")
  const choiceFor = (
    slot: Lesson4PanelSlot,
    choice: Lesson4Check1ChoiceInput | null | undefined,
  ): Lesson3VersionChoiceReview | null | Module2Lesson4UpdateResult => {
    const readableCandidates = getModule2Lesson4CandidateVersions(portfolio, slot, options)
    if (readableCandidates.length < 2) return null
    if (!choice || choice.adjustmentSummary.trim() === "" || choice.choiceReason.trim() === "") {
      return fail(`“${slot === "turn" ? "转" : "合"}”有多张可用画面，请先写下对比。`)
    }
    if (choice.comparisonVersionId === portfolio.selectedVersions[slot]) {
      return fail("对比用的画面要换成另一张。")
    }
    if (!readableCandidates.some(candidate => candidate.id === choice.comparisonVersionId)) {
      return fail("所选对比图片不存在、不属于当前故事，或已损坏无法读取，请改选另一张可用候选图。")
    }
    return {
      comparisonVersionId: choice.comparisonVersionId,
      selectedVersionId: portfolio.selectedVersions[slot] ?? "",
      adjustmentSummary: choice.adjustmentSummary.trim(),
      choiceReason: choice.choiceReason.trim(),
      updatedAt: now,
    }
  }
  const turnChoice = choiceFor("turn", input.turnChoice)
  if (turnChoice && "ok" in turnChoice) return turnChoice
  const endingChoice = choiceFor("ending", input.endingChoice)
  if (endingChoice && "ok" in endingChoice) return endingChoice
  return {
    ok: true,
    portfolio: commit(portfolio, {
      ...lesson4,
      check1: {
        text,
        confirmedAt: now,
        selectedPanels: {
          openingVersionId: opening,
          developmentVersionId: development,
          turnVersionId: turn,
          endingVersionId: ending,
        },
        versionChoiceReviews: {
          turn: turnChoice,
          ending: endingChoice,
        },
      },
    }, options),
  }
}

/**
 * 只改课时 4 的转、合分镜副本。和课时 1 原句一致时收成 null。不回写 storyboard。
 */
export function setModule2Lesson4WorkingNarrative(
  portfolio: Module2Portfolio,
  sentences: Lesson4TwoFrameSentences,
): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  if (
    sentences.turn.length > MODULE2_FIELD_LIMITS.sceneSentence
    || sentences.ending.length > MODULE2_FIELD_LIMITS.sceneSentence
  ) {
    return fail(`单格分镜句不能超过 ${MODULE2_FIELD_LIMITS.sceneSentence} 个字。`)
  }
  if (EMBEDDED_BINARY_PATTERN.test(sentences.turn) || EMBEDDED_BINARY_PATTERN.test(sentences.ending)) {
    return fail("分镜句中不能包含图片数据或临时地址。")
  }
  if (normalizeModule2Lesson3Text(sentences.turn) === "" || normalizeModule2Lesson3Text(sentences.ending) === "") {
    return fail("“转”和“合”的分镜句都不能是空白。")
  }
  const upstream = portfolio.storyboard.frames
  const matchesUpstream = normalizeModule2Lesson3Text(sentences.turn) === normalizeModule2Lesson3Text(upstream.turn.sceneSentence)
    && normalizeModule2Lesson3Text(sentences.ending) === normalizeModule2Lesson3Text(upstream.ending.sceneSentence)
  return {
    ok: true,
    portfolio: commit(portfolio, {
      ...lesson4,
      workingNarrative: matchesUpstream ? null : { turn: sentences.turn, ending: sentences.ending },
    }),
  }
}

/** 恢复课时 1 原来的转、合分镜句。 */
export function resetModule2Lesson4WorkingNarrative(portfolio: Module2Portfolio): Module2Lesson4UpdateResult {
  if (!portfolio.lesson4) return fail("课时 4 还没有开始。")
  return setModule2Lesson4WorkingNarrative(portfolio, {
    turn: portfolio.storyboard.frames.turn.sceneSentence,
    ending: portfolio.storyboard.frames.ending.sceneSentence,
  })
}

function buildLesson4PromptDraftBasis(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  sceneDescription: string,
): Lesson4PromptDraftBasis | null {
  const settingsSnapshot = snapshotModule2Lesson4EffectiveSettings(portfolio)
  if (!settingsSnapshot) return null
  return {
    sceneSentence: normalizeModule2Lesson3Text(getModule2Lesson4EffectiveSentences(portfolio)[slot]),
    sceneDescription: normalizeModule2Lesson3Text(sceneDescription),
    settingsSnapshot,
  }
}

export function setModule2Lesson4PromptDraft(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  promptDraft: string,
  options: { rebuildBasis?: boolean } = {},
): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  if (promptDraft.length > MODULE2_FIELD_LIMITS.prompt) return fail("提示词草稿太长了，请缩短后再保存。")
  if (EMBEDDED_BINARY_PATTERN.test(promptDraft)) return fail("提示词草稿中不能包含图片数据或临时地址。")
  const currentPanel = lesson4.panels[slot]
  const nextBasis = options.rebuildBasis
    ? buildLesson4PromptDraftBasis(portfolio, slot, currentPanel.sceneDescription)
    : currentPanel.promptDraftBasis
  if (currentPanel.promptDraft === promptDraft && nextBasis === currentPanel.promptDraftBasis) {
    return { ok: true, portfolio }
  }
  return {
    ok: true,
    portfolio: commit(portfolio, {
      ...lesson4,
      panels: {
        ...lesson4.panels,
        [slot]: {
          ...currentPanel,
          promptDraft,
          promptDraftBasis: nextBasis,
        },
      },
    }),
  }
}

export function rememberModule2Lesson4Step(
  portfolio: Module2Portfolio,
  step: Module2Lesson4StepId,
  options: Module2Lesson4GateOptions = {},
): Module2Portfolio {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return portfolio
  const furthest = getModule2Lesson4FurthestStep(portfolio, options)
  const target: Module2Lesson4StepId = step > furthest ? furthest : step
  if (lesson4.step === target) return portfolio
  return commit(portfolio, { ...lesson4, step: target }, options)
}

/**
 * 课时 4 旧版本历史图提示词补核对（confirmed-existing / supplemented / unknown）：
 * - 只写入 lesson4.versionPromptReviews[versionId]，绝不修改原 ImageVersion 自身字段；
 * - unknown 可存草稿和学习包，但不能通过本格选图门禁。
 */
export function reviewModule2Lesson4LegacyVersionPrompt(
  portfolio: Module2Portfolio,
  input: {
    versionId: string
    status: "confirmed-existing" | "supplemented" | "unknown"
    actualPromptText?: string | null
    note?: string
  },
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  const version = portfolio.imageVersions.find(item => item.id === input.versionId)
  if (!version) return fail("找不到要核对的图片版本。")
  if (version.slot !== "turn" && version.slot !== "ending") {
    return fail("只能核对“转”或“合”槽位的漫画图。")
  }
  if (version.recordOrigin === "lesson4-upload") {
    return fail("课时 4 新上传的图片已在上传时核对过提示词，无需使用旧图补核对。")
  }
  const note = input.note ?? ""
  if (note.length > MODULE2_FIELD_LIMITS.note || EMBEDDED_BINARY_PATTERN.test(note)) {
    return fail(`补核对说明不能超过 ${MODULE2_FIELD_LIMITS.note} 个字，也不能包含图片数据。`)
  }

  let actualPromptText: string | null = null
  if (input.status === "confirmed-existing") {
    if (normalizeModule2Lesson3Text(version.prompt) === "") {
      return fail("这张旧图原本没有留存提示词，请选择“从外部记录补录”或“无法核实”。")
    }
    actualPromptText = version.prompt
  } else if (input.status === "supplemented") {
    const rawActual = input.actualPromptText ?? ""
    if (rawActual.length > MODULE2_FIELD_LIMITS.prompt || EMBEDDED_BINARY_PATTERN.test(rawActual)) {
      return fail(`实际提示词不能超过 ${MODULE2_FIELD_LIMITS.prompt} 个字，也不能包含图片数据。`)
    }
    if (normalizeModule2Lesson3Text(rawActual) === "") {
      return fail("补录提示词时，请填写从外部工具核实到的实际提示词。")
    }
    actualPromptText = rawActual
  }

  const entry: Lesson3VersionPromptReview = {
    status: input.status,
    originalPromptSnapshot: version.prompt,
    actualPromptText,
    reviewedAt: now,
    note,
  }

  const isSelectedTurn = portfolio.selectedVersions.turn === version.id
  const isSelectedEnding = portfolio.selectedVersions.ending === version.id
  let nextReviews = lesson4.panelReviews
  if (input.status === "unknown") {
    if (isSelectedTurn && nextReviews.turn?.versionId === version.id) {
      nextReviews = { ...nextReviews, turn: null }
    }
    if (isSelectedEnding && nextReviews.ending?.versionId === version.id) {
      nextReviews = { ...nextReviews, ending: null }
    }
  }

  return {
    ok: true,
    portfolio: commit(portfolio, {
      ...lesson4,
      panelReviews: nextReviews,
      versionPromptReviews: {
        ...lesson4.versionPromptReviews,
        [version.id]: entry,
      },
      check1: isSelectedTurn || isSelectedEnding
        ? { ...lesson4.check1, confirmedAt: null, selectedPanels: null }
        : lesson4.check1,
    }, options),
  }
}

export function verifyModule2Lesson4PanelStepReady(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  const slotLabel = slot === "turn" ? "第 3 格“转”" : "第 4 格“合”"
  if (!lesson4PanelDescriptionConfirmed(lesson4.panels[slot])) {
    return fail(`请先在第 1 小步确认${slotLabel}的画面描述。`)
  }
  const selectedId = portfolio.selectedVersions[slot]
  if (!selectedId) {
    return fail(`请先为${slotLabel}选定一张画面。`)
  }
  const version = portfolio.imageVersions.find(item => item.id === selectedId)
  if (!version) {
    return fail(`找不到${slotLabel}当前选定的图片版本。`)
  }
  const promptCheck = verifyModule2Lesson4VersionPrompt(version, lesson4)
  if (!promptCheck.verified) {
    return fail(
      promptCheck.reason === "unknown"
        ? `当前选定的${slotLabel}图片标记为“无法核实提示词”，请补录实际提示词或改选其他已核对版本。`
        : `请先完成${slotLabel}所选图片的提示词核对。`,
    )
  }
  if (lesson4PanelReviewMatches(portfolio, slot, options)) {
    return { ok: true, portfolio }
  }
  return confirmModule2Lesson4PanelReview(portfolio, slot, now, options)
}

export function setModule2Lesson4Check1Text(
  portfolio: Module2Portfolio,
  text: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  if (text.length > MODULE2_FIELD_LIMITS.connectionText) {
    return fail("Check 1 说明太长了，请缩短后再保存。")
  }
  if (EMBEDDED_BINARY_PATTERN.test(text)) {
    return fail("Check 1 说明中不能包含图片数据或临时地址。")
  }
  if (lesson4.check1.text === text) return { ok: true, portfolio }
  const semanticChanged = normalizeModule2Lesson3Text(lesson4.check1.text) !== normalizeModule2Lesson3Text(text)
  return {
    ok: true,
    portfolio: commit(portfolio, {
      ...lesson4,
      check1: {
        ...lesson4.check1,
        text,
        confirmedAt: semanticChanged ? null : lesson4.check1.confirmedAt,
        selectedPanels: semanticChanged ? null : lesson4.check1.selectedPanels,
      },
    }, options),
  }
}

export function updateModule2Lesson4VersionChoiceReview(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  input: {
    comparisonVersionId: string
    selectedVersionId?: string
    adjustmentSummary: string
    choiceReason: string
  },
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  const selectedId = input.selectedVersionId ?? portfolio.selectedVersions[slot]
  if (!selectedId) return fail("请先选定本格当前画面。")
  if (input.comparisonVersionId === selectedId) return fail("对比用的画面需要选择另一版。")
  const sourceId = portfolio.sourceSnapshot?.id
  const comparison = portfolio.imageVersions.find(item => item.id === input.comparisonVersionId)
  if (!comparison || comparison.slot !== slot || !sourceId || comparison.sourceSnapshotId !== sourceId) {
    return fail("对比版本不属于当前故事的这一格。")
  }
  if (
    input.adjustmentSummary.length > MODULE2_FIELD_LIMITS.note
    || input.choiceReason.length > MODULE2_FIELD_LIMITS.note
    || EMBEDDED_BINARY_PATTERN.test(input.adjustmentSummary)
    || EMBEDDED_BINARY_PATTERN.test(input.choiceReason)
  ) {
    return fail("对比说明内容过长或包含非法图片数据。")
  }
  const entry: Lesson3VersionChoiceReview = {
    comparisonVersionId: input.comparisonVersionId,
    selectedVersionId: selectedId,
    adjustmentSummary: input.adjustmentSummary,
    choiceReason: input.choiceReason,
    updatedAt: now,
  }
  return {
    ok: true,
    portfolio: commit(portfolio, {
      ...lesson4,
      check1: {
        ...lesson4.check1,
        confirmedAt: null,
        selectedPanels: null,
        versionChoiceReviews: {
          ...lesson4.check1.versionChoiceReviews,
          [slot]: entry,
        },
      },
    }, options),
  }
}

/**
 * 本课改用另一张角色参考图。只写 workingReferenceVersionId，不改根上的角色选图。
 * 版本必须是当前故事快照里的角色参考图。
 */
export function selectModule2Lesson4ReferenceVersion(
  portfolio: Module2Portfolio,
  versionId: string,
): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  const sourceId = portfolio.sourceSnapshot?.id
  const version = portfolio.imageVersions.find(item => item.id === versionId)
  if (!version || version.slot !== "character-reference") return fail("请选择一张角色参考图。")
  if (!sourceId || version.sourceSnapshotId !== sourceId) return fail("这张角色参考图不属于当前故事。")
  const lesson3Ref = getModule2Lesson3EffectiveReferenceVersionId(portfolio)
  const next = versionId === lesson3Ref ? null : versionId
  if ((lesson4.workingReferenceVersionId ?? null) === next) return { ok: true, portfolio }
  return {
    ok: true,
    portfolio: commit(portfolio, { ...lesson4, workingReferenceVersionId: next }),
  }
}

export function resetModule2Lesson4ReferenceVersion(portfolio: Module2Portfolio): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  if (!lesson4.workingReferenceVersionId) return { ok: true, portfolio }
  return {
    ok: true,
    portfolio: commit(portfolio, { ...lesson4, workingReferenceVersionId: null }),
  }
}

export interface Module2Lesson4SharedSettingsInput {
  characterLabel: string
  traits: readonly string[]
  visualWords: readonly string[]
  palette: readonly Lesson2PaletteColor[]
  supportingNote?: string
}

/** 只写入课时 4 的共同设定副本。和课时 3 当时生效的设定一致时收成 null，不改课时 2 或课时 3。 */
export function setModule2Lesson4WorkingSharedSettings(
  portfolio: Module2Portfolio,
  input: Module2Lesson4SharedSettingsInput,
  now: string,
): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  if (input.characterLabel.length > MODULE2_FIELD_LIMITS.characterLabel) {
    return fail(`主要角色名称不能超过 ${MODULE2_FIELD_LIMITS.characterLabel} 个字。`)
  }
  if (EMBEDDED_BINARY_PATTERN.test(input.characterLabel)) return fail("角色名称中不能包含图片数据或临时地址。")
  const characterLabel = normalizeModule2Lesson2Text(input.characterLabel)
  if (characterLabel === "") return fail("请填写主要角色名称。")
  for (const trait of input.traits) {
    if (trait.length > MODULE2_FIELD_LIMITS.trait || EMBEDDED_BINARY_PATTERN.test(trait)) {
      return fail("外观特征太长，或里面包含了图片数据。")
    }
  }
  const traits = normalizeModule2Lesson2List(input.traits)
  if (traits.length < 3 || traits.length > 5) return fail("请填写 3—5 条不重复的外观特征。")
  for (const word of input.visualWords) {
    if (word.length > MODULE2_FIELD_LIMITS.visualWord || EMBEDDED_BINARY_PATTERN.test(word)) {
      return fail("视觉方向词太长，或里面包含了图片数据。")
    }
  }
  const visualWords = normalizeModule2Lesson2List(input.visualWords)
  if (visualWords.length < 2 || visualWords.length > 3) return fail("请保留 2—3 个不重复的视觉方向词。")
  const supportingNote = input.supportingNote ?? lesson4.workingSharedSettings?.supportingNote ?? ""
  if (supportingNote.length > MODULE2_FIELD_LIMITS.supportingNote || EMBEDDED_BINARY_PATTERN.test(supportingNote)) {
    return fail("配角说明不正确，或里面包含了图片数据。")
  }
  if (input.palette.length < 3 || input.palette.length > 5) return fail("请配置 3—5 个整体配色。")
  const palette: Lesson2PaletteColor[] = []
  const seen = new Set<string>()
  for (const [index, color] of input.palette.entries()) {
    const hex = canonicalizeModule2Hex(color.hex)
    if (!hex || seen.has(hex)) return fail(`第 ${index + 1} 个颜色不正确或重复。`)
    if (color.label.length > MODULE2_FIELD_LIMITS.colorLabel || EMBEDDED_BINARY_PATTERN.test(color.label)) {
      return fail("颜色名称不正确。")
    }
    seen.add(hex)
    palette.push({ hex, label: color.label.trim() })
  }
  const candidate: Lesson3WorkingSharedSettings = {
    characterLabel,
    traits,
    supportingNote: supportingNote.trim(),
    visualWords,
    palette,
    referenceStyleId: snapshotModule2Lesson4EffectiveSettings(portfolio)?.referenceStyleId ?? null,
    updatedAt: now,
  }
  const withCandidate: Module2Portfolio = {
    ...portfolio,
    lesson4: { ...lesson4, workingSharedSettings: candidate },
  }
  const nextSnap = snapshotModule2Lesson4EffectiveSettings(withCandidate)
  const lesson3Snap = snapshotModule2Lesson3EffectiveSettings(portfolio)
  const matchesLesson3 = Boolean(nextSnap && lesson3Snap && settingsSnapshotsEqual(nextSnap, lesson3Snap))
  return {
    ok: true,
    portfolio: commit(portfolio, {
      ...lesson4,
      workingSharedSettings: matchesLesson3 ? null : candidate,
    }),
  }
}

export function resetModule2Lesson4WorkingSharedSettings(portfolio: Module2Portfolio): Module2Lesson4UpdateResult {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return fail("课时 4 还没有开始。")
  if (!lesson4.workingSharedSettings) return { ok: true, portfolio }
  return { ok: true, portfolio: commit(portfolio, { ...lesson4, workingSharedSettings: null }) }
}

export function lesson4RoundSourcesReady(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  options: Module2Lesson4GateOptions = {},
): boolean {
  return lesson4AvailableSourcesComplete(slot, listModule2Lesson4AvailableSources(portfolio, slot, options))
}

export function describeModule2Lesson4RoundDrift(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  options: Module2Lesson4GateOptions = {},
) {
  return inspectModule2Lesson4RoundDrift(portfolio, slot, options)
}
