/**
 * 文件说明：模块 2 学习包的路径、文件名、清单类型与导入预览描述纯函数。
 * 职责：规定 .cqpack 只允许清单、档案和按摘要命名的图片；清洗下载文件名；把失败原因收成课堂用语；在导入确认前计算身份、小说状态、课时 1—5 状态（未开始/进行中/已完成）、课时 5 已核实轮次、角色参考图版本数，以及起承转合选图概况与漫画版本数（不把二进制资产数当作品张数，也不泄露内部枚举名）。外层学习包 version 仍是 1。
 * 更新触发：学习包路径规则、文件名格式、体积提醒线、导入预览字段或学生可见提示变化时，需要同步更新本文件与 learning-package.regression.test.ts。
 */

import { RESOURCE_LIMITS } from "@/modules/module-2-ai-comic/constants/resource-limits"
import { computeModule2Lesson1Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
import { computeModule2Lesson2Gates, countModule2CharacterReferenceVersions } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  computeModule2Lesson3Gates,
  countModule2Lesson3PanelVersions,
  getModule2Lesson3FurthestStep,
  module2Lesson3PanelSelectionReady,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  computeModule2Lesson4Gates,
  getModule2Lesson4FurthestStep,
  lesson4PanelReviewMatches,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  computeModule2Lesson5Completed,
  getModule2Lesson5FurthestStep,
  listCountedLesson5Rounds,
  mapLegacyLesson5FourStep,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import {
  MODULE2_MODULE_ID,
  type Lesson3PanelSlot,
  type Lesson4PanelSlot,
  type Module2ImageMime,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

export const CQPACK_PACKAGE_TYPE = "classquest-module2-learning-package"
export const CQPACK_VERSION = 1
export const MODULE1_CONTINUE_PACKAGE_TYPE = "classquest-module1-continue-package"

const ASSET_PATH = /^assets\/[0-9a-f]{64}\.(png|jpg|webp)$/
const SHA256_HEX = /^[0-9a-f]{64}$/

export const LEARNING_PACKAGE_MESSAGES = {
  generated: "学习包已生成，请确认下载完成",
  textOnly: "已保存文字学习记录；后续图片会一起保存到学习包",
  missingImages: (count: number) => `还有 ${count} 张图片未能读取，请先修复后再保存完整学习包`,
  incomplete: "学习包内容不完整，请换用上次保存的文件；当前作品未改变",
  quota: "本机空间不足，导入未完成，当前作品保留；请先保存当前学习包，再处理空间",
  tooBig: "这份学习包超出本机可以安全处理的大小，没有继续。当前作品未改变",
  warnSize: (mb: string) => `这份学习包大约 ${mb} MB，可能需要更多时间`,
  module1: "这是模块一的学习进度文件。请回到模块一使用「导入进度」恢复，再从「我的小说」下载 HTML。当前作品未改变",
  notPack: "请选择本模块保存的学习包。当前作品未改变",
  future: "这份学习包来自更新的版本，当前课堂版本还不能读取。当前作品未改变",
  wrongModule: "这不是模块二的学习包。当前作品未改变",
  saveFailed: "刚才没能保存到本机，输入还在。请先重试保存，再保存学习包",
  stale: "保存尚未完成，请重试。不能把较早的记录当成最新学习包",
  teacherImport: "讲解模式不能导入，避免覆盖学生作品",
  teacherSave: "讲解模式不能保存学习包，避免和学生作品混在一起",
  preparing: "正在准备素材…",
  packing: "正在打包…",
  downloading: "正在准备下载…",
  replaceHint: "导入后，会用学习包里的作品替换这台电脑上正在使用的作品。",
  kept: "已取消，当前作品未改变",
  restored: "已恢复学习包里的作品",
  noRecord: "还没有可保存的学习记录。请先进入课时 1。",
  importFailed: "导入未完成，当前作品保留",
  packFailed: "学习包没有生成，本机作品还在。请再试一次。",
} as const

export class CqpackError extends Error {
  readonly code: string
  readonly studentMessage: string

  constructor(code: string, studentMessage: string, diagnostic: string) {
    super(diagnostic)
    this.name = "CqpackError"
    this.code = code
    this.studentMessage = studentMessage
  }
}

export interface CqpackManifestAsset {
  id: string
  path: string
  mime: Module2ImageMime
  byteLength: number
  width: number
  height: number
  sha256: string
}

export interface CqpackManifest {
  packageType: typeof CQPACK_PACKAGE_TYPE
  version: typeof CQPACK_VERSION
  moduleId: typeof MODULE2_MODULE_ID
  exportedAt: string
  portfolioId: string
  snapshotRevision: number
  portfolio: { path: "portfolio.json"; byteLength: number; sha256: string }
  assets: CqpackManifestAsset[]
}

export interface LearningPackagePreview {
  studentName: string
  clazz: string
  classSeatCode: string
  storyTitle: string
  storyState: "已确认" | "待核对" | "还没有小说"
  progressLabel: string
  /** 二进制资产个数，不是作品张数。界面应使用对应槽位版本计数。 */
  imageCount: number
  lesson2Started: boolean
  lesson2Completed: boolean
  /** 角色参考图版本数。原图和主图各算一份二进制时，不能拿 imageCount 当作品张数。 */
  referenceVersionCount: number
  lesson2Label: string
  lesson3Started: boolean
  lesson3Completed: boolean
  lesson3Label: string
  /** 起、承两格当前选图状态概况（如“起：已选定 · 承：未选图”）。 */
  lesson3SelectionSummary: string
  /** 起、承两格漫画图片版本总数（不含角色参考图）。 */
  lesson3PanelVersionCount: number
  openingVersionCount: number
  developmentVersionCount: number
  lesson4Started: boolean
  lesson4Completed: boolean
  lesson4Label: string
  /** 转、合两格当前选图状态概况（如“转：已选定 · 合：未选图”）。 */
  lesson4SelectionSummary: string
  /** 转、合两格同源漫画图片版本总数（不含角色参考图）。 */
  lesson4PanelVersionCount: number
  turnVersionCount: number
  endingVersionCount: number
  lesson5Started: boolean
  lesson5Completed: boolean
  /** 未开始、进行中（第 N 关）或已完成。已完成时打开课时 5 会落到第 5 关。 */
  lesson5Label: string
  /** 已核实修改轮次，只显示 0/2、1/2 或 2/2。 */
  lesson5VerifiedRounds: "0/2" | "1/2" | "2/2"
  /** 按导入包内的前课记录、当前四张主图和定稿证据核对后生成，不写入档案。 */
  lesson6Label?: string
  updatedAt: string
}

export function isZipSignature(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) return false
  const local = bytes[2] === 0x03 && bytes[3] === 0x04
  const empty = bytes[2] === 0x05 && bytes[3] === 0x06
  return local || empty
}

/** 只接受三件套路径。穿越、反斜杠、绝对路径和大小写偏差都拒绝。 */
export function assertCqpackPath(path: string): void {
  if (path.includes("\\") || path.includes("\0")) {
    throw new CqpackError("bad-path", LEARNING_PACKAGE_MESSAGES.incomplete, "路径含有反斜杠或空字符")
  }
  if (path.startsWith("/") || /^[A-Za-z]:/.test(path)) {
    throw new CqpackError("bad-path", LEARNING_PACKAGE_MESSAGES.incomplete, "路径是绝对路径")
  }
  if (path.split("/").some(part => part === "" || part === "." || part === "..")) {
    throw new CqpackError("bad-path", LEARNING_PACKAGE_MESSAGES.incomplete, "路径含有空段或上级目录")
  }
  if (path !== "manifest.json" && path !== "portfolio.json" && !ASSET_PATH.test(path)) {
    throw new CqpackError("bad-path", LEARNING_PACKAGE_MESSAGES.incomplete, "含有不允许的文件")
  }
}

export function assetExtension(mime: Module2ImageMime): "png" | "jpg" | "webp" {
  if (mime === "image/jpeg") return "jpg"
  if (mime === "image/webp") return "webp"
  return "png"
}

export function mimeForAssetExtension(extension: string): Module2ImageMime | null {
  if (extension === "png") return "image/png"
  if (extension === "jpg") return "image/jpeg"
  if (extension === "webp") return "image/webp"
  return null
}

export function isSha256Hex(value: string): boolean {
  return SHA256_HEX.test(value)
}

export function sanitizeModule2PackageNamePart(value: string): string {
  let printable = ""
  for (const char of value.trim()) {
    const code = char.charCodeAt(0)
    printable += code < 32 || code === 127 ? "-" : char
  }
  const cleaned = printable
    .replace(/[\\/:*?"<>|\s]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 80)
  return cleaned || "未填写"
}

/** 本地时间戳，方便学生按自己的时钟找到刚下载的文件。 */
export function buildModule2PackageFilename(studentName: string, now: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0")
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`
  return `模块2_${sanitizeModule2PackageNamePart(studentName)}_学习包_${stamp}.cqpack`
}

/** 未压缩体积预检。超过提醒线只警告；超过安全上限则拒绝。 */
export function assessUncompressedSize(totalBytes: number): { warning: string | null } | { rejected: string } {
  const hard = Math.min(RESOURCE_LIMITS.packageInputMaxBytes, RESOURCE_LIMITS.packageExtractedMaxBytes)
  if (totalBytes > hard) return { rejected: LEARNING_PACKAGE_MESSAGES.tooBig }
  if (totalBytes > RESOURCE_LIMITS.packageWarnBytes) {
    return { warning: LEARNING_PACKAGE_MESSAGES.warnSize((totalBytes / (1024 * 1024)).toFixed(1)) }
  }
  return { warning: null }
}

function describeSlotSelection(portfolio: Module2Portfolio, slot: Lesson3PanelSlot): string {
  const selectedId = portfolio.selectedVersions[slot]
  if (!selectedId) return "未选图"
  const matched = portfolio.imageVersions.find(v => v.id === selectedId && v.slot === slot)
  if (!matched) return "未选图"
  if (portfolio.lesson3 && module2Lesson3PanelSelectionReady(portfolio, slot)) {
    return "已选定"
  }
  return "已选图（待复核）"
}

function describeLesson4SlotSelection(portfolio: Module2Portfolio, slot: Lesson4PanelSlot): string {
  const selectedId = portfolio.selectedVersions[slot]
  const sourceId = portfolio.sourceSnapshot?.id ?? null
  if (!selectedId || !sourceId) return "未选图"
  const matched = portfolio.imageVersions.find(
    v => v.id === selectedId && v.slot === slot && v.sourceSnapshotId === sourceId,
  )
  if (!matched) return "未选图"
  if (portfolio.lesson4 && lesson4PanelReviewMatches(portfolio, slot)) {
    return "已选定"
  }
  return "已选图（待复核）"
}

function countLesson4SameSourceVersions(portfolio: Module2Portfolio, slot: Lesson4PanelSlot): number {
  const sourceId = portfolio.sourceSnapshot?.id ?? null
  if (!sourceId) return 0
  return portfolio.imageVersions.filter(
    v => v.slot === slot && v.sourceSnapshotId === sourceId,
  ).length
}

export function describeLearningPackage(portfolio: Module2Portfolio): LearningPackagePreview {
  const gates = computeModule2Lesson1Gates(portfolio)
  const lesson2Gates = computeModule2Lesson2Gates(portfolio)
  const lesson3Gates = computeModule2Lesson3Gates(portfolio)
  const lesson4Gates = computeModule2Lesson4Gates(portfolio)

  const storyTitle = portfolio.sourceSnapshot?.storyTitle.trim()
    || portfolio.sourceImportDraft?.storyTitle.trim()
    || ""
  const storyState = portfolio.sourceSnapshot ? "已确认" : portfolio.sourceImportDraft ? "待核对" : "还没有小说"
  let progressLabel = "课时 1 尚未完成"
  if (gates.completed) progressLabel = "课时 1 已完成"
  else if (gates.step3) progressLabel = "课时 1 进行到第 4 关"
  else if (gates.step2) progressLabel = "课时 1 进行到第 3 关"
  else if (gates.step1) progressLabel = "课时 1 进行到第 2 关"

  const lesson2Started = portfolio.lesson2 !== null
  const lesson2Completed = lesson2Started && lesson2Gates.completed
  let lesson2Label = "未开始"
  if (lesson2Completed) lesson2Label = "已完成"
  else if (lesson2Started && portfolio.lesson2) {
    lesson2Label = `进行到第 ${portfolio.lesson2.step} 关`
  }

  const lesson3Started = portfolio.lesson3 !== null
  const lesson3Completed = lesson3Started && lesson3Gates.completed
  let lesson3Label = "未开始"
  if (lesson3Completed) {
    lesson3Label = "已完成"
  } else if (lesson3Started) {
    const step = getModule2Lesson3FurthestStep(portfolio)
    lesson3Label = `进行中（第 ${step} 关）`
  }

  const openingStatus = describeSlotSelection(portfolio, "opening")
  const developmentStatus = describeSlotSelection(portfolio, "development")
  const lesson3SelectionSummary = `起：${openingStatus} · 承：${developmentStatus}`

  const openingVersionCount = countModule2Lesson3PanelVersions(portfolio, "opening")
  const developmentVersionCount = countModule2Lesson3PanelVersions(portfolio, "development")
  const lesson3PanelVersionCount = openingVersionCount + developmentVersionCount

  const lesson4Started = portfolio.lesson4 !== null
  const lesson4Completed = lesson4Started && lesson4Gates.completed
  let lesson4Label = "未开始"
  if (lesson4Completed) {
    lesson4Label = "已完成"
  } else if (lesson4Started) {
    const step = getModule2Lesson4FurthestStep(portfolio)
    lesson4Label = `进行中（第 ${step} 关）`
  }

  const turnStatus = describeLesson4SlotSelection(portfolio, "turn")
  const endingStatus = describeLesson4SlotSelection(portfolio, "ending")
  const lesson4SelectionSummary = `转：${turnStatus} · 合：${endingStatus}`

  const turnVersionCount = countLesson4SameSourceVersions(portfolio, "turn")
  const endingVersionCount = countLesson4SameSourceVersions(portfolio, "ending")
  const lesson4PanelVersionCount = turnVersionCount + endingVersionCount

  const lesson5 = portfolio.lesson5
  const lesson5Started = lesson5 !== null
  const lesson5Completed = computeModule2Lesson5Completed(portfolio)
  let lesson5Label = "未开始"
  if (lesson5Completed) {
    lesson5Label = "已完成"
  } else if (lesson5) {
    const furthest = getModule2Lesson5FurthestStep(portfolio)
    const raw = lesson5.contentVersion === 1 ? mapLegacyLesson5FourStep(lesson5) : lesson5.step
    const step = raw > furthest ? furthest : raw
    lesson5Label = `进行中（第 ${step} 关）`
  }
  const countedRounds = listCountedLesson5Rounds(portfolio).length
  const lesson5VerifiedRounds: "0/2" | "1/2" | "2/2" = countedRounds >= 2
    ? "2/2"
    : countedRounds === 1
      ? "1/2"
      : "0/2"

  return {
    studentName: portfolio.student.studentName,
    clazz: portfolio.student.clazz,
    classSeatCode: portfolio.student.classSeatCode,
    storyTitle,
    storyState,
    progressLabel,
    imageCount: portfolio.assetIds.length,
    lesson2Started,
    lesson2Completed,
    referenceVersionCount: countModule2CharacterReferenceVersions(portfolio),
    lesson2Label,
    lesson3Started,
    lesson3Completed,
    lesson3Label,
    lesson3SelectionSummary,
    lesson3PanelVersionCount,
    openingVersionCount,
    developmentVersionCount,
    lesson4Started,
    lesson4Completed,
    lesson4Label,
    lesson4SelectionSummary,
    lesson4PanelVersionCount,
    turnVersionCount,
    endingVersionCount,
    lesson5Started,
    lesson5Completed,
    lesson5Label,
    lesson5VerifiedRounds,
    updatedAt: portfolio.updatedAt,
  }
}
