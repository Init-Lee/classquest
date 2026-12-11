/**
 * 文件说明：模块 2 课时 4 第 4 关「四格连读与问题记录（Check 1）」页面组件（预计 7 分钟）。
 * 职责：视觉卡片、文件夹页签层级、多版对比组件结构与底部操作栏 1:1 对齐课时 3 Step4CheckConnection：顶部四格连读画布卡同时完整展示已选起、承、转、合四格（宽屏 1×4、中屏 2×2、窄屏单列，object-contain 等比不裁切 + 点击放大），标题栏右侧提供「展开四句分镜 / 收起四句分镜」开关（默认隐藏短句先看画面，开关状态绝不影响完成判定）；下方三等分文件夹页签（「第 3 格 · 转」「第 4 格 · 合」「四格连读 Check 1」）按同源可读版本数执行单版免对比 / 多版并排看图必对比（损坏图不计入且不可选，同 mainAssetId 不同 versionId 仍算 2 版），Check 1 列出 4 条观察线索与 1 个综合说明框（支持有画面依据的「暂未发现明显问题」）及折叠回看起承记录；底部导航栏左侧「返回第 3 关」、右侧「保存并完成本课」（已完成且无待复核时附带「查看本课小结」），提交前实时执行 probeLesson4CriticalAssetsOnce + verifyLesson4CriticalAssetsOnce + commitWhenSaved。
 * 更新触发：当四格总览画布卡、短句先藏后显开关、三页签文件夹多版对比规则、Check 1 观察线索、底部提交重验链路、完成弹窗阶段快照按钮，或教师尚未载入样例时的空态调整时，需要同步更新本文件与页面回归测试。
 */

import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  getModule2Lesson3EffectiveNarrative,
  normalizeModule2Lesson3Text,
  verifyModule2Lesson3VersionPrompt,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  computeModule2Lesson4Gates,
  getModule2Lesson4EffectiveSentences,
  isLesson4ChoiceReviewValid,
  lesson4ChoiceReviewRequired,
  verifyLesson4CriticalAssetsOnce,
  verifyModule2Lesson4VersionPrompt,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  confirmModule2Lesson4Check1,
  setModule2Lesson4Check1Text,
  updateModule2Lesson4VersionChoiceReview,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import type {
  ImageVersion,
  Lesson4PanelSlot,
  Module2Lesson4State,
  Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { Lesson4StageSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/Lesson4StageSnapshotButton"
import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"
import { resolveLesson3ReferenceBadgeText } from "@/modules/module-2-ai-comic/lessons/lesson-3/guards"
import type { Lesson3VersionPreviewEntry } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-asset-check"
import {
  Lesson4StepHeader,
  Lesson4UpstreamDiffBanner,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/components/lesson4-chrome"
import { Lesson4ComparisonDeck } from "@/modules/module-2-ai-comic/lessons/lesson-4/components/Lesson4ComparisonDeck"
import { Lesson4CompletePanel } from "@/modules/module-2-ai-comic/lessons/lesson-4/components/Lesson4CompletePanel"
import { LESSON4_FOUR_GRID_CLASS } from "@/modules/module-2-ai-comic/lessons/lesson-4/config"
import {
  LESSON4_CHECK1_HINT,
  LESSON4_CHECK1_OBSERVATION_CLUES,
  LESSON4_MULTI_VERSION_NOTE,
  LESSON4_SAVE_LABEL,
  LESSON4_SENTENCE_TOGGLE_NOTE,
  LESSON4_SINGLE_VERSION_NOTE,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/copy"
import {
  lesson4SlotVersionGroups,
  lesson4Step4BlockReason,
  resolveInitialLesson4CheckTab,
  resolveLesson4AttachedBadgeText,
  resolveLesson4Step4HistoryView,
  type IndexedLesson4Version,
  type Lesson4CheckTabId,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/guards"
import {
  probeLesson4CriticalAssetsOnce,
  useLesson4Assets,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/lesson4-asset-check"
import { useLesson4TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-4/lesson4-teacher-sample-context"
import {
  getLesson4TeacherSampleVersionDisclosure,
  isLesson4TeacherSamplePreloadedVersion,
  type GuanDengLesson4SampleBundle,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/teacher-sample"

const STEP4_TAB_ORDER: readonly Lesson4CheckTabId[] = ["turn", "ending", "check1"]

const PANELS = [
  { slot: "opening", label: "第 1 格 · 起" },
  { slot: "development", label: "第 2 格 · 承" },
  { slot: "turn", label: "第 3 格 · 转" },
  { slot: "ending", label: "第 4 格 · 合" },
] as const

function resolveVersionPreview(
  versionPreviews: Readonly<Record<string, Lesson3VersionPreviewEntry>>,
  version: ImageVersion | null | undefined,
): Lesson3VersionPreviewEntry {
  if (!version) {
    return {
      versionId: "",
      status: "missing",
      url: null,
      width: null,
      height: null,
    }
  }
  return versionPreviews[version.id] ?? {
    versionId: version.id,
    status: "loading",
    url: null,
    width: null,
    height: null,
  }
}

function renderLesson4ActualPromptDetail(
  entry: IndexedLesson4Version | null,
  lesson4: Module2Lesson4State | null,
  heading: string,
  portfolio: Module2Portfolio,
  bundle: GuanDengLesson4SampleBundle | null,
  drillLabel: string | null,
) {
  if (!entry) return null
  if (isLesson4TeacherSamplePreloadedVersion(portfolio, entry.version)) {
    const disclosure = getLesson4TeacherSampleVersionDisclosure(entry.version.id, bundle)
    if (disclosure) {
      return (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              {heading}（素材真实制作记录 · 来自 production.json，非中文课堂示范模板）
            </p>
            <Badge
              variant="outline"
              className={
                disclosure.inputsStatus === "unretained"
                  ? "border-amber-400 bg-amber-50 px-2 py-0 text-[11px] text-amber-950"
                  : disclosure.inputsStatus === "confirmed-none"
                    ? "border-emerald-400 bg-emerald-50 px-2 py-0 text-[11px] text-emerald-950"
                    : "px-2 py-0 text-[11px]"
              }
            >
              {disclosure.inputsDisplayLabel}
            </Badge>
          </div>
          <pre className="whitespace-pre-wrap break-words rounded border bg-background p-2 font-sans text-xs leading-relaxed">
            {disclosure.actualPromptDisplay}
          </pre>
          <p className="text-[11px] leading-relaxed text-amber-900">
            制作来源说明：{disclosure.historicalNote}
          </p>
          {disclosure.constructionOrderNote && (
            <p className="rounded border border-amber-200 bg-amber-50/75 px-2 py-1.5 text-[11px] leading-relaxed text-amber-950">
              {disclosure.constructionOrderNote}
            </p>
          )}
        </div>
      )
    }
  }
  const verification = lesson4 ? verifyModule2Lesson4VersionPrompt(entry.version, lesson4) : null
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{heading}</p>
      {drillLabel && (
        <p className="rounded border border-amber-300 bg-amber-50/85 px-2 py-1 text-[11px] font-semibold text-amber-950">
          {drillLabel}
        </p>
      )}
      {verification?.verified ? (
        <>
          {verification.kind !== "lesson4-upload" && (
            <p className="text-[11px] font-medium text-amber-800">
              （当前补核对 · {verification.kind === "supplemented" ? "外部记录补录" : "确认原提示词"}）
            </p>
          )}
          <pre className="whitespace-pre-wrap break-words rounded border bg-background p-2 font-sans text-xs leading-relaxed">
            {verification.actualPrompt}
          </pre>
        </>
      ) : (
        <p className="text-xs text-muted-foreground">
          {entry.version.prompt.trim() || "（尚无可核对的实际提示词记录）"}
        </p>
      )}
    </div>
  )
}

export default function Step4ReadThrough() {
  const navigate = useNavigate()
  const {
    portfolio,
    isTeacherMode,
    updatePortfolio,
    readReferenceAsset,
    commitWhenSaved,
  } = useModule2State()
  const { gateOptions, versionPreviews } = useLesson4Assets()
  const { bundle, classroomDrillMarks } = useLesson4TeacherSample()

  const [showSentences, setShowSentences] = useState(false)
  const [tab, setTab] = useState<Lesson4CheckTabId>(() =>
    resolveInitialLesson4CheckTab(portfolio, gateOptions),
  )
  const initializedPortfolioIdRef = useRef<string | null>(portfolio?.id ?? null)

  // 当同一格有多个可读候选且尚未写入记录时，暂存学生点选的对比版本 ID
  const [pickedComparisonBySlot, setPickedComparisonBySlot] = useState<Partial<Record<Lesson4PanelSlot, string>>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [tabJumpNotice, setTabJumpNotice] = useState("")
  const [teacherReadyNotice, setTeacherReadyNotice] = useState("")
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!portfolio) return
    if (initializedPortfolioIdRef.current !== portfolio.id) {
      initializedPortfolioIdRef.current = portfolio.id
      setTab(resolveInitialLesson4CheckTab(portfolio, gateOptions))
    }
  }, [portfolio, gateOptions])

  if (!portfolio) return null
  const historyView = resolveLesson4Step4HistoryView(portfolio, gateOptions)

  if (isTeacherMode && portfolio.lesson4 === null) {
    return (
      <div className="min-w-0 max-w-full space-y-4">
        <Lesson4StepHeader
          step={4}
          title="四格连读与问题记录（Check 1）"
          lead="先把四格并排连读，再写下第一次检查记录。约 7 分钟。"
        />
        <Lesson4ComparisonDeck stepId={4} defaultCollapsed />
        <div className="rounded-xl border bg-card p-5 text-sm leading-relaxed text-muted-foreground shadow-sm">
          当前为教师空白演示视图。请先载入本课完整讲解样例，再看四格连读。可先展开上方教学对照，或点击顶部琥珀色横幅中的「载入本课完整讲解样例」。
        </div>
      </div>
    )
  }

  const lesson4 = portfolio.lesson4
  const frontSentences = getModule2Lesson3EffectiveNarrative(portfolio)
  const backSentences = getModule2Lesson4EffectiveSentences(portfolio)
  const gates = computeModule2Lesson4Gates(portfolio, gateOptions)
  const sourceId = portfolio.sourceSnapshot?.id ?? null

  const sentenceFor = (slot: typeof PANELS[number]["slot"]): string => {
    if (slot === "opening") return frontSentences.opening
    if (slot === "development") return frontSentences.development
    return backSentences[slot]
  }

  const turnGroups = lesson4SlotVersionGroups(portfolio, "turn", gateOptions)
  const endingGroups = lesson4SlotVersionGroups(portfolio, "ending", gateOptions)

  const turnSelected = turnGroups.readableIndexed.find(item => item.version.id === historyView.panelVersionIds.turn) ?? null
  const endingSelected = endingGroups.readableIndexed.find(item => item.version.id === historyView.panelVersionIds.ending) ?? null

  const turnChoiceRequired = lesson4ChoiceReviewRequired(portfolio, "turn", gateOptions)
  const turnChoiceValid = !turnChoiceRequired || isLesson4ChoiceReviewValid(
    portfolio,
    "turn",
    lesson4?.check1.versionChoiceReviews.turn ?? null,
    gateOptions,
  )
  const missingTurnChoice = turnChoiceRequired && !turnChoiceValid

  const endingChoiceRequired = lesson4ChoiceReviewRequired(portfolio, "ending", gateOptions)
  const endingChoiceValid = !endingChoiceRequired || isLesson4ChoiceReviewValid(
    portfolio,
    "ending",
    lesson4?.check1.versionChoiceReviews.ending ?? null,
    gateOptions,
  )
  const missingEndingChoice = endingChoiceRequired && !endingChoiceValid

  const check1TextValid = normalizeModule2Lesson3Text(lesson4?.check1.text ?? "") !== ""
  const blockReason = lesson4Step4BlockReason(portfolio, gateOptions)
  const canStudentFinish = blockReason === "" && lesson4 !== null

  // 与课时 3 Step4CheckConnection 完全一致：当 G3 已过且 Check 1 已填、仅差某格多版本对比时，主按钮保持可点以自动切到对应标签页引导
  const studentFinishDisabled = !lesson4 || !gates.step3 || !check1TextValid

  const switchTab = (nextTab: Lesson4CheckTabId, clearJumpNotice = true) => {
    setTab(nextTab)
    setError("")
    if (clearJumpNotice) setTabJumpNotice("")
  }

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = STEP4_TAB_ORDER.length - 1
    let nextIndex = index
    if (event.key === "ArrowRight") nextIndex = index === last ? 0 : index + 1
    else if (event.key === "ArrowLeft") nextIndex = index === 0 ? last : index - 1
    else if (event.key === "Home") nextIndex = 0
    else if (event.key === "End") nextIndex = last
    else return
    event.preventDefault()
    const nextTab = STEP4_TAB_ORDER[nextIndex]!
    switchTab(nextTab)
    document.getElementById(`m2-l4-step4-tab-${nextTab}`)?.focus()
  }

  const resolveSlotComparisonEntry = (
    slot: Lesson4PanelSlot,
    readableIndexed: readonly IndexedLesson4Version[],
    selected: IndexedLesson4Version | null,
  ): IndexedLesson4Version | null => {
    const candidates = readableIndexed.filter(item => item.version.id !== selected?.version.id)
    if (candidates.length === 0) return null

    const saved = lesson4?.check1.versionChoiceReviews[slot] ?? null
    if (saved && selected && saved.selectedVersionId === selected.version.id) {
      const matchedSaved = candidates.find(item => item.version.id === saved.comparisonVersionId)
      if (matchedSaved) return matchedSaved
    }

    const pickedId = pickedComparisonBySlot[slot]
    if (pickedId) {
      const matchedPicked = candidates.find(item => item.version.id === pickedId)
      if (matchedPicked) return matchedPicked
    }

    // 默认自动选中除当前选定版外最新的一版可读候选（2 版时零额外点击自动配对）
    return candidates[candidates.length - 1]!
  }

  const syncSlotVersionChoice = (
    slot: Lesson4PanelSlot,
    next: {
      comparisonVersionId: string
      adjustmentSummary: string
      choiceReason: string
    },
  ) => {
    if (historyView.check1ReadOnly) return
    setError("")
    setTabJumpNotice("")
    setTeacherReadyNotice("")
    const now = new Date().toISOString()
    updatePortfolio((current) => {
      const res = updateModule2Lesson4VersionChoiceReview(
        current,
        slot,
        next,
        now,
        gateOptions,
      )
      return res.ok ? res.portfolio : current
    })
  }

  const handleCheck1TextChange = (value: string) => {
    if (historyView.check1ReadOnly) return
    setError("")
    setTabJumpNotice("")
    setTeacherReadyNotice("")
    updatePortfolio((current) => {
      const res = setModule2Lesson4Check1Text(current, value)
      return res.ok ? res.portfolio : current
    })
  }

  const save = async () => {
    if (saving || historyView.check1ReadOnly) return
    setError("")
    setTabJumpNotice("")
    setTeacherReadyNotice("")

    // 教师模式：「演示完成」只更新教师内存态，绝不触碰学生数据库
    if (isTeacherMode) {
      setSaving(true)
      try {
        const now = new Date().toISOString()
        updatePortfolio((current) => {
          const curL4 = current.lesson4
          if (!curL4) return current
          const res = confirmModule2Lesson4Check1(
            current,
            {
              text: curL4.check1.text,
              turnChoice: lesson4ChoiceReviewRequired(current, "turn", gateOptions)
                ? curL4.check1.versionChoiceReviews.turn
                : null,
              endingChoice: lesson4ChoiceReviewRequired(current, "ending", gateOptions)
                ? curL4.check1.versionChoiceReviews.ending
                : null,
            },
            now,
            gateOptions,
          )
          return res.ok ? res.portfolio : current
        })
        setTeacherReadyNotice("课堂演示状态已就绪（仅留在当前页面内存中，未写入学生本机档案）。")
        setOpen(true)
      } finally {
        setSaving(false)
      }
      return
    }

    // 点击主按钮时若检测到某格多版本对比未填齐，直接切换到对应页签并给出清晰提示
    if (missingTurnChoice) {
      switchTab("turn", false)
      setTabJumpNotice("「第 3 格 · 转」有多个可用版本，请先补齐下方两句选择依据，再返回完成本课。")
      return
    }
    if (missingEndingChoice) {
      switchTab("ending", false)
      setTabJumpNotice("「第 4 格 · 合」有多个可用版本，请先补齐下方两句选择依据，再返回完成本课。")
      return
    }

    if (!canStudentFinish) return
    setSaving(true)
    try {
      const freshOptions = await probeLesson4CriticalAssetsOnce(portfolio, readReferenceAsset)

      let reason = ""
      const saved = await commitWhenSaved((current) => {
        const report = verifyLesson4CriticalAssetsOnce(current, freshOptions)
        if (!report.ok) {
          reason = report.issues.map(issue => issue.message).join(" ")
          return current
        }
        const currentL4 = current.lesson4
        if (!currentL4) {
          reason = "请先开始课时 4。"
          return current
        }
        const next = confirmModule2Lesson4Check1(
          current,
          {
            text: currentL4.check1.text,
            turnChoice: lesson4ChoiceReviewRequired(current, "turn", freshOptions)
              ? currentL4.check1.versionChoiceReviews.turn
              : null,
            endingChoice: lesson4ChoiceReviewRequired(current, "ending", freshOptions)
              ? currentL4.check1.versionChoiceReviews.ending
              : null,
          },
          new Date().toISOString(),
          freshOptions,
        )
        if (!next.ok) {
          reason = next.reason
          return current
        }
        return next.portfolio
      })

      if (reason) {
        setError(reason)
        return
      }
      if (!computeModule2Lesson4Gates(saved, freshOptions).completed) {
        setError("保存尚未真正完成，请检查图片与说明后重试。")
        return
      }
      setOpen(true)
    } catch {
      setError("刚才没能保存到这台电脑，你写下的连读说明还在，请点击重试。")
    } finally {
      setSaving(false)
    }
  }

  const renderSlotReviewTabPanel = (slot: Lesson4PanelSlot) => {
    const isTurn = slot === "turn"
    const slotTitle = isTurn ? "第 3 格 · 转" : "第 4 格 · 合"
    const nextTab: Lesson4CheckTabId = isTurn ? "ending" : "check1"
    const groups = isTurn ? turnGroups : endingGroups
    const selectedEntry = isTurn ? turnSelected : endingSelected
    const requiresChoice = isTurn ? turnChoiceRequired : endingChoiceRequired
    const validChoice = isTurn ? turnChoiceValid : endingChoiceValid
    const sceneDescription = lesson4?.panels[slot].sceneDescription ?? ""

    const damagedNotice = groups.damagedIndexed.length > 0 ? (
      <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 sm:text-sm">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <p className="leading-relaxed">
          检测到 {groups.damagedIndexed.length} 张同故事候选图片损坏，不计入需要对比的版本，也不能选为对比图。如需找回可导入之前保存的学习包或回工作台重新上传。
        </p>
      </div>
    ) : null

    // 情况 A：该格同源可读版本数 <= 1（一次生成即选定，免对比）
    if (!requiresChoice) {
      const versionTag = selectedEntry ? `v${selectedEntry.number}` : "v1"
      return (
        <div className="space-y-4">
          {damagedNotice}

          <div className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-3.5 py-3 text-xs leading-relaxed text-emerald-950 sm:text-sm">
            本格一次生成并选定 <span className="font-semibold">{versionTag}</span>，没有多版本试错，无需填写对比记录。（{LESSON4_SINGLE_VERSION_NOTE}）
          </div>

          <details className="rounded-lg border bg-muted/20 px-3 py-2">
            <summary className="cursor-pointer select-none text-xs font-medium text-foreground">
              查看本格画面描述与实际提示词（备查）
            </summary>
            <div className="mt-2.5 space-y-2.5 border-t pt-2.5">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">本课画面描述</p>
                <p className="whitespace-pre-wrap break-words rounded border bg-background p-2 text-xs leading-relaxed">
                  {sceneDescription.trim() || "（尚未填写）"}
                </p>
              </div>
              {renderLesson4ActualPromptDetail(
                selectedEntry,
                lesson4,
                `当前选定 ${versionTag} 的实际提示词`,
                portfolio,
                bundle,
                isTeacherMode && selectedEntry ? (classroomDrillMarks[selectedEntry.version.id] ?? null) : null,
              )}
            </div>
          </details>

          <div className="flex justify-end pt-1">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => switchTab(nextTab)}
            >
              下一项 →
            </Button>
          </div>
        </div>
      )
    }

    // 情况 B：该格同源可读版本数 >= 2（多版本必选记录，1:1 复刻课时 3 Step4CheckConnection）
    const candidateComparisons = groups.readableIndexed.filter(item => item.version.id !== selectedEntry?.version.id)
    const comparisonEntry = resolveSlotComparisonEntry(slot, groups.readableIndexed, selectedEntry)
    const savedChoice = lesson4?.check1.versionChoiceReviews[slot] ?? null
    const selectionChangedAfterSave = Boolean(
      savedChoice
      && selectedEntry
      && savedChoice.selectedVersionId !== selectedEntry.version.id,
    )

    const adjustmentValue = savedChoice?.adjustmentSummary ?? ""
    const reasonValue = savedChoice?.choiceReason ?? ""
    const selectedPreview = resolveVersionPreview(versionPreviews, selectedEntry?.version)
    const comparisonPreview = resolveVersionPreview(versionPreviews, comparisonEntry?.version)

    const selectedLabel = selectedEntry ? `v${selectedEntry.number}` : "当前版"
    const comparisonLabel = comparisonEntry ? `v${comparisonEntry.number}` : "对比版"

    return (
      <div className="space-y-3.5">
        {damagedNotice}

        {tabJumpNotice && (
          <p
            role="alert"
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium leading-relaxed text-amber-950"
          >
            {tabJumpNotice}
          </p>
        )}

        <p className="text-xs leading-relaxed text-muted-foreground">
          {LESSON4_MULTI_VERSION_NOTE}
        </p>

        {selectionChangedAfterSave && selectedEntry && comparisonEntry && !historyView.check1ReadOnly && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50/90 px-3 py-2 text-xs text-amber-950">
            <span>
              本格最终选定已更换为 <strong>{selectedLabel}</strong>，请核对或更新下方选择依据以重新绑定。
            </span>
            {adjustmentValue.trim() && reasonValue.trim() && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 border-amber-400 bg-background px-2.5 text-xs"
                onClick={() =>
                  syncSlotVersionChoice(slot, {
                    comparisonVersionId: comparisonEntry.version.id,
                    adjustmentSummary: adjustmentValue,
                    choiceReason: reasonValue,
                  })
                }
              >
                确认绑定 {selectedLabel}
              </Button>
            )}
          </div>
        )}

        {/* 选择对比哪一版：2 个版本时默认已配对另一张，>= 2 版均可点芯片显式切换 */}
        {candidateComparisons.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-medium text-muted-foreground">选择对比哪一版：</span>
            {candidateComparisons.map((candidate) => {
              const isPicked = comparisonEntry?.version.id === candidate.version.id
              return (
                <button
                  key={candidate.version.id}
                  type="button"
                  onClick={() => {
                    setPickedComparisonBySlot(prev => ({ ...prev, [slot]: candidate.version.id }))
                    if (selectedEntry) {
                      syncSlotVersionChoice(slot, {
                        comparisonVersionId: candidate.version.id,
                        adjustmentSummary: adjustmentValue,
                        choiceReason: reasonValue,
                      })
                    }
                  }}
                  className={
                    isPicked
                      ? "rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      : "rounded-md border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  }
                >
                  v{candidate.number}
                </button>
              )
            })}
          </div>
        )}

        {/* 对比版 vs 当前选定版 缩略图并排对照（左对比版、右当前选定版，与课时 3 100% 一致） */}
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col rounded-lg border bg-muted/15 p-2">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
              <span className="text-xs font-semibold text-muted-foreground">
                对比版 {comparisonLabel}
              </span>
              {comparisonEntry && (
                <span className="text-[11px] text-muted-foreground">
                  {(() => {
                    if (isTeacherMode && classroomDrillMarks[comparisonEntry.version.id]) {
                      return classroomDrillMarks[comparisonEntry.version.id]
                    }
                    if (isLesson4TeacherSamplePreloadedVersion(portfolio, comparisonEntry.version)) {
                      return getLesson4TeacherSampleVersionDisclosure(comparisonEntry.version.id, bundle)?.referenceBadgeText
                        ?? resolveLesson4AttachedBadgeText(comparisonEntry.version)
                    }
                    return resolveLesson4AttachedBadgeText(comparisonEntry.version)
                  })()}
                </span>
              )}
            </div>
            <Lesson3ZoomableImage
              status={comparisonPreview.status}
              url={comparisonPreview.url}
              alt={`${slotTitle}对比版 ${comparisonLabel}`}
              title={`${slotTitle} · 对比版 ${comparisonLabel}`}
              width={comparisonPreview.width}
              height={comparisonPreview.height}
              frameClassName="h-36 min-h-36 bg-background/80 object-contain p-1.5"
              imgClassName="max-h-32"
            />
          </div>

          <div className="flex min-w-0 flex-col rounded-lg border border-primary/40 bg-primary/[0.04] p-2">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
              <span className="text-xs font-semibold text-primary">
                当前选定 {selectedLabel}
              </span>
              {selectedEntry && (
                <span className="text-[11px] text-muted-foreground">
                  {(() => {
                    if (isTeacherMode && classroomDrillMarks[selectedEntry.version.id]) {
                      return classroomDrillMarks[selectedEntry.version.id]
                    }
                    if (isLesson4TeacherSamplePreloadedVersion(portfolio, selectedEntry.version)) {
                      return getLesson4TeacherSampleVersionDisclosure(selectedEntry.version.id, bundle)?.referenceBadgeText
                        ?? resolveLesson4AttachedBadgeText(selectedEntry.version)
                    }
                    return resolveLesson4AttachedBadgeText(selectedEntry.version)
                  })()}
                </span>
              )}
            </div>
            <Lesson3ZoomableImage
              status={selectedPreview.status}
              url={selectedPreview.url}
              alt={`${slotTitle}当前选定 ${selectedLabel}`}
              title={`${slotTitle} · 当前选定 ${selectedLabel}`}
              width={selectedPreview.width}
              height={selectedPreview.height}
              frameClassName="h-36 min-h-36 bg-background/90 object-contain p-1.5"
              imgClassName="max-h-32"
            />
          </div>
        </div>

        {/* 2 个必填短输入：实时写入 versionChoiceReviews[slot] */}
        <div className="space-y-3">
          <div className="space-y-1">
            <label
              htmlFor={`m2-l4-choice-adjust-${slot}`}
              className="block text-xs font-semibold sm:text-sm"
            >
              调整了什么提示词或附图条件？
            </label>
            <Textarea
              id={`m2-l4-choice-adjust-${slot}`}
              rows={2}
              maxLength={1000}
              disabled={!comparisonEntry || !selectedEntry || (!isTeacherMode && !lesson4)}
              placeholder="例：第二版额外附上了前格画面，并补充写清手电筒照亮字条的动作细节"
              value={adjustmentValue}
              onChange={(event) => {
                if (!comparisonEntry) return
                syncSlotVersionChoice(slot, {
                  comparisonVersionId: comparisonEntry.version.id,
                  adjustmentSummary: event.target.value,
                  choiceReason: reasonValue,
                })
              }}
              className="max-w-full whitespace-pre-wrap break-words text-xs sm:text-sm"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor={`m2-l4-choice-reason-${slot}`}
              className="block text-xs font-semibold sm:text-sm"
            >
              为什么最终选定 {selectedLabel}？
            </label>
            <Textarea
              id={`m2-l4-choice-reason-${slot}`}
              rows={2}
              maxLength={1000}
              disabled={!comparisonEntry || !selectedEntry || (!isTeacherMode && !lesson4)}
              placeholder={`例：${selectedLabel} 比 ${comparisonLabel} 完整露出了关键道具，角色外套与前两格更一致`}
              value={reasonValue}
              onChange={(event) => {
                if (!comparisonEntry) return
                syncSlotVersionChoice(slot, {
                  comparisonVersionId: comparisonEntry.version.id,
                  adjustmentSummary: adjustmentValue,
                  choiceReason: event.target.value,
                })
              }}
              className="max-w-full whitespace-pre-wrap break-words text-xs sm:text-sm"
            />
          </div>
        </div>

        <details className="rounded-lg border bg-muted/20 px-3 py-2">
          <summary className="cursor-pointer select-none text-xs font-medium text-foreground">
            查看本格画面描述与实际提示词（备查）
          </summary>
          <div className="mt-2.5 space-y-2.5 border-t pt-2.5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">本课画面描述</p>
              <p className="whitespace-pre-wrap break-words rounded border bg-background p-2 text-xs leading-relaxed">
                {sceneDescription.trim() || "（尚未填写）"}
              </p>
            </div>
            {renderLesson4ActualPromptDetail(
              selectedEntry,
              lesson4,
              `当前选定 ${selectedLabel} 的实际提示词`,
              portfolio,
              bundle,
              isTeacherMode && selectedEntry ? (classroomDrillMarks[selectedEntry.version.id] ?? null) : null,
            )}
            {comparisonEntry && renderLesson4ActualPromptDetail(
              comparisonEntry,
              lesson4,
              `对比版 ${comparisonLabel} 的实际提示词`,
              portfolio,
              bundle,
              isTeacherMode ? (classroomDrillMarks[comparisonEntry.version.id] ?? null) : null,
            )}
          </div>
        </details>

        <div className="flex justify-end pt-1">
          <Button
            type="button"
            size="sm"
            variant={validChoice ? "default" : "outline"}
            onClick={() => switchTab(nextTab)}
          >
            填好了，看下一项 →
          </Button>
        </div>
      </div>
    )
  }

  const folderTabs: readonly {
    id: Lesson4CheckTabId
    label: string
    badgeText: string
    badgeTone: "success" | "warning" | "pending"
  }[] = [
    {
      id: "turn",
      label: "第 3 格 · 转",
      badgeText: !turnChoiceRequired ? "免对比" : turnChoiceValid ? "已填好" : "必填对比",
      badgeTone: !turnChoiceRequired || turnChoiceValid ? "success" : "warning",
    },
    {
      id: "ending",
      label: "第 4 格 · 合",
      badgeText: !endingChoiceRequired ? "免对比" : endingChoiceValid ? "已填好" : "必填对比",
      badgeTone: !endingChoiceRequired || endingChoiceValid ? "success" : "warning",
    },
    {
      id: "check1",
      label: "四格连读 Check 1",
      badgeText: check1TextValid ? "已填好" : "待填写",
      badgeTone: check1TextValid ? "success" : "pending",
    },
  ]

  const check1TrimmedLength = (lesson4?.check1.text ?? "").trim().length
  const lesson3ForPrior = portfolio.lesson3

  return (
    <div className="min-w-0 max-w-full space-y-5">
      <Lesson4UpstreamDiffBanner portfolio={portfolio} gateOptions={gateOptions} currentStep={4} />

      <Lesson4StepHeader
        step={4}
        title="四格连读与问题记录（Check 1）"
        lead="先在上方把已选四格并排连读（默认藏起短句只看画面能不能读顺），再按文件夹标签核对转、合版本依据并写下第一次四格连读记录（Check 1）。约 7 分钟。"
      />

      {isTeacherMode && <Lesson4ComparisonDeck stepId={4} defaultCollapsed />}

      {/* 顶部四格连读画布卡：延续课时 3 并排看图卡外框、角标与画框样式，右侧提供「展开四句分镜 / 收起四句分镜」 */}
      <section
        aria-label="四格连读总览"
        className="min-w-0 space-y-3.5 rounded-xl border bg-card p-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold sm:text-base">
              四格并排连读
              {portfolio.sourceSnapshot?.storyTitle ? ` ·《${portfolio.sourceSnapshot.storyTitle}》` : ""}
            </h2>
            <p className="text-xs text-muted-foreground">{LESSON4_SENTENCE_TOGGLE_NOTE}</p>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={showSentences}
            className="h-8 gap-1.5 text-xs"
            onClick={() => setShowSentences(value => !value)}
          >
            {showSentences ? (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                收起四句分镜
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                展开四句分镜
              </>
            )}
          </Button>
        </div>

        {historyView.notice && (
          <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm leading-relaxed text-amber-950">
            {historyView.notice}
          </p>
        )}

        <div className={LESSON4_FOUR_GRID_CLASS} data-lesson4-four-grid="">
          {PANELS.map((panelMeta) => {
            const slot = panelMeta.slot
            const selectedId = historyView.panelVersionIds[slot]
            const scopedList = portfolio.imageVersions
              .filter(v => v.slot === slot && (sourceId === null || v.sourceSnapshotId === sourceId))
              .map((version, idx) => ({ version, number: idx + 1 }))
            const selectedEntry = selectedId
              ? scopedList.find(item => item.version.id === selectedId) ?? null
              : null
            const totalCount = slot === "turn"
              ? turnGroups.readableIndexed.length
              : slot === "ending"
                ? endingGroups.readableIndexed.length
                : scopedList.length
            const versionBadgeText = selectedEntry
              ? totalCount >= 2
                ? `v${selectedEntry.number} / 共 ${totalCount} 版`
                : `v${selectedEntry.number}`
              : ""
            const sampleDisclosure = selectedEntry && isLesson4TeacherSamplePreloadedVersion(portfolio, selectedEntry.version)
              ? getLesson4TeacherSampleVersionDisclosure(selectedEntry.version.id, bundle)
              : null
            const drillLabel = isTeacherMode && selectedEntry
              ? (classroomDrillMarks[selectedEntry.version.id] ?? null)
              : null
            const attachedBadgeText = drillLabel
              ?? (sampleDisclosure
                ? sampleDisclosure.referenceBadgeText
                : (selectedEntry
                    ? (slot === "turn" || slot === "ending"
                        ? resolveLesson4AttachedBadgeText(selectedEntry.version)
                        : resolveLesson3ReferenceBadgeText(selectedEntry.version, portfolio))
                    : ""))
            const altText = sampleDisclosure
              ? (bundle?.imagesById[sampleDisclosure.manifestAssetId]?.alt ?? `${panelMeta.label}当前选定画面`)
              : `${panelMeta.label}当前选定画面`
            const preview = resolveVersionPreview(versionPreviews, selectedEntry?.version)
            const sentence = sentenceFor(slot)

            return (
              <article key={slot} className="flex min-w-0 flex-col">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
                  <h3 className="text-sm font-bold sm:text-base">{panelMeta.label}</h3>
                  <div className="flex flex-wrap items-center gap-1">
                    {selectedEntry ? (
                      <>
                        <Badge variant="secondary" className="px-2 py-0 text-[11px]">
                          {versionBadgeText}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={
                            drillLabel || sampleDisclosure?.inputsStatus === "unretained"
                              ? "border-amber-400 bg-amber-50 px-2 py-0 text-[11px] font-medium text-amber-950"
                              : "px-2 py-0 text-[11px]"
                          }
                        >
                          {attachedBadgeText}
                        </Badge>
                      </>
                    ) : (
                      <Badge variant="warning" className="px-2 py-0 text-[11px]">
                        尚未选定图片
                      </Badge>
                    )}
                  </div>
                </div>

                <Lesson3ZoomableImage
                  status={preview.status}
                  url={preview.url}
                  alt={altText}
                  title={`${panelMeta.label}${selectedEntry ? ` · v${selectedEntry.number}` : ""}`}
                  caption={showSentences ? sentence : undefined}
                  width={preview.width}
                  height={preview.height}
                  frameClassName="h-56 min-h-56 bg-muted/20 object-contain sm:h-60"
                  imgClassName="max-h-48 sm:max-h-52"
                />

                {showSentences && (
                  <p className="mt-2.5 whitespace-pre-wrap break-words text-xs font-medium leading-relaxed text-foreground sm:text-sm">
                    {sentence.trim() || "（尚未填写分镜句）"}
                  </p>
                )}
              </article>
            )
          })}
        </div>
      </section>

      {/* 三页签文件夹逐项检查卡（1:1 复刻课时 3 Step4CheckConnection 文件夹分段栏） */}
      <section aria-label="分格版本依据与四格连读检查" className="min-w-0">
        <div
          role="tablist"
          aria-label="第 4 关逐项检查文件夹"
          className="grid min-w-0 grid-cols-3 items-end gap-1 px-1"
        >
          {folderTabs.map((folderTab, index) => {
            const selected = tab === folderTab.id
            return (
              <button
                key={folderTab.id}
                type="button"
                role="tab"
                id={`m2-l4-step4-tab-${folderTab.id}`}
                aria-selected={selected}
                aria-controls="m2-l4-step4-folder-panel"
                tabIndex={selected ? 0 : -1}
                onClick={() => switchTab(folderTab.id)}
                onKeyDown={event => handleTabKeyDown(event, index)}
                className={
                  selected
                    ? "relative z-10 -mb-px flex min-w-0 flex-col items-center justify-center gap-1 rounded-t-xl border border-b-transparent bg-card px-2 py-2 text-center text-xs font-semibold text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3"
                    : "relative z-0 -mb-px mt-1 flex min-w-0 flex-col items-center justify-center gap-1 rounded-t-xl border bg-muted/45 px-2 py-1.5 text-center text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3"
                }
              >
                <span className="max-w-full truncate">{folderTab.label}</span>
                <span
                  className={
                    folderTab.badgeTone === "success"
                      ? "inline-flex items-center rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-emerald-800"
                      : folderTab.badgeTone === "warning"
                        ? "inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-amber-900"
                        : "inline-flex items-center rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-semibold leading-none text-secondary-foreground"
                  }
                >
                  {folderTab.badgeText}
                </span>
              </button>
            )
          })}
        </div>

        <div
          role="tabpanel"
          id="m2-l4-step4-folder-panel"
          aria-labelledby={`m2-l4-step4-tab-${tab}`}
          className="min-w-0 rounded-b-xl rounded-tr-xl border bg-card p-4 shadow-sm"
        >
          {tab === "turn" && renderSlotReviewTabPanel("turn")}
          {tab === "ending" && renderSlotReviewTabPanel("ending")}

          {tab === "check1" && (
            <div className="space-y-4">
              <div aria-label="四格连读观察引导" className="rounded-lg border bg-primary/[0.04] p-3">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-primary sm:text-sm">
                  <Eye className="h-4 w-4 shrink-0" />
                  并排观察这 4 点，再写下方说明
                </h3>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-foreground">
                  {LESSON4_CHECK1_OBSERVATION_CLUES.map(clue => (
                    <li key={clue}>{clue}</li>
                  ))}
                </ol>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="m2-l4-check1-textarea" className="block text-sm font-semibold sm:text-base">
                    第一次四格连读综合说明（Check 1）
                  </label>
                  <Badge variant={check1TextValid ? "success" : "outline"} className="text-[11px]">
                    {check1TextValid ? `已填写 · ${check1TrimmedLength} 字` : "待填写"}
                  </Badge>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {LESSON4_CHECK1_HINT}
                </p>
                <Textarea
                  id="m2-l4-check1-textarea"
                  rows={5}
                  maxLength={2000}
                  disabled={!isTeacherMode && !lesson4}
                  placeholder="例如：第 3 格到第 4 格光线变亮很自然，但第 4 格桌上的字条偏小，下节课想放大字条特写；或写：暂未发现明显问题，从第 3 格捡起字条到第 4 格夹进笔记本动作连贯、外套颜色一致。"
                  value={lesson4?.check1.text ?? ""}
                  readOnly={historyView.check1ReadOnly}
                  onChange={event => handleCheck1TextChange(event.target.value)}
                  className="max-w-full whitespace-pre-wrap break-words text-xs sm:text-sm"
                />
              </div>

              {(missingTurnChoice || missingEndingChoice) && (
                <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50/90 p-3 text-xs text-amber-950">
                  {missingTurnChoice && (
                    <button
                      type="button"
                      onClick={() => switchTab("turn")}
                      className="flex w-full items-center justify-between gap-2 text-left font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="inline-flex items-start gap-1.5">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                        <span>『第 3 格·转』上传了多个版本，请先切到对应标签页补齐两句选择依据</span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </button>
                  )}
                  {missingEndingChoice && (
                    <button
                      type="button"
                      onClick={() => switchTab("ending")}
                      className="flex w-full items-center justify-between gap-2 text-left font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="inline-flex items-start gap-1.5">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                        <span>『第 4 格·合』上传了多个版本，请先切到对应标签页补齐两句选择依据</span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </button>
                  )}
                </div>
              )}

              <details className="rounded-lg border bg-muted/20 px-3 py-2">
                <summary className="cursor-pointer select-none text-xs font-medium text-foreground">
                  回看前两格（起、承）的分镜与课时 3 衔接记录（备查）
                </summary>
                <div className="mt-2.5 space-y-2.5 border-t pt-2.5 text-xs">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded border bg-background p-2 leading-relaxed">
                      <p className="font-semibold text-muted-foreground">第 1 格 · 起</p>
                      <p className="mt-0.5 whitespace-pre-wrap break-words text-foreground">
                        {frontSentences.opening || "（未留存）"}
                      </p>
                    </div>
                    <div className="rounded border bg-background p-2 leading-relaxed">
                      <p className="font-semibold text-muted-foreground">第 2 格 · 承</p>
                      <p className="mt-0.5 whitespace-pre-wrap break-words text-foreground">
                        {frontSentences.development || "（未留存）"}
                      </p>
                    </div>
                  </div>
                  <div className="rounded border bg-background p-2 leading-relaxed">
                    <p className="font-semibold text-muted-foreground">课时 3 两格衔接自检结论</p>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-foreground">
                      {lesson3ForPrior?.connectionReview.text.trim() || "（课时 3 未留存衔接说明）"}
                    </p>
                  </div>
                  {(() => {
                    const openId = historyView.panelVersionIds.opening
                    const openVer = openId
                      ? portfolio.imageVersions.find(v => v.id === openId) ?? null
                      : null
                    const openCheck = openVer && lesson3ForPrior
                      ? verifyModule2Lesson3VersionPrompt(openVer, lesson3ForPrior)
                      : null
                    if (!openCheck?.verified) return null
                    return (
                      <p className="text-[11px] text-muted-foreground">
                        前两格记录已核对就绪，可对照上方四格画面检查整体连贯性。
                      </p>
                    )
                  })()}
                </div>
              </details>

              {teacherReadyNotice && (
                <p role="status" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950">
                  {teacherReadyNotice}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 底部提交与关卡导航栏：左侧「返回第 3 关」，右侧禁用提示 + 已完成时的「查看本课小结」+ 主按钮「保存并完成本课」 */}
      <div className="mt-6 flex max-w-full flex-wrap items-center justify-between gap-2.5">
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onClick={() => navigate("/module/2/lesson/4/step/3")}
          className="h-auto max-w-full shrink-0 whitespace-normal"
        >
          <ArrowLeft className="mr-1.5 h-4 w-4 shrink-0" />
          返回第 3 关
        </Button>

        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2.5">
          {!isTeacherMode && studentFinishDisabled && blockReason && (
            <p className="min-w-0 break-words text-right text-xs text-muted-foreground sm:text-sm">
              {blockReason}
            </p>
          )}
          {error && (
            <p role="alert" className="min-w-0 break-words text-right text-xs text-red-600 sm:text-sm">
              {error}
            </p>
          )}
          {gates.completed && (
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={() => setOpen(true)}
              className="h-auto max-w-full shrink-0 whitespace-normal"
            >
              查看本课小结
            </Button>
          )}
          {!historyView.check1ReadOnly && (
          <Button
            type="button"
            disabled={saving || (!isTeacherMode && studentFinishDisabled)}
            onClick={() => void save()}
            className="h-auto max-w-full shrink-0 whitespace-normal"
          >
            {saving ? (
              <>
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                {isTeacherMode ? "正在更新演示…" : "正在保存…"}
              </>
            ) : (
              <>
                <CheckCircle2 className="mr-1.5 h-4 w-4 shrink-0" />
                {isTeacherMode ? "演示完成" : LESSON4_SAVE_LABEL}
              </>
            )}
          </Button>
          )}
        </div>
      </div>

      <Lesson4CompletePanel
        open={open}
        onOpenChange={setOpen}
        snapshotSlot={(
          <Lesson4StageSnapshotButton
            mode={isTeacherMode ? "teacher" : "student"}
            enabled={isTeacherMode || gates.completed}
          />
        )}
      />
    </div>
  )
}
