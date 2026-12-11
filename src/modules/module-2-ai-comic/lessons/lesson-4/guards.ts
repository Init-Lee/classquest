/**
 * 文件说明：模块 2 课时 4 路由门禁、缺项提示、上游变更列表与附图来源徽章纯函数。
 * 职责：判断学生能否打开课时 4 及进入第 1—4 关，为未满足条件提供清晰中文恢复指引，生成设定/前格变更复核提示列表，并将图片版本的实际附图来源（含同二进制多来源）格式化为可读中文标签。
 * 更新触发：当课时 4 解锁规则、各关阻塞文案、第 4 关初始标签策略、附图来源展示口径，或课时 5 换图后的 Check 1 只读回看调整时，需要同步更新本文件与页面回归测试。
 */

import { canAccessModule2Lesson, isModule2LessonAvailable } from "@/modules/module-2-ai-comic/app/lesson-registry"
import { computeModule2Lesson1Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
import { computeModule2Lesson2Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  computeModule2Lesson3Gates,
  normalizeModule2Lesson3Text,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  canResumeModule2Lesson4,
  computeModule2Lesson4Gates,
  countModule2Lesson4ReadablePanelVersions,
  deriveModule2Lesson4ReviewNeeded,
  getModule2Lesson4CandidateVersions,
  getModule2Lesson4EffectiveReferenceVersion,
  getModule2Lesson4EffectiveSentences,
  getModule2Lesson4EffectiveSettings,
  getModule2Lesson4FurthestStep,
  isLesson4ChoiceReviewValid,
  lesson4ChoiceReviewRequired,
  lesson4PanelDescriptionConfirmed,
  lesson4PanelReviewMatches,
  verifyModule2Lesson4VersionPrompt,
  type Module2Lesson4GateOptions,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  isLesson5BaselineProjectionActive,
  lesson5PanelVersionId,
  projectPortfolioAtLesson4Baseline,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-projection"
import type {
  ImageVersion,
  Lesson4PanelSlot,
  Lesson4SourceRole,
  Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { MODULE2_LESSON4_STEPS } from "@/modules/module-2-ai-comic/lessons/lesson-4/config"

export const MODULE2_LESSON4_ENTRY_PATH = "/module/2/lesson/4"

export type Lesson4CheckTabId = "turn" | "ending" | "check1"

export const LESSON4_SOURCE_ROLE_LABELS: Record<Lesson4SourceRole, string> = {
  "character-reference": "角色参考图",
  opening: "第 1 格 · 起",
  development: "第 2 格 · 承",
  turn: "第 3 格 · 转",
}

const LESSON4_SOURCE_SHORT_LABELS: Record<Lesson4SourceRole, string> = {
  "character-reference": "角色图",
  opening: "起",
  development: "承",
  turn: "转",
}

export function isValidModule2Lesson4Step(stepId: number): boolean {
  return MODULE2_LESSON4_STEPS.some(step => step.id === stepId)
}

export function canOpenModule2Lesson4(portfolio: Module2Portfolio | null, isTeacherMode = false): boolean {
  if (!isModule2LessonAvailable(4)) return false
  if (isTeacherMode) return true
  if (canResumeModule2Lesson4(portfolio)) return true
  return canAccessModule2Lesson(portfolio, 4, false)
}

export function canEnterModule2Lesson4Step(
  portfolio: Module2Portfolio | null,
  stepId: number,
  isTeacherMode = false,
  options: Module2Lesson4GateOptions = {},
): boolean {
  if (!isValidModule2Lesson4Step(stepId)) return false
  if (!canOpenModule2Lesson4(portfolio, isTeacherMode)) return false
  if (isTeacherMode) return true
  return stepId <= getModule2Lesson4FurthestStep(portfolio, options)
}

export function getModule2Lesson4RouteRedirect(
  portfolio: Module2Portfolio | null,
  stepId: number,
  isTeacherMode = false,
  options: Module2Lesson4GateOptions = {},
): string | null {
  if (canEnterModule2Lesson4Step(portfolio, stepId, isTeacherMode, options)) return null
  if (!canOpenModule2Lesson4(portfolio, isTeacherMode)) return "/module/2"
  return `/module/2/lesson/4/step/${getModule2Lesson4FurthestStep(portfolio, options)}`
}

export function getModule2Lesson4OpenBlockDetail(
  portfolio: Module2Portfolio | null,
  options: Module2Lesson4GateOptions = {},
): {
  message: string
  backPath: string
  backLabel: string
} {
  if (!portfolio || !computeModule2Lesson1Gates(portfolio).completed) {
    return {
      message: "请先完成课时 1，再依次完成课时 2 和课时 3，然后开始画“转”和“合”。",
      backPath: "/module/2/lesson/1",
      backLabel: "前往课时 1",
    }
  }
  if (!computeModule2Lesson2Gates(portfolio).completed) {
    return {
      message: "请先完成课时 2，确认角色参考图和共同设定，再继续课时 3。",
      backPath: "/module/2/lesson/2",
      backLabel: "前往课时 2",
    }
  }
  if (!computeModule2Lesson3Gates(portfolio, options).completed) {
    return {
      message: "请先完成课时 3，选定第 1 格“起”和第 2 格“承”，再开始课时 4。",
      backPath: "/module/2/lesson/3",
      backLabel: "前往课时 3",
    }
  }
  return {
    message: "角色参考图或前两格已选画面暂时读不到。请回课时 3 检查选图，或使用右上角「导入学习包」恢复作品。",
    backPath: "/module/2/lesson/3",
    backLabel: "回课时 3 检查",
  }
}

export function getModule2Lesson4GuardReason(stepId: number): string {
  if (stepId === 2) return "请先在第 1 关确认后两格任务。"
  if (stepId === 3) return "请先在第 2 关选定第 3 格“转”。"
  if (stepId === 4) return "请先在第 3 关选定第 4 格“合”。"
  return "请先完成前一关。"
}

/** 第 1 关主按钮未就绪原因（已就绪返回空字符串）。 */
export function lesson4Step1BlockReason(
  portfolio: Module2Portfolio,
  options: Module2Lesson4GateOptions = {},
): string {
  if (!portfolio.sourceSnapshot) {
    return "尚未确认本人小说，请先回课时 1 核对小说来源。"
  }
  if (!portfolio.lesson1.completed || !portfolio.lesson2?.completed || !portfolio.lesson3?.completed) {
    return "请先回前课补齐课时 1—3 的必要确认，再继续确认后两格任务。"
  }
  const sentences = getModule2Lesson4EffectiveSentences(portfolio)
  if (normalizeModule2Lesson3Text(sentences.turn) === "" || normalizeModule2Lesson3Text(sentences.ending) === "") {
    return "“转”和“合”的分镜短句都不能为空，请在上方补齐。"
  }
  if (!getModule2Lesson4EffectiveSettings(portfolio)) {
    return "尚未读取到有效的共同设定，请回前课检查角色与风格设定。"
  }
  if (!getModule2Lesson4EffectiveReferenceVersion(portfolio, options)) {
    return "当前有效的角色参考图无法读取（或不属于当前故事），请在上方切换同源参考图、新传参考图或导入学习包恢复。"
  }
  const sourceId = portfolio.sourceSnapshot.id
  for (const [slot, label] of [["opening", "第 1 格“起”"], ["development", "第 2 格“承”"]] as const) {
    const verId = portfolio.selectedVersions[slot]
    const ver = verId
      ? portfolio.imageVersions.find(item => item.id === verId && item.slot === slot && item.sourceSnapshotId === sourceId)
      : null
    if (!ver) return `尚未找到当前故事已选定的${label}画面，请回课时 3 检查选图。`
    if (options.readabilityVerified === false) return "正在核对图片是否可读，请稍候……"
    if (
      !portfolio.assetIds.includes(ver.mainAssetId)
      || !portfolio.assetIds.includes(ver.originalAssetId)
      || (options.readableAssetIds && (!options.readableAssetIds.has(ver.mainAssetId) || !options.readableAssetIds.has(ver.originalAssetId)))
    ) {
      return `暂时读不到已选定的${label}原图，请通过右上角「导入学习包」恢复作品或回课时 3 重新添加。`
    }
  }
  return ""
}

/** 第 2 关（转）或第 3 关（合）底部进入下一关按钮阻塞原因。 */
export function lesson4PanelStepBlockReason(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  options: Module2Lesson4GateOptions = {},
): string {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return "课时 4 尚未开始。"
  const gates = computeModule2Lesson4Gates(portfolio, options)
  if (!gates.step1) {
    return "本课分镜、前两格或共同设定有更新，请先回第 1 关重新确认后两格任务。"
  }
  if (slot === "ending" && !gates.step2) {
    return "请先回第 2 关选定并复核第 3 格“转”的画面。"
  }
  const slotLabel = slot === "turn" ? "第 3 格“转”" : "第 4 格“合”"
  if (!lesson4PanelDescriptionConfirmed(lesson4.panels[slot])) {
    return `请先在「1. 画面与提示词」填写并确认${slotLabel}的画面描述。`
  }
  const selectedId = portfolio.selectedVersions[slot]
  if (!selectedId) {
    return `请先在左侧版本列表中点击「选用这张」，为${slotLabel}选定一张可用画面。`
  }
  const groups = lesson4SlotVersionGroups(portfolio, slot, options)
  const selectedVer = groups.readable.find(item => item.id === selectedId)
  if (!selectedVer) {
    const damagedMatch = groups.damaged.some(item => item.id === selectedId)
    return damagedMatch
      ? `当前选定的${slotLabel}图片已损坏无法读取，请导入学习包恢复，或改选其他可读版本。`
      : `当前选定的${slotLabel}图片不属于当前故事，请重新选择一张候选画面。`
  }
  const promptCheck = verifyModule2Lesson4VersionPrompt(selectedVer, lesson4)
  if (!promptCheck.verified) {
    return promptCheck.reason === "unknown"
      ? `当前选定的${slotLabel}图片标记为“无法核实提示词”，请补录实际提示词或改选其他已核对版本。`
      : `请先完成${slotLabel}当前选定图片的提示词核对。`
  }
  if (!lesson4PanelReviewMatches(portfolio, slot, options)) {
    return `${slotLabel}的前格依据或共同设定已更新，请在左侧已选版本卡片点击复核按钮确认继续沿用。`
  }
  return ""
}

/** 第 4 关提交按钮未就绪原因。 */
export function lesson4Step4BlockReason(
  portfolio: Module2Portfolio,
  options: Module2Lesson4GateOptions = {},
): string {
  const lesson4 = portfolio.lesson4
  if (!lesson4) return "课时 4 尚未开始。"
  const gates = computeModule2Lesson4Gates(portfolio, options)
  if (!gates.step1) return "请先回第 1 关重新确认后两格任务。"
  if (!gates.step2) return "请先回第 2 关选定并确认第 3 格“转”。"
  if (!gates.step3) return "请先回第 3 关选定并确认第 4 格“合”。"
  for (const slot of ["turn", "ending"] as const) {
    if (
      countModule2Lesson4ReadablePanelVersions(portfolio, slot, options) >= 2
      && !isLesson4ChoiceReviewValid(portfolio, slot, lesson4.check1.versionChoiceReviews[slot], options)
    ) {
      return `「${slot === "turn" ? "第 3 格 · 转" : "第 4 格 · 合"}」有多张可用画面，请先在对应标签页选择对比版本并填齐两句依据。`
    }
  }
  if (normalizeModule2Lesson3Text(lesson4.check1.text) === "") {
    return "请在「四格连读 Check 1」标签页填写综合观察说明后再保存完成。"
  }
  return ""
}

/** 提取需要学生留意的上游或本课变更说明列表（用于顶部复核横幅）。 */
export function buildLesson4UpstreamChangedLabels(
  portfolio: Module2Portfolio,
  options: Module2Lesson4GateOptions = {},
): string[] {
  if (!portfolio.lesson4?.contextConfirmation) return []
  const review = deriveModule2Lesson4ReviewNeeded(portfolio, options)
  const items: string[] = []
  if (review.source) items.push("当前小说来源已更换，请重新核对本课转、合分镜与参考图")
  if (review.priorPanels) items.push("前两格（起 / 承）的选定画面发生了变化，请核对后两格与前两格的衔接")
  if (review.storyboard) items.push("分镜短句相比上次确认时有更新")
  if (review.sharedSettings) items.push("共同设定或本课角色参考图相比上次确认时有更新")
  return items
}

/** 多版还没填完时先打开对应格子；否则直接看 Check 1。 */
export function resolveInitialLesson4CheckTab(
  portfolio: Module2Portfolio | null,
  options: Module2Lesson4GateOptions = {},
): Lesson4CheckTabId {
  if (!portfolio?.lesson4) return "check1"
  const pending = (slot: Lesson4PanelSlot) => lesson4ChoiceReviewRequired(portfolio, slot, options)
    && !isLesson4ChoiceReviewValid(portfolio, slot, portfolio.lesson4?.check1.versionChoiceReviews[slot] ?? null, options)
  if (pending("turn")) return "turn"
  if (pending("ending")) return "ending"
  return "check1"
}

export interface IndexedLesson4Version {
  version: ImageVersion
  /** 同槽位且同 sourceSnapshotId 下的顺序编号 v1..vN。 */
  number: number
}

export function lesson4SlotVersionGroups(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  options: Module2Lesson4GateOptions = {},
): {
  sameSourceAll: IndexedLesson4Version[]
  readable: ImageVersion[]
  readableIndexed: IndexedLesson4Version[]
  damaged: ImageVersion[]
  damagedIndexed: IndexedLesson4Version[]
} {
  const sourceId = portfolio.sourceSnapshot?.id
  const readableSet = new Set(getModule2Lesson4CandidateVersions(portfolio, slot, options).map(version => version.id))
  const sameSource = portfolio.imageVersions.filter(version =>
    Boolean(version.slot === slot && sourceId && version.sourceSnapshotId === sourceId),
  )
  const sameSourceAll: IndexedLesson4Version[] = sameSource.map((version, index) => ({
    version,
    number: index + 1,
  }))
  const readableIndexed = sameSourceAll.filter(entry => readableSet.has(entry.version.id))
  const damagedIndexed = sameSourceAll.filter(entry => !readableSet.has(entry.version.id))
  return {
    sameSourceAll,
    readable: readableIndexed.map(entry => entry.version),
    readableIndexed,
    damaged: damagedIndexed.map(entry => entry.version),
    damagedIndexed,
  }
}

/** 格式化版本卡片上的附图来源徽章（优先读取 lesson4Context.attachedSources 保留同图多来源槽位）。 */
export function resolveLesson4AttachedBadgeText(version: ImageVersion): string {
  if (version.lesson4Context) {
    const attached = version.lesson4Context.attachedSources
    if (attached.length === 0) return "未附参考图"
    return `附：${attached.map(item => LESSON4_SOURCE_SHORT_LABELS[item.role] ?? item.role).join(" + ")}`
  }
  if (version.referenceAssetIds.length === 0) return "未附参考图"
  return `附参考图 ${version.referenceAssetIds.length} 张`
}

const LESSON4_HISTORY_SLOT_NUMBER = {
  opening: "1",
  development: "2",
  turn: "3",
  ending: "4",
} as const

export interface Lesson4Step4HistoryView {
  /** 只用于画面展示的四个版本 ID。不能写回档案。 */
  panelVersionIds: Record<"opening" | "development" | "turn" | "ending", string | null>
  /** 课时 5 的入场基线仍保护这份 Check 1，页面不应再改它。 */
  check1ReadOnly: boolean
  notice: string | null
}

/**
 * 课时 5 换图之后，第 4 关回看仍指向入场时的四格。
 * 这里只读出版本 ID。投影出来的档案对象不返回，避免被写回根上的 selectedVersions。
 */
export function resolveLesson4Step4HistoryView(
  portfolio: Module2Portfolio,
  options: Module2Lesson4GateOptions = {},
): Lesson4Step4HistoryView {
  const root = {
    opening: portfolio.selectedVersions.opening ?? null,
    development: portfolio.selectedVersions.development ?? null,
    turn: portfolio.selectedVersions.turn ?? null,
    ending: portfolio.selectedVersions.ending ?? null,
  }
  const lesson5 = portfolio.lesson5
  if (!isLesson5BaselineProjectionActive(portfolio, options) || !lesson5) {
    return { panelVersionIds: root, check1ReadOnly: false, notice: null }
  }
  const projected = projectPortfolioAtLesson4Baseline(portfolio, options)
  const panelVersionIds = {
    opening: projected.selectedVersions.opening ?? null,
    development: projected.selectedVersions.development ?? null,
    turn: projected.selectedVersions.turn ?? null,
    ending: projected.selectedVersions.ending ?? null,
  }
  const updated = (["opening", "development", "turn", "ending"] as const).filter(slot =>
    (portfolio.selectedVersions[slot] ?? null) !== lesson5PanelVersionId(lesson5.entryBaseline.initialPanels, slot),
  )
  const notice = updated.length === 0
    ? "下方仍是课时 4 当时交上的 Check 1。"
    : `第 ${updated.map(slot => LESSON4_HISTORY_SLOT_NUMBER[slot]).join("、")} 格已在课时 5 更新为新版；下方保留课时 4 初版记录。`
  return { panelVersionIds, check1ReadOnly: true, notice }
}

export function isModule2Lesson4StepComplete(
  portfolio: Module2Portfolio | null,
  stepId: number,
  options: Module2Lesson4GateOptions = {},
): boolean {
  const gates = computeModule2Lesson4Gates(portfolio, options)
  if (stepId === 1) return gates.step1
  if (stepId === 2) return gates.step2
  if (stepId === 3) return gates.step3
  if (stepId === 4) return gates.step4
  return false
}
