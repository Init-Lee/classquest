/**
 * 模块二四格漫画的预览与公开 JPG 共用同一张画布。只接收作品本身，不读取学生档案。
 * 变更坐标、换行规则或导出条件时，请同步更新 comic-canvas.regression.test.ts。
 */

import { lesson6DialogueIssue } from "../../domains/portfolio/lesson6-dialogue"
import { MODULE2_FOUR_PARTS, type Lesson6Caption, type Lesson6VisibleDraft } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { decodeImageBitmap } from "@/modules/module-2-ai-comic/features/assets/image-canvas"
import { sniffImageMime } from "@/modules/module-2-ai-comic/features/assets/image-sniff"

export type ComicPage = {
  title: string
  panels: readonly { image: ImageBitmap; text: string }[]
}

type TextPanel = { text: string } & Partial<Lesson6Caption>
// 投影的原文和短句没有配文样式。师生逐关排版都要核对对白，只有学生显示署名。
type TextPage =
  | { mode: "projection"; title: string; byline: null; panels: readonly TextPanel[] }
  | { mode: "lesson6"; title: string; byline: string | null; panels: readonly Lesson6Caption[] }

export const COMIC_WIDTH = 1680
export const COMIC_HEIGHT = 2000
const PANEL_SIZE = 768
const CAPTION_HEIGHT = 120
const CAPTION_SIZE = 38
const GAP = 24
const MARGIN = 60
const HEADER = 160
const FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
const graphemes = new Intl.Segmenter("zh", { granularity: "grapheme" })
const lineBreak = /\r\n?|[\n\u2028\u2029]/u
const visible = /[^\s\p{Default_Ignorable_Code_Point}]/u
const noLineStart = "，。！？：；、）】》〉」』”’…,.!?:;)]％%"
const noLineEnd = "（【《〈「『“‘(["

/** 从第 0 格开始，坐标包含下方文字区，画布与交互按钮共用。 */
export function comicPanelRect(index: number): { x: number; y: number; width: number; height: number } {
  if (!Number.isInteger(index) || index < 0 || index >= 4) throw new RangeError("漫画格序号超出范围")
  return {
    x: MARGIN + (index % 2) * (PANEL_SIZE + GAP),
    y: HEADER + Math.floor(index / 2) * (PANEL_SIZE + CAPTION_HEIGHT + GAP),
    width: PANEL_SIZE,
    height: PANEL_SIZE + CAPTION_HEIGHT,
  }
}

/** 仅已完整绘制的公开版可下载。重绘后，之前仍在编码的结果也随之作废。 */
const printable = new WeakMap<HTMLCanvasElement, { student: boolean }>()

/** 居中绘制时同时检查字形边缘，防止斜体、组合符号越过排版区域。 */
function centeredWidth(ctx: CanvasRenderingContext2D, text: string): number {
  const metrics = ctx.measureText(text)
  return Math.max(metrics.width, 2 * (metrics.actualBoundingBoxLeft ?? 0), 2 * (metrics.actualBoundingBoxRight ?? 0))
}

function lineCenter(ctx: CanvasRenderingContext2D, text: string, y: number, height: number): number | null {
  const metrics = ctx.measureText(text)
  const min = y - height / 2 + (metrics.actualBoundingBoxAscent ?? 0)
  const max = y + height / 2 - (metrics.actualBoundingBoxDescent ?? 0)
  return min <= max ? Math.max(min, Math.min(y, max)) : null
}

/** 原文密排供教学对照。漫画最多两行，优先在停顿处断句，其次平衡两行宽度。 */
function wrapCaption(
  ctx: CanvasRenderingContext2D, text: string, original: boolean, limit: number, size: number,
): string[] | null {
  const width = (line: string) => original ? ctx.measureText(line).width : centeredWidth(ctx, line)
  const maxLines = original ? 6 : 2
  const lines: string[] = []
  for (let rest of text.split(lineBreak)) {
    if (lines.length >= maxLines || width(rest) > limit * maxLines + size) return null
    while (width(rest) > limit) {
      if (lines.length + 1 >= maxLines) return null
      let cut = 0
      let best = Infinity
      for (const { index, segment } of graphemes.segment(rest)) {
        if (!index) continue
        const left = rest.slice(0, index)
        const leftWidth = width(left)
        if (leftWidth > limit) break
        if (noLineStart.includes(segment[0]) || noLineEnd.includes(left[index - 1])) continue
        if (original) {
          cut = index
          continue
        }
        const rightWidth = width(rest.slice(index))
        if (rightWidth > limit) continue
        const pause = /[，。！？；、,.!?;]$/u.test(left)
        const insideWord = /[a-z0-9]$/i.test(left) && /^[a-z0-9]/i.test(segment)
        const score = Math.abs(leftWidth - rightWidth) + (insideWord ? 4 : pause ? -4 : 0) * size
        if (score < best) {
          best = score
          cut = index
        }
      }
      if (!cut) return null
      lines.push(rest.slice(0, cut))
      rest = rest.slice(cut)
    }
    lines.push(rest)
  }
  return lines
}

/** 姓名内可有空格，只把最后的全角空格与四位学号当作后缀。本人身份另由档案层复核。 */
function readSignature(byline: string) {
  const match = /^(.+)\u3000(\d{4})$/u.exec(byline)
  if (!match || !visible.test(match[1]) || match[1].trim() !== match[1] || /\p{Cc}/u.test(match[1])) return null
  return { name: match[1], code: match[2] }
}

function layoutHeader(ctx: CanvasRenderingContext2D, page: TextPage, paint: boolean): string[] {
  const issues: string[] = []
  const title = page.title.trim()
  const { byline } = page
  const student = byline !== null
  const limit = COMIC_WIDTH - 2 * MARGIN
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.font = "700 72px " + FONT
  if (page.mode === "lesson6" && centeredWidth(ctx, title) > limit) ctx.font = "700 62px " + FONT
  const titleY = lineCenter(ctx, title, student ? 48 : HEADER / 2, page.mode === "lesson6" ? 86 : 136)
  if (!visible.test(title)) issues.push("请给漫画写一个标题。")
  else if (lineBreak.test(title) || centeredWidth(ctx, title) > limit || titleY === null) {
    issues.push("标题放不进一行，请缩短标题。")
  } else if (paint) {
    ctx.fillStyle = "#182e3e"
    ctx.fillText(title, COMIC_WIDTH / 2, titleY)
  }

  if (student) {
    ctx.font = "600 42px " + FONT
    const y = lineCenter(ctx, byline, 119, 50)
    if (!readSignature(byline)) {
      issues.push("作品署名需要姓名和四位学号，请回课时 1 核对。")
    } else if (centeredWidth(ctx, byline) > limit || y === null) {
      issues.push("作品署名放不进一行，请回课时 1 核对姓名和学号。")
    } else if (paint) {
      ctx.fillStyle = "#20394f"
      ctx.fillText(byline, COMIC_WIDTH / 2, y)
    }
  }
  return issues
}

function captionOverflow(panel: TextPanel, index: number, original: boolean, line: number): string {
  const label = `第 ${index + 1} 格`
  if (original) return label + "的原文放不下，请展开阅读。"
  if (panel.kind === "speech") {
    return label + (line === 0 ? "的第一句" : "的第二句") + "对白放不进一行，请缩短这句。"
  }
  const help = panel.scale === "large" ? "改用常规字、缩短这句或减少换行"
    : panel.position && panel.position !== "below" ? "换到格下、缩短这句或减少换行" : "缩短这句或减少换行"
  return label + `的文字放不进两行，请${help}。`
}

function layoutCaption(
  ctx: CanvasRenderingContext2D, caption: TextPanel, index: number, original: boolean, paint: boolean,
): string {
  const { text, position = "below", kind, scale } = caption
  if (!text.trim()) return ""
  const { x, y } = comicPanelRect(index)
  const size = original ? 16 : scale === "regular" ? 32 : CAPTION_SIZE
  const speech = kind === "speech"
  const overlay = position !== "below"
  // 图内文字退开两侧，窄屏选格时角标也不盖住行首。
  const inset = overlay ? 64 : speech ? 26 : 4
  ctx.textAlign = original ? "left" : "center"
  ctx.font = `${original ? 400 : 500} ${size}px ${FONT}`
  const limit = PANEL_SIZE - inset * 2
  // 每句对白独占一行，不能把一个人的话折到另一人的位置。
  const lines = speech ? text.split(lineBreak) : wrapCaption(ctx, text, original, limit, size)
  if (!lines) return captionOverflow(caption, index, original, 0)

  const lineHeight = original ? 19 : size * 1.28
  const blockHeight = lines.length * lineHeight + 20
  const centerX = x + PANEL_SIZE / 2
  const centerY = position === "top" ? y + 24 + blockHeight / 2
    : position === "bottom" ? y + PANEL_SIZE - 24 - blockHeight / 2
    : y + PANEL_SIZE + CAPTION_HEIGHT / 2
  const rows = lines.map((line, i) => {
    if (speech && centeredWidth(ctx, line) > limit) return null
    const baseline = centerY + (i - (lines.length - 1) / 2) * lineHeight
    return original ? baseline : lineCenter(ctx, line, baseline, lineHeight)
  })
  const overflow = rows.indexOf(null)
  if (overflow !== -1) return captionOverflow(caption, index, original, overflow)
  if (!paint) return ""

  // 对白用圆角浅底，按学生填写的说话人和台词原样绘制。上沿或下沿的旁白也要与深浅不同的图片分开。
  if (speech || overlay) {
    const width = Math.ceil(Math.max(...lines.map(line => centeredWidth(ctx, line)))) + 48
    ctx.fillStyle = speech ? "#e4f1ff" : "#ffffff"
    ctx.beginPath()
    ctx.roundRect(centerX - width / 2, centerY - blockHeight / 2, width, blockHeight, speech ? 32 : 6)
    ctx.fill()
  }
  ctx.fillStyle = "#182e3e"
  lines.forEach((line, i) => ctx.fillText(line, original ? x + 4 : centerX, rows[i]!))
  return ""
}

function drawPanelImage(ctx: CanvasRenderingContext2D, image: ImageBitmap, i: number): string | null {
  const label = `第 ${i + 1} 格`
  if (!image || !(image.width > 0 && image.height > 0)) return label + "的图片没有读到，请重新加载。"
  const { x, y } = comicPanelRect(i)
  const scale = PANEL_SIZE / Math.max(image.width, image.height)
  const w = image.width * scale
  const h = image.height * scale
  try {
    ctx.drawImage(image, x + (PANEL_SIZE - w) / 2, y + (PANEL_SIZE - h) / 2, w, h)
    return null
  } catch {
    return label + "的图片无法显示，请重新加载。"
  }
}

/** 不传图片时仅测量，校验与画布使用同样的字体、坐标、折行和留白。 */
function layoutPage(
  ctx: CanvasRenderingContext2D, page: TextPage, original: boolean, images?: readonly ImageBitmap[],
): string[] {
  const issues = layoutHeader(ctx, page, !!images)
  for (let i = 0; i < 4; i++) {
    const panel = page.panels[i]
    if (images) {
      const issue = drawPanelImage(ctx, images[i], i)
      if (issue) {
        issues.push(issue)
        continue
      }
    }
    const dialogue = page.mode === "lesson6" ? lesson6DialogueIssue(page.panels[i], i) : ""
    const problem = dialogue || layoutCaption(ctx, panel, i, original, !!images)
    if (problem) issues.push(problem)
  }
  return issues
}

const unavailable = "暂时无法绘制漫画，请刷新后重试。"

function drawPage(
  canvas: HTMLCanvasElement, page: TextPage, images: readonly ImageBitmap[], original: boolean,
): string[] {
  printable.delete(canvas)
  canvas.width = COMIC_WIDTH
  canvas.height = COMIC_HEIGHT
  const ctx = canvas.getContext("2d")
  if (!ctx) return [unavailable]
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, COMIC_WIDTH, COMIC_HEIGHT)
  if (images.length !== 4 || page.panels.length !== 4) return ["请先准备好完整的四格图片。"]
  ctx.imageSmoothingQuality = "high"
  const issues = layoutPage(ctx, page, original, images)
  if (!original && issues.length === 0) printable.set(canvas, { student: page.byline !== null })
  return issues
}

export function drawComicPage(canvas: HTMLCanvasElement, page: ComicPage, mode: "comic" | "original"): string[] {
  const text: TextPage = {
    mode: "projection", title: page.title, byline: null, panels: page.panels.map(panel => ({ text: panel?.text })),
  }
  return drawPage(canvas, text, page.panels.map(panel => panel?.image), mode === "original")
}

function publicText(draft: Lesson6VisibleDraft, audience: "student" | "teacher"): TextPage {
  return {
    mode: "lesson6", title: draft.title, byline: audience === "teacher" ? null : draft.byline ?? "",
    panels: MODULE2_FOUR_PARTS.map(slot => draft.captions[slot]),
  }
}

function measurePage(page: TextPage): string[] {
  const ctx = typeof document !== "undefined" && document.createElement("canvas").getContext("2d")
  return ctx ? layoutPage(ctx, page, false) : [unavailable]
}

export function checkLesson6Layout(draft: Lesson6VisibleDraft): string[] {
  return measurePage(publicText(draft, "student"))
}

export function drawLesson6Artwork(canvas: HTMLCanvasElement, draft: Lesson6VisibleDraft, images: readonly ImageBitmap[]): string[] {
  return drawPage(canvas, publicText(draft, "student"), images, false)
}

export function checkLesson6TeachingLayout(draft: Lesson6VisibleDraft): string[] {
  return measurePage(publicText(draft, "teacher"))
}

export function drawLesson6TeachingArtwork(
  canvas: HTMLCanvasElement, draft: Lesson6VisibleDraft, images: readonly ImageBitmap[],
): string[] {
  return drawPage(canvas, publicText(draft, "teacher"), images, false)
}

function jpegBlob(canvas: HTMLCanvasElement, quality: number, signal?: AbortSignal): Promise<Blob> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted()
    const abort = () => reject(signal?.reason)
    signal?.addEventListener("abort", abort, { once: true })
    try {
      canvas.toBlob(blob => {
        signal?.removeEventListener("abort", abort)
        if (signal?.aborted) return
        if (blob?.type === "image/jpeg" && blob.size > 0) resolve(blob)
        else reject(new Error("展示图生成失败，请重试。"))
      }, "image/jpeg", quality)
    } catch {
      signal?.removeEventListener("abort", abort)
      reject(new Error("无法读取画布中的图片，请重新加载后再下载。"))
    }
  })
}

const SUGGESTED_BYTES = 1_000_000

/** 三档质量仍较大时，学生展示图才从原画布等比缩小。保留最小可读尺寸，不按体积拒收。 */
async function fitStudentJpeg(canvas: HTMLCanvasElement, blob: Blob, signal?: AbortSignal) {
  let best = { blob, width: COMIC_WIDTH, height: COMIC_HEIGHT }
  const scaled = document.createElement("canvas")
  try {
    for (const height of [1800, 1600]) {
      signal?.throwIfAborted()
      const width = Math.round(COMIC_WIDTH * height / COMIC_HEIGHT)
      scaled.width = width
      scaled.height = height
      const ctx = scaled.getContext("2d")
      if (!ctx) break
      ctx.imageSmoothingQuality = "high"
      ctx.drawImage(canvas, 0, 0, width, height)
      const candidate = await jpegBlob(scaled, 0.78, signal)
      if (candidate.size < best.blob.size) best = { blob: candidate, width, height }
      if (best.blob.size <= SUGGESTED_BYTES) break
    }
    return best
  } finally {
    scaled.width = 0
    scaled.height = 0
  }
}

export async function encodeComicJpeg(canvas: HTMLCanvasElement, signal?: AbortSignal): Promise<Blob> {
  signal?.throwIfAborted()
  const edition = printable.get(canvas)
  if (!edition || canvas.width !== COMIC_WIDTH || canvas.height !== COMIC_HEIGHT) {
    throw new Error("请先完成四格排版，再下载展示图。")
  }
  let full = await jpegBlob(canvas, 0.88, signal)
  for (const quality of [0.83, 0.78]) {
    signal?.throwIfAborted()
    if (full.size <= SUGGESTED_BYTES || printable.get(canvas) !== edition) break
    const candidate = await jpegBlob(canvas, quality, signal)
    if (candidate.size < full.size) full = candidate
  }
  signal?.throwIfAborted()
  if (printable.get(canvas) !== edition) throw new Error("漫画已更新，请重新下载当前版本。")
  const { blob, width, height } = edition.student && full.size > SUGGESTED_BYTES
    ? await fitStudentJpeg(canvas, full, signal)
    : { blob: full, width: COMIC_WIDTH, height: COMIC_HEIGHT }
  const format = sniffImageMime(new Uint8Array(await blob.slice(0, 3).arrayBuffer()))
  if (!format.ok || format.mime !== "image/jpeg") throw new Error("展示图格式有误，请重新下载。")
  signal?.throwIfAborted()
  const bitmap = await decodeImageBitmap(blob).catch(() => {
    signal?.throwIfAborted()
    throw new Error("生成的展示图无法打开，请重试。")
  })
  try {
    signal?.throwIfAborted()
    if (bitmap.width !== width || bitmap.height !== height) {
      throw new Error("生成的展示图尺寸不正确，请重试。")
    }
    if (printable.get(canvas) !== edition) throw new Error("漫画已更新，请重新下载当前版本。")
    return blob
  } finally {
    bitmap.close()
  }
}

function cleanFilenamePart(text: string): string {
  return text.normalize("NFC")
    .replace(/[\\/:*?"<>|\p{Cc}\u202a-\u202e\u2066-\u2069]+/gu, "-")
    .replace(/^[.\s-]+|[.\s-]+$/g, "")
}

/** 学生下载沿用定稿署名。学号按原文保留，长标题只截取作品名部分。 */
export function lesson6FilenameAuthor(byline: string): string {
  const author = readSignature(byline)
  if (!author) throw new Error("作品署名需要姓名和四位学号，请回课时 1 核对。")
  const name = cleanFilenamePart(author.name).replace(/[\s-]+/gu, "-")
  if (!name) throw new Error("姓名无法用于文件名，请回课时 1 核对。")
  return author.code + "-" + name
}

export function comicJpegFilename(title: string, byline?: string): string {
  const prefix = byline === undefined ? "" : lesson6FilenameAuthor(byline) + "-"
  const clean = cleanFilenamePart(title.trim().replace(/\.jpe?g$/i, ""))
  let stem = ""
  for (const { segment } of graphemes.segment(clean)) {
    if (prefix.length + stem.length + segment.length > 72) break
    stem += segment
  }
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(stem)) stem = "_" + stem
  return prefix + (stem || "漫画作品") + ".jpg"
}
