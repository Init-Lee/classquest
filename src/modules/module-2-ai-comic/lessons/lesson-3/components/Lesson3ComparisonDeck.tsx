/**
 * 文件说明：模块 2 课时 3 课堂四组对照组件（C1—C4）。
 * 职责：直接消费 `teacher-demo.json` 与 `sample-manifest.json` 映射产出的 `Lesson3ComparisonViewModel`，按关卡展示 C1（画面信息对照）、C2（角色一致对照，含简背景参考图）、C3（故事推进对照：序列 A 两格 vs 序列 B 两格，真实渲染 4 个独立图位绝不去重）与 C4（时间线备用对照，默认折叠标明“课堂时间充裕选讲”）；默认仅展示中性标签（示例 A / 示例 B、序列 A / 序列 B）与思考问题，点击「展开观察分析」后才显示画面依据、结论及 C4 时间线/细节差异说明；所有图片使用清单标准 `alt` 与 `object-contain` 等比完整显示，支持点击放大灯箱（Esc 关闭回焦），并在单张 PNG 404 或解码失败时精确提示缺失素材文件名与「重试加载」按钮。
 * 更新触发：当 C1—C4 课堂对照版式、中性标签规则、先问后析折叠交互、放大灯箱回焦或单图 404 重试逻辑调整时，需要同步更新本文件与 `lesson3-teacher-sample.regression.test.ts`。
 */

import { useRef, useState } from "react"
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Eye,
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
import {
  getLesson3ComparisonsForStep,
  LESSON3_PRODUCTION_PROMPT_MISSING_LABEL,
  type Lesson3ComparisonImageSlot,
  type Lesson3ComparisonViewModel,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/teacher-sample"
import { useLesson3TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-teacher-sample-context"

export function Lesson3ComparisonFigure({
  slot,
  neutralTitle,
  analysisExpanded,
  compact = false,
}: {
  slot: Lesson3ComparisonImageSlot
  neutralTitle: string
  analysisExpanded: boolean
  compact?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const effectiveUrl = retryCount === 0
    ? slot.url
    : `${slot.url}${slot.url.includes("?") ? "&" : "?"}retry=${retryCount}`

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
          缺少或无法读取教学素材：{slot.file}（{slot.manifestLabel}）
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

  const sizeInfo = `尺寸 ${slot.width} × ${slot.height}`
  const lightboxCaption = analysisExpanded
    ? `${slot.alt}（${sizeInfo}）`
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
          alt={slot.alt}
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
              alt={slot.alt}
              onError={() => {
                setOpen(false)
                setLoadFailed(true)
              }}
              className="max-h-[70vh] max-w-full object-contain"
            />
          </div>
          {analysisExpanded && (
            <p className="rounded-md border bg-muted/30 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
              画面图注：{slot.alt}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

function collectUniqueSlotsForLog(comparison: Lesson3ComparisonViewModel): Lesson3ComparisonImageSlot[] {
  const seen = new Set<string>()
  const list: Lesson3ComparisonImageSlot[] = []
  const candidates = [
    ...(comparison.referenceSlot ? [comparison.referenceSlot] : []),
    ...comparison.slotsA,
    ...comparison.slotsB,
  ]
  for (const item of candidates) {
    if (seen.has(item.assetId)) continue
    seen.add(item.assetId)
    list.push(item)
  }
  return list
}

export function Lesson3ComparisonCard({
  comparison,
  defaultCollapsed = false,
  compact = false,
}: {
  comparison: Lesson3ComparisonViewModel
  /** 外层卡片是否默认收起（C4 时间线备用对照强制默认收起；学生旁栏与第 4 关回看也可默认收起）。 */
  defaultCollapsed?: boolean
  compact?: boolean
}) {
  const shouldStartCollapsed = comparison.optional || defaultCollapsed
  const [cardOpen, setCardOpen] = useState(!shouldStartCollapsed)
  const [analysisOpen, setAnalysisOpen] = useState(false)

  const uniqueLogSlots = collectUniqueSlotsForLog(comparison)

  return (
    <article
      aria-label={`课堂对照 ${comparison.id}：${comparison.title}`}
      data-comparison-id={comparison.id}
      className="min-w-0 max-w-full rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 shadow-sm sm:p-4 dark:border-indigo-900 dark:bg-indigo-950/25"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Badge className="bg-indigo-600 text-white hover:bg-indigo-600">
            课堂对照 {comparison.id}
          </Badge>
          <h3 className="min-w-0 break-words text-sm font-bold text-foreground sm:text-base">
            {comparison.title}
          </h3>
          {comparison.optional && (
            <Badge variant="outline" className="border-amber-400 bg-amber-50 text-[11px] text-amber-950">
              课堂时间充裕选讲
            </Badge>
          )}
        </div>

        {shouldStartCollapsed && (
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
                {comparison.optional ? "展开选讲对照" : "展开查看对照"}
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </Button>
        )}
      </div>

      {cardOpen && (
        <div className="mt-3 space-y-3.5 border-t border-indigo-200/80 pt-3">
          {/* 1. 先展示引导问题（绝不提前揭示哪张是反例） */}
          <div className="rounded-lg border border-indigo-200 bg-background p-3">
            <div className="flex items-start gap-2">
              <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="break-words text-xs font-semibold text-foreground sm:text-sm">
                  先观察再讨论：{comparison.question}
                </p>
                <p className="break-words text-xs leading-relaxed text-muted-foreground">
                  {comparison.followUpHint}（课堂启发对照，不计答题分）
                </p>
              </div>
            </div>
          </div>

          {/* 2. 中性标签图片对比区 */}
          {comparison.layout === "pair" && (
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
              {comparison.slotsA.map(slot => (
                <div key={slot.slotKey} className="min-w-0 space-y-1.5 rounded-lg border bg-background/90 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-900">
                      {comparison.neutralLabelA}
                    </span>
                  </div>
                  <Lesson3ComparisonFigure
                    slot={slot}
                    neutralTitle={`${comparison.id} · ${comparison.neutralLabelA}`}
                    analysisExpanded={analysisOpen}
                    compact={compact}
                  />
                </div>
              ))}

              {comparison.slotsB.map(slot => (
                <div key={slot.slotKey} className="min-w-0 space-y-1.5 rounded-lg border bg-background/90 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-900">
                      {comparison.neutralLabelB}
                    </span>
                  </div>
                  <Lesson3ComparisonFigure
                    slot={slot}
                    neutralTitle={`${comparison.id} · ${comparison.neutralLabelB}`}
                    analysisExpanded={analysisOpen}
                    compact={compact}
                  />
                </div>
              ))}
            </div>
          )}

          {comparison.layout === "pair-with-reference" && (
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
              {comparison.referenceSlot && (
                <div className="min-w-0 space-y-1.5 rounded-lg border border-primary/35 bg-primary/[0.04] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">
                      角色参考图（对照基准）
                    </span>
                  </div>
                  <Lesson3ComparisonFigure
                    slot={comparison.referenceSlot}
                    neutralTitle={`${comparison.id} · 角色参考图`}
                    analysisExpanded={analysisOpen}
                    compact={compact}
                  />
                </div>
              )}

              {comparison.slotsA.map(slot => (
                <div key={slot.slotKey} className="min-w-0 space-y-1.5 rounded-lg border bg-background/90 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-900">
                      {comparison.neutralLabelA}
                    </span>
                  </div>
                  <Lesson3ComparisonFigure
                    slot={slot}
                    neutralTitle={`${comparison.id} · ${comparison.neutralLabelA}`}
                    analysisExpanded={analysisOpen}
                    compact={compact}
                  />
                </div>
              ))}

              {comparison.slotsB.map(slot => (
                <div key={slot.slotKey} className="min-w-0 space-y-1.5 rounded-lg border bg-background/90 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-900">
                      {comparison.neutralLabelB}
                    </span>
                  </div>
                  <Lesson3ComparisonFigure
                    slot={slot}
                    neutralTitle={`${comparison.id} · ${comparison.neutralLabelB}`}
                    analysisExpanded={analysisOpen}
                    compact={compact}
                  />
                </div>
              ))}
            </div>
          )}

          {comparison.layout === "two-sequences" && (
            <div className="grid min-w-0 grid-cols-1 gap-3.5 lg:grid-cols-2">
              {/* 序列 A：必须真实渲染 2 个独立图位，绝不因相同 assetId 去重 */}
              <div className="min-w-0 space-y-2 rounded-lg border bg-background/90 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-900">
                    {comparison.neutralLabelA}
                  </span>
                  <span className="text-[11px] text-muted-foreground">连续两格（共 {comparison.slotsA.length} 格）</span>
                </div>
                <div className="grid min-w-0 grid-cols-2 gap-2.5">
                  {comparison.slotsA.map(slot => (
                    <div key={slot.slotKey} className="min-w-0 space-y-1">
                      <p className="text-xs font-medium text-muted-foreground">
                        {slot.sequenceStepLabel}
                      </p>
                      <Lesson3ComparisonFigure
                        slot={slot}
                        neutralTitle={`${comparison.id} · ${comparison.neutralLabelA} · ${slot.sequenceStepLabel ?? ""}`}
                        analysisExpanded={analysisOpen}
                        compact={compact}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* 序列 B：真实渲染 2 个独立图位 */}
              <div className="min-w-0 space-y-2 rounded-lg border bg-background/90 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-900">
                    {comparison.neutralLabelB}
                  </span>
                  <span className="text-[11px] text-muted-foreground">连续两格（共 {comparison.slotsB.length} 格）</span>
                </div>
                <div className="grid min-w-0 grid-cols-2 gap-2.5">
                  {comparison.slotsB.map(slot => (
                    <div key={slot.slotKey} className="min-w-0 space-y-1">
                      <p className="text-xs font-medium text-muted-foreground">
                        {slot.sequenceStepLabel}
                      </p>
                      <Lesson3ComparisonFigure
                        slot={slot}
                        neutralTitle={`${comparison.id} · ${comparison.neutralLabelB} · ${slot.sequenceStepLabel ?? ""}`}
                        analysisExpanded={analysisOpen}
                        compact={compact}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 3. 展开观察分析按钮与收起在折叠区内的依据/结论 */}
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
                <p className="break-words">
                  <span className="font-semibold text-indigo-900 dark:text-indigo-200">画面依据：</span>
                  {comparison.evidence}
                </p>
                <p className="break-words">
                  <span className="font-semibold text-indigo-900 dark:text-indigo-200">课堂要点：</span>
                  {comparison.teachingPoint}
                </p>
                <p className="break-words">
                  <span className="font-semibold text-indigo-900 dark:text-indigo-200">修改方向：</span>
                  {comparison.suggestedChange}
                </p>

                {comparison.methodologyNote && (
                  <p className="rounded-md border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs leading-relaxed text-amber-950">
                    {comparison.methodologyNote}
                  </p>
                )}

                <details className="rounded-md border bg-muted/25 px-3 py-2 text-xs">
                  <summary className="cursor-pointer select-none font-medium text-muted-foreground hover:text-foreground">
                    查看本组教学素材真实制作记录（来自 generation-log.json，非学生迭代记录）
                  </summary>
                  <div className="mt-2 space-y-2.5 border-t pt-2">
                    {uniqueLogSlots.map((slot) => {
                      const rec = slot.productionRecord
                      const promptText = rec?.actualPromptDisplay ?? LESSON3_PRODUCTION_PROMPT_MISSING_LABEL
                      return (
                        <div key={slot.assetId} className="space-y-1 rounded border bg-background p-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="font-semibold text-foreground">
                              {slot.file}（{slot.manifestLabel}）
                            </span>
                            {rec && rec.inputs.length > 0 && (
                              <span className="text-[11px] text-muted-foreground">
                                历史制作输入：{rec.inputs.join("、")}
                              </span>
                            )}
                          </div>
                          <pre className="whitespace-pre-wrap break-words rounded bg-muted/35 p-2 font-sans text-[11px] leading-relaxed">
                            {promptText}
                          </pre>
                          {rec?.note && (
                            <p className="text-[11px] text-muted-foreground">{rec.note}</p>
                          )}
                        </div>
                      )
                    })}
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

export function Lesson3ComparisonDeck({
  stepId,
  onlyTeacherMode = true,
  defaultCollapsed = false,
  compact = false,
  className,
}: {
  stepId: 1 | 2 | 3 | 4
  /** 默认为 true（仅在教师模式主区展示）；学生锦囊旁栏显式传 false 供学生按需查看。 */
  onlyTeacherMode?: boolean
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
  } = useLesson3TeacherSample()

  // 当组件用于教师主页面时由父层控制渲染时机；此处统一处理清单加载与缺素材告警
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
            {!onlyTeacherMode && (
              <p className="text-xs text-red-900/85">
                不影响你的正常创作与保存，可直接关闭锦囊继续完成本课。
              </p>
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

  const matched = getLesson3ComparisonsForStep(bundle.comparisons, stepId)
  if (matched.length === 0) return null

  return (
    <section
      aria-label={`第 ${stepId} 关课堂对照面板`}
      className={cn("mb-5 min-w-0 max-w-full space-y-4", className)}
    >
      {matched.map(comp => (
        <Lesson3ComparisonCard
          key={comp.id}
          comparison={comp}
          defaultCollapsed={defaultCollapsed}
          compact={compact}
        />
      ))}
    </section>
  )
}
