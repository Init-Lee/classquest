/**
 * 文件说明：模块 2 课时 4 第 1 关「确认转合任务与共同设定」页面组件（0—5 分钟）。
 * 职责：左栏只读展示已选第 1 格「起」、第 2 格「承」原图（object-contain 等比不裁切 + 点击放大）及对应一句话分镜、默认展开本人小说正文并高亮标出「转」「合」段落、可折叠回看课时 3 衔接自检结论；右栏展示两个核心思考问题（无空泛感想输入框）、支持就地微调「转」「合」分镜短句（写入 lesson4.workingNarrative，绝不回写课时 1 storyboard.frames）、基于 getModule2Lesson4EffectiveReferenceVersion 展示并支持同源切换或新传角色参考图（写入 lesson4.workingReferenceVersionId）、挂载结构化共同设定微调卡片（Lesson4SharedSettingsCard），并通过主按钮「确认后两格任务，开始画“转”」写入 lesson4.contextConfirmation 后进入第 2 关。
 * 更新触发：当第 1 关左右栏布局、微调留痕与恢复规则、角色参考图切换/新传链路或主按钮门禁调整时，需要同步更新本文件与页面回归测试。
 */

import { useRef, useState } from "react"
import { BookOpen, History, ImagePlus, Lightbulb, Loader2, Pencil, RotateCcw } from "lucide-react"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { MODULE2_IMAGE_STUDENT_MESSAGES } from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import {
  getModule2Lesson3EffectiveNarrative,
  getModule2Lesson3EffectiveReferenceVersionId,
  normalizeModule2Lesson3Text,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  getModule2Lesson4EffectiveReferenceVersion,
  getModule2Lesson4EffectiveReferenceVersionId,
  getModule2Lesson4EffectiveSentences,
  getModule2Lesson4EffectiveSettings,
  getModule2Lesson4NarrativeModification,
  getModule2Lesson4UpstreamSentences,
  isModule2Lesson4ReferenceModified,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  canStartModule2Lesson4,
  confirmModule2Lesson4Context,
  resetModule2Lesson4ReferenceVersion,
  resetModule2Lesson4WorkingNarrative,
  selectModule2Lesson4ReferenceVersion,
  setModule2Lesson4WorkingNarrative,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import { uploadModule2ReferenceImage } from "@/modules/module-2-ai-comic/features/assets/upload-reference-image"
import { buildModule2Lesson2PromptDraft } from "@/modules/module-2-ai-comic/lessons/lesson-2/prompt-draft"
import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"
import {
  Lesson4ContinueButton,
  Lesson4StepHeader,
  Lesson4UpstreamDiffBanner,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/components/lesson4-chrome"
import { Lesson4SharedSettingsCard } from "@/modules/module-2-ai-comic/lessons/lesson-4/components/Lesson4SharedSettingsCard"
import { Lesson4ComparisonDeck } from "@/modules/module-2-ai-comic/lessons/lesson-4/components/Lesson4ComparisonDeck"
import {
  LESSON4_CONFIRM_CONTEXT_LABEL,
  LESSON4_STEP1_QUESTIONS,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/copy"
import { lesson4Step1BlockReason } from "@/modules/module-2-ai-comic/lessons/lesson-4/guards"
import { useLesson4Assets } from "@/modules/module-2-ai-comic/lessons/lesson-4/lesson4-asset-check"
import { useLesson4TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-4/lesson4-teacher-sample-context"
import {
  getLesson4TeacherSampleVersionDisclosure,
  isLesson4TeacherSamplePreloadedVersion,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/teacher-sample"

export default function Step1TurnEndingTask() {
  const {
    portfolio,
    isTeacherMode,
    updatePortfolio,
    captureReferenceImageUpload,
    submitPreparedImage,
    trackImageWork,
  } = useModule2State()
  const { gateOptions, versionPreviews } = useLesson4Assets()
  const { bundle } = useLesson4TeacherSample()

  // 转、合分镜短句就地微调态
  const [editingNarrative, setEditingNarrative] = useState(false)
  const [turnDraft, setTurnDraft] = useState("")
  const [endingDraft, setEndingDraft] = useState("")
  const [narrativeNotice, setNarrativeNotice] = useState("")
  const [narrativeError, setNarrativeError] = useState("")

  // 角色参考图同源切换与新传态
  const [editingReference, setEditingReference] = useState(false)
  const [newRefPrompt, setNewRefPrompt] = useState("")
  const [uploadingRef, setUploadingRef] = useState(false)
  const [refNotice, setRefNotice] = useState("")
  const [refError, setRefError] = useState("")
  const refFileInputRef = useRef<HTMLInputElement>(null)
  const uploadingRefLock = useRef(false)

  // 结构化共同设定是否正在编辑中
  const [editingSettings, setEditingSettings] = useState(false)

  if (!portfolio) return null

  if (!portfolio.lesson4) {
    const waiting = !isTeacherMode && canStartModule2Lesson4(portfolio, gateOptions)
    return (
      <div className="min-w-0 max-w-full space-y-4">
        <Lesson4StepHeader
          step={1}
          title="确认转合任务与共同设定"
          lead="对照已选好的前两格“起”“承”，明确后两格“转”“合”的任务与四格共同设定。约 5 分钟。"
        />
        {isTeacherMode && <Lesson4ComparisonDeck stepId={1} />}
        <div className="rounded-xl border bg-card p-5 text-sm text-muted-foreground shadow-sm">
          {isTeacherMode
            ? "当前为教师空白演示视图。请先载入本课完整讲解样例。可直接在上方查看第 1 关教学对照，或点击顶部琥珀色横幅中的「载入本课完整讲解样例」。"
            : waiting
              ? "正在准备课时 4 学习工作区……"
              : "角色参考图或已选的“起”“承”暂时不可读。请返回前课检查，或使用顶栏「导入学习包」恢复完整档案后再开始。"}
        </div>
      </div>
    )
  }

  const source = portfolio.sourceSnapshot
  const sourceId = source?.id ?? null
  const frontNarrative = getModule2Lesson3EffectiveNarrative(portfolio)
  const effectiveSentences = getModule2Lesson4EffectiveSentences(portfolio)
  const upstreamSentences = getModule2Lesson4UpstreamSentences(portfolio)
  const narrativeMod = getModule2Lesson4NarrativeModification(portfolio)

  const effectiveSettings = getModule2Lesson4EffectiveSettings(portfolio)
  const effectiveRefVersion = getModule2Lesson4EffectiveReferenceVersion(portfolio, gateOptions)
  const effectiveRefId = getModule2Lesson4EffectiveReferenceVersionId(portfolio)
  const inheritedRefId = getModule2Lesson3EffectiveReferenceVersionId(portfolio)
  const refModified = isModule2Lesson4ReferenceModified(portfolio)

  const sameSourceRefVersions = portfolio.imageVersions
    .filter(v => v.slot === "character-reference" && sourceId !== null && v.sourceSnapshotId === sourceId)
    .map((version, index) => {
      const inInventory = portfolio.assetIds.includes(version.mainAssetId)
        && portfolio.assetIds.includes(version.originalAssetId)
      const readableByProbe = gateOptions.readabilityVerified !== false
        && (!gateOptions.readableAssetIds
          || (gateOptions.readableAssetIds.has(version.mainAssetId)
            && gateOptions.readableAssetIds.has(version.originalAssetId)))
      return {
        version,
        number: index + 1,
        readable: inInventory && readableByProbe,
      }
    })

  const refPreview = effectiveRefVersion
    ? (versionPreviews[effectiveRefVersion.id] ?? {
        versionId: effectiveRefVersion.id,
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

  const openingId = portfolio.selectedVersions.opening
  const developmentId = portfolio.selectedVersions.development

  const baseBlockReason = lesson4Step1BlockReason(portfolio, gateOptions)
  const pendingInlineEdit = editingNarrative || editingSettings
  const blockReason = pendingInlineEdit
    ? "请先点击卡片内的「保存修改」或「取消」，再确认进入下一关。"
    : baseBlockReason

  const canSaveNarrative = normalizeModule2Lesson3Text(turnDraft) !== ""
    && normalizeModule2Lesson3Text(endingDraft) !== ""

  const handleOpenNarrativeEditor = () => {
    setNarrativeError("")
    setNarrativeNotice("")
    setTurnDraft(effectiveSentences.turn)
    setEndingDraft(effectiveSentences.ending)
    setEditingNarrative(true)
  }

  const handleSaveNarrative = () => {
    setNarrativeError("")
    setNarrativeNotice("")
    let failReason = ""
    updatePortfolio((current) => {
      const res = setModule2Lesson4WorkingNarrative(
        current,
        { turn: turnDraft, ending: endingDraft },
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
    setNarrativeNotice("本课“转”“合”分镜微调已保存（课时 1 原分镜保持不变）。")
  }

  const handleResetNarrative = () => {
    setNarrativeError("")
    setNarrativeNotice("")
    let failReason = ""
    updatePortfolio((current) => {
      const res = resetModule2Lesson4WorkingNarrative(current)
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
    setNarrativeNotice("已恢复为课时 1 原分镜短句。")
  }

  const handleSelectReference = (versionId: string, label: string) => {
    setRefError("")
    setRefNotice("")
    let failReason = ""
    updatePortfolio((current) => {
      const res = selectModule2Lesson4ReferenceVersion(current, versionId)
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
    setRefNotice(`已切换为${label}作为课时 4 角色参考图（前课原选状态保持不变）。`)
  }

  const handleResetReference = () => {
    setRefError("")
    setRefNotice("")
    let failReason = ""
    updatePortfolio((current) => {
      const res = resetModule2Lesson4ReferenceVersion(current)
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
    setRefNotice("已恢复继承课时 3 的角色参考图。")
  }

  const handleUploadReferenceImage = async (file: File | null) => {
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
      const promptToRecord = normalizeModule2Lesson3Text(newRefPrompt)
        || normalizeModule2Lesson3Text(generatedPrompt)
        || "课时 4 第 1 关补充上传角色参考图"

      const captured = captureReferenceImageUpload({
        prompt: promptToRecord,
        slot: "character-reference",
        note: "课时 4 第 1 关上传本课角色参考图",
        activate: false,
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
      const saved = await work

      if (saved.status !== "saved" || !saved.versionId) {
        setRefNotice("")
        setRefError(saved.message || saved.studentMessages.saveFailed)
        return
      }

      const newVersionId = saved.versionId
      let selectFail = ""
      updatePortfolio((current) => {
        const res = selectModule2Lesson4ReferenceVersion(current, newVersionId)
        if (!res.ok) {
          selectFail = res.reason
          return current
        }
        return res.portfolio
      })
      if (selectFail) {
        setRefNotice("")
        setRefError(selectFail)
        return
      }
      setNewRefPrompt("")
      setRefNotice("新角色参考图已保存并设为课时 4 有效参考图（课时 2 / 课时 3 原记录保持不变）。")
    } finally {
      uploadingRefLock.current = false
      setUploadingRef(false)
      if (refFileInputRef.current) refFileInputRef.current.value = ""
    }
  }

  const connectionText = portfolio.lesson3?.connectionReview.text.trim() ?? ""

  return (
    <div className="min-w-0 max-w-full">
      <Lesson4UpstreamDiffBanner portfolio={portfolio} gateOptions={gateOptions} currentStep={1} />

      <Lesson4StepHeader
        step={1}
        title="确认转合任务与共同设定"
        lead="先看清已选好的前两格“起”“承”，再对照小说里的“转”“合”段落确认后两格要讲什么。如需微调分镜短句、角色参考图或共同设定，修改只留在本课副本里，不改动前课记录。约 5 分钟。"
      />

      {isTeacherMode && <Lesson4ComparisonDeck stepId={1} />}

      <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {/* 左栏：已选起承两格原图与分镜（只读） + 默认展开小说正文（高亮转合） + 可折叠回看课时 3 衔接结论 */}
        <div className="min-w-0 space-y-4">
          <section aria-label="已选定的前两格" className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">前课已选定的前两格（只读对照）</h2>
              <Badge variant="outline" className="text-[11px]">
                点击图片可放大查看细节
              </Badge>
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                {
                  slot: "opening" as const,
                  id: openingId,
                  badge: "第 1 格 · 起",
                  badgeClass: "bg-sky-600 text-white",
                  cardClass: "border-sky-200 bg-sky-50/50 dark:border-sky-900 dark:bg-sky-950/25",
                  sentence: frontNarrative.opening,
                },
                {
                  slot: "development" as const,
                  id: developmentId,
                  badge: "第 2 格 · 承",
                  badgeClass: "bg-indigo-600 text-white",
                  cardClass: "border-indigo-200 bg-indigo-50/50 dark:border-indigo-900 dark:bg-indigo-950/25",
                  sentence: frontNarrative.development,
                },
              ].map((panel) => {
                const preview = panel.id
                  ? (versionPreviews[panel.id] ?? {
                      versionId: panel.id,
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
                return (
                  <article
                    key={panel.slot}
                    className={`flex min-w-0 flex-col space-y-2.5 rounded-lg border p-3 ${panel.cardClass}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${panel.badgeClass}`}>
                        {panel.badge}
                      </span>
                      <span className="text-[11px] text-muted-foreground">课时 3 已选</span>
                    </div>

                    <Lesson3ZoomableImage
                      status={preview.status}
                      url={preview.url}
                      alt={`${panel.badge}已选画面`}
                      title={`${panel.badge}（课时 3 已选画面）`}
                      caption={panel.sentence || undefined}
                      width={preview.width}
                      height={preview.height}
                      frameClassName="object-contain"
                      imgClassName="max-h-48"
                    />

                    <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground sm:text-sm">
                      {panel.sentence.trim() || "（未填写分镜句）"}
                    </p>
                  </article>
                )
              })}
            </div>
          </section>

          {/* 默认展开小说正文并高亮标出「转」「合」对应内容 */}
          <details open className="group rounded-xl border bg-card p-4 shadow-sm">
            <summary className="flex cursor-pointer select-none flex-wrap items-center justify-between gap-2 text-sm font-semibold">
              <span className="inline-flex items-center gap-2">
                <BookOpen className="h-4 w-4 shrink-0 text-primary" />
                我的小说原文{source?.storyTitle ? `《${source.storyTitle}》` : ""}（重点标出“转”和“合”）
              </span>
              <span className="text-xs font-normal text-muted-foreground">默认展开，点击可收起</span>
            </summary>

            <div className="mt-3 space-y-2.5 border-t pt-3">
              {source ? (
                <>
                  <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-lg border bg-muted/20 p-2.5 text-xs">
                      <span className="font-semibold text-muted-foreground">第 1 段 · 起（前情对照）：</span>
                      <p className="mt-1 whitespace-pre-wrap break-words leading-relaxed text-muted-foreground">
                        {source.parts.opening || "（本段暂无内容）"}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-muted/20 p-2.5 text-xs">
                      <span className="font-semibold text-muted-foreground">第 2 段 · 承（前情对照）：</span>
                      <p className="mt-1 whitespace-pre-wrap break-words leading-relaxed text-muted-foreground">
                        {source.parts.development || "（本段暂无内容）"}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-lg border-2 border-amber-300 bg-amber-50/85 p-3 dark:border-amber-800 dark:bg-amber-950/35">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-md bg-amber-600 px-2 py-0.5 text-xs font-semibold text-white">
                        第 3 段 · 转
                      </span>
                      <Badge variant="secondary" className="border-amber-300 bg-background/80 text-[11px] text-amber-900">
                        本课重点 · 关键转折
                      </Badge>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                      {source.parts.turn || "（原文“转”段落为空）"}
                    </p>
                  </div>

                  <div className="rounded-lg border-2 border-emerald-300 bg-emerald-50/85 p-3 dark:border-emerald-800 dark:bg-emerald-950/35">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-md bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white">
                        第 4 段 · 合
                      </span>
                      <Badge variant="secondary" className="border-emerald-300 bg-background/80 text-[11px] text-emerald-900">
                        本课重点 · 收束与回应
                      </Badge>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                      {source.parts.ending || "（原文“合”段落为空）"}
                    </p>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">尚未导入确认本人小说原文。</p>
              )}
            </div>
          </details>

          {/* 可折叠回看课时 3 衔接自检结论 */}
          <details className="rounded-xl border bg-card p-4 shadow-sm">
            <summary className="flex cursor-pointer select-none items-center gap-2 text-sm font-semibold">
              <History className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span>回看课时 3 两格衔接自检结论</span>
            </summary>
            <div className="mt-3 space-y-2 border-t pt-3 text-xs sm:text-sm">
              <p className="whitespace-pre-wrap break-words rounded-lg border bg-muted/20 p-3 leading-relaxed text-foreground">
                {connectionText || "（课时 3 未留存两格衔接说明）"}
              </p>
            </div>
          </details>
        </div>

        {/* 右栏：两个核心思考问题 + 转合分镜短句就地微调 + 有效角色参考图卡片 + 结构化共同设定卡片 + 主按钮 */}
        <div className="min-w-0 space-y-4">
          {/* 两个核心思考问题（无空泛感想输入框） */}
          <section aria-label="后两格核心思考问题" className="rounded-xl border border-primary/25 bg-primary/5 p-4 shadow-sm">
            <div className="flex items-start gap-2.5">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-sm font-semibold text-foreground">
                  动笔前先想清这两个问题（不用填感想框）：
                </p>
                <ol className="list-decimal space-y-1 pl-5 text-xs leading-relaxed text-foreground/90 sm:text-sm">
                  {LESSON4_STEP1_QUESTIONS.map(question => (
                    <li key={question}>{question}</li>
                  ))}
                </ol>
              </div>
            </div>
          </section>

          {/* 就地微调 turn / ending 分镜短句 */}
          <section aria-label="本课转合分镜短句" className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold">本课要画的后两格分镜短句</h2>
                {narrativeMod.modified && (
                  <Badge variant="secondary" className="border-amber-300 bg-amber-50 text-amber-900">
                    本课已微调
                  </Badge>
                )}
              </div>

              {!editingNarrative && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {narrativeMod.modified && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                      onClick={handleResetNarrative}
                    >
                      <RotateCcw className="h-3 w-3" />
                      恢复原分镜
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
                    微调分镜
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
                  修改只写入课时 4 的工作分镜副本（lesson4.workingNarrative），绝不回写课时 1 原分镜。
                </p>

                <div className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50/80 p-3 dark:border-amber-900 dark:bg-amber-950/35">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="m2-l4-edit-turn-sentence"
                      className="inline-flex items-center rounded-md bg-amber-600 px-2 py-0.5 text-xs font-semibold text-white"
                    >
                      第 3 格 · 转
                    </label>
                    <span className="text-xs text-muted-foreground">画出关键转折动作或发现</span>
                  </div>
                  <Textarea
                    id="m2-l4-edit-turn-sentence"
                    rows={2}
                    maxLength={500}
                    value={turnDraft}
                    onChange={(event) => {
                      setTurnDraft(event.target.value)
                      setNarrativeError("")
                    }}
                    placeholder="填写第 3 格「转」的一句话分镜（必填）"
                    className="bg-background text-sm"
                  />
                  {upstreamSentences.turn.trim() !== "" && (
                    <p className="break-words text-xs text-muted-foreground">
                      课时 1 原句：{upstreamSentences.turn}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50/80 p-3 dark:border-emerald-900 dark:bg-emerald-950/35">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="m2-l4-edit-ending-sentence"
                      className="inline-flex items-center rounded-md bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white"
                    >
                      第 4 格 · 合
                    </label>
                    <span className="text-xs text-muted-foreground">收束故事并回应前文</span>
                  </div>
                  <Textarea
                    id="m2-l4-edit-ending-sentence"
                    rows={2}
                    maxLength={500}
                    value={endingDraft}
                    onChange={(event) => {
                      setEndingDraft(event.target.value)
                      setNarrativeError("")
                    }}
                    placeholder="填写第 4 格「合」的一句话分镜（必填）"
                    className="bg-background text-sm"
                  />
                  {upstreamSentences.ending.trim() !== "" && (
                    <p className="break-words text-xs text-muted-foreground">
                      课时 1 原句：{upstreamSentences.ending}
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
                      setTurnDraft(upstreamSentences.turn)
                      setEndingDraft(upstreamSentences.ending)
                      setNarrativeError("")
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    填入原分镜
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
              <div className="grid grid-cols-1 gap-2.5">
                <article className="rounded-lg border border-amber-200 bg-amber-50/75 p-3 dark:border-amber-900 dark:bg-amber-950/30">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-md bg-amber-600 px-2 py-0.5 text-xs font-semibold text-white">
                      第 3 格 · 转
                    </span>
                    <span className="text-xs text-muted-foreground">关键转折</span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                    {effectiveSentences.turn.trim() || "（尚未填写“转”的分镜句）"}
                  </p>
                  {narrativeMod.turnModified && (
                    <details className="mt-2 text-xs text-muted-foreground">
                      <summary className="cursor-pointer select-none hover:text-foreground">
                        查看课时 1 原句
                      </summary>
                      <p className="mt-1 whitespace-pre-wrap break-words rounded border bg-background/80 px-2.5 py-1.5">
                        课时 1 原句：{upstreamSentences.turn || "（空）"}
                      </p>
                    </details>
                  )}
                </article>

                <article className="rounded-lg border border-emerald-200 bg-emerald-50/75 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-md bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white">
                      第 4 格 · 合
                    </span>
                    <span className="text-xs text-muted-foreground">收束回应</span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                    {effectiveSentences.ending.trim() || "（尚未填写“合”的分镜句）"}
                  </p>
                  {narrativeMod.endingModified && (
                    <details className="mt-2 text-xs text-muted-foreground">
                      <summary className="cursor-pointer select-none hover:text-foreground">
                        查看课时 1 原句
                      </summary>
                      <p className="mt-1 whitespace-pre-wrap break-words rounded border bg-background/80 px-2.5 py-1.5">
                        课时 1 原句：{upstreamSentences.ending || "（空）"}
                      </p>
                    </details>
                  )}
                </article>
              </div>
            )}
          </section>

          {/* 有效角色参考图卡片 */}
          <section aria-label="本课有效角色参考图" className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold">本课有效角色参考图</h2>
                {refModified && (
                  <Badge variant="secondary" className="border-amber-300 bg-amber-50 text-amber-900">
                    本课已微调
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {refModified && inheritedRefId && !editingReference && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                    onClick={handleResetReference}
                  >
                    <RotateCcw className="h-3 w-3" />
                    恢复原参考图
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
              alt={
                effectiveRefVersion && isLesson4TeacherSamplePreloadedVersion(portfolio, effectiveRefVersion)
                  ? (bundle?.imagesById.character.alt ?? "本课有效角色参考图")
                  : "本课有效角色参考图"
              }
              title="本课有效角色参考图"
              caption={
                effectiveSettings?.characterLabel
                  ? `主要角色：${effectiveSettings.characterLabel}（严格同源故事快照）`
                  : "用于保持四格主要角色外观一致"
              }
              width={refPreview.width}
              height={refPreview.height}
              frameClassName="object-contain"
              imgClassName="max-h-56"
            />

            {effectiveRefVersion && isLesson4TeacherSamplePreloadedVersion(portfolio, effectiveRefVersion) && (() => {
              const charDisclosure = getLesson4TeacherSampleVersionDisclosure(effectiveRefVersion.id, bundle)
              if (!charDisclosure) return null
              return (
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs leading-relaxed text-amber-950">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold">教学样例留存说明：</span>
                    <Badge variant="outline" className="border-amber-400 bg-white px-2 py-0 text-[11px] text-amber-950">
                      {charDisclosure.actualPromptDisplay}
                    </Badge>
                    <Badge variant="outline" className="border-amber-400 bg-white px-2 py-0 text-[11px] text-amber-950">
                      {charDisclosure.inputsDisplayLabel}
                    </Badge>
                  </div>
                  <p className="mt-1 text-amber-900">{charDisclosure.historicalNote}</p>
                </div>
              )
            })()}

            {editingReference && (
              <div className="space-y-3 rounded-lg border bg-muted/15 p-3 text-xs sm:text-sm">
                <p className="text-xs text-muted-foreground">
                  可切换同一故事快照下的已有角色参考图，或直接新传一张角色参考图写入课时 4（不会覆盖课时 2 / 课时 3 的选图记录）。
                </p>

                <div className="space-y-2 rounded-lg border bg-background p-2.5">
                  <label htmlFor="m2-l4-new-ref-prompt" className="block text-xs font-medium">
                    新传参考图的提示词说明（选填，留空则按当前共同设定自动记录）
                  </label>
                  <Input
                    id="m2-l4-new-ref-prompt"
                    maxLength={2000}
                    value={newRefPrompt}
                    onChange={event => setNewRefPrompt(event.target.value)}
                    placeholder="可粘贴生成该角色参考图时使用的提示词"
                    className="h-8 text-xs sm:text-sm"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={refFileInputRef}
                      id="m2-l4-step1-ref-upload"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(event) => {
                        const picked = event.target.files?.[0] ?? null
                        event.target.value = ""
                        void handleUploadReferenceImage(picked)
                      }}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={uploadingRef}
                      className="h-8 gap-1.5 text-xs"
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
                          上传新角色参考图
                        </>
                      )}
                    </Button>
                    {refModified && inheritedRefId && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={uploadingRef}
                        className="h-8 gap-1 px-2 text-xs"
                        onClick={handleResetReference}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        恢复原参考图
                      </Button>
                    )}
                  </div>
                </div>

                {sameSourceRefVersions.length > 0 && (
                  <ul className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
                    {sameSourceRefVersions.map(({ version, number, readable }) => {
                      const candPreview = versionPreviews[version.id] ?? {
                        versionId: version.id,
                        status: "loading" as const,
                        url: null,
                        width: null,
                        height: null,
                      }
                      const isCurrent = version.id === effectiveRefId
                      const isInherited = version.id === inheritedRefId

                      return (
                        <li
                          key={version.id}
                          className={`flex min-w-0 flex-col justify-between gap-2 rounded-lg border p-2.5 ${
                            isCurrent ? "border-primary/60 bg-primary/[0.04]" : "bg-background"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="text-xs font-semibold">参考图 v{number}</span>
                            <div className="flex flex-wrap gap-1">
                              {isInherited && (
                                <Badge variant="outline" className="text-[10px]">
                                  课时 3 沿用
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
                            frameClassName="min-h-24 object-contain p-1.5"
                            imgClassName="max-h-24"
                          />

                          {!isCurrent && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={uploadingRef || !readable}
                              className="h-7 w-full text-xs"
                              onClick={() => handleSelectReference(version.id, `参考图 v${number}`)}
                            >
                              {readable ? "选用这张" : "图片不可读"}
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

          {/* 结构化共同设定微调卡片 */}
          <Lesson4SharedSettingsCard
            portfolio={portfolio}
            editable
            onEditingChange={setEditingSettings}
          />

          {/* 主操作按钮 */}
          <Lesson4ContinueButton
            enabled={blockReason === ""}
            toStep={2}
            label={LESSON4_CONFIRM_CONTEXT_LABEL}
            hint={blockReason}
            gateOptions={gateOptions}
            prepare={(current, now) => {
              const res = confirmModule2Lesson4Context(current, now, gateOptions)
              if (!res.ok) return { portfolio: current, error: res.reason }
              return { portfolio: res.portfolio, error: "" }
            }}
          />
        </div>
      </div>
    </div>
  )
}
