/**
 * 文件说明：课时 5 第 3 关「试画一次，带回新图」。
 * 职责：学生从外部工具回来后，在这里上传结果。显示本轮目标和已经准备的提示词，允许按实际使用情况修改，并核对参考图。保存成功后进入比较，不替换当前四格。
 * 更新触发：上传入口、实际提示词核对、参考图互斥、保存后进入比较、教师投屏是否隐藏补做提示，或折叠示例的位置变化时，需要同步更新本文件与页面回归测试。
 */

import { useRef, useState } from "react"
import { ImagePlus, Loader2 } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  inspectModule2Lesson5RoundDrift,
  rememberModule2Lesson5GenerationRound,
  rememberModule2Lesson5Step,
  retargetModule2Lesson5GenerationRound,
  setModule2Lesson5ActiveDraft,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-update"
import type { AssetId } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { uploadModule2Lesson5PanelImage } from "@/modules/module-2-ai-comic/features/assets/upload-lesson5-panel-image"
import { Lesson5SampleFold } from "@/modules/module-2-ai-comic/lessons/lesson-5/components/Lesson5ComparisonCaseDeck"
import { Lesson5StepHeader } from "@/modules/module-2-ai-comic/lessons/lesson-5/components/lesson5-chrome"
import { LESSON5_PANEL_META } from "@/modules/module-2-ai-comic/lessons/lesson-5/config"
import {
  LESSON5_NO_REFERENCE_LABEL,
  LESSON5_UPLOAD_BLOCKED_LABEL,
  LESSON5_UPLOAD_BUSY_LABEL,
  LESSON5_UPLOAD_READY_LABEL,
} from "@/modules/module-2-ai-comic/lessons/lesson-5/copy"
import { lesson5VersionsShareMainImage } from "@/modules/module-2-ai-comic/lessons/lesson-5/guards"
import { useLesson5Assets } from "@/modules/module-2-ai-comic/lessons/lesson-5/lesson5-asset-check"
import { lesson5ReferenceChoices } from "@/modules/module-2-ai-comic/lessons/lesson-5/prompt-draft"

export default function Step3BringImage() {
  const navigate = useNavigate()
  const {
    portfolio,
    isTeacherMode,
    updatePortfolio,
    flushPortfolio,
    captureLesson5PanelImageUpload,
    submitPreparedImage,
    trackImageWork,
  } = useModule2State()
  const { gateOptions } = useLesson5Assets()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewUrlRef = useRef<string | null>(null)
  const draft = portfolio?.lesson5?.activeDraft ?? null
  const [actualPrompt, setActualPrompt] = useState(draft?.actualPromptText ?? draft?.promptDraft ?? "")
  const [toolLabel, setToolLabel] = useState("")
  const [attached, setAttached] = useState<AssetId[]>(draft?.referenceAssetIds ?? [])
  const [noReference, setNoReference] = useState(draft?.noReferenceAttached ?? false)
  const [file, setFile] = useState<File | null>(null)
  const [localPreview, setLocalPreview] = useState<string | null>(null)
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [roundDecision, setRoundDecision] = useState<"keep-original-round" | "start-new-round" | null>(null)

  if (!portfolio?.lesson5 || !draft) {
    if (isTeacherMode) {
      return (
        <div>
          <Lesson5StepHeader
            step={3}
            title="试画一次，带回新图"
            lead="试画一次，把新图带回来。当前四格先不动，下一关再决定用哪一张。"
          />
        </div>
      )
    }
    return (
      <div>
        <Lesson5StepHeader step={3} title="试画一次，带回新图" lead="先回第 2 关想好这次怎么改。" />
        <Lesson5SampleFold stepId={3} />
        <p className="rounded-lg border bg-muted/30 p-4 text-sm">这一关还没有准备好的修改。先回第 2 关写清改哪一处。示例可以先看，不会替你交图。</p>
        <Button type="button" variant="outline" className="mt-4" onClick={() => navigate("/module/2/lesson/5/step/2")}>回第 2 关</Button>
      </div>
    )
  }

  const slot = draft.slot
  const meta = LESSON5_PANEL_META[slot]
  const references = lesson5ReferenceChoices(portfolio)
  const drift = inspectModule2Lesson5RoundDrift(portfolio)
  const sameImage = lesson5VersionsShareMainImage(portfolio, draft.beforeVersionId, draft.candidateAfterVersionId)
  const uploadReady = Boolean(file)
    && actualPrompt.trim() !== ""
    && (noReference || attached.length > 0)
    && !(noReference && attached.length > 0)

  const chooseFile = (picked: File | null) => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    previewUrlRef.current = null
    setFile(picked)
    if (!picked) {
      setLocalPreview(null)
      return
    }
    const url = URL.createObjectURL(picked)
    previewUrlRef.current = url
    setLocalPreview(url)
  }

  const toggleAttached = (assetId: AssetId) => {
    setNoReference(false)
    setAttached(current => current.includes(assetId) ? current.filter(item => item !== assetId) : [...current, assetId])
  }

  const retarget = () => {
    let failure = ""
    updatePortfolio((current) => {
      const next = retargetModule2Lesson5GenerationRound(current, slot, new Date().toISOString(), gateOptions)
      if (!next.ok) {
        failure = next.reason
        return current
      }
      return next.portfolio
    })
    if (failure) setError(failure)
    else {
      setRoundDecision("start-new-round")
      setNotice("已按现在的画面重新准备。可以再上传。")
    }
  }

  const upload = async () => {
    if (!file || busy || !uploadReady) return
    if (drift.status === "drifted" && !roundDecision) {
      setError("作画时的画面和现在选的不一样。请先选择按当时依据保存，或用当前选图重新准备。")
      return
    }
    setBusy(true)
    setError("")
    try {
      let failure = ""
      updatePortfolio((current) => {
        const now = new Date().toISOString()
        const drafted = setModule2Lesson5ActiveDraft(current, {
          slot,
          problem: current.lesson5?.activeDraft?.problem ?? draft.problem,
          changedConditions: current.lesson5?.activeDraft?.changedConditions ?? draft.changedConditions,
          keepNote: current.lesson5?.activeDraft?.keepNote ?? draft.keepNote,
          promptDraft: current.lesson5?.activeDraft?.promptDraft ?? draft.promptDraft,
          actualPromptText: actualPrompt.trim(),
          actualPromptStatus: "confirmed",
          referenceAssetIds: noReference ? [] : attached,
          noReferenceAttached: noReference,
        }, now, gateOptions)
        if (!drafted.ok) {
          failure = drafted.reason
          return current
        }
        if (drafted.portfolio.lesson5?.pendingGenerationRound) return drafted.portfolio
        const rounded = rememberModule2Lesson5GenerationRound(drafted.portfolio, slot, now, gateOptions)
        if (!rounded.ok) {
          failure = rounded.reason
          return drafted.portfolio
        }
        return rounded.portfolio
      })
      if (failure) {
        setError(failure)
        return
      }
      const result = await uploadModule2Lesson5PanelImage({
        file,
        input: {
          slot,
          prompt: actualPrompt.trim(),
          attachedAssetIds: noReference ? [] : attached,
          noReferenceAttached: noReference,
          roundDecision: roundDecision ?? undefined,
          toolLabel,
          activate: false,
        },
        captureUpload: captureLesson5PanelImageUpload,
        submit: submitPreparedImage,
        trackWork: trackImageWork,
      })
      if (result.status !== "saved") {
        setError(result.message || "这张图还没有保存成功，草稿还在，可以重试。")
        return
      }
      updatePortfolio(current => rememberModule2Lesson5Step(current, 4, gateOptions))
      await flushPortfolio()
      navigate("/module/2/lesson/5/step/4")
    } catch {
      setError("保存没有成功，草稿还在，请重试。")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-w-0 max-w-full">
      <Lesson5StepHeader
        step={3}
        title="试画一次，带回新图"
        lead={`把${meta.label}这一轮画好的图放进来。当前四格先不动，下一关再决定用哪一张。`}
      />
      <Lesson5SampleFold stepId={3} />
      <section className="mb-4 rounded-xl border bg-muted/30 p-4 text-sm leading-relaxed">
        <p><span className="font-medium">这一格：</span>{meta.label}</p>
        <p className="mt-1"><span className="font-medium">要解决的问题：</span>{draft.problem.trim() || "还没有问题。"}</p>
        <p className="mt-1 whitespace-pre-wrap"><span className="font-medium">先前准备的提示词：</span>{draft.promptDraft.trim() || "还没有草稿。"}</p>
      </section>
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
        <section aria-label="选择新图" className="space-y-3 rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">选择这一轮生成的图片</h2>
            <span className="text-xs text-muted-foreground">PNG / JPEG / WebP</span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(event) => {
              const picked = event.target.files?.[0] ?? null
              event.target.value = ""
              chooseFile(picked)
            }}
          />
          {!file ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/45 bg-primary/5 px-4 py-6 text-center"
            >
              <ImagePlus className="h-6 w-6 text-primary" />
              <span className="text-sm font-medium">点这里选择图片</span>
            </button>
          ) : (
            <div className="space-y-2">
              <img src={localPreview ?? ""} alt="待保存的新图预览" className="max-h-64 w-full object-contain" />
              <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()}>换一张</Button>
            </div>
          )}
        </section>
        <section className="space-y-3 rounded-xl border bg-card p-4">
          {drift.status === "drifted" && (
            <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
              <p>{drift.message}</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant={roundDecision === "keep-original-round" ? "default" : "outline"} onClick={() => setRoundDecision("keep-original-round")}>
                  按当时依据保存为本轮尝试
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={retarget}>用当前选图重新准备</Button>
              </div>
            </div>
          )}
          <label className="block text-sm font-medium" htmlFor="m2-l5-actual">实际使用的提示词</label>
          <Textarea id="m2-l5-actual" rows={4} value={actualPrompt} onChange={event => setActualPrompt(event.target.value)} />
          <Button type="button" size="sm" variant="outline" onClick={() => setActualPrompt(draft.promptDraft)}>
            用先前准备的提示词
          </Button>
          <label className="block text-sm font-medium" htmlFor="m2-l5-tool">外部工具（可以不填）</label>
          <input id="m2-l5-tool" className="w-full rounded-md border bg-background px-3 py-2 text-sm" value={toolLabel} onChange={event => setToolLabel(event.target.value)} />
          <p className="text-xs text-muted-foreground">勾选这次真正交给工具的参考图，或勾选「{LESSON5_NO_REFERENCE_LABEL}」。两样不能同时选。</p>
          <ul className="space-y-1">
            {references.map(item => (
              <li key={item.assetId}>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={attached.includes(item.assetId)} onChange={() => toggleAttached(item.assetId)} />
                  {item.label}
                </label>
              </li>
            ))}
          </ul>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={noReference}
              onChange={(event) => {
                setNoReference(event.target.checked)
                if (event.target.checked) setAttached([])
              }}
            />
            {LESSON5_NO_REFERENCE_LABEL}
          </label>
          <Button type="button" disabled={!uploadReady || busy} onClick={() => void upload()}>
            {busy ? (
              <>
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                {LESSON5_UPLOAD_BUSY_LABEL}
              </>
            ) : uploadReady ? LESSON5_UPLOAD_READY_LABEL : LESSON5_UPLOAD_BLOCKED_LABEL}
          </Button>
        </section>
      </div>
      {notice && <p role="status" className="mt-4 text-sm text-muted-foreground">{notice}</p>}
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
      {sameImage && <p className="mt-2 text-sm text-amber-900">这张和修改前是同一张图，不能计成一轮。请换一张真正改过的结果。</p>}
      <Button type="button" variant="outline" className="mt-6" onClick={() => navigate("/module/2/lesson/5/step/2")}>回第 2 关</Button>
    </div>
  )
}
