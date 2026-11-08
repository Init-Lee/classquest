/**
 * 文件说明：课时 2 角色参考图的版本列表。
 * 职责：显示已保存版本的预览、实际宽高和历史提示词，并让学生改选。成功上传不会由这里自动选中。非方图只提示。
 * 更新触发：预览、选图或尺寸提示变化时，需要同步更新本文件。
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

export function ReferenceVersionList() {
  const { portfolio, updatePortfolio, readReferenceAsset } = useModule2State()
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

  if (versions.length === 0) {
    return <p className="text-sm text-muted-foreground">还没有保存过的参考图。上传成功后会出现在这里，不会自动被选中。</p>
  }

  return (
    <div className="min-w-0 space-y-3">
      <h2 className="text-sm font-semibold">已保存的版本</h2>
      <ul className="space-y-3">
        {versions.map((version, index) => {
          const view = views[version.id]
          const square = view?.width != null && view.height != null && view.width !== view.height
          const selected = version.id === selectedId
          return (
            <li key={version.id} className="min-w-0 rounded-lg border p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm font-medium">版本 {index + 1}{selected ? " · 当前选用" : ""}</p>
                <Button type="button" size="sm" variant={selected ? "secondary" : "outline"} onClick={() => choose(version)}>
                  {selected ? "正在使用" : "选用这张图"}
                </Button>
              </div>
              {view?.url ? (
                <button type="button" className="mt-2 block max-w-full" onClick={() => setZoomId(version.id)} aria-label={`放大版本 ${index + 1}`}>
                  <img src={view.url} alt="" className="max-h-64 max-w-full rounded-md border bg-muted/20" />
                </button>
              ) : (
                <p className="mt-2 text-sm">{view?.message || "正在读取图片。"}</p>
              )}
              <p className="mt-2 text-sm text-muted-foreground">
                {view?.width != null && view.height != null ? `实际尺寸 ${view.width} × ${view.height}` : view?.message}
              </p>
              {square && <p className="text-sm text-muted-foreground">这张图不是正方形。课堂建议约 1:1，仍然可以留下。</p>}
              <p className="mt-2 whitespace-pre-wrap break-words text-sm"><span className="font-medium">实际使用的提示词：</span>{version.prompt}</p>
              {version.toolLabel && <p className="text-sm text-muted-foreground">外部工具：{version.toolLabel}</p>}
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
