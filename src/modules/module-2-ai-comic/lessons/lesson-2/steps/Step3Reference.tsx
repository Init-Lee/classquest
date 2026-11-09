/**
 * 文件说明：课时 2 第 3 关「制作角色参考图」。
 * 职责：页首四步可以点回去看，一次只显示当前这一步。整理提示词只重置，并用「确认提示词下一步」进入下一步，不弹确认框。到外部工具生成只读显示已保存提示词并可以复制，提示词在三张图文卡上面，复制不是进入上传的条件。第 3 小步是一块「添加图片」：点一下打开文件选择，选中后立刻上传，可多次添加，多选按顺序各存一版；写入版本的实际提示词仍用 promptDraft 里已保存的那段，页面不展示，工具名留空。宽屏左边添加、右边看图，窄屏先添加后看图。第 4 小步把已保存的图摆出来供选用，不展示提示词；宽屏图在左、收短的自查和理由在右，「进入下一关」在右侧下方，窄屏上下堆。上传成功不自动选中、不自动完成本关。「进入下一关」只在第 4 小步。停留记在这次浏览器会话，不写入课时关卡。
 * 更新触发：四小步各自的内容和按钮、回看规则、添加图片后能否下一步，外部工具这三张图文卡，左右分栏，或进入下一关的条件变化时，需要同步更新本文件。
 */

import { useEffect, useRef, useState } from "react"
import { Button } from "@/shared/ui/button"
import { Textarea } from "@/shared/ui/textarea"
import { cn } from "@/shared/utils/cn"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  confirmModule2Lesson2ReferenceReview,
  setModule2Lesson2PromptDraft,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import { MODULE2_IMAGE_STUDENT_MESSAGES } from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import { normalizeModule2Lesson2Text } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { uploadModule2ReferenceImage } from "@/modules/module-2-ai-comic/features/assets/upload-reference-image"
import { Lesson2ContinueButton, Lesson2StepHeader } from "@/modules/module-2-ai-comic/lessons/lesson-2/components/lesson2-chrome"
import { PromptDraftEditor } from "@/modules/module-2-ai-comic/lessons/lesson-2/components/PromptDraftEditor"
import { ReferenceVersionList } from "@/modules/module-2-ai-comic/lessons/lesson-2/components/ReferenceVersionList"
import { buildModule2Lesson2PromptDraft } from "@/modules/module-2-ai-comic/lessons/lesson-2/prompt-draft"
import { lesson2ReferenceBlockReason } from "@/modules/module-2-ai-comic/lessons/lesson-2/guards"
import { LESSON2_REFERENCE_REVIEW_HINT } from "@/modules/module-2-ai-comic/lessons/lesson-2/copy"
import {
  readReferenceSubstepStay,
  writeReferenceSubstepStay,
  type ReferenceSubstep,
  type ReferenceSubstepStay,
} from "@/modules/module-2-ai-comic/lessons/lesson-2/reference-substep"

const REFERENCE_GUIDE_STEPS: { id: ReferenceSubstep; label: string }[] = [
  { id: 1, label: "整理提示词" },
  { id: 2, label: "到外部工具生成" },
  { id: 3, label: "上传并核对" },
  { id: 4, label: "选定一张并自查" },
]

function ReferenceStepGuide({
  current,
  reached,
  onSelect,
}: {
  current: ReferenceSubstep
  reached: ReferenceSubstep
  onSelect: (step: ReferenceSubstep) => void
}) {
  return (
    <nav aria-label="制作参考图的步骤" className="mb-6 min-w-0 max-w-full rounded-xl border-2 border-primary/40 bg-primary/10 p-3 sm:p-4">
      <p className="mb-3 text-sm font-semibold text-primary">一次做一步。点已经走过的步骤可以回看。</p>
      <ol className="flex min-w-0 max-w-full flex-col gap-2 lg:flex-row lg:items-stretch">
        {REFERENCE_GUIDE_STEPS.map((step, index) => {
          const active = step.id === current
          const open = step.id <= reached
          return (
            <li key={step.id} className="flex min-w-0 max-w-full items-center gap-2 lg:min-w-0 lg:flex-1">
              <button
                type="button"
                disabled={!open}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex min-w-0 flex-1 items-start gap-2 rounded-lg px-3 py-2 text-left text-sm leading-snug",
                  active ? "bg-primary font-semibold text-primary-foreground" : "bg-background text-foreground ring-1 ring-border",
                  !open && "cursor-not-allowed opacity-60",
                )}
                onClick={() => onSelect(step.id)}
              >
                <span className="shrink-0">{step.id}</span>
                <span className="min-w-0 break-words">{step.label}</span>
                {active && <span className="shrink-0 text-xs font-medium">当前</span>}
              </button>
              {index < REFERENCE_GUIDE_STEPS.length - 1 && (
                <span aria-hidden="true" className="hidden shrink-0 text-muted-foreground lg:inline">→</span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/**
 * 到外部工具三步的页内示意图。
 * 关灯样例和课时 1 知识卡用过的图都是故事画面，对不上复制、外部生成、下载后带回，所以不引用那些 png。
 */
const SKETCH_CLASS = "h-auto w-full"

function CopySketch() {
  return (
    <svg viewBox="0 0 128 168" className={SKETCH_CLASS} aria-hidden="true" focusable="false">
      <circle cx="18" cy="16" r="12" className="fill-primary" />
      <text x="18" y="16" textAnchor="middle" dominantBaseline="central" className="fill-primary-foreground text-[13px] font-bold">1</text>
      <rect x="24" y="30" width="80" height="78" rx="10" className="fill-background stroke-primary" strokeWidth="3" />
      <rect x="36" y="46" width="56" height="8" rx="4" className="fill-primary" />
      <rect x="36" y="62" width="44" height="8" rx="4" className="fill-primary/65" />
      <rect x="36" y="78" width="32" height="8" rx="4" className="fill-primary/35" />
      <path d="M64 114v12" className="stroke-primary" strokeWidth="3" strokeLinecap="round" />
      <path d="M56 122l8 10 8-10" className="fill-none stroke-primary" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="40" y="134" width="40" height="28" rx="6" className="fill-primary/15 stroke-primary" strokeWidth="2.5" />
      <rect x="50" y="126" width="40" height="28" rx="6" className="fill-background stroke-primary" strokeWidth="2.5" />
      <path d="M62 138h16M62 146h10" className="stroke-primary" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

function GenerateSketch() {
  return (
    <svg viewBox="0 0 128 168" className={SKETCH_CLASS} aria-hidden="true" focusable="false">
      <circle cx="18" cy="16" r="12" className="fill-amber-600 dark:fill-amber-400" />
      <text x="18" y="16" textAnchor="middle" dominantBaseline="central" className="fill-white text-[13px] font-bold dark:fill-amber-950">2</text>
      <rect x="22" y="32" width="84" height="84" rx="10" className="fill-amber-100 stroke-amber-700 dark:fill-amber-950 dark:stroke-amber-300" strokeWidth="3" />
      <rect x="46" y="24" width="36" height="16" rx="8" className="fill-amber-600 dark:fill-amber-400" />
      <text x="64" y="32" textAnchor="middle" dominantBaseline="central" className="fill-white text-[11px] font-bold dark:fill-amber-950">1:1</text>
      <circle cx="64" cy="62" r="12" className="fill-amber-300 stroke-amber-800 dark:fill-amber-700 dark:stroke-amber-100" strokeWidth="2.5" />
      <rect x="46" y="78" width="36" height="26" rx="8" className="fill-amber-400 stroke-amber-800 dark:fill-amber-600 dark:stroke-amber-100" strokeWidth="2.5" />
      <path d="M98 108l18 22" className="stroke-amber-800 dark:stroke-amber-200" strokeWidth="4" strokeLinecap="round" />
      <path d="M90 112l10-8 14 18-10 8z" className="fill-amber-400 stroke-amber-900 dark:fill-amber-500 dark:stroke-amber-100" strokeWidth="2" />
      <rect x="18" y="136" width="70" height="24" rx="6" className="fill-background stroke-amber-700 dark:stroke-amber-300" strokeWidth="2.5" strokeDasharray="4 3" />
      <path d="M62 148l5 5 10-12" className="fill-none stroke-amber-700 dark:stroke-amber-300" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function BringBackSketch() {
  return (
    <svg viewBox="0 0 128 168" className={SKETCH_CLASS} aria-hidden="true" focusable="false">
      <circle cx="18" cy="16" r="12" className="fill-emerald-600 dark:fill-emerald-400" />
      <text x="18" y="16" textAnchor="middle" dominantBaseline="central" className="fill-white text-[13px] font-bold dark:fill-emerald-950">3</text>
      <rect x="30" y="26" width="68" height="48" rx="8" className="fill-emerald-100 stroke-emerald-700 dark:fill-emerald-950 dark:stroke-emerald-300" strokeWidth="3" />
      <circle cx="48" cy="40" r="5" className="fill-emerald-400 dark:fill-emerald-300" />
      <path d="M38 66l16-14 12 10 8-8 16 12" className="fill-none stroke-emerald-700 dark:stroke-emerald-200" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M64 82v16" className="stroke-emerald-700 dark:stroke-emerald-300" strokeWidth="3" strokeLinecap="round" />
      <path d="M56 94l8 8 8-8" className="fill-none stroke-emerald-700 dark:stroke-emerald-300" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M48 108h32" className="stroke-emerald-700 dark:stroke-emerald-300" strokeWidth="3" strokeLinecap="round" />
      <path d="M48 108v8M80 108v8" className="stroke-emerald-700 dark:stroke-emerald-300" strokeWidth="3" strokeLinecap="round" />
      <rect x="22" y="120" width="84" height="40" rx="8" className="fill-background stroke-emerald-700 dark:stroke-emerald-300" strokeWidth="3" />
      <rect x="34" y="130" width="60" height="20" rx="4" className="fill-emerald-50 stroke-emerald-600 dark:fill-emerald-950 dark:stroke-emerald-400" strokeWidth="2" strokeDasharray="3 2" />
      <path d="M64 146v-8" className="stroke-emerald-700 dark:stroke-emerald-300" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M60 140l4-4 4 4" className="fill-none stroke-emerald-700 dark:stroke-emerald-300" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function SubstepNext({
  enabled = true,
  hint = "",
  label = "下一步",
  onNext,
}: {
  enabled?: boolean
  hint?: string
  label?: string
  onNext: () => void
}) {
  return (
    <div className="mt-4 flex max-w-full flex-wrap items-center justify-end gap-2">
      {hint && !enabled && <p className="min-w-0 break-words text-sm text-muted-foreground">{hint}</p>}
      <Button type="button" className="h-auto max-w-full whitespace-normal" disabled={!enabled} onClick={onNext}>
        {label}
      </Button>
    </div>
  )
}

export default function Step3Reference() {
  const {
    portfolio,
    updatePortfolio,
    isTeacherMode,
    captureReferenceImageUpload,
    submitPreparedReferenceImage,
    trackReferenceImageWork,
  } = useModule2State()
  const fileRef = useRef<HTMLInputElement>(null)
  const uploadingRef = useRef(false)
  const [uploadMessage, setUploadMessage] = useState("")
  const [uploading, setUploading] = useState(false)
  const [featuresVisible, setFeaturesVisible] = useState(false)
  const [noObviousConflict, setNoObviousConflict] = useState(false)
  const [reusableForLaterFrames, setReusableForLaterFrames] = useState(false)
  const [choiceReason, setChoiceReason] = useState("")
  const [copyNotice, setCopyNotice] = useState("")
  const [stayById, setStayById] = useState<Record<string, ReferenceSubstepStay>>({})
  const filledDraft = useRef(false)
  const portfolioId = portfolio?.id ?? ""
  // 四小步只记在这次会话。档案里的关卡进度是第几关，不能拿来记这四步。
  const stay = portfolioId
    ? (stayById[portfolioId] ?? readReferenceSubstepStay(portfolioId))
    : { current: 1 as const, reached: 1 as const }
  const review = portfolio?.lesson2?.referenceReview ?? null
  const selectedId = portfolio?.selectedVersions["character-reference"] ?? null

  useEffect(() => {
    const lesson2 = portfolio?.lesson2
    if (!lesson2 || filledDraft.current || lesson2.promptDraft !== "") return
    if (!lesson2.character.confirmedAt || !lesson2.appearance.confirmedAt) return
    const suggestion = buildModule2Lesson2PromptDraft({
      label: lesson2.character.label,
      traits: lesson2.character.traits,
      words: lesson2.appearance.words,
      palette: lesson2.appearance.palette,
    })
    filledDraft.current = true
    updatePortfolio((current) => {
      if (!current.lesson2 || current.lesson2.promptDraft !== "") return current
      const result = setModule2Lesson2PromptDraft(current, suggestion)
      return result.ok ? result.portfolio : current
    })
  }, [portfolio, updatePortfolio])

  useEffect(() => {
    if (!review || review.versionId !== selectedId) {
      setFeaturesVisible(false)
      setNoObviousConflict(false)
      setReusableForLaterFrames(false)
      setChoiceReason("")
      return
    }
    setFeaturesVisible(review.featuresVisible)
    setNoObviousConflict(review.noObviousConflict)
    setReusableForLaterFrames(review.reusableForLaterFrames)
    setChoiceReason(review.choiceReason)
  }, [review, selectedId])

  if (!portfolio) return null
  const lesson2 = portfolio.lesson2
  const checks = { featuresVisible, noObviousConflict, reusableForLaterFrames, choiceReason }
  const block = lesson2ReferenceBlockReason(portfolio, checks)
  const showReviewHint = Boolean(lesson2?.referenceReview && lesson2.reviewNeeded.reference)
  const savedVersionCount = portfolio.imageVersions.filter(version => version.slot === "character-reference").length
  const savedPrompt = normalizeModule2Lesson2Text(lesson2?.promptDraft ?? "")
  const substep = stay.current

  const remember = (next: ReferenceSubstepStay) => {
    if (portfolioId) writeReferenceSubstepStay(portfolioId, next)
    setStayById(prev => ({ ...prev, [portfolioId]: next }))
  }

  const showStep = (step: ReferenceSubstep) => {
    if (step > stay.reached || step === stay.current) return
    remember({ current: step, reached: stay.reached })
  }

  const goNext = () => {
    if (stay.current >= 4) return
    if (stay.current === 3 && savedVersionCount < 1) return
    const current = (stay.current + 1) as ReferenceSubstep
    const reached = (current > stay.reached ? current : stay.reached) as ReferenceSubstep
    remember({ current, reached })
  }

  const copySavedPrompt = async () => {
    const text = lesson2?.promptDraft ?? ""
    if (!text) {
      setCopyNotice("还没有可以复制的提示词。")
      return
    }
    try {
      await navigator.clipboard.writeText(text)
      setCopyNotice("提示词已复制。请粘贴到你使用的绘图工具。复制不等于已经发送。")
    } catch {
      setCopyNotice("没有复制成功，请在上面的提示词里自行全选复制。")
    }
  }

  // 多张按文件框给出的顺序逐张写入。每张单独用当时的 promptDraft，成功后不选中。
  const uploadFiles = async (picked: File[]) => {
    if (picked.length === 0 || uploadingRef.current || savedPrompt === "") return
    uploadingRef.current = true
    setUploading(true)
    setUploadMessage(MODULE2_IMAGE_STUDENT_MESSAGES.processing)
    let savedCount = 0
    try {
      for (const pickedFile of picked) {
        const captured = captureReferenceImageUpload({ prompt: savedPrompt, toolLabel: "" })
        if (!captured.ok) {
          setUploadMessage(captured.message)
          return
        }
        const work = uploadModule2ReferenceImage(pickedFile, captured.capture, submitPreparedReferenceImage, (message) => {
          setUploadMessage(message)
        })
        trackReferenceImageWork(work)
        const result = await work
        if (result.status !== "saved") {
          setUploadMessage(result.message || result.studentMessages.saveFailed)
          return
        }
        savedCount += 1
      }
      setUploadMessage(savedCount > 1
        ? "这几张图已经保存。它们还没有被选中，本关也还没有完成。"
        : "这张图已经保存。它还没有被选中，本关也还没有完成。")
    } finally {
      uploadingRef.current = false
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  return (
    <div className="min-w-0 max-w-full">
      <Lesson2StepHeader
        step={3}
        title="制作角色参考图"
        lead="先整理提示词，再到外部工具生成，下载后上传并选定一张。约 15 分钟。本站不直接画图。"
      />
      <ReferenceStepGuide current={stay.current} reached={stay.reached} onSelect={showStep} />

      <div hidden={substep !== 1} className="min-w-0 max-w-full">
        <PromptDraftEditor />
        <SubstepNext label="确认提示词下一步" onNext={goNext} />
      </div>

      <div hidden={substep !== 2} className="min-w-0 max-w-full">
        <div className="min-w-0 space-y-2">
          <p id="m2-l2-saved-prompt-label" className="text-sm font-medium">当前提示词</p>
          <pre aria-labelledby="m2-l2-saved-prompt-label" aria-readonly="true" className="max-w-full whitespace-pre-wrap break-words rounded-md border bg-muted/40 p-3 font-sans text-sm">{lesson2?.promptDraft ?? ""}</pre>
          {!lesson2?.promptDraft && <p className="text-sm text-muted-foreground">上一步还没有写下提示词。</p>}
          <Button
            type="button"
            variant="outline"
            className="h-auto max-w-full whitespace-normal"
            disabled={!lesson2}
            onClick={() => void copySavedPrompt()}
          >
            复制提示词
          </Button>
          {copyNotice && <p role="status" className="break-words text-sm">{copyNotice}</p>}
        </div>
        <ol aria-label="到外部工具生成的三步" className="mt-4 grid min-w-0 max-w-full grid-cols-1 gap-3 lg:grid-cols-3">
          <li className="flex min-w-0 items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
            <figure aria-hidden="true" className="w-[8.2rem] max-w-[46%] shrink-0">
              <CopySketch />
              <figcaption className="mt-1 text-center text-[10px] leading-none text-muted-foreground">示意图</figcaption>
            </figure>
            <p className="min-w-0 flex-1 break-words text-sm font-medium leading-snug">先复制上面的提示词</p>
          </li>
          <li className="flex min-w-0 items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/30">
            <figure aria-hidden="true" className="w-[8.2rem] max-w-[46%] shrink-0">
              <GenerateSketch />
              <figcaption className="mt-1 text-center text-[10px] leading-none text-muted-foreground">示意图</figcaption>
            </figure>
            <p className="min-w-0 flex-1 break-words text-sm font-medium leading-snug">用你平时的绘图工具生成。本站不接模型。建议 1:1，不是正方形也可以上传。</p>
          </li>
          <li className="flex min-w-0 items-center gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-3 dark:border-emerald-800 dark:bg-emerald-950/30">
            <figure aria-hidden="true" className="w-[8.2rem] max-w-[46%] shrink-0">
              <BringBackSketch />
              <figcaption className="mt-1 text-center text-[10px] leading-none text-muted-foreground">示意图</figcaption>
            </figure>
            <p className="min-w-0 flex-1 break-words text-sm font-medium leading-snug">生成后先下载，再回到本页上传。复制不等于已经发给工具。</p>
          </li>
        </ol>
        <SubstepNext onNext={goNext} />
      </div>

      <div hidden={substep !== 3} className="min-w-0 max-w-full space-y-4 overflow-x-clip">
        {showReviewHint && <p className="break-words rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{LESSON2_REFERENCE_REVIEW_HINT}</p>}
        <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <section aria-label="添加图片" className="relative min-w-0 max-w-full space-y-3 rounded-lg border p-4">
            <p className="break-words text-sm">可以上传好几个版本，下一步再挑选。</p>
            <button
              type="button"
              className="flex min-h-28 w-full min-w-0 items-center justify-center rounded-lg border-2 border-dashed border-primary/50 bg-primary/5 px-4 py-6 text-center text-sm font-semibold text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
              disabled={!lesson2 || uploading || savedPrompt === ""}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? "图片正在处理，请稍候。" : "添加图片"}
            </button>
            <input
              ref={fileRef}
              id="m2-l2-image-file"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              tabIndex={-1}
              aria-label="添加图片"
              className="sr-only"
              onChange={(event) => {
                const picked = Array.from(event.target.files ?? [])
                event.target.value = ""
                void uploadFiles(picked)
              }}
            />
            {savedPrompt === "" && !uploading && (
              <p className="break-words text-sm text-muted-foreground">请先回到「整理提示词」。</p>
            )}
            {uploadMessage && !uploading && <p role="status" className="break-words text-sm">{uploadMessage}</p>}
          </section>
          {substep === 3 && <ReferenceVersionList selectable={false} latestFirst />}
        </div>
        <SubstepNext
          enabled={savedVersionCount > 0}
          hint="还要上传一张参考图。"
          onNext={goNext}
        />
      </div>

      <div hidden={substep !== 4} className="min-w-0 max-w-full space-y-4 overflow-x-clip">
        {showReviewHint && <p className="break-words rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{LESSON2_REFERENCE_REVIEW_HINT}</p>}
        <div className="grid min-w-0 max-w-full grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {substep === 4 && <ReferenceVersionList />}
          <div className="min-w-0 max-w-full self-start">
            <section className="min-w-0 max-w-full space-y-2 rounded-lg border p-3">
              <h2 className="text-sm font-semibold">选定之后的自查</h2>
              <div className="min-w-0 space-y-2">
                <label className="flex min-w-0 items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1" checked={featuresVisible} onChange={event => setFeaturesVisible(event.target.checked)} />
                  <span className="min-w-0 break-words">关键特征看得清</span>
                </label>
                <label className="flex min-w-0 items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1" checked={noObviousConflict} onChange={event => setNoObviousConflict(event.target.checked)} />
                  <span className="min-w-0 break-words">与原作没有明显冲突</span>
                </label>
                <label className="flex min-w-0 items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1" checked={reusableForLaterFrames} onChange={event => setReusableForLaterFrames(event.target.checked)} />
                  <span className="min-w-0 break-words">后面的画面可以参考它</span>
                </label>
              </div>
              <div className="min-w-0 space-y-1">
                <label htmlFor="m2-l2-choice-reason" className="text-sm font-medium">选图理由</label>
                <Textarea
                  id="m2-l2-choice-reason"
                  value={choiceReason}
                  maxLength={1000}
                  rows={2}
                  className="min-h-0 max-w-full break-words"
                  onChange={event => setChoiceReason(event.target.value)}
                />
              </div>
              <p className="break-words text-sm text-muted-foreground">
                {isTeacherMode
                  ? "讲解模式不保存。未选图也不算完成。"
                  : "没选好可以先保存，但不算完成。"}
              </p>
            </section>
            <Lesson2ContinueButton
              enabled={block === ""}
              toStep={4}
              label="进入下一关"
              hint={block}
              hintBeside
              prepare={(current, now) => {
                const result = confirmModule2Lesson2ReferenceReview(current, checks, now)
                if (!result.ok) return { portfolio: current, error: result.reason }
                return { portfolio: result.portfolio, error: "" }
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
