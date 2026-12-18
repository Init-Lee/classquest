/**
 * 文件说明：课时 6 已确认作品的 JPG 生成与检查。
 * 职责：只用作品公开字段与四张已解码的主图。调用方复核定稿、管理输入位图并触发下载。
 * 更新触发：班级展示字段、排版、编码策略或允许的 JPEG 标记变化时同步更新回归。
 */

import type { Lesson6Caption, Lesson6VisibleDraft } from "../../domains/portfolio/types"
import { comicJpegFilename, drawLesson6Artwork, encodeComicJpeg } from "./comic-canvas"

/** 等待异步操作之前固定要画的内容，避免复制反馈、说明、版本记录等其他字段。 */
function visibleDraft(draft: Lesson6VisibleDraft): Lesson6VisibleDraft {
  const caption = ({ text, kind, position, scale }: Lesson6Caption) => ({ text, kind, position, scale })
  const { opening, development, turn, ending } = draft.captions
  return {
    title: draft.title,
    byline: draft.byline,
    layout: "grid2x2",
    captions: {
      opening: caption(opening), development: caption(development),
      turn: caption(turn), ending: caption(ending),
    },
  }
}

export async function waitForFonts(signal?: AbortSignal): Promise<void> {
  const error = new Error("字体还在加载，请稍后再下载。")
  const ready = typeof document !== "undefined" && document.fonts?.ready
  if (!ready) throw error
  let timer: ReturnType<typeof setTimeout> | undefined
  let cancel: (() => void) | undefined
  try {
    await new Promise<void>((resolve, reject) => {
      cancel = () => reject(signal?.reason)
      signal?.addEventListener("abort", cancel, { once: true })
      timer = setTimeout(() => reject(error), 8000)
      ready.then(() => resolve(), () => reject(error))
    })
  } finally {
    clearTimeout(timer)
    if (cancel) signal?.removeEventListener("abort", cancel)
  }
}

/** 画布从像素重新编码。只允许标准格式、颜色描述，不放行 EXIF、XMP、注释、缩略图或尾随数据。 */
export function checkJpegMarkers(bytes: Uint8Array): void {
  const invalid = new Error("展示图内容不完整，请重新生成。")
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw invalid
  let offset = 2
  let scan = false
  let hasImage = false
  while (offset < bytes.length) {
    if (scan) offset = bytes.indexOf(0xff, offset)
    if (offset < 0 || bytes[offset++] !== 0xff) break
    while (bytes[offset] === 0xff) offset++
    const marker = bytes[offset++]
    // 压缩图像里的 FF 00 和重启标记不属于应用数据。
    if (scan && (marker === 0 || (marker >= 0xd0 && marker <= 0xd7))) continue
    if (marker === 0xd9) {
      if (hasImage && offset === bytes.length) return
      break
    }
    const size = bytes[offset] * 256 + bytes[offset + 1]
    if (!Number.isInteger(size) || size < 2 || offset + size > bytes.length) break
    if ((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe) {
      const header = String.fromCharCode(...bytes.subarray(offset + 2, offset + Math.min(size, 14)))
      const jfif = marker === 0xe0 && size === 16 && header.startsWith("JFIF\0")
        && bytes[offset + 14] === 0 && bytes[offset + 15] === 0
      const color = (marker === 0xe2 && header === "ICC_PROFILE\0")
        || (marker === 0xee && size === 14 && header.startsWith("Adobe"))
      if (!jfif && !color) throw new Error("生成的展示图含有额外信息，请重新生成。")
    }
    scan = marker === 0xda
    hasImage ||= scan
    offset += size
  }
  throw invalid
}

export async function renderLesson6Jpeg(
  draft: Lesson6VisibleDraft,
  images: readonly ImageBitmap[],
  signal?: AbortSignal,
): Promise<{ blob: Blob; filename: string }> {
  signal?.throwIfAborted()
  const page = visibleDraft(draft)
  const panels = images.slice()
  await waitForFonts(signal)
  signal?.throwIfAborted()
  const canvas = document.createElement("canvas")
  try {
    const issues = drawLesson6Artwork(canvas, page, panels)
    if (issues.length) throw new Error(issues.join(" "))
    const blob = await encodeComicJpeg(canvas, signal)
    const bytes = new Uint8Array(await blob.arrayBuffer())
    signal?.throwIfAborted()
    checkJpegMarkers(bytes)
    return { blob, filename: comicJpegFilename(page.title, page.byline) }
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}
