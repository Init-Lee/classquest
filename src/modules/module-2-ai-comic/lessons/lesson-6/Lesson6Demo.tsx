/**
 * 文件说明：课时 6《关灯这件事》教师演示。
 * 职责：三版复用同一页画布。所有修改只留在当前组件，读者和下载只接触作品。
 * 更新触发：示例版本、编辑行为、试读或下载方式变化时核对本文件。
 */

import { useCallback, useLayoutEffect, useRef, useState } from "react"
import { Download, Maximize, PencilLine } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { cn } from "@/shared/utils/cn"
import {
  COMIC_HEIGHT, COMIC_WIDTH, comicJpegFilename, comicPanelRect, drawComicPage, encodeComicJpeg,
} from "../../features/comic-export/comic-canvas"
import { CaptionEditor, Comparison, InspectPanels, SHORTENED_THIRD_CAPTION, type Version } from "./Lesson6Controls"
import { ComicReader, PanelDetail } from "./Lesson6Views"
import type { Lesson6Sample } from "./teacher-sample"
import styles from "./Lesson6Demo.module.css"

function panelPosition(index: number) {
  const { x, y, width, height } = comicPanelRect(index)
  return {
    left: x / COMIC_WIDTH * 100 + "%", top: y / COMIC_HEIGHT * 100 + "%",
    width: width / COMIC_WIDTH * 100 + "%", height: height / COMIC_HEIGHT * 100 + "%",
  }
}

export function Lesson6Demo({ sample, initialVersion = "A", shortened = false }: {
  sample: Lesson6Sample
  initialVersion?: Version
  shortened?: boolean
}) {
  const [version, setVersion] = useState<Version>(initialVersion)
  const [title, setTitle] = useState(sample.title)
  const [captions, setCaptions] = useState(() => sample.panels.map((panel, i) =>
    shortened && i === 2 ? SHORTENED_THIRD_CAPTION : panel.caption,
  ))
  const [selected, setSelected] = useState(2)
  const [detail, setDetail] = useState<number | null>(null)
  const [reader, setReader] = useState<HTMLCanvasElement | null>(null)
  const [issues, setIssues] = useState<string[]>([])
  const [encoding, setEncoding] = useState(false)
  const [error, setError] = useState("")
  const readButton = useRef<HTMLButtonElement>(null)
  const preview = useRef<HTMLCanvasElement | null>(null)
  const downloadTask = useRef<AbortController | null>(null)
  useLayoutEffect(() => () => downloadTask.current?.abort(), [])
  const editing = version === "C"
  const original = version === "B"
  const blocked = issues.length > 0

  // 仅作品内容变化时重绘。点选、追问与试读不重新加载或重新测量。
  const draw = useCallback((canvas: HTMLCanvasElement | null) => {
    preview.current = canvas
    if (!canvas) return
    const panels = sample.panels.map(({ image, original }, i) => ({
      image, text: version === "B" ? original : version === "C" ? captions[i] : "",
    }))
    canvas.setAttribute("aria-label", [title, ...panels.map(p => p.text)].filter(Boolean).join("　"))
    setIssues(drawComicPage(canvas, { title, panels }, version === "B" ? "original" : "comic"))
    setError("")
  }, [version, sample, title, captions])

  const closeReader = useCallback(() => {
    setReader(null)
    requestAnimationFrame(() => readButton.current?.focus({ preventScroll: true }))
  }, [])

  async function download() {
    const canvas = preview.current
    if (!canvas || downloadTask.current || blocked || original) return
    const task = new AbortController()
    downloadTask.current = task
    setError("")
    setEncoding(true)
    try {
      const blob = await encodeComicJpeg(canvas, task.signal)
      if (task.signal.aborted || preview.current !== canvas || !canvas.isConnected) return
      const link = document.createElement("a")
      link.href = URL.createObjectURL(blob)
      link.download = comicJpegFilename(title)
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30_000)
    } catch (reason) {
      if (!task.signal.aborted) setError(reason instanceof Error ? reason.message : "下载没有完成，请重试。")
    } finally {
      downloadTask.current = null
      if (!task.signal.aborted) setEncoding(false)
    }
  }

  return (
    <div className={styles.workspace}>
      <div className={cn(styles.desk, reader && "invisible")}>
        <div className={styles.paper}>
          <canvas ref={draw} role="img" className="block w-full" />
          {sample.panels.map((panel, i) => (
            <button key={i} type="button" style={panelPosition(i)}
              className={cn(styles.target, editing && selected === i && styles.selected)}
              aria-label={`${editing ? "编辑" : original ? "阅读" : "放大"}第 ${i + 1} 格`}
              onClick={() => editing ? setSelected(i) : setDetail(i)}>
              <span className="sr-only">{panel.alt}</span>
              {editing && selected === i && <span className={styles.marker}><PencilLine className="size-4" /></span>}
            </button>
          ))}
        </div>
      </div>
      <aside className={cn(styles.tools, reader && "invisible")} aria-label="教师操作">
        <div className={styles.controls}>
          <Comparison version={version} change={setVersion} />
          {editing ? (
            <CaptionEditor sample={sample} title={title} setTitle={setTitle} index={selected} select={setSelected}
              text={captions[selected]} update={value => setCaptions(captions.map((text, i) => i === selected ? value : text))} />
          ) : (
            <InspectPanels sample={sample} original={original} inspect={setDetail} />
          )}
          <div className={styles.actions}>
            {(blocked || error) && (
              <div role="alert" className="mb-3 text-sm font-medium text-red-700">
                {issues.map(issue => <p key={issue}>{issue}</p>)}
                {blocked && !editing && <p>切换到 C 版可以修改文字。</p>}
                {error && <p>{error}</p>}
              </div>
            )}
            <div className="flex gap-3">
              <Button ref={readButton} size="lg" disabled={blocked} onClick={() => setReader(preview.current)}
                className="flex-1 px-2 text-base"><Maximize className="size-[18px]" />全屏试读</Button>
              {editing && (
                <Button variant="outline" size="lg" disabled={blocked || encoding} onClick={download}
                  className="flex-1 px-2 text-base"><Download className="size-[18px]" />{encoding ? "正在生成…" : "下载 JPG"}</Button>
              )}
            </div>
          </div>
        </div>
      </aside>
      {detail !== null && <PanelDetail sample={sample} initial={detail} original={original} close={() => setDetail(null)} />}
      {reader && <ComicReader page={reader} close={closeReader} />}
    </div>
  )
}
