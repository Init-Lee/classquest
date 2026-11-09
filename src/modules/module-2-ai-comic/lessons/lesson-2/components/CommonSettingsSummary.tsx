/**
 * 文件说明：课时 2 第 4 关的只读汇总。
 * 职责：列出角色、视觉词、色卡、选定参考图和四句分镜，并写清共同保持与允许变化。宽屏左右成对，窄屏上下堆。上面四个主窗格用不同浅色底分开，文字仍用页面原来的颜色。共同保持和允许变化仍是浅底。学生不用再抄一遍。讲解样例的选定图旁写「当前选用」和示例说明，不把整段提示词印在图下。
 * 更新触发：汇总字段、成对排版、四格底色、参考图放大、讲解示例标注，或保持与变化的说明变化时，需要同步更新本文件。
 */

import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/dialog"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { canonicalizeModule2Hex } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { MODULE2_IMAGE_STUDENT_MESSAGES } from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import { decodeImageBitmap } from "@/modules/module-2-ai-comic/features/assets/image-canvas"
import { LESSON2_KEEP, LESSON2_PARTS, LESSON2_VARY } from "@/modules/module-2-ai-comic/lessons/lesson-2/copy"
import type { Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"

export function CommonSettingsSummary({ portfolio }: { portfolio: Module2Portfolio }) {
  const { readReferenceAsset } = useModule2State()
  const [zoom, setZoom] = useState(false)
  const [preview, setPreview] = useState<{ url: string | null; width: number | null; height: number | null; message: string }>({
    url: null,
    width: null,
    height: null,
    message: "",
  })
  const lesson2 = portfolio.lesson2
  const selectedId = portfolio.selectedVersions["character-reference"] ?? null
  const version = portfolio.imageVersions.find(item => item.id === selectedId && item.slot === "character-reference") ?? null

  useEffect(() => {
    let cancelled = false
    let url = ""
    const load = async () => {
      if (!version) {
        setPreview({ url: null, width: null, height: null, message: "还没有选定参考图。" })
        return
      }
      const asset = await readReferenceAsset(version.mainAssetId)
      if (cancelled) return
      if (!asset) {
        setPreview({ url: null, width: null, height: null, message: MODULE2_IMAGE_STUDENT_MESSAGES.unreadable })
        return
      }
      try {
        const bitmap = await decodeImageBitmap(asset.blob)
        const width = bitmap.width
        const height = bitmap.height
        bitmap.close()
        url = URL.createObjectURL(asset.blob)
        if (cancelled) {
          URL.revokeObjectURL(url)
          return
        }
        setPreview({ url, width, height, message: "" })
      } catch {
        if (!cancelled) setPreview({ url: null, width: null, height: null, message: MODULE2_IMAGE_STUDENT_MESSAGES.unreadable })
      }
    }
    void load()
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [readReferenceAsset, version])

  if (!lesson2) {
    return <p className="text-sm text-muted-foreground">课时 2 还没有开始。教师可以先载入讲解样例，空表单也可以先看。</p>
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        <section className="min-w-0 rounded-lg border bg-sky-100 p-4 text-foreground dark:bg-sky-950/40">
          <h2 className="text-sm font-semibold">角色和特征</h2>
          <p className="mt-2 break-words text-sm">{lesson2.character.label || "还没有称呼"}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {lesson2.character.traits.filter(trait => trait.trim() !== "").map(trait => <li key={trait} className="break-words">{trait}</li>)}
          </ul>
          {lesson2.character.supportingNote.trim() !== "" && (
            <p className="mt-2 whitespace-pre-wrap break-words text-sm"><span className="font-medium">配角：</span>{lesson2.character.supportingNote}</p>
          )}
        </section>
        <section className="min-w-0 rounded-lg border bg-amber-100 p-4 text-foreground dark:bg-amber-950/40">
          <h2 className="text-sm font-semibold">本课视觉词、色卡和理由</h2>
          <p className="mt-2 break-words text-sm">{lesson2.appearance.words.join("、") || "还没有视觉词"}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {lesson2.appearance.palette.map(color => {
              const hex = canonicalizeModule2Hex(color.hex)
              if (!hex) return null
              return (
                <li key={hex} className="flex max-w-full items-center gap-2 rounded-md border bg-background px-2 py-1 text-sm">
                  <span className="h-5 w-5 shrink-0 rounded border" style={{ backgroundColor: hex }} aria-hidden="true" />
                  <span className="min-w-0 break-words">{color.label || hex}</span>
                  {color.label ? <span className="text-muted-foreground">{hex}</span> : null}
                </li>
              )
            })}
          </ul>
          <p className="mt-3 whitespace-pre-wrap break-words text-sm">{lesson2.appearance.reason || "还没有选择理由"}</p>
        </section>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        <section className="min-w-0 rounded-lg border bg-emerald-100 p-4 text-foreground dark:bg-emerald-950/40">
          <h2 className="text-sm font-semibold">选定参考图</h2>
          {portfolio.sourceSnapshot?.isTeachingSample === true && version && (
            <p className="mt-1 text-xs text-muted-foreground">当前选用</p>
          )}
          {preview.url ? (
            <button
              type="button"
              className="mt-2 block max-w-full cursor-zoom-in rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="放大选定参考图"
              onClick={() => setZoom(true)}
            >
              <img src={preview.url} alt="选定的角色参考图" className="max-h-[280px] max-w-full rounded-md border object-contain" />
            </button>
          ) : (
            <p className="mt-2 break-words text-sm">{preview.message}</p>
          )}
          {preview.width != null && preview.height != null && (
            <p className="mt-2 text-sm text-muted-foreground">实际尺寸 {preview.width} × {preview.height}</p>
          )}
          {portfolio.sourceSnapshot?.isTeachingSample === true && version && version.note.trim() !== "" && (
            <p className="mt-2 break-words text-xs leading-relaxed text-muted-foreground">{version.note}</p>
          )}
          {version && portfolio.sourceSnapshot?.isTeachingSample !== true && (
            <p className="mt-2 whitespace-pre-wrap break-words text-sm"><span className="font-medium">实际使用的提示词：</span>{version.prompt}</p>
          )}
        </section>
        <section className="min-w-0 rounded-lg border bg-violet-100 p-4 text-foreground dark:bg-violet-950/40">
          <h2 className="text-sm font-semibold">四句分镜</h2>
          {LESSON2_PARTS.map(part => (
            <p key={part.id} className="mt-2 whitespace-pre-wrap break-words text-sm">
              <span className="font-medium">{part.label}：</span>
              {portfolio.storyboard.frames[part.id].sceneSentence}
            </p>
          ))}
        </section>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        <section className="min-w-0 rounded-lg border bg-muted/20 p-4 text-sm leading-relaxed">
          <p><span className="font-medium">共同保持：</span>{LESSON2_KEEP.join("、")}。</p>
        </section>
        <section className="min-w-0 rounded-lg border bg-muted/20 p-4 text-sm leading-relaxed">
          <p><span className="font-medium">允许变化：</span>{LESSON2_VARY.join("、")}。</p>
        </section>
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">故事需要换装时，可以按叙事处理。上面这些不用再抄一遍。</p>
      <Dialog open={zoom && preview.url !== null} onOpenChange={setZoom}>
        <DialogContent className="max-h-[90vh] max-w-[min(100vw-1.5rem,40rem)] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>选定参考图</DialogTitle>
          </DialogHeader>
          {preview.url && <img src={preview.url} alt="" className="max-h-[70vh] max-w-full" />}
          {preview.width != null && preview.height != null && (
            <p className="text-sm text-muted-foreground">实际尺寸 {preview.width} × {preview.height}</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
