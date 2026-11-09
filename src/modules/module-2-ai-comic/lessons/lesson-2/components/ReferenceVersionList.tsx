/**
 * 文件说明：课时 2 角色参考图的版本列表。
 * 职责：显示已保存版本的图、版本号和实际宽高。页面不展示提示词。教师讲解样例若在版本说明里写了小字，只在这次演示里显示在图下。只有选定那一步允许改选；上传成功不会由这里自动选中。非方图只在尺寸旁留半句「不是正方形，仍可留下」。上传那一步可以把最新一张放在最前，让它留在视线里。
 * 更新触发：预览、能否改选、空列表说明、尺寸提示、讲解示例小字或最新一张的排列变化时，需要同步更新本文件。
 */

import { useEffect, useState } from "react"
import { Button } from "@/shared/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { selectModule2Lesson2ReferenceVersion } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import { MODULE2_IMAGE_STUDENT_MESSAGES } from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import { decodeImageBitmap } from "@/modules/module-2-ai-comic/features/assets/image-canvas"
import type { ImageVersion } from "@/modules/module-2-ai-comic/domains/portfolio/types"

interface VersionView {
  id: string
  url: string | null
  width: number | null
  height: number | null
  message: string
}

async function readDisplaySize(blob: Blob): Promise<{ width: number; height: number } | null> {
  try {
    const bitmap = await decodeImageBitmap(blob)
    const size = { width: bitmap.width, height: bitmap.height }
    bitmap.close()
    return size
  } catch {
    return null
  }
}

export function ReferenceVersionList({
  selectable = true,
  latestFirst = false,
}: {
  selectable?: boolean
  /** 上传步把刚保存的一张放在最前，版本编号仍按保存先后。 */
  latestFirst?: boolean
}) {
  const { portfolio, updatePortfolio, readReferenceAsset, isTeacherMode } = useModule2State()
  const [views, setViews] = useState<Record<string, VersionView>>({})
  const [zoomId, setZoomId] = useState<string | null>(null)
  const versions = (portfolio?.imageVersions ?? []).filter(version => version.slot === "character-reference")
  const selectedId = portfolio?.selectedVersions["character-reference"] ?? null
  const versionKey = versions.map(version => version.id).join("|")

  useEffect(() => {
    let cancelled = false
    const created: string[] = []
    const load = async () => {
      const next: Record<string, VersionView> = {}
      for (const version of versions) {
        const asset = await readReferenceAsset(version.mainAssetId)
        if (cancelled) return
        if (!asset) {
          next[version.id] = { id: version.id, url: null, width: null, height: null, message: MODULE2_IMAGE_STUDENT_MESSAGES.unreadable }
          continue
        }
        const size = await readDisplaySize(asset.blob)
        if (cancelled) return
        const url = URL.createObjectURL(asset.blob)
        created.push(url)
        if (cancelled) {
          URL.revokeObjectURL(url)
          return
        }
        next[version.id] = {
          id: version.id,
          url,
          width: size?.width ?? null,
          height: size?.height ?? null,
          message: size ? "" : MODULE2_IMAGE_STUDENT_MESSAGES.unreadable,
        }
      }
      if (!cancelled) setViews(next)
    }
    void load()
    return () => {
      cancelled = true
      for (const url of created) URL.revokeObjectURL(url)
    }
    // 版本编号变化时重建预览。readReferenceAsset 跟随当前学生或教师会话。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versionKey, readReferenceAsset])

  const choose = (version: ImageVersion) => {
    updatePortfolio((current) => {
      const result = selectModule2Lesson2ReferenceVersion(current, version.id)
      return result.ok ? result.portfolio : current
    })
  }

  const zoom = versions.find(version => version.id === zoomId) ?? null
  const zoomView = zoom ? views[zoom.id] : null
  const entries = versions.map((version, index) => ({ version, number: index + 1 }))
  const display = latestFirst ? [...entries].reverse() : entries

  if (versions.length === 0) {
    return <p className="min-w-0 max-w-full break-words text-sm leading-relaxed text-muted-foreground">还没有保存过的参考图。上传成功后会出现在这里，不会自动被选中。</p>
  }

  return (
    <div className="min-w-0 max-w-full space-y-3">
      <h2 className="text-sm font-semibold">已保存的版本</h2>
      <ul className="space-y-3">
        {display.map(({ version, number }) => {
          const view = views[version.id]
          const notSquare = view?.width != null && view.height != null && view.width !== view.height
          const sizeText = view?.width != null && view.height != null
            ? `实际尺寸 ${view.width} × ${view.height}${notSquare ? "，不是正方形，仍可留下。" : ""}`
            : ""
          const selected = version.id === selectedId
          return (
            <li key={version.id} className="min-w-0 max-w-full rounded-lg border p-3">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <p className="min-w-0 break-words text-sm font-medium">版本 {number}{selected ? " · 当前选用" : ""}</p>
                {selectable && (
                  <Button type="button" size="sm" className="h-auto max-w-full whitespace-normal" variant={selected ? "secondary" : "outline"} onClick={() => choose(version)}>
                    {selected ? "正在使用" : "选用这张图"}
                  </Button>
                )}
              </div>
              <div className="mt-2 min-w-0 max-w-full">
                {view?.url ? (
                  <button type="button" className="block max-w-full" onClick={() => setZoomId(version.id)} aria-label={`放大版本 ${number}`}>
                    <img src={view.url} alt="" className="max-h-64 max-w-full rounded-md border bg-muted/20 object-contain" />
                  </button>
                ) : (
                  <p className="min-w-0 break-words text-sm">{view?.message || "正在读取图片。"}</p>
                )}
              </div>
              {sizeText !== "" && <p className="mt-2 min-w-0 break-words text-sm text-muted-foreground">{sizeText}</p>}
              {isTeacherMode && portfolio?.sourceSnapshot?.isTeachingSample === true && version.note.trim() !== "" && (
                <p className="mt-2 min-w-0 break-words text-xs leading-relaxed text-muted-foreground">{version.note}</p>
              )}
            </li>
          )
        })}
      </ul>
      <Dialog open={zoom !== null} onOpenChange={(open) => { if (!open) setZoomId(null) }}>
        <DialogContent className="max-h-[90vh] max-w-[min(100vw-1.5rem,40rem)] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>参考图预览</DialogTitle>
          </DialogHeader>
          {zoomView?.url && <img src={zoomView.url} alt="" className="max-h-[70vh] max-w-full" />}
          {zoomView?.width != null && zoomView.height != null && (
            <p className="text-sm text-muted-foreground">实际尺寸 {zoomView.width} × {zoomView.height}</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
