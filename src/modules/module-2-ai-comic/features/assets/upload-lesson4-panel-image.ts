/**
 * 文件说明：模块 2 课时 4 转/合漫画图上传服务。
 * 职责：在任何异步解码之前，同步决定按原出图轮次还是按当前选图新开一轮，冻结实际提示词和勾选来源，再复用统一的图片准备和保存协调器。不自建解码管线，也不直接写 IndexedDB。
 * 更新触发：课时 4 上传前置校验、轮次选择、在途任务登记时机或学生端提示短句变化时，需要同步更新本文件与上传回归测试。
 */

import {
  MODULE2_IMAGE_STUDENT_MESSAGES,
  module2ImageResult,
  type Module2CreateLesson4ImageCaptureInput,
  type Module2ImageSubmitResult,
  type Module2Lesson4ImageUploadCapture,
  type PreparedModule2Image,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import {
  cloneModule2ImageUploadCapture,
  isModule2Lesson4PanelSlot,
  isValidModule2IsoTimestamp,
  validateAndFreezeModule2Lesson4UploadInput,
  type Module2Lesson4UploadInput,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import { normalizeModule2Lesson3Text } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import { createModule2Id, type Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import {
  Module2ImageError,
  prepareModule2Image,
  type PrepareModule2ImageDeps,
} from "@/modules/module-2-ai-comic/features/assets/asset-service"

export type Module2Lesson4PanelUploadRequest = Omit<Module2Lesson4UploadInput, "promptConfirmedAt"> & {
  promptConfirmedAt?: string
}

/** 最小捕获边界。开始新一轮时，先把更新后的档案交回协调器，再冻结捕获。 */
export interface Module2Lesson4CaptureBoundary {
  getCurrent(): Module2Portfolio | null
  createImageCapture(input: Module2CreateLesson4ImageCaptureInput): Module2Lesson4ImageUploadCapture
  commitPortfolio?(portfolio: Module2Portfolio): void
}

export type CaptureModule2Lesson4PanelResult =
  | { ok: true; capture: Module2Lesson4ImageUploadCapture }
  | { ok: false; message: string }

export function captureModule2Lesson4PanelUpload(
  boundary: Module2Lesson4CaptureBoundary,
  input: Module2Lesson4PanelUploadRequest,
): CaptureModule2Lesson4PanelResult {
  const promptConfirmedAt = input.promptConfirmedAt === undefined
    ? new Date().toISOString()
    : input.promptConfirmedAt
  const validated = validateAndFreezeModule2Lesson4UploadInput(boundary.getCurrent(), {
    ...input,
    promptConfirmedAt,
  })
  if (!validated.ok) return { ok: false, message: validated.message }
  const current = boundary.getCurrent()
  if (current && validated.portfolio !== current) boundary.commitPortfolio?.(validated.portfolio)
  return { ok: true, capture: boundary.createImageCapture(validated.value) }
}

function validateCapturedLesson4Payload(capture: Module2Lesson4ImageUploadCapture): string | null {
  if (capture.origin !== "lesson4-upload") return "图片上传来源标记不匹配，请重新选择图片。"
  if (!isModule2Lesson4PanelSlot(capture.slot)) return "课时 4 只能上传“转”或“合”的漫画图片。"
  if (typeof capture.prompt !== "string" || normalizeModule2Lesson3Text(capture.prompt) === "") {
    return "请先核对并填写这张图实际使用的提示词，不能为空。"
  }
  if (!isValidModule2IsoTimestamp(capture.promptConfirmedAt)) return "缺少有效的提示词核对时间，请重新确认后再保存。"
  if (!capture.lesson4Context || capture.lesson4Context.slot !== capture.slot) {
    return "图片生成上下文与当前漫画格不一致，请重试。"
  }
  return null
}

export async function uploadModule2CapturedLesson4PanelImage(
  file: Blob,
  capture: Module2Lesson4ImageUploadCapture,
  submit: (
    prepared: PreparedModule2Image,
    capture: Module2Lesson4ImageUploadCapture,
  ) => Promise<Module2ImageSubmitResult>,
  report?: (message: string) => void,
  prepareDeps?: PrepareModule2ImageDeps,
): Promise<Module2ImageSubmitResult> {
  const invalidReason = validateCapturedLesson4Payload(capture)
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

export interface UploadModule2Lesson4PanelImageOptions {
  file: Blob
  input: Module2Lesson4PanelUploadRequest
  captureUpload: (input: Module2Lesson4PanelUploadRequest) => CaptureModule2Lesson4PanelResult
  submit: (
    prepared: PreparedModule2Image,
    capture: Module2Lesson4ImageUploadCapture,
  ) => Promise<Module2ImageSubmitResult>
  trackWork?: (work: Promise<unknown>) => void
  report?: (message: string) => void
  prepareDeps?: PrepareModule2ImageDeps
}

/**
 * 课时 4 面板图片一步式上传。
 * 同步阶段先校验轮次和勾选，再登记在途任务；图片准备完成以后才交给协调器落盘。
 */
export function uploadModule2Lesson4PanelImage(
  options: UploadModule2Lesson4PanelImageOptions,
): Promise<Module2ImageSubmitResult> {
  const captured = options.captureUpload(options.input)
  if (!captured.ok) {
    return Promise.resolve(module2ImageResult("failed", createModule2Id("m2op-rejected"), captured.message))
  }
  const frozenCapture = cloneModule2ImageUploadCapture(captured.capture)
  const work = uploadModule2CapturedLesson4PanelImage(
    options.file,
    frozenCapture,
    options.submit,
    options.report,
    options.prepareDeps,
  )
  options.trackWork?.(work)
  return work
}
