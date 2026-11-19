/**
 * 文件说明：模块 2 课时 3「画出“起”和“承”」的路由门禁守卫与单格闭环、多版本依据缺项诊断纯函数。
 * 职责：复用 lesson3-selectors 的真实门禁 G1—G4（G2 为「起」全流程闭环，G3 为「起 + 承」全流程闭环，G4 含按格多版本选择依据动态必选检查，支持传入外部资产可读性验证结果 gateOptions），判定学生能否打开课时 3、能否进入指定关卡、关卡是否完成，以及第 1 关、第 2 关（「起」还差什么）、第 3 关（「承」还差什么）与第 4 关主按钮未就绪时的具体中文原因；教师讲解模式放行四关浏览，不把演示浏览当作学生完成。
 * 更新触发：当课时 3 的前置解锁条件、按格子闭环的四关先后依赖、按格多版本选择依据规则、教师模式放行规则或各关按钮旁缺项提示语变化时，需要同步更新本文件与 lesson3-page.regression.test.ts。
 */

import { canAccessModule2Lesson, isModule2LessonAvailable } from "@/modules/module-2-ai-comic/app/lesson-registry"
import { computeModule2Lesson1Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
import { computeModule2Lesson2Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  canResumeModule2Lesson3,
  computeModule2Lesson3Gates,
  computeModule2Lesson3UpstreamDiff,
  doesModule2Lesson3SlotRequireVersionChoiceReview,
  getModule2AvailableReferenceVersion,
  getModule2Lesson3FurthestStep,
  isModule2Lesson3SlotVersionChoiceReviewValid,
  module2Lesson3PanelDescriptionConfirmed,
  module2Lesson3PanelSelectionReady,
  normalizeModule2Lesson3Text,
  snapshotModule2Lesson3Sentences,
  verifyModule2Lesson3VersionPrompt,
  type Module2Lesson3GateOptions,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import type {
  ImageVersion,
  Lesson3PanelSlot,
  Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { MODULE2_LESSON3_STEPS } from "@/modules/module-2-ai-comic/lessons/lesson-3/config"
import {
  LESSON3_IMAGE_MISSING_TEXT,
  LESSON3_LEGACY_PROMPT_UNVERIFIED_WARNING,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/copy"

export const MODULE2_LESSON3_ENTRY_PATH = "/module/2/lesson/3"

export type Lesson3Step4FolderTabId = "opening" | "development" | "connection"

/**
 * 第 4 关三页签文件夹智能初始页签规则：
 * 首次进入第 4 关时，若「起」需要填多版本对比且尚未填完，默认选中页签 1；
 * 否则若「承」需要填多版本对比且尚未填完，默认选中页签 2；
 * 否则默认直接选中页签 3「前后衔接总检」。
 */
export function resolveInitialStep4Tab(portfolio: Module2Portfolio | null): Lesson3Step4FolderTabId {
  if (!portfolio) return "connection"
  if (
    doesModule2Lesson3SlotRequireVersionChoiceReview(portfolio, "opening")
    && !isModule2Lesson3SlotVersionChoiceReviewValid(portfolio, "opening")
  ) {
    return "opening"
  }
  if (
    doesModule2Lesson3SlotRequireVersionChoiceReview(portfolio, "development")
    && !isModule2Lesson3SlotVersionChoiceReviewValid(portfolio, "development")
  ) {
    return "development"
  }
  return "connection"
}

export function isValidModule2Lesson3Step(stepId: number): boolean {
  return MODULE2_LESSON3_STEPS.some(step => step.id === stepId)
}

/** 已开始过课时 3 的学生允许回来复核草稿；首次进入须满足前两课完成；教师模式可浏览四关。 */
export function canOpenModule2Lesson3(
  portfolio: Module2Portfolio | null,
  isTeacherMode = false,
): boolean {
  if (!isModule2LessonAvailable(3)) return false
  if (isTeacherMode) return true
  if (canResumeModule2Lesson3(portfolio)) return true
  return canAccessModule2Lesson(portfolio, 3, false)
}

export function canEnterModule2Lesson3Step(
  portfolio: Module2Portfolio | null,
  stepId: number,
  isTeacherMode = false,
  options: Module2Lesson3GateOptions = {},
): boolean {
  if (!isValidModule2Lesson3Step(stepId)) return false
  if (!canOpenModule2Lesson3(portfolio, isTeacherMode)) return false
  if (isTeacherMode) return true
  return stepId <= getModule2Lesson3FurthestStep(portfolio, options)
}

export function isModule2Lesson3StepComplete(
  portfolio: Module2Portfolio | null,
  stepId: number,
  options: Module2Lesson3GateOptions = {},
): boolean {
  const gates = computeModule2Lesson3Gates(portfolio, options)
  if (stepId === 1) return gates.step1
  if (stepId === 2) return gates.step2
  if (stepId === 3) return gates.step3
  if (stepId === 4) return gates.step4
  return false
}

export function getModule2Lesson3GuardReason(stepId: number): string {
  if (stepId === 2) return "请先在第 1 关确认沿用“起”“承”两格分镜与共同设定。"
  if (stepId === 3) return "请先在第 2 关完成第 1 格“起”的画面描述、生成与选图。"
  if (stepId === 4) return "请先在第 3 关完成第 2 格“承”的画面描述、生成与选图。"
  return "请先完成前一关。"
}

export function getModule2Lesson3RouteRedirect(
  portfolio: Module2Portfolio | null,
  stepId: number,
  isTeacherMode = false,
  options: Module2Lesson3GateOptions = {},
): string | null {
  if (canEnterModule2Lesson3Step(portfolio, stepId, isTeacherMode, options)) return null
  if (!canOpenModule2Lesson3(portfolio, isTeacherMode)) return "/module/2"
  return `/module/2/lesson/3/step/${getModule2Lesson3FurthestStep(portfolio, options)}`
}

/** 未满足课时 3 前课开启条件时，向学生解释具体应回到哪一课补齐。 */
export function getModule2Lesson3OpenBlockDetail(
  portfolio: Module2Portfolio | null,
  options: Module2Lesson3GateOptions = {},
): { message: string; backPath: string; backLabel: string } {
  if (!portfolio || !computeModule2Lesson1Gates(portfolio).completed) {
    return {
      message: "请先完成课时 1（确认本人小说、四个关键画面与视觉方向），再依次完成课时 2 后进入课时 3。",
      backPath: "/module/2/lesson/1",
      backLabel: "前往课时 1",
    }
  }
  if (!computeModule2Lesson2Gates(portfolio).completed) {
    return {
      message: "请先完成课时 2（确定角色外观、配色风格、选定角色参考图并确认四格共同设定），再开始课时 3。",
      backPath: "/module/2/lesson/2",
      backLabel: "前往课时 2",
    }
  }
  if (!getModule2AvailableReferenceVersion(portfolio, options)) {
    return {
      message: `${LESSON3_IMAGE_MISSING_TEXT}（需要课时 2 选定的角色参考图可用后才能开始本课）。`,
      backPath: "/module/2/lesson/2/step/3",
      backLabel: "回课时 2 检查参考图",
    }
  }
  return {
    message: "请先完成前两课，再开始课时 3。",
    backPath: "/module/2",
    backLabel: "返回模块首页",
  }
}

/** 第 1 关「沿用这两格，进入下一关」未就绪原因。 */
export function lesson3Step1BlockReason(
  portfolio: Module2Portfolio | null,
  options: Module2Lesson3GateOptions = {},
): string {
  if (!portfolio || !portfolio.lesson3) return "课时 3 还没有开始。"
  if (options.readabilityVerified === false) return "正在核对角色参考图状态，请稍候……"
  if (!computeModule2Lesson1Gates(portfolio).completed) {
    return "前课小说或基础分镜尚未完成确认。"
  }
  const sentences = snapshotModule2Lesson3Sentences(portfolio)
  if (sentences.opening === "" || sentences.development === "") {
    return "“起”或“承”的分镜句为空，请在左上方卡片点击「修改」补全两格分镜。"
  }
  if (!computeModule2Lesson2Gates(portfolio).completed) {
    return "前课四格共同设定尚未完成确认。"
  }
  if (!getModule2AvailableReferenceVersion(portfolio, options)) {
    return LESSON3_IMAGE_MISSING_TEXT
  }
  return ""
}

/**
 * 诊断单个漫画槽位（第 2 关「起」opening 或第 3 关「承」development）距离单格闭环就绪还差什么：
 * - 若选定图曾因设定或描述更新导致 panelReviews[slot] 失效，明确要求学生在版本卡片点击复核按钮，不静默绕过复核。
 */
export function diagnoseLesson3SlotSelection(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
  options: Module2Lesson3GateOptions = {},
  autoReviewOnContinue = false,
): string {
  const slotLabel = slot === "opening" ? "「起」格" : "「承」格"
  const lesson3 = portfolio.lesson3
  if (!lesson3) return `${slotLabel}尚未初始化。`

  const panel = lesson3.panels[slot]
  if (normalizeModule2Lesson3Text(panel.sceneDescription) === "") {
    return `请先在「1. 画面与提示词」填写${slotLabel}要画出的画面描述并点击确认。`
  }
  if (!module2Lesson3PanelDescriptionConfirmed(panel)) {
    return `${slotLabel}的画面描述尚未确认，请先在「1. 画面与提示词」点击「确认画面与提示词，下一步」。`
  }

  const selectedId = portfolio.selectedVersions[slot]
  if (!selectedId) {
    return `请为${slotLabel}选用一张已保存的图片。`
  }
  const version = portfolio.imageVersions.find(item => item.id === selectedId)
  if (!version || version.slot !== slot) {
    return `${slotLabel}当前选定的图片记录无效或槽位不匹配，请重新选图。`
  }
  const inventory = new Set(portfolio.assetIds)
  if (
    !inventory.has(version.mainAssetId)
    || !inventory.has(version.originalAssetId)
    || version.referenceAssetIds.some(id => !inventory.has(id))
  ) {
    return `${slotLabel}选定图：${LESSON3_IMAGE_MISSING_TEXT}`
  }
  if (options.readabilityVerified === false) {
    return `正在核对${slotLabel}选定图片的可读性……`
  }
  if (
    options.readableAssetIds
    && (!options.readableAssetIds.has(version.mainAssetId) || !options.readableAssetIds.has(version.originalAssetId))
  ) {
    return `${slotLabel}选定图：${LESSON3_IMAGE_MISSING_TEXT}`
  }
  const promptCheck = verifyModule2Lesson3VersionPrompt(version, lesson3)
  if (!promptCheck.verified) {
    return `${slotLabel}：${LESSON3_LEGACY_PROMPT_UNVERIFIED_WARNING}`
  }
  if (!autoReviewOnContinue && !module2Lesson3PanelSelectionReady(portfolio, slot, options)) {
    return `${slotLabel}设定或描述已更新，请在该选定版本上点击「设定已更新，点此复核继续选用这张」。`
  }
  return ""
}

/** 第 2 关（画出第 1 格“起”）「“起”已选定，进入下一关画“承”」未就绪原因（诊断「起」还差什么）。 */
export function lesson3Step2BlockReason(
  portfolio: Module2Portfolio | null,
  options: Module2Lesson3GateOptions = {},
): string {
  if (!portfolio || !portfolio.lesson3) return "课时 3 还没有开始。"
  if (options.readabilityVerified === false) return "正在核对图片状态，请稍候……"
  const gates = computeModule2Lesson3Gates(portfolio, options)
  if (!gates.step1) {
    return "分镜或共同设定有更新，请先回第 1 关确认沿用。"
  }
  return diagnoseLesson3SlotSelection(portfolio, "opening", options, false)
}

/** 第 3 关（画出第 2 格“承”）「“承”已选定，进入下一关检查衔接」未就绪原因（诊断「承」及前置「起」还差什么）。 */
export function lesson3Step3BlockReason(
  portfolio: Module2Portfolio | null,
  options: Module2Lesson3GateOptions = {},
): string {
  if (!portfolio || !portfolio.lesson3) return "课时 3 还没有开始。"
  if (options.readabilityVerified === false) return "正在核对图片状态，请稍候……"
  const gates = computeModule2Lesson3Gates(portfolio, options)
  if (!gates.step1) {
    return "分镜或共同设定有更新，请先回第 1 关确认沿用。"
  }
  if (!gates.step2) {
    const openingIssue = diagnoseLesson3SlotSelection(portfolio, "opening", options, false)
    return openingIssue ? `第 2 关${openingIssue}` : "请先回第 2 关完成第 1 格“起”的画面描述与选图。"
  }
  return diagnoseLesson3SlotSelection(portfolio, "development", options, false)
}

/**
 * 汇总第 2 关「起」与第 3 关「承」两格尚未就绪的全部缺项列表（供第 4 关回退提示或综合诊断使用）。
 */
export function lesson3Step3MissingItems(
  portfolio: Module2Portfolio | null,
  options: Module2Lesson3GateOptions = {},
): string[] {
  if (!portfolio || !portfolio.lesson3) return ["课时 3 还没有开始。"]
  if (options.readabilityVerified === false) return ["正在核对图片状态，请稍候……"]
  const gates = computeModule2Lesson3Gates(portfolio, options)
  if (!gates.step1) {
    return ["分镜或共同设定有变化，请先回第 1 关确认沿用。"]
  }
  const items: string[] = []
  const openingIssue = diagnoseLesson3SlotSelection(portfolio, "opening", options, false)
  if (openingIssue) items.push(openingIssue)
  const developmentIssue = diagnoseLesson3SlotSelection(portfolio, "development", options, false)
  if (developmentIssue) items.push(developmentIssue)
  return items
}

/** 第 4 关「保存并完成本课」未就绪原因。 */
export function lesson3Step4BlockReason(
  portfolio: Module2Portfolio | null,
  options: Module2Lesson3GateOptions = {},
): string {
  if (!portfolio || !portfolio.lesson3) return "课时 3 还没有开始。"
  if (options.readabilityVerified === false) return "正在核对图片状态，请稍候……"
  const gates = computeModule2Lesson3Gates(portfolio, options)
  if (!gates.step3) {
    const missing = lesson3Step3MissingItems(portfolio, options)
    return missing[0] ?? "请先完成第 2 关“起”与第 3 关“承”的选图和提示词核对。"
  }
  if (!isModule2Lesson3SlotVersionChoiceReviewValid(portfolio, "opening")) {
    return "「第 1 格·起」上传了多个版本，请先切到对应标签页补齐两句选择依据。"
  }
  if (!isModule2Lesson3SlotVersionChoiceReviewValid(portfolio, "development")) {
    return "「第 2 格·承」上传了多个版本，请先切到对应标签页补齐两句选择依据。"
  }
  if (normalizeModule2Lesson3Text(portfolio.lesson3.connectionReview.text) === "") {
    return "请结合两幅画面填写「前后衔接检查说明」。"
  }
  return ""
}

/** 计算前课内容相比课时 3 已确认快照的具体变化项中文列表（无变化时返回空数组）。 */
export function buildLesson3UpstreamChangedLabels(
  portfolio: Module2Portfolio,
  options: Module2Lesson3GateOptions = {},
): string[] {
  if (!portfolio.lesson3?.contextConfirmation) return []
  if (options.readabilityVerified === false) return []
  const diff = computeModule2Lesson3UpstreamDiff(portfolio, options)
  const items: string[] = []
  if (diff.sourceChanged) {
    items.push(`小说来源或题目已更新（上次确认：${portfolio.lesson3.contextConfirmation.storyTitle || "未命名"}）`)
  }
  if (diff.openingSentenceChanged) {
    items.push("本课采用的「起」格分镜句已修改")
  }
  if (diff.developmentSentenceChanged) {
    items.push("本课采用的「承」格分镜句已修改")
  }
  if (diff.settingsChanged) {
    items.push("本课采用的四格共同设定（角色外观、视觉词或色卡）已更新")
  }
  if (diff.referenceChanged) {
    items.push("本课采用的角色参考图已更换或状态变化")
  }
  if (diff.prerequisiteInvalid && items.length === 0) {
    items.push("当前分镜或角色参考图尚未就绪，请在第 1 关核对并调整")
  }
  return items
}

/** 根据图片版本来源、实际附图资产与当前档案角色参考图/起格画面资产对比，计算精准附图标记文案。 */
export function resolveLesson3ReferenceBadgeText(
  version: ImageVersion,
  portfolio?: Module2Portfolio | null,
): string {
  if (version.referenceAssetIds.length === 0) {
    return version.recordOrigin === "lesson3-upload" ? "未附参考图" : "旧版本·附图未知"
  }
  if (!portfolio) {
    return "已附参考图"
  }

  const charRefAssetIds = new Set<string>()
  if (version.lesson3Context?.availableReference?.mainAssetId) {
    charRefAssetIds.add(version.lesson3Context.availableReference.mainAssetId)
  }
  for (const item of portfolio.imageVersions) {
    if (item.slot === "character-reference") {
      charRefAssetIds.add(item.mainAssetId)
      charRefAssetIds.add(item.originalAssetId)
    }
  }

  const openingAssetIds = new Set<string>()
  if (version.slot !== "opening") {
    for (const item of portfolio.imageVersions) {
      if (item.slot === "opening") {
        openingAssetIds.add(item.mainAssetId)
        openingAssetIds.add(item.originalAssetId)
      }
    }
  }

  const hasCharRef = version.referenceAssetIds.some(id => charRefAssetIds.has(id))
  const hasOpening = version.referenceAssetIds.some(id => openingAssetIds.has(id))

  if (hasCharRef && hasOpening) return "已附角色图+“起”画面"
  if (hasCharRef) return "已附角色参考图"
  if (hasOpening) return "已附“起”画面"
  return "已附参考图"
}
