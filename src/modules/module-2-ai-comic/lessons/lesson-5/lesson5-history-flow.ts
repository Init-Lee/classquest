/**
 * 文件说明：课时 5 第 1 关历史核对的显示选择。
 * 职责：决定「我以前改过这一格」要不要出现，以及学生点开后一次只拿出哪一张核对卡。不改计轮，也不自动把三套配对都铺开。
 * 更新触发：历史入口出现条件，或一次只展示一对的规则变化时，需要同步更新本文件与页面回归测试。
 */

import type { Lesson5HistoricalCandidate } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import { isLesson5SubstantiveText } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import type { FourPart } from "@/modules/module-2-ai-comic/domains/portfolio/types"

export interface Lesson5HistorySelection {
  recordKey: string | null
  leftId: string | null
  rightId: string | null
}

/** 这一格已经有另一张图，或有带着选版依据的旧记录时，才给历史入口。单版起步不出现。 */
export function lesson5ShowsHistoryEntry(versionCount: number, evidencedCount: number): boolean {
  return versionCount >= 2 || evidencedCount > 0
}

/** 已有选版依据的记录优先给出来选。只有散列对、四项都空的，不算已经记过的修改。 */
export function lesson5EvidencedHistory(
  candidates: readonly Lesson5HistoricalCandidate[],
  slot: FourPart,
): Lesson5HistoricalCandidate[] {
  return candidates.filter(candidate => {
    if (candidate.slot !== slot) return false
    if (candidate.reclaimSourceKey.startsWith("pair:")) return false
    return isLesson5SubstantiveText(candidate.prefilledChoiceReason)
      || isLesson5SubstantiveText(candidate.prefilledChangedConditions)
      || isLesson5SubstantiveText(candidate.prefilledProblem)
      || isLesson5SubstantiveText(candidate.prefilledEvidence)
  })
}

/**
 * 学生还没选定之前返回 null。
 * 点开一条已有依据，或自己指定两张不同的图之后，只返回这一张核对卡。
 */
export function resolveLesson5HistoryCard(
  candidates: readonly Lesson5HistoricalCandidate[],
  slot: FourPart,
  selection: Lesson5HistorySelection,
): Lesson5HistoricalCandidate | null {
  if (selection.recordKey) {
    return candidates.find(candidate =>
      candidate.slot === slot && candidate.reclaimSourceKey === selection.recordKey,
    ) ?? null
  }
  if (!selection.leftId || !selection.rightId || selection.leftId === selection.rightId) return null
  const wanted = new Set([selection.leftId, selection.rightId])
  return candidates.find(candidate =>
    candidate.slot === slot
    && wanted.has(candidate.leftVersionId)
    && wanted.has(candidate.rightVersionId),
  ) ?? null
}
