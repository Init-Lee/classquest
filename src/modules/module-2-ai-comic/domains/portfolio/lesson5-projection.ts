/**
 * 文件说明：课时 5 入场基线的只读投影，以及课时 5 新图是否干扰前课候选计数的判断。
 * 职责：当前选图仍以根级 selectedVersions 为准。只有来源、课时 3 确认、Check 1 和初版图都还对得上，且偏离初版的格子来自课时 5 已登记选版时，才用初版四个版本 ID 造一份内存投影。投影不写回根对象。
 * 更新触发：入场基线匹配条件、选版登记字段，或 lesson5-upload 是否计入课时 3/4 候选数的规则变化时，需要同步更新本文件、lesson3/4 选择器与课时 5 回归测试。
 */

import type {
  AssetId,
  FourPart,
  ImageVersion,
  Lesson5PanelSet,
  Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

export interface Lesson5ProjectionOptions {
  readableAssetIds?: ReadonlySet<AssetId>
  readabilityVerified?: boolean
}

const PANEL_SLOTS: readonly FourPart[] = ["opening", "development", "turn", "ending"]

export function lesson5PanelVersionId(panels: Lesson5PanelSet, slot: FourPart): string {
  if (slot === "opening") return panels.openingVersionId
  if (slot === "development") return panels.developmentVersionId
  if (slot === "turn") return panels.turnVersionId
  return panels.endingVersionId
}

function versionById(portfolio: Module2Portfolio, versionId: string): ImageVersion | undefined {
  return portfolio.imageVersions.find(item => item.id === versionId)
}

function assetReadable(
  portfolio: Module2Portfolio,
  version: ImageVersion,
  options: Lesson5ProjectionOptions,
): boolean {
  if (options.readabilityVerified === false) return false
  const inventory = new Set(portfolio.assetIds)
  for (const assetId of [version.mainAssetId, version.originalAssetId, ...version.referenceAssetIds]) {
    if (!inventory.has(assetId)) return false
  }
  if (!options.readableAssetIds) return true
  return options.readableAssetIds.has(version.mainAssetId)
    && options.readableAssetIds.has(version.originalAssetId)
}

function sameSelectedPair(
  left: { openingVersionId: string; developmentVersionId: string } | null | undefined,
  right: { openingVersionId: string; developmentVersionId: string },
): boolean {
  if (!left) return false
  return left.openingVersionId === right.openingVersionId
    && left.developmentVersionId === right.developmentVersionId
}

function samePanelSet(left: Lesson5PanelSet | null | undefined, right: Lesson5PanelSet): boolean {
  if (!left) return false
  return PANEL_SLOTS.every(slot => lesson5PanelVersionId(left, slot) === lesson5PanelVersionId(right, slot))
}

/**
 * 课时 5 自己的换图不能被当成上游失效。
 * 来源、课时 3 确认时间与选对、Check 1 确认时间、文本和当时四格必须仍与入场基线一致，四张初版图仍可读，
 * 并且当前选图里偏离初版的槽位都有课时 5 的选版登记。
 */
export function isLesson5BaselineProjectionActive(
  portfolio: Module2Portfolio,
  options: Lesson5ProjectionOptions = {},
): boolean {
  const lesson5 = portfolio.lesson5
  const baseline = lesson5?.entryBaseline
  const sourceId = portfolio.sourceSnapshot?.id
  const lesson3 = portfolio.lesson3
  const lesson4 = portfolio.lesson4
  if (!lesson5 || !baseline || !sourceId || !lesson3 || !lesson4) return false
  if (sourceId !== baseline.sourceSnapshotId || lesson5.boundSourceSnapshotId !== baseline.sourceSnapshotId) return false
  if (lesson3.connectionReview.confirmedAt !== baseline.lesson3ConfirmedAt) return false
  if (!sameSelectedPair(lesson3.connectionReview.selectedPair, baseline.lesson3SelectedPair)) return false
  if (lesson4.check1.confirmedAt !== baseline.check1ConfirmedAt) return false
  if (lesson4.check1.text.trim() !== baseline.check1TextSnapshot.trim()) return false
  if (!samePanelSet(lesson4.check1.selectedPanels, baseline.initialPanels)) return false
  for (const slot of PANEL_SLOTS) {
    const version = versionById(portfolio, lesson5PanelVersionId(baseline.initialPanels, slot))
    if (!version || version.slot !== slot || version.sourceSnapshotId !== sourceId) return false
    if (!assetReadable(portfolio, version, options)) return false
  }
  for (const slot of PANEL_SLOTS) {
    const current = portfolio.selectedVersions[slot]
    const initial = lesson5PanelVersionId(baseline.initialPanels, slot)
    if (current === initial) continue
    if (!current) return false
    const promoted = lesson5.selectionPromotions.some(item => item.slot === slot && item.versionId === current)
    if (!promoted) return false
  }
  return true
}

/** 返回内存中的只读投影。条件不成立时原样返回同一对象，调用方不得把结果写回档案根。 */
export function projectPortfolioAtLesson4Baseline<T extends Module2Portfolio>(
  portfolio: T,
  options: Lesson5ProjectionOptions = {},
): T {
  if (!isLesson5BaselineProjectionActive(portfolio, options) || !portfolio.lesson5) return portfolio
  const initial = portfolio.lesson5.entryBaseline.initialPanels
  const selected = portfolio.selectedVersions
  if (
    selected.opening === initial.openingVersionId
    && selected.development === initial.developmentVersionId
    && selected.turn === initial.turnVersionId
    && selected.ending === initial.endingVersionId
  ) {
    return portfolio
  }
  return {
    ...portfolio,
    selectedVersions: {
      ...selected,
      opening: initial.openingVersionId,
      development: initial.developmentVersionId,
      turn: initial.turnVersionId,
      ending: initial.endingVersionId,
    },
  }
}

/**
 * 课时 5 上传的候选图默认不计入课时 3/4 的多版对比。
 * 学生回到前课，主动把这张图选成当前复核版本，并且入场投影已不再成立时，才把它算进前课候选。
 */
export function isLesson5UploadHiddenFromPriorCandidates(
  portfolio: Module2Portfolio,
  version: { id: string; slot: string; recordOrigin: string },
): boolean {
  if (version.recordOrigin !== "lesson5-upload") return false
  if (isLesson5BaselineProjectionActive(portfolio)) return true
  const selected = portfolio.selectedVersions[version.slot as FourPart]
  return selected !== version.id
}
