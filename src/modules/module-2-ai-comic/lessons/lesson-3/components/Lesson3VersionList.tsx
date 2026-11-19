/**
 * 文件说明：模块 2 课时 3 单格已保存图片版本画廊、教师样例制作记录展示、旧图提示词补核对与选图复核组件。
 * 职责：用于第 2 关「起」与第 3 关「承」的子步骤 4「选定本格画面」；列出本档案属于当前槽位（opening 或 development）的全部 imageVersions；展示等比缩略图（object-contain 可点开放大）、版本号 vN、保存时间、像素尺寸、精准附图标记和默认折叠的提示词/制作记录面板；对教师讲解样例预置版本展示来自 `generation-log.json` 的真实制作记录与历史参考来源（不弹学生补核对面板，不把中文模板冒充原始制作记录）；对学生旧档案遗留图片提供完整的 versionPromptReviews 三选一补核对面板；支持「选用这张」及设定或描述更新后的明确复核按钮。
 * 更新触发：当版本卡片画廊布局、元数据展示、教师样例制作记录披露、附图徽章口径、旧图提示词补核对交互或单格设定变更复核按钮逻辑变化时，需要同步更新本文件与相关回归测试。
 */

import { useState } from "react"
import { AlertCircle, CheckCircle2, ImagePlus, RefreshCw } from "lucide-react"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  computeModule2Lesson3Gates,
  computeModule2Lesson3PanelGate,
  module2Lesson3PanelDescriptionConfirmed,
  normalizeModule2Lesson3Text,
  verifyModule2Lesson3VersionPrompt,
  type Module2Lesson3GateOptions,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  confirmModule2Lesson3PanelReview,
  reviewModule2LegacyVersionPrompt,
  selectModule2Lesson3PanelVersion,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import type {
  ImageVersion,
  Lesson3PanelSlot,
  Lesson3VersionPromptReview,
  Module2Portfolio,
  Module2VersionPromptReviewStatus,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { LESSON3_LEGACY_PROMPT_UNVERIFIED_WARNING } from "@/modules/module-2-ai-comic/lessons/lesson-3/copy"
import { resolveLesson3ReferenceBadgeText } from "@/modules/module-2-ai-comic/lessons/lesson-3/guards"
import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"
import type { Lesson3VersionPreviewEntry } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-asset-check"
import { useLesson3TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-teacher-sample-context"
import {
  getLesson3TeacherSampleVersionDisclosure,
  isLesson3TeacherSamplePreloadedVersion,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/teacher-sample"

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
  gateOptions: Module2Lesson3GateOptions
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
      const result = reviewModule2LegacyVersionPrompt(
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
          <span>{LESSON3_LEGACY_PROMPT_UNVERIFIED_WARNING}</span>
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
                name={`legacy-review-${version.id}`}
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
                name={`legacy-review-${version.id}`}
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
                <label htmlFor={`legacy-supp-prompt-${version.id}`} className="block text-xs font-medium">
                  核实到的实际提示词（必填）
                </label>
                <Textarea
                  id={`legacy-supp-prompt-${version.id}`}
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
                name={`legacy-review-${version.id}`}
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
            <label htmlFor={`legacy-note-${version.id}`} className="block text-xs font-medium">
              补核对说明 / 备注（选填）
            </label>
            <Input
              id={`legacy-note-${version.id}`}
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

export function Lesson3VersionList({
  portfolio,
  slot,
  versionPreviews,
  gateOptions,
  onJumpToAddStep,
}: {
  portfolio: Module2Portfolio
  slot: Lesson3PanelSlot
  versionPreviews: Readonly<Record<string, Lesson3VersionPreviewEntry>>
  gateOptions: Module2Lesson3GateOptions
  onJumpToAddStep?: () => void
}) {
  const { updatePortfolio } = useModule2State()
  const { bundle } = useLesson3TeacherSample()
  const [actionNotice, setActionNotice] = useState<string>("")
  const lesson3 = portfolio.lesson3

  const slotVersions = portfolio.imageVersions
    .filter(item => item.slot === slot)
    .map((version, index) => ({ version, number: index + 1 }))
  const displayEntries = [...slotVersions].reverse()
  const selectedId = portfolio.selectedVersions[slot] ?? null
  const slotLabel = slot === "opening" ? "起" : "承"
  const gates = computeModule2Lesson3Gates(portfolio, gateOptions)
  const panelDescConfirmed = Boolean(
    lesson3 && module2Lesson3PanelDescriptionConfirmed(lesson3.panels[slot]),
  )

  const handleSelectVersion = (versionId: string, number: number) => {
    setActionNotice("")
    const now = new Date().toISOString()
    let failReason = ""
    updatePortfolio((current) => {
      const res = selectModule2Lesson3PanelVersion(current, slot, versionId, now, gateOptions)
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
    setActionNotice(`已将 v${number} 设为「${slotLabel}」格当前选图。`)
  }

  const handleReconfirmSelected = (number: number) => {
    setActionNotice("")
    const now = new Date().toISOString()
    let failReason = ""
    updatePortfolio((current) => {
      const res = confirmModule2Lesson3PanelReview(current, slot, now, gateOptions)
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
    setActionNotice(`已按最新设定复核「${slotLabel}」格选图 v${number}（原生成历史记录保持不变）。`)
  }

  return (
    <section aria-label={`${slotLabel}格已保存图片版本`} className="min-w-0 space-y-3 rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold">
            已保存的「{slotLabel}」格画面版本（{slotVersions.length}）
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

      {displayEntries.length === 0 ? (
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
        <ul
          className={
            displayEntries.length > 1
              ? "grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2"
              : "space-y-4"
          }
        >
          {displayEntries.map(({ version, number }) => {
            const preview = versionPreviews[version.id] ?? {
              versionId: version.id,
              status: "loading" as const,
              url: null,
              width: null,
              height: null,
            }
            const isSelected = selectedId === version.id
            const isTeacherPreloaded = isLesson3TeacherSamplePreloadedVersion(portfolio, version)
            const sampleDisclosure = isTeacherPreloaded
              ? getLesson3TeacherSampleVersionDisclosure(version.id, bundle)
              : null
            const refBadgeText = sampleDisclosure
              ? sampleDisclosure.referenceBadgeText
              : resolveLesson3ReferenceBadgeText(version, portfolio)
            const legacyReview = lesson3?.versionPromptReviews[version.id] ?? null
            const promptVerified = lesson3 ? verifyModule2Lesson3VersionPrompt(version, lesson3) : null
            const selectionReady = isSelected && computeModule2Lesson3PanelGate(portfolio, slot, gateOptions)
            const needsSettingReconfirm = Boolean(
              isSelected
              && lesson3
              && gates.step1
              && panelDescConfirmed
              && preview.status === "ready"
              && promptVerified?.verified
              && !selectionReady,
            )

            const sizeLabel = preview.width != null && preview.height != null
              ? `${preview.width} × ${preview.height}${preview.width !== preview.height ? "（非正方形）" : ""}`
              : ""
            const versionAlt = sampleDisclosure
              ? (bundle?.imagesById[sampleDisclosure.manifestAssetId]?.alt ?? `「${slotLabel}」格教师样例图片`)
              : `「${slotLabel}」格图片版本 v${number}`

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
                    {isTeacherPreloaded && (
                      <Badge className="bg-amber-600 text-[11px] text-white hover:bg-amber-600">
                        教师样例
                      </Badge>
                    )}
                    {isSelected && (
                      <Badge variant={selectionReady ? "success" : "warning"}>
                        {selectionReady ? "当前选用" : "当前选用 · 待复核"}
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-[11px]">
                      {refBadgeText}
                    </Badge>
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
                        onClick={() => handleSelectVersion(version.id, number)}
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
                        设定已更新，点此复核继续选用这张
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
                    title={`「${slotLabel}」格 · 版本 v${number}${isTeacherPreloaded ? "（教师样例）" : ""}`}
                    caption={`${refBadgeText}${version.toolLabel ? ` · 工具：${version.toolLabel}` : ""}`}
                    width={preview.width}
                    height={preview.height}
                    imgClassName="max-h-56"
                  />
                </div>

                <details className="mt-3 rounded-lg border bg-muted/25 px-3 py-2 text-xs sm:text-sm">
                  <summary className="cursor-pointer select-none font-medium text-foreground">
                    {sampleDisclosure ? "查看本图实际制作记录（generation-log.json）" : "查看本图提示词"}
                  </summary>
                  <div className="mt-2 space-y-2 border-t pt-2">
                    {sampleDisclosure ? (
                      <>
                        <div>
                          <p className="text-xs font-semibold text-foreground">
                            教学素材原始制作提示词（来自 generation-log.json，非中文课堂示范模板）
                          </p>
                          <pre className="mt-1 whitespace-pre-wrap break-words rounded border bg-background p-2.5 font-sans text-xs leading-relaxed">
                            {sampleDisclosure.actualPromptDisplay}
                          </pre>
                        </div>
                        {sampleDisclosure.historicalInputs.length > 0 && (
                          <p className="text-xs text-muted-foreground">
                            历史制作输入文件：{sampleDisclosure.historicalInputs.join("、")}
                          </p>
                        )}
                        <p className="rounded border border-amber-200 bg-amber-50/80 p-2 text-xs leading-relaxed text-amber-950">
                          制作来源说明：{sampleDisclosure.historicalNote}（子步骤 1 中的中文文本为“课堂示范模板”，不冒充此处原始制作记录。）
                        </p>
                      </>
                    ) : (
                      <>
                        <div>
                          <p className="text-xs font-medium text-muted-foreground">
                            {version.recordOrigin === "lesson3-upload"
                              ? `上传时核对的实际提示词（核对时间：${formatShortTime(version.promptConfirmedAt)}）`
                              : "原版本留存的提示词（只读历史记录）"}
                          </p>
                          <pre className="mt-1 whitespace-pre-wrap break-words rounded border bg-background p-2.5 font-sans text-xs leading-relaxed">
                            {version.prompt.trim() !== "" ? version.prompt : "（原记录未留存提示词）"}
                          </pre>
                        </div>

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

                {version.recordOrigin !== "lesson3-upload" && !isTeacherPreloaded && lesson3 && (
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
    </section>
  )
}
