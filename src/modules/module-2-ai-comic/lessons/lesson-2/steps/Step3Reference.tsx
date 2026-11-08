/**
 * 文件说明：课时 2 第 3 关「制作角色参考图」。
 * 职责：编辑并复制提示词，说明去外部工具生成，上传时核对实际提示词，再选图、做三项自查并写理由。上传成功不自动选中，也不算完成本关。
 * 更新触发：上传顺序、自查项、外部生成说明或进入下一关的条件变化时，需要同步更新本文件。
 */

import { useEffect, useRef, useState } from "react"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  confirmModule2Lesson2ReferenceReview,
  setModule2Lesson2PromptDraft,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import { MODULE2_IMAGE_STUDENT_MESSAGES } from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import { uploadModule2ReferenceImage } from "@/modules/module-2-ai-comic/features/assets/upload-reference-image"
import { Lesson2ContinueButton, Lesson2StepHeader } from "@/modules/module-2-ai-comic/lessons/lesson-2/components/lesson2-chrome"
import { PromptDraftEditor } from "@/modules/module-2-ai-comic/lessons/lesson-2/components/PromptDraftEditor"
import { ReferenceVersionList } from "@/modules/module-2-ai-comic/lessons/lesson-2/components/ReferenceVersionList"
import { buildModule2Lesson2PromptDraft } from "@/modules/module-2-ai-comic/lessons/lesson-2/prompt-draft"
import { lesson2ReferenceBlockReason } from "@/modules/module-2-ai-comic/lessons/lesson-2/guards"
import { LESSON2_REFERENCE_REVIEW_HINT } from "@/modules/module-2-ai-comic/lessons/lesson-2/copy"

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
  const [actualPrompt, setActualPrompt] = useState("")
  const [promptConfirmed, setPromptConfirmed] = useState(false)
  const [toolLabel, setToolLabel] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [uploadMessage, setUploadMessage] = useState("")
  const [uploading, setUploading] = useState(false)
  const [featuresVisible, setFeaturesVisible] = useState(false)
  const [noObviousConflict, setNoObviousConflict] = useState(false)
  const [reusableForLaterFrames, setReusableForLaterFrames] = useState(false)
  const [choiceReason, setChoiceReason] = useState("")
  const filledDraft = useRef(false)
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

  const upload = async () => {
    if (!file || uploading || !promptConfirmed || actualPrompt.trim() === "") return
    const captured = captureReferenceImageUpload({ prompt: actualPrompt, toolLabel })
    if (!captured.ok) {
      setUploadMessage(captured.message)
      return
    }
    setUploading(true)
    setUploadMessage(MODULE2_IMAGE_STUDENT_MESSAGES.processing)
    const work = uploadModule2ReferenceImage(file, captured.capture, submitPreparedReferenceImage, (message) => {
      setUploadMessage(message)
    })
    trackReferenceImageWork(work)
    try {
      const result = await work
      if (result.status === "saved") {
        setUploadMessage("这张图已经保存。它还没有被选中，本关也还没有完成。")
        setFile(null)
        if (fileRef.current) fileRef.current.value = ""
        return
      }
      setUploadMessage(result.message || result.studentMessages.saveFailed)
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="min-w-0">
      <Lesson2StepHeader
        step={3}
        title="制作角色参考图"
        lead="先整理提示词，再到外部工具生成，下载后上传并选定一张。约 15 分钟。本站不直接画图。"
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <PromptDraftEditor />
          <section className="space-y-2 rounded-lg border p-4 text-sm leading-relaxed">
            <h2 className="font-semibold">到外部工具里生成</h2>
            <p>用你平时的绘图工具。这里不连接站内模型，也不选择厂商。</p>
            <p>建议简单背景，角色清楚，主要特征不被挡住。建议画幅 1:1，约 1024×1024，并在工具的尺寸设置里选好大小。不是正方形也可以上传，只会提示，不会因此拒绝。</p>
            <p>复制提示词不等于已经发给工具。生成后把图片下载到这台电脑，再在下面上传。</p>
          </section>
          <section className="space-y-3 rounded-lg border p-4">
            <h2 className="text-sm font-semibold">上传参考图</h2>
            <label htmlFor="m2-l2-actual-prompt" className="text-sm font-medium">实际使用的提示词</label>
            <Textarea
              id="m2-l2-actual-prompt"
              value={actualPrompt}
              maxLength={8000}
              rows={6}
              disabled={!lesson2 || uploading}
              placeholder="把你真正发给工具的文字贴在这里。可以和上面的草稿不一样。"
              onChange={(event) => setActualPrompt(event.target.value)}
            />
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={promptConfirmed}
                disabled={uploading}
                onChange={(event) => setPromptConfirmed(event.target.checked)}
              />
              <span>这里是我实际使用的提示词</span>
            </label>
            <label htmlFor="m2-l2-tool-label" className="text-sm font-medium">外部工具名称（可选）</label>
            <Input
              id="m2-l2-tool-label"
              value={toolLabel}
              maxLength={80}
              disabled={uploading}
              placeholder="可以留空，不必填写模型版本"
              onChange={(event) => setToolLabel(event.target.value)}
            />
            <label htmlFor="m2-l2-image-file" className="text-sm font-medium">选择图片</label>
            <input
              ref={fileRef}
              id="m2-l2-image-file"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={!lesson2 || uploading}
              className="block max-w-full text-sm"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
            <Button
              type="button"
              className="h-auto max-w-full whitespace-normal"
              disabled={!lesson2 || uploading || !file || !promptConfirmed || actualPrompt.trim() === ""}
              onClick={() => void upload()}
            >
              {uploading ? "图片正在处理，请稍候。" : "上传这张参考图"}
            </Button>
            {(!promptConfirmed || actualPrompt.trim() === "" || !file) && !uploading && (
              <p className="text-sm text-muted-foreground">请先写上实际提示词、确认这句话，并选择一张图片。</p>
            )}
            {uploadMessage && <p role="status" className="text-sm">{uploadMessage}</p>}
          </section>
        </div>
        <div className="min-w-0 space-y-4">
          {showReviewHint && <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{LESSON2_REFERENCE_REVIEW_HINT}</p>}
          <ReferenceVersionList />
          <section className="space-y-3 rounded-lg border p-4">
            <h2 className="text-sm font-semibold">选定之后的自查</h2>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={featuresVisible} onChange={event => setFeaturesVisible(event.target.checked)} />
              <span>关键特征看得清</span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={noObviousConflict} onChange={event => setNoObviousConflict(event.target.checked)} />
              <span>与原作没有明显冲突</span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={reusableForLaterFrames} onChange={event => setReusableForLaterFrames(event.target.checked)} />
              <span>后面的画面可以参考它</span>
            </label>
            <label htmlFor="m2-l2-choice-reason" className="text-sm font-medium">选图理由</label>
            <Textarea id="m2-l2-choice-reason" value={choiceReason} maxLength={1000} rows={4} onChange={event => setChoiceReason(event.target.value)} />
            <p className="text-sm text-muted-foreground">
              {isTeacherMode
                ? "讲解模式不保存学习包。未选图时也不能把这一关当成完成。"
                : "还没选好也可以用右上角「保存学习包」。这只保存目前的记录，不算完成本关。"}
            </p>
          </section>
        </div>
      </div>
      <Lesson2ContinueButton
        enabled={block === ""}
        toStep={4}
        label="进入下一关"
        hint={block}
        prepare={(current, now) => {
          const result = confirmModule2Lesson2ReferenceReview(current, checks, now)
          if (!result.ok) return { portfolio: current, error: result.reason }
          return { portfolio: result.portfolio, error: "" }
        }}
      />
    </div>
  )
}
