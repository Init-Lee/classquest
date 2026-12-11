/**
 * 文件说明：课时 5 的入场、草稿、历史回认、新尝试评判和连读确认。
 * 职责：首次开始时重算课时 1—4 的真实门禁并原子写入 entryBaseline；回认默认不改当前四格，只有显式替换才更新根级 selectedVersions。轮次正文只追加到根级 iterations。完成前重验入场四格、当前四格和两轮前后图。
 * 更新触发：入场条件、回认去重、选版提升、出图轮次保留、五关新草稿或连读完成条件变化时，需要同步更新本文件、lesson5-selectors.ts 与回归测试。
 */

import { computeModule2Lesson3Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  computeModule2Lesson4Gates,
  getModule2Lesson4EffectiveReferenceVersion,
  type Module2Lesson4GateOptions,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  canEnterModule2Lesson5ReadThrough,
  deriveModule2Lesson5ReviewNeeded,
  isLesson5PanelAssetReadable,
  isLesson5SubstantiveText,
  lesson5ReviewBlocksProgress,
  lesson5UnorderedPairKey,
  listCountedLesson5Rounds,
  scanModule2Lesson5HistoricalCandidates,
  syncModule2Lesson5Flags,
  verifyLesson5CriticalAssetsOnce,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import { lesson5PanelVersionId } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-projection"
import {
  createModule2Id,
  MODULE2_FOUR_PARTS,
  type FourPart,
  type Lesson5ActiveDraft,
  type Lesson5EntryBaseline,
  type Lesson5GenerationRoundBasis,
  type Lesson5PanelSet,
  type Lesson5PanelSlot,
  type Module2Lesson5State,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

export type Module2Lesson5UpdateResult =
  | {
      ok: true
      portfolio: Module2Portfolio
      outcome?: "initialized" | "already-started" | "kept" | "recorded" | "retargeted" | "verified" | "duplicate" | "same-image"
    }
  | { ok: false; reason: string }

export type Lesson5UploadBasisDecision = "keep-original-round" | "start-new-round"

const PANEL_LABEL: Record<FourPart, string> = {
  opening: "起",
  development: "承",
  turn: "转",
  ending: "合",
}

function fail(reason: string): { ok: false; reason: string } {
  return { ok: false, reason }
}

function commit(portfolio: Module2Portfolio, lesson5: Module2Lesson5State, options: Module2Lesson4GateOptions = {}): Module2Portfolio {
  return syncModule2Lesson5Flags({ ...portfolio, lesson5 }, options)
}

function versionOf(portfolio: Module2Portfolio, versionId: string | undefined) {
  if (!versionId) return undefined
  return portfolio.imageVersions.find(item => item.id === versionId)
}

function emptyLesson5(now: string, sourceId: string, baseline: Lesson5EntryBaseline): Module2Lesson5State {
  return {
    contentVersion: 2,
    startedAt: now,
    step: 1,
    completed: false,
    completedAt: null,
    boundSourceSnapshotId: sourceId,
    entryBaseline: baseline,
    activeDraft: null,
    pendingGenerationRound: null,
    roundBindings: [],
    selectionPromotions: [],
    readThrough: { text: "", confirmedAt: null },
    completionSnapshot: null,
    reviewNeeded: { source: false, lesson3Confirmation: false, check1: false, baselineImages: false },
  }
}

/**
 * 不看 completed 缓存。课时 3、4 的门禁、四格和角色参考图必须当时还能打开，Check 1 必须指向当前这四格。
 */
export function assessModule2Lesson5Entry(
  portfolio: Module2Portfolio,
  options: Module2Lesson4GateOptions = {},
): { ok: true; baseline: Lesson5EntryBaseline } | { ok: false; reason: string } {
  if (!computeModule2Lesson3Gates(portfolio, options).completed) {
    return fail("请先真正完成课时 1、2、3。只把完成标记改成已完成，不能开始课时 5。")
  }
  if (!computeModule2Lesson4Gates(portfolio, options).completed) {
    return fail("请先真正完成课时 4 的四格连读。只把完成标记改成已完成，不能开始课时 5。")
  }
  const sourceId = portfolio.sourceSnapshot?.id
  const lesson3 = portfolio.lesson3
  const lesson4 = portfolio.lesson4
  const reference = getModule2Lesson4EffectiveReferenceVersion(portfolio, options)
  if (!sourceId || !lesson3 || !lesson4 || !reference) {
    return fail("角色参考图或当前故事还不完整，暂时不能从这四格开始。")
  }
  const confirmedAt = lesson3.connectionReview.confirmedAt
  const selectedPair = lesson3.connectionReview.selectedPair
  const check1 = lesson4.check1
  if (!confirmedAt || !selectedPair || !check1.confirmedAt || !check1.selectedPanels || check1.text.trim() === "") {
    return fail("课时 3 的衔接确认或课时 4 的 Check 1 还不完整。")
  }
  const panels = check1.selectedPanels
  const selected: Lesson5PanelSet = {
    openingVersionId: portfolio.selectedVersions.opening ?? "",
    developmentVersionId: portfolio.selectedVersions.development ?? "",
    turnVersionId: portfolio.selectedVersions.turn ?? "",
    endingVersionId: portfolio.selectedVersions.ending ?? "",
  }
  if (
    selected.openingVersionId !== panels.openingVersionId
    || selected.developmentVersionId !== panels.developmentVersionId
    || selected.turnVersionId !== panels.turnVersionId
    || selected.endingVersionId !== panels.endingVersionId
  ) {
    return fail("当前四格和课时 4 当时确认的 Check 1 不一致，请先回到课时 4 重新确认。")
  }
  for (const slot of MODULE2_FOUR_PARTS) {
    const version = versionOf(portfolio, lesson5PanelVersionId(panels, slot))
    if (!isLesson5PanelAssetReadable(portfolio, version, options) || version.slot !== slot || version.sourceSnapshotId !== sourceId) {
      return fail(`暂时读不到第「${PANEL_LABEL[slot]}」格，请先恢复这张图再开始课时 5。`)
    }
  }
  return {
    ok: true,
    baseline: {
      sourceSnapshotId: sourceId,
      lesson3ConfirmedAt: confirmedAt,
      lesson3SelectedPair: {
        openingVersionId: selectedPair.openingVersionId,
        developmentVersionId: selectedPair.developmentVersionId,
      },
      check1ConfirmedAt: check1.confirmedAt,
      check1TextSnapshot: check1.text,
      initialPanels: { ...panels },
    },
  }
}

export function initializeModule2Lesson5(
  portfolio: Module2Portfolio,
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson5UpdateResult {
  if (portfolio.lesson5) return { ok: true, outcome: "already-started", portfolio }
  const entry = assessModule2Lesson5Entry(portfolio, options)
  if (!entry.ok) return entry
  const sourceId = portfolio.sourceSnapshot?.id
  if (!sourceId) return fail("请先确认这一课的小说。")
  return {
    ok: true,
    outcome: "initialized",
    portfolio: commit(portfolio, emptyLesson5(now, sourceId, entry.baseline), options),
  }
}

export interface Lesson5DraftInput {
  slot: Lesson5PanelSlot
  problem?: string
  changedConditions?: string
  keepNote?: string
  evidence?: string
  promptDraft?: string
  actualPromptText?: string | null
  actualPromptStatus?: Lesson5ActiveDraft["actualPromptStatus"]
  referenceAssetIds?: string[]
  noReferenceAttached?: boolean
  choice?: Lesson5ActiveDraft["choice"]
  choiceReason?: string
}

export function setModule2Lesson5ActiveDraft(
  portfolio: Module2Portfolio,
  input: Lesson5DraftInput,
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson5UpdateResult {
  const lesson5 = portfolio.lesson5
  if (!lesson5) return fail("课时 5 还没有开始。")
  const pending = lesson5.pendingGenerationRound
  if (pending && pending.slot !== input.slot) {
    return fail("上一轮作画还没保存。请先按当时的依据保存，或明确改用当前画面重新准备。")
  }
  const beforeId = portfolio.selectedVersions[input.slot]
  const before = versionOf(portfolio, beforeId)
  if (!beforeId || !before || before.slot !== input.slot) return fail("请先选定这一格还能打开的画面。")
  const current = lesson5.activeDraft
  const previousConsumed = Boolean(
    current && lesson5.roundBindings.some(item => item.reclaimSourceKey === `lesson5:${current.operationId}`),
  )
  const status = input.actualPromptStatus ?? (previousConsumed ? "draft" : current?.actualPromptStatus ?? "draft")
  const promptText = input.actualPromptText === undefined
    ? (previousConsumed ? null : current?.actualPromptText ?? null)
    : input.actualPromptText
  if (status === "unknown" && promptText !== null) {
    return fail("未能核实的提示词要保持未知，不能补成一条新的历史提示词。")
  }
  const carry = current && !previousConsumed ? current : null
  const draft: Lesson5ActiveDraft = {
    operationId: pending?.operationId ?? (previousConsumed ? createModule2Id("m2op") : current?.operationId ?? createModule2Id("m2op")),
    slot: input.slot,
    beforeVersionId: pending?.beforeVersionId ?? beforeId,
    roundBasisVersionId: pending?.roundBasisVersionId ?? beforeId,
    problem: input.problem ?? carry?.problem ?? "",
    changedConditions: input.changedConditions ?? carry?.changedConditions ?? "",
    keepNote: input.keepNote ?? carry?.keepNote ?? "",
    evidence: input.evidence ?? carry?.evidence ?? "",
    promptDraft: input.promptDraft ?? carry?.promptDraft ?? "",
    actualPromptText: status === "unknown" ? null : promptText,
    actualPromptStatus: status,
    referenceAssetIds: input.referenceAssetIds ? [...input.referenceAssetIds] : [...(carry?.referenceAssetIds ?? [])],
    noReferenceAttached: input.noReferenceAttached ?? carry?.noReferenceAttached ?? false,
    candidateAfterVersionId: carry?.slot === input.slot ? carry.candidateAfterVersionId : null,
    choice: input.choice === undefined ? (carry?.slot === input.slot ? carry.choice ?? null : null) : input.choice,
    choiceReason: input.choiceReason ?? (carry?.slot === input.slot ? carry.choiceReason : ""),
    updatedAt: now,
  }
  return { ok: true, portfolio: commit(portfolio, { ...lesson5, activeDraft: draft }, options) }
}

function buildRound(
  portfolio: Module2Portfolio,
  slot: Lesson5PanelSlot,
  now: string,
  options: Module2Lesson4GateOptions,
): Lesson5GenerationRoundBasis | null {
  const sourceId = portfolio.sourceSnapshot?.id
  const versionId = portfolio.selectedVersions[slot]
  const version = versionOf(portfolio, versionId)
  const draft = portfolio.lesson5?.activeDraft
  if (!sourceId || !versionId || !version || version.slot !== slot || version.sourceSnapshotId !== sourceId) return null
  if (!isLesson5PanelAssetReadable(portfolio, version, options)) return null
  const sameSlotDraft = draft?.slot === slot ? draft : null
  return {
    roundId: createModule2Id("m2r5"),
    operationId: sameSlotDraft?.operationId ?? createModule2Id("m2op"),
    createdAt: now,
    sourceSnapshotId: sourceId,
    slot,
    beforeVersionId: versionId,
    roundBasisVersionId: versionId,
    beforeMainAssetId: version.mainAssetId,
    problem: sameSlotDraft?.problem ?? "",
    changedConditions: sameSlotDraft?.changedConditions ?? "",
    keepNote: sameSlotDraft?.keepNote ?? "",
    promptDraft: sameSlotDraft?.promptDraft ?? "",
  }
}

export function rememberModule2Lesson5GenerationRound(
  portfolio: Module2Portfolio,
  slot: Lesson5PanelSlot,
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson5UpdateResult {
  const lesson5 = portfolio.lesson5
  if (!lesson5) return fail("课时 5 还没有开始。")
  if (lesson5.pendingGenerationRound) return { ok: true, outcome: "kept", portfolio }
  const round = buildRound(portfolio, slot, now, options)
  if (!round) return fail("这一格的画面暂时读不到，不能记下这一轮的依据。")
  return { ok: true, outcome: "recorded", portfolio: commit(portfolio, { ...lesson5, pendingGenerationRound: round }, options) }
}

export function retargetModule2Lesson5GenerationRound(
  portfolio: Module2Portfolio,
  slot: Lesson5PanelSlot,
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson5UpdateResult {
  const lesson5 = portfolio.lesson5
  if (!lesson5) return fail("课时 5 还没有开始。")
  const round = buildRound(portfolio, slot, now, options)
  if (!round) return fail("当前选图还不齐，暂时不能按新的依据开始一轮。")
  return { ok: true, outcome: "retargeted", portfolio: commit(portfolio, { ...lesson5, pendingGenerationRound: round }, options) }
}

export function inspectModule2Lesson5RoundDrift(portfolio: Module2Portfolio): {
  status: "missing" | "aligned" | "drifted"
  message: string | null
} {
  const pending = portfolio.lesson5?.pendingGenerationRound
  if (!pending) return { status: "missing", message: null }
  const current = portfolio.selectedVersions[pending.slot] ?? null
  if (current === pending.roundBasisVersionId) return { status: "aligned", message: null }
  return {
    status: "drifted",
    message: "这一轮作画时依据的画面和现在选的不一样。可以按当时的依据保存，或用当前选图重新准备。",
  }
}

export function resolveModule2Lesson5UploadBasis(
  portfolio: Module2Portfolio,
  slot: Lesson5PanelSlot,
  decision: Lesson5UploadBasisDecision,
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson5UpdateResult & { round?: Lesson5GenerationRoundBasis } {
  const lesson5 = portfolio.lesson5
  if (!lesson5) return fail("课时 5 还没有开始。")
  if (decision === "keep-original-round") {
    const round = lesson5.pendingGenerationRound
    if (!round || round.slot !== slot) return fail("还没有留下这一格的作画依据，请先进入外部工具生成。")
    return { ok: true, outcome: "kept", portfolio, round }
  }
  const retargeted = retargetModule2Lesson5GenerationRound(portfolio, slot, now, options)
  if (!retargeted.ok) return retargeted
  const round = retargeted.portfolio.lesson5?.pendingGenerationRound
  if (!round) return fail("没能按当前选图开始新的一轮。")
  return { ok: true, outcome: "retargeted", portfolio: retargeted.portfolio, round }
}

function alreadyCountedPair(
  portfolio: Module2Portfolio,
  sourceId: string,
  slot: FourPart,
  mainA: string,
  mainB: string,
  sourceKey: string,
  options: Module2Lesson4GateOptions,
): boolean {
  const pairKey = `${sourceId}\n${slot}\n${lesson5UnorderedPairKey(mainA, mainB)}`
  return listCountedLesson5Rounds(portfolio, options).some(round =>
    round.binding.reclaimSourceKey === sourceKey
    || `${round.binding.sourceSnapshotId}\n${round.binding.slot}\n${round.unorderedPairKey}` === pairKey,
  )
}

function promoteSelection(
  lesson5: Module2Lesson5State,
  portfolio: Module2Portfolio,
  slot: FourPart,
  versionId: string,
  now: string,
): { lesson5: Module2Lesson5State; selectedVersions: Module2Portfolio["selectedVersions"] } {
  const previous = portfolio.selectedVersions[slot] ?? lesson5PanelVersionId(lesson5.entryBaseline.initialPanels, slot)
  if (previous === versionId) return { lesson5, selectedVersions: portfolio.selectedVersions }
  const selectionPromotions = [
    ...lesson5.selectionPromotions.filter(item => !(item.slot === slot && item.versionId === versionId)),
    { slot, versionId, previousVersionId: previous, promotedAt: now },
  ]
  return {
    lesson5: { ...lesson5, selectionPromotions },
    selectedVersions: { ...portfolio.selectedVersions, [slot]: versionId },
  }
}

export interface Lesson5HistoricalVerifyInput {
  reclaimSourceKey: string
  beforeVersionId: string
  afterVersionId: string
  problem: string
  changedConditions: string
  evidence: string
  choiceReason: string
  selectedVersionId: string
  replaceCurrent?: boolean
}

export function verifyModule2Lesson5HistoricalRound(
  portfolio: Module2Portfolio,
  input: Lesson5HistoricalVerifyInput,
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson5UpdateResult {
  const lesson5 = portfolio.lesson5
  const sourceId = portfolio.sourceSnapshot?.id
  if (!lesson5 || !sourceId) return fail("课时 5 还没有开始。")
  if (lesson5ReviewBlocksProgress(deriveModule2Lesson5ReviewNeeded(portfolio, options))) {
    return fail("故事来源、课时 3 确认或 Check 1 已经变了，请先看清楚哪一项变了，再回认旧修改。")
  }
  const candidate = scanModule2Lesson5HistoricalCandidates(portfolio, options)
    .candidates.find(item => item.reclaimSourceKey === input.reclaimSourceKey)
  if (!candidate || candidate.sourceSnapshotId !== sourceId) {
    return fail("这条记录不属于当前故事的这一格，不能回认。")
  }
  const pairIds = new Set([candidate.leftVersionId, candidate.rightVersionId])
  if (!pairIds.has(input.beforeVersionId) || !pairIds.has(input.afterVersionId)) {
    return fail("请在原来这一对画面里确认修改前和当时的尝试。")
  }
  const before = versionOf(portfolio, input.beforeVersionId)
  const after = versionOf(portfolio, input.afterVersionId)
  if (
    !before || !after
    || before.slot !== candidate.slot
    || after.slot !== candidate.slot
    || !isLesson5PanelAssetReadable(portfolio, before, options)
    || !isLesson5PanelAssetReadable(portfolio, after, options)
  ) {
    return fail("这两张图里有暂时读不到的，只能留作过程，不能计成一轮。")
  }
  if (before.id === after.id || before.mainAssetId === after.mainAssetId) {
    return { ok: true, outcome: "same-image", portfolio }
  }
  if (input.selectedVersionId !== before.id && input.selectedVersionId !== after.id) {
    return fail("最后选用的必须是修改前或这次尝试其中一张。")
  }
  if (
    !isLesson5SubstantiveText(input.problem)
    || !isLesson5SubstantiveText(input.changedConditions)
    || !isLesson5SubstantiveText(input.evidence)
    || !isLesson5SubstantiveText(input.choiceReason)
  ) {
    return fail("请写清当时的读图问题、实际调整、画面依据和选择理由。只写「好看」还不能计成一轮。")
  }
  if (alreadyCountedPair(portfolio, sourceId, candidate.slot, before.mainAssetId, after.mainAssetId, input.reclaimSourceKey, options)) {
    return { ok: true, outcome: "duplicate", portfolio }
  }
  const iterationId = createModule2Id("m2it")
  const iteration = {
    id: iterationId,
    problem: input.problem.trim(),
    evidence: input.evidence.trim(),
    changedConditions: input.changedConditions.trim(),
    beforeVersionId: before.id,
    afterVersionId: after.id,
    judgment: input.choiceReason.trim(),
    selectedVersionId: input.selectedVersionId,
    createdAt: now,
  }
  let nextLesson5: Module2Lesson5State = {
    ...lesson5,
    roundBindings: [
      ...lesson5.roundBindings,
      {
        iterationId,
        sourceSnapshotId: sourceId,
        slot: candidate.slot,
        reclaimSourceKey: input.reclaimSourceKey,
        unorderedPairKey: lesson5UnorderedPairKey(before.mainAssetId, after.mainAssetId),
        beforeVersionId: before.id,
        afterVersionId: after.id,
        verifiedAt: now,
        countsAsRound: true,
        replacedCurrentSelection: input.replaceCurrent === true,
      },
    ],
  }
  let selectedVersions = portfolio.selectedVersions
  if (input.replaceCurrent === true) {
    const promoted = promoteSelection(nextLesson5, portfolio, candidate.slot, input.selectedVersionId, now)
    nextLesson5 = promoted.lesson5
    selectedVersions = promoted.selectedVersions
  }
  return {
    ok: true,
    outcome: "verified",
    portfolio: commit({
      ...portfolio,
      selectedVersions,
      iterations: [...portfolio.iterations, iteration],
    }, nextLesson5, options),
  }
}

export interface Lesson5AttemptInput {
  afterVersionId: string
  problem: string
  changedConditions: string
  evidence: string
  choiceReason: string
  choice: "adopt-attempt" | "keep-before"
}

/** 新尝试的正文写入根级 iterations。采用新版才提升当前格；保留修改前不改根级选图。 */
export function commitModule2Lesson5Attempt(
  portfolio: Module2Portfolio,
  input: Lesson5AttemptInput,
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson5UpdateResult {
  const lesson5 = portfolio.lesson5
  const draft = lesson5?.activeDraft
  const sourceId = portfolio.sourceSnapshot?.id
  if (!lesson5 || !draft || !sourceId) return fail("请先选定要改的一格并写下这一轮草稿。")
  if (lesson5ReviewBlocksProgress(deriveModule2Lesson5ReviewNeeded(portfolio, options))) {
    return fail("前面的来源或 Check 1 变了，这一轮先不要写入。草稿还在。")
  }
  const before = versionOf(portfolio, draft.beforeVersionId)
  const after = versionOf(portfolio, input.afterVersionId)
  if (!before || !after || before.slot !== draft.slot || after.slot !== draft.slot) {
    return fail("修改前和这次尝试必须是同一格的两张图。")
  }
  if (before.sourceSnapshotId !== sourceId || after.sourceSnapshotId !== sourceId) {
    return fail("这张图不属于当前故事，不能写入这一轮。")
  }
  if (!isLesson5PanelAssetReadable(portfolio, before, options) || !isLesson5PanelAssetReadable(portfolio, after, options)) {
    return fail("修改前或这次尝试的图暂时读不到。")
  }
  if (before.id === after.id || before.mainAssetId === after.mainAssetId) {
    return { ok: true, outcome: "same-image", portfolio }
  }
  if (
    !isLesson5SubstantiveText(input.problem)
    || !isLesson5SubstantiveText(input.changedConditions)
    || !isLesson5SubstantiveText(input.evidence)
    || !isLesson5SubstantiveText(input.choiceReason)
  ) {
    return fail("请写清读图问题、实际调整、画面依据和选择理由。只写「好看」还不能计成一轮。")
  }
  const sourceKey = `lesson5:${draft.operationId}`
  if (alreadyCountedPair(portfolio, sourceId, draft.slot, before.mainAssetId, after.mainAssetId, sourceKey, options)) {
    return { ok: true, outcome: "duplicate", portfolio }
  }
  const selectedVersionId = input.choice === "adopt-attempt" ? after.id : before.id
  const iterationId = createModule2Id("m2it")
  let nextLesson5: Module2Lesson5State = {
    ...lesson5,
    activeDraft: {
      ...draft,
      problem: input.problem.trim(),
      changedConditions: input.changedConditions.trim(),
      evidence: input.evidence.trim(),
      choiceReason: input.choiceReason.trim(),
      choice: input.choice,
      candidateAfterVersionId: after.id,
      updatedAt: now,
    },
    pendingGenerationRound: lesson5.pendingGenerationRound?.operationId === draft.operationId
      ? null
      : lesson5.pendingGenerationRound,
    roundBindings: [
      ...lesson5.roundBindings,
      {
        iterationId,
        sourceSnapshotId: sourceId,
        slot: draft.slot,
        reclaimSourceKey: sourceKey,
        unorderedPairKey: lesson5UnorderedPairKey(before.mainAssetId, after.mainAssetId),
        beforeVersionId: before.id,
        afterVersionId: after.id,
        verifiedAt: now,
        countsAsRound: true,
        replacedCurrentSelection: input.choice === "adopt-attempt",
      },
    ],
  }
  let selectedVersions = portfolio.selectedVersions
  if (input.choice === "adopt-attempt") {
    const promoted = promoteSelection(nextLesson5, portfolio, draft.slot, selectedVersionId, now)
    nextLesson5 = promoted.lesson5
    selectedVersions = promoted.selectedVersions
  }
  return {
    ok: true,
    outcome: "verified",
    portfolio: commit({
      ...portfolio,
      selectedVersions,
      iterations: [...portfolio.iterations, {
        id: iterationId,
        problem: input.problem.trim(),
        evidence: input.evidence.trim(),
        changedConditions: input.changedConditions.trim(),
        beforeVersionId: before.id,
        afterVersionId: after.id,
        judgment: input.choiceReason.trim(),
        selectedVersionId,
        createdAt: now,
      }],
    }, nextLesson5, options),
  }
}

export function setModule2Lesson5ReadThroughText(
  portfolio: Module2Portfolio,
  text: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson5UpdateResult {
  const lesson5 = portfolio.lesson5
  if (!lesson5) return fail("课时 5 还没有开始。")
  return {
    ok: true,
    portfolio: commit(portfolio, {
      ...lesson5,
      readThrough: { text, confirmedAt: null },
      completionSnapshot: null,
      completed: false,
      completedAt: null,
    }, options),
  }
}

export function confirmModule2Lesson5ReadThrough(
  portfolio: Module2Portfolio,
  now: string,
  options: Module2Lesson4GateOptions = {},
): Module2Lesson5UpdateResult {
  const lesson5 = portfolio.lesson5
  if (!lesson5) return fail("课时 5 还没有开始。")
  if (!canEnterModule2Lesson5ReadThrough(portfolio, options)) {
    return fail("还没有两轮核实过的修改，或者前面的 Check 1 已经变了。不必为了过关再上传一张。")
  }
  const text = lesson5.readThrough.text.trim()
  if (!isLesson5SubstantiveText(text)) return fail("请写下把四格连起来读之后的判断。")
  const assets = verifyLesson5CriticalAssetsOnce(portfolio, options)
  if (!assets.ok) return fail(assets.issues[0]?.message ?? "关键图片暂时读不到。")
  const counted = listCountedLesson5Rounds(portfolio, options)
  const current = {
    openingVersionId: portfolio.selectedVersions.opening ?? "",
    developmentVersionId: portfolio.selectedVersions.development ?? "",
    turnVersionId: portfolio.selectedVersions.turn ?? "",
    endingVersionId: portfolio.selectedVersions.ending ?? "",
  }
  const next: Module2Lesson5State = {
    ...lesson5,
    readThrough: { text, confirmedAt: now },
    completionSnapshot: {
      confirmedAt: now,
      initialPanels: { ...lesson5.entryBaseline.initialPanels },
      currentPanels: current,
      countedIterationIds: counted.map(round => round.iteration.id),
      readThroughText: text,
    },
    completed: true,
    completedAt: lesson5.completedAt ?? now,
  }
  return { ok: true, outcome: "verified", portfolio: commit(portfolio, next, options) }
}

export function rememberModule2Lesson5Step(
  portfolio: Module2Portfolio,
  step: Module2Lesson5State["step"],
  options: Module2Lesson4GateOptions = {},
): Module2Portfolio {
  if (!portfolio.lesson5) return portfolio
  return syncModule2Lesson5Flags({
    ...portfolio,
    lesson5: { ...portfolio.lesson5, step },
  }, options)
}
