/**
 * 文件说明：模块 2 课时 5 四格修改图上传服务。
 * 职责：在任何异步解码之前，同步决定按原出图轮次还是按当前选图重新准备，冻结实际提示词和附图互斥选择，再复用统一的图片准备和保存协调器。目标格可以是起、承、转、合。不自建解码管线，也不直接写 IndexedDB。
 * 更新触发：课时 5 上传前置校验、轮次选择、附图互斥或在途任务登记时机变化时，需要同步更新本文件与上传回归测试。
 */

import {
  MODULE2_IMAGE_STUDENT_MESSAGES,
  module2ImageResult,
  type Module2CreateLesson5ImageCaptureInput,
  type Module2ImageSubmitResult,
  type Module2Lesson5ImageUploadCapture,
  type PreparedModule2Image,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import {
  cloneModule2ImageUploadCapture,
  isModule2Lesson5PanelSlot,
  isValidModule2IsoTimestamp,
  validateAndFreezeModule2Lesson5UploadInput,
  type Module2Lesson5UploadInput,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import { normalizeModule2Lesson3Text } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import { createModule2Id, type Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import {
  Module2ImageError,
  prepareModule2Image,
  type PrepareModule2ImageDeps,
} from "@/modules/module-2-ai-comic/features/assets/asset-service"

export type Module2Lesson5PanelUploadRequest = Omit<Module2Lesson5UploadInput, "promptConfirmedAt"> & {
  promptConfirmedAt?: string
}

/** 最小捕获边界。开始新一轮时，先把更新后的档案交回协调器，再冻结捕获。 */
export interface Module2Lesson5CaptureBoundary {
  getCurrent(): Module2Portfolio | null
  createImageCapture(input: Module2CreateLesson5ImageCaptureInput): Module2Lesson5ImageUploadCapture
  commitPortfolio?(portfolio: Module2Portfolio): void
}

export type CaptureModule2Lesson5PanelResult =
  | { ok: true; capture: Module2Lesson5ImageUploadCapture }
  | { ok: false; message: string }

export function captureModule2Lesson5PanelUpload(
  boundary: Module2Lesson5CaptureBoundary,
  input: Module2Lesson5PanelUploadRequest,
): CaptureModule2Lesson5PanelResult {
  const promptConfirmedAt = input.promptConfirmedAt === undefined
    ? new Date().toISOString()
    : input.promptConfirmedAt
  const validated = validateAndFreezeModule2Lesson5UploadInput(boundary.getCurrent(), {
    ...input,
    promptConfirmedAt,
  })
  if (!validated.ok) return { ok: false, message: validated.message }
  const current = boundary.getCurrent()
  if (current && validated.portfolio !== current) boundary.commitPortfolio?.(validated.portfolio)
  return { ok: true, capture: boundary.createImageCapture(validated.value) }
}

function validateCapturedLesson5Payload(capture: Module2Lesson5ImageUploadCapture): string | null {
  if (capture.origin !== "lesson5-upload") return "图片上传来源标记不匹配，请重新选择图片。"
  if (!isModule2Lesson5PanelSlot(capture.slot)) return "课时 5 只能上传起、承、转、合其中一格。"
  if (typeof capture.prompt !== "string" || normalizeModule2Lesson3Text(capture.prompt) === "") {
    return "请先核对并填写这张图实际使用的提示词，不能为空。"
  }
  if (!isValidModule2IsoTimestamp(capture.promptConfirmedAt)) return "缺少有效的提示词核对时间，请重新确认后再保存。"
  if (!capture.lesson5Context || capture.lesson5Context.slot !== capture.slot) {
    return "图片生成上下文与当前漫画格不一致，请重试。"
  }
  return null
}

export async function uploadModule2CapturedLesson5PanelImage(
  file: Blob,
  capture: Module2Lesson5ImageUploadCapture,
  submit: (
    prepared: PreparedModule2Image,
    capture: Module2Lesson5ImageUploadCapture,
  ) => Promise<Module2ImageSubmitResult>,
  report?: (message: string) => void,
  prepareDeps?: PrepareModule2ImageDeps,
): Promise<Module2ImageSubmitResult> {
  const invalidReason = validateCapturedLesson5Payload(capture)
  if (invalidReason) {
    return module2ImageResult("failed", capture?.operationId || createModule2Id("m2op-rejected"), invalidReason)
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

export interface UploadModule2Lesson5PanelImageOptions {
  file: Blob
  input: Module2Lesson5PanelUploadRequest
  captureUpload: (input: Module2Lesson5PanelUploadRequest) => CaptureModule2Lesson5PanelResult
  submit: (
    prepared: PreparedModule2Image,
    capture: Module2Lesson5ImageUploadCapture,
  ) => Promise<Module2ImageSubmitResult>
  trackWork?: (work: Promise<unknown>) => void
  report?: (message: string) => void
  prepareDeps?: PrepareModule2ImageDeps
}

/**
 * 课时 5 面板图片一步式上传。
 * 同步阶段先校验轮次和附图选择，再登记在途任务；图片准备完成以后才交给协调器落盘。
 */
export function uploadModule2Lesson5PanelImage(
  options: UploadModule2Lesson5PanelImageOptions,
): Promise<Module2ImageSubmitResult> {
  const captured = options.captureUpload(options.input)
  if (!captured.ok) {
    return Promise.resolve(module2ImageResult("failed", createModule2Id("m2op-rejected"), captured.message))
  }
  const frozenCapture = cloneModule2ImageUploadCapture(captured.capture)
  const work = uploadModule2CapturedLesson5PanelImage(
    options.file,
    frozenCapture,
    options.submit,
    options.report,
    options.prepareDeps,
  )
  options.trackWork?.(work)
  return work
}
