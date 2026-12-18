/**
 * 文件说明：课时 6 学生入口与四格主图选择。
 * 职责：复用前四课的核对规则，单独取根级当前选图，课时 5 的真实进度只影响提示。
 * 更新触发：前课核对、版本归属、验图结果或修复入口变化时同步更新。
 */

import { computeModule2Lesson1Gates } from "./lesson1-update"
import { computeModule2Lesson2Gates } from "./lesson2-selectors"
import { computeModule2Lesson3Gates } from "./lesson3-selectors"
import { computeModule2Lesson4Gates, getModule2Lesson4FurthestStep } from "./lesson4-selectors"
import { computeModule2Lesson5Completed, listCountedLesson5Rounds } from "./lesson5-selectors"
import { isLesson6PanelVersion } from "./lesson6-composition"
import { MODULE2_FOUR_PARTS, type AssetId, type FourPart, type Module2Portfolio } from "./types"

type AssetProblem = { status: "missing" | "failed"; slot: FourPart }
export type Lesson6AssetState = { status: "loading" } | { status: "ready" } | AssetProblem

export interface Module2Lesson6Entry {
  canEnter: boolean
  loading: boolean
  reason: string
  slot: FourPart | null
  repairPath: string | null
  lesson5Completed: boolean
  lesson5Hint: string
}

const PANELS = {
  opening: { label: "第 1 格“起”", lesson: 3, step: 2 },
  development: { label: "第 2 格“承”", lesson: 3, step: 3 },
  turn: { label: "第 3 格“转”", lesson: 4, step: 2 },
  ending: { label: "第 4 格“合”", lesson: 4, step: 3 },
} as const

/** 只从当前档案取版本，不用初版、原图或缩略图补位。选齐后还需要逐张验图。 */
export function selectLesson6MainAssets(
  portfolio: Module2Portfolio,
): { status: "selected"; mainAssetIds: Record<FourPart, AssetId> } | AssetProblem {
  const source = portfolio.sourceSnapshot
  const mainAssetIds = { opening: "", development: "", turn: "", ending: "" }
  for (const slot of MODULE2_FOUR_PARTS) {
    const id = portfolio.selectedVersions[slot]
    if (!id) return { status: "missing", slot }
    const matches = portfolio.imageVersions.filter(version => version.id === id)
    const version = matches[0]
    if (!version) return { status: "missing", slot }
    if (!source || source.isTeachingSample || matches.length !== 1 || !isLesson6PanelVersion(version, slot, source.id)) {
      return { status: "failed", slot }
    }
    const { mainAssetId } = version
    if (!mainAssetId || !portfolio.assetIds.includes(mainAssetId)) return { status: "missing", slot }
    if (!/^sha256:[0-9a-f]{64}$/.test(mainAssetId)) return { status: "failed", slot }
    mainAssetIds[slot] = mainAssetId
  }
  return { status: "selected", mainAssetIds }
}

function panelProblem({ slot, status }: AssetProblem) {
  const { label, lesson, step } = PANELS[slot]
  const issue = status === "missing" ? "找不到当前选图" : "当前选图无法使用"
  return {
    slot,
    reason: `${label}${issue}。请回课时 ${lesson} 重新选图，或导入完整的学习包。`,
    repairPath: `/module/2/lesson/${lesson}/step/${step}`,
  }
}

function lesson5Progress(portfolio: Module2Portfolio | null) {
  const lesson5Completed = computeModule2Lesson5Completed(portfolio)
  let lesson5Hint = lesson5Completed ? "" : "第 5 课还有核对未完成。"
  if (portfolio?.lesson5 && !lesson5Completed) {
    const remaining = 2 - listCountedLesson5Rounds(portfolio).length
    if (remaining > 0) lesson5Hint += `还需核实 ${remaining} 轮比较。`
    else if (!portfolio.lesson5.readThrough.confirmedAt) lesson5Hint += "还需确认四格连读。"
  }
  return { lesson5Completed, lesson5Hint }
}

/** 前课选择器内部已处理只读投影，验图必须始终使用投影前的当前四格。 */
export function computeModule2Lesson6Entry(
  portfolio: Module2Portfolio | null,
  assets: Lesson6AssetState = { status: "loading" },
): Module2Lesson6Entry {
  const base = {
    ...lesson5Progress(portfolio),
    canEnter: false,
    loading: false,
    slot: null,
    repairPath: null,
  }
  if (!portfolio || !computeModule2Lesson1Gates(portfolio).completed) {
    return { ...base, reason: "请先回课时 1 确认自己的原作、分镜和画风。", repairPath: "/module/2/lesson/1" }
  }
  if (!computeModule2Lesson2Gates(portfolio).completed) {
    return { ...base, reason: "请先回课时 2 确认角色和共同设定。", repairPath: "/module/2/lesson/2" }
  }

  // 选图损坏也可能使前课投影失效。有初版记录时，先告诉学生是哪一格需要修复。
  const selection = portfolio.lesson4?.check1.selectedPanels ? selectLesson6MainAssets(portfolio) : null
  if (selection && selection.status !== "selected") return { ...base, ...panelProblem(selection) }
  if (!computeModule2Lesson3Gates(portfolio).completed) {
    return { ...base, reason: "请先回课时 3 核对前两格的衔接。", repairPath: "/module/2/lesson/3" }
  }
  if (!selection || !computeModule2Lesson4Gates(portfolio).completed) {
    return {
      ...base,
      reason: "请先回课时 4 核对四格初版，完成四格连读。",
      repairPath: `/module/2/lesson/4/step/${getModule2Lesson4FurthestStep(portfolio)}`,
    }
  }
  if (assets.status === "loading") return { ...base, loading: true, reason: "正在检查四格图片，请稍候。" }
  if (assets.status !== "ready") return { ...base, ...panelProblem(assets) }
  return { ...base, canEnter: true, reason: "" }
}
