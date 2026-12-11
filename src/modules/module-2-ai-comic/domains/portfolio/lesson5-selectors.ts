/**
 * 文件说明：课时 5 的历史候选扫描、无序散列对计轮、入场复核提示和完成前重验。
 * 职责：从同一来源下的根级 iterations、课时 3/4 选版记录和同格异图里找出可回认的一轮；同一张图、A/B 对调、重复来源都不加轮。轮次正文只读根级 iterations。派生完成标记也在这里重算，避免和课时 4 的更新函数绕成环。
 * 更新触发：计轮去重、四要素、未知提示词、入场基线复核、五关解锁、旧四关草稿映射或完成前可读性规则变化时，需要同步更新本文件、lesson5-update.ts 与回归测试。
 */

import {
  isLesson5BaselineProjectionActive,
  lesson5PanelVersionId,
  type Lesson5ProjectionOptions,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-projection"
import {
  MODULE2_FOUR_PARTS,
  type AssetId,
  type FourPart,
  type ImageVersion,
  type Iteration,
  type Lesson5PanelSet,
  type Lesson5ReviewNeeded,
  type Lesson5RoundBinding,
  type Module2Lesson5State,
  type Module2Lesson5StepId,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

const VAGUE_ONLY = /^(?:好看|更好看|很好看|更好看一些|好看一点|更好|好看些)$/

export interface Lesson5PromptFact {
  status: "known" | "unknown"
  text: string | null
}

export interface Lesson5HistoricalCandidate {
  reclaimSourceKey: string
  sourceSnapshotId: string
  slot: FourPart
  leftVersionId: string
  rightVersionId: string
  leftMainAssetId: AssetId
  rightMainAssetId: AssetId
  /** 旧记录里的比较对象和当时选择，不直接当成创作先后。 */
  orderUnverified: boolean
  prefilledProblem: string
  prefilledChangedConditions: string
  prefilledEvidence: string
  prefilledChoiceReason: string
  suggestedSelectedVersionId: string | null
  leftPrompt: Lesson5PromptFact
  rightPrompt: Lesson5PromptFact
  sameImage: boolean
  readable: boolean
  missing: string[]
}

export interface Lesson5ExcludedRecord {
  key: string
  reason: string
}

export interface Lesson5HistoricalScan {
  candidates: Lesson5HistoricalCandidate[]
  excluded: Lesson5ExcludedRecord[]
}

export interface Lesson5AssetIssue {
  code: string
  message: string
}

export interface Lesson5CriticalAssetReport {
  ok: boolean
  issues: Lesson5AssetIssue[]
}

export type Lesson5GateOptions = Lesson5ProjectionOptions

/** 去掉空白和句号后只剩「好看」一类说法时，不能当成一项具体修改依据。 */
export function isLesson5SubstantiveText(value: string): boolean {
  const compact = value.trim().replace(/[\s。！!？?，,、.．]+/g, "")
  if (!compact) return false
  return !VAGUE_ONLY.test(compact)
}

export function lesson5UnorderedPairKey(left: string, right: string): string {
  return left < right ? `${left}\n${right}` : `${right}\n${left}`
}

function versionById(portfolio: Module2Portfolio, versionId: string): ImageVersion | undefined {
  return portfolio.imageVersions.find(item => item.id === versionId)
}

export function isLesson5PanelAssetReadable(
  portfolio: Module2Portfolio,
  version: ImageVersion | undefined,
  options: Lesson5GateOptions = {},
): version is ImageVersion {
  if (!version) return false
  if (options.readabilityVerified === false) return false
  const inventory = new Set(portfolio.assetIds)
  for (const assetId of [version.mainAssetId, version.originalAssetId, ...version.referenceAssetIds]) {
    if (!inventory.has(assetId)) return false
  }
  if (!options.readableAssetIds) return true
  return options.readableAssetIds.has(version.mainAssetId)
    && options.readableAssetIds.has(version.originalAssetId)
}

function isPanelSlot(slot: string): slot is FourPart {
  return (MODULE2_FOUR_PARTS as readonly string[]).includes(slot)
}

/** 未知就保持未知，不把空提示词或补核对里的 unknown 写成一条假的历史提示词。 */
export function describeLesson5VersionPrompt(
  portfolio: Module2Portfolio,
  version: ImageVersion,
): Lesson5PromptFact {
  if (
    version.recordOrigin === "lesson3-upload"
    || version.recordOrigin === "lesson4-upload"
    || version.recordOrigin === "lesson5-upload"
  ) {
    if (version.prompt.trim() !== "" && version.promptConfirmedAt) {
      return { status: "known", text: version.prompt }
    }
    return { status: "unknown", text: null }
  }
  const review = portfolio.lesson4?.versionPromptReviews[version.id]
    ?? portfolio.lesson3?.versionPromptReviews[version.id]
    ?? null
  if (!review || review.status === "unknown") return { status: "unknown", text: null }
  if (review.status === "supplemented") {
    const text = review.actualPromptText?.trim() ? review.actualPromptText : null
    return text ? { status: "known", text } : { status: "unknown", text: null }
  }
  if (version.prompt.trim() !== "" && review.actualPromptText?.trim()) {
    return { status: "known", text: version.prompt }
  }
  return { status: "unknown", text: null }
}

function missingElements(input: {
  problem: string
  changedConditions: string
  evidence: string
  choiceReason: string
  sameImage: boolean
  readable: boolean
  selectedVersionId: string | null
  leftVersionId: string
  rightVersionId: string
}): string[] {
  const missing: string[] = []
  if (!input.readable) missing.push("图失效")
  if (input.sameImage) missing.push("同一张图")
  if (!isLesson5SubstantiveText(input.problem)) missing.push("读图问题")
  if (!isLesson5SubstantiveText(input.changedConditions)) missing.push("实际调整")
  if (!isLesson5SubstantiveText(input.evidence)) missing.push("画面依据")
  if (!isLesson5SubstantiveText(input.choiceReason)) missing.push("选择理由")
  if (
    !input.selectedVersionId
    || (input.selectedVersionId !== input.leftVersionId && input.selectedVersionId !== input.rightVersionId)
  ) {
    missing.push("选择版本")
  }
  return missing
}

function candidateFromVersions(
  portfolio: Module2Portfolio,
  sourceId: string,
  slot: FourPart,
  left: ImageVersion,
  right: ImageVersion,
  sourceKey: string,
  prefill: {
    problem: string
    changedConditions: string
    evidence: string
    choiceReason: string
    selectedVersionId: string | null
    orderUnverified: boolean
  },
  options: Lesson5GateOptions,
): Lesson5HistoricalCandidate {
  const readable = isLesson5PanelAssetReadable(portfolio, left, options)
    && isLesson5PanelAssetReadable(portfolio, right, options)
  const sameImage = left.id === right.id || left.mainAssetId === right.mainAssetId
  return {
    reclaimSourceKey: sourceKey,
    sourceSnapshotId: sourceId,
    slot,
    leftVersionId: left.id,
    rightVersionId: right.id,
    leftMainAssetId: left.mainAssetId,
    rightMainAssetId: right.mainAssetId,
    orderUnverified: prefill.orderUnverified,
    prefilledProblem: prefill.problem,
    prefilledChangedConditions: prefill.changedConditions,
    prefilledEvidence: prefill.evidence,
    prefilledChoiceReason: prefill.choiceReason,
    suggestedSelectedVersionId: prefill.selectedVersionId,
    leftPrompt: describeLesson5VersionPrompt(portfolio, left),
    rightPrompt: describeLesson5VersionPrompt(portfolio, right),
    sameImage,
    readable,
    missing: missingElements({
      problem: prefill.problem,
      changedConditions: prefill.changedConditions,
      evidence: prefill.evidence,
      choiceReason: prefill.choiceReason,
      sameImage,
      readable,
      selectedVersionId: prefill.selectedVersionId,
      leftVersionId: left.id,
      rightVersionId: right.id,
    }),
  }
}

function pairIdentity(candidate: Lesson5HistoricalCandidate): string {
  return lesson5UnorderedPairKey(candidate.leftVersionId, candidate.rightVersionId)
}

export function scanModule2Lesson5HistoricalCandidates(
  portfolio: Module2Portfolio,
  options: Lesson5GateOptions = {},
): Lesson5HistoricalScan {
  const sourceId = portfolio.sourceSnapshot?.id ?? null
  const excluded: Lesson5ExcludedRecord[] = []
  const candidates: Lesson5HistoricalCandidate[] = []
  const seenKeys = new Set<string>()
  if (!sourceId) return { candidates, excluded }

  const push = (candidate: Lesson5HistoricalCandidate | null) => {
    if (!candidate || seenKeys.has(candidate.reclaimSourceKey)) return
    seenKeys.add(candidate.reclaimSourceKey)
    candidates.push(candidate)
  }

  for (const version of portfolio.imageVersions) {
    if (!isPanelSlot(version.slot)) {
      if (version.slot === "character-reference" || version.slot === "other") {
        excluded.push({ key: version.id, reason: "角色参考图或非四格图不参加课时 5 比对" })
      }
      continue
    }
    if (version.sourceSnapshotId !== sourceId) {
      excluded.push({ key: version.id, reason: "属于旧故事草稿" })
    }
  }

  const usable = (versionId: string, slot: FourPart): ImageVersion | null => {
    const version = versionById(portfolio, versionId)
    if (!version || version.slot !== slot || version.sourceSnapshotId !== sourceId) return null
    return version
  }

  for (const iteration of portfolio.iterations) {
    const before = versionById(portfolio, iteration.beforeVersionId)
    const after = versionById(portfolio, iteration.afterVersionId)
    if (!before || !after || !isPanelSlot(before.slot) || before.slot !== after.slot) {
      excluded.push({ key: `iteration:${iteration.id}`, reason: "跨格或版本已找不到" })
      continue
    }
    if (before.sourceSnapshotId !== sourceId || after.sourceSnapshotId !== sourceId) {
      excluded.push({ key: `iteration:${iteration.id}`, reason: "属于旧故事草稿" })
      continue
    }
    push(candidateFromVersions(
      portfolio,
      sourceId,
      before.slot,
      before,
      after,
      `iteration:${iteration.id}`,
      {
        problem: iteration.problem,
        changedConditions: iteration.changedConditions,
        evidence: iteration.evidence,
        choiceReason: iteration.judgment,
        selectedVersionId: iteration.selectedVersionId,
        orderUnverified: true,
      },
      options,
    ))
  }

  const lesson3Reviews = portfolio.lesson3?.connectionReview.versionChoiceReviews
  for (const slot of ["opening", "development"] as const) {
    const review = lesson3Reviews?.[slot]
    if (!review) continue
    const left = usable(review.comparisonVersionId, slot)
    const right = usable(review.selectedVersionId, slot)
    if (!left || !right) {
      excluded.push({ key: `lesson3:${slot}`, reason: "跨源、跨格或版本已找不到" })
      continue
    }
    push(candidateFromVersions(portfolio, sourceId, slot, left, right, `lesson3:${slot}`, {
      problem: "",
      changedConditions: review.adjustmentSummary,
      evidence: "",
      choiceReason: review.choiceReason,
      selectedVersionId: review.selectedVersionId,
      orderUnverified: true,
    }, options))
  }

  const lesson4Reviews = portfolio.lesson4?.check1.versionChoiceReviews
  for (const slot of ["turn", "ending"] as const) {
    const review = lesson4Reviews?.[slot]
    if (!review) continue
    const left = usable(review.comparisonVersionId, slot)
    const right = usable(review.selectedVersionId, slot)
    if (!left || !right) {
      excluded.push({ key: `lesson4:${slot}`, reason: "跨源、跨格或版本已找不到" })
      continue
    }
    push(candidateFromVersions(portfolio, sourceId, slot, left, right, `lesson4:${slot}`, {
      problem: "",
      changedConditions: review.adjustmentSummary,
      evidence: "",
      choiceReason: review.choiceReason,
      selectedVersionId: review.selectedVersionId,
      orderUnverified: true,
    }, options))
  }

  for (const slot of MODULE2_FOUR_PARTS) {
    const versions = portfolio.imageVersions.filter(item =>
      item.slot === slot && item.sourceSnapshotId === sourceId,
    )
    for (let index = 0; index < versions.length; index += 1) {
      for (let next = index + 1; next < versions.length; next += 1) {
        const left = versions[index]
        const right = versions[next]
        if (!left || !right) continue
        const sourceKey = `pair:${slot}:${lesson5UnorderedPairKey(left.id, right.id)}`
        if (candidates.some(item => pairIdentity(item) === lesson5UnorderedPairKey(left.id, right.id) && item.slot === slot)) {
          continue
        }
        push(candidateFromVersions(portfolio, sourceId, slot, left, right, sourceKey, {
          problem: "",
          changedConditions: "",
          evidence: "",
          choiceReason: "",
          selectedVersionId: null,
          orderUnverified: true,
        }, options))
      }
    }
  }

  return { candidates, excluded }
}

export interface Lesson5CountedRound {
  binding: Lesson5RoundBinding
  iteration: Iteration
  unorderedPairKey: string
}

function iterationCounts(
  portfolio: Module2Portfolio,
  iteration: Iteration,
  slot: FourPart,
  sourceId: string,
  options: Lesson5GateOptions,
): boolean {
  const before = versionById(portfolio, iteration.beforeVersionId)
  const after = versionById(portfolio, iteration.afterVersionId)
  if (!before || !after) return false
  if (before.slot !== slot || after.slot !== slot) return false
  if (before.sourceSnapshotId !== sourceId || after.sourceSnapshotId !== sourceId) return false
  if (!isLesson5PanelAssetReadable(portfolio, before, options) || !isLesson5PanelAssetReadable(portfolio, after, options)) {
    return false
  }
  if (before.id === after.id || before.mainAssetId === after.mainAssetId) return false
  if (iteration.selectedVersionId !== before.id && iteration.selectedVersionId !== after.id) return false
  return isLesson5SubstantiveText(iteration.problem)
    && isLesson5SubstantiveText(iteration.changedConditions)
    && isLesson5SubstantiveText(iteration.evidence)
    && isLesson5SubstantiveText(iteration.judgment)
}

/**
 * 已核实轮次从绑定和根级 iterations 重算。
 * 同一来源键，或同一来源、同一格、两张主图散列的无序对，只计一轮。
 */
export function listCountedLesson5Rounds(
  portfolio: Module2Portfolio,
  options: Lesson5GateOptions = {},
): Lesson5CountedRound[] {
  const lesson5 = portfolio.lesson5
  const sourceId = portfolio.sourceSnapshot?.id
  if (!lesson5 || !sourceId) return []
  const seenPairs = new Set<string>()
  const seenSources = new Set<string>()
  const counted: Lesson5CountedRound[] = []
  for (const binding of lesson5.roundBindings) {
    if (binding.sourceSnapshotId !== sourceId) continue
    const iteration = portfolio.iterations.find(item => item.id === binding.iterationId)
    if (!iteration || !iterationCounts(portfolio, iteration, binding.slot, sourceId, options)) continue
    const before = versionById(portfolio, iteration.beforeVersionId)
    const after = versionById(portfolio, iteration.afterVersionId)
    if (!before || !after) continue
    const pairKey = `${sourceId}\n${binding.slot}\n${lesson5UnorderedPairKey(before.mainAssetId, after.mainAssetId)}`
    if (seenPairs.has(pairKey) || seenSources.has(binding.reclaimSourceKey)) continue
    seenPairs.add(pairKey)
    seenSources.add(binding.reclaimSourceKey)
    counted.push({
      binding,
      iteration,
      unorderedPairKey: lesson5UnorderedPairKey(before.mainAssetId, after.mainAssetId),
    })
  }
  return counted
}

export function deriveModule2Lesson5ReviewNeeded(
  portfolio: Module2Portfolio,
  options: Lesson5GateOptions = {},
): Lesson5ReviewNeeded {
  const none: Lesson5ReviewNeeded = {
    source: false,
    lesson3Confirmation: false,
    check1: false,
    baselineImages: false,
  }
  const lesson5 = portfolio.lesson5
  if (!lesson5) return none
  const baseline = lesson5.entryBaseline
  const sourceId = portfolio.sourceSnapshot?.id ?? null
  const lesson3 = portfolio.lesson3
  const lesson4 = portfolio.lesson4
  const source = sourceId !== baseline.sourceSnapshotId
  const lesson3Confirmation = !lesson3
    || lesson3.connectionReview.confirmedAt !== baseline.lesson3ConfirmedAt
    || lesson3.connectionReview.selectedPair?.openingVersionId !== baseline.lesson3SelectedPair.openingVersionId
    || lesson3.connectionReview.selectedPair?.developmentVersionId !== baseline.lesson3SelectedPair.developmentVersionId
  const check1 = !lesson4
    || lesson4.check1.confirmedAt !== baseline.check1ConfirmedAt
    || lesson4.check1.text.trim() !== baseline.check1TextSnapshot.trim()
    || lesson4.check1.selectedPanels?.openingVersionId !== baseline.initialPanels.openingVersionId
    || lesson4.check1.selectedPanels?.developmentVersionId !== baseline.initialPanels.developmentVersionId
    || lesson4.check1.selectedPanels?.turnVersionId !== baseline.initialPanels.turnVersionId
    || lesson4.check1.selectedPanels?.endingVersionId !== baseline.initialPanels.endingVersionId
  let baselineImages = source
  if (!baselineImages) {
    for (const slot of MODULE2_FOUR_PARTS) {
      const version = versionById(portfolio, lesson5PanelVersionId(baseline.initialPanels, slot))
      if (!version || version.slot !== slot || version.sourceSnapshotId !== baseline.sourceSnapshotId) {
        baselineImages = true
        break
      }
      if (!isLesson5PanelAssetReadable(portfolio, version, options)) {
        baselineImages = true
        break
      }
    }
  }
  return { source, lesson3Confirmation, check1, baselineImages }
}

export function lesson5ReviewBlocksProgress(review: Lesson5ReviewNeeded): boolean {
  return review.source || review.lesson3Confirmation || review.check1 || review.baselineImages
}

/** 已核实满两轮时，可以进入连读，不要求本课再上传新图。 */
export function canEnterModule2Lesson5ReadThrough(
  portfolio: Module2Portfolio,
  options: Lesson5GateOptions = {},
): boolean {
  if (!portfolio.lesson5) return false
  if (lesson5ReviewBlocksProgress(deriveModule2Lesson5ReviewNeeded(portfolio, options))) return false
  return listCountedLesson5Rounds(portfolio, options).length >= 2
}

function currentPanelSet(portfolio: Module2Portfolio): Lesson5PanelSet | null {
  const openingVersionId = portfolio.selectedVersions.opening
  const developmentVersionId = portfolio.selectedVersions.development
  const turnVersionId = portfolio.selectedVersions.turn
  const endingVersionId = portfolio.selectedVersions.ending
  if (!openingVersionId || !developmentVersionId || !turnVersionId || !endingVersionId) return null
  return { openingVersionId, developmentVersionId, turnVersionId, endingVersionId }
}

export function verifyLesson5CriticalAssetsOnce(
  portfolio: Module2Portfolio,
  options: Lesson5GateOptions = {},
): Lesson5CriticalAssetReport {
  const issues: Lesson5AssetIssue[] = []
  const lesson5 = portfolio.lesson5
  const sourceId = portfolio.sourceSnapshot?.id
  if (!lesson5 || !sourceId) {
    issues.push({ code: "lesson5", message: "课时 5 还没有从四格开始。" })
    return { ok: false, issues }
  }
  const push = (code: string, label: string) => {
    issues.push({ code, message: `暂时读不到${label}，请重新导入学习包或重新上传这张图。` })
  }
  for (const slot of MODULE2_FOUR_PARTS) {
    const version = versionById(portfolio, lesson5PanelVersionId(lesson5.entryBaseline.initialPanels, slot))
    if (!isLesson5PanelAssetReadable(portfolio, version, options) || version.sourceSnapshotId !== sourceId) {
      push(`baseline-${slot}`, "课时 5 开始时的四格")
    }
  }
  const current = currentPanelSet(portfolio)
  if (!current) {
    push("current", "现在的四格")
  } else {
    for (const slot of MODULE2_FOUR_PARTS) {
      const version = versionById(portfolio, lesson5PanelVersionId(current, slot))
      if (!isLesson5PanelAssetReadable(portfolio, version, options) || version.slot !== slot) {
        push(`current-${slot}`, "现在的四格")
      }
    }
  }
  const counted = listCountedLesson5Rounds(portfolio, options)
  counted.slice(0, 2).forEach((round, index) => {
    const before = versionById(portfolio, round.iteration.beforeVersionId)
    const after = versionById(portfolio, round.iteration.afterVersionId)
    if (!isLesson5PanelAssetReadable(portfolio, before, options)) push(`round-${index}-before`, `第 ${index + 1} 轮修改前的图`)
    if (!isLesson5PanelAssetReadable(portfolio, after, options)) push(`round-${index}-after`, `第 ${index + 1} 轮尝试的图`)
  })
  if (counted.length < 2) {
    issues.push({ code: "rounds", message: "还需要两轮能打开前后图、并且四项依据都写清楚的修改。" })
  }
  return { ok: issues.length === 0, issues }
}

/**
 * 把改版前的四关草稿映射到五关。
 * 只看已经完成的任务：连读是第 5 关，比较是第 4 关，已经出图或准备好轮次是第 3 关，只写了改法是第 2 关。
 * contentVersion 已经是 2 时原样返回，避免把新的第 4 关再当成旧的连读。
 */
export function mapLegacyLesson5FourStep(lesson5: Module2Lesson5State): Module2Lesson5StepId {
  if (lesson5.contentVersion === 2) return lesson5.step
  if (lesson5.step === 4 || lesson5.readThrough.confirmedAt || lesson5.completionSnapshot) return 5
  if (lesson5.step === 3 || lesson5.activeDraft?.candidateAfterVersionId) return 4
  if (lesson5.pendingGenerationRound) return 3
  if (lesson5.step === 2) return 2
  return 1
}

/** 旧四关草稿改记为五关。图片、文字、选版和根上的 selectedVersions 都原样保留。 */
export function applyLesson5FiveStepMigration(
  portfolio: Module2Portfolio,
  options: Lesson5GateOptions = {},
): Module2Portfolio {
  const lesson5 = portfolio.lesson5
  if (!lesson5 || lesson5.contentVersion !== 1) return portfolio
  const step = mapLegacyLesson5FourStep(lesson5)
  return syncModule2Lesson5Flags({
    ...portfolio,
    lesson5: { ...lesson5, contentVersion: 2, step },
  }, options)
}

export function getModule2Lesson5FurthestStep(
  portfolio: Module2Portfolio,
  options: Lesson5GateOptions = {},
): Module2Lesson5StepId {
  const lesson5 = portfolio.lesson5
  if (!lesson5) return 1
  if (lesson5ReviewBlocksProgress(deriveModule2Lesson5ReviewNeeded(portfolio, options))) return 1
  if (canEnterModule2Lesson5ReadThrough(portfolio, options)) return 5
  const draft = lesson5.activeDraft
  const counted = listCountedLesson5Rounds(portfolio, options).length
  if (draft?.candidateAfterVersionId) return 4
  if (
    lesson5.pendingGenerationRound
    || isLesson5SubstantiveText(draft?.changedConditions ?? "")
    || isLesson5SubstantiveText(draft?.promptDraft ?? "")
  ) return 3
  if (isLesson5SubstantiveText(draft?.problem ?? "") || counted >= 1) return 2
  return 1
}

/** 重算课时 5 的完成缓存和复核提示。不删除草稿、轮次正文和已上传图片。 */
export function syncModule2Lesson5Flags(
  portfolio: Module2Portfolio,
  options: Lesson5GateOptions = {},
): Module2Portfolio {
  const lesson5 = portfolio.lesson5
  if (!lesson5) return portfolio
  const reviewNeeded = deriveModule2Lesson5ReviewNeeded(portfolio, options)
  const furthest = getModule2Lesson5FurthestStep(portfolio, options)
  const step: Module2Lesson5StepId = lesson5.step > furthest ? furthest : lesson5.step
  const blocked = lesson5ReviewBlocksProgress(reviewNeeded)
  const assets = verifyLesson5CriticalAssetsOnce(portfolio, options)
  const completed = !blocked
    && lesson5.completionSnapshot !== null
    && lesson5.readThrough.confirmedAt !== null
    && lesson5.readThrough.text.trim() !== ""
    && assets.ok
  const completedAt = completed ? lesson5.completedAt : null
  const sameReview = (Object.keys(reviewNeeded) as Array<keyof Lesson5ReviewNeeded>)
    .every(key => lesson5.reviewNeeded[key] === reviewNeeded[key])
  if (
    lesson5.step === step
    && lesson5.completed === completed
    && lesson5.completedAt === completedAt
    && sameReview
  ) {
    return portfolio
  }
  const next: Module2Lesson5State = { ...lesson5, step, completed, completedAt, reviewNeeded }
  return { ...portfolio, lesson5: next }
}

export function lesson5ProjectionStillProtectsPriorLessons(
  portfolio: Module2Portfolio,
  options: Lesson5GateOptions = {},
): boolean {
  return isLesson5BaselineProjectionActive(portfolio, options)
}

/** 已经点过「从我的四格开始」就可以回来，不因为前课缓存被误判而锁在门外。 */
export function canResumeModule2Lesson5(portfolio: Module2Portfolio | null): boolean {
  return Boolean(portfolio?.lesson5)
}

/**
 * 完成与否只看重算结果。
 * 只把 completed 改成 true、但没有两轮核实和连读确认时，不能当成课时 5 已完成。
 */
export function computeModule2Lesson5Completed(
  portfolio: Module2Portfolio | null,
  options: Lesson5GateOptions = {},
): boolean {
  if (!portfolio?.lesson5) return false
  return syncModule2Lesson5Flags(portfolio, options).lesson5?.completed === true
}
