/**
 * 文件说明：模块 2 课时 4 单格已保存图片版本画廊、旧图三态提示词补核对与损坏版本拦截组件。
 * 职责：视觉排版、卡片网格、徽章与按钮位置 1:1 复用课时 3 Lesson3VersionList：用于第 2 关「转」和第 3 关「合」的子步骤 4「选定本格画面」；严格只列出当前槽位且与当前 sourceSnapshotId 同源的版本；展示等比缩略图（object-contain 可点开放大）、版本号 vN、保存时间、像素尺寸、真实附图来源标记（保留同图多来源槽位）和默认折叠的提示词面板；对旧历史图提供完整的 versionPromptReviews 三态补核对面板；支持「选用这张」及前格/设定更新后的明确复核按钮；对主图或原图不可读的损坏版本展示琥珀色恢复指引，严禁选定。
 * 更新触发：当课时 4 候选版本列表过滤规则、卡片网格布局、损坏图提示、旧图补核对面板或选图复核交互调整时，需要同步更新本文件与页面回归测试。
 */

import { useState } from "react"
import { AlertCircle, AlertTriangle, CheckCircle2, ImagePlus, RefreshCw } from "lucide-react"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { normalizeModule2Lesson3Text } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  computeModule2Lesson4Gates,
  lesson4PanelDescriptionConfirmed,
  lesson4PanelReviewMatches,
  verifyModule2Lesson4VersionPrompt,
  type Module2Lesson4GateOptions,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  confirmModule2Lesson4PanelReview,
  reviewModule2Lesson4LegacyVersionPrompt,
  selectModule2Lesson4PanelVersion,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import type {
  ImageVersion,
  Lesson3VersionPromptReview,
  Lesson4PanelSlot,
  Module2Portfolio,
  Module2VersionPromptReviewStatus,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"
import type { Lesson3VersionPreviewEntry } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-asset-check"
import { LESSON4_LEGACY_PROMPT_UNVERIFIED_WARNING } from "@/modules/module-2-ai-comic/lessons/lesson-4/copy"
import {
  LESSON4_SOURCE_ROLE_LABELS,
  lesson4SlotVersionGroups,
  resolveLesson4AttachedBadgeText,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/guards"
import { useLesson4TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-4/lesson4-teacher-sample-context"
import {
  getLesson4TeacherSampleVersionDisclosure,
  isLesson4TeacherSamplePreloadedVersion,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/teacher-sample"

function formatShortTime(iso: string | null): string {
  if (!iso) return ""
  const time = Date.parse(iso)
  if (Number.isNaN(time)) return iso
  return new Date(time).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function reviewStatusLabel(status: Module2VersionPromptReviewStatus): string {
  if (status === "confirmed-existing") return "当前补核对：已确认原提示词准确"
  if (status === "supplemented") return "当前补核对：已从外部记录补录"
  return "当前补核对：无法核实当时提示词"
}

function LegacyPromptReviewPanel({
  version,
  existingReview,
  isSelected,
  gateOptions,
}: {
  version: ImageVersion
  existingReview: Lesson3VersionPromptReview | null
  isSelected: boolean
  gateOptions: Module2Lesson4GateOptions
}) {
  const { updatePortfolio } = useModule2State()
  const hasOriginalPrompt = normalizeModule2Lesson3Text(version.prompt) !== ""
  const defaultStatus: Module2VersionPromptReviewStatus | "" = existingReview?.status ?? ""

  const [editing, setEditing] = useState<boolean>(
    existingReview === null || existingReview.status === "unknown",
  )
  const [status, setStatus] = useState<Module2VersionPromptReviewStatus | "">(defaultStatus)
  const [supplementedPrompt, setSupplementedPrompt] = useState<string>(
    existingReview?.status === "supplemented" ? (existingReview.actualPromptText ?? "") : "",
  )
  const [note, setNote] = useState<string>(existingReview?.note ?? "")
  const [feedback, setFeedback] = useState<string>("")
  const [error, setError] = useState<string>("")

  const handleSaveReview = () => {
    setError("")
    setFeedback("")
    if (!status) {
      setError("请先选择一种提示词核对方式。")
      return
    }
    const now = new Date().toISOString()
    let failReason = ""
    updatePortfolio((current) => {
      const result = reviewModule2Lesson4LegacyVersionPrompt(
        current,
        {
          versionId: version.id,
          status,
          actualPromptText: status === "supplemented" ? supplementedPrompt : undefined,
          note,
        },
        now,
        gateOptions,
      )
      if (!result.ok) {
        failReason = result.reason
        return current
      }
      return result.portfolio
    })

    if (failReason) {
      setError(failReason)
      return
    }
    setFeedback(
      status === "unknown"
        ? "已记录为“无法核实”。此记录可随草稿和学习包保存，但用作当前格完成图前仍需补录或改选完整记录版本。"
        : "提示词补核对记录已保存。",
    )
    if (status !== "unknown") {
      setEditing(false)
    }
  }

  const unverifiedSelected = isSelected && (!existingReview || existingReview.status === "unknown")

  return (
    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs sm:text-sm">
      {unverifiedSelected && (
        <div role="alert" className="mb-2.5 flex items-start gap-2 rounded-md border border-amber-400 bg-amber-100/80 px-2.5 py-2 font-medium text-amber-950">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
          <span>{LESSON4_LEGACY_PROMPT_UNVERIFIED_WARNING}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-amber-950">
          旧版本图片提示词补核对
          {existingReview ? `（${reviewStatusLabel(existingReview.status)}）` : "（尚未核对）"}
        </p>
        {existingReview && !editing && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-2.5 text-xs"
            onClick={() => setEditing(true)}
          >
            修改补核对
          </Button>
        )}
      </div>

      {editing && (
        <div className="mt-2.5 space-y-2.5">
          <fieldset className="space-y-2">
            <legend className="text-xs text-amber-900/90">
              这张图片来自旧学习档案，未带当时的核对时间。请按真实情况选择一项（不会篡改原图历史记录）：
            </legend>

            <label className={`flex items-start gap-2 rounded-md border bg-background p-2 ${!hasOriginalPrompt ? "opacity-60" : "cursor-pointer"}`}>
              <input
                type="radio"
                name={`l4-legacy-review-${version.id}`}
                className="mt-0.5"
                disabled={!hasOriginalPrompt}
                checked={status === "confirmed-existing"}
                onChange={() => { setStatus("confirmed-existing"); setError("") }}
              />
              <span className="min-w-0 flex-1 break-words">
                <span className="font-medium">原提示词准确，确认为本图实际使用</span>
                {!hasOriginalPrompt && (
                  <span className="block text-xs text-muted-foreground">
                    （原版本未留存提示词文本，请选下方“补录”或“无法核实”）
                  </span>
                )}
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2 rounded-md border bg-background p-2">
              <input
                type="radio"
                name={`l4-legacy-review-${version.id}`}
                className="mt-0.5"
                checked={status === "supplemented"}
                onChange={() => { setStatus("supplemented"); setError("") }}
              />
              <span className="min-w-0 flex-1 break-words font-medium">
                从外部记录补录实际提示词
              </span>
            </label>

            {status === "supplemented" && (
              <div className="space-y-1.5 pl-5">
                <label htmlFor={`l4-legacy-supp-prompt-${version.id}`} className="block text-xs font-medium">
                  核实到的实际提示词（必填）
                </label>
                <Textarea
                  id={`l4-legacy-supp-prompt-${version.id}`}
                  rows={3}
                  maxLength={8000}
                  placeholder="粘贴你在外部绘图工具历史记录中核实到的本图实际提示词"
                  value={supplementedPrompt}
                  onChange={event => setSupplementedPrompt(event.target.value)}
                  className="bg-background text-xs sm:text-sm"
                />
              </div>
            )}

            <label className="flex cursor-pointer items-start gap-2 rounded-md border bg-background p-2">
              <input
                type="radio"
                name={`l4-legacy-review-${version.id}`}
                className="mt-0.5"
                checked={status === "unknown"}
                onChange={() => { setStatus("unknown"); setError("") }}
              />
              <span className="min-w-0 flex-1 break-words">
                <span className="font-medium">无法核实当时的提示词</span>
                <span className="block text-xs text-muted-foreground">
                  （可保留浏览和保存草稿学习包，但不能作为本关正式完成图）
                </span>
              </span>
            </label>
          </fieldset>

          <div className="space-y-1">
            <label htmlFor={`l4-legacy-note-${version.id}`} className="block text-xs font-medium">
              补核对说明 / 备注（选填）
            </label>
            <Input
              id={`l4-legacy-note-${version.id}`}
              maxLength={1000}
              placeholder="例如：从绘图工具历史记录第 2 条核对补录"
              value={note}
              onChange={event => setNote(event.target.value)}
              className="h-8 bg-background text-xs sm:text-sm"
            />
          </div>

          {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" className="h-8 text-xs" onClick={handleSaveReview}>
              保存补核对记录
            </Button>
            {existingReview && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 text-xs"
                onClick={() => setEditing(false)}
              >
                收起
              </Button>
            )}
          </div>
        </div>
      )}

      {feedback && <p role="status" className="mt-2 text-xs text-amber-900">{feedback}</p>}
    </div>
  )
}

export function Lesson4VersionList({
  portfolio,
  slot,
  versionPreviews,
  gateOptions,
  onJumpToAddStep,
}: {
  portfolio: Module2Portfolio
  slot: Lesson4PanelSlot
  versionPreviews: Readonly<Record<string, Lesson3VersionPreviewEntry>>
  gateOptions: Module2Lesson4GateOptions
  onJumpToAddStep?: () => void
}) {
  const { updatePortfolio, isTeacherMode } = useModule2State()
  const { bundle, classroomDrillMarks } = useLesson4TeacherSample()
  const [actionNotice, setActionNotice] = useState("")

  const lesson4 = portfolio.lesson4
  const slotLabel = slot === "turn" ? "转" : "合"
  const groups = lesson4SlotVersionGroups(portfolio, slot, gateOptions)
  const displayReadable = [...groups.readableIndexed].reverse()
  const displayDamaged = [...groups.damagedIndexed].reverse()
  const selectedId = portfolio.selectedVersions[slot] ?? null
  const gates = computeModule2Lesson4Gates(portfolio, gateOptions)
  const panelDescConfirmed = Boolean(lesson4 && lesson4PanelDescriptionConfirmed(lesson4.panels[slot]))

  const handleSelectVersion = (version: ImageVersion, number: number) => {
    setActionNotice("")
    const now = new Date().toISOString()
    let failReason = ""
    let promptNeedsLegacyReview = false
    updatePortfolio((current) => {
      const selectedRes = selectModule2Lesson4PanelVersion(current, slot, version.id, gateOptions)
      if (!selectedRes.ok) {
        failReason = selectedRes.reason
        return current
      }
      const next = selectedRes.portfolio
      if (!next.lesson4) return next
      const promptCheck = verifyModule2Lesson4VersionPrompt(version, next.lesson4)
      if (!promptCheck.verified) {
        promptNeedsLegacyReview = true
        return next
      }
      const reviewed = confirmModule2Lesson4PanelReview(next, slot, now, gateOptions)
      return reviewed.ok ? reviewed.portfolio : next
    })
    if (failReason) {
      setActionNotice(failReason)
      return
    }
    if (promptNeedsLegacyReview) {
      setActionNotice(`已将 v${number} 设为「${slotLabel}」格当前选图，请继续在卡片下方完成旧图提示词补核对。`)
      return
    }
    setActionNotice(`已将 v${number} 设为「${slotLabel}」格当前选图。`)
  }

  const handleReconfirmSelected = (number: number) => {
    setActionNotice("")
    const now = new Date().toISOString()
    let failReason = ""
    updatePortfolio((current) => {
      const res = confirmModule2Lesson4PanelReview(current, slot, now, gateOptions)
      if (!res.ok) {
        failReason = res.reason
        return current
      }
      return res.portfolio
    })
    if (failReason) {
      setActionNotice(failReason)
      return
    }
    setActionNotice(`已按最新前格选图与共同设定复核「${slotLabel}」格选图 v${number}（原生成历史记录保持不变）。`)
  }

  return (
    <section
      aria-label={`${slotLabel}格已保存图片版本`}
      className="min-w-0 space-y-3 rounded-xl border bg-card p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold">
            已保存的「{slotLabel}」格画面版本（{groups.readableIndexed.length}）
          </h2>
          <p className="text-xs text-muted-foreground">
            新上传图片不会自动选定，请对比后点击「选用这张」确定本格采用哪一版
          </p>
        </div>

        {onJumpToAddStep && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 text-xs"
            onClick={onJumpToAddStep}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            继续添加对比版本
          </Button>
        )}
      </div>

      {actionNotice && (
        <p role="status" className="rounded-md border bg-muted/40 px-3 py-2 text-xs text-foreground">
          {actionNotice}
        </p>
      )}

      {displayReadable.length === 0 && displayDamaged.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-muted/20 p-6 text-center">
          <p className="text-sm text-muted-foreground">
            当前「{slotLabel}」格还没有已保存的图片版本。请先到上一步添加图片并完成提示词核对。
          </p>
          {onJumpToAddStep && (
            <Button type="button" size="sm" variant="outline" onClick={onJumpToAddStep}>
              返回第 3 步添加图片
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {displayReadable.length > 0 && (
            <ul
              className={
                displayReadable.length > 1
                  ? "grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2"
                  : "space-y-4"
              }
            >
              {displayReadable.map(({ version, number }) => {
                const preview = versionPreviews[version.id] ?? {
                  versionId: version.id,
                  status: "loading" as const,
                  url: null,
                  width: null,
                  height: null,
                }
                const isSelected = selectedId === version.id
                const isTeacherPreloaded = isLesson4TeacherSamplePreloadedVersion(portfolio, version)
                const sampleDisclosure = isTeacherPreloaded
                  ? getLesson4TeacherSampleVersionDisclosure(version.id, bundle)
                  : null
                const drillLabel = isTeacherMode ? (classroomDrillMarks[version.id] ?? null) : null
                const refBadgeText = sampleDisclosure
                  ? sampleDisclosure.referenceBadgeText
                  : resolveLesson4AttachedBadgeText(version)
                const versionAlt = sampleDisclosure
                  ? (bundle?.imagesById[sampleDisclosure.manifestAssetId]?.alt ?? `「${slotLabel}」格教师样例图片`)
                  : `「${slotLabel}」格图片版本 v${number}`
                const legacyReview = lesson4?.versionPromptReviews[version.id] ?? null
                const promptVerified = lesson4 ? verifyModule2Lesson4VersionPrompt(version, lesson4) : null
                const selectionReady = isSelected
                  && lesson4PanelReviewMatches(portfolio, slot, gateOptions)
                  && (slot === "turn" ? gates.step2 : gates.step3)
                const prereqReady = gates.step1 && (slot === "turn" || gates.step2)
                const needsSettingReconfirm = Boolean(
                  isSelected
                  && lesson4
                  && prereqReady
                  && panelDescConfirmed
                  && preview.status === "ready"
                  && promptVerified?.verified
                  && !selectionReady,
                )

                const sizeLabel = preview.width != null && preview.height != null
                  ? `${preview.width} × ${preview.height}${preview.width !== preview.height ? "（非正方形）" : ""}`
                  : ""

                return (
                  <li
                    key={version.id}
                    className={`flex min-w-0 flex-col rounded-xl border p-3.5 transition-colors ${
                      isSelected ? "border-primary/60 bg-primary/[0.03]" : "bg-background"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold">v{number}</span>
                        {isSelected && (
                          <Badge variant={selectionReady ? "success" : "warning"}>
                            {selectionReady ? "当前选用" : "当前选用 · 待复核"}
                          </Badge>
                        )}
                        <Badge
                          variant="outline"
                          className={
                            sampleDisclosure?.inputsStatus === "unretained"
                              ? "border-amber-400 bg-amber-50 text-[11px] text-amber-950"
                              : "text-[11px]"
                          }
                        >
                          {refBadgeText}
                        </Badge>
                        {drillLabel && (
                          <Badge
                            variant="outline"
                            className="border-amber-500 bg-amber-50 text-[11px] font-semibold text-amber-950"
                          >
                            {drillLabel}
                          </Badge>
                        )}
                        {version.toolLabel.trim() !== "" && (
                          <Badge variant="secondary" className="text-[11px]">
                            工具：{version.toolLabel}
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!isSelected && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs"
                            onClick={() => handleSelectVersion(version, number)}
                          >
                            选用这张
                          </Button>
                        )}
                        {isSelected && selectionReady && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            已核对就绪
                          </span>
                        )}
                        {needsSettingReconfirm && (
                          <Button
                            type="button"
                            size="sm"
                            className="h-auto whitespace-normal py-1.5 text-xs"
                            onClick={() => handleReconfirmSelected(number)}
                          >
                            <RefreshCw className="mr-1 h-3.5 w-3.5 shrink-0" />
                            前格或设定已更新，点此复核继续选用这张
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>保存时间：{formatShortTime(version.createdAt)}</span>
                      {sizeLabel && <span>像素尺寸：{sizeLabel}</span>}
                    </div>

                    <div className="mt-3">
                      <Lesson3ZoomableImage
                        status={preview.status}
                        url={preview.url}
                        alt={versionAlt}
                        title={`「${slotLabel}」格 · 版本 v${number}`}
                        caption={`${refBadgeText}${version.toolLabel ? ` · 工具：${version.toolLabel}` : ""}`}
                        width={preview.width}
                        height={preview.height}
                        frameClassName="object-contain"
                        imgClassName="max-h-56"
                      />
                    </div>

                    <details className="mt-3 rounded-lg border bg-muted/25 px-3 py-2 text-xs sm:text-sm">
                      <summary className="cursor-pointer select-none font-medium text-foreground">
                        {sampleDisclosure ? "查看本图实际制作记录（production.json）" : "查看本图提示词"}
                      </summary>
                      <div className="mt-2 space-y-2 border-t pt-2">
                        {sampleDisclosure ? (
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <p className="text-xs font-medium text-muted-foreground">
                                素材原始制作提示词（来自 production.json，非子步 1 中文课堂示范模板）
                              </p>
                              <Badge
                                variant="outline"
                                className={
                                  sampleDisclosure.inputsStatus === "unretained"
                                    ? "border-amber-400 bg-amber-50 text-[11px] text-amber-950"
                                    : sampleDisclosure.inputsStatus === "confirmed-none"
                                      ? "border-emerald-400 bg-emerald-50 text-[11px] text-emerald-950"
                                      : "text-[11px]"
                                }
                              >
                                {sampleDisclosure.inputsDisplayLabel}
                              </Badge>
                            </div>
                            <pre className="whitespace-pre-wrap break-words rounded border bg-background p-2.5 font-sans text-xs leading-relaxed">
                              {sampleDisclosure.actualPromptDisplay}
                            </pre>
                            {sampleDisclosure.recordedInputs && sampleDisclosure.recordedInputs.length > 0 && (
                              <p className="text-xs text-muted-foreground">
                                历史制作输入文件：{sampleDisclosure.recordedInputs.join("、")}
                              </p>
                            )}
                            <p className="text-xs leading-relaxed text-amber-900">
                              制作来源说明：{sampleDisclosure.historicalNote}（子步骤 1 中的中文文本为“课堂示范模板”，不冒充此处原始制作记录。）
                            </p>
                            {sampleDisclosure.constructionOrderNote && (
                              <p className="rounded border border-amber-200 bg-amber-50/75 px-2.5 py-1.5 text-xs leading-relaxed text-amber-950">
                                {sampleDisclosure.constructionOrderNote}
                              </p>
                            )}
                          </div>
                        ) : (
                          <>
                            <div>
                              <p className="text-xs font-medium text-muted-foreground">
                                {version.recordOrigin === "lesson4-upload"
                                  ? `上传时核对的实际提示词（核对时间：${formatShortTime(version.promptConfirmedAt)}）`
                                  : "原版本留存的提示词（只读历史记录）"}
                              </p>
                              <pre className="mt-1 whitespace-pre-wrap break-words rounded border bg-background p-2.5 font-sans text-xs leading-relaxed">
                                {version.prompt.trim() !== "" ? version.prompt : "（原记录未留存提示词）"}
                              </pre>
                            </div>

                            {version.lesson4Context && (
                              <p className="text-xs text-muted-foreground">
                                实际附带来源槽位：
                                {version.lesson4Context.attachedSources.length === 0
                                  ? "本次未附参考图"
                                  : version.lesson4Context.attachedSources
                                      .map(src => `${LESSON4_SOURCE_ROLE_LABELS[src.role]}（${src.versionId}）`)
                                      .join("、")}
                              </p>
                            )}

                            {drillLabel && (
                              <p className="rounded border border-amber-300 bg-amber-50/85 px-2.5 py-1.5 text-xs font-medium text-amber-950">
                                {drillLabel}
                              </p>
                            )}

                            {legacyReview && (
                              <div className="rounded border border-amber-200 bg-amber-50/70 p-2.5 text-xs">
                                <p className="font-semibold text-amber-950">
                                  {reviewStatusLabel(legacyReview.status)}（补核对时间：{formatShortTime(legacyReview.reviewedAt)}）
                                </p>
                                {legacyReview.actualPromptText !== null && (
                                  <pre className="mt-1.5 whitespace-pre-wrap break-words rounded border bg-background p-2 font-sans text-xs leading-relaxed">
                                    {legacyReview.actualPromptText}
                                  </pre>
                                )}
                                {legacyReview.note.trim() !== "" && (
                                  <p className="mt-1 text-amber-900">补核对说明：{legacyReview.note}</p>
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </details>

                    {!isTeacherPreloaded && version.recordOrigin !== "lesson4-upload" && lesson4 && (
                      <LegacyPromptReviewPanel
                        version={version}
                        existingReview={legacyReview}
                        isSelected={isSelected}
                        gateOptions={gateOptions}
                      />
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          {displayDamaged.length > 0 && (
            <div
              role="alert"
              aria-label="损坏候选图恢复指引"
              className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 sm:text-sm"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-semibold">
                    检测到 {displayDamaged.length} 张同故事候选图损坏或主图不可读（不可选定，也不计入多版本对比）
                  </p>
                  <p className="text-xs leading-relaxed text-amber-900/90">
                    恢复指引：请使用顶栏「导入学习包」恢复之前完整保存的学习包，或返回第 3 小步重新添加图片，也可以在上方其他可读版本中直接改选。
                  </p>
                </div>
              </div>
              <ul className="space-y-1.5 pt-1">
                {displayDamaged.map(({ version, number }) => {
                  const wasSelected = selectedId === version.id
                  return (
                    <li
                      key={version.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300/80 bg-background/85 px-3 py-2 text-xs"
                    >
                      <span className="break-words">
                        <strong>v{number}</strong> · 主图或原图无法读取
                        {wasSelected ? "（原已选此版，请改选其他可用版本或恢复学习包）" : ""}
                      </span>
                      <Button type="button" size="sm" variant="outline" disabled className="h-7 text-xs">
                        已损坏不可选定
                      </Button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
