/**
 * 文件说明：模块 2 课时 3 第 1 关「明确两格叙事任务」页面组件（预计 5 分钟）。
 * 职责：左栏展示本课采用的「起」「承」两格分镜（支持就地微调并显示「本课已微调」留痕与课时 1 原句对照，不回溯反写课时 1）、轻量思考提示以及默认常驻展开的「我的小说原文《……》」；右栏展示本课选定的角色参考图（支持切换已存参考图版本或上传新参考图，独立记录在 lesson3 中不破坏课时 2 完成态；教师样例下如实披露制作提示词未留存）与左右并排的四格共同设定摘要（支持就地微调）；教师讲解模式下在主区顶部挂载 `C3 故事推进对照`（4 独立图位序列对比）；右下主按钮「沿用这两格，进入下一关」写入 contextConfirmation 并等待保存落定后进入第 2 关。
 * 更新触发：当第 1 关版式、本课工作设定就地编辑与留痕逻辑、教师模式 C3 对照挂载、参考图切换上传流程或 G1 确认写入逻辑调整时，需要同步更新本文件。
 */

import { useRef, useState } from "react"
import { BookOpen, ImagePlus, Lightbulb, Loader2, Pencil, RotateCcw } from "lucide-react"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { MODULE2_IMAGE_STUDENT_MESSAGES } from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import {
  getModule2Lesson3EffectiveNarrative,
  getModule2Lesson3EffectiveReferenceVersionId,
  getModule2Lesson3EffectiveSettings,
  getModule2Lesson3NarrativeModification,
  getModule2Lesson3UpstreamNarrative,
  isModule2Lesson3ReferenceModified,
  normalizeModule2Lesson3Text,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  confirmModule2Lesson3Context,
  resetModule2Lesson3ReferenceVersion,
  resetModule2Lesson3WorkingNarrative,
  selectModule2Lesson3ReferenceVersion,
  setModule2Lesson3WorkingNarrative,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import type { FourPart } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { uploadModule2ReferenceImage } from "@/modules/module-2-ai-comic/features/assets/upload-reference-image"
import { buildModule2Lesson2PromptDraft } from "@/modules/module-2-ai-comic/lessons/lesson-2/prompt-draft"
import {
  LESSON3_ALL_PARTS,
  LESSON3_STEP1_THINKING_PROMPT,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/copy"
import { lesson3Step1BlockReason } from "@/modules/module-2-ai-comic/lessons/lesson-3/guards"
import { useLesson3Assets } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-asset-check"
import {
  Lesson3ContinueButton,
  Lesson3StepHeader,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/components/lesson3-chrome"
import { Lesson3ComparisonDeck } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ComparisonDeck"
import { Lesson3KnowledgePanel } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3KnowledgePanel"
import { Lesson3SharedSettingsCard } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3SharedSettingsCard"
import { Lesson3UpstreamDiffBanner } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3UpstreamDiffBanner"
import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"
import { useLesson3TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-teacher-sample-context"
import {
  getLesson3TeacherSampleVersionDisclosure,
  isLesson3TeacherSamplePreloadedVersion,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/teacher-sample"

export default function Step1NarrativeTask() {
  const {
    portfolio,
    isTeacherMode,
    updatePortfolio,
    captureReferenceImageUpload,
    submitPreparedImage,
    trackImageWork,
  } = useModule2State()
  const { gateOptions, versionPreviews } = useLesson3Assets()
  const { bundle } = useLesson3TeacherSample()

  const [novelPart, setNovelPart] = useState<FourPart>("opening")

  // 左侧起承两格分镜就地编辑态
  const [editingNarrative, setEditingNarrative] = useState(false)
  const [openingDraft, setOpeningDraft] = useState("")
  const [developmentDraft, setDevelopmentDraft] = useState("")
  const [narrativeError, setNarrativeError] = useState("")
  const [narrativeNotice, setNarrativeNotice] = useState("")

  // 右上角色参考图就地切换与上传态
  const [editingReference, setEditingReference] = useState(false)
  const [uploadingRef, setUploadingRef] = useState(false)
  const [refNotice, setRefNotice] = useState("")
  const [refError, setRefError] = useState("")
  const refFileInputRef = useRef<HTMLInputElement>(null)
  const uploadingRefLock = useRef(false)

  // 右下共同设定卡片是否处于编辑未保存态
  const [editingSettings, setEditingSettings] = useState(false)

  if (!portfolio) return null

  const hasLesson3 = Boolean(portfolio.lesson3)
  const source = portfolio.sourceSnapshot
  const effectiveNarrative = getModule2Lesson3EffectiveNarrative(portfolio)
  const upstreamNarrative = getModule2Lesson3UpstreamNarrative(portfolio)
  const narrativeMod = getModule2Lesson3NarrativeModification(portfolio)

  const openingSentence = effectiveNarrative.opening.trim()
  const developmentSentence = effectiveNarrative.development.trim()

  const effectiveSettings = getModule2Lesson3EffectiveSettings(portfolio)
  const effectiveRefId = getModule2Lesson3EffectiveReferenceVersionId(portfolio)
  const upstreamRefId = portfolio.selectedVersions["character-reference"] ?? null
  const refModified = isModule2Lesson3ReferenceModified(portfolio)

  const allRefVersions = portfolio.imageVersions
    .filter(v => v.slot === "character-reference")
    .map((version, index) => ({ version, number: index + 1 }))

  const refVersion = effectiveRefId
    ? portfolio.imageVersions.find(v => v.id === effectiveRefId && v.slot === "character-reference") ?? null
    : null
  const refPreview = refVersion
    ? (versionPreviews[refVersion.id] ?? {
        versionId: refVersion.id,
        status: "loading" as const,
        url: null,
        width: null,
        height: null,
      })
    : {
        versionId: "",
        status: "missing" as const,
        url: null,
        width: null,
        height: null,
      }

  const baseBlockReason = lesson3Step1BlockReason(portfolio, gateOptions)
  const pendingInlineEdit = editingNarrative || editingSettings
  const blockReason = pendingInlineEdit
    ? "请先点击卡片内的「保存修改」或「取消」，再进入下一关。"
    : baseBlockReason

  const handleOpenNarrativeEditor = () => {
    setNarrativeError("")
    setNarrativeNotice("")
    setOpeningDraft(effectiveNarrative.opening)
    setDevelopmentDraft(effectiveNarrative.development)
    setEditingNarrative(true)
  }

  const handleSaveNarrative = () => {
    setNarrativeError("")
    setNarrativeNotice("")
    let failReason = ""
    updatePortfolio((current) => {
      const res = setModule2Lesson3WorkingNarrative(
        current,
        { opening: openingDraft, development: developmentDraft },
        gateOptions,
      )
      if (!res.ok) {
        failReason = res.reason
        return current
      }
      return res.portfolio
    })
    if (failReason) {
      setNarrativeError(failReason)
      return
    }
    setEditingNarrative(false)
    setNarrativeNotice("本课两格分镜描述已保存（课时 1 原分镜保持不变）。")
  }

  const handleResetNarrativeToLesson1 = () => {
    setNarrativeError("")
    setNarrativeNotice("")
    let failReason = ""
    updatePortfolio((current) => {
      const res = resetModule2Lesson3WorkingNarrative(current, gateOptions)
      if (!res.ok) {
        failReason = res.reason
        return current
      }
      return res.portfolio
    })
    if (failReason) {
      setNarrativeError(failReason)
      return
    }
    setEditingNarrative(false)
    setNarrativeNotice("已恢复为课时 1 原分镜句。")
  }

  const handleSelectReferenceVersion = (versionId: string, label: string) => {
    setRefError("")
    setRefNotice("")
    let failReason = ""
    updatePortfolio((current) => {
      const res = selectModule2Lesson3ReferenceVersion(current, versionId, gateOptions)
      if (!res.ok) {
        failReason = res.reason
        return current
      }
      return res.portfolio
    })
    if (failReason) {
      setRefError(failReason)
      return
    }
    setRefNotice(`已切换为${label}作为课时 3 角色参考图（课时 2 原选状态不变）。`)
  }

  const handleResetReferenceToLesson2 = () => {
    setRefError("")
    setRefNotice("")
    let failReason = ""
    updatePortfolio((current) => {
      const res = resetModule2Lesson3ReferenceVersion(current, gateOptions)
      if (!res.ok) {
        failReason = res.reason
        return current
      }
      return res.portfolio
    })
    if (failReason) {
      setRefError(failReason)
      return
    }
    setRefNotice("已切回课时 2 原选角色参考图。")
  }

  const handleUploadNewReferenceImage = async (file: File | null) => {
    if (!file || uploadingRefLock.current) return
    uploadingRefLock.current = true
    setUploadingRef(true)
    setRefError("")
    setRefNotice(MODULE2_IMAGE_STUDENT_MESSAGES.processing)

    try {
      const generatedPrompt = effectiveSettings
        ? buildModule2Lesson2PromptDraft({
            label: effectiveSettings.characterLabel,
            traits: effectiveSettings.traits,
            words: effectiveSettings.visualWords,
            palette: effectiveSettings.palette,
          })
        : ""
      const fallbackPrompt = normalizeModule2Lesson3Text(generatedPrompt) || "课时 3 补充上传角色参考图"

      const captured = captureReferenceImageUpload({
        prompt: fallbackPrompt,
        slot: "character-reference",
        note: "课时 3 第 1 关上传角色参考图",
      })
      if (!captured.ok) {
        setRefNotice("")
        setRefError(captured.message)
        return
      }

      const work = uploadModule2ReferenceImage(
        file,
        captured.capture,
        submitPreparedImage,
        message => setRefNotice(message),
      )
      trackImageWork(work)
      const result = await work

      if (result.status !== "saved" || !result.versionId) {
        setRefNotice("")
        setRefError(result.message || result.studentMessages.saveFailed)
        return
      }

      const newVersionId = result.versionId
      updatePortfolio((current) => {
        if (!current.lesson3) return current
        const selected = selectModule2Lesson3ReferenceVersion(current, newVersionId, gateOptions)
        return selected.ok ? selected.portfolio : current
      })
      setRefNotice("新参考图已上传并设为课时 3 当前参考图（课时 2 原锁定状态保持不变）。")
    } finally {
      uploadingRefLock.current = false
      setUploadingRef(false)
      if (refFileInputRef.current) refFileInputRef.current.value = ""
    }
  }

  const canSaveNarrative = normalizeModule2Lesson3Text(openingDraft) !== ""
    && normalizeModule2Lesson3Text(developmentDraft) !== ""

  const refSampleDisclosure = refVersion && isLesson3TeacherSamplePreloadedVersion(portfolio, refVersion)
    ? getLesson3TeacherSampleVersionDisclosure(refVersion.id, bundle)
    : null
  const refAltText = refSampleDisclosure
    ? (bundle?.imagesById["character-reference"]?.alt ?? "简背景下的教学角色：短黑发、深蓝拉链外套、浅色圆领上衣、黑裤。")
    : "本课选定的角色参考图"

  return (
    <div className="min-w-0 max-w-full">
      <Lesson3KnowledgePanel stepId={1} />
      <Lesson3UpstreamDiffBanner portfolio={portfolio} gateOptions={gateOptions} currentStep={1} />

      <Lesson3StepHeader
        step={1}
        title="明确两格叙事任务"
        lead="对照前课确定的“起”“承”分镜与共同设定，看清前两格怎样接起来讲清楚故事的开头。如需微调可直接在本页修改，不影响前课记录。约 5 分钟。"
      />

      {isTeacherMode && <Lesson3ComparisonDeck stepId={1} />}

      <div className="grid min-w-0 grid-cols-1 items-start gap-6 md:grid-cols-2">
        {/* 左栏：起承两格分镜（支持本课就地微调与留痕） + 常驻展开的本人小说原文 */}
        <div className="min-w-0 space-y-4">
          <section aria-label="本课起承两格分镜" className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold">本课要画的前两格</h2>
                {narrativeMod.modified && (
                  <Badge variant="secondary" className="border-amber-300 bg-amber-50 text-amber-900">
                    本课已微调
                  </Badge>
                )}
              </div>

              {hasLesson3 && !editingNarrative && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {narrativeMod.modified && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                      onClick={handleResetNarrativeToLesson1}
                    >
                      <RotateCcw className="h-3 w-3" />
                      恢复课时 1 原句
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 px-2.5 text-xs"
                    onClick={handleOpenNarrativeEditor}
                  >
                    <Pencil className="h-3 w-3" />
                    修改
                  </Button>
                </div>
              )}
            </div>

            {narrativeNotice && !editingNarrative && (
              <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50/80 px-2.5 py-1.5 text-xs text-emerald-900">
                {narrativeNotice}
              </p>
            )}

            {editingNarrative ? (
              <div className="space-y-3 rounded-lg border bg-muted/15 p-3">
                <p className="text-xs text-muted-foreground">
                  修改只保存在课时 3 的本课设定中，不会改动课时 1 已确认的原分镜。
                </p>

                <div className="space-y-1.5 rounded-lg border border-sky-200 bg-sky-50/80 p-3 dark:border-sky-900 dark:bg-sky-950/35">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="m2-l3-edit-opening-sentence"
                      className="inline-flex items-center rounded-md bg-sky-600 px-2 py-0.5 text-xs font-semibold text-white"
                    >
                      第 1 格 · 起
                    </label>
                    <span className="text-xs text-muted-foreground">交代开头处境或困扰</span>
                  </div>
                  <Textarea
                    id="m2-l3-edit-opening-sentence"
                    rows={2}
                    maxLength={500}
                    value={openingDraft}
                    onChange={(event) => {
                      setOpeningDraft(event.target.value)
                      setNarrativeError("")
                    }}
                    placeholder="填写第 1 格「起」的分镜句（必填）"
                    className="bg-background text-sm"
                  />
                  {upstreamNarrative.opening.trim() !== "" && (
                    <p className="break-words text-xs text-muted-foreground">
                      课时 1 原句：{upstreamNarrative.opening}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 rounded-lg border border-indigo-200 bg-indigo-50/80 p-3 dark:border-indigo-900 dark:bg-indigo-950/35">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="m2-l3-edit-development-sentence"
                      className="inline-flex items-center rounded-md bg-indigo-600 px-2 py-0.5 text-xs font-semibold text-white"
                    >
                      第 2 格 · 承
                    </label>
                    <span className="text-xs text-muted-foreground">增加新情况或新线索</span>
                  </div>
                  <Textarea
                    id="m2-l3-edit-development-sentence"
                    rows={2}
                    maxLength={500}
                    value={developmentDraft}
                    onChange={(event) => {
                      setDevelopmentDraft(event.target.value)
                      setNarrativeError("")
                    }}
                    placeholder="填写第 2 格「承」的分镜句（必填）"
                    className="bg-background text-sm"
                  />
                  {upstreamNarrative.development.trim() !== "" && (
                    <p className="break-words text-xs text-muted-foreground">
                      课时 1 原句：{upstreamNarrative.development}
                    </p>
                  )}
                </div>

                {narrativeError && (
                  <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                    {narrativeError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 gap-1 px-2 text-xs"
                    onClick={() => {
                      setOpeningDraft(upstreamNarrative.opening)
                      setDevelopmentDraft(upstreamNarrative.development)
                      setNarrativeError("")
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    填入课时 1 原句
                  </Button>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs"
                      onClick={() => {
                        setNarrativeError("")
                        setEditingNarrative(false)
                      }}
                    >
                      取消
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canSaveNarrative}
                      className="h-8 text-xs"
                      onClick={handleSaveNarrative}
                    >
                      保存修改
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                <article className="rounded-lg border border-sky-200 bg-sky-50/80 p-3.5 dark:border-sky-900 dark:bg-sky-950/35">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-md bg-sky-600 px-2 py-0.5 text-xs font-semibold text-white">
                      第 1 格 · 起
                    </span>
                    <span className="text-xs text-muted-foreground">交代开头处境或困扰</span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                    {openingSentence || "（尚未填写“起”的分镜句）"}
                  </p>
                  {narrativeMod.openingModified && (
                    <details className="mt-2 text-xs text-muted-foreground">
                      <summary className="cursor-pointer select-none hover:text-foreground">
                        查看课时 1 原句
                      </summary>
                      <p className="mt-1 whitespace-pre-wrap break-words rounded border bg-background/80 px-2.5 py-1.5">
                        课时 1 原句：{upstreamNarrative.opening || "（空）"}
                      </p>
                    </details>
                  )}
                </article>

                <article className="rounded-lg border border-indigo-200 bg-indigo-50/80 p-3.5 dark:border-indigo-900 dark:bg-indigo-950/35">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-md bg-indigo-600 px-2 py-0.5 text-xs font-semibold text-white">
                      第 2 格 · 承
                    </span>
                    <span className="text-xs text-muted-foreground">增加新情况或新线索</span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                    {developmentSentence || "（尚未填写“承”的分镜句）"}
                  </p>
                  {narrativeMod.developmentModified && (
                    <details className="mt-2 text-xs text-muted-foreground">
                      <summary className="cursor-pointer select-none hover:text-foreground">
                        查看课时 1 原句
                      </summary>
                      <p className="mt-1 whitespace-pre-wrap break-words rounded border bg-background/80 px-2.5 py-1.5">
                        课时 1 原句：{upstreamNarrative.development || "（空）"}
                      </p>
                    </details>
                  )}
                </article>
              </div>
            )}

            <div className="flex items-start gap-2.5 rounded-lg border border-primary/25 bg-primary/5 p-3 text-sm">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="space-y-0.5">
                <p className="font-medium text-foreground">先在心里想一想（不用填表）：</p>
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {LESSON3_STEP1_THINKING_PROMPT}
                </p>
              </div>
            </div>
          </section>

          {/* 左下：我的小说原文（默认常驻展开，无折叠开关） */}
          <section aria-label="我的小说原文" className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 shrink-0 text-primary" />
              <h2 className="text-sm font-semibold">
                我的小说原文
                {source?.storyTitle ? `《${source.storyTitle}》` : ""}
              </h2>
            </div>

            <div className="space-y-3 border-t pt-3">
              {source ? (
                <>
                  <div role="tablist" aria-label="切换小说四段" className="flex flex-wrap gap-1">
                    {LESSON3_ALL_PARTS.map((part) => {
                      const active = novelPart === part.id
                      return (
                        <button
                          key={part.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setNovelPart(part.id)}
                          className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                            active
                              ? "bg-primary text-primary-foreground"
                              : "border bg-muted/40 text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          {part.label}
                        </button>
                      )
                    })}
                  </div>
                  <div className="max-h-64 overflow-y-auto rounded-lg border bg-muted/20 p-3">
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                      {source.parts[novelPart] || "（本段暂无内容）"}
                    </p>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">尚未导入确认本人小说。</p>
              )}
            </div>
          </section>
        </div>

        {/* 右栏：选定的角色参考图（支持就地切换/上传新图） + 四格共同设定摘要（左右并排 + 就地微调） + 主操作按钮 */}
        <div className="min-w-0 space-y-4">
          <section aria-label="选定的角色参考图" className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold">选定的角色参考图</h2>
                {refModified && (
                  <Badge variant="secondary" className="border-amber-300 bg-amber-50 text-amber-900">
                    本课已更换参考图
                  </Badge>
                )}
              </div>

              {hasLesson3 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {refModified && upstreamRefId && !editingReference && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                      onClick={handleResetReferenceToLesson2}
                    >
                      <RotateCcw className="h-3 w-3" />
                      切回课时 2 原参考图
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 px-2.5 text-xs"
                    onClick={() => {
                      setRefError("")
                      setRefNotice("")
                      setEditingReference(prev => !prev)
                    }}
                  >
                    <Pencil className="h-3 w-3" />
                    {editingReference ? "收起" : "更换参考图"}
                  </Button>
                </div>
              )}
            </div>

            {refNotice && (
              <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50/80 px-2.5 py-1.5 text-xs text-emerald-900">
                {refNotice}
              </p>
            )}
            {refError && (
              <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                {refError}
              </p>
            )}

            <Lesson3ZoomableImage
              status={refPreview.status}
              url={refPreview.url}
              alt={refAltText}
              title="本课选定的角色参考图"
              caption={
                effectiveSettings?.characterLabel
                  ? `主要角色：${effectiveSettings.characterLabel}`
                  : "用于保持后续各格主要角色外观一致"
              }
              width={refPreview.width}
              height={refPreview.height}
              imgClassName="max-h-64"
            />

            {refSampleDisclosure && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/75 px-3 py-2 text-xs leading-relaxed text-amber-950">
                <p className="font-semibold">
                  教师讲解样例参考图（{refSampleDisclosure.file}）· 原始制作提示词：{refSampleDisclosure.actualPromptDisplay}
                </p>
                <p className="mt-0.5 text-amber-900/90">
                  {refSampleDisclosure.historicalNote}
                </p>
              </div>
            )}

            {editingReference && hasLesson3 && (
              <div className="space-y-3 rounded-lg border bg-muted/15 p-3 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    可直接切换已存参考图或上传新图，仅更新课时 3 当前参考图，不破坏课时 2 完成态。
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      ref={refFileInputRef}
                      id="m2-l3-step1-ref-upload"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null
                        event.target.value = ""
                        void handleUploadNewReferenceImage(file)
                      }}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={uploadingRef}
                      className="h-8 gap-1.5 bg-background text-xs"
                      onClick={() => refFileInputRef.current?.click()}
                    >
                      {uploadingRef ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          正在上传…
                        </>
                      ) : (
                        <>
                          <ImagePlus className="h-3.5 w-3.5" />
                          上传新参考图
                        </>
                      )}
                    </Button>
                    {refModified && upstreamRefId && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={uploadingRef}
                        className="h-8 gap-1 px-2 text-xs"
                        onClick={handleResetReferenceToLesson2}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        切回课时 2 原参考图
                      </Button>
                    )}
                  </div>
                </div>

                {allRefVersions.length > 0 && (
                  <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {allRefVersions.map(({ version, number }) => {
                      const candPreview = versionPreviews[version.id] ?? {
                        versionId: version.id,
                        status: "loading" as const,
                        url: null,
                        width: null,
                        height: null,
                      }
                      const isCurrent = version.id === effectiveRefId
                      const isLesson2Orig = version.id === upstreamRefId

                      return (
                        <li
                          key={version.id}
                          className={`flex flex-col justify-between gap-2 rounded-lg border p-2.5 ${
                            isCurrent ? "border-primary/60 bg-primary/[0.04]" : "bg-background"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="text-xs font-semibold">参考图 v{number}</span>
                            <div className="flex flex-wrap gap-1">
                              {isLesson2Orig && (
                                <Badge variant="outline" className="text-[10px]">
                                  课时 2 原选
                                </Badge>
                              )}
                              {isCurrent && (
                                <Badge variant="success" className="text-[10px]">
                                  当前使用
                                </Badge>
                              )}
                            </div>
                          </div>

                          <Lesson3ZoomableImage
                            status={candPreview.status}
                            url={candPreview.url}
                            alt={`角色参考图 v${number}`}
                            title={`角色参考图 v${number}`}
                            width={candPreview.width}
                            height={candPreview.height}
                            frameClassName="min-h-24 p-1.5"
                            imgClassName="max-h-24"
                          />

                          {!isCurrent && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={uploadingRef}
                              className="h-7 w-full text-xs"
                              onClick={() => handleSelectReferenceVersion(version.id, `参考图 v${number}`)}
                            >
                              选用这张
                            </Button>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            )}
          </section>

          <Lesson3SharedSettingsCard
            portfolio={portfolio}
            editable
            gateOptions={gateOptions}
            onEditingChange={setEditingSettings}
          />

          <Lesson3ContinueButton
            enabled={blockReason === ""}
            toStep={2}
            label="沿用这两格，进入下一关"
            hint={blockReason}
            gateOptions={gateOptions}
            prepare={(current, now) => {
              const res = confirmModule2Lesson3Context(current, now, gateOptions)
              if (!res.ok) return { portfolio: current, error: res.reason }
              return { portfolio: res.portfolio, error: "" }
            }}
          />
        </div>
      </div>
    </div>
  )
}
