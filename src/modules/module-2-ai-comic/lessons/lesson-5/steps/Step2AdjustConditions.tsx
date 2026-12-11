/**
 * 文件说明：课时 5 第 2 关「想好这次怎么改」。
 * 职责：带上目标格、修改前的图和第 1 关的问题。学生决定这次改哪一处、留下哪些细节，得到可复制的提示词，并可以下载参考图。不在这一关上传。
 * 更新触发：改哪一处、保留细节、提示词草稿、参考图下载、教师投屏是否隐藏补做提示，或折叠示例的位置变化时，需要同步更新本文件与页面回归测试。
 */

import { useState } from "react"
import { Copy } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { getModule2Lesson3EffectiveNarrative } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import { getModule2Lesson4EffectiveSentences } from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  describeLesson5VersionPrompt,
  isLesson5SubstantiveText,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import {
  rememberModule2Lesson5GenerationRound,
  setModule2Lesson5ActiveDraft,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-update"
import type { AssetId, FourPart, Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"
import { Lesson5SampleFold } from "@/modules/module-2-ai-comic/lessons/lesson-5/components/Lesson5ComparisonCaseDeck"
import { Lesson5ContinueButton, Lesson5StepHeader } from "@/modules/module-2-ai-comic/lessons/lesson-5/components/lesson5-chrome"
import { LESSON5_PANEL_META } from "@/modules/module-2-ai-comic/lessons/lesson-5/config"
import { LESSON5_GO_DRAW_LABEL, LESSON5_UNKNOWN_PROMPT } from "@/modules/module-2-ai-comic/lessons/lesson-5/copy"
import { useLesson5Assets } from "@/modules/module-2-ai-comic/lessons/lesson-5/lesson5-asset-check"
import { buildLesson5PromptDraft, lesson5ReferenceChoices } from "@/modules/module-2-ai-comic/lessons/lesson-5/prompt-draft"

function sentenceFor(portfolio: Module2Portfolio, slot: FourPart): string {
  if (slot === "opening" || slot === "development") {
    return getModule2Lesson3EffectiveNarrative(portfolio)[slot]
  }
  return getModule2Lesson4EffectiveSentences(portfolio)[slot]
}

export default function Step2AdjustConditions() {
  const { portfolio, isTeacherMode, updatePortfolio, readReferenceAsset } = useModule2State()
  const { gateOptions, versionPreviews } = useLesson5Assets()
  const draft = portfolio?.lesson5?.activeDraft ?? null
  const [keepNote, setKeepNote] = useState(draft?.keepNote ?? "")
  const [changed, setChanged] = useState(draft?.changedConditions ?? "")
  const [promptDraft, setPromptDraft] = useState(draft?.promptDraft ?? "")
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")

  if (!portfolio?.lesson5 || !draft) {
    if (isTeacherMode) {
      return (
        <div>
          <Lesson5StepHeader
            step={2}
            title="想好这次怎么改"
            lead="决定这次主要改哪一处，哪些细节要留下？"
          />
        </div>
      )
    }
    return (
      <div>
        <Lesson5StepHeader step={2} title="想好这次怎么改" lead="先回第 1 关选一格，并写清哪里容易看错。" />
        <Lesson5SampleFold stepId={2} />
        <p className="mb-4 rounded-lg border bg-muted/30 p-4 text-sm">这一关还没有目标格。先回第 1 关选一格，示例可以先看，不会填进回答。</p>
        <Lesson5ContinueButton enabled={false} toStep={1} prevStep={1} label="回第 1 关" missingItems={["还没有确定目标格。"]} />
      </div>
    )
  }

  const slot = draft.slot
  const meta = LESSON5_PANEL_META[slot]
  const before = portfolio.imageVersions.find(item => item.id === draft.beforeVersionId)
  const promptFact = before ? describeLesson5VersionPrompt(portfolio, before) : { status: "unknown" as const, text: null }
  const beforePreview = before ? versionPreviews[before.id] : undefined
  const references = lesson5ReferenceChoices(portfolio)
  const ready = isLesson5SubstantiveText(changed)

  const saveText = (nextKeep: string, nextChanged: string, nextPrompt: string) => {
    let failure = ""
    updatePortfolio((current) => {
      const next = setModule2Lesson5ActiveDraft(current, {
        slot,
        problem: current.lesson5?.activeDraft?.problem ?? draft.problem,
        keepNote: nextKeep,
        changedConditions: nextChanged,
        promptDraft: nextPrompt,
      }, new Date().toISOString(), gateOptions)
      if (!next.ok) {
        failure = next.reason
        return current
      }
      return next.portfolio
    })
    setError(failure)
  }

  const composedPrompt = () => promptDraft.trim() || buildLesson5PromptDraft({
    sentence: sentenceFor(portfolio, slot),
    keepNote,
    changedConditions: changed,
  })

  const copyPrompt = async () => {
    const text = composedPrompt()
    setPromptDraft(text)
    saveText(keepNote, changed, text)
    try {
      await navigator.clipboard.writeText(text)
      setNotice("已复制。复制成功还不表示已经投喂。")
    } catch {
      setNotice("没能自动复制，请选中草稿手动复制。")
    }
  }

  const downloadReference = async (assetId: AssetId, label: string) => {
    const stored = await readReferenceAsset(assetId)
    if (!stored) {
      setError("这张参考图暂时读不到，可以改下别的，或者画的时候不附参考图。")
      return
    }
    const url = URL.createObjectURL(stored.blob)
    const anchor = document.createElement("a")
    anchor.href = url
    const ext = stored.blob.type.includes("png") ? "png" : stored.blob.type.includes("webp") ? "webp" : "jpg"
    anchor.download = `课时5_${label}_参考.${ext}`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="min-w-0 max-w-full">
      <Lesson5StepHeader
        step={2}
        title="想好这次怎么改"
        lead={`目标是${meta.label}。问题已经带过来了。决定这次主要改哪一处，哪些细节要留下，然后复制提示词去画。`}
      />
      <Lesson5SampleFold stepId={2} />
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-xl border bg-card p-4">
          <h2 className="text-base font-semibold">修改前 · {meta.label}</h2>
          <Lesson3ZoomableImage
            status={beforePreview?.status ?? "missing"}
            url={beforePreview?.url ?? null}
            alt={`${meta.label}修改前`}
            title={meta.label}
            width={beforePreview?.width}
            height={beforePreview?.height}
            frameClassName="h-64 bg-muted/20 object-contain"
            imgClassName="max-h-56 object-contain"
          />
          <p className="rounded-lg bg-muted/40 p-3 text-sm leading-relaxed">
            <span className="font-medium">第 1 关的问题：</span>
            {draft.problem.trim() || "还没有写下问题。"}
          </p>
          <p className="text-xs text-muted-foreground">
            当时的提示词：{promptFact.status === "unknown" ? LESSON5_UNKNOWN_PROMPT : promptFact.text}
          </p>
        </section>
        <section className="space-y-3 rounded-xl border bg-card p-4">
          <label className="block text-sm font-medium" htmlFor="m2-l5-change">这次主要改哪一处</label>
          <Textarea
            id="m2-l5-change"
            rows={3}
            value={changed}
            placeholder="建议一次只改一件事。真的改了多项，就照实写。"
            onChange={(event) => {
              setChanged(event.target.value)
              saveText(keepNote, event.target.value, promptDraft)
            }}
          />
          <label className="block text-sm font-medium" htmlFor="m2-l5-keep">哪些细节要保留</label>
          <Textarea
            id="m2-l5-keep"
            rows={3}
            value={keepNote}
            onChange={(event) => {
              setKeepNote(event.target.value)
              saveText(event.target.value, changed, promptDraft)
            }}
          />
          <label className="block text-sm font-medium" htmlFor="m2-l5-prompt">可以复制的提示词</label>
          <Textarea
            id="m2-l5-prompt"
            rows={5}
            value={promptDraft}
            onChange={(event) => {
              setPromptDraft(event.target.value)
              saveText(keepNote, changed, event.target.value)
            }}
          />
          <Button type="button" variant="outline" onClick={() => void copyPrompt()}>
            <Copy className="mr-1.5 h-4 w-4" />
            复制提示词
          </Button>
          <p className="text-xs text-muted-foreground">到你常用的绘图工具里粘贴。复制成功还不表示已经投喂。</p>
        </section>
      </div>
      <section className="mt-4 rounded-xl border bg-card p-4">
        <h2 className="text-sm font-semibold">需要的话，下载参考图</h2>
        <ul className="mt-2 space-y-2">
          {references.map(item => (
            <li key={item.assetId} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>{item.label}</span>
              <Button type="button" size="sm" variant="outline" onClick={() => void downloadReference(item.assetId, item.label)}>
                下载这张
              </Button>
            </li>
          ))}
        </ul>
      </section>
      {notice && <p role="status" className="mt-3 text-sm text-muted-foreground">{notice}</p>}
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
      <Lesson5ContinueButton
        enabled={ready}
        toStep={3}
        prevStep={1}
        prevLabel="回第 1 关"
        label={LESSON5_GO_DRAW_LABEL}
        gateOptions={gateOptions}
        missingItems={[ready ? "" : "先写清这次主要改哪一处。"]}
        prepare={(current, now) => {
          const nextPrompt = composedPrompt()
          const drafted = setModule2Lesson5ActiveDraft(current, {
            slot,
            problem: current.lesson5?.activeDraft?.problem ?? draft.problem,
            keepNote,
            changedConditions: changed,
            promptDraft: nextPrompt,
          }, now, gateOptions)
          if (!drafted.ok) return { portfolio: current, error: drafted.reason }
          const rounded = rememberModule2Lesson5GenerationRound(drafted.portfolio, slot, now, gateOptions)
          if (!rounded.ok) return { portfolio: drafted.portfolio, error: rounded.reason }
          return { portfolio: rounded.portfolio, error: "" }
        }}
      />
    </div>
  )
}
