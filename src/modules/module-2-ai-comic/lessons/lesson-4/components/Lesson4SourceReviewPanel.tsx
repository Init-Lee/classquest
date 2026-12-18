/**
 * 文件说明：课时 4 首次进入时逐张核对来自旧版小说的选图。
 * 职责：显示选图和当前创作依据。仅在明确确认、图片重新读回且原子保存成功时开始课时 4。
 * 更新触发：旧图确认、前课内容、档案切换和保存流程变化时同步更新。
 */
import { useEffect, useRef, useState } from "react"
import { ArrowRight, Loader2 } from "lucide-react"
import { Link } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { getModule2Lesson3EffectiveNarrative, getModule2Lesson3EffectiveSettings } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import { startLesson4WithReviewedImages, type Lesson4SourceReview } from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-source-review"
import { Lesson3ZoomableImage } from "../../lesson-3/components/Lesson3ZoomableImage"
import { probeLesson4CriticalAssetsOnce, useLesson4Assets } from "../lesson4-asset-check"

const labels = { "character-reference": "角色参考图", opening: "第 1 格 · 起", development: "第 2 格 · 承" }

export function Lesson4SourceReviewPanel({ review }: { review: Lesson4SourceReview }) {
  const { portfolio, readReferenceAsset, commitWhenSaved, isTeacherMode } = useModule2State()
  const { versionPreviews } = useLesson4Assets()
  const [confirmed, setConfirmed] = useState<Set<string>>(() => new Set())
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const active = useRef(false)
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])
  if (!portfolio || isTeacherMode) return null

  const { source, items } = review
  const settings = getModule2Lesson3EffectiveSettings(portfolio)
  const narrative = getModule2Lesson3EffectiveNarrative(portfolio)
  const remaining = items.length - confirmed.size
  const ready = items.every(item => versionPreviews[item.version.id]?.status === "ready")

  async function start() {
    if (!portfolio || pending || remaining || !ready) return
    setError("")
    setPending(true)
    try {
      const options = await probeLesson4CriticalAssetsOnce(portfolio, readReferenceAsset)
      if (!active.current) return
      await commitWhenSaved(current =>
        startLesson4WithReviewedImages(current, review.key, confirmed, options, new Date().toISOString()))
    } catch {
      if (active.current) {
        setError("未能保存这次确认。请保留原学习包，检查顶部的保存提示后重试。")
        setPending(false)
      }
    }
  }

  return (
    <section className="mx-auto max-w-3xl space-y-5 px-4 py-7" aria-labelledby="review-images-title">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-primary">课时 4 · 开始前核对</p>
        <h1 id="review-images-title" className="text-2xl font-bold">这些画面还能用吗？</h1>
        <p className="break-words text-sm leading-6 text-muted-foreground">
          下面的画面来自你之前的小说版本。请对照现在的《{source.storyTitle}》逐张确认。点击图片可以放大。
        </p>
      </header>
      <div className="space-y-3">
        {items.map(({ version, slot, previous }) => {
          const preview = versionPreviews[version.id]
          const selected = confirmed.has(version.id)
          const caption = slot === "character-reference"
            ? [settings?.characterLabel, ...(settings?.traits ?? [])].filter(Boolean).join(" · ")
            : narrative[slot]
          return (
            <article key={version.id} className={`grid gap-4 rounded-xl border p-4 sm:grid-cols-[9rem_1fr] sm:items-center ${selected ? "border-primary/60 bg-primary/5" : "bg-card"}`}>
              <Lesson3ZoomableImage
                status={preview?.status ?? "loading"} url={preview?.url ?? null}
                width={preview?.width} height={preview?.height}
                title={labels[slot]} alt={labels[slot]} caption={caption}
                frameClassName="h-32 bg-muted/40" imgClassName="max-h-28"
              />
              <div className="min-w-0 space-y-2 break-words">
                <h2 className="font-semibold">{labels[slot]}</h2>
                {previous.storyTitle !== source.storyTitle && (
                  <p className="text-xs text-muted-foreground">来自《{previous.storyTitle}》</p>
                )}
                <p className="text-sm leading-relaxed">
                  <span className="mr-2 font-medium text-muted-foreground">{slot === "character-reference" ? "当前角色" : "当前分镜"}</span>
                  {caption}
                </p>
                <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium">
                  <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={selected}
                    disabled={pending || !ready} aria-label={`确认沿用${labels[slot]}`}
                    onChange={() => {
                      const next = new Set(confirmed)
                      if (selected) next.delete(version.id)
                      else next.add(version.id)
                      setConfirmed(next)
                    }}
                  />
                  这张图符合现在的故事，继续使用
                </label>
              </div>
            </article>
          )
        })}
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">
        确认后保留原图和前面三课的记录。若画面不合适，先返回首页，把学习包留给老师核对。
      </p>
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      <footer className="flex flex-wrap items-center gap-3 border-t pt-4">
        <Button asChild variant="outline"><Link to="/module/2">返回模块首页</Link></Button>
        <p id="review-images-hint" role="status" className="text-sm font-medium text-amber-800 sm:ml-auto">
          {!ready ? "请先检查图片是否可读" : remaining ? `还有 ${remaining} 张图需要勾选确认` : ""}
        </p>
        <Button className="max-sm:w-full" disabled={pending || remaining > 0 || !ready}
          aria-describedby="review-images-hint" onClick={() => void start()}>
          {pending ? <><Loader2 className="mr-2 size-4 animate-spin" />正在保存</>
            : <>确认沿用，进入课时 4<ArrowRight className="ml-2 size-4" /></>}
        </Button>
      </footer>
    </section>
  )
}
