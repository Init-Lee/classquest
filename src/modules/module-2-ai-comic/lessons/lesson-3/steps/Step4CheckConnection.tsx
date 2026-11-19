/**
 * 文件说明：模块 2 课时 3 第 4 关「检查前后衔接」页面组件（预计 7 分钟）。
 * 职责：采用桌面端左右双栏（左栏纯净「起 + 承」双图并排对看卡，右栏三页签文件夹逐项检查卡；窄屏自动单列上下堆叠无横向溢出）。左栏等高展示选定两图（object-fit: contain + 点击放大灯箱），顶部显示格名、版本号/总版数与附图徽章，图下仅留一句精炼分镜句；右栏通过「第 1 格 · 起」「第 2 格 · 承」「前后衔接总检」三个文件夹页签逐项完成多版本选择依据（单版免对比，多版缩略图直观对比 + 两句必填实时写入）与前后衔接检查说明，底部折叠备查画面描述与实际提示词（教师样例下如实区分 generation-log 制作记录与课堂模板），教师模式下支持默认折叠回看 C3 对照与内存「演示完成」，学生模式下支持 commitWhenSaved 落盘完成弹窗。
 * 更新触发：当第 4 关双栏布局、三页签文件夹结构、智能初始页签规则、按格多版本对比交互、教师样例制作记录展示、学生 commitWhenSaved 完成发布、教师「演示完成」或完成弹窗阶段快照按钮的启用规则调整时，需要同步更新本文件与回归测试。
 */

import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { AlertTriangle, ArrowRight, CheckCircle2, Eye, Loader2 } from "lucide-react"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  computeModule2Lesson3Gates,
  doesModule2Lesson3SlotRequireVersionChoiceReview,
  getModule2Lesson3EffectiveNarrative,
  isModule2Lesson3SlotVersionChoiceReviewValid,
  normalizeModule2Lesson3Text,
  verifyModule2Lesson3VersionPrompt,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  confirmModule2Lesson3Connection,
  setModule2Lesson3ConnectionText,
  updateModule2Lesson3VersionChoiceReview,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import type {
  ImageVersion,
  Lesson3PanelSlot,
  Module2Lesson3State,
  Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { Lesson3StageSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/Lesson3StageSnapshotButton"
import {
  LESSON3_STEP4_OBSERVATION_POINTS,
  LESSON3_STEP4_REFLECTION_TEMPLATE_HINT,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/copy"
import {
  lesson3Step4BlockReason,
  resolveInitialStep4Tab,
  resolveLesson3ReferenceBadgeText,
  type Lesson3Step4FolderTabId,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/guards"
import {
  useLesson3Assets,
  verifyLesson3CriticalAssetsOnce,
  type Lesson3VersionPreviewEntry,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-asset-check"
import { Lesson3CompletePanel } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3CompletePanel"
import { Lesson3ComparisonDeck } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ComparisonDeck"
import { Lesson3StepHeader } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/lesson3-chrome"
import { Lesson3KnowledgePanel } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3KnowledgePanel"
import { Lesson3UpstreamDiffBanner } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3UpstreamDiffBanner"
import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"
import { useLesson3TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-teacher-sample-context"
import {
  getLesson3TeacherSampleVersionDisclosure,
  isLesson3TeacherSamplePreloadedVersion,
  type GuanDengLesson3SampleBundle,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/teacher-sample"

const STEP4_TAB_ORDER: readonly Lesson3Step4FolderTabId[] = ["opening", "development", "connection"]

interface IndexedSlotVersion {
  version: ImageVersion
  number: number
}

function getSlotIndexedVersions(
  versions: readonly ImageVersion[],
  slot: Lesson3PanelSlot,
): IndexedSlotVersion[] {
  return versions
    .filter(version => version.slot === slot)
    .map((version, index) => ({ version, number: index + 1 }))
}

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

function renderActualPromptDetail(
  entry: IndexedSlotVersion | null,
  lesson3: Module2Lesson3State | null,
  heading: string,
  portfolio: Module2Portfolio,
  bundle: GuanDengLesson3SampleBundle | null,
) {
  if (!entry) return null
  if (isLesson3TeacherSamplePreloadedVersion(portfolio, entry.version)) {
    const disclosure = getLesson3TeacherSampleVersionDisclosure(entry.version.id, bundle)
    if (disclosure) {
      return (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">
            {heading}（素材真实制作记录 · 来自 generation-log.json，非中文课堂示范模板）
          </p>
          <pre className="whitespace-pre-wrap break-words rounded border bg-background p-2 font-sans text-xs leading-relaxed">
            {disclosure.actualPromptDisplay}
          </pre>
          <p className="text-[11px] leading-relaxed text-amber-900">
            制作来源说明：{disclosure.historicalNote}
          </p>
        </div>
      )
    }
  }
  const verification = lesson3 ? verifyModule2Lesson3VersionPrompt(entry.version, lesson3) : null
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{heading}</p>
      {verification?.verified ? (
        <>
          {verification.kind !== "lesson3-upload" && (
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

export default function Step4CheckConnection() {
  const {
    portfolio,
    isTeacherMode,
    updatePortfolio,
    commitWhenSaved,
    readReferenceAsset,
  } = useModule2State()
  const { gateOptions, versionPreviews } = useLesson3Assets()
  const { bundle } = useLesson3TeacherSample()

  const [activeTab, setActiveTab] = useState<Lesson3Step4FolderTabId>(() => resolveInitialStep4Tab(portfolio))
  const initializedPortfolioIdRef = useRef<string | null>(portfolio?.id ?? null)

  // 当同一格有 >= 3 个版本且尚未写入记录时，暂存学生点选的对比版本 ID
  const [pickedComparisonBySlot, setPickedComparisonBySlot] = useState<Partial<Record<Lesson3PanelSlot, string>>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [tabJumpNotice, setTabJumpNotice] = useState("")
  const [teacherReadyNotice, setTeacherReadyNotice] = useState("")
  const [completeOpen, setCompleteOpen] = useState(false)

  useEffect(() => {
    if (!portfolio) return
    if (initializedPortfolioIdRef.current !== portfolio.id) {
      initializedPortfolioIdRef.current = portfolio.id
      setActiveTab(resolveInitialStep4Tab(portfolio))
    }
  }, [portfolio])

  if (!portfolio) return null

  const lesson3 = portfolio.lesson3
  const effectiveNarrative = getModule2Lesson3EffectiveNarrative(portfolio)
  const gates = computeModule2Lesson3Gates(portfolio, gateOptions)

  const openingVersions = getSlotIndexedVersions(portfolio.imageVersions, "opening")
  const developmentVersions = getSlotIndexedVersions(portfolio.imageVersions, "development")

  const openingSelected = openingVersions.find(item => item.version.id === portfolio.selectedVersions.opening) ?? null
  const developmentSelected = developmentVersions.find(item => item.version.id === portfolio.selectedVersions.development) ?? null

  const requireOpeningChoice = doesModule2Lesson3SlotRequireVersionChoiceReview(portfolio, "opening")
  const validOpeningChoice = isModule2Lesson3SlotVersionChoiceReviewValid(portfolio, "opening")
  const missingOpeningChoice = requireOpeningChoice && !validOpeningChoice

  const requireDevelopmentChoice = doesModule2Lesson3SlotRequireVersionChoiceReview(portfolio, "development")
  const validDevelopmentChoice = isModule2Lesson3SlotVersionChoiceReviewValid(portfolio, "development")
  const missingDevelopmentChoice = requireDevelopmentChoice && !validDevelopmentChoice

  const connectionTextFilled = normalizeModule2Lesson3Text(lesson3?.connectionReview.text ?? "") !== ""
  const blockReason = lesson3Step4BlockReason(portfolio, gateOptions)
  const canStudentFinish = blockReason === "" && lesson3 !== null

  // 当 G3 已过且衔接说明已填、仅差某格多版本对比时，主按钮保持可点击以触发自动切页签引导
  const studentFinishDisabled = !lesson3 || !gates.step3 || !connectionTextFilled

  const slotsPair: readonly {
    slot: Lesson3PanelSlot
    title: string
    versions: readonly IndexedSlotVersion[]
    selected: IndexedSlotVersion | null
  }[] = [
    {
      slot: "opening",
      title: "第 1 格 · 起",
      versions: openingVersions,
      selected: openingSelected,
    },
    {
      slot: "development",
      title: "第 2 格 · 承",
      versions: developmentVersions,
      selected: developmentSelected,
    },
  ]

  const switchTab = (nextTab: Lesson3Step4FolderTabId, clearJumpNotice = true) => {
    setActiveTab(nextTab)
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
    document.getElementById(`m2-l3-step4-tab-${nextTab}`)?.focus()
  }

  const resolveSlotComparisonEntry = (
    slot: Lesson3PanelSlot,
    versions: readonly IndexedSlotVersion[],
    selected: IndexedSlotVersion | null,
  ): IndexedSlotVersion | null => {
    const candidates = versions.filter(item => item.version.id !== selected?.version.id)
    if (candidates.length === 0) return null

    const saved = lesson3?.connectionReview.versionChoiceReviews[slot] ?? null
    if (saved && selected && saved.selectedVersionId === selected.version.id) {
      const matchedSaved = candidates.find(item => item.version.id === saved.comparisonVersionId)
      if (matchedSaved) return matchedSaved
    }

    const pickedId = pickedComparisonBySlot[slot]
    if (pickedId) {
      const matchedPicked = candidates.find(item => item.version.id === pickedId)
      if (matchedPicked) return matchedPicked
    }

    // 默认自动选中除当前选定版外最新的一版（2 个版本时即未选定的另一张）
    return candidates[candidates.length - 1]!
  }

  const syncSlotVersionChoice = (
    slot: Lesson3PanelSlot,
    next: {
      comparisonVersionId: string
      adjustmentSummary: string
      choiceReason: string
    },
  ) => {
    setError("")
    setTabJumpNotice("")
    setTeacherReadyNotice("")
    const now = new Date().toISOString()
    updatePortfolio((current) => {
      const res = updateModule2Lesson3VersionChoiceReview(
        current,
        slot,
        {
          comparisonVersionId: next.comparisonVersionId,
          selectedVersionId: current.selectedVersions[slot],
          adjustmentSummary: next.adjustmentSummary,
          choiceReason: next.choiceReason,
        },
        now,
        gateOptions,
      )
      return res.ok ? res.portfolio : current
    })
  }

  const handleReflectionChange = (value: string) => {
    setError("")
    setTabJumpNotice("")
    setTeacherReadyNotice("")
    updatePortfolio((current) => {
      const res = setModule2Lesson3ConnectionText(current, value, gateOptions)
      return res.ok ? res.portfolio : current
    })
  }

  const handleFinish = async () => {
    if (busy) return
    setError("")
    setTabJumpNotice("")
    setTeacherReadyNotice("")

    // 教师模式：「演示完成」只更新教师内存态，绝不触碰学生数据库，也不假报学生本机已保存。
    if (isTeacherMode) {
      setBusy(true)
      try {
        const now = new Date().toISOString()
        updatePortfolio((current) => {
          if (!current.lesson3) return current
          const res = confirmModule2Lesson3Connection(current, now)
          return res.ok ? res.portfolio : current
        })
        setTeacherReadyNotice("讲解样例已就绪（仅保存在当前页面内存中，未写入学生本机档案）。")
        setCompleteOpen(true)
      } finally {
        setBusy(false)
      }
      return
    }

    // 点击主按钮时若检测到某格多版本对比未填齐，直接切换到对应页签并给出清晰提示
    if (missingOpeningChoice) {
      switchTab("opening", false)
      setTabJumpNotice("「第 1 格 · 起」上传了多个版本，请先补齐下方两句选择依据，再返回完成本课。")
      return
    }
    if (missingDevelopmentChoice) {
      switchTab("development", false)
      setTabJumpNotice("「第 2 格 · 承」上传了多个版本，请先补齐下方两句选择依据，再返回完成本课。")
      return
    }

    if (!canStudentFinish) return
    setBusy(true)
    try {
      const freshOptions = await verifyLesson3CriticalAssetsOnce(portfolio, readReferenceAsset)
      const now = new Date().toISOString()
      const preview = confirmModule2Lesson3Connection(portfolio, now, freshOptions)
      if (!preview.ok) {
        setError(preview.reason)
        return
      }

      const saved = await commitWhenSaved((current) => {
        const res = confirmModule2Lesson3Connection(current, now, freshOptions)
        return res.ok ? res.portfolio : current
      })

      if (!computeModule2Lesson3Gates(saved, freshOptions).completed) {
        setError("保存尚未真正完成，请检查图片与说明后重试。")
        return
      }
      setCompleteOpen(true)
    } catch {
      setError("刚才没能保存到这台电脑，你写下的衔接说明还在，请点击重试。")
    } finally {
      setBusy(false)
    }
  }

  const renderSlotReviewTabPanel = (slot: Lesson3PanelSlot) => {
    const isOpening = slot === "opening"
    const slotTitle = isOpening ? "第 1 格 · 起" : "第 2 格 · 承"
    const nextTab: Lesson3Step4FolderTabId = isOpening ? "development" : "connection"
    const versions = isOpening ? openingVersions : developmentVersions
    const selectedEntry = isOpening ? openingSelected : developmentSelected
    const requiresChoice = isOpening ? requireOpeningChoice : requireDevelopmentChoice
    const sceneDescription = lesson3?.panels[slot].sceneDescription ?? ""

    // 情况 A：该格版本数 <= 1（一次生成即选定，免对比）
    if (!requiresChoice) {
      const versionTag = selectedEntry ? `v${selectedEntry.number}` : "v1"
      return (
        <div className="space-y-4">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-3.5 py-3 text-xs leading-relaxed text-emerald-950 sm:text-sm">
            本格一次生成并选定 <span className="font-semibold">{versionTag}</span>，没有多版本试错，无需填写对比记录。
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
              {renderActualPromptDetail(
                selectedEntry,
                lesson3,
                `当前选定 ${versionTag} 的实际提示词`,
                portfolio,
                bundle,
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

    // 情况 B：该格版本数 >= 2（多版本必选记录）
    const candidateComparisons = versions.filter(item => item.version.id !== selectedEntry?.version.id)
    const comparisonEntry = resolveSlotComparisonEntry(slot, versions, selectedEntry)
    const savedChoice = lesson3?.connectionReview.versionChoiceReviews[slot] ?? null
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
        {tabJumpNotice && (
          <p
            role="alert"
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium leading-relaxed text-amber-950"
          >
            {tabJumpNotice}
          </p>
        )}

        {selectionChangedAfterSave && selectedEntry && comparisonEntry && (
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

        {/* >= 3 个版本时显示紧凑芯片供切换对比版本；2 个版本时自动配对零额外点击 */}
        {versions.length >= 3 && candidateComparisons.length > 0 && (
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

        {/* 对比版 vs 当前选定版 缩略图并排对照 */}
        <div className="grid min-w-0 grid-cols-2 gap-3">
          <div className="flex min-w-0 flex-col rounded-lg border bg-muted/15 p-2">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
              <span className="text-xs font-semibold text-muted-foreground">
                对比版 {comparisonLabel}
              </span>
              {comparisonEntry && (
                <span className="text-[11px] text-muted-foreground">
                  {resolveLesson3ReferenceBadgeText(comparisonEntry.version, portfolio)}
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
              frameClassName="h-32 min-h-32 bg-background/80 p-1.5"
              imgClassName="max-h-28"
            />
          </div>

          <div className="flex min-w-0 flex-col rounded-lg border border-primary/40 bg-primary/[0.04] p-2">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
              <span className="text-xs font-semibold text-primary">
                当前选定 {selectedLabel}
              </span>
              {selectedEntry && (
                <span className="text-[11px] text-muted-foreground">
                  {resolveLesson3ReferenceBadgeText(selectedEntry.version, portfolio)}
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
              frameClassName="h-32 min-h-32 bg-background/90 p-1.5"
              imgClassName="max-h-28"
            />
          </div>
        </div>

        {/* 2 个必填短输入：实时写入 versionChoiceReviews[slot] */}
        <div className="space-y-3">
          <div className="space-y-1">
            <label
              htmlFor={`m2-l3-choice-adjust-${slot}`}
              className="block text-xs font-semibold sm:text-sm"
            >
              调整了什么提示词或附图条件？
            </label>
            <Textarea
              id={`m2-l3-choice-adjust-${slot}`}
              rows={2}
              maxLength={1000}
              disabled={!comparisonEntry || !selectedEntry || (!isTeacherMode && !lesson3)}
              placeholder="例：补充写清枕头上的白光；或重新生成微调构图"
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
              htmlFor={`m2-l3-choice-reason-${slot}`}
              className="block text-xs font-semibold sm:text-sm"
            >
              为什么最终选定 {selectedLabel}？
            </label>
            <Textarea
              id={`m2-l3-choice-reason-${slot}`}
              rows={2}
              maxLength={1000}
              disabled={!comparisonEntry || !selectedEntry || (!isTeacherMode && !lesson3)}
              placeholder={`例：${selectedLabel} 比 ${comparisonLabel} 完整露出了枕头亮斑，角色特征也更稳`}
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
            {renderActualPromptDetail(
              selectedEntry,
              lesson3,
              `当前选定 ${selectedLabel} 的实际提示词`,
              portfolio,
              bundle,
            )}
            {comparisonEntry && renderActualPromptDetail(
              comparisonEntry,
              lesson3,
              `对比版 ${comparisonLabel} 的实际提示词`,
              portfolio,
              bundle,
            )}
          </div>
        </details>

        <div className="flex justify-end pt-1">
          <Button
            type="button"
            size="sm"
            variant={isOpening ? (validOpeningChoice ? "default" : "outline") : (validDevelopmentChoice ? "default" : "outline")}
            onClick={() => switchTab(nextTab)}
          >
            填好了，看下一项 →
          </Button>
        </div>
      </div>
    )
  }

  const folderTabs: readonly {
    id: Lesson3Step4FolderTabId
    label: string
    badgeText: string
    badgeTone: "success" | "warning" | "pending"
  }[] = [
    {
      id: "opening",
      label: "第 1 格 · 起",
      badgeText: !requireOpeningChoice ? "免对比" : validOpeningChoice ? "已填好" : "必填对比",
      badgeTone: !requireOpeningChoice || validOpeningChoice ? "success" : "warning",
    },
    {
      id: "development",
      label: "第 2 格 · 承",
      badgeText: !requireDevelopmentChoice ? "免对比" : validDevelopmentChoice ? "已填好" : "必填对比",
      badgeTone: !requireDevelopmentChoice || validDevelopmentChoice ? "success" : "warning",
    },
    {
      id: "connection",
      label: "前后衔接总检",
      badgeText: connectionTextFilled ? "已填好" : "待填写",
      badgeTone: connectionTextFilled ? "success" : "pending",
    },
  ]

  return (
    <div className="min-w-0 max-w-full space-y-5">
      <Lesson3KnowledgePanel stepId={4} />
      <Lesson3UpstreamDiffBanner portfolio={portfolio} gateOptions={gateOptions} currentStep={4} />

      <Lesson3StepHeader
        step={4}
        title="检查前后衔接"
        lead="左栏并排对看选定的“起”和“承”两幅画面，右栏按文件夹标签核对版本依据并写下衔接说明。约 7 分钟。"
      />

      {isTeacherMode && <Lesson3ComparisonDeck stepId={4} defaultCollapsed />}

      {/* 主体左右双栏：桌面 lg:grid-cols-12（左 7 右 5），窄屏 390px 自动上下堆叠无横向溢出 */}
      <div className="grid min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* 左栏：纯净「起 + 承」双图并排对看卡 */}
        <section
          aria-label="起与承两格并排对照"
          className="min-w-0 rounded-xl border bg-card p-4 shadow-sm lg:col-span-7"
        >
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            {slotsPair.map(({ slot, title, versions, selected }) => {
              const sentence = effectiveNarrative[slot]
              const preview = resolveVersionPreview(versionPreviews, selected?.version)
              const totalCount = versions.length
              const versionBadgeText = selected
                ? totalCount >= 2
                  ? `v${selected.number} / 共 ${totalCount} 版`
                  : `v${selected.number}`
                : ""
              const sampleDisclosure = selected && isLesson3TeacherSamplePreloadedVersion(portfolio, selected.version)
                ? getLesson3TeacherSampleVersionDisclosure(selected.version.id, bundle)
                : null
              const badgeText = sampleDisclosure
                ? sampleDisclosure.referenceBadgeText
                : (selected ? resolveLesson3ReferenceBadgeText(selected.version, portfolio) : "")
              const altText = sampleDisclosure
                ? (bundle?.imagesById[sampleDisclosure.manifestAssetId]?.alt ?? `${title}当前选定画面`)
                : `${title}当前选定画面`

              return (
                <article key={slot} className="flex min-w-0 flex-col">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
                    <h2 className="text-sm font-bold sm:text-base">{title}</h2>
                    <div className="flex flex-wrap items-center gap-1">
                      {selected ? (
                        <>
                          <Badge variant="secondary" className="px-2 py-0 text-[11px]">
                            {versionBadgeText}
                          </Badge>
                          <Badge variant="outline" className="px-2 py-0 text-[11px]">
                            {badgeText}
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
                    title={`${title}${selected ? ` · v${selected.number}` : ""}`}
                    caption={sentence}
                    width={preview.width}
                    height={preview.height}
                    frameClassName="h-64 min-h-64 bg-muted/20 sm:h-72"
                    imgClassName="max-h-56 sm:max-h-64"
                  />

                  <p className="mt-2.5 whitespace-pre-wrap break-words text-xs font-medium leading-relaxed text-foreground sm:text-sm">
                    {sentence.trim() || "（尚未填写分镜句）"}
                  </p>
                </article>
              )
            })}
          </div>
        </section>

        {/* 右栏：三页签文件夹逐项检查卡 */}
        <section
          aria-label="分格版本依据与前后衔接检查"
          className="min-w-0 lg:col-span-5"
        >
          {/* 文件夹标签栏 */}
          <div
            role="tablist"
            aria-label="第 4 关逐项检查文件夹"
            className="grid min-w-0 grid-cols-3 items-end gap-1 px-1"
          >
            {folderTabs.map((tab, index) => {
              const selected = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`m2-l3-step4-tab-${tab.id}`}
                  aria-selected={selected}
                  aria-controls="m2-l3-step4-folder-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => switchTab(tab.id)}
                  onKeyDown={event => handleTabKeyDown(event, index)}
                  className={
                    selected
                      ? "relative z-10 -mb-px flex min-w-0 flex-col items-center justify-center gap-1 rounded-t-xl border border-b-transparent bg-card px-2 py-2 text-center text-xs font-semibold text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3"
                      : "relative z-0 -mb-px mt-1 flex min-w-0 flex-col items-center justify-center gap-1 rounded-t-xl border bg-muted/45 px-2 py-1.5 text-center text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3"
                  }
                >
                  <span className="max-w-full truncate">{tab.label}</span>
                  <span
                    className={
                      tab.badgeTone === "success"
                        ? "inline-flex items-center rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-emerald-800"
                        : tab.badgeTone === "warning"
                          ? "inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-amber-900"
                          : "inline-flex items-center rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-semibold leading-none text-secondary-foreground"
                    }
                  >
                    {tab.badgeText}
                  </span>
                </button>
              )
            })}
          </div>

          {/* 文件夹面板主体 */}
          <div
            role="tabpanel"
            id="m2-l3-step4-folder-panel"
            aria-labelledby={`m2-l3-step4-tab-${activeTab}`}
            className="min-w-0 rounded-b-xl rounded-tr-xl border bg-card p-4 shadow-sm"
          >
            {activeTab === "opening" && renderSlotReviewTabPanel("opening")}
            {activeTab === "development" && renderSlotReviewTabPanel("development")}

            {activeTab === "connection" && (
              <div className="space-y-4">
                <div aria-label="两格衔接观察引导" className="rounded-lg border bg-primary/[0.04] p-3">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-primary sm:text-sm">
                    <Eye className="h-4 w-4 shrink-0" />
                    并排观察这 3 点，再写下方说明
                  </h3>
                  <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-foreground">
                    {LESSON3_STEP4_OBSERVATION_POINTS.map(point => (
                      <li key={point}>{point}</li>
                    ))}
                  </ol>
                </div>

                <div className="space-y-2">
                  <label htmlFor="m2-l3-connection-review" className="block text-sm font-semibold sm:text-base">
                    前后衔接检查说明
                  </label>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {LESSON3_STEP4_REFLECTION_TEMPLATE_HINT}
                  </p>
                  <Textarea
                    id="m2-l3-connection-review"
                    rows={5}
                    maxLength={2000}
                    disabled={!isTeacherMode && !lesson3}
                    placeholder="接得上的地方是……；目前最需要处理的是……，因为图中……"
                    value={lesson3?.connectionReview.text ?? ""}
                    onChange={event => handleReflectionChange(event.target.value)}
                    className="max-w-full whitespace-pre-wrap break-words text-xs sm:text-sm"
                  />
                </div>

                {(missingOpeningChoice || missingDevelopmentChoice) && (
                  <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50/90 p-3 text-xs text-amber-950">
                    {missingOpeningChoice && (
                      <button
                        type="button"
                        onClick={() => switchTab("opening")}
                        className="flex w-full items-center justify-between gap-2 text-left font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="inline-flex items-start gap-1.5">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                          <span>『第 1 格·起』上传了多个版本，请先切到对应标签页补齐两句选择依据</span>
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    )}
                    {missingDevelopmentChoice && (
                      <button
                        type="button"
                        onClick={() => switchTab("development")}
                        className="flex w-full items-center justify-between gap-2 text-left font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="inline-flex items-start gap-1.5">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                          <span>『第 2 格·承』上传了多个版本，请先切到对应标签页补齐两句选择依据</span>
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    )}
                  </div>
                )}

                {teacherReadyNotice && (
                  <p role="status" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950">
                    {teacherReadyNotice}
                  </p>
                )}

                <div className="flex max-w-full flex-wrap items-center justify-end gap-2.5 pt-1">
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
                  <Button
                    type="button"
                    disabled={busy || (!isTeacherMode && studentFinishDisabled)}
                    onClick={() => void handleFinish()}
                    className="h-auto max-w-full shrink-0 whitespace-normal"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                        {isTeacherMode ? "正在更新演示…" : "正在保存…"}
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="mr-1.5 h-4 w-4 shrink-0" />
                        {isTeacherMode ? "演示完成" : "保存并完成本课"}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      <Lesson3CompletePanel
        open={completeOpen}
        onOpenChange={setCompleteOpen}
        snapshotSlot={(
          <Lesson3StageSnapshotButton
            mode={isTeacherMode ? "teacher" : "student"}
            enabled={isTeacherMode || gates.completed}
          />
        )}
      />
    </div>
  )
}
