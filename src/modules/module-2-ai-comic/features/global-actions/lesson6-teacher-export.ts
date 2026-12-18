/**
 * 文件说明：课时 6 教师逐关示范的 JPG 与离线快照。
 * 职责：只用本次示范的内存文字和四张位图。调用方控制取消、下载并持有原位图。
 * 更新触发：示例状态、允许展示的字段或文件名规则变化时同步更新回归测试。
 */

import type { Lesson6Caption, Lesson6VisibleDraft } from "../../domains/portfolio/types"
import { comicJpegFilename, drawLesson6TeachingArtwork, encodeComicJpeg } from "../comic-export/comic-canvas"
import { checkJpegMarkers, waitForFonts } from "../comic-export/lesson6-jpeg"
import { buildLesson6TeachingSnapshotHtml } from "./lesson6-stage-snapshot"

export type Lesson6TeachingRecord = {
  draft: Lesson6VisibleDraft
  before: Lesson6VisibleDraft | null
  feedback: string
  statement: string
  confirmed: boolean
  finalized: boolean
}

/** 不访问传入对象上的署名或额外属性。固定本次点击时的内容，避免等字体时画面与说明错版。 */
function teachingDraft(draft: Lesson6VisibleDraft): Lesson6VisibleDraft {
  const copy = ({ text, kind, position, scale }: Lesson6Caption) => ({ text, kind, position, scale })
  const { opening, development, turn, ending } = draft.captions
  return {
    title: draft.title, byline: "", layout: "grid2x2",
    captions: { opening: copy(opening), development: copy(development), turn: copy(turn), ending: copy(ending) },
  }
}

function teachingRecord(record: Lesson6TeachingRecord, draft: Lesson6VisibleDraft): Lesson6TeachingRecord {
  const { before, feedback, statement } = record
  const confirmed = Boolean(before && feedback.trim() && record.confirmed)
  return {
    draft, before: before && teachingDraft(before), feedback, statement, confirmed,
    finalized: Boolean(confirmed && statement.trim() && record.finalized),
  }
}

export async function buildLesson6TeachingFile(
  format: "jpg" | "html",
  record: Lesson6TeachingRecord,
  images: readonly ImageBitmap[],
  signal: AbortSignal,
): Promise<{ blob: Blob; filename: string }> {
  signal.throwIfAborted()
  const draft = teachingDraft(record.draft)
  const snapshot = format === "html" ? teachingRecord(record, draft) : null
  const panels = images.slice()
  const now = new Date()
  await waitForFonts(signal)
  signal.throwIfAborted()
  const canvas = document.createElement("canvas")
  try {
    const issues = drawLesson6TeachingArtwork(canvas, draft, panels)
    if (issues.length) throw new Error(issues.join(" "))
    const blob = await encodeComicJpeg(canvas, signal)
    signal.throwIfAborted()
    const bytes = new Uint8Array(await blob.arrayBuffer())
    signal.throwIfAborted()
    checkJpegMarkers(bytes)
    if (!snapshot) return { blob, filename: "教学演示-" + comicJpegFilename(draft.title) }

    const html = buildLesson6TeachingSnapshotHtml(snapshot, bytes, now)
    signal.throwIfAborted()
    return {
      blob: new Blob([html], { type: "text/html;charset=utf-8" }),
      filename: `ClassQuest-模块2课时6教学演示快照-${now.toISOString().slice(0, 10)}.html`,
    }
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}
