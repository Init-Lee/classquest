/**
 * 文件说明：模块 2 课时 3 单格全流程工作台组件（第 2 关「画出第 1 格“起”」与第 3 关「画出第 2 格“承”」共用）。
 * 职责：承载单个漫画槽位（opening 或 development）的 4 步可点击子步骤闭环：1. 画面与提示词（左栏分镜便签、紧凑双列共同设定摘要及第 3 关默认折叠的第 1 格“起”成图对照；右栏唯一画面描述框、可编辑提示词草稿，并在教师样例模式下明确标识「课堂示范模板」） -> 2. 外部工具生成（左侧 3 张内联 SVG「示意图」；右侧单图/双参考图独立下载与只读提示词复制） -> 3. 添加图片并核对（左栏选图 contain 预览与已添加图片缩略图带，教师模式下提供「用教师预置图演示上传流程」真实预置 PNG 与 generation-log 记录演示；右栏逐张核对实际提示词与附图勾选） -> 4. 选定本格画面（复用 Lesson3VersionList 展示版本画廊、教师样例制作记录或旧图补核对）；并在教师模式下于第 2 关挂载 C1 对照、第 3 关挂载 C2 主讲 + C4 选讲对照。
 * 更新触发：当单格 4 小步交互、第 3 关双参考图下载与勾选契约、教师模式 C1/C2/C4 对照挂载、课堂示范模板标识或教师预置图演示上传逻辑变化时，需要同步更新本文件、panel-substep.ts 与相关回归测试。
 */

import { useEffect, useRef, useState } from "react"
import {
  AlertTriangle,
  ArrowRight,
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
import type { Module2Lesson3ImageUploadCapture } from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import {
  computeModule2Lesson3PanelGate,
  countModule2Lesson3PanelVersions,
  getModule2Lesson3EffectiveNarrative,
  getModule2Lesson3EffectiveReferenceVersion,
  getModule2Lesson3EffectiveReferenceVersionId,
  getModule2Lesson3EffectiveSettings,
  getModule2Lesson3NarrativeModification,
  isModule2Lesson3PromptDraftStale,
  module2Lesson3PanelDescriptionConfirmed,
  normalizeModule2Lesson3Text,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  confirmModule2Lesson3PanelDescription,
  setModule2Lesson3PromptDraft,
  setModule2Lesson3SceneDescription,
  verifyModule2Lesson3PanelStepReady,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import type { ImageVersion, Lesson3PanelSlot } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { uploadModule2Lesson3PanelImage } from "@/modules/module-2-ai-comic/features/assets/upload-panel-image"
import {
  assetExtension,
  sanitizeModule2PackageNamePart,
} from "@/modules/module-2-ai-comic/features/learning-package/package-contract"
import { MODULE2_LESSON3_PANEL_META } from "@/modules/module-2-ai-comic/lessons/lesson-3/config"
import {
  LESSON3_EXTERNAL_STEPS,
  LESSON3_PANEL_SUBSTEP_LABELS,
  LESSON3_PROMPT_MANUAL_TWEAK_NOTICE,
  LESSON3_PROMPT_STALE_NOTICE,
  LESSON3_STEP2_DESCRIPTION_GUIDE,
  LESSON3_STEP3_COMPARE_OPENING_HINT,
  LESSON3_STEP3_DUAL_REF_DOWNLOAD_HINT,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/copy"
import {
  lesson3Step2BlockReason,
  lesson3Step3BlockReason,
  resolveLesson3ReferenceBadgeText,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/guards"
import { useLesson3Assets } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-asset-check"
import {
  isPanelSubstepUnlocked,
  readPanelSubstepStay,
  resolveEffectivePanelSubstep,
  writePanelSubstepStay,
  type PanelSubstep,
  type PanelSubstepStay,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/panel-substep"
import { buildModule2Lesson3PromptDraftFromPortfolio } from "@/modules/module-2-ai-comic/lessons/lesson-3/prompt-draft"
import {
  Lesson3ContinueButton,
  Lesson3StepHeader,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/components/lesson3-chrome"
import { Lesson3ComparisonDeck } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ComparisonDeck"
import { Lesson3KnowledgePanel } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3KnowledgePanel"
import { Lesson3SharedSettingsCard } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3SharedSettingsCard"
import { Lesson3UpstreamDiffBanner } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3UpstreamDiffBanner"
import { Lesson3VersionList } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3VersionList"
import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"
import { useLesson3TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-teacher-sample-context"
import {
  getLesson3TeacherSampleVersionDisclosure,
  isLesson3TeacherSamplePreloadedVersion,
  LESSON3_CLASSROOM_PROMPT_TEMPLATE_BADGE,
  prepareLesson3TeacherUploadDemoPayload,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/teacher-sample"

interface PendingPanelUploadDraft {
  file: File | null
  previewUrl: string | null
  actualPrompt: string
  promptChecked: boolean
  /** 附图核对项默认必须全部为 false（未勾选任何项），严禁默认预选已附参考图。 */
  attachedCharacterRef: boolean
  attachedOpeningPanel: boolean
  attachedNone: boolean
  toolName: string
  statusMessage: string
  isError: boolean
  savedVersionNumber: number | null
  /** 同一份待传表单在重试或防连点时复用的稳定捕获快照（一旦表单任意字段变更立即清空）。 */
  cachedCapture: Module2Lesson3ImageUploadCapture | null
}

function createEmptyPendingUploadDraft(): PendingPanelUploadDraft {
  return {
    file: null,
    previewUrl: null,
    actualPrompt: "",
    promptChecked: false,
    attachedCharacterRef: false,
    attachedOpeningPanel: false,
    attachedNone: false,
    toolName: "",
    statusMessage: "",
    isError: false,
    savedVersionNumber: null,
    cachedCapture: null,
  }
}

function findSelectedOpeningEntry(
  versions: readonly ImageVersion[],
  selectedOpeningId: string | undefined,
): { version: ImageVersion; number: number } | null {
  if (!selectedOpeningId) return null
  const openingVersions = versions.filter(item => item.slot === "opening")
  const index = openingVersions.findIndex(item => item.id === selectedOpeningId)
  if (index < 0) return null
  return { version: openingVersions[index]!, number: index + 1 }
}

/* ---------------- 延续课时 2 第 3 关风格的 3 张紧凑内联 SVG 示意图 ---------------- */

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
        {LESSON3_PANEL_SUBSTEP_LABELS.map((item, index) => {
          const stepId = item.id as PanelSubstep
          const active = stepId === current
          const unlocked = isPanelSubstepUnlocked(stepId, {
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
              {index < LESSON3_PANEL_SUBSTEP_LABELS.length - 1 && (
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

export function Lesson3PanelWorkshop({ slot }: { slot: Lesson3PanelSlot }) {
  const {
    portfolio,
    isTeacherMode,
    updatePortfolio,
    readReferenceAsset,
    captureLesson3PanelImageUpload,
    submitPreparedImage,
    trackImageWork,
  } = useModule2State()
  const { gateOptions, versionPreviews } = useLesson3Assets()
  const { bundle, loadCompleteSample } = useLesson3TeacherSample()

  const meta = MODULE2_LESSON3_PANEL_META[slot]
  const portfolioId = portfolio?.id ?? ""
  const stayStorageKey = `${portfolioId}:${slot}`

  const [stayByKey, setStayByKey] = useState<Record<string, PanelSubstepStay>>({})
  const [step1Notice, setStep1Notice] = useState("")
  const [step1Error, setStep1Error] = useState("")
  const [copyNotice, setCopyNotice] = useState("")
  const [refDownloadNotice, setRefDownloadNotice] = useState("")
  const [openingDownloadNotice, setOpeningDownloadNotice] = useState("")
  const [uploadDraft, setUploadDraft] = useState<PendingPanelUploadDraft>(() => createEmptyPendingUploadDraft())
  const [submittingUpload, setSubmittingUpload] = useState(false)
  const [demoUploadBusy, setDemoUploadBusy] = useState(false)
  const [demoUploadNotice, setDemoUploadNotice] = useState("")
  const [demoUploadError, setDemoUploadError] = useState("")
  const [demoUploadMissingAssets, setDemoUploadMissingAssets] = useState<string[]>([])
  const [lastDemoMode, setLastDemoMode] = useState<"fill" | "instant">("fill")

  const submittingLockRef = useRef(false)
  const previewUrlsRef = useRef<Set<string>>(new Set())
  const fileInputRef = useRef<HTMLInputElement>(null)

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
    if (!portfolio?.lesson3 || !getModule2Lesson3EffectiveSettings(portfolio)) return
    const panel = portfolio.lesson3.panels[slot]
    if (panel.promptDraft !== "" || panel.promptDraftBasis !== null) return

    updatePortfolio((current) => {
      if (!current.lesson3 || !getModule2Lesson3EffectiveSettings(current)) return current
      const curPanel = current.lesson3.panels[slot]
      if (curPanel.promptDraft !== "" || curPanel.promptDraftBasis !== null) return current
      const initialDraft = buildModule2Lesson3PromptDraftFromPortfolio(current, slot)
      const updated = setModule2Lesson3PromptDraft(current, slot, initialDraft, { rebuildBasis: true })
      return updated.ok ? updated.portfolio : current
    })
  }, [portfolio, slot, updatePortfolio])

  if (!portfolio) return null

  const lesson3 = portfolio.lesson3
  const panel = lesson3?.panels[slot]
  const descriptionConfirmed = Boolean(panel && module2Lesson3PanelDescriptionConfirmed(panel))
  const savedVersionCount = countModule2Lesson3PanelVersions(portfolio, slot)
  const slotVersions = portfolio.imageVersions
    .filter(item => item.slot === slot)
    .map((version, index) => ({ version, number: index + 1 }))
  const panelGateReady = computeModule2Lesson3PanelGate(portfolio, slot, gateOptions)

  const storedStay: PanelSubstepStay | null = portfolioId
    ? (stayByKey[stayStorageKey] ?? readPanelSubstepStay(portfolioId, slot))
    : null
  const defaultStay: PanelSubstepStay = panelGateReady
    ? { current: 4, reached: 4 }
    : { current: 1, reached: 1 }
  const rawStay = storedStay ?? defaultStay
  const currentSubstep = resolveEffectivePanelSubstep({
    stay: rawStay,
    descriptionConfirmed,
    savedVersionCount,
    isTeacherMode,
  })

  const rememberStay = (next: PanelSubstepStay) => {
    if (portfolioId) writePanelSubstepStay(portfolioId, slot, next)
    setStayByKey(prev => ({ ...prev, [stayStorageKey]: next }))
  }

  const jumpToSubstep = (target: PanelSubstep) => {
    const unlocked = isPanelSubstepUnlocked(target, {
      stay: rawStay,
      descriptionConfirmed,
      savedVersionCount,
      isTeacherMode,
    })
    if (!unlocked) return
    const nextReached = (target > rawStay.reached ? target : rawStay.reached) as PanelSubstep
    rememberStay({ current: target, reached: nextReached })
  }

  const effectiveNarrative = getModule2Lesson3EffectiveNarrative(portfolio)
  const narrativeMod = getModule2Lesson3NarrativeModification(portfolio)
  const activeSentence = effectiveNarrative[slot]
  const activeSentenceModified = slot === "opening"
    ? narrativeMod.openingModified
    : narrativeMod.developmentModified

  const effectiveSettings = getModule2Lesson3EffectiveSettings(portfolio)
  const availableRef = getModule2Lesson3EffectiveReferenceVersion(portfolio, gateOptions)
  const refVersionId = getModule2Lesson3EffectiveReferenceVersionId(portfolio)
  const refPreview = refVersionId ? versionPreviews[refVersionId] : undefined

  // 实时比对输入框内的 promptDraft.trim() 与标准整理结果：仅当草稿非空且不一致（且非刚载入未改动的课堂示范模板）时渲染唯一琥珀色提示条
  const promptStale = isModule2Lesson3PromptDraftStale(portfolio, slot)
  const isTeachingSamplePortfolio = portfolio.sourceSnapshot?.isTeachingSample === true
  const demoPanelConfig = isTeachingSamplePortfolio ? (bundle?.demo.panels[slot] ?? null) : null
  const matchesClassroomTemplate = Boolean(
    isTeachingSamplePortfolio
    && demoPanelConfig
    && !promptStale
    && (panel?.promptDraft ?? "").trim() === demoPanelConfig.promptTemplate.trim(),
  )
  const currentPromptTrimmed = (panel?.promptDraft ?? "").trim()
  const canonicalPromptTrimmed = lesson3
    ? buildModule2Lesson3PromptDraftFromPortfolio(portfolio, slot).trim()
    : ""
  const showPromptRebuildBanner = Boolean(
    lesson3
    && currentPromptTrimmed !== ""
    && currentPromptTrimmed !== canonicalPromptTrimmed
    && !matchesClassroomTemplate,
  )
  const promptRebuildNoticeText = promptStale
    ? LESSON3_PROMPT_STALE_NOTICE
    : LESSON3_PROMPT_MANUAL_TWEAK_NOTICE

  // 第 3 关（development）参照第 2 关已选定的「第 1 格 · 起」真图与描述
  const openingSelectedEntry = slot === "development"
    ? findSelectedOpeningEntry(portfolio.imageVersions, portfolio.selectedVersions.opening)
    : null
  const availableOpeningVersion = (() => {
    if (slot !== "development" || !openingSelectedEntry) return null
    const ver = openingSelectedEntry.version
    if (gateOptions.readabilityVerified === false) return null
    if (!portfolio.assetIds.includes(ver.mainAssetId) || !portfolio.assetIds.includes(ver.originalAssetId)) {
      return null
    }
    if (
      gateOptions.readableAssetIds
      && (!gateOptions.readableAssetIds.has(ver.mainAssetId) || !gateOptions.readableAssetIds.has(ver.originalAssetId))
    ) {
      return null
    }
    return ver
  })()
  const openingPreview = openingSelectedEntry
    ? (versionPreviews[openingSelectedEntry.version.id] ?? {
        versionId: openingSelectedEntry.version.id,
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
  const openingConfirmedDescription = lesson3?.panels.opening.sceneDescription ?? ""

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
      const res = setModule2Lesson3SceneDescription(current, slot, value, gateOptions)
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
      const res = setModule2Lesson3PromptDraft(current, slot, value)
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
      if (!current.lesson3) return current
      const rebuilt = buildModule2Lesson3PromptDraftFromPortfolio(current, slot)
      const res = setModule2Lesson3PromptDraft(current, slot, rebuilt, { rebuildBasis: true })
      if (!res.ok) {
        setStep1Error(res.reason)
        return current
      }
      setStep1Notice(`已按最新画面描述与本课共同设定重新整理「${meta.shortLabel}」格提示词。`)
      return res.portfolio
    })
  }

  const descriptionNonEmpty = Boolean(panel && normalizeModule2Lesson3Text(panel.sceneDescription) !== "")

  const handleConfirmStep1AndNext = () => {
    setStep1Error("")
    setStep1Notice("")
    if (!lesson3) {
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
      if (!current.lesson3) return current
      let next = current
      // 若 promptDraft 为空，自动按当前描述与设定组装填入；若已有非空提示词则完整保留学生微调
      if (normalizeModule2Lesson3Text(next.lesson3!.panels[slot].promptDraft) === "") {
        const assembled = buildModule2Lesson3PromptDraftFromPortfolio(next, slot)
        const draftRes = setModule2Lesson3PromptDraft(next, slot, assembled, { rebuildBasis: true })
        if (draftRes.ok) next = draftRes.portfolio
      }
      const confirmed = confirmModule2Lesson3PanelDescription(next, slot, now, gateOptions)
      if (!confirmed.ok) {
        if (!isTeacherMode) {
          failReason = confirmed.reason
          return current
        }
        return next
      }
      return confirmed.portfolio
    })

    if (failReason) {
      setStep1Error(failReason)
      return
    }

    const nextReached = (rawStay.reached < 2 ? 2 : rawStay.reached) as PanelSubstep
    rememberStay({ current: 2, reached: nextReached })
  }

  const handleCopyPromptDraft = async () => {
    const text = portfolio.lesson3?.panels[slot].promptDraft ?? ""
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

  const handleDownloadReferenceImage = async () => {
    setRefDownloadNotice("")
    if (!availableRef) {
      setRefDownloadNotice("当前读不到本课角色参考图，请回第 1 关检查更换或导入学习包。")
      return
    }
    try {
      const stored = (await readReferenceAsset(availableRef.originalAssetId))
        ?? (await readReferenceAsset(availableRef.mainAssetId))
      if (!stored) {
        setRefDownloadNotice("暂时读不到角色参考图文件，请回第 1 关重新上传或导入之前保存的学习包。")
        return
      }
      const ext = assetExtension(stored.mime)
      const roleName = sanitizeModule2PackageNamePart(effectiveSettings?.characterLabel || "角色参考图")
      const objectUrl = URL.createObjectURL(stored.blob)
      try {
        const anchor = document.createElement("a")
        anchor.href = objectUrl
        anchor.download = `课时3_${roleName}_参考图.${ext}`
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
        setRefDownloadNotice("角色参考图已开始下载，可在外部绘图工具中作为参考图上传。")
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
      }
    } catch {
      setRefDownloadNotice("下载角色参考图未成功，请重试。")
    }
  }

  const handleDownloadOpeningImage = async () => {
    setOpeningDownloadNotice("")
    if (!openingSelectedEntry) {
      setOpeningDownloadNotice("当前尚未选定第 1 格“起”画面，请先回第 2 关选定。")
      return
    }
    try {
      const stored = (await readReferenceAsset(openingSelectedEntry.version.mainAssetId))
        ?? (await readReferenceAsset(openingSelectedEntry.version.originalAssetId))
      if (!stored) {
        setOpeningDownloadNotice("暂时读不到第 1 格“起”画面文件，请回第 2 关检查或导入之前保存的学习包。")
        return
      }
      const ext = assetExtension(stored.mime)
      const objectUrl = URL.createObjectURL(stored.blob)
      try {
        const anchor = document.createElement("a")
        anchor.href = objectUrl
        anchor.download = `第1格-起-参考画面.${ext}`
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
        setOpeningDownloadNotice("第 1 格“起”画面已开始下载，可在外部绘图工具中作为参考画面上传。")
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
      }
    } catch {
      setOpeningDownloadNotice("下载第 1 格“起”画面未成功，请重试。")
    }
  }

  const handleChooseFile = (pickedFile: File | null) => {
    if (!pickedFile) return
    const seedPrompt = portfolio.lesson3?.panels[slot].promptDraft ?? ""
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
        attachedCharacterRef: false,
        attachedOpeningPanel: false,
        attachedNone: false,
        toolName: prev.toolName,
        statusMessage: "",
        isError: false,
        savedVersionNumber: null,
        cachedCapture: null,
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

  const hasAnyRefChoice = uploadDraft.attachedNone
    || uploadDraft.attachedCharacterRef
    || (slot === "development" && uploadDraft.attachedOpeningPanel)

  const refChoiceValid = (() => {
    if (!hasAnyRefChoice) return false
    if (uploadDraft.attachedNone) {
      return !uploadDraft.attachedCharacterRef && !uploadDraft.attachedOpeningPanel
    }
    if (uploadDraft.attachedCharacterRef && !availableRef) return false
    if (slot === "development" && uploadDraft.attachedOpeningPanel && !availableOpeningVersion) return false
    return true
  })()

  const canSubmitUpload = Boolean(
    uploadDraft.file !== null
    && normalizeModule2Lesson3Text(uploadDraft.actualPrompt) !== ""
    && uploadDraft.promptChecked
    && refChoiceValid
    && !submittingUpload,
  )

  const pendingSubmitHint = (() => {
    if (!uploadDraft.file) return "请先在左侧点击选择一张本地生成的图片文件。"
    if (normalizeModule2Lesson3Text(uploadDraft.actualPrompt) === "") {
      return "请填写生成这张图实际使用的提示词。"
    }
    if (!uploadDraft.promptChecked) {
      return "请勾选核对确认复选框，确认上方为本图实际使用的提示词。"
    }
    if (!hasAnyRefChoice) {
      return slot === "opening"
        ? "请如实选择本次生成是否附了本课的角色参考图。"
        : "请如实勾选本次生成附给外部工具的参考图（或勾选“本次未附参考图”）。"
    }
    if (uploadDraft.attachedCharacterRef && !availableRef) {
      return "当前没有可用的角色参考图，请取消该勾选或回第 1 关检查参考图。"
    }
    if (slot === "development" && uploadDraft.attachedOpeningPanel && !availableOpeningVersion) {
      return "当前没有可用的第 1 格“起”已选画面，请取消该勾选或回第 2 关检查选图。"
    }
    return ""
  })()

  const handleConfirmAndSaveUpload = async () => {
    const frozenSlot = slot
    const frozenDraft = uploadDraft
    if (!frozenDraft.file || submittingLockRef.current) return
    if (normalizeModule2Lesson3Text(frozenDraft.actualPrompt) === "" || !frozenDraft.promptChecked) return

    const hasSelection = frozenDraft.attachedNone
      || frozenDraft.attachedCharacterRef
      || (frozenSlot === "development" && frozenDraft.attachedOpeningPanel)
    if (!hasSelection) return

    let frozenRefIds: string[] = []
    if (!frozenDraft.attachedNone) {
      const rawIds: string[] = []
      if (frozenDraft.attachedCharacterRef) {
        if (!availableRef) {
          setUploadDraft(prev => ({
            ...prev,
            statusMessage: "当前读不到本课角色参考图，无法记为已附角色参考图，请核对后再试。",
            isError: true,
          }))
          return
        }
        rawIds.push(availableRef.mainAssetId)
      }
      if (frozenSlot === "development" && frozenDraft.attachedOpeningPanel) {
        if (!availableOpeningVersion) {
          setUploadDraft(prev => ({
            ...prev,
            statusMessage: "当前读不到第 1 格“起”已选画面，无法记为已附“起”画面，请核对后再试。",
            isError: true,
          }))
          return
        }
        rawIds.push(availableOpeningVersion.mainAssetId)
      }
      frozenRefIds = [...new Set(rawIds)]
    }

    submittingLockRef.current = true
    setSubmittingUpload(true)
    setUploadDraft(prev => ({
      ...prev,
      statusMessage: "正在检查并保存图片……",
      isError: false,
      savedVersionNumber: null,
    }))

    let capturedForRetry: Module2Lesson3ImageUploadCapture | null = frozenDraft.cachedCapture

    try {
      const result = await uploadModule2Lesson3PanelImage({
        file: frozenDraft.file,
        input: {
          slot: frozenSlot,
          prompt: frozenDraft.actualPrompt,
          referenceAssetIds: frozenRefIds,
          toolName: frozenDraft.toolName,
        },
        captureUpload: (req) => {
          if (capturedForRetry) {
            return { ok: true, capture: capturedForRetry }
          }
          const created = captureLesson3PanelImageUpload(req)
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
        // 失败完整保留本地预览与全部已填核对项，缓存同一 operationId 供安全重试
        setUploadDraft(prev => ({
          ...prev,
          cachedCapture: capturedForRetry,
          statusMessage: result.message || result.studentMessages.saveFailed,
          isError: true,
          savedVersionNumber: null,
        }))
        return
      }

      // 计算刚保存成功的版本号 vN；上传绝不自动选定
      const savedPortfolio = result.portfolio
      const slotList = savedPortfolio
        ? savedPortfolio.imageVersions.filter(v => v.slot === frozenSlot)
        : []
      const idx = result.versionId ? slotList.findIndex(v => v.id === result.versionId) : -1
      const versionNumber = idx >= 0 ? idx + 1 : slotList.length || (savedVersionCount + 1)

      setUploadDraft((prev) => {
        revokePreviewUrl(prev.previewUrl)
        return {
          ...createEmptyPendingUploadDraft(),
          statusMessage: `已保存为 v${versionNumber}（新上传图片不会自动选定，请点右侧按钮去选定本格画面）。`,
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

  /**
   * 教师在子步骤 3「添加图片并核对」演示预置图上传：
   * - mode = "fill"：读取真实 PNG 转为 File 填入左侧预览，并在右侧填入 generation-log.json 真实制作提示词，供老师现场勾选核对并点击“确认记录并保存这张”；
   * - mode = "instant"：直接通过 uploadModule2Lesson3PanelImage 真实图片准备 + 教师内存协调器提交保存为新版本。
   */
  const handleTeacherDemoUpload = async (mode: "fill" | "instant") => {
    if (!isTeacherMode || demoUploadBusy || submittingLockRef.current) return
    setLastDemoMode(mode)
    setDemoUploadBusy(true)
    setDemoUploadNotice("")
    setDemoUploadError("")
    setDemoUploadMissingAssets([])

    try {
      // 若教师尚未在空白演示表单中载入基础小说与设定，先装入完整样例上下文并保持停留在子步骤 3
      if (!portfolio.sourceSnapshot) {
        const loaded = await loadCompleteSample()
        if (!loaded) {
          setDemoUploadError("尚未能载入基础教学样例上下文，请查看上方缺素材提示并重试。")
          return
        }
        rememberStay({ current: 3, reached: 4 })
      }

      const prepared = await prepareLesson3TeacherUploadDemoPayload(slot, { cachedBundle: bundle })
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
            attachedCharacterRef: false,
            attachedOpeningPanel: false,
            attachedNone: false,
            toolName: "",
            statusMessage: "",
            isError: false,
            savedVersionNumber: null,
            cachedCapture: null,
          }
        })
        setDemoUploadNotice(
          `已将教师预置图 ${payload.imageMeta.file} 及其 generation-log.json 真实制作提示词填入待核对表单。${payload.historicalReferenceDisclosure}`,
        )
        return
      }

      // mode === "instant"：直接走真实的 uploadModule2Lesson3PanelImage 准备与教师内存保存通路
      submittingLockRef.current = true
      setSubmittingUpload(true)
      try {
        const result = await uploadModule2Lesson3PanelImage({
          file: payload.file,
          input: {
            slot,
            prompt: payload.actualProductionPrompt,
            referenceAssetIds: payload.honestReferenceAssetIds,
            note: payload.note,
          },
          captureUpload: captureLesson3PanelImageUpload,
          submit: submitPreparedImage,
          trackWork: trackImageWork,
        })

        if (result.status !== "saved") {
          setDemoUploadError(result.message || result.studentMessages.saveFailed)
          return
        }

        const savedPortfolio = result.portfolio
        const slotList = savedPortfolio
          ? savedPortfolio.imageVersions.filter(v => v.slot === slot)
          : []
        const idx = result.versionId ? slotList.findIndex(v => v.id === result.versionId) : -1
        const versionNumber = idx >= 0 ? idx + 1 : slotList.length || (savedVersionCount + 1)

        setUploadDraft((prev) => {
          revokePreviewUrl(prev.previewUrl)
          return {
            ...createEmptyPendingUploadDraft(),
            statusMessage: `已通过真实图片准备通路将教师预置图 ${payload.imageMeta.file} 保存为 v${versionNumber}（记录来自 generation-log.json 真实制作提示词，未自动选定；可点右侧按钮去第 4 小步点“选用这张”）。`,
            isError: false,
            savedVersionNumber: versionNumber,
          }
        })
        setDemoUploadNotice(payload.historicalReferenceDisclosure)
      } finally {
        submittingLockRef.current = false
        setSubmittingUpload(false)
      }
    } finally {
      setDemoUploadBusy(false)
    }
  }

  const stepBlockReason = slot === "opening"
    ? lesson3Step2BlockReason(portfolio, gateOptions)
    : lesson3Step3BlockReason(portfolio, gateOptions)

  const selectedSlotVersionId = portfolio.selectedVersions[slot] ?? null
  const selectedSlotIndex = selectedSlotVersionId
    ? slotVersions.findIndex(item => item.version.id === selectedSlotVersionId)
    : -1
  const selectedSlotVersionNumber = selectedSlotIndex >= 0 ? selectedSlotIndex + 1 : null

  return (
    <div className="min-w-0 max-w-full">
      <Lesson3KnowledgePanel stepId={meta.stepId} />
      <Lesson3UpstreamDiffBanner portfolio={portfolio} gateOptions={gateOptions} currentStep={meta.stepId} />

      <Lesson3StepHeader
        step={meta.stepId}
        title={meta.stepTitle}
        lead={meta.stepLead}
      />

      {isTeacherMode && <Lesson3ComparisonDeck stepId={meta.stepId} />}

      <PanelSubstepNav
        slotLabel={meta.shortLabel}
        current={currentSubstep}
        stay={rawStay}
        descriptionConfirmed={descriptionConfirmed}
        savedVersionCount={savedVersionCount}
        isTeacherMode={isTeacherMode}
        onSelect={jumpToSubstep}
      />

      {/* ==================== 子步骤 1：画面与提示词 ==================== */}
      <div hidden={currentSubstep !== 1} className="min-w-0 max-w-full">
        <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-2">
          {/* 左栏：本格分镜句便签 -> 紧凑双列共同设定摘要 ->（第 3 关专属）默认收起折叠的上一关第 1 格「起」对照卡片 */}
          <div className="min-w-0 space-y-4">
            <section
              aria-label={`${meta.orderLabel}分镜任务`}
              className={cn(
                "space-y-2 rounded-xl border p-4 shadow-sm",
                slot === "opening"
                  ? "border-sky-200 bg-sky-50/80 dark:border-sky-900 dark:bg-sky-950/35"
                  : "border-indigo-200 bg-indigo-50/80 dark:border-indigo-900 dark:bg-indigo-950/35",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold text-white",
                      slot === "opening" ? "bg-sky-600" : "bg-indigo-600",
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
            </section>

            <Lesson3SharedSettingsCard portfolio={portfolio} compact />

            {slot === "development" && (
              <details
                aria-label="第 1 格起成图对照"
                className="group rounded-xl border border-sky-200 bg-card p-3.5 shadow-sm dark:border-sky-900"
              >
                <summary className="flex cursor-pointer select-none flex-wrap items-center justify-between gap-2 text-xs font-semibold text-sky-950 sm:text-sm dark:text-sky-100">
                  <span>
                    {`查看上一关已选定：第 1 格“起”${openingSelectedEntry ? `（v${openingSelectedEntry.number}）` : "（尚未选定）"}`}
                  </span>
                  <span className="text-xs font-normal text-muted-foreground">
                    <span className="group-open:hidden">展开对照</span>
                    <span className="hidden group-open:inline">收起</span>
                  </span>
                </summary>

                <div className="mt-3 space-y-3 border-t pt-3">
                  {openingSelectedEntry && (() => {
                    const openingDisclosure = isLesson3TeacherSamplePreloadedVersion(portfolio, openingSelectedEntry.version)
                      ? getLesson3TeacherSampleVersionDisclosure(openingSelectedEntry.version.id, bundle)
                      : null
                    const openingBadge = openingDisclosure
                      ? openingDisclosure.referenceBadgeText
                      : resolveLesson3ReferenceBadgeText(openingSelectedEntry.version, portfolio)
                    return (
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="text-[11px]">
                          v{openingSelectedEntry.number} · {openingBadge}
                        </Badge>
                      </div>
                    )
                  })()}

                  <p className="rounded-lg border border-sky-200/80 bg-sky-50/70 px-3 py-2 text-xs leading-relaxed text-sky-950 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100">
                    {LESSON3_STEP3_COMPARE_OPENING_HINT}
                  </p>

                  <Lesson3ZoomableImage
                    status={openingPreview.status}
                    url={openingPreview.url}
                    alt={
                      openingSelectedEntry && isLesson3TeacherSamplePreloadedVersion(portfolio, openingSelectedEntry.version)
                        ? (bundle?.imagesById["opening-clear"]?.alt ?? "第 1 格「起」已选定成图")
                        : "第 1 格「起」已选定成图"
                    }
                    title={`第 1 格 · 起${openingSelectedEntry ? `（v${openingSelectedEntry.number}）` : ""}`}
                    caption={openingConfirmedDescription || effectiveNarrative.opening}
                    width={openingPreview.width}
                    height={openingPreview.height}
                    imgClassName="max-h-56"
                  />

                  <div className="rounded-lg border bg-muted/20 p-2.5 text-xs">
                    <p className="font-medium text-muted-foreground">第 1 格「起」的画面描述：</p>
                    <p className="mt-1 whitespace-pre-wrap break-words leading-relaxed text-foreground">
                      {openingConfirmedDescription.trim() || "（第 1 格尚未填写画面描述）"}
                    </p>
                  </div>
                </div>
              </details>
            )}
          </div>

          {/* 右栏：唯一一个「这一格要画出的画面」文本框 + 提示词上方唯一按需出现的黄色重整条 + 可编辑提示词框 + 右下主按钮 */}
          <div className="min-w-0 space-y-4 rounded-xl border bg-card p-4 shadow-sm sm:p-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={`m2-l3-scene-desc-${slot}`}
                  className="block text-sm font-semibold"
                >
                  这一格要画出的画面（{meta.orderLabel}）
                </label>
                <Badge variant={descriptionConfirmed ? "success" : (descriptionNonEmpty ? "secondary" : "outline")}>
                  {descriptionConfirmed ? "画面已确认" : (descriptionNonEmpty ? "已填写·待确认" : "待填写")}
                </Badge>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {LESSON3_STEP2_DESCRIPTION_GUIDE}
              </p>
              <Textarea
                id={`m2-l3-scene-desc-${slot}`}
                rows={4}
                maxLength={2000}
                disabled={!lesson3}
                placeholder={`把「${meta.shortLabel}」这一格定格成一个具体瞬间，写清谁在哪里、正在做什么、必须看见什么关键物……`}
                value={panel?.sceneDescription ?? ""}
                onChange={event => handleSceneDescriptionChange(event.target.value)}
                className="max-w-full whitespace-pre-wrap break-words"
              />
            </div>

            <div className="space-y-2 border-t pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={`m2-l3-prompt-draft-${slot}`}
                  className="block text-sm font-semibold"
                >
                  用于生成的提示词
                </label>
                {isTeachingSamplePortfolio && (
                  <Badge className="bg-amber-600 text-[11px] text-white hover:bg-amber-600">
                    {LESSON3_CLASSROOM_PROMPT_TEMPLATE_BADGE}
                  </Badge>
                )}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {isTeachingSamplePortfolio
                  ? `${demoPanelConfig?.promptTemplateStatus ?? "中文课堂示范模板，用于讲解学生怎样组织提示词，不冒充样例图的原始制作提示词"}（样例图的真实英文制作记录见已保存版本卡片与 generation-log.json）。`
                  : "系统已结合你的共同设定与本格画面整理提示词，可直接微调；修改画面描述后不会静默覆盖你手改的文字，有差异时可在下方提示条中一键重新整理。"}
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
                id={`m2-l3-prompt-draft-${slot}`}
                rows={7}
                maxLength={8000}
                disabled={!lesson3}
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
                disabled={!isTeacherMode && (!lesson3 || !descriptionNonEmpty)}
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
          {/* 左栏：3 张紧凑内联示意图卡片（标「示意图」） */}
          <div className="min-w-0 space-y-3">
            <h2 className="text-base font-semibold">到外部工具生成「{meta.shortLabel}」格的三步</h2>
            <ol aria-label="到外部工具生成的三步" className="space-y-3">
              {LESSON3_EXTERNAL_STEPS.map((item) => {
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

          {/* 右栏：第 2 关单张角色参考图下载 / 第 3 关双参考图并排独立下载 + 只读提示词复制 + 右下主按钮 */}
          <div className="min-w-0 space-y-4 rounded-xl border bg-card p-4 shadow-sm sm:p-5">
            {slot === "opening" ? (
              <section aria-label="本课角色参考图" className="space-y-2.5 rounded-lg border bg-muted/15 p-3.5">
                <h2 className="text-sm font-semibold">本课角色参考图</h2>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  若外部绘图工具支持参考图，请把这张角色参考图下载后一并上传给工具，稳住主角长相与衣服。
                </p>
                <Lesson3ZoomableImage
                  status={refPreview?.status ?? "missing"}
                  url={refPreview?.url ?? null}
                  alt="本课角色参考图"
                  title="本课角色参考图"
                  caption={effectiveSettings?.characterLabel ? `角色：${effectiveSettings.characterLabel}` : undefined}
                  width={refPreview?.width}
                  height={refPreview?.height}
                  frameClassName="min-h-32 p-2"
                  imgClassName="max-h-40"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!availableRef}
                  onClick={() => void handleDownloadReferenceImage()}
                  className="h-8 w-full gap-1.5 bg-background text-xs sm:w-auto"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  下载图片
                </Button>
                {refDownloadNotice && (
                  <p role="status" className="break-words text-xs text-muted-foreground">
                    {refDownloadNotice}
                  </p>
                )}
              </section>
            ) : (
              <section aria-label="第 2 格生成参考图片" className="space-y-3 rounded-lg border bg-muted/15 p-3.5">
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold">可用于生成的参考图片</h2>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {LESSON3_STEP3_DUAL_REF_DOWNLOAD_HINT}
                  </p>
                </div>

                <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                  {/* 左卡：本课角色参考图 */}
                  <div className="flex min-w-0 flex-col justify-between gap-2.5 rounded-lg border bg-background p-3">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold sm:text-sm">本课角色参考图</p>
                      <Lesson3ZoomableImage
                        status={refPreview?.status ?? "missing"}
                        url={refPreview?.url ?? null}
                        alt="本课角色参考图"
                        title="本课角色参考图"
                        caption={effectiveSettings?.characterLabel ? `角色：${effectiveSettings.characterLabel}` : undefined}
                        width={refPreview?.width}
                        height={refPreview?.height}
                        frameClassName="min-h-32 h-36 p-2"
                        imgClassName="max-h-32"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!availableRef}
                        onClick={() => void handleDownloadReferenceImage()}
                        className="h-8 w-full gap-1.5 text-xs"
                      >
                        <Download className="h-3.5 w-3.5 shrink-0" />
                        下载角色参考图
                      </Button>
                      {refDownloadNotice && (
                        <p role="status" className="break-words text-xs text-muted-foreground">
                          {refDownloadNotice}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 右卡：第 1 格“起”已选画面 */}
                  <div className="flex min-w-0 flex-col justify-between gap-2.5 rounded-lg border bg-background p-3">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <p className="text-xs font-semibold sm:text-sm">第 1 格“起”已选画面</p>
                        {openingSelectedEntry && (
                          <Badge variant="secondary" className="text-[11px]">
                            v{openingSelectedEntry.number}
                          </Badge>
                        )}
                      </div>
                      <Lesson3ZoomableImage
                        status={openingPreview.status}
                        url={openingPreview.url}
                        alt="第 1 格“起”已选画面"
                        title={`第 1 格“起”已选画面${openingSelectedEntry ? `（v${openingSelectedEntry.number}）` : ""}`}
                        caption={openingConfirmedDescription || effectiveNarrative.opening}
                        width={openingPreview.width}
                        height={openingPreview.height}
                        frameClassName="min-h-32 h-36 p-2"
                        imgClassName="max-h-32"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!availableOpeningVersion}
                        onClick={() => void handleDownloadOpeningImage()}
                        className="h-8 w-full gap-1.5 text-xs"
                      >
                        <Download className="h-3.5 w-3.5 shrink-0" />
                        下载“起”画面
                      </Button>
                      {openingDownloadNotice && (
                        <p role="status" className="break-words text-xs text-muted-foreground">
                          {openingDownloadNotice}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            <section aria-label="当前待生成提示词" className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p id={`m2-l3-readonly-prompt-label-${slot}`} className="text-sm font-semibold">
                    当前提示词（只读）
                  </p>
                  {isTeachingSamplePortfolio && (
                    <Badge className="bg-amber-600 text-[11px] text-white hover:bg-amber-600">
                      {LESSON3_CLASSROOM_PROMPT_TEMPLATE_BADGE}
                    </Badge>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!lesson3}
                  onClick={() => void handleCopyPromptDraft()}
                  className="h-8 gap-1.5 text-xs"
                >
                  <Copy className="h-3.5 w-3.5" />
                  复制提示词
                </Button>
              </div>
              <pre
                aria-labelledby={`m2-l3-readonly-prompt-label-${slot}`}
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

            <div className="flex max-w-full flex-wrap items-center justify-end gap-2.5 pt-2">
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
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-amber-950">
                    教师讲台快捷演示 · 用教师预置图演示上传流程
                  </p>
                  {slot === "opening" ? (
                    <Badge className="bg-amber-600 text-[11px] text-white hover:bg-amber-600">
                      推荐重点演示 · 正式“起”制作记录完整
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="border-amber-500 bg-white text-[11px] text-amber-950">
                      正式“承” · 历史参考 upstream-panel03.png
                    </Badge>
                  )}
                </div>
                <p className="break-words leading-relaxed text-amber-900/95">
                  {slot === "opening"
                    ? "不用在讲台电脑现场找本地文件：点击即可读取预置正式“起”（opening-clear.png）及 generation-log.json 真实制作提示词，完整演示“添加图片 → 核对记录 → 保存版本 → 去第 4 小步点选用这张”。"
                    : "读取预置正式“承”（development-clear.png）及 generation-log.json 真实制作提示词（注：该素材制作当时的历史参考图为 provenance/upstream-panel03.png，并非本轮 linhe-reference.png 或第 1 格成图，演示核对时请如实勾选“本次未附参考图”）。"}
                </p>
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
                id={`m2-l3-upload-input-${slot}`}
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
                  disabled={!lesson3 || submittingUpload}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/45 bg-primary/5 px-4 py-6 text-center transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <ImagePlus className="h-7 w-7 text-primary" />
                  <span className="text-sm font-semibold text-primary">
                    点击选择一张「{meta.shortLabel}」格生成的图片
                  </span>
                  <span className="text-xs text-muted-foreground">
                    每次添加一张，在右侧如实核对实际使用的提示词与附图情况后保存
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

            {slotVersions.length > 0 && (
              <section
                aria-label={`本格已添加的图片（共 ${slotVersions.length} 张）`}
                className="min-w-0 space-y-3 rounded-xl border bg-card p-4 shadow-sm sm:p-5"
              >
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold">
                    {`本格已添加的图片（共 ${slotVersions.length} 张）`}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    已添加的图片都在这里，点右侧主按钮即可去选定最终画面；也可继续在上方添加新图对比。
                  </p>
                </div>

                <ul className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3">
                  {slotVersions.map(({ version, number }) => {
                    const vPreview = versionPreviews[version.id] ?? {
                      versionId: version.id,
                      status: "loading" as const,
                      url: null,
                      width: null,
                      height: null,
                    }
                    const isSelected = selectedSlotVersionId === version.id
                    const vDisclosure = isLesson3TeacherSamplePreloadedVersion(portfolio, version)
                      ? getLesson3TeacherSampleVersionDisclosure(version.id, bundle)
                      : null
                    const vCaption = vDisclosure
                      ? vDisclosure.referenceBadgeText
                      : resolveLesson3ReferenceBadgeText(version, portfolio)
                    const vAlt = vDisclosure
                      ? (bundle?.imagesById[vDisclosure.manifestAssetId]?.alt ?? `「${meta.shortLabel}」格已添加图片 v${number}`)
                      : `「${meta.shortLabel}」格已添加图片 v${number}`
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
                          alt={vAlt}
                          title={`「${meta.shortLabel}」格 · v${number}`}
                          caption={vCaption}
                          width={vPreview.width}
                          height={vPreview.height}
                          frameClassName="min-h-24 h-28 bg-background p-1.5"
                          imgClassName="max-h-24"
                        />
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}
          </div>

          {/* 右栏：完整逐张核对表单 + 右下角按状态自动切换的主操作按钮 */}
          <div className="min-w-0 space-y-4 rounded-xl border bg-card p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">逐张如实核对本图生成记录</h2>
              {!uploadDraft.file && (
                <Badge variant="outline" className="text-xs">
                  先在左侧选图后填写
                </Badge>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`m2-l3-actual-prompt-${slot}`}
                className="block text-xs font-semibold sm:text-sm"
              >
                本图实际使用的提示词（必填）
              </label>
              <p className="text-xs text-muted-foreground">
                选择本地图片时会自动带入当前提示词草稿；若你在外部工具里临时修改或删减过词句，请改成实际发给工具的那一段。
              </p>
              <Textarea
                id={`m2-l3-actual-prompt-${slot}`}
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

              {slot === "opening" ? (
                <>
                  <label
                    className={cn(
                      "flex items-start gap-2 rounded-md border bg-background p-2.5 text-xs sm:text-sm",
                      !uploadDraft.file || !availableRef || submittingUpload
                        ? "cursor-not-allowed opacity-60"
                        : "cursor-pointer",
                    )}
                  >
                    <input
                      type="radio"
                      name={`m2-l3-ref-choice-${slot}`}
                      className="mt-0.5 shrink-0"
                      disabled={!uploadDraft.file || !availableRef || submittingUpload}
                      checked={uploadDraft.attachedCharacterRef}
                      onChange={() => {
                        setUploadDraft(prev => ({
                          ...prev,
                          attachedCharacterRef: true,
                          attachedOpeningPanel: false,
                          attachedNone: false,
                          cachedCapture: null,
                        }))
                      }}
                    />
                    <span className="min-w-0 flex-1 break-words">
                      <span className="font-medium">附了本课的角色参考图</span>
                      {!availableRef && (
                        <span className="block text-xs text-muted-foreground">
                          （当前无可用角色参考图，无法勾选此项；若未附图请选择下方选项，或回第 1 关检查参考图）
                        </span>
                      )}
                    </span>
                  </label>

                  <label
                    className={cn(
                      "flex items-start gap-2 rounded-md border bg-background p-2.5 text-xs sm:text-sm",
                      !uploadDraft.file || submittingUpload ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                    )}
                  >
                    <input
                      type="radio"
                      name={`m2-l3-ref-choice-${slot}`}
                      className="mt-0.5 shrink-0"
                      disabled={!uploadDraft.file || submittingUpload}
                      checked={uploadDraft.attachedNone}
                      onChange={() => {
                        setUploadDraft(prev => ({
                          ...prev,
                          attachedCharacterRef: false,
                          attachedOpeningPanel: false,
                          attachedNone: true,
                          cachedCapture: null,
                        }))
                      }}
                    />
                    <span className="min-w-0 flex-1 break-words font-medium">
                      本次未附参考图
                    </span>
                  </label>
                </>
              ) : (
                <>
                  <label
                    className={cn(
                      "flex items-start gap-2 rounded-md border bg-background p-2.5 text-xs sm:text-sm",
                      !uploadDraft.file || !availableRef || submittingUpload
                        ? "cursor-not-allowed opacity-60"
                        : "cursor-pointer",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 shrink-0"
                      disabled={!uploadDraft.file || !availableRef || submittingUpload}
                      checked={uploadDraft.attachedCharacterRef}
                      onChange={(event) => {
                        const checked = event.target.checked
                        setUploadDraft(prev => ({
                          ...prev,
                          attachedCharacterRef: checked,
                          attachedNone: checked ? false : prev.attachedNone,
                          cachedCapture: null,
                        }))
                      }}
                    />
                    <span className="min-w-0 flex-1 break-words">
                      <span className="font-medium">附了本课角色参考图</span>
                      {!availableRef && (
                        <span className="block text-xs text-muted-foreground">
                          （当前无可用角色参考图，无法勾选此项）
                        </span>
                      )}
                    </span>
                  </label>

                  <label
                    className={cn(
                      "flex items-start gap-2 rounded-md border bg-background p-2.5 text-xs sm:text-sm",
                      !uploadDraft.file || !availableOpeningVersion || submittingUpload
                        ? "cursor-not-allowed opacity-60"
                        : "cursor-pointer",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 shrink-0"
                      disabled={!uploadDraft.file || !availableOpeningVersion || submittingUpload}
                      checked={uploadDraft.attachedOpeningPanel}
                      onChange={(event) => {
                        const checked = event.target.checked
                        setUploadDraft(prev => ({
                          ...prev,
                          attachedOpeningPanel: checked,
                          attachedNone: checked ? false : prev.attachedNone,
                          cachedCapture: null,
                        }))
                      }}
                    />
                    <span className="min-w-0 flex-1 break-words">
                      <span className="font-medium">附了第 1 格“起”已选画面</span>
                      {!availableOpeningVersion && (
                        <span className="block text-xs text-muted-foreground">
                          （当前尚未读到第 1 格“起”已选画面，无法勾选此项）
                        </span>
                      )}
                    </span>
                  </label>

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
                      onChange={(event) => {
                        const checked = event.target.checked
                        setUploadDraft(prev => ({
                          ...prev,
                          attachedNone: checked,
                          attachedCharacterRef: checked ? false : prev.attachedCharacterRef,
                          attachedOpeningPanel: checked ? false : prev.attachedOpeningPanel,
                          cachedCapture: null,
                        }))
                      }}
                    />
                    <span className="min-w-0 flex-1 break-words font-medium">
                      本次未附参考图
                    </span>
                  </label>
                </>
              )}
            </fieldset>

            <div className="space-y-1">
              <label
                htmlFor={`m2-l3-tool-name-${slot}`}
                className="block text-xs font-medium sm:text-sm"
              >
                使用的生成工具（选填，可留空）
              </label>
              <Input
                id={`m2-l3-tool-name-${slot}`}
                maxLength={80}
                disabled={!uploadDraft.file || submittingUpload}
                placeholder="例如：即梦 / 豆包 / 通义万相（不填也可以）"
                value={uploadDraft.toolName}
                onChange={(event) => {
                  const val = event.target.value
                  setUploadDraft(prev => ({
                    ...prev,
                    toolName: val,
                    cachedCapture: null,
                  }))
                }}
                className="text-xs sm:text-sm"
              />
            </div>

            {/* 右下角按状态自动切换的主操作按钮（状态 A：已选文件待保存 / 状态 B：无待传且已有版本去选图 / 状态 C：初始无图置灰） */}
            {uploadDraft.file !== null ? (
              <div className="flex max-w-full flex-wrap items-center justify-end gap-2.5 pt-2">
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
            ) : slotVersions.length > 0 ? (
              <div className="flex max-w-full flex-wrap items-center justify-end gap-2.5 pt-2">
                <p className="min-w-0 flex-1 break-words text-right text-xs text-muted-foreground">
                  想多传一版对比可在左侧继续选图；若已传好，请点右侧按钮去选定本格画面。
                </p>
                <Button
                  type="button"
                  disabled={submittingUpload}
                  onClick={goToSelectSubstep}
                  className="h-auto max-w-full shrink-0 whitespace-normal"
                >
                  {`去选定本格画面（已添加 ${slotVersions.length} 张）→`}
                </Button>
              </div>
            ) : (
              <div className="flex max-w-full flex-wrap items-center justify-end gap-2.5 pt-2">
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

      {/* ==================== 子步骤 4：选定本格画面 ==================== */}
      <div hidden={currentSubstep !== 4} className="min-w-0 max-w-full">
        <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          {/* 左栏：本格全部已保存版本画廊（含旧图三选一补核对与设定更新复核按钮） */}
          <div className="min-w-0">
            <Lesson3VersionList
              portfolio={portfolio}
              slot={slot}
              versionPreviews={versionPreviews}
              gateOptions={gateOptions}
              onJumpToAddStep={() => jumpToSubstep(3)}
            />
          </div>

          {/* 右栏：本格选定状态摘要 + 右栏下方靠右过关主按钮 */}
          <div className="min-w-0 space-y-4">
            <section
              aria-label={`${meta.orderLabel}选定状态`}
              className="space-y-3 rounded-xl border bg-card p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">{meta.orderLabel} · 选定确认</h2>
                {panelGateReady ? (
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

            <Lesson3ContinueButton
              enabled={stepBlockReason === ""}
              toStep={meta.nextStepId}
              label={meta.continueLabel}
              hint={stepBlockReason}
              gateOptions={gateOptions}
              prepare={(current) => {
                const res = verifyModule2Lesson3PanelStepReady(current, slot, gateOptions)
                if (!res.ok) return { portfolio: current, error: res.reason }
                return { portfolio: res.portfolio, error: "" }
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
