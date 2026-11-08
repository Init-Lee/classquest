/**
 * 文件说明：模块 2 已准备图片的提交参数，以及给学生看的图片短句。
 * 职责：把“准备图片”和“提交图片”之间的数据放在领域层。保存协调器和上传入口都用这些类型，Provider 不必引用图片准备服务里的类型。
 * 更新触发：提交参数、操作结果、或下面四句学生文案变化时，需要同步更新本文件、保存协调器和回归测试。
 */

import type {
  AssetId,
  ImageSlot,
  Lesson2GenerationContext,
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

/** 点击上传时冻结的上下文。准备完成后再拿它核对，不能改用准备结束时的新档案。 */
export interface Module2ImageUploadCapture {
  operationId: string
  portfolioId: string
  generation: number
  imageEpoch: number
  session: Module2ImageSession
  sourceSnapshotId: string
  prompt: string
  lesson2Context: Lesson2GenerationContext
  slot: ImageSlot
  note: string
  toolLabel: string
  referenceAssetIds: AssetId[]
  /** 开发夹具可关；学生上传保持默认，会写成活动档案。 */
  activate: boolean
}

export type Module2ImageSubmitStatus = "saved" | "failed" | "cancelled"

export interface Module2ImageSubmitResult {
  status: Module2ImageSubmitStatus
  /** 这一次要给学生看的那一句。成功时为空，页面用处理中的短句。 */
  message: string
  /** 四句都在结果里，下一批页面直接取，不再各写一套。 */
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
