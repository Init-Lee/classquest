/**
 * 文件说明：模块 2 课时 3 第 3 关「生成并选图」页面组件（预计 20 分钟）。
 * 职责：顶部「起」「承」页签切换（各自保留未提交的本地上传表单草稿；异步上传途中切换页签，图片仍准确写入点击提交瞬间冻结的 slot）；每格清晰分为“1. 生成准备区（可编辑提示词草稿、重新整理、复制提示词、角色参考图预览与下载、紧凑 3 步图文卡片）”“2. 添加图片与逐张核对区（单张图片 contain 预览、实际提示词核对框、必勾核对复选框、默认不选的附图单选组、选填工具名、防连点幂等保存）”与“3. 已保存版本与旧图补核对区”；右下主按钮在 G3 满足且保存落定后进入第 4 关。
 * 更新触发：当课时 3 生成准备引导、逐张提示词与附图核对交互、并发切页签保护、参考图下载或 G3 缺项列表变化时，需要同步更新本文件与回归测试。
 */

import { useEffect, useRef, useState } from "react"
import { Copy, Download, ImagePlus, Loader2, RefreshCw, Trash2 } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import type { Module2Lesson3ImageUploadCapture } from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import {
  getModule2AvailableReferenceVersion,
  isModule2Lesson3PromptDraftStale,
  module2Lesson3PanelSelectionReady,
  normalizeModule2Lesson3Text,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  confirmModule2Lesson3BothPanels,
  setModule2Lesson3PromptDraft,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import {
  MODULE2_LESSON3_SLOTS,
  type Lesson3PanelSlot,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { uploadModule2Lesson3PanelImage } from "@/modules/module-2-ai-comic/features/assets/upload-panel-image"
import { assetExtension, sanitizeModule2PackageNamePart } from "@/modules/module-2-ai-comic/features/learning-package/package-contract"
import {
  LESSON3_EXTERNAL_STEPS,
  LESSON3_PROMPT_STALE_NOTICE,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/copy"
import { lesson3Step3MissingItems } from "@/modules/module-2-ai-comic/lessons/lesson-3/guards"
import { useLesson3Assets } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-asset-check"
import { buildModule2Lesson3PromptDraftFromPortfolio } from "@/modules/module-2-ai-comic/lessons/lesson-3/prompt-draft"
import {
  Lesson3ContinueButton,
  Lesson3StepHeader,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/components/lesson3-chrome"
import { Lesson3KnowledgePanel } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3KnowledgePanel"
import {
  Lesson3SlotTabs,
  type Lesson3SlotTabBadge,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3SlotTabs"
import { Lesson3UpstreamDiffBanner } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3UpstreamDiffBanner"
import { Lesson3VersionList } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3VersionList"
import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"

type ReferenceAttachmentChoice = "" | "attached" | "none"

interface SlotPendingUploadDraft {
  file: File | null
  previewUrl: string | null
  actualPrompt: string
  promptChecked: boolean
  /** 默认必须为 ""（未选择任何项），严禁默认预选已附参考图。 */
  refChoice: ReferenceAttachmentChoice
  toolName: string
  statusMessage: string
  isError: boolean
  /** 同一份待传表单在重试或防连点时复用的稳定捕获快照（一旦表单任意字段变更立即清空）。 */
  cachedCapture: Module2Lesson3ImageUploadCapture | null
}

function createEmptySlotDraft(): SlotPendingUploadDraft {
  return {
    file: null,
    previewUrl: null,
    actualPrompt: "",
    promptChecked: false,
    refChoice: "",
    toolName: "",
    statusMessage: "",
    isError: false,
    cachedCapture: null,
  }
}

function StepMiniIcon({ step }: { step: 1 | 2 | 3 }) {
  if (step === 1) {
    return (
      <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect x="6" y="6" width="22" height="26" rx="4" className="fill-primary/10 stroke-primary" strokeWidth="2" />
        <path d="M12 14h10M12 20h8" className="stroke-primary" strokeWidth="2" strokeLinecap="round" />
        <rect x="14" y="12" width="20" height="22" rx="4" className="fill-background stroke-primary" strokeWidth="2" />
        <path d="M19 20h10M19 25h7" className="stroke-primary" strokeWidth="2" strokeLinecap="round" />
      </svg>
    )
  }
  if (step === 2) {
    return (
      <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect x="6" y="7" width="28" height="26" rx="5" className="fill-amber-100 stroke-amber-700" strokeWidth="2" />
        <circle cx="15" cy="16" r="3" className="fill-amber-500" />
        <path d="M10 28l7-7 5 4 4-3 6 6" className="fill-none stroke-amber-700" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
      <rect x="7" y="8" width="26" height="24" rx="5" className="fill-emerald-100 stroke-emerald-700" strokeWidth="2" />
      <path d="M20 25V14M15 19l5-5 5 5" className="fill-none stroke-emerald-700" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 28h12" className="stroke-emerald-700" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export default function Step3GenerateAndSelect() {
  const {
    portfolio,
    updatePortfolio,
    readReferenceAsset,
    captureLesson3PanelImageUpload,
    submitPreparedImage,
    trackImageWork,
  } = useModule2State()
  const { gateOptions, versionPreviews } = useLesson3Assets()

  const [activeSlot, setActiveSlot] = useState<Lesson3PanelSlot>("opening")
  const [copyNoticeBySlot, setCopyNoticeBySlot] = useState<Record<Lesson3PanelSlot, string>>({
    opening: "",
    development: "",
  })
  const [refDownloadNotice, setRefDownloadNotice] = useState("")
  const [draftBySlot, setDraftBySlot] = useState<Record<Lesson3PanelSlot, SlotPendingUploadDraft>>(() => ({
    opening: createEmptySlotDraft(),
    development: createEmptySlotDraft(),
  }))
  const [submittingBySlot, setSubmittingBySlot] = useState<Record<Lesson3PanelSlot, boolean>>({
    opening: false,
    development: false,
  })

  const submittingRef = useRef<Record<Lesson3PanelSlot, boolean>>({
    opening: false,
    development: false,
  })
  const previewUrlsRef = useRef<Set<string>>(new Set())
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 组件卸载时释放所有本地待上传预览 objectURL
  useEffect(() => {
    const trackedUrls = previewUrlsRef.current
    return () => {
      for (const url of trackedUrls) {
        if (typeof URL.revokeObjectURL === "function") {
          URL.revokeObjectURL(url)
        }
      }
      trackedUrls.clear()
    }
  }, [])

  // 若首次直达第 3 关且某格尚未生成过初始提示词草稿，自动补齐一次（绝不覆盖已有草稿）
  useEffect(() => {
    if (!portfolio?.lesson3 || !portfolio.lesson2) return
    const emptySlots = MODULE2_LESSON3_SLOTS.filter((slot) => {
      const panel = portfolio.lesson3?.panels[slot]
      return Boolean(panel && panel.promptDraft === "" && panel.promptDraftBasis === null)
    })
    if (emptySlots.length === 0) return

    updatePortfolio((current) => {
      if (!current.lesson3 || !current.lesson2) return current
      let next = current
      for (const slot of emptySlots) {
        const panel = next.lesson3?.panels[slot]
        if (!panel || panel.promptDraft !== "" || panel.promptDraftBasis !== null) continue
        const draftText = buildModule2Lesson3PromptDraftFromPortfolio(next, slot)
        const updated = setModule2Lesson3PromptDraft(next, slot, draftText, { rebuildBasis: true })
        if (updated.ok) next = updated.portfolio
      }
      return next
    })
  }, [portfolio, updatePortfolio])

  if (!portfolio) return null

  const lesson3 = portfolio.lesson3
  const availableRef = getModule2AvailableReferenceVersion(portfolio, gateOptions)
  const refVersionId = portfolio.selectedVersions["character-reference"] ?? null
  const refPreview = refVersionId ? versionPreviews[refVersionId] : undefined

  const slotBadge = (slot: Lesson3PanelSlot): Lesson3SlotTabBadge => {
    if (module2Lesson3PanelSelectionReady(portfolio, slot, gateOptions)) {
      return { text: "已选定", variant: "success" }
    }
    if (portfolio.selectedVersions[slot]) {
      return { text: "待复核", variant: "warning" }
    }
    return { text: "未选图", variant: "outline" }
  }

  const badges: Record<Lesson3PanelSlot, Lesson3SlotTabBadge> = {
    opening: slotBadge("opening"),
    development: slotBadge("development"),
  }

  const slotLabel = activeSlot === "opening" ? "起" : "承"
  const activePanel = lesson3?.panels[activeSlot]
  const currentDraft = draftBySlot[activeSlot]
  const isSubmittingCurrent = submittingBySlot[activeSlot]
  const promptStale = isModule2Lesson3PromptDraftStale(portfolio, activeSlot)
  const missingItems = lesson3Step3MissingItems(portfolio, gateOptions)

  const revokeDraftUrl = (url: string | null) => {
    if (url && previewUrlsRef.current.has(url)) {
      previewUrlsRef.current.delete(url)
      if (typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(url)
      }
    }
  }

  const updateSlotDraft = (
    targetSlot: Lesson3PanelSlot,
    updater: (prev: SlotPendingUploadDraft) => SlotPendingUploadDraft,
  ) => {
    setDraftBySlot(prev => ({
      ...prev,
      [targetSlot]: updater(prev[targetSlot]),
    }))
  }

  const handlePromptDraftEdit = (value: string) => {
    const targetSlot = activeSlot
    updatePortfolio((current) => {
      const res = setModule2Lesson3PromptDraft(current, targetSlot, value)
      return res.ok ? res.portfolio : current
    })
  }

  const handleRebuildPromptDraft = () => {
    const targetSlot = activeSlot
    const label = targetSlot === "opening" ? "起" : "承"
    updatePortfolio((current) => {
      if (!current.lesson3) return current
      const rebuilt = buildModule2Lesson3PromptDraftFromPortfolio(current, targetSlot)
      const res = setModule2Lesson3PromptDraft(current, targetSlot, rebuilt, { rebuildBasis: true })
      return res.ok ? res.portfolio : current
    })
    setCopyNoticeBySlot(prev => ({
      ...prev,
      [targetSlot]: `已按当前设定重新整理「${label}」格待生成提示词。`,
    }))
  }

  const handleCopyPromptDraft = async () => {
    const targetSlot = activeSlot
    const text = portfolio.lesson3?.panels[targetSlot].promptDraft ?? ""
    if (normalizeModule2Lesson3Text(text) === "") {
      setCopyNoticeBySlot(prev => ({ ...prev, [targetSlot]: "当前还没有可复制的提示词草稿。" }))
      return
    }
    try {
      await navigator.clipboard.writeText(text)
      setCopyNoticeBySlot(prev => ({
        ...prev,
        [targetSlot]: "提示词已复制！请粘贴到外部绘图工具中使用（复制不作为上传前置限制）。",
      }))
    } catch {
      setCopyNoticeBySlot(prev => ({
        ...prev,
        [targetSlot]: "浏览器未能自动复制，请直接在上方文本框中全选复制。",
      }))
    }
  }

  const handleDownloadReferenceImage = async () => {
    setRefDownloadNotice("")
    if (!availableRef) {
      setRefDownloadNotice("当前读不到课时 2 的角色参考图，请先回课时 2 检查或导入学习包。")
      return
    }
    try {
      const stored = (await readReferenceAsset(availableRef.originalAssetId))
        ?? (await readReferenceAsset(availableRef.mainAssetId))
      if (!stored) {
        setRefDownloadNotice("暂时读不到角色参考图文件，请导入之前保存的学习包。")
        return
      }
      const ext = assetExtension(stored.mime)
      const roleName = sanitizeModule2PackageNamePart(portfolio.lesson2?.character.label || "角色参考图")
      const objectUrl = URL.createObjectURL(stored.blob)
      try {
        const anchor = document.createElement("a")
        anchor.href = objectUrl
        anchor.download = `课时2_${roleName}_参考图.${ext}`
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
        setRefDownloadNotice("角色参考图已开始下载，可在外部绘图工具中作为参考图上传。")
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
      }
    } catch {
      setRefDownloadNotice("下载参考图未成功，请重试。")
    }
  }

  const handleChooseFile = (pickedFile: File | null) => {
    if (!pickedFile) return
    const frozenSlot = activeSlot
    const seedPrompt = portfolio.lesson3?.panels[frozenSlot].promptDraft ?? ""
    const nextUrl = URL.createObjectURL(pickedFile)
    previewUrlsRef.current.add(nextUrl)

    updateSlotDraft(frozenSlot, (prev) => {
      revokeDraftUrl(prev.previewUrl)
      const keepTypedPrompt = prev.file !== null && normalizeModule2Lesson3Text(prev.actualPrompt) !== ""
      return {
        file: pickedFile,
        previewUrl: nextUrl,
        actualPrompt: keepTypedPrompt ? prev.actualPrompt : seedPrompt,
        promptChecked: false,
        refChoice: "",
        toolName: prev.toolName,
        statusMessage: "",
        isError: false,
        cachedCapture: null,
      }
    })
  }

  const handleCancelPendingDraft = () => {
    const targetSlot = activeSlot
    if (submittingRef.current[targetSlot]) return
    updateSlotDraft(targetSlot, (prev) => {
      revokeDraftUrl(prev.previewUrl)
      return createEmptySlotDraft()
    })
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  // 计算当前待传表单是否可点「确认记录并保存这张」
  const refChoiceValid = currentDraft.refChoice === "none"
    || (currentDraft.refChoice === "attached" && availableRef !== null)
  const canSubmitPending = Boolean(
    currentDraft.file !== null
    && normalizeModule2Lesson3Text(currentDraft.actualPrompt) !== ""
    && currentDraft.promptChecked
    && refChoiceValid
    && !isSubmittingCurrent,
  )

  const pendingSubmitHint = (() => {
    if (!currentDraft.file) return ""
    if (normalizeModule2Lesson3Text(currentDraft.actualPrompt) === "") {
      return "请填写生成这张图实际使用的提示词。"
    }
    if (!currentDraft.promptChecked) {
      return "请勾选核对确认框，确认上方为本图实际使用的提示词。"
    }
    if (currentDraft.refChoice === "") {
      return "请如实选择本次生成是否附了课时 2 的角色参考图。"
    }
    if (currentDraft.refChoice === "attached" && !availableRef) {
      return "当前没有可用的角色参考图，请改选“本次未附参考图”或先回课时 2 检查。"
    }
    return ""
  })()

  const handleConfirmAndSaveUpload = async () => {
    // 立即在点击瞬间冻结目标槽位与表单值；异步准备期间学生切到另一页签绝不串格！
    const frozenSlot = activeSlot
    const frozenDraft = draftBySlot[frozenSlot]
    if (!frozenDraft.file || submittingRef.current[frozenSlot]) return
    if (normalizeModule2Lesson3Text(frozenDraft.actualPrompt) === "" || !frozenDraft.promptChecked) return
    if (frozenDraft.refChoice !== "none" && frozenDraft.refChoice !== "attached") return

    const frozenRefIds = frozenDraft.refChoice === "attached"
      ? (availableRef ? [availableRef.mainAssetId] : null)
      : []
    if (frozenRefIds === null) {
      updateSlotDraft(frozenSlot, prev => ({
        ...prev,
        statusMessage: "当前读不到课时 2 的角色参考图，无法记为已附图，请核对后再试。",
        isError: true,
      }))
      return
    }

    submittingRef.current[frozenSlot] = true
    setSubmittingBySlot(prev => ({ ...prev, [frozenSlot]: true }))
    updateSlotDraft(frozenSlot, prev => ({
      ...prev,
      statusMessage: "正在检查并保存图片……",
      isError: false,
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
          updateSlotDraft(frozenSlot, prev => ({
            ...prev,
            statusMessage: msg,
            isError: false,
          }))
        },
      })

      if (result.status !== "saved") {
        // 保存失败：完整保留当前图片预览与所有已填核对项，缓存同一 operationId 供安全重试，绝不报假成功！
        updateSlotDraft(frozenSlot, prev => ({
          ...prev,
          cachedCapture: capturedForRetry,
          statusMessage: result.message || result.studentMessages.saveFailed,
          isError: true,
        }))
        return
      }

      // 保存成功：只清理 frozenSlot 的待传草稿，不影响另一格正在编辑的内容，且不自动改写选图指针。
      const savedSlotLabel = frozenSlot === "opening" ? "起" : "承"
      updateSlotDraft(frozenSlot, (prev) => {
        revokeDraftUrl(prev.previewUrl)
        return {
          ...createEmptySlotDraft(),
          statusMessage: `「${savedSlotLabel}」格新版本已保存！请在右侧/下方已保存版本列表中点击「选用这张」完成选定。`,
          isError: false,
        }
      })
    } finally {
      submittingRef.current[frozenSlot] = false
      setSubmittingBySlot(prev => ({ ...prev, [frozenSlot]: false }))
    }
  }

  return (
    <div className="min-w-0 max-w-full">
      <Lesson3KnowledgePanel />
      <Lesson3UpstreamDiffBanner portfolio={portfolio} gateOptions={gateOptions} currentStep={3} />

      <Lesson3StepHeader
        step={3}
        title="生成并选图"
        lead="用外部工具分别为“起”和“承”生成单格画面，逐张如实核对实际使用的提示词和参考图，并各选定一张。约 20 分钟。"
      />

      <Lesson3SlotTabs
        idPrefix="m2-l3-step3"
        panelElementId="m2-l3-step3-panel"
        activeSlot={activeSlot}
        badges={badges}
        onSelect={setActiveSlot}
      />

      <div
        role="tabpanel"
        id="m2-l3-step3-panel"
        aria-labelledby={`m2-l3-step3-tab-${activeSlot}`}
        className="rounded-b-xl rounded-tr-xl border bg-card p-4 shadow-sm sm:p-5"
      >
        <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-2">
          {/* 左列：1. 生成准备区 + 2. 添加图片与逐张核对区 */}
          <div className="min-w-0 space-y-5">
            {/* 1) 生成准备区 */}
            <section aria-label={`${slotLabel}格生成准备`} className="min-w-0 space-y-3.5 rounded-xl border bg-muted/15 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">1. 「{slotLabel}」格生成准备</h2>
                <span className="text-xs text-muted-foreground">本站不直接调用绘图模型</span>
              </div>

              {promptStale && (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950"
                >
                  <span>{LESSON3_PROMPT_STALE_NOTICE}</span>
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

              <div className="space-y-1.5">
                <label htmlFor={`m2-l3-prep-prompt-${activeSlot}`} className="block text-xs font-semibold sm:text-sm">
                  当前待生成提示词（可直接修改）
                </label>
                <Textarea
                  id={`m2-l3-prep-prompt-${activeSlot}`}
                  rows={6}
                  maxLength={8000}
                  disabled={!lesson3}
                  value={activePanel?.promptDraft ?? ""}
                  onChange={event => handlePromptDraftEdit(event.target.value)}
                  className="max-w-full whitespace-pre-wrap break-words bg-background text-xs sm:text-sm"
                />
                <div className="flex flex-wrap items-center gap-2 pt-1">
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
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={!lesson3}
                    onClick={handleRebuildPromptDraft}
                    className="h-8 gap-1 text-xs"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    按当前设定重新整理
                  </Button>
                </div>
                {copyNoticeBySlot[activeSlot] && (
                  <p role="status" className="text-xs text-primary">{copyNoticeBySlot[activeSlot]}</p>
                )}
              </div>

              {/* 角色参考图缩略预览 + 下载按钮 */}
              <div className="grid grid-cols-1 items-center gap-3 rounded-lg border bg-background p-3 sm:grid-cols-[7.5rem_1fr]">
                <Lesson3ZoomableImage
                  status={refPreview?.status ?? "missing"}
                  url={refPreview?.url ?? null}
                  alt="课时 2 角色参考图缩略预览"
                  title="课时 2 选定的角色参考图"
                  caption={portfolio.lesson2?.character.label ? `角色：${portfolio.lesson2.character.label}` : undefined}
                  width={refPreview?.width}
                  height={refPreview?.height}
                  frameClassName="min-h-24 p-1.5"
                  imgClassName="max-h-24"
                />
                <div className="min-w-0 space-y-2">
                  <p className="text-xs font-semibold sm:text-sm">课时 2 角色参考图</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    若你使用的绘图工具支持上传角色参考图，请先下载这张图并附给工具。
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!availableRef}
                    onClick={() => void handleDownloadReferenceImage()}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    下载参考图
                  </Button>
                  {refDownloadNotice && (
                    <p role="status" className="text-xs text-muted-foreground">{refDownloadNotice}</p>
                  )}
                </div>
              </div>

              {/* 紧凑 3 步示意图卡片 */}
              <ol aria-label="外部生成三步说明" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {LESSON3_EXTERNAL_STEPS.map(item => (
                  <li
                    key={item.step}
                    className="flex items-start gap-2 rounded-lg border bg-background p-2.5 text-xs"
                  >
                    <StepMiniIcon step={item.step as 1 | 2 | 3} />
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground">{item.step}. {item.title}</p>
                      <p className="mt-0.5 leading-snug text-muted-foreground">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            {/* 2) 添加图片与逐张核对区 */}
            <section aria-label={`${slotLabel}格添加图片与核对`} className="min-w-0 space-y-3.5 rounded-xl border bg-card p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">2. 添加「{slotLabel}」格图片并逐张核对</h2>
                <span className="text-xs text-muted-foreground">支持 PNG / JPEG / WebP</span>
              </div>

              <input
                ref={fileInputRef}
                id={`m2-l3-upload-input-${activeSlot}`}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(event) => {
                  const picked = event.target.files?.[0] ?? null
                  event.target.value = ""
                  handleChooseFile(picked)
                }}
              />

              {!currentDraft.file ? (
                <button
                  type="button"
                  disabled={!lesson3 || isSubmittingCurrent}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-28 w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-primary/45 bg-primary/5 px-4 py-5 text-center transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <ImagePlus className="h-6 w-6 text-primary" />
                  <span className="text-sm font-semibold text-primary">
                    选择一张「{slotLabel}」格生成的图片
                  </span>
                  <span className="text-xs text-muted-foreground">
                    每次添加一张，核对实际使用的提示词与附图情况后再保存
                  </span>
                </button>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="min-w-0 truncate text-xs font-medium">
                        待保存图片：{currentDraft.file.name}（{Math.max(1, Math.round(currentDraft.file.size / 1024))} KB）
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isSubmittingCurrent}
                          onClick={() => fileInputRef.current?.click()}
                          className="h-7 px-2.5 text-xs"
                        >
                          重新选图
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={isSubmittingCurrent}
                          onClick={handleCancelPendingDraft}
                          className="h-7 gap-1 px-2 text-xs text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          取消本次待传
                        </Button>
                      </div>
                    </div>

                    <Lesson3ZoomableImage
                      status="ready"
                      url={currentDraft.previewUrl}
                      alt={`待上传的「${slotLabel}」格预览图`}
                      title={`待保存的「${slotLabel}」格图片预览`}
                      caption={currentDraft.file.name}
                      imgClassName="max-h-56"
                    />
                  </div>

                  {/* 本图实际使用的提示词（必填） */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`m2-l3-actual-prompt-${activeSlot}`}
                      className="block text-xs font-semibold sm:text-sm"
                    >
                      本图实际使用的提示词（必填）
                    </label>
                    <p className="text-xs text-muted-foreground">
                      已默认带入当前草稿；若你在外部工具里临时修改或删减过文字，请改成实际发给工具的那一段。
                    </p>
                    <Textarea
                      id={`m2-l3-actual-prompt-${activeSlot}`}
                      rows={5}
                      maxLength={8000}
                      disabled={isSubmittingCurrent}
                      value={currentDraft.actualPrompt}
                      onChange={(event) => {
                        const val = event.target.value
                        updateSlotDraft(activeSlot, prev => ({
                          ...prev,
                          actualPrompt: val,
                          cachedCapture: null,
                        }))
                      }}
                      className="max-w-full whitespace-pre-wrap break-words text-xs sm:text-sm"
                    />
                  </div>

                  {/* 必勾核对复选框（默认不勾） */}
                  <label className="flex cursor-pointer items-start gap-2 rounded-lg border bg-muted/20 p-3 text-xs sm:text-sm">
                    <input
                      type="checkbox"
                      className="mt-0.5 shrink-0"
                      disabled={isSubmittingCurrent}
                      checked={currentDraft.promptChecked}
                      onChange={(event) => {
                        const checked = event.target.checked
                        updateSlotDraft(activeSlot, prev => ({
                          ...prev,
                          promptChecked: checked,
                        }))
                      }}
                    />
                    <span className="font-medium leading-snug">
                      我已核对：上面填写的就是生成这张图时实际使用的提示词
                    </span>
                  </label>

                  {/* 本次实际附给外部工具的参考图（必选单选组，默认未选任何项） */}
                  <fieldset className="space-y-2 rounded-lg border bg-muted/20 p-3">
                    <legend className="px-1 text-xs font-semibold sm:text-sm">
                      本次实际附给外部工具的参考图（必选）
                    </legend>
                    <label
                      className={`flex items-start gap-2 rounded-md border bg-background p-2.5 text-xs sm:text-sm ${
                        !availableRef ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`m2-l3-ref-choice-${activeSlot}`}
                        className="mt-0.5 shrink-0"
                        disabled={!availableRef || isSubmittingCurrent}
                        checked={currentDraft.refChoice === "attached"}
                        onChange={() => {
                          updateSlotDraft(activeSlot, prev => ({
                            ...prev,
                            refChoice: "attached",
                            cachedCapture: null,
                          }))
                        }}
                      />
                      <span className="min-w-0 flex-1 break-words">
                        <span className="font-medium">附了课时 2 的角色参考图</span>
                        {!availableRef && (
                          <span className="block text-xs text-muted-foreground">
                            （当前无可用角色参考图，无法勾选此项；若未附图请选择下方选项，或先回课时 2 核对参考图）
                          </span>
                        )}
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-2 rounded-md border bg-background p-2.5 text-xs sm:text-sm">
                      <input
                        type="radio"
                        name={`m2-l3-ref-choice-${activeSlot}`}
                        className="mt-0.5 shrink-0"
                        disabled={isSubmittingCurrent}
                        checked={currentDraft.refChoice === "none"}
                        onChange={() => {
                          updateSlotDraft(activeSlot, prev => ({
                            ...prev,
                            refChoice: "none",
                            cachedCapture: null,
                          }))
                        }}
                      />
                      <span className="min-w-0 flex-1 break-words font-medium">
                        本次未附参考图
                      </span>
                    </label>
                  </fieldset>

                  {/* 使用的生成工具（选填） */}
                  <div className="space-y-1">
                    <label
                      htmlFor={`m2-l3-tool-name-${activeSlot}`}
                      className="block text-xs font-medium sm:text-sm"
                    >
                      使用的生成工具（选填，可留空）
                    </label>
                    <Input
                      id={`m2-l3-tool-name-${activeSlot}`}
                      maxLength={80}
                      disabled={isSubmittingCurrent}
                      placeholder="例如：即梦 / 豆包 / 通义万相（不填也可以）"
                      value={currentDraft.toolName}
                      onChange={(event) => {
                        const val = event.target.value
                        updateSlotDraft(activeSlot, prev => ({
                          ...prev,
                          toolName: val,
                          cachedCapture: null,
                        }))
                      }}
                      className="text-xs sm:text-sm"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    {pendingSubmitHint && !isSubmittingCurrent && (
                      <p className="min-w-0 flex-1 break-words text-xs text-muted-foreground">
                        {pendingSubmitHint}
                      </p>
                    )}
                    <Button
                      type="button"
                      disabled={!canSubmitPending}
                      onClick={() => void handleConfirmAndSaveUpload()}
                      className="h-auto whitespace-normal"
                    >
                      {isSubmittingCurrent ? (
                        <>
                          <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                          正在保存版本…
                        </>
                      ) : (
                        "确认记录并保存这张"
                      )}
                    </Button>
                  </div>
                </div>
              )}

              {currentDraft.statusMessage && (
                <p
                  role={currentDraft.isError ? "alert" : "status"}
                  className={`rounded-md border px-3 py-2 text-xs sm:text-sm ${
                    currentDraft.isError
                      ? "border-red-300 bg-red-50 text-red-800"
                      : "border-emerald-300 bg-emerald-50 text-emerald-900"
                  }`}
                >
                  {currentDraft.statusMessage}
                </p>
              )}
            </section>
          </div>

          {/* 右列：3. 已保存版本与旧图补核对区 + 右栏下方靠右主按钮 */}
          <div className="min-w-0 space-y-4">
            <Lesson3VersionList
              portfolio={portfolio}
              slot={activeSlot}
              versionPreviews={versionPreviews}
              gateOptions={gateOptions}
            />

            <Lesson3ContinueButton
              enabled={missingItems.length === 0}
              toStep={4}
              label="两格已选定，检查衔接"
              missingItems={missingItems}
              gateOptions={gateOptions}
              prepare={(current, now) => {
                const res = confirmModule2Lesson3BothPanels(current, now, gateOptions)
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
