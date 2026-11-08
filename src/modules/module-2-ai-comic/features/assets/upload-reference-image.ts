/**
 * 文件说明：模块 2 参考图上传入口。
 * 职责：先在事务外调用现有的图片准备，再把已准备好的图片交给调用方传入的提交函数。本文件不写数据库，也不做第二套保存队列。
 * 更新触发：准备和提交的先后顺序，或处理中的学生短句变化时，需要同步更新本文件。
 */

import { Module2ImageError, prepareModule2Image } from "@/modules/module-2-ai-comic/features/assets/asset-service"
import {
  MODULE2_IMAGE_STUDENT_MESSAGES,
  module2ImageResult,
  type Module2ImageSubmitResult,
  type Module2ImageUploadCapture,
  type PreparedModule2Image,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"

/**
 * 准备期间可以继续改文字。提交函数负责进入保存协调器，并在准备完成后再次核对代次。
 * report 收到的是“图片正在处理，请稍候。”
 */
export async function uploadModule2ReferenceImage(
  file: Blob,
  capture: Module2ImageUploadCapture,
  submit: (prepared: PreparedModule2Image, capture: Module2ImageUploadCapture) => Promise<Module2ImageSubmitResult>,
  report?: (message: string) => void,
): Promise<Module2ImageSubmitResult> {
  report?.(MODULE2_IMAGE_STUDENT_MESSAGES.processing)
  try {
    const prepared = await prepareModule2Image(file)
    return submit(prepared, capture)
  } catch (error) {
    const message = error instanceof Module2ImageError ? error.message : MODULE2_IMAGE_STUDENT_MESSAGES.saveFailed
    return module2ImageResult("failed", capture.operationId, message)
  }
}
