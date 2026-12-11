/**
 * 文件说明：模块 2 已准备图片的上传捕获判别联合、提交参数与学生端提示短句定义。
 * 职责：在领域层定义“事务外图片准备”与“保存协调器原子提交”之间的数据契约，用 origin 判别联合区分课时 2 参考图、课时 3 起承图、课时 4 转合图和课时 5 四格修改图，确保 Provider 与协调器不依赖图片准备服务实现。
 * 更新触发：图片上传捕获字段、判别来源（origin）、课时 2/3/4/5 生成上下文载荷、提交结果结构或学生可见短句变化时，需要同步更新本文件、image-versions.ts、module2-save-coordinator.ts 与相关回归测试。
 */

import type {
  AssetId,
  ImageSlot,
  Lesson2GenerationContext,
  Lesson3GenerationContext,
  Lesson3PanelSlot,
  Lesson4GenerationContext,
  Lesson4PanelSlot,
  Lesson5GenerationContext,
  Lesson5PanelSlot,
  Module2Portfolio,
  Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

/** 给学生看的四句。不要改成带 schema、Blob、IndexedDB、JSON 或堆栈的句子。 */
export const MODULE2_IMAGE_STUDENT_MESSAGES = {
  processing: "图片正在处理，请稍候。",
  saveFailed: "这张图片没有保存成功，原来的图片和文字还在。请重试。",
  contextSwitched: "作品已切换，这次图片没有加入。请在当前作品中重新选择图片。",
  unreadable: "暂时读不到选定的图片，请重新导入之前保存的学习包，或重新上传图片。",
} as const

export type Module2ImageStudentMessage = (typeof MODULE2_IMAGE_STUDENT_MESSAGES)[keyof typeof MODULE2_IMAGE_STUDENT_MESSAGES]

/** 事务外已经准备好的图片。原图宽高是文件头尺寸，显示宽高来自解码。 */
export interface PreparedModule2Image {
  original: Module2StoredAsset
  main: Module2StoredAsset
  /** 主图直接沿用原图字节（未缩小），两者只存一份。 */
  mainIsOriginal: boolean
  thumbnail: { blob: Blob; width: number; height: number }
  /** 解码后的显示宽。不写进资产身份。 */
  displayWidth: number
  /** 解码后的显示高。不写进资产身份。 */
  displayHeight: number
}

export type Module2ImageSession = "student" | "teacher"

export type Module2ImageUploadOrigin = "lesson2-upload" | "lesson3-upload" | "lesson4-upload" | "lesson5-upload"

/** 点击上传时冻结的公共协调器令牌与基础元数据。准备完成后再拿它核对，不能改用准备结束时的新草稿。 */
export interface Module2ImageUploadCaptureBase {
  operationId: string
  portfolioId: string
  generation: number
  imageEpoch: number
  session: Module2ImageSession
  sourceSnapshotId: string
  /** 本张图片实际使用的提示词文本。 */
  prompt: string
  note: string
  /** 外部绘图工具名称（选填，已清洗首尾空白）。 */
  toolLabel: string
  /** 仅包含本次实际附给外部工具的参考图资产 ID；参考图可用不等于实际已附，未附图时为空数组。 */
  referenceAssetIds: AssetId[]
  /** 开发夹具可关；学生上传保持默认 true，会写成活动档案。 */
  activate: boolean
}

/** 课时 2 上传捕获分支（角色参考图及开发夹具）。 */
export interface Module2Lesson2ImageUploadCapture extends Module2ImageUploadCaptureBase {
  origin: "lesson2-upload"
  slot: ImageSlot
  lesson2Context: Lesson2GenerationContext
}

/** 课时 3 上传捕获分支（仅限起 opening / 承 development 两格漫画图，含逐张提示词核对时间与冻结快照）。 */
export interface Module2Lesson3ImageUploadCapture extends Module2ImageUploadCaptureBase {
  origin: "lesson3-upload"
  slot: Lesson3PanelSlot
  /** 学生点击“确认记录并保存这张”的非空 ISO 8601 时间字符串。 */
  promptConfirmedAt: string
  lesson3Context: Lesson3GenerationContext
}

/** 课时 4 上传捕获分支（仅限转 turn / 合 ending，上下文里同时留下可用参考和实际勾选）。 */
export interface Module2Lesson4ImageUploadCapture extends Module2ImageUploadCaptureBase {
  origin: "lesson4-upload"
  slot: Lesson4PanelSlot
  promptConfirmedAt: string
  lesson4Context: Lesson4GenerationContext
}

/** 课时 5 上传捕获分支。四格都可以是目标格，来源必须是 lesson5-upload，不能写成课时 4。 */
export interface Module2Lesson5ImageUploadCapture extends Module2ImageUploadCaptureBase {
  origin: "lesson5-upload"
  slot: Lesson5PanelSlot
  promptConfirmedAt: string
  lesson5Context: Lesson5GenerationContext
}

/** 按课时来源区分的图片上传捕获判别联合。 */
export type Module2ImageUploadCapture =
  | Module2Lesson2ImageUploadCapture
  | Module2Lesson3ImageUploadCapture
  | Module2Lesson4ImageUploadCapture
  | Module2Lesson5ImageUploadCapture

/**
 * 协调器 createImageCapture 的输入判别联合：
 * - 课时 2 分支允许省略 origin（默认补为 "lesson2-upload"），保持既有调用方 100% 向后兼容；
 * - 课时 3 分支必须显式传入 origin: "lesson3-upload"、合法起承 slot、非空 promptConfirmedAt 与 lesson3Context。
 */
export type Module2CreateLesson2ImageCaptureInput = Omit<
  Module2Lesson2ImageUploadCapture,
  "origin" | "operationId" | "portfolioId" | "generation" | "imageEpoch" | "session"
> & {
  origin?: "lesson2-upload"
}

export type Module2CreateLesson3ImageCaptureInput = Omit<
  Module2Lesson3ImageUploadCapture,
  "operationId" | "portfolioId" | "generation" | "imageEpoch" | "session"
>

export type Module2CreateLesson4ImageCaptureInput = Omit<
  Module2Lesson4ImageUploadCapture,
  "operationId" | "portfolioId" | "generation" | "imageEpoch" | "session"
>

export type Module2CreateLesson5ImageCaptureInput = Omit<
  Module2Lesson5ImageUploadCapture,
  "operationId" | "portfolioId" | "generation" | "imageEpoch" | "session"
>

export type Module2CreateImageCaptureInput =
  | Module2CreateLesson2ImageCaptureInput
  | Module2CreateLesson3ImageCaptureInput
  | Module2CreateLesson4ImageCaptureInput
  | Module2CreateLesson5ImageCaptureInput

export type Module2ImageSubmitStatus = "saved" | "failed" | "cancelled"

export interface Module2ImageSubmitResult {
  status: Module2ImageSubmitStatus
  /** 这一次要给学生看的那一句。成功时为空，页面用处理中的短句。 */
  message: string
  /** 四句都在结果里，页面直接取，不再各写一套。 */
  studentMessages: typeof MODULE2_IMAGE_STUDENT_MESSAGES
  operationId: string
  portfolio: Module2Portfolio | null
  versionId: string | null
}

export function module2ImageResult(
  status: Module2ImageSubmitStatus,
  operationId: string,
  message: string,
  portfolio: Module2Portfolio | null = null,
  versionId: string | null = null,
): Module2ImageSubmitResult {
  return {
    status,
    message,
    studentMessages: MODULE2_IMAGE_STUDENT_MESSAGES,
    operationId,
    portfolio,
    versionId,
  }
}
