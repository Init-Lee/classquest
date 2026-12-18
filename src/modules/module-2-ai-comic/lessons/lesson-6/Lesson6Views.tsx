/**
 * 文件说明：课时 6 课堂放大与读者视图。
 * 职责：复用已解码画面，按格阅读原文，试读只复制作品像素。
 * 更新触发：放大、翻格、键盘返回或全屏规则变化时同步核对。
 */

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { ChevronLeft, ChevronRight, Minimize, Undo2, X, ZoomIn } from "lucide-react"
import { Button } from "@/shared/ui/button"
import type { Lesson6Sample } from "./teacher-sample"
import styles from "./Lesson6Demo.module.css"

export function PanelImage({ image, alt }: { image: ImageBitmap; alt: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const context = canvas.current!.getContext("2d")
    context?.drawImage(image, 0, 0)
  }, [image])
  return <canvas ref={canvas} width={image.width} height={image.height} role="img" aria-label={alt} className="block w-full" />
}

function Overlay({ label, children, close, onTurn }: {
  label: string
  children: ReactNode
  close: () => void
  onTurn?: (delta: number) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={label} className={styles.overlay}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); close() }}
      onKeyDown={event => {
        if (event.key === "ArrowLeft") onTurn?.(-1)
        if (event.key === "ArrowRight") onTurn?.(1)
      }}>
      {children}
    </dialog>
  )
}

export function PanelDetail({ sample, initial, original, close }: {
  sample: Lesson6Sample
  initial: number
  original: boolean
  close: () => void
}) {
  const [index, setIndex] = useState(initial)
  const panel = sample.panels[index]
  const turn = (delta: number) => setIndex(i => (i + delta + 4) % 4)
  return (
    <Overlay label={original ? "展开原文" : "看画面细节"} close={close} onTurn={turn}>
      <div className={styles.detail}>
        <div className="flex items-center justify-between gap-3 pb-4">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="icon" aria-label="上一格" onClick={() => turn(-1)}><ChevronLeft /></Button>
            <strong aria-live="polite">第 {index + 1} 格</strong>
            <Button variant="outline" size="icon" aria-label="下一格" onClick={() => turn(1)}><ChevronRight /></Button>
          </div>
          <Button variant="ghost" size="icon" aria-label="关闭" onClick={close}><X /></Button>
        </div>
        <div className={original ? styles.original : undefined}>
          <PanelImage image={panel.image} alt={panel.alt} />
          {original && <p key={index} className="text-lg leading-[1.85] text-slate-800 sm:text-xl sm:leading-[1.85]">{panel.original}</p>}
        </div>
      </div>
    </Overlay>
  )
}

/** 试读沿用已经测字的整张预览，不带选框、提问或编辑输入。 */
export function ComicReader({ page, close, closeLabel = "交还作者" }: { page: HTMLCanvasElement; close: () => void; closeLabel?: string }) {
  const surface = useRef<HTMLDivElement>(null)
  const copy = useRef<HTMLCanvasElement>(null)
  const [zoomed, setZoomed] = useState(false)
  useLayoutEffect(() => {
    copy.current!.getContext("2d")?.drawImage(page, 0, 0)
  }, [page])

  // 只让本次试读的节点全屏。快速交还时节点随即卸载，迟到的请求不会把编辑页带入全屏。
  useEffect(() => {
    const element = surface.current!
    if (!document.fullscreenEnabled || document.fullscreenElement) return
    function onChange() {
      if (!document.fullscreenElement) close()
    }
    element.addEventListener("fullscreenchange", onChange)
    let active = true
    queueMicrotask(() => {
      if (active) void element.requestFullscreen().catch(() => {
        // 浏览器不允许切换时，保留铺满窗口的试读层。
      })
    })
    return () => {
      active = false
      element.removeEventListener("fullscreenchange", onChange)
    }
  }, [close])

  return (
    <Overlay label="漫画试读" close={close}>
      <div className={styles.reader} ref={surface}>
        <div className="flex justify-end gap-2 p-2 text-white">
          <Button variant="ghost" onClick={() => setZoomed(!zoomed)}>
            {zoomed ? <><Minimize className="size-4" />整页</> : <><ZoomIn className="size-4" />放大</>}
          </Button>
          <Button variant="secondary" onClick={close}><Undo2 className="size-4" />{closeLabel}</Button>
        </div>
        <div className="min-h-0 overflow-auto">
          <canvas ref={copy} width={page.width} height={page.height} role="img" aria-label={page.getAttribute("aria-label") || "四格漫画"}
            className={zoomed ? styles.zoomed : styles.fit} onClick={() => setZoomed(!zoomed)} />
        </div>
      </div>
    </Overlay>
  )
}
