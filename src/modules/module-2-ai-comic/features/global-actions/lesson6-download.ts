/**
 * 文件说明：学生第六课的定稿下载。完成页、我的漫画和首页课卡共用。
 * 职责：从已保存且仍有效的版本核实四张主图，用相同的成图生成 JPG 或内嵌图片的 HTML。
 * 更新触发：定稿有效性、图片核对、文件输出或跨标签页版本规则变化。
 */
import { sameLesson6Composition, sameLesson6Check } from "../../domains/portfolio/lesson6-composition"
import { resolveLesson6Navigation } from "../../domains/portfolio/lesson6-navigation"
import { selectLesson6MainAssets } from "../../domains/portfolio/lesson6-selectors"
import { MODULE2_FOUR_PARTS, type Module2Portfolio } from "../../domains/portfolio/types"
import { decodeLesson6MainImage } from "../assets/lesson6-asset-check"
import { renderLesson6Jpeg } from "../comic-export/lesson6-jpeg"
import { buildLesson6StageSnapshot } from "./lesson6-stage-snapshot"
import { verifyStudentVersion, type StudentFileSession } from "./student-file-session"

async function renderFinal(portfolio: Module2Portfolio, session: StudentFileSession, signal: AbortSignal) {
  const final = portfolio.lesson6?.final
  const panels = selectLesson6MainAssets(portfolio)
  if (!final || panels.status !== "selected" || !resolveLesson6Navigation(portfolio, { status: "ready" }).completed) {
    throw new Error("请先核对四格图片并确认当前版本已定稿。")
  }

  const images: ImageBitmap[] = []
  try {
    for (const slot of MODULE2_FOUR_PARTS) {
      signal.throwIfAborted()
      const id = panels.mainAssetIds[slot]
      try {
        const asset = await session.readReferenceAsset(id)
        signal.throwIfAborted()
        const bitmap = asset && await decodeLesson6MainImage(id, asset, signal)
        if (!bitmap) throw new Error()
        images.push(bitmap)
      } catch {
        signal.throwIfAborted()
        throw new Error("第 " + (images.length + 1) + " 格图片无法读取，请刷新核对或导入完整学习包。")
      }
    }
    return await renderLesson6Jpeg(final.work.draft, images, signal)
  } finally {
    images.forEach(image => image.close())
  }
}

export async function downloadLesson6Final(
  format: "jpg" | "html", expected: Module2Portfolio, session: StudentFileSession, signal: AbortSignal,
) {
  // 刚导入时，页面拿到的是重新校验后的档案副本。比较定稿内容，保存队列自身仍按引用检测并发修改。
  const displayed = expected.lesson6?.final
  const atClick = session.readLivePortfolio()
  const saved = await session.flushPortfolio()
  signal.throwIfAborted()
  const final = saved.lesson6?.final
  if (saved !== atClick || saved !== session.readLivePortfolio() || saved.id !== expected.id
    || saved.revision !== expected.revision || !displayed || !final || displayed.confirmedAt !== final.confirmedAt
    || displayed.statement !== final.statement || !sameLesson6Composition(displayed.work, final.work)
    || !sameLesson6Check(displayed.check2, final.check2)) {
    throw new Error("当前作品已变动，请核对定稿后重新下载。")
  }
  const comic = await renderFinal(saved, session, signal)
  signal.throwIfAborted()
  const snapshot = format === "html" ? await buildLesson6StageSnapshot(saved, comic.blob) : null
  const file = snapshot ? new Blob([snapshot.html], { type: "text/html;charset=utf-8" }) : comic.blob
  await verifyStudentVersion(saved, session, signal)
  signal.throwIfAborted()
  const url = URL.createObjectURL(file)
  const link = document.createElement("a")
  link.href = url
  link.download = snapshot?.filename ?? comic.filename
  try {
    document.body.appendChild(link)
    link.click()
  } finally {
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }
}
