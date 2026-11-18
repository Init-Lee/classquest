/**
 * 文件说明：模块 2 课时 3 起/承漫画图上传服务。
 * 职责：在发起任何异步图片解码之前，同步校验并深拷贝冻结课时 3 单格漫画图的槽位（仅限 opening / development）、学生核对后的非空实际提示词、确认时间、本次实际附给外部工具的参考图资产 ID（绝不默认填入可用参考图）、工具名称与历史上下文快照，并在第一个 await 前登记在途任务；随后复用统一的 prepareModule2Image 在事务外完成图片准备，交由保存协调器原子提交。不自建图片解码管线，也不直写 IndexedDB。
 * 更新触发：课时 3 图片上传前置校验规则、在途任务登记时机、准备与提交衔接顺序或学生端提示短句变化时，需要同步更新本文件与相关回归测试。
 */

import {
  MODULE2_IMAGE_STUDENT_MESSAGES,
  module2ImageResult,
  type Module2CreateLesson3ImageCaptureInput,
  type Module2ImageSubmitResult,
  type Module2Lesson3ImageUploadCapture,
  type PreparedModule2Image,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import {
  cloneModule2ImageUploadCapture,
  isModule2Lesson3PanelSlot,
  isValidModule2IsoTimestamp,
  validateAndFreezeModule2Lesson3UploadInput,
  type Module2Lesson3UploadInput,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import { normalizeModule2Lesson3Text } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import { createModule2Id, type Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import {
  Module2ImageError,
  prepareModule2Image,
  type PrepareModule2ImageDeps,
} from "@/modules/module-2-ai-comic/features/assets/asset-service"

export type Module2Lesson3PanelUploadRequest = Omit<Module2Lesson3UploadInput, "promptConfirmedAt"> & {
  /** 点击“确认记录并保存这张”的非空 ISO 8601 时间字符串；省略时在点击当下自动生成，显式传入空串或非法时间则拒绝。 */
  promptConfirmedAt?: string
}

/** 最小捕获边界（不反向依赖 app 层协调器类）。 */
export interface Module2Lesson3CaptureBoundary {
  getCurrent(): Module2Portfolio | null
  createImageCapture(input: Module2CreateLesson3ImageCaptureInput): Module2Lesson3ImageUploadCapture
}

export type CaptureModule2Lesson3PanelResult =
  | { ok: true; capture: Module2Lesson3ImageUploadCapture }
  | { ok: false; message: string }

/**
 * 同步校验并从当前协调器边界冻结课时 3 面板上传捕获。
 * 供测试、演示上传或调用方在任何异步步骤开始前完成前置校验与快照深拷贝。
 */
export function captureModule2Lesson3PanelUpload(
  boundary: Module2Lesson3CaptureBoundary,
  input: Module2Lesson3PanelUploadRequest,
): CaptureModule2Lesson3PanelResult {
  const promptConfirmedAt = input.promptConfirmedAt === undefined
    ? new Date().toISOString()
    : input.promptConfirmedAt
  const validated = validateAndFreezeModule2Lesson3UploadInput(boundary.getCurrent(), {
    ...input,
    promptConfirmedAt,
  })
  if (!validated.ok) {
    return { ok: false, message: validated.message }
  }
  return {
    ok: true,
    capture: boundary.createImageCapture(validated.value),
  }
}

function validateCapturedLesson3Payload(capture: Module2Lesson3ImageUploadCapture): string | null {
  if (capture.origin !== "lesson3-upload") {
    return "图片上传来源标记不匹配，请重新选择图片。"
  }
  if (!isModule2Lesson3PanelSlot(capture.slot)) {
    return "课时 3 只能上传“起”或“承”两格的漫画图片。"
  }
  if (typeof capture.prompt !== "string" || normalizeModule2Lesson3Text(capture.prompt) === "") {
    return "请先核对并填写这张图实际使用的提示词，不能为空。"
  }
  if (!isValidModule2IsoTimestamp(capture.promptConfirmedAt)) {
    return "缺少有效的提示词核对时间，请重新确认后再保存。"
  }
  if (!capture.lesson3Context || capture.lesson3Context.slot !== capture.slot) {
    return "图片生成上下文与当前漫画格不一致，请重试。"
  }
  return null
}

/**
 * 提交一张已冻结课时 3 捕获的图片：
 * - 在进入异步 prepareModule2Image 之前同步复核并深拷贝冻结 capture，隔绝准备期间外部草稿或页签变化；
 * - 复用统一的 prepareModule2Image（魔数识别、尺寸/像素限额、EXIF 方向、主图 1536 / 原图保留 / 缩略图 384、SHA-256）；
 * - 准备完成后交给协调器 submit 做原子入库。
 */
export async function uploadModule2CapturedPanelImage(
  file: Blob,
  capture: Module2Lesson3ImageUploadCapture,
  submit: (
    prepared: PreparedModule2Image,
    capture: Module2Lesson3ImageUploadCapture,
  ) => Promise<Module2ImageSubmitResult>,
  report?: (message: string) => void,
  prepareDeps?: PrepareModule2ImageDeps,
): Promise<Module2ImageSubmitResult> {
  const invalidReason = validateCapturedLesson3Payload(capture)
  if (invalidReason) {
    return module2ImageResult(
      "failed",
      capture?.operationId || createModule2Id("m2op-rejected"),
      invalidReason,
    )
  }
  const frozenCapture = cloneModule2ImageUploadCapture(capture)
  report?.(MODULE2_IMAGE_STUDENT_MESSAGES.processing)
  try {
    const prepared = await prepareModule2Image(file, undefined, prepareDeps)
    return await submit(prepared, frozenCapture)
  } catch (error) {
    const message = error instanceof Module2ImageError
      ? error.message
      : MODULE2_IMAGE_STUDENT_MESSAGES.saveFailed
    return module2ImageResult("failed", frozenCapture.operationId, message)
  }
}

export interface UploadModule2Lesson3PanelImageOptions {
  file: Blob
  input: Module2Lesson3PanelUploadRequest
  captureUpload: (input: Module2Lesson3PanelUploadRequest) => CaptureModule2Lesson3PanelResult
  submit: (
    prepared: PreparedModule2Image,
    capture: Module2Lesson3ImageUploadCapture,
  ) => Promise<Module2ImageSubmitResult>
  /** 在任何 await 之前同步登记在途图片工作，确保 .cqpack 导出等待准备与提交全部落定。 */
  trackWork?: (work: Promise<unknown>) => void
  report?: (message: string) => void
  prepareDeps?: PrepareModule2ImageDeps
}

/**
 * 课时 3 面板图片一步式上传入口（学生上传与教师演示上传共用）：
 * 1. 同步阶段（零 await）完成前置校验与快照冻结；不合法时直接返回失败提示，不启动图片解码；
 * 2. 同步阶段（零 await）通过 trackWork 登记整个“异步准备 + 串行提交”Promise，杜绝导出插队；
 * 3. 事务外执行 prepareModule2Image，再交由保存协调器基于最新文字态原子提交。
 */
export function uploadModule2Lesson3PanelImage(
  options: UploadModule2Lesson3PanelImageOptions,
): Promise<Module2ImageSubmitResult> {
  const captured = options.captureUpload(options.input)
  if (!captured.ok) {
    return Promise.resolve(
      module2ImageResult("failed", createModule2Id("m2op-rejected"), captured.message),
    )
  }
  const frozenCapture = cloneModule2ImageUploadCapture(captured.capture)
  const work = uploadModule2CapturedPanelImage(
    options.file,
    frozenCapture,
    options.submit,
    options.report,
    options.prepareDeps,
  )
  options.trackWork?.(work)
  return work
}
