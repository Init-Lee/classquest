/**
 * 文件说明：模块 2 课时 4 四关教学对照组件（turn-event / turn-evidence / ending-echo / read-all）。
 * 职责：1:1 复刻课时 3 `Lesson3ComparisonDeck` 视觉样式与先问后析交互结构；按第 1—4 关分别展示：第 1 关 `turn-event`（承 vs 转动作变化）、第 2 关 `turn-evidence`（台阶太亮对照 vs 正式转图，附真实构造顺序）、第 3 关 `ending-echo`（A 组 `["opening", "opening"]` 真实渲染 2 个独立画框槽位绝不去重 vs B 组 `["opening", "ending"]`）以及第 4 关 `read-all`（四格连读 + 短句先藏后显）。展开详情时按 `production.json` 展示实投附图；角色参考图仍可能未留存，转、台阶太亮、合使用 2026-12-03 已留存记录。
 * 更新触发：当四关对照分组、双起图不去重规则、短句先藏后显、放大灯箱回焦、单图 404 重试或留存状态披露调整时，需要同步更新本文件与 `lesson4-teacher-sample.regression.test.ts`。
 */

import { useRef, useState } from "react"
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  HelpCircle,
  ImageOff,
  Loader2,
  RefreshCw,
  ZoomIn,
} from "lucide-react"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog"
import { cn } from "@/shared/utils/cn"
import type { Module2Lesson4StepId } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { useLesson4TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-4/lesson4-teacher-sample-context"
import {
  getLesson4StepComparisons,
  type Lesson4ComparisonCardViewModel,
  type Lesson4ComparisonSlotItem,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/teacher-sample"

export function Lesson4ComparisonFigure({
  slot,
  neutralTitle,
  analysisExpanded,
  compact = false,
}: {
  slot: Lesson4ComparisonSlotItem
  neutralTitle: string
  analysisExpanded: boolean
  compact?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const effectiveUrl = retryCount === 0
    ? slot.resolvedUrl
    : `${slot.resolvedUrl}${slot.resolvedUrl.includes("?") ? "&" : "?"}retry=${retryCount}`

  if (loadFailed) {
    return (
      <div
        role="alert"
        data-comparison-slot={slot.slotKey}
        className={cn(
          "flex min-h-40 w-full flex-col items-center justify-center gap-2.5 rounded-lg border border-red-300 bg-red-50/90 p-3 text-center text-xs leading-relaxed text-red-950",
          compact && "min-h-32 p-2.5",
        )}
      >
        <ImageOff className="h-5 w-5 shrink-0 text-red-700" />
        <p className="max-w-xs break-words font-medium">
          缺少或无法读取教学素材：{slot.image.fileName}（{slot.image.label}）
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 gap-1 border-red-400 bg-white px-2.5 text-xs text-red-900 hover:bg-red-100"
          onClick={() => {
            setLoadFailed(false)
            setRetryCount(count => count + 1)
          }}
        >
          <RefreshCw className="h-3 w-3" />
          重试加载
        </Button>
      </div>
    )
  }

  const sizeInfo = `尺寸 ${slot.image.width} × ${slot.image.height}`
  const lightboxCaption = analysisExpanded
    ? `${slot.image.alt}（${sizeInfo}）`
    : `请结合问题独立观察画面细节（${sizeInfo}）`

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-comparison-slot={slot.slotKey}
        onClick={() => setOpen(true)}
        aria-label={`点击放大查看：${neutralTitle}`}
        className={cn(
          "group relative flex aspect-square w-full cursor-zoom-in items-center justify-center overflow-hidden rounded-lg border bg-background p-1.5 transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          compact ? "max-h-44" : "max-h-64",
        )}
      >
        <img
          src={effectiveUrl}
          alt={slot.image.alt}
          onLoad={(event) => {
            if (event.currentTarget.naturalWidth === 0) {
              setLoadFailed(true)
            }
          }}
          onError={() => setLoadFailed(true)}
          className="h-full w-full object-contain"
        />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-0.5 text-[11px] font-medium text-foreground shadow-sm ring-1 ring-border">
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
            <DialogTitle>{neutralTitle}</DialogTitle>
            <DialogDescription>{lightboxCaption}</DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center rounded-lg border bg-muted/25 p-2">
            <img
              src={effectiveUrl}
              alt={slot.image.alt}
              onError={() => {
                setOpen(false)
                setLoadFailed(true)
              }}
              className="max-h-[70vh] max-w-full object-contain"
            />
          </div>
          {analysisExpanded && (
            <p className="rounded-md border bg-muted/30 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
              画面图注：{slot.image.alt}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

export function Lesson4ComparisonCard({
  comparison,
  defaultCollapsed = false,
  compact = false,
}: {
  comparison: Lesson4ComparisonCardViewModel
  defaultCollapsed?: boolean
  compact?: boolean
}) {
  const [cardOpen, setCardOpen] = useState(!defaultCollapsed)
  const [analysisOpen, setAnalysisOpen] = useState(false)
  const [showFourCaptions, setShowFourCaptions] = useState(false)

  return (
    <article
      aria-label={`课堂对照 ${comparison.id}：${comparison.title}`}
      data-comparison-id={comparison.id}
      className="min-w-0 max-w-full rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 shadow-sm sm:p-4 dark:border-indigo-900 dark:bg-indigo-950/25"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Badge className="bg-indigo-600 text-white hover:bg-indigo-600">
            {comparison.badgeLabel}
          </Badge>
          <h3 className="min-w-0 break-words text-sm font-bold text-foreground sm:text-base">
            {comparison.title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {comparison.layout === "four-sequence" && cardOpen && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-pressed={showFourCaptions}
              className="h-7 gap-1 bg-background px-2.5 text-xs"
              onClick={() => setShowFourCaptions(prev => !prev)}
            >
              {showFourCaptions ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  收起四句示范分镜
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  展开四句示范分镜
                </>
              )}
            </Button>
          )}

          {defaultCollapsed && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-expanded={cardOpen}
              className="h-7 gap-1 bg-background px-2.5 text-xs"
              onClick={() => setCardOpen(prev => !prev)}
            >
              {cardOpen ? (
                <>
                  收起对照
                  <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  展开查看对照
                  <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {cardOpen && (
        <div className="mt-3 space-y-3.5 border-t border-indigo-200/80 pt-3">
          {/* 1. 先问后析引导问题框 */}
          <div className="rounded-lg border border-indigo-200 bg-background p-3">
            <div className="flex items-start gap-2">
              <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="break-words text-xs font-semibold text-foreground sm:text-sm">
                  先观察再讨论：{comparison.question}
                </p>
                <p className="break-words text-xs leading-relaxed text-muted-foreground">
                  {comparison.thinkingHint}（课堂启发对照，不计入学生迭代次数）
                </p>
              </div>
            </div>
          </div>

          {/* 2. 对照画框区域 */}
          {comparison.layout === "pair" && comparison.pairSlots && (
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
              {comparison.pairSlots.map(slot => (
                <div
                  key={slot.slotKey}
                  className="min-w-0 space-y-1.5 rounded-lg border bg-background/90 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-900">
                      {slot.slotLabel}
                    </span>
                  </div>
                  <Lesson4ComparisonFigure
                    slot={slot}
                    neutralTitle={`${comparison.id} · ${slot.slotLabel}`}
                    analysisExpanded={analysisOpen}
                    compact={compact}
                  />
                </div>
              ))}
            </div>
          )}

          {comparison.layout === "two-sequences" && comparison.sequences && (
            <div className="grid min-w-0 grid-cols-1 gap-3.5 lg:grid-cols-2">
              {comparison.sequences.map(seq => (
                <div
                  key={seq.sequenceKey}
                  data-comparison-sequence={seq.sequenceKey}
                  className="min-w-0 space-y-2 rounded-lg border bg-background/90 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-900">
                      {seq.sequenceTitle}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      首尾两格并排（共 {seq.slots.length} 格）
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {seq.sequenceSubtitle}
                  </p>
                  {/* 必须真实渲染 seq.slots 中的全部独立槽位（如 A 组 2 个独立 opening 槽位），绝不去重合并 */}
                  <div className="grid min-w-0 grid-cols-2 gap-2.5">
                    {seq.slots.map(slot => (
                      <div key={slot.slotKey} className="min-w-0 space-y-1">
                        <p className="text-xs font-medium text-muted-foreground">
                          {slot.slotLabel}
                        </p>
                        <Lesson4ComparisonFigure
                          slot={slot}
                          neutralTitle={`${seq.sequenceTitle} · ${slot.slotLabel}`}
                          analysisExpanded={analysisOpen}
                          compact={compact}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {comparison.layout === "four-sequence" && comparison.fourSlots && (
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {comparison.fourSlots.map(slot => (
                <div
                  key={slot.slotKey}
                  className="min-w-0 space-y-1.5 rounded-lg border bg-background/90 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-900">
                      {slot.slotLabel}
                    </span>
                  </div>
                  <Lesson4ComparisonFigure
                    slot={slot}
                    neutralTitle={`${comparison.id} · ${slot.slotLabel}`}
                    analysisExpanded={analysisOpen}
                    compact
                  />
                  {showFourCaptions && slot.caption && (
                    <p className="rounded-md border bg-muted/25 px-2.5 py-1.5 text-xs leading-relaxed text-foreground">
                      {slot.caption}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* 3. 展开观察分析与真实制作记录披露 */}
          <div className="space-y-2.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-expanded={analysisOpen}
              onClick={() => setAnalysisOpen(prev => !prev)}
              className="h-8 gap-1.5 bg-background text-xs font-medium"
            >
              <Eye className="h-3.5 w-3.5 text-indigo-600" />
              {analysisOpen ? "收起观察分析" : "展开观察分析"}
            </Button>

            {analysisOpen && (
              <div className="space-y-2.5 rounded-lg border border-indigo-200 bg-background p-3.5 text-xs leading-relaxed sm:text-sm">
                {comparison.evidencePoints.map((point, index) => (
                  <p key={index} className="break-words">
                    <span className="font-semibold text-indigo-900 dark:text-indigo-200">
                      {index === 0 ? "画面依据：" : "课堂要点："}
                    </span>
                    {point}
                  </p>
                ))}

                {comparison.constructionOrderNote && (
                  <p className="rounded-md border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs leading-relaxed text-amber-950">
                    {comparison.constructionOrderNote}
                  </p>
                )}

                <details className="rounded-md border bg-muted/25 px-3 py-2 text-xs">
                  <summary className="cursor-pointer select-none font-medium text-muted-foreground hover:text-foreground">
                    查看本组教学素材真实制作记录（来自 production.json，非学生迭代记录）
                  </summary>
                  <div className="mt-2 space-y-2.5 border-t pt-2">
                    {comparison.provenanceRecords.map(rec => (
                      <div key={rec.assetId} className="space-y-1.5 rounded border bg-background p-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-semibold text-foreground">
                            {rec.fileName}（{rec.label}）
                          </span>
                          <Badge
                            variant="outline"
                            className={cn(
                              "px-2 py-0 text-[11px]",
                              rec.inputsStatus === "unretained"
                                ? "border-amber-400 bg-amber-50 text-amber-950"
                                : rec.inputsStatus === "confirmed-none"
                                  ? "border-emerald-400 bg-emerald-50 text-emerald-950"
                                  : "border-slate-300 bg-slate-50 text-slate-800",
                            )}
                          >
                            {rec.inputsDisplayLabel}
                          </Badge>
                        </div>
                        <pre className="whitespace-pre-wrap break-words rounded bg-muted/35 p-2 font-sans text-[11px] leading-relaxed">
                          {rec.promptDisplay}
                        </pre>
                        <p className="text-[11px] text-muted-foreground">
                          留存说明：{rec.note}
                        </p>
                      </div>
                    ))}
                  </div>
                </details>
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  )
}

export function Lesson4ComparisonDeck({
  stepId,
  defaultCollapsed = false,
  compact = false,
  className,
}: {
  stepId: Module2Lesson4StepId
  defaultCollapsed?: boolean
  compact?: boolean
  className?: string
}) {
  const {
    bundleStatus,
    bundle,
    bundleError,
    bundleMissingAssets,
    retryLoadBundle,
  } = useLesson4TeacherSample()

  if (bundleStatus === "idle") {
    return null
  }

  if (bundleStatus === "loading") {
    return (
      <div
        role="status"
        className={cn(
          "mb-5 flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 text-xs text-muted-foreground sm:text-sm",
          className,
        )}
      >
        <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
        <span>正在读取课堂对照素材……</span>
      </div>
    )
  }

  if (bundleStatus === "error" || !bundle) {
    return (
      <section
        role="alert"
        aria-label="课堂对照素材读取失败提示"
        className={cn(
          "mb-5 space-y-2.5 rounded-xl border border-red-300 bg-red-50/90 p-4 text-xs text-red-950 sm:text-sm",
          className,
        )}
      >
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="font-semibold">
              {bundleError || "课堂教学对照素材暂时无法读取。"}
            </p>
            {bundleMissingAssets.length > 0 && (
              <ul className="list-disc space-y-0.5 pl-5 text-xs">
                {bundleMissingAssets.map(file => (
                  <li key={file} className="break-all">缺少或读取失败素材：{file}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void retryLoadBundle()}
            className="h-8 gap-1.5 border-red-400 bg-white text-xs text-red-900 hover:bg-red-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            重试加载
          </Button>
        </div>
      </section>
    )
  }

  const matched = getLesson4StepComparisons(bundle, stepId)
  if (matched.length === 0) return null

  return (
    <section
      aria-label={`第 ${stepId} 关课堂对照面板`}
      className={cn("mb-5 min-w-0 max-w-full space-y-4", className)}
    >
      {matched.map(comp => (
        <Lesson4ComparisonCard
          key={comp.id}
          comparison={comp}
          defaultCollapsed={defaultCollapsed}
          compact={compact}
        />
      ))}
    </section>
  )
}
