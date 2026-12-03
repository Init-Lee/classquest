/**
 * 文件说明：模块 2 课时 4 单格全流程工作台组件（第 2 关「画出第 3 格“转”」与第 3 关「画出第 4 格“合”」共用）。
 * 职责：视觉样式、DOM 层级、子步切换条与按钮逻辑位置 1:1 对齐课时 3 Lesson3PanelWorkshop：承载单个漫画槽位（turn 或 ending）的 4 步可点击子步骤闭环：1. 画面与提示词（左栏分镜便签、紧凑双列共同设定摘要及可切换前格的折叠参照卡；右栏唯一画面描述框、按需提示重整的六段式提示词草稿与右下确认按钮） -> 2. 外部工具生成（左栏三色竖版 SVG 示意图卡；右栏幂等保留 pendingGenerationRound、单张下载全部可用参考图来源 [转最多 3 项、合最多 4 项] 与只读提示词复制） -> 3. 添加图片并核对（左栏虚线选图框/等比预览与已添加图片缩略图带；右栏 A03 轮次漂移双分支提示、实际提示词核对、附图来源与「本次未附参考图」互斥勾选及三态自适应主按钮，上传绝不自动选定） -> 4. 选定本格画面（左栏复用 Lesson4VersionList 展示同源版本画廊、旧图三态补核对与损坏版本拦截；右栏选定确认摘要卡；底部左侧「上一关」、右侧进入下一关主按钮）。
 * 更新触发：当四子步导航、前格参照切换、单张下载、附图互斥核对、A03 轮次漂移提示、教师预置图文件名与留存说明，或教师尚未载入样例时的空态调整时，需要同步更新本文件与页面回归测试。
 */

import { useEffect, useRef, useState } from "react"
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Textarea } from "@/shared/ui/textarea"
import { cn } from "@/shared/utils/cn"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import type { Module2Lesson4ImageUploadCapture } from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import {
  getModule2Lesson3EffectiveNarrative,
  normalizeModule2Lesson3Text,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  computeModule2Lesson4Gates,
  getModule2Lesson4EffectiveSentences,
  getModule2Lesson4EffectiveSettings,
  getModule2Lesson4NarrativeModification,
  isModule2Lesson4PromptDraftStale,
  lesson4PanelDescriptionConfirmed,
  listModule2Lesson4AvailableSources,
  pointerFromRoundSource,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  confirmModule2Lesson4PanelDescription,
  describeModule2Lesson4RoundDrift,
  rememberModule2Lesson4GenerationRound,
  retargetModule2Lesson4GenerationRound,
  setModule2Lesson4PromptDraft,
  setModule2Lesson4SceneDescription,
  verifyModule2Lesson4PanelStepReady,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import type {
  ImageVersion,
  Lesson4PanelSlot,
  Lesson4SourcePointer,
  Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { uploadModule2Lesson4PanelImage } from "@/modules/module-2-ai-comic/features/assets/upload-lesson4-panel-image"
import {
  assetExtension,
  sanitizeModule2PackageNamePart,
} from "@/modules/module-2-ai-comic/features/learning-package/package-contract"
import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"
import { resolveLesson3ReferenceBadgeText } from "@/modules/module-2-ai-comic/lessons/lesson-3/guards"
import {
  Lesson4ContinueButton,
  Lesson4StepHeader,
  Lesson4UpstreamDiffBanner,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/components/lesson4-chrome"
import { Lesson4SharedSettingsCard } from "@/modules/module-2-ai-comic/lessons/lesson-4/components/Lesson4SharedSettingsCard"
import { Lesson4VersionList } from "@/modules/module-2-ai-comic/lessons/lesson-4/components/Lesson4VersionList"
import {
  LESSON4_PANEL_SUBSTEPS,
  MODULE2_LESSON4_PANEL_META,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/config"
import {
  LESSON4_DESCRIPTION_GUIDE,
  LESSON4_ENDING_QUESTION,
  LESSON4_EXTERNAL_STEPS,
  LESSON4_KEEP_ROUND_LABEL,
  LESSON4_NEW_ROUND_LABEL,
  LESSON4_PROMPT_MANUAL_TWEAK_NOTICE,
  LESSON4_PROMPT_STALE_NOTICE,
  LESSON4_TURN_QUESTION,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/copy"
import {
  LESSON4_SOURCE_ROLE_LABELS,
  lesson4PanelStepBlockReason,
  lesson4SlotVersionGroups,
  resolveLesson4AttachedBadgeText,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/guards"
import { Lesson4ComparisonDeck } from "@/modules/module-2-ai-comic/lessons/lesson-4/components/Lesson4ComparisonDeck"
import { useLesson4TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-4/lesson4-teacher-sample-context"
import {
  getLesson4TeacherSampleVersionDisclosure,
  getLesson4TeacherUploadDemoVariants,
  isLesson4TeacherSamplePreloadedVersion,
  LESSON4_CLASSROOM_DRILL_ENDING_LABEL,
  LESSON4_CLASSROOM_DRILL_TURN_BRIGHT_LABEL,
  LESSON4_CLASSROOM_DRILL_TURN_LABEL,
  prepareLesson4TeacherUploadDemoPayload,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/teacher-sample"
import { useLesson4Assets } from "@/modules/module-2-ai-comic/lessons/lesson-4/lesson4-asset-check"
import {
  isLesson4PanelSubstepUnlocked,
  readLesson4PanelSubstepStay,
  resolveEffectiveLesson4PanelSubstep,
  writeLesson4PanelSubstepStay,
  type PanelSubstep,
  type PanelSubstepStay,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/panel-substep"
import { buildModule2Lesson4PromptDraftFromPortfolio } from "@/modules/module-2-ai-comic/lessons/lesson-4/prompt-draft"

type PriorPanelRole = "opening" | "development" | "turn"

interface PendingLesson4UploadDraft {
  file: File | null
  previewUrl: string | null
  actualPrompt: string
  promptChecked: boolean
  /** 附图核对项默认全部未选，严禁默认预选已附参考图。 */
  attached: Lesson4SourcePointer[]
  attachedNone: boolean
  toolLabel: string
  roundDecision: "keep-original-round" | "start-new-round" | null
  statusMessage: string
  isError: boolean
  savedVersionNumber: number | null
  cachedCapture: Module2Lesson4ImageUploadCapture | null
  /** 仅教师模式下通过预置图载入待核对表单时记录变体 ID，学生模式下恒为 null。 */
  teacherDemoVariant: "turn-bright" | "turn" | "ending" | null
}

function createEmptyPendingUploadDraft(): PendingLesson4UploadDraft {
  return {
    file: null,
    previewUrl: null,
    actualPrompt: "",
    promptChecked: false,
    attached: [],
    attachedNone: false,
    toolLabel: "",
    roundDecision: null,
    statusMessage: "",
    isError: false,
    savedVersionNumber: null,
    cachedCapture: null,
    teacherDemoVariant: null,
  }
}

function findSelectedSameSourceEntry(
  versions: readonly ImageVersion[],
  slot: ImageVersion["slot"],
  sourceSnapshotId: string | null,
  selectedId: string | undefined,
): { version: ImageVersion; number: number } | null {
  if (!selectedId) return null
  const scoped = versions.filter(item =>
    item.slot === slot && (sourceSnapshotId === null || item.sourceSnapshotId === sourceSnapshotId),
  )
  const index = scoped.findIndex(item => item.id === selectedId)
  if (index < 0) return null
  return { version: scoped[index]!, number: index + 1 }
}

/* ---------------- 与课时 3 完全一致的 3 张紧凑内联 SVG 示意图 ---------------- */

const SKETCH_CLASS = "h-auto w-full"

function ExternalStepSketch({ step }: { step: 1 | 2 | 3 }) {
  if (step === 1) {
    return (
      <svg viewBox="0 0 128 148" className={SKETCH_CLASS} aria-hidden="true" focusable="false">
        <circle cx="18" cy="16" r="11" className="fill-primary" />
        <text x="18" y="16" textAnchor="middle" dominantBaseline="central" className="fill-primary-foreground text-[12px] font-bold">1</text>
        <rect x="26" y="26" width="76" height="62" rx="9" className="fill-background stroke-primary" strokeWidth="2.8" />
        <rect x="38" y="40" width="52" height="7" rx="3.5" className="fill-primary" />
        <rect x="38" y="54" width="40" height="7" rx="3.5" className="fill-primary/65" />
        <rect x="38" y="68" width="28" height="7" rx="3.5" className="fill-primary/35" />
        <path d="M64 94v12" className="stroke-primary" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M57 101l7 8 7-8" className="fill-none stroke-primary" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="36" y="114" width="56" height="24" rx="6" className="fill-primary/15 stroke-primary" strokeWidth="2.4" />
        <path d="M48 126h32" className="stroke-primary" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    )
  }
  if (step === 2) {
    return (
      <svg viewBox="0 0 128 148" className={SKETCH_CLASS} aria-hidden="true" focusable="false">
        <circle cx="18" cy="16" r="11" className="fill-amber-600 dark:fill-amber-400" />
        <text x="18" y="16" textAnchor="middle" dominantBaseline="central" className="fill-white text-[12px] font-bold dark:fill-amber-950">2</text>
        <rect x="26" y="28" width="76" height="76" rx="10" className="fill-amber-100 stroke-amber-700 dark:fill-amber-950 dark:stroke-amber-300" strokeWidth="2.8" />
        <circle cx="64" cy="56" r="11" className="fill-amber-300 stroke-amber-800 dark:fill-amber-700 dark:stroke-amber-100" strokeWidth="2.4" />
        <rect x="46" y="71" width="36" height="22" rx="7" className="fill-amber-400 stroke-amber-800 dark:fill-amber-600 dark:stroke-amber-100" strokeWidth="2.4" />
        <rect x="24" y="114" width="80" height="24" rx="6" className="fill-background stroke-amber-700 dark:stroke-amber-300" strokeWidth="2.4" strokeDasharray="4 3" />
        <path d="M56 126l6 6 12-12" className="fill-none stroke-amber-700 dark:stroke-amber-300" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 128 148" className={SKETCH_CLASS} aria-hidden="true" focusable="false">
      <circle cx="18" cy="16" r="11" className="fill-emerald-600 dark:fill-emerald-400" />
      <text x="18" y="16" textAnchor="middle" dominantBaseline="central" className="fill-white text-[12px] font-bold dark:fill-emerald-950">3</text>
      <rect x="30" y="24" width="68" height="46" rx="8" className="fill-emerald-100 stroke-emerald-700 dark:fill-emerald-950 dark:stroke-emerald-300" strokeWidth="2.8" />
      <circle cx="48" cy="38" r="4.5" className="fill-emerald-400 dark:fill-emerald-300" />
      <path d="M38 62l15-13 11 9 8-7 16 11" className="fill-none stroke-emerald-700 dark:stroke-emerald-200" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M64 76v16" className="stroke-emerald-700 dark:stroke-emerald-300" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M57 86l7 8 7-8" className="fill-none stroke-emerald-700 dark:stroke-emerald-300" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="24" y="102" width="80" height="36" rx="8" className="fill-background stroke-emerald-700 dark:stroke-emerald-300" strokeWidth="2.8" />
      <path d="M64 128v-12M59 121l5-5 5 5" className="fill-none stroke-emerald-700 dark:stroke-emerald-300" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function PanelSubstepNav({
  slotLabel,
  current,
  stay,
  descriptionConfirmed,
  savedVersionCount,
  isTeacherMode,
  onSelect,
}: {
  slotLabel: string
  current: PanelSubstep
  stay: PanelSubstepStay
  descriptionConfirmed: boolean
  savedVersionCount: number
  isTeacherMode: boolean
  onSelect: (step: PanelSubstep) => void
}) {
  return (
    <nav
      aria-label={`画出「${slotLabel}」格的四步流程`}
      className="mb-6 min-w-0 max-w-full rounded-xl border-2 border-primary/40 bg-primary/10 p-3 sm:p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-primary">
          一次专注做一步。已到达或已满足条件的小步可随时点击切换回看。
        </p>
        {!descriptionConfirmed && !isTeacherMode && (
          <span className="text-xs text-muted-foreground">
            请先完成第 1 小步确认画面描述，解锁后续步骤
          </span>
        )}
      </div>
      <ol className="flex min-w-0 max-w-full flex-col gap-2 lg:flex-row lg:items-stretch">
        {LESSON4_PANEL_SUBSTEPS.map((item, index) => {
          const stepId = item.id as PanelSubstep
          const active = stepId === current
          const unlocked = isLesson4PanelSubstepUnlocked(stepId, {
            stay,
            descriptionConfirmed,
            savedVersionCount,
            isTeacherMode,
          })
          return (
            <li key={stepId} className="flex min-w-0 max-w-full items-center gap-2 lg:min-w-0 lg:flex-1">
              <button
                type="button"
                disabled={!unlocked}
                aria-current={active ? "step" : undefined}
                onClick={() => onSelect(stepId)}
                className={cn(
                  "flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                    : "bg-background text-foreground ring-1 ring-border hover:bg-muted/50",
                  !unlocked && "cursor-not-allowed opacity-55 hover:bg-background",
                )}
              >
                <span className="min-w-0 break-words">{item.label}</span>
                {active && <span className="shrink-0 text-xs font-medium">当前</span>}
              </button>
              {index < LESSON4_PANEL_SUBSTEPS.length - 1 && (
                <span aria-hidden="true" className="hidden shrink-0 text-muted-foreground lg:inline">
                  →
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function applyPortfolio(
  updatePortfolio: (updater: (current: Module2Portfolio) => Module2Portfolio) => Module2Portfolio,
  change: (current: Module2Portfolio) => { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string },
): string {
  let reason = ""
  updatePortfolio((current) => {
    const next = change(current)
    if (!next.ok) {
      reason = next.reason
      return current
    }
    return next.portfolio
  })
  return reason
}

export function Lesson4PanelWorkshop({ slot }: { slot: Lesson4PanelSlot }) {
  const meta = MODULE2_LESSON4_PANEL_META[slot]
  const {
    portfolio,
    isTeacherMode,
    updatePortfolio,
    readReferenceAsset,
    captureLesson4PanelImageUpload,
    submitPreparedImage,
    trackImageWork,
  } = useModule2State()
  const { gateOptions, versionPreviews } = useLesson4Assets()
  const {
    bundle,
    classroomDrillMarks,
    loadCompleteSample,
    markClassroomDrillVersion,
  } = useLesson4TeacherSample()

  const portfolioId = portfolio?.id ?? ""
  const stayStorageKey = `${isTeacherMode ? "teacher" : "student"}:${portfolioId}:${slot}`

  const [stayByKey, setStayByKey] = useState<Record<string, PanelSubstepStay>>({})
  const [priorRole, setPriorRole] = useState<PriorPanelRole>(slot === "turn" ? "development" : "turn")
  const [step1Notice, setStep1Notice] = useState("")
  const [step1Error, setStep1Error] = useState("")
  const [copyNotice, setCopyNotice] = useState("")
  const [downloadNotices, setDownloadNotices] = useState<Record<string, string>>({})
  const [uploadDraft, setUploadDraft] = useState<PendingLesson4UploadDraft>(() => createEmptyPendingUploadDraft())
  const [submittingUpload, setSubmittingUpload] = useState(false)
  const [demoUploadBusy, setDemoUploadBusy] = useState(false)
  const [demoUploadNotice, setDemoUploadNotice] = useState("")
  const [demoUploadError, setDemoUploadError] = useState("")
  const [demoUploadMissingAssets, setDemoUploadMissingAssets] = useState<string[]>([])
  const [selectedDemoVariant, setSelectedDemoVariant] = useState<"turn-bright" | "turn" | "ending">(
    slot === "ending" ? "ending" : "turn",
  )
  const [lastDemoMode, setLastDemoMode] = useState<"fill" | "instant">("fill")

  const submittingLockRef = useRef(false)
  const previewUrlsRef = useRef<Set<string>>(new Set())
  const fileInputRef = useRef<HTMLInputElement>(null)
  const priorDetailsRef = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    setPriorRole(slot === "turn" ? "development" : "turn")
    setSelectedDemoVariant(slot === "ending" ? "ending" : "turn")
    setStep1Notice("")
    setStep1Error("")
    setCopyNotice("")
    setDownloadNotices({})
    setDemoUploadNotice("")
    setDemoUploadError("")
    setDemoUploadMissingAssets([])
  }, [slot])

  // 组件卸载时释放所有本地待上传预览 objectURL
  useEffect(() => {
    const tracked = previewUrlsRef.current
    return () => {
      for (const url of tracked) {
        if (typeof URL.revokeObjectURL === "function") {
          URL.revokeObjectURL(url)
        }
      }
      tracked.clear()
    }
  }, [])

  // 仅当本格从未建立过提示词草稿（promptDraft === "" 且 promptDraftBasis === null）时自动起稿一次，已有草稿绝不静默覆盖
  useEffect(() => {
    if (!portfolio?.lesson4 || !getModule2Lesson4EffectiveSettings(portfolio) || isTeacherMode) return
    const curPanel = portfolio.lesson4.panels[slot]
    if (curPanel.promptDraft !== "" || curPanel.promptDraftBasis !== null) return
    const initialDraft = buildModule2Lesson4PromptDraftFromPortfolio(portfolio, slot)
    if (normalizeModule2Lesson3Text(initialDraft) === "") return

    updatePortfolio((current) => {
      if (!current.lesson4 || !getModule2Lesson4EffectiveSettings(current)) return current
      const panelInState = current.lesson4.panels[slot]
      if (panelInState.promptDraft !== "" || panelInState.promptDraftBasis !== null) return current
      const rebuilt = buildModule2Lesson4PromptDraftFromPortfolio(current, slot)
      const updated = setModule2Lesson4PromptDraft(current, slot, rebuilt, { rebuildBasis: true })
      return updated.ok ? updated.portfolio : current
    })
  }, [portfolio, slot, isTeacherMode, updatePortfolio])

  const lesson4 = portfolio?.lesson4 ?? null
  const panel = lesson4?.panels[slot] ?? null
  const gates = portfolio ? computeModule2Lesson4Gates(portfolio, gateOptions) : null
  const panelGateReady = Boolean(gates && (slot === "turn" ? gates.step2 : gates.step3))
  const descriptionConfirmed = Boolean(panel && lesson4PanelDescriptionConfirmed(panel))
  const groups = portfolio
    ? lesson4SlotVersionGroups(portfolio, slot, gateOptions)
    : { sameSourceAll: [], readable: [], readableIndexed: [], damaged: [], damagedIndexed: [] }
  const savedReadableCount = groups.readableIndexed.length

  const storedStay: PanelSubstepStay | null = portfolioId
    ? (stayByKey[stayStorageKey] ?? readLesson4PanelSubstepStay(portfolioId, slot, isTeacherMode))
    : null
  const defaultStay: PanelSubstepStay = panelGateReady
    ? { current: 4, reached: 4 }
    : { current: 1, reached: 1 }
  const rawStay = storedStay ?? defaultStay
  const currentSubstep = resolveEffectiveLesson4PanelSubstep({
    stay: rawStay,
    descriptionConfirmed,
    savedVersionCount: savedReadableCount,
    isTeacherMode,
  })

  // 进入子步 2 或 3 时若尚无 pendingGenerationRound，则幂等建立（教师模式下仅更新教师内存态，便于课堂演练勾选参考来源）
  const hasPendingRound = Boolean(panel?.pendingGenerationRound)
  useEffect(() => {
    if (!portfolio?.lesson4) return
    if ((currentSubstep !== 2 && currentSubstep !== 3) || hasPendingRound || !descriptionConfirmed) return
    updatePortfolio((current) => {
      if (!current.lesson4 || current.lesson4.panels[slot].pendingGenerationRound) return current
      const res = rememberModule2Lesson4GenerationRound(current, slot, new Date().toISOString(), gateOptions)
      return res.ok ? res.portfolio : current
    })
  }, [portfolio, currentSubstep, hasPendingRound, descriptionConfirmed, slot, gateOptions, updatePortfolio])

  if (!portfolio) return null

  if (isTeacherMode && portfolio.lesson4 === null) {
    return (
      <div className="min-w-0 max-w-full space-y-4">
        <Lesson4StepHeader
          step={meta.stepId}
          title={meta.stepTitle}
          lead={meta.stepLead}
        />
        <Lesson4ComparisonDeck stepId={meta.stepId} />
        <div className="rounded-xl border bg-card p-5 text-sm leading-relaxed text-muted-foreground shadow-sm">
          当前为教师空白演示视图。请先载入本课完整讲解样例，再看这一关的画面和版本。可先看上方教学对照，或点击顶部琥珀色横幅中的「载入本课完整讲解样例」。
        </div>
      </div>
    )
  }

  const rememberStay = (next: PanelSubstepStay) => {
    if (portfolioId) writeLesson4PanelSubstepStay(portfolioId, slot, next, isTeacherMode)
    setStayByKey(prev => ({ ...prev, [stayStorageKey]: next }))
  }

  const jumpToSubstep = (target: PanelSubstep) => {
    setStep1Error("")
    const unlocked = isLesson4PanelSubstepUnlocked(target, {
      stay: rawStay,
      descriptionConfirmed,
      savedVersionCount: savedReadableCount,
      isTeacherMode,
    })
    if (!unlocked) return

    if (target === 2 && lesson4 && !lesson4.panels[slot].pendingGenerationRound && !isTeacherMode) {
      const reason = applyPortfolio(updatePortfolio, current =>
        rememberModule2Lesson4GenerationRound(current, slot, new Date().toISOString(), gateOptions),
      )
      if (reason) {
        setStep1Error(reason)
        return
      }
    }

    const nextReached = (target > rawStay.reached ? target : rawStay.reached) as PanelSubstep
    rememberStay({ current: target, reached: nextReached })
  }

  const effectiveSentences = getModule2Lesson4EffectiveSentences(portfolio)
  const frontSentences = getModule2Lesson3EffectiveNarrative(portfolio)
  const narrativeMod = getModule2Lesson4NarrativeModification(portfolio)
  const activeSentence = effectiveSentences[slot]
  const activeSentenceModified = slot === "turn"
    ? narrativeMod.turnModified
    : narrativeMod.endingModified
  const question = slot === "turn" ? LESSON4_TURN_QUESTION : LESSON4_ENDING_QUESTION

  // 实时比对输入框内的 promptDraft.trim() 与标准整理结果：有差异时展示与课时 3 完全一致的琥珀色重整条（未改动的教师课堂示范模板不误报）
  const isTeacherSample = portfolio.sourceSnapshot?.isTeachingSample === true
  const demoPanelTemplate = isTeacherSample
    ? (bundle?.demo.panels[slot].template.trim() ?? "")
    : ""
  const isUnchangedTeacherTemplate = Boolean(
    isTeacherSample
    && demoPanelTemplate !== ""
    && (panel?.promptDraft ?? "").trim() === demoPanelTemplate,
  )
  const promptStale = isModule2Lesson4PromptDraftStale(portfolio, slot)
  const currentPromptTrimmed = (panel?.promptDraft ?? "").trim()
  const canonicalPromptTrimmed = lesson4
    ? buildModule2Lesson4PromptDraftFromPortfolio(portfolio, slot).trim()
    : ""
  const showPromptRebuildBanner = Boolean(
    lesson4
    && currentPromptTrimmed !== ""
    && currentPromptTrimmed !== canonicalPromptTrimmed
    && !isUnchangedTeacherTemplate,
  )
  const promptRebuildNoticeText = promptStale
    ? LESSON4_PROMPT_STALE_NOTICE
    : LESSON4_PROMPT_MANUAL_TWEAK_NOTICE

  // 前格已选画面对照（第 2 关切「承 / 起」，第 3 关切「转 / 起 / 承」）
  const priorChoices: readonly PriorPanelRole[] = slot === "turn"
    ? ["development", "opening"]
    : ["turn", "opening", "development"]
  const activePriorRole: PriorPanelRole = priorChoices.includes(priorRole) ? priorRole : priorChoices[0]!
  const sourceSnapshotId = portfolio.sourceSnapshot?.id ?? null
  const priorSelectedEntry = findSelectedSameSourceEntry(
    portfolio.imageVersions,
    activePriorRole,
    sourceSnapshotId,
    portfolio.selectedVersions[activePriorRole],
  )
  const priorPreview = priorSelectedEntry
    ? (versionPreviews[priorSelectedEntry.version.id] ?? {
        versionId: priorSelectedEntry.version.id,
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
  const priorSentence = activePriorRole === "turn"
    ? effectiveSentences.turn
    : frontSentences[activePriorRole]
  const priorSceneDescription = activePriorRole === "turn"
    ? (lesson4?.panels.turn.sceneDescription ?? "")
    : (portfolio.lesson3?.panels[activePriorRole].sceneDescription ?? "")
  const priorBadgeText = priorSelectedEntry
    ? (activePriorRole === "turn"
        ? resolveLesson4AttachedBadgeText(priorSelectedEntry.version)
        : resolveLesson3ReferenceBadgeText(priorSelectedEntry.version, portfolio))
    : ""

  const sources = listModule2Lesson4AvailableSources(portfolio, slot, gateOptions)
  const drift = describeModule2Lesson4RoundDrift(portfolio, slot, gateOptions)
  const stepBlockReason = lesson4PanelStepBlockReason(portfolio, slot, gateOptions)

  const selectedSlotVersionId = portfolio.selectedVersions[slot] ?? null
  const selectedSlotEntry = selectedSlotVersionId
    ? groups.readableIndexed.find(item => item.version.id === selectedSlotVersionId) ?? null
    : null
  const selectedSlotVersionNumber = selectedSlotEntry?.number ?? null

  const revokePreviewUrl = (url: string | null) => {
    if (url && previewUrlsRef.current.has(url)) {
      previewUrlsRef.current.delete(url)
      if (typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(url)
      }
    }
  }

  const handleSceneDescriptionChange = (value: string) => {
    setStep1Error("")
    setStep1Notice("")
    updatePortfolio((current) => {
      const res = setModule2Lesson4SceneDescription(current, slot, value, gateOptions)
      if (!res.ok) {
        setStep1Error(res.reason)
        return current
      }
      return res.portfolio
    })
  }

  const handlePromptDraftChange = (value: string) => {
    setStep1Error("")
    setStep1Notice("")
    updatePortfolio((current) => {
      const res = setModule2Lesson4PromptDraft(current, slot, value)
      if (!res.ok) {
        setStep1Error(res.reason)
        return current
      }
      return res.portfolio
    })
  }

  const handleRebuildPromptDraft = () => {
    setStep1Error("")
    setStep1Notice("")
    updatePortfolio((current) => {
      if (!current.lesson4) return current
      const rebuilt = buildModule2Lesson4PromptDraftFromPortfolio(current, slot)
      if (normalizeModule2Lesson3Text(rebuilt) === "") {
        setStep1Error(`请先填写${meta.orderLabel}的画面描述，再整理提示词。`)
        return current
      }
      const res = setModule2Lesson4PromptDraft(current, slot, rebuilt, { rebuildBasis: true })
      if (!res.ok) {
        setStep1Error(res.reason)
        return current
      }
      setStep1Notice(`已按最新画面描述与共同设定重新整理「${meta.shortLabel}」格提示词。`)
      return res.portfolio
    })
  }

  const descriptionNonEmpty = Boolean(panel && normalizeModule2Lesson3Text(panel.sceneDescription) !== "")

  const handleConfirmStep1AndNext = () => {
    setStep1Error("")
    setStep1Notice("")
    if (!lesson4) {
      if (isTeacherMode) {
        const nextReached = (rawStay.reached < 2 ? 2 : rawStay.reached) as PanelSubstep
        rememberStay({ current: 2, reached: nextReached })
      }
      return
    }
    if (!descriptionNonEmpty && !isTeacherMode) {
      setStep1Error(`请先填写${meta.orderLabel}要画出的画面描述。`)
      return
    }

    const now = new Date().toISOString()
    let failReason = ""
    updatePortfolio((current) => {
      if (!current.lesson4) return current
      let working = current
      if (normalizeModule2Lesson3Text(working.lesson4!.panels[slot].promptDraft) === "") {
        const assembled = buildModule2Lesson4PromptDraftFromPortfolio(working, slot)
        if (normalizeModule2Lesson3Text(assembled) !== "") {
          const drafted = setModule2Lesson4PromptDraft(working, slot, assembled, { rebuildBasis: true })
          if (drafted.ok) working = drafted.portfolio
        }
      }
      const confirmed = confirmModule2Lesson4PanelDescription(working, slot, now)
      if (!confirmed.ok) {
        if (!isTeacherMode) {
          failReason = confirmed.reason
          return current
        }
        return working
      }
      // 若尚无未核对轮次则建立；若已有未核对轮次，remember 幂等保留原轮次不覆盖
      const remembered = rememberModule2Lesson4GenerationRound(confirmed.portfolio, slot, now, gateOptions)
      return remembered.ok ? remembered.portfolio : confirmed.portfolio
    })

    if (failReason) {
      setStep1Error(failReason)
      return
    }

    const nextReached = (rawStay.reached < 2 ? 2 : rawStay.reached) as PanelSubstep
    rememberStay({ current: 2, reached: nextReached })
  }

  const handleCopyPromptDraft = async () => {
    const text = portfolio.lesson4?.panels[slot].promptDraft ?? ""
    if (normalizeModule2Lesson3Text(text) === "") {
      setCopyNotice("当前还没有可复制的提示词，请先回「1. 画面与提示词」整理。")
      return
    }
    try {
      await navigator.clipboard.writeText(text)
      setCopyNotice("提示词已复制！请粘贴到外部绘图工具中使用（复制不等于已经发送，也不是下一步的强制门槛）。")
    } catch {
      setCopyNotice("浏览器未能自动复制，请直接在上方提示词框中全选复制。")
    }
  }

  const handleDownloadSource = async (noticeKey: string, versionId: string, roleLabel: string) => {
    setDownloadNotices(prev => ({ ...prev, [noticeKey]: "" }))
    const version = portfolio.imageVersions.find(item => item.id === versionId)
    if (!version) {
      setDownloadNotices(prev => ({
        ...prev,
        [noticeKey]: `当前读不到${roleLabel}，请检查选图或导入学习包。`,
      }))
      return
    }
    try {
      const stored = (await readReferenceAsset(version.originalAssetId))
        ?? (await readReferenceAsset(version.mainAssetId))
      if (!stored) {
        setDownloadNotices(prev => ({
          ...prev,
          [noticeKey]: `暂时读不到${roleLabel}原文件，请使用顶栏「导入学习包」恢复或重新上传。`,
        }))
        return
      }
      const ext = assetExtension(stored.mime)
      const safeRole = sanitizeModule2PackageNamePart(roleLabel)
      const objectUrl = URL.createObjectURL(stored.blob)
      try {
        const anchor = document.createElement("a")
        anchor.href = objectUrl
        anchor.download = `课时4_${meta.shortLabel}格参考_${safeRole}.${ext}`
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
        setDownloadNotices(prev => ({
          ...prev,
          [noticeKey]: `${roleLabel}已开始下载，可在外部绘图工具中作为参考图上传。`,
        }))
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
      }
    } catch {
      setDownloadNotices(prev => ({
        ...prev,
        [noticeKey]: `下载${roleLabel}未成功，请重试。`,
      }))
    }
  }

  const handleChooseFile = (pickedFile: File | null) => {
    if (!pickedFile) return
    const seedPrompt = portfolio.lesson4?.panels[slot].promptDraft ?? ""
    const nextUrl = URL.createObjectURL(pickedFile)
    previewUrlsRef.current.add(nextUrl)

    setUploadDraft((prev) => {
      revokePreviewUrl(prev.previewUrl)
      const keepTypedPrompt = prev.file !== null && normalizeModule2Lesson3Text(prev.actualPrompt) !== ""
      return {
        file: pickedFile,
        previewUrl: nextUrl,
        actualPrompt: keepTypedPrompt ? prev.actualPrompt : seedPrompt,
        promptChecked: false,
        attached: [],
        attachedNone: false,
        toolLabel: prev.toolLabel,
        roundDecision: prev.roundDecision,
        statusMessage: "",
        isError: false,
        savedVersionNumber: null,
        cachedCapture: null,
        teacherDemoVariant: null,
      }
    })
  }

  const handleCancelPendingDraft = () => {
    if (submittingLockRef.current) return
    setUploadDraft((prev) => {
      revokePreviewUrl(prev.previewUrl)
      return createEmptyPendingUploadDraft()
    })
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  // 子步 3 中展示的参考来源池：若发生轮次漂移且选了「按当前最新选图开始新一轮」则用最新可读来源，否则用原轮次来源
  const activeRoundSources = (
    drift.status === "drifted" && uploadDraft.roundDecision === "start-new-round"
      ? sources
      : (panel?.pendingGenerationRound?.availableSources ?? sources)
  )

  const handleToggleAttachedPointer = (pointer: Lesson4SourcePointer, checked: boolean) => {
    setUploadDraft((prev) => {
      const filtered = prev.attached.filter(
        item => !(item.role === pointer.role && item.versionId === pointer.versionId),
      )
      const nextAttached = checked ? [...filtered, pointer] : filtered
      return {
        ...prev,
        attached: nextAttached,
        attachedNone: checked ? false : prev.attachedNone,
        statusMessage: prev.isError ? "" : prev.statusMessage,
        isError: false,
        cachedCapture: null,
      }
    })
  }

  const handleToggleAttachedNone = (checked: boolean) => {
    setUploadDraft(prev => ({
      ...prev,
      attachedNone: checked,
      attached: checked ? [] : prev.attached,
      statusMessage: prev.isError ? "" : prev.statusMessage,
      isError: false,
      cachedCapture: null,
    }))
  }

  const handleSelectRoundDecision = (decision: "keep-original-round" | "start-new-round") => {
    const pool = decision === "start-new-round"
      ? sources
      : (panel?.pendingGenerationRound?.availableSources ?? sources)
    setUploadDraft(prev => ({
      ...prev,
      roundDecision: decision,
      attached: prev.attached.filter(item =>
        pool.some(src => src.role === item.role && src.versionId === item.versionId),
      ),
      statusMessage: prev.isError ? "" : prev.statusMessage,
      isError: false,
      cachedCapture: null,
    }))
  }

  const handleRetargetAndBackToDownload = () => {
    const reason = applyPortfolio(updatePortfolio, current =>
      retargetModule2Lesson4GenerationRound(current, slot, new Date().toISOString(), gateOptions),
    )
    if (reason) {
      setUploadDraft(prev => ({
        ...prev,
        statusMessage: reason,
        isError: true,
      }))
      return
    }
    setUploadDraft(prev => ({
      ...prev,
      roundDecision: null,
      attached: [],
      attachedNone: false,
      statusMessage: "",
      isError: false,
      cachedCapture: null,
    }))
    rememberStay({ current: 2, reached: rawStay.reached })
  }

  const hasAnyRefChoice = uploadDraft.attachedNone || uploadDraft.attached.length > 0
  const refChoiceValid = uploadDraft.attachedNone
    ? uploadDraft.attached.length === 0
    : uploadDraft.attached.length > 0
  const roundDecisionReady = drift.status !== "drifted" || uploadDraft.roundDecision !== null

  const canSubmitUpload = Boolean(
    uploadDraft.file !== null
    && normalizeModule2Lesson3Text(uploadDraft.actualPrompt) !== ""
    && uploadDraft.promptChecked
    && hasAnyRefChoice
    && refChoiceValid
    && roundDecisionReady
    && !submittingUpload,
  )

  const pendingSubmitHint = (() => {
    if (!uploadDraft.file) return "请先在左侧点击选择一张本地生成的图片文件。"
    if (drift.status === "drifted" && !uploadDraft.roundDecision) {
      return `检测到前格或角色选图变化，请先在上方黄色提示框选择「${LESSON4_KEEP_ROUND_LABEL}」或「${LESSON4_NEW_ROUND_LABEL}」。`
    }
    if (normalizeModule2Lesson3Text(uploadDraft.actualPrompt) === "") {
      return "请填写生成这张图实际使用的提示词。"
    }
    if (!uploadDraft.promptChecked) {
      return "请勾选核对确认复选框，确认上方为本图实际使用的提示词。"
    }
    if (!hasAnyRefChoice) {
      return "请如实勾选本次生成附给外部工具的参考图（或勾选“本次未附参考图”）。"
    }
    return ""
  })()

  const handleConfirmAndSaveUpload = async () => {
    const frozenSlot = slot
    const frozenDraft = uploadDraft
    if (!frozenDraft.file || submittingLockRef.current) return
    if (normalizeModule2Lesson3Text(frozenDraft.actualPrompt) === "" || !frozenDraft.promptChecked) return
    if (!frozenDraft.attachedNone && frozenDraft.attached.length === 0) return
    if (drift.status === "drifted" && !frozenDraft.roundDecision) return

    submittingLockRef.current = true
    setSubmittingUpload(true)
    setUploadDraft(prev => ({
      ...prev,
      statusMessage: "正在检查并保存图片……",
      isError: false,
      savedVersionNumber: null,
    }))

    let capturedForRetry: Module2Lesson4ImageUploadCapture | null = frozenDraft.cachedCapture

    try {
      const result = await uploadModule2Lesson4PanelImage({
        file: frozenDraft.file,
        input: {
          slot: frozenSlot,
          prompt: frozenDraft.actualPrompt,
          attachedSources: frozenDraft.attachedNone ? [] : frozenDraft.attached,
          toolLabel: frozenDraft.toolLabel,
          roundDecision: frozenDraft.roundDecision ?? "keep-original-round",
        },
        captureUpload: (req) => {
          if (capturedForRetry) {
            return { ok: true, capture: capturedForRetry }
          }
          const created = captureLesson4PanelImageUpload(req)
          if (created.ok) {
            capturedForRetry = created.capture
          }
          return created
        },
        submit: submitPreparedImage,
        trackWork: trackImageWork,
        report: (msg) => {
          setUploadDraft(prev => ({
            ...prev,
            statusMessage: msg,
            isError: false,
          }))
        },
      })

      if (result.status !== "saved") {
        setUploadDraft(prev => ({
          ...prev,
          cachedCapture: capturedForRetry,
          statusMessage: result.message || result.studentMessages.saveFailed,
          isError: true,
          savedVersionNumber: null,
        }))
        return
      }

      const savedPortfolio = result.portfolio
      const curSourceId = savedPortfolio?.sourceSnapshot?.id ?? sourceSnapshotId
      const slotList = savedPortfolio
        ? savedPortfolio.imageVersions.filter(
            v => v.slot === frozenSlot && (curSourceId === null || v.sourceSnapshotId === curSourceId),
          )
        : []
      const idx = result.versionId ? slotList.findIndex(v => v.id === result.versionId) : -1
      const versionNumber = idx >= 0 ? idx + 1 : slotList.length || (savedReadableCount + 1)

      // 若教师模式下用预置图做课堂演练且勾选了参考来源，登记到纯教师内存会话标记（绝不写入学生档案）
      if (
        isTeacherMode
        && frozenDraft.teacherDemoVariant !== null
        && !frozenDraft.attachedNone
        && frozenDraft.attached.length > 0
        && result.versionId
      ) {
        const drillLabel = frozenDraft.teacherDemoVariant === "ending"
          ? LESSON4_CLASSROOM_DRILL_ENDING_LABEL
          : frozenDraft.teacherDemoVariant === "turn"
            ? LESSON4_CLASSROOM_DRILL_TURN_LABEL
            : LESSON4_CLASSROOM_DRILL_TURN_BRIGHT_LABEL
        markClassroomDrillVersion(result.versionId, drillLabel)
      }

      // 解锁第 4 小步但停留在第 3 小步，上传绝不自动选定
      rememberStay({ current: 3, reached: 4 })

      setUploadDraft((prev) => {
        revokePreviewUrl(prev.previewUrl)
        return {
          ...createEmptyPendingUploadDraft(),
          statusMessage: `已保存为 v${versionNumber}（上传不会自动选定，请点右侧按钮去选定本格画面）。`,
          isError: false,
          savedVersionNumber: versionNumber,
        }
      })
      if (fileInputRef.current) fileInputRef.current.value = ""
    } finally {
      submittingLockRef.current = false
      setSubmittingUpload(false)
    }
  }

  const goToSelectSubstep = () => {
    rememberStay({ current: 4, reached: 4 })
  }

  const demoVariants = getLesson4TeacherUploadDemoVariants(slot)
  const activeDemoVariant: "turn-bright" | "turn" | "ending" = slot === "ending"
    ? "ending"
    : (selectedDemoVariant === "turn-bright" ? "turn-bright" : "turn")

  const handleTeacherDemoUpload = async (mode: "fill" | "instant") => {
    if (!isTeacherMode || demoUploadBusy || submittingUpload) return
    setLastDemoMode(mode)
    setDemoUploadBusy(true)
    setDemoUploadError("")
    setDemoUploadNotice("")
    setDemoUploadMissingAssets([])

    try {
      // 若当前教师内存尚未载入完整样例上下文，自动先载入以备齐本轮可用参考来源
      if (!portfolio.sourceSnapshot?.isTeachingSample || !portfolio.lesson4) {
        const loaded = await loadCompleteSample()
        if (!loaded) {
          setDemoUploadError("尚未能载入基础教学样例上下文，请查看顶部缺素材提示并重试。")
          return
        }
        rememberStay({ current: 3, reached: 4 })
      } else if (!portfolio.lesson4.panels[slot].pendingGenerationRound) {
        updatePortfolio((current) => {
          if (!current.lesson4 || current.lesson4.panels[slot].pendingGenerationRound) return current
          const res = rememberModule2Lesson4GenerationRound(current, slot, new Date().toISOString(), gateOptions)
          return res.ok ? res.portfolio : current
        })
      }

      const prepared = await prepareLesson4TeacherUploadDemoPayload(slot, {
        variantId: activeDemoVariant,
        cachedBundle: bundle,
      })
      if (!prepared.ok) {
        setDemoUploadError(prepared.message)
        setDemoUploadMissingAssets(prepared.missingAssets)
        return
      }

      const { payload } = prepared

      if (mode === "fill") {
        const nextUrl = URL.createObjectURL(payload.file)
        previewUrlsRef.current.add(nextUrl)
        setUploadDraft((prev) => {
          revokePreviewUrl(prev.previewUrl)
          return {
            file: payload.file,
            previewUrl: nextUrl,
            actualPrompt: payload.actualProductionPrompt,
            promptChecked: false,
            attached: [],
            attachedNone: false,
            toolLabel: "",
            roundDecision: null,
            statusMessage: "",
            isError: false,
            savedVersionNumber: null,
            cachedCapture: null,
            teacherDemoVariant: payload.variantId,
          }
        })
        setDemoUploadNotice(
          `已将教师预置图 ${payload.imageMeta.fileName} 及其 production.json 真实制作提示词填入待核对表单。${payload.historicalReferenceDisclosure}`,
        )
        return
      }

      submittingLockRef.current = true
      setSubmittingUpload(true)
      try {
        const result = await uploadModule2Lesson4PanelImage({
          file: payload.file,
          input: {
            slot,
            prompt: payload.actualProductionPrompt,
            attachedSources: [],
            note: payload.note,
            roundDecision: "keep-original-round",
          },
          captureUpload: captureLesson4PanelImageUpload,
          submit: submitPreparedImage,
          trackWork: trackImageWork,
        })

        if (result.status !== "saved") {
          setDemoUploadError(result.message || result.studentMessages.saveFailed)
          return
        }

        const savedPortfolio = result.portfolio
        const curSourceId = savedPortfolio?.sourceSnapshot?.id ?? sourceSnapshotId
        const slotList = savedPortfolio
          ? savedPortfolio.imageVersions.filter(
              v => v.slot === slot && (curSourceId === null || v.sourceSnapshotId === curSourceId),
            )
          : []
        const idx = result.versionId ? slotList.findIndex(v => v.id === result.versionId) : -1
        const versionNumber = idx >= 0 ? idx + 1 : slotList.length || (savedReadableCount + 1)

        rememberStay({ current: 3, reached: 4 })
        setDemoUploadNotice(
          `已将教师预置图 ${payload.imageMeta.fileName} 演示保存进教师内存版本列表（v${versionNumber}，上传不会自动选定，可点右下按钮去第 4 小步演示切换选图）。`,
        )
      } finally {
        submittingLockRef.current = false
        setSubmittingUpload(false)
      }
    } finally {
      setDemoUploadBusy(false)
    }
  }

  return (
    <div className="min-w-0 max-w-full">
      <Lesson4UpstreamDiffBanner
        portfolio={portfolio}
        gateOptions={gateOptions}
        currentStep={meta.stepId}
      />

      <Lesson4StepHeader
        step={meta.stepId}
        title={meta.stepTitle}
        lead={meta.stepLead}
      />

      {isTeacherMode && <Lesson4ComparisonDeck stepId={meta.stepId} />}

      <PanelSubstepNav
        slotLabel={meta.shortLabel}
        current={currentSubstep}
        stay={rawStay}
        descriptionConfirmed={descriptionConfirmed}
        savedVersionCount={savedReadableCount}
        isTeacherMode={isTeacherMode}
        onSelect={jumpToSubstep}
      />

      {/* ==================== 子步骤 1：画面与提示词 ==================== */}
      <div hidden={currentSubstep !== 1} className="min-w-0 max-w-full">
        <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-2">
          {/* 左栏：本格分镜便签 -> 紧凑双列共同设定摘要 -> 默认折叠的前格成图对照卡片（含前格切换） */}
          <div className="min-w-0 space-y-4">
            <section
              aria-label={`${meta.orderLabel}分镜任务`}
              className={cn(
                "space-y-2.5 rounded-xl border p-4 shadow-sm",
                slot === "turn"
                  ? "border-amber-200 bg-amber-50/80 dark:border-amber-900 dark:bg-amber-950/35"
                  : "border-emerald-200 bg-emerald-50/80 dark:border-emerald-900 dark:bg-emerald-950/35",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold text-white",
                      slot === "turn" ? "bg-amber-600" : "bg-emerald-600",
                    )}
                  >
                    {meta.orderLabel}
                  </span>
                  <span className="text-xs text-muted-foreground">{meta.roleHint}</span>
                </div>
                {activeSentenceModified && (
                  <Badge variant="secondary" className="border-amber-300 bg-amber-50 text-[11px] text-amber-900">
                    本课已微调
                  </Badge>
                )}
              </div>

              <p className="whitespace-pre-wrap break-words text-sm font-medium leading-relaxed text-foreground">
                {activeSentence.trim() || "（尚未填写本格分镜句，请回第 1 关核对）"}
              </p>

              <p className="rounded-lg border border-background/80 bg-background/85 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                <span className="font-semibold text-foreground">思考提示：</span>
                {question}
              </p>
            </section>

            <Lesson4SharedSettingsCard portfolio={portfolio} compact />

            <details
              ref={priorDetailsRef}
              aria-label="前格已选成图对照"
              className="group rounded-xl border border-sky-200 bg-card p-3.5 shadow-sm dark:border-sky-900"
            >
              <summary className="flex cursor-pointer select-none flex-wrap items-center justify-between gap-2 text-xs font-semibold text-sky-950 sm:text-sm dark:text-sky-100">
                <span>
                  {`查看前格已选定：${LESSON4_SOURCE_ROLE_LABELS[activePriorRole]}${priorSelectedEntry ? `（v${priorSelectedEntry.number}）` : "（尚未选定）"}`}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <div
                    role="tablist"
                    aria-label="切换前格参照画面"
                    className="flex flex-wrap items-center gap-1"
                    onClick={(event) => {
                      event.preventDefault()
                      event.stopPropagation()
                    }}
                  >
                    {priorChoices.map((role) => {
                      const active = activePriorRole === role
                      const shortText = role === "opening" ? "起" : role === "development" ? "承" : "转"
                      return (
                        <Button
                          key={role}
                          type="button"
                          role="tab"
                          size="sm"
                          aria-selected={active}
                          variant={active ? "default" : "outline"}
                          className="h-6 px-2 text-[11px]"
                          onClick={(event) => {
                            event.preventDefault()
                            event.stopPropagation()
                            setPriorRole(role)
                            if (priorDetailsRef.current && !priorDetailsRef.current.open) {
                              priorDetailsRef.current.open = true
                            }
                          }}
                        >
                          看“{shortText}”
                        </Button>
                      )
                    })}
                  </div>
                  <span className="text-xs font-normal text-muted-foreground">
                    <span className="group-open:hidden">展开对照</span>
                    <span className="hidden group-open:inline">收起</span>
                  </span>
                </div>
              </summary>

              <div className="mt-3 space-y-3 border-t pt-3">
                {priorSelectedEntry && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="text-[11px]">
                      v{priorSelectedEntry.number} · {priorBadgeText}
                    </Badge>
                  </div>
                )}

                <p className="rounded-lg border border-sky-200/80 bg-sky-50/70 px-3 py-2 text-xs leading-relaxed text-sky-950 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100">
                  {slot === "turn"
                    ? "对照前面已经画好的“承”与“起”，想一想第 3 格“转”怎样稳住同一主角外观，同时用动作、表情或光线让人一眼看出转折？"
                    : "对照刚选定的第 3 格“转”与前两格画面，想一想第 4 格“合”回应了前面哪件事、用哪处可见细节收束全篇？"}
                </p>

                <Lesson3ZoomableImage
                  status={priorPreview.status}
                  url={priorPreview.url}
                  alt={`${LESSON4_SOURCE_ROLE_LABELS[activePriorRole]}已选定成图`}
                  title={`${LESSON4_SOURCE_ROLE_LABELS[activePriorRole]}${priorSelectedEntry ? `（v${priorSelectedEntry.number}）` : ""}`}
                  caption={priorSceneDescription || priorSentence || undefined}
                  width={priorPreview.width}
                  height={priorPreview.height}
                  frameClassName="object-contain"
                  imgClassName="max-h-56"
                />

                <div className="rounded-lg border bg-muted/20 p-2.5 text-xs">
                  <p className="font-medium text-muted-foreground">
                    {LESSON4_SOURCE_ROLE_LABELS[activePriorRole]}的画面描述 / 分镜：
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words leading-relaxed text-foreground">
                    {priorSceneDescription.trim() || priorSentence.trim() || "（尚未填写画面描述）"}
                  </p>
                </div>
              </div>
            </details>
          </div>

          {/* 右栏：唯一一个「这一格要画出的画面」文本框 + 提示词上方按需出现的黄色重整条 + 可编辑提示词框 + 右下主按钮 */}
          <div className="min-w-0 space-y-4 rounded-xl border bg-card p-4 shadow-sm sm:p-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={`m2-l4-scene-desc-${slot}`}
                  className="block text-sm font-semibold"
                >
                  这一格要画出的画面（{meta.orderLabel}）
                </label>
                <Badge variant={descriptionConfirmed ? "success" : (descriptionNonEmpty ? "secondary" : "outline")}>
                  {descriptionConfirmed ? "画面已确认" : (descriptionNonEmpty ? "已填写·待确认" : "待填写")}
                </Badge>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {LESSON4_DESCRIPTION_GUIDE}
              </p>
              <Textarea
                id={`m2-l4-scene-desc-${slot}`}
                rows={4}
                maxLength={2000}
                disabled={!lesson4 && !isTeacherMode}
                placeholder={`把「${meta.shortLabel}」这一格定格成一个具体瞬间，写清谁在哪里、正在做什么、必须看见什么关键物……`}
                value={panel?.sceneDescription ?? ""}
                onChange={event => handleSceneDescriptionChange(event.target.value)}
                className="max-w-full whitespace-pre-wrap break-words"
              />
            </div>

            <div className="space-y-2 border-t pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor={`m2-l4-prompt-draft-${slot}`}
                    className="block text-sm font-semibold"
                  >
                    用于生成的提示词
                  </label>
                  {isTeacherSample && (
                    <Badge variant="outline" className="border-amber-400 bg-amber-50 text-[11px] text-amber-950">
                      课堂示范模板
                    </Badge>
                  )}
                </div>
                {lesson4 && currentPromptTrimmed === "" && descriptionNonEmpty && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 px-2.5 text-xs"
                    onClick={handleRebuildPromptDraft}
                  >
                    <RefreshCw className="h-3 w-3" />
                    填入提示词草稿
                  </Button>
                )}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {isTeacherSample
                  ? "中文课堂示范模板，用于讲解怎样把共同设定与本格关键动作整理成提示词，不冒充样例图的原始英文制作提示词（真实制作记录见已保存版本卡片与 production.json）。"
                  : "系统已结合你的共同设定与本格画面整理六段式提示词，可直接微调；修改画面描述后不会静默覆盖你手改的文字，有差异时可在下方提示条中一键重新整理。"}
              </p>

              {showPromptRebuildBanner && (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950"
                >
                  <span>{promptRebuildNoticeText}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 border-amber-400 bg-white text-xs text-amber-950 hover:bg-amber-100"
                    onClick={handleRebuildPromptDraft}
                  >
                    <RefreshCw className="h-3 w-3" />
                    按当前设定重新整理
                  </Button>
                </div>
              )}

              <Textarea
                id={`m2-l4-prompt-draft-${slot}`}
                rows={7}
                maxLength={8000}
                disabled={!lesson4 && !isTeacherMode}
                value={panel?.promptDraft ?? ""}
                onChange={event => handlePromptDraftChange(event.target.value)}
                className="max-w-full whitespace-pre-wrap break-words bg-background text-xs sm:text-sm"
              />
            </div>

            {step1Notice && <p role="status" className="text-xs text-primary sm:text-sm">{step1Notice}</p>}
            {step1Error && <p role="alert" className="text-xs text-red-600 sm:text-sm">{step1Error}</p>}

            <div className="flex max-w-full flex-wrap items-center justify-end gap-2.5 pt-2">
              {!isTeacherMode && !descriptionNonEmpty && (
                <p className="min-w-0 break-words text-right text-sm text-muted-foreground">
                  请先填写这一格要画出的画面描述。
                </p>
              )}
              <Button
                type="button"
                disabled={!isTeacherMode && (!lesson4 || !descriptionNonEmpty)}
                onClick={handleConfirmStep1AndNext}
                className="h-auto max-w-full shrink-0 whitespace-normal"
              >
                确认画面与提示词，下一步
                <ArrowRight className="ml-1.5 h-4 w-4 shrink-0" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== 子步骤 2：外部工具生成 ==================== */}
      <div hidden={currentSubstep !== 2} className="min-w-0 max-w-full">
        <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-2">
          {/* 左栏：3 张紧凑内联示意图卡片（标「示意图」，与课时 3 完全同款） */}
          <div className="min-w-0 space-y-3">
            <h2 className="text-base font-semibold">到外部工具生成「{meta.shortLabel}」格的三步</h2>
            <ol aria-label="到外部工具生成的三步" className="space-y-3">
              {LESSON4_EXTERNAL_STEPS.map((item) => {
                const stepNum = item.step as 1 | 2 | 3
                const toneClass = stepNum === 1
                  ? "border-primary/30 bg-primary/5"
                  : stepNum === 2
                    ? "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30"
                    : "border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30"
                return (
                  <li
                    key={item.step}
                    className={cn(
                      "flex min-w-0 items-center gap-3.5 rounded-xl border p-3.5",
                      toneClass,
                    )}
                  >
                    <figure aria-hidden="true" className="w-[6.4rem] max-w-[38%] shrink-0">
                      <ExternalStepSketch step={stepNum} />
                      <figcaption className="mt-1 text-center text-[10px] leading-none text-muted-foreground">
                        示意图
                      </figcaption>
                    </figure>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="break-words text-sm font-semibold leading-snug text-foreground">
                        {item.step}. {item.title}
                      </p>
                      <p className="break-words text-xs leading-relaxed text-muted-foreground sm:text-sm">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>

          {/* 右栏：参考图网格独立下载（转 3 张 / 合 4 张）+ 只读提示词复制 + 底部上一步/下一步按钮 */}
          <div className="min-w-0 space-y-4 rounded-xl border bg-card p-4 shadow-sm sm:p-5">
            <section aria-label="可用于生成的参考图片" className="space-y-3 rounded-lg border bg-muted/15 p-3.5">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold">
                  可用于生成的参考图片（共 {sources.length} 张）
                </h2>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  生成「{meta.shortLabel}」格时，可按外部工具能力把角色参考图或前格已选画面单张下载喂给 AI，帮助稳住人物外观和故事连贯感；也可不附参考图纯提示词生图。
                </p>
              </div>

              {sources.length > 0 ? (
                <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                  {sources.map((source) => {
                    const noticeKey = `${source.role}:${source.versionId}`
                    const preview = versionPreviews[source.versionId] ?? {
                      versionId: source.versionId,
                      status: "loading" as const,
                      url: null,
                      width: null,
                      height: null,
                    }
                    const roleLabel = LESSON4_SOURCE_ROLE_LABELS[source.role]
                    const scopedEntry = findSelectedSameSourceEntry(
                      portfolio.imageVersions,
                      source.slot,
                      sourceSnapshotId,
                      source.versionId,
                    )
                    const dlNotice = downloadNotices[noticeKey] ?? ""

                    return (
                      <div
                        key={noticeKey}
                        className="flex min-w-0 flex-col justify-between gap-2.5 rounded-lg border bg-background p-3"
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <p className="text-xs font-semibold sm:text-sm">{roleLabel}</p>
                            {scopedEntry && (
                              <Badge variant="secondary" className="text-[11px]">
                                v{scopedEntry.number}
                              </Badge>
                            )}
                          </div>
                          <Lesson3ZoomableImage
                            status={preview.status}
                            url={preview.url}
                            alt={roleLabel}
                            title={`${roleLabel}${scopedEntry ? `（v${scopedEntry.number}）` : ""}`}
                            caption={source.summary || undefined}
                            width={preview.width}
                            height={preview.height}
                            frameClassName="min-h-32 h-36 object-contain p-2"
                            imgClassName="max-h-32"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void handleDownloadSource(noticeKey, source.versionId, roleLabel)}
                            className="h-8 w-full gap-1.5 text-xs"
                          >
                            <Download className="h-3.5 w-3.5 shrink-0" />
                            下载这张
                          </Button>
                          {dlNotice && (
                            <p role="status" className="break-words text-xs text-muted-foreground">
                              {dlNotice}
                            </p>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="rounded-lg border border-dashed bg-background p-3 text-xs text-muted-foreground">
                  当前尚未读取到可用参考图（教师演示空态或前格未就绪）。
                </p>
              )}
            </section>

            <section aria-label="当前待生成提示词" className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p id={`m2-l4-readonly-prompt-label-${slot}`} className="text-sm font-semibold">
                  当前提示词（只读）
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!lesson4}
                  onClick={() => void handleCopyPromptDraft()}
                  className="h-8 gap-1.5 text-xs"
                >
                  <Copy className="h-3.5 w-3.5" />
                  复制提示词
                </Button>
              </div>
              <pre
                aria-labelledby={`m2-l4-readonly-prompt-label-${slot}`}
                aria-readonly="true"
                className="max-h-60 max-w-full overflow-y-auto whitespace-pre-wrap break-words rounded-lg border bg-muted/35 p-3 font-sans text-xs leading-relaxed sm:text-sm"
              >
                {panel?.promptDraft.trim() ? panel.promptDraft : "（尚未整理提示词，可点上方「1. 画面与提示词」填写）"}
              </pre>
              {copyNotice && (
                <p role="status" className="break-words text-xs text-primary">
                  {copyNotice}
                </p>
              )}
            </section>

            <div className="flex max-w-full flex-wrap items-center justify-between gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => jumpToSubstep(1)}
                className="h-auto max-w-full shrink-0 whitespace-normal"
              >
                <ArrowLeft className="mr-1.5 h-4 w-4 shrink-0" />
                返回上一步
              </Button>
              <Button
                type="button"
                onClick={() => {
                  const nextReached = (rawStay.reached < 3 ? 3 : rawStay.reached) as PanelSubstep
                  rememberStay({ current: 3, reached: nextReached })
                }}
                className="h-auto max-w-full shrink-0 whitespace-normal"
              >
                下一步：添加图片
                <ArrowRight className="ml-1.5 h-4 w-4 shrink-0" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== 子步骤 3：添加图片并核对 ==================== */}
      <div hidden={currentSubstep !== 3} className="min-w-0 max-w-full">
        {isTeacherMode && (
          <section
            aria-label="教师预置图演示上传"
            className="mb-5 space-y-2.5 rounded-xl border border-amber-300 bg-amber-50/85 p-3.5 text-xs text-amber-950 shadow-sm sm:p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-amber-950">
                    教师讲台快捷演示 · 用教师预置图演示上传流程
                  </p>
                  {slot === "turn" ? (
                    <Badge className="bg-amber-600 text-[11px] text-white hover:bg-amber-600">
                      正式“转”附图已留存 · 台阶太亮是后来的对照
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="border-amber-500 bg-white text-[11px] text-amber-950">
                      正式“合” · 附图已留存
                    </Badge>
                  )}
                </div>
                <p className="break-words leading-relaxed text-amber-900/95">
                  {slot === "turn"
                    ? "不用在讲台现场找本地文件：可选正式“转”（turn-clear.jpg，附图是承和林禾参考）或对照图“台阶太亮”（turn-bright.jpg，底图是 turn-clear.png）。读取真实制作提示词后，演示“添加图片 → 勾选核对 → 保存进教师内存版本列表”。只有临时改勾选时，才出现课堂演练标记。"
                    : "读取预置正式“合”（ending-clear.jpg）。制作附图已经留存：同一间卧室的起，以及林禾参考。若在右侧临时改勾参考来源，会标成课堂演练，只留在教师内存中，不改这条记录。"}
                </p>

                {demoVariants.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5" role="group" aria-label="选择预置演示图片">
                    {demoVariants.map((variant) => {
                      const active = activeDemoVariant === variant.variantId
                      return (
                        <Button
                          key={variant.variantId}
                          type="button"
                          size="sm"
                          variant={active ? "default" : "outline"}
                          disabled={demoUploadBusy || submittingUpload}
                          onClick={() => setSelectedDemoVariant(variant.variantId)}
                          className={cn(
                            "h-7 gap-1 px-2.5 text-xs",
                            !active && "border-amber-400 bg-white text-amber-950 hover:bg-amber-100",
                          )}
                        >
                          <span>{variant.buttonLabel}</span>
                          <span className="opacity-85">· {variant.shortBadge}</span>
                        </Button>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={demoUploadBusy || submittingUpload}
                  onClick={() => void handleTeacherDemoUpload("fill")}
                  className="h-auto gap-1.5 whitespace-normal py-1.5 text-xs"
                >
                  {demoUploadBusy && lastDemoMode === "fill" ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      正在读取预置图…
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      用教师预置图演示上传流程
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={demoUploadBusy || submittingUpload}
                  onClick={() => void handleTeacherDemoUpload("instant")}
                  className="h-auto gap-1.5 whitespace-normal border-amber-500 bg-white py-1.5 text-xs text-amber-950 hover:bg-amber-100"
                >
                  {demoUploadBusy && lastDemoMode === "instant" ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      正在保存演示图…
                    </>
                  ) : (
                    "一键演示上传这张（直接保存进版本列表）"
                  )}
                </Button>
              </div>
            </div>

            {demoUploadNotice && !demoUploadError && (
              <p role="status" className="rounded-lg border border-amber-300 bg-white/90 px-3 py-2 text-xs leading-relaxed text-amber-950">
                {demoUploadNotice}
              </p>
            )}

            {demoUploadError && (
              <div
                role="alert"
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-950"
              >
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                  <div className="min-w-0 space-y-1">
                    <p className="break-words font-semibold">{demoUploadError}</p>
                    {demoUploadMissingAssets.length > 0 && (
                      <ul className="list-disc space-y-0.5 pl-5">
                        {demoUploadMissingAssets.map(item => (
                          <li key={item} className="break-all">缺少或无法读取教学素材：{item}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={demoUploadBusy || submittingUpload}
                  onClick={() => void handleTeacherDemoUpload(lastDemoMode)}
                  className="h-7 shrink-0 gap-1 border-red-400 bg-white px-2.5 text-xs text-red-900 hover:bg-red-100"
                >
                  <RefreshCw className="h-3 w-3" />
                  重试加载
                </Button>
              </div>
            )}
          </section>
        )}

        <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-2">
          {/* 左栏：选文件区 / 本地 contain 预览 + 正下方「本格已添加的图片」只读缩略图带 */}
          <div className="min-w-0 space-y-4">
            <section
              aria-label={`选择${meta.shortLabel}格图片文件`}
              className="min-w-0 space-y-3.5 rounded-xl border bg-card p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">选择「{meta.shortLabel}」格生成的图片</h2>
                <span className="text-xs text-muted-foreground">支持 PNG / JPEG / WebP</span>
              </div>

              <input
                ref={fileInputRef}
                id={`m2-l4-upload-input-${slot}`}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(event) => {
                  const picked = event.target.files?.[0] ?? null
                  event.target.value = ""
                  handleChooseFile(picked)
                }}
              />

              {!uploadDraft.file ? (
                <button
                  type="button"
                  disabled={!lesson4 || submittingUpload}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/45 bg-primary/5 px-4 py-6 text-center transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <ImagePlus className="h-7 w-7 text-primary" />
                  <span className="text-sm font-semibold text-primary">
                    点击选择一张「{meta.shortLabel}」格生成的图片
                  </span>
                  <span className="text-xs text-muted-foreground">
                    每次添加一张，在右侧如实核对实际使用的提示词与附图情况后保存（上传不会自动选定）
                  </span>
                </button>
              ) : (
                <div className="space-y-3 rounded-lg border bg-muted/20 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="min-w-0 flex-1 truncate text-xs font-medium">
                      待保存图片：{uploadDraft.file.name}（{Math.max(1, Math.round(uploadDraft.file.size / 1024))} KB）
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={submittingUpload}
                        onClick={() => fileInputRef.current?.click()}
                        className="h-7 px-2.5 text-xs"
                      >
                        更换待传文件
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={submittingUpload}
                        onClick={handleCancelPendingDraft}
                        className="h-7 gap-1 px-2 text-xs text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        取消本次选择
                      </Button>
                    </div>
                  </div>

                  <Lesson3ZoomableImage
                    status="ready"
                    url={uploadDraft.previewUrl}
                    alt={`待上传的「${meta.shortLabel}」格预览图`}
                    title={`待保存的「${meta.shortLabel}」格图片预览`}
                    caption={uploadDraft.file.name}
                    frameClassName="object-contain"
                    imgClassName="max-h-60"
                  />
                </div>
              )}

              {uploadDraft.statusMessage && (
                <div
                  role={uploadDraft.isError ? "alert" : "status"}
                  className={cn(
                    "rounded-lg border p-3 text-xs sm:text-sm",
                    uploadDraft.isError
                      ? "border-red-300 bg-red-50 text-red-800"
                      : "border-emerald-300 bg-emerald-50 text-emerald-950",
                  )}
                >
                  <p className="break-words font-medium">{uploadDraft.statusMessage}</p>
                </div>
              )}
            </section>

            {groups.readableIndexed.length > 0 && (
              <section
                aria-label={`本格已添加的图片（共 ${groups.readableIndexed.length} 张）`}
                className="min-w-0 space-y-3 rounded-xl border bg-card p-4 shadow-sm sm:p-5"
              >
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold">
                    {`本格已添加的图片（共 ${groups.readableIndexed.length} 张）`}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    已添加的图片都在这里，点右侧主按钮即可去选定最终画面；也可继续在上方添加新图对比。
                  </p>
                </div>

                <ul className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3">
                  {groups.readableIndexed.map(({ version, number }) => {
                    const vPreview = versionPreviews[version.id] ?? {
                      versionId: version.id,
                      status: "loading" as const,
                      url: null,
                      width: null,
                      height: null,
                    }
                    const isSelected = selectedSlotVersionId === version.id
                    const sampleDisclosure = isLesson4TeacherSamplePreloadedVersion(portfolio, version)
                      ? getLesson4TeacherSampleVersionDisclosure(version.id, bundle)
                      : null
                    const drillLabel = isTeacherMode ? (classroomDrillMarks[version.id] ?? null) : null
                    const vCaption = drillLabel
                      ?? (sampleDisclosure ? sampleDisclosure.referenceBadgeText : resolveLesson4AttachedBadgeText(version))
                    return (
                      <li
                        key={version.id}
                        className={cn(
                          "flex min-w-0 flex-col gap-2 rounded-lg border p-2.5",
                          isSelected ? "border-primary/60 bg-primary/[0.03]" : "bg-muted/15",
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-xs font-bold">v{number}</span>
                          <Badge
                            variant={isSelected ? "success" : "outline"}
                            className="px-1.5 py-0 text-[10px]"
                          >
                            {isSelected ? "当前选用" : "待选定"}
                          </Badge>
                        </div>

                        <Lesson3ZoomableImage
                          status={vPreview.status}
                          url={vPreview.url}
                          alt={`「${meta.shortLabel}」格已添加图片 v${number}`}
                          title={`「${meta.shortLabel}」格 · v${number}`}
                          caption={vCaption}
                          width={vPreview.width}
                          height={vPreview.height}
                          frameClassName="min-h-24 h-28 bg-background object-contain p-1.5"
                          imgClassName="max-h-24"
                        />
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}
          </div>

          {/* 右栏：A03 轮次漂移警告 + 完整逐张核对表单 + 按状态自动切换的主操作按钮 */}
          <div className="min-w-0 space-y-4 rounded-xl border bg-card p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">逐张如实核对本图生成记录</h2>
              {!uploadDraft.file && (
                <Badge variant="outline" className="text-xs">
                  先在左侧选图后填写
                </Badge>
              )}
            </div>

            {/* A03 轮次差异提示：仅在真正发生漂移时以课时 3 统一琥珀色警告框呈现 */}
            {drift.status === "drifted" && drift.message && (
              <div
                role="alert"
                aria-label="生成轮次差异提示"
                className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-semibold">检测到生成轮次的前格或角色依据发生了变化</p>
                    <p className="leading-relaxed text-amber-900">{drift.message}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={submittingUpload}
                    variant={uploadDraft.roundDecision === "keep-original-round" ? "default" : "outline"}
                    className={cn(
                      "h-auto whitespace-normal py-1.5 text-xs",
                      uploadDraft.roundDecision !== "keep-original-round" && "border-amber-400 bg-white text-amber-950 hover:bg-amber-100",
                    )}
                    onClick={() => handleSelectRoundDecision("keep-original-round")}
                  >
                    {uploadDraft.roundDecision === "keep-original-round" && (
                      <Check className="mr-1 h-3.5 w-3.5 shrink-0" />
                    )}
                    {LESSON4_KEEP_ROUND_LABEL}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={submittingUpload}
                    variant={uploadDraft.roundDecision === "start-new-round" ? "default" : "outline"}
                    className={cn(
                      "h-auto whitespace-normal py-1.5 text-xs",
                      uploadDraft.roundDecision !== "start-new-round" && "border-amber-400 bg-white text-amber-950 hover:bg-amber-100",
                    )}
                    onClick={() => handleSelectRoundDecision("start-new-round")}
                  >
                    {uploadDraft.roundDecision === "start-new-round" && (
                      <Check className="mr-1 h-3.5 w-3.5 shrink-0" />
                    )}
                    {LESSON4_NEW_ROUND_LABEL}
                  </Button>
                </div>

                <div className="border-t border-amber-200/80 pt-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={submittingUpload}
                    className="h-auto gap-1 whitespace-normal px-2 py-1 text-xs text-amber-900 hover:bg-amber-100/70"
                    onClick={handleRetargetAndBackToDownload}
                  >
                    <RefreshCw className="h-3 w-3 shrink-0" />
                    还没生图？直接刷新轮次并返回第 2 步下载最新参考图
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor={`m2-l4-actual-prompt-${slot}`}
                className="block text-xs font-semibold sm:text-sm"
              >
                本图实际使用的提示词（必填）
              </label>
              <p className="text-xs text-muted-foreground">
                选择本地图片时会自动带入当前提示词草稿；若你在外部工具里临时修改或删减过词句，请改成实际发给工具的那一段。
              </p>
              <Textarea
                id={`m2-l4-actual-prompt-${slot}`}
                rows={5}
                maxLength={8000}
                disabled={!uploadDraft.file || submittingUpload}
                placeholder="在左侧选择图片文件后，将自动带入当前提示词草稿供你核对或修改……"
                value={uploadDraft.actualPrompt}
                onChange={(event) => {
                  const val = event.target.value
                  setUploadDraft(prev => ({
                    ...prev,
                    actualPrompt: val,
                    cachedCapture: null,
                  }))
                }}
                className="max-w-full whitespace-pre-wrap break-words text-xs sm:text-sm"
              />
            </div>

            <label
              className={cn(
                "flex items-start gap-2 rounded-lg border bg-muted/20 p-3 text-xs sm:text-sm",
                !uploadDraft.file || submittingUpload ? "cursor-not-allowed opacity-60" : "cursor-pointer",
              )}
            >
              <input
                type="checkbox"
                className="mt-0.5 shrink-0"
                disabled={!uploadDraft.file || submittingUpload}
                checked={uploadDraft.promptChecked}
                onChange={(event) => {
                  const checked = event.target.checked
                  setUploadDraft(prev => ({
                    ...prev,
                    promptChecked: checked,
                  }))
                }}
              />
              <span className="font-medium leading-snug">
                我已核对：上面填写的就是生成这张图时实际使用的提示词
              </span>
            </label>

            <fieldset className="space-y-2 rounded-lg border bg-muted/20 p-3">
              <legend className="px-1 text-xs font-semibold sm:text-sm">
                本次实际附给外部工具的参考图（必选）
              </legend>
              <p className="text-xs text-muted-foreground">
                请按真实操作勾选本次附带的参考来源，或勾选下方“本次未附参考图”（二者互斥；多来源共用同一图片文件也会按槽位独立记录）。
              </p>

              {activeRoundSources.map((source) => {
                const pointer = pointerFromRoundSource(source)
                const checked = uploadDraft.attached.some(
                  item => item.role === pointer.role && item.versionId === pointer.versionId,
                )
                const labelText = source.role === "character-reference"
                  ? "附了本课角色参考图"
                  : `附了${LESSON4_SOURCE_ROLE_LABELS[source.role]}已选画面`
                return (
                  <label
                    key={`${pointer.role}:${pointer.versionId}`}
                    className={cn(
                      "flex items-start gap-2 rounded-md border bg-background p-2.5 text-xs sm:text-sm",
                      !uploadDraft.file || submittingUpload ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 shrink-0"
                      disabled={!uploadDraft.file || submittingUpload}
                      checked={checked}
                      onChange={event => handleToggleAttachedPointer(pointer, event.target.checked)}
                    />
                    <span className="min-w-0 flex-1 break-words font-medium">
                      {labelText}
                    </span>
                  </label>
                )
              })}

              <label
                className={cn(
                  "flex items-start gap-2 rounded-md border bg-background p-2.5 text-xs sm:text-sm",
                  !uploadDraft.file || submittingUpload ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                )}
              >
                <input
                  type="checkbox"
                  className="mt-0.5 shrink-0"
                  disabled={!uploadDraft.file || submittingUpload}
                  checked={uploadDraft.attachedNone}
                  onChange={event => handleToggleAttachedNone(event.target.checked)}
                />
                <span className="min-w-0 flex-1 break-words font-medium">
                  本次未附参考图
                </span>
              </label>

              {isTeacherMode && uploadDraft.teacherDemoVariant !== null && uploadDraft.attached.length > 0 && (
                <div
                  role="status"
                  data-teacher-classroom-drill=""
                  className="rounded-lg border border-amber-400 bg-amber-50 p-2.5 text-xs leading-relaxed text-amber-950"
                >
                  <p className="font-semibold">
                    {uploadDraft.teacherDemoVariant === "ending"
                      ? LESSON4_CLASSROOM_DRILL_ENDING_LABEL
                      : uploadDraft.teacherDemoVariant === "turn"
                        ? LESSON4_CLASSROOM_DRILL_TURN_LABEL
                        : LESSON4_CLASSROOM_DRILL_TURN_BRIGHT_LABEL}
                  </p>
                  <p className="mt-0.5 text-amber-900">
                    {uploadDraft.teacherDemoVariant === "ending"
                      ? "合图的历史附图已经留存（opening-clear.webp、linhe-reference.webp）。当前勾选只是课堂演练，不改写这条记录，也不进入学生档案。"
                      : uploadDraft.teacherDemoVariant === "turn"
                        ? "转图的历史附图已经留存（development-clear.webp、linhe-reference.webp）。当前勾选只留在教师内存中。"
                        : "对照图的历史底图是 turn-clear.png。当前勾选只作课堂操作演练，不改写这条记录。"}
                  </p>
                </div>
              )}
            </fieldset>

            <div className="space-y-1">
              <label
                htmlFor={`m2-l4-tool-name-${slot}`}
                className="block text-xs font-medium sm:text-sm"
              >
                使用的生成工具（选填，可留空）
              </label>
              <Input
                id={`m2-l4-tool-name-${slot}`}
                maxLength={80}
                disabled={!uploadDraft.file || submittingUpload}
                placeholder="例如：即梦 / 豆包 / 通义万相（不填也可以）"
                value={uploadDraft.toolLabel}
                onChange={(event) => {
                  const val = event.target.value
                  setUploadDraft(prev => ({
                    ...prev,
                    toolLabel: val,
                    cachedCapture: null,
                  }))
                }}
                className="text-xs sm:text-sm"
              />
            </div>

            {/* 底部按钮栏：左侧返回上一步，右侧按状态自动切换的主操作按钮（100% 复刻课时 3 三态逻辑） */}
            <div className="flex max-w-full flex-wrap items-center justify-between gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={submittingUpload}
                onClick={() => jumpToSubstep(2)}
                className="h-auto max-w-full shrink-0 whitespace-normal"
              >
                <ArrowLeft className="mr-1.5 h-4 w-4 shrink-0" />
                返回上一步
              </Button>

              {uploadDraft.file !== null ? (
                <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2.5">
                  {pendingSubmitHint && !submittingUpload && (
                    <p className="min-w-0 flex-1 break-words text-right text-xs text-muted-foreground">
                      {pendingSubmitHint}
                    </p>
                  )}
                  <Button
                    type="button"
                    disabled={!canSubmitUpload}
                    onClick={() => void handleConfirmAndSaveUpload()}
                    className="h-auto max-w-full shrink-0 whitespace-normal"
                  >
                    {submittingUpload ? (
                      <>
                        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                        正在保存版本…
                      </>
                    ) : (
                      "确认记录并保存这张"
                    )}
                  </Button>
                </div>
              ) : groups.readableIndexed.length > 0 ? (
                <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2.5">
                  <p className="min-w-0 flex-1 break-words text-right text-xs text-muted-foreground">
                    想多传一版对比可在左侧继续选图；若已传好，请点右侧按钮去选定本格画面。
                  </p>
                  <Button
                    type="button"
                    disabled={submittingUpload}
                    onClick={goToSelectSubstep}
                    className="h-auto max-w-full shrink-0 whitespace-normal"
                  >
                    {`去选定本格画面（已添加 ${groups.readableIndexed.length} 张）→`}
                  </Button>
                </div>
              ) : (
                <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2.5">
                  <p className="min-w-0 flex-1 break-words text-right text-xs text-muted-foreground">
                    请先在左侧点击选择一张本地生成的图片文件。
                  </p>
                  <Button
                    type="button"
                    disabled
                    className="h-auto max-w-full shrink-0 whitespace-normal"
                  >
                    确认记录并保存这张
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ==================== 子步骤 4：选定本格画面 ==================== */}
      <div hidden={currentSubstep !== 4} className="min-w-0 max-w-full">
        <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          {/* 左栏：本格全部已保存同源版本画廊（含旧图三态补核对与损坏版本拦截恢复提示） */}
          <div className="min-w-0">
            <Lesson4VersionList
              portfolio={portfolio}
              slot={slot}
              versionPreviews={versionPreviews}
              gateOptions={gateOptions}
              onJumpToAddStep={() => jumpToSubstep(3)}
            />
          </div>

          {/* 右栏：与课时 3 完全同款的本格选定状态摘要卡 */}
          <div className="min-w-0 space-y-4">
            <section
              aria-label={`${meta.orderLabel}选定状态`}
              className="space-y-3 rounded-xl border bg-card p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">{meta.orderLabel} · 选定确认</h2>
                {panelGateReady && selectedSlotVersionNumber !== null ? (
                  <Badge variant="success" className="gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    v{selectedSlotVersionNumber} 已就绪
                  </Badge>
                ) : selectedSlotVersionNumber !== null ? (
                  <Badge variant="warning">v{selectedSlotVersionNumber} 待复核</Badge>
                ) : (
                  <Badge variant="outline">尚未选定</Badge>
                )}
              </div>

              <div className="rounded-lg border bg-muted/20 p-3 text-xs sm:text-sm">
                <p className="text-xs font-medium text-muted-foreground">本格已确认的画面描述：</p>
                <p className="mt-1 whitespace-pre-wrap break-words leading-relaxed text-foreground">
                  {panel?.sceneDescription.trim() || "（尚未填写本格画面描述）"}
                </p>
              </div>
            </section>
          </div>
        </div>

        {/* 页面最底部关卡导航栏：左侧「上一关」，右侧缺项提示与主按钮「进入第 3 关 / 进入第 4 关」 */}
        <Lesson4ContinueButton
          prevStep={slot === "turn" ? 1 : 2}
          prevLabel="上一关"
          enabled={stepBlockReason === ""}
          toStep={meta.nextStepId}
          label={meta.continueLabel}
          hint={stepBlockReason}
          gateOptions={gateOptions}
          prepare={(current, now) => {
            const res = verifyModule2Lesson4PanelStepReady(current, slot, now, gateOptions)
            if (!res.ok) return { portfolio: current, error: res.reason }
            return { portfolio: res.portfolio, error: "" }
          }}
        />
      </div>
    </div>
  )
}
