/**
 * 文件说明：模块 2 课时 3 统一等比图片展示与点击放大灯箱组件。
 * 职责：严格使用 object-fit: contain（object-contain）完整等比渲染参考图、待传本地预览、已存版本缩略图和第 4 关并排图，绝不裁切边缘关键物；读取中统一显示“正在读取图片……”，缺图或不可读统一显示“暂时读不到这张图片，请导入之前保存的学习包或重新添加”；点击图片打开带图注的模态灯箱，支持 Esc 键关闭，并在关闭后把焦点精确归还触发按钮。
 * 更新触发：当课时 3 图片展示比例规范、放大灯箱图注结构、键盘回焦逻辑或读取/缺图文案调整时，需要同步更新本文件。
 */

import { useRef, useState } from "react"
import { ImageOff, Loader2, ZoomIn } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog"
import { cn } from "@/shared/utils/cn"
import {
  LESSON3_IMAGE_LOADING_TEXT,
  LESSON3_IMAGE_MISSING_TEXT,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/copy"

export interface Lesson3ZoomableImageProps {
  status: "loading" | "ready" | "missing"
  url: string | null
  alt: string
  /** 灯箱标题（如图格名称或版本号）。 */
  title: string
  /** 灯箱内保留展示的图注说明（如分镜句、尺寸或版本说明）。 */
  caption?: string
  width?: number | null
  height?: number | null
  frameClassName?: string
  imgClassName?: string
}

export function Lesson3ZoomableImage({
  status,
  url,
  alt,
  title,
  caption,
  width,
  height,
  frameClassName,
  imgClassName,
}: Lesson3ZoomableImageProps) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)

  if (status === "loading") {
    return (
      <div
        role="status"
        className={cn(
          "flex min-h-40 w-full flex-col items-center justify-center gap-2 rounded-lg border bg-muted/20 p-4 text-center text-sm text-muted-foreground",
          frameClassName,
        )}
      >
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>{LESSON3_IMAGE_LOADING_TEXT}</span>
      </div>
    )
  }

  if (status === "missing" || !url) {
    return (
      <div
        role="alert"
        className={cn(
          "flex min-h-40 w-full flex-col items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-50/80 p-4 text-center text-sm leading-relaxed text-amber-950",
          frameClassName,
        )}
      >
        <ImageOff className="h-5 w-5 shrink-0 text-amber-700" />
        <span className="max-w-sm break-words">{LESSON3_IMAGE_MISSING_TEXT}</span>
      </div>
    )
  }

  const sizeInfo = width != null && height != null
    ? `尺寸 ${width} × ${height}${width !== height ? "（非正方形，仍可使用）" : ""}`
    : ""

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`点击放大查看：${title}`}
        className={cn(
          "group relative flex w-full cursor-zoom-in items-center justify-center overflow-hidden rounded-lg border bg-muted/20 p-2 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          frameClassName,
        )}
      >
        <img
          src={url}
          alt={alt}
          className={cn("max-h-64 max-w-full object-contain", imgClassName)}
        />
        <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-0.5 text-[11px] font-medium text-foreground shadow-sm ring-1 ring-border">
          <ZoomIn className="h-3 w-3" />
          放大
        </span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-h-[92vh] max-w-[min(100vw-1.5rem,46rem)] overflow-y-auto"
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            triggerRef.current?.focus()
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className={caption || sizeInfo ? "" : "sr-only"}>
              {caption || sizeInfo || `${title}完整原比例预览`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center rounded-lg border bg-muted/25 p-2">
            <img
              src={url}
              alt={alt}
              className="max-h-[70vh] max-w-full object-contain"
            />
          </div>
          {caption && sizeInfo && (
            <p className="text-xs text-muted-foreground">{sizeInfo}</p>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
