/**
 * 文件说明：课时 5 第 4 关「比较两版，选一张」。
 * 职责：并排看同一格的修改前和这次尝试，带回第 1 关的问题。学生写下哪一处变了、有没有解决原来的问题，然后采用新图或保留原图。两种选择同样有效。一轮之后可以继续改这一格，或另选一格；两轮齐了就去连读。
 * 更新触发：对比布局、选版是否替换当前格、教师投屏是否隐藏补做提示，或完成后的两个去向变化时，需要同步更新本文件与页面回归测试。
 */

import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  describeLesson5VersionPrompt,
  isLesson5SubstantiveText,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import {
  commitModule2Lesson5Attempt,
  rememberModule2Lesson5Step,
  setModule2Lesson5ActiveDraft,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-update"
import type { Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"
import { Lesson5ContinueButton, Lesson5StepHeader } from "@/modules/module-2-ai-comic/lessons/lesson-5/components/lesson5-chrome"
import { LESSON5_COMPARE_GRID_CLASS, LESSON5_PANEL_META } from "@/modules/module-2-ai-comic/lessons/lesson-5/config"
import {
  LESSON5_ADOPT_LABEL,
  LESSON5_CONTINUE_SLOT_LABEL,
  LESSON5_GO_READ_LABEL,
  LESSON5_KEEP_LABEL,
  LESSON5_OTHER_SLOT_LABEL,
  LESSON5_SAME_IMAGE_NOTE,
  LESSON5_SAVE_ROUND_LABEL,
  LESSON5_UNKNOWN_PROMPT,
} from "@/modules/module-2-ai-comic/lessons/lesson-5/copy"
import { lesson5RoundProgressLabel, lesson5VersionsShareMainImage } from "@/modules/module-2-ai-comic/lessons/lesson-5/guards"
import { useLesson5Assets } from "@/modules/module-2-ai-comic/lessons/lesson-5/lesson5-asset-check"

export default function Step4CompareVersions() {
  const navigate = useNavigate()
  const { portfolio, isTeacherMode, updatePortfolio, flushPortfolio } = useModule2State()
  const { gateOptions, versionPreviews } = useLesson5Assets()
  const draft = portfolio?.lesson5?.activeDraft ?? null
  const [changed, setChanged] = useState(draft?.changedConditions ?? "")
  const [evidence, setEvidence] = useState(draft?.evidence ?? "")
  const [reason, setReason] = useState(draft?.choiceReason ?? "")
  const [choice, setChoice] = useState<"adopt-attempt" | "keep-before" | null>(draft?.choice ?? null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)

  if (!portfolio?.lesson5) {
    if (isTeacherMode) {
      return (
        <div>
          <Lesson5StepHeader
            step={4}
            title="比较两版，选一张"
            lead="看同一格的修改前和这次尝试。哪一处变了？这处变化有没有解决原来的问题？采用新图和保留原图都可以。"
          />
        </div>
      )
    }
    return (
      <div>
        <Lesson5StepHeader step={4} title="比较两版，选一张" lead="请先从第 1 关开始。" />
        <p className="rounded-lg border bg-muted/30 p-4 text-sm leading-relaxed">
          还没有开始比较。请先从第 1 关选一格。
        </p>
      </div>
    )
  }

  const progress = lesson5RoundProgressLabel(portfolio, gateOptions)
  const beforeId = draft?.beforeVersionId ?? null
  const afterId = draft?.candidateAfterVersionId ?? null
  const sameImage = lesson5VersionsShareMainImage(portfolio, beforeId, afterId)
  const problem = draft?.problem ?? ""
  const ready = Boolean(beforeId && afterId && !sameImage && choice)
    && isLesson5SubstantiveText(problem)
    && isLesson5SubstantiveText(changed)
    && isLesson5SubstantiveText(evidence)
    && isLesson5SubstantiveText(reason)
  const saved = Boolean(draft?.choice)

  const save = async () => {
    if (!draft || !afterId || !choice || busy) return
    setBusy(true)
    setError("")
    try {
      let failure = ""
      let outcome = ""
      updatePortfolio((current) => {
        const next = commitModule2Lesson5Attempt(current, {
          afterVersionId: afterId,
          problem,
          changedConditions: changed,
          evidence,
          choiceReason: reason,
          choice,
        }, new Date().toISOString(), gateOptions)
        if (!next.ok) {
          failure = next.reason
          return current
        }
        outcome = next.outcome ?? "verified"
        return next.portfolio
      })
      if (failure) {
        setError(failure)
        return
      }
      if (outcome === "same-image") {
        setNotice(LESSON5_SAME_IMAGE_NOTE)
        return
      }
      if (outcome === "duplicate") {
        setNotice("这一对已经记过，不会再加一轮。")
        return
      }
      await flushPortfolio()
      setNotice(choice === "keep-before" ? "已记下。当前四格仍用原来的那张。" : "已记下。当前这一格换成了这次尝试。")
    } catch {
      setError("还没有保存成功，填写的内容还在，请重试。")
    } finally {
      setBusy(false)
    }
  }

  const continueSame = async () => {
    if (!draft) return
    updatePortfolio((current) => {
      const next = setModule2Lesson5ActiveDraft(current, {
        slot: draft.slot,
        problem: draft.problem,
        changedConditions: "",
        keepNote: "",
        promptDraft: "",
        evidence: "",
        choice: null,
        choiceReason: "",
      }, new Date().toISOString(), gateOptions)
      if (!next.ok) return current
      return rememberModule2Lesson5Step(next.portfolio, 2, gateOptions)
    })
    await flushPortfolio()
    navigate("/module/2/lesson/5/step/2")
  }

  const pickAnother = async () => {
    updatePortfolio(current => rememberModule2Lesson5Step(current, 1, gateOptions))
    await flushPortfolio()
    navigate("/module/2/lesson/5/step/1")
  }

  return (
    <div className="min-w-0 max-w-full space-y-5">
      <Lesson5StepHeader
        step={4}
        title="比较两版，选一张"
        lead="看同一格的修改前和这次尝试。哪一处变了？这处变化有没有解决原来的问题？采用新图和保留原图都可以。"
      />
      {!draft || !beforeId || !afterId ? (
        isTeacherMode ? null : (
          <p className="rounded-lg border bg-muted/30 p-4 text-sm">
            还没有同一格的修改前和这次尝试。可以回第 3 关带回新图。两轮都核实过的话，也可以直接去第 5 关连读。
          </p>
        )
      ) : (
        <>
          <p className="rounded-lg border bg-card p-3 text-sm leading-relaxed">
            <span className="font-medium">第 1 关的问题：</span>{problem.trim() || "还没有写下问题。"}
          </p>
          <div className={LESSON5_COMPARE_GRID_CLASS}>
            <CompareCard badge="修改前" versionId={beforeId} portfolio={portfolio} versionPreviews={versionPreviews} />
            <CompareCard badge="这次尝试" versionId={afterId} portfolio={portfolio} versionPreviews={versionPreviews} />
          </div>
          {sameImage && (
            <p role="status" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
              {LESSON5_SAME_IMAGE_NOTE}
            </p>
          )}
          <label className="block text-sm font-medium" htmlFor="m2-l5-changed">这次实际改了什么</label>
          <Textarea id="m2-l5-changed" rows={2} value={changed} onChange={event => setChanged(event.target.value)} />
          <label className="block text-sm font-medium" htmlFor="m2-l5-evidence">哪一处变了？这处变化有没有解决原来的问题？</label>
          <Textarea id="m2-l5-evidence" rows={3} value={evidence} onChange={event => setEvidence(event.target.value)} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button type="button" variant={choice === "adopt-attempt" ? "default" : "outline"} onClick={() => setChoice("adopt-attempt")}>
              {LESSON5_ADOPT_LABEL}
            </Button>
            <Button type="button" variant={choice === "keep-before" ? "default" : "outline"} onClick={() => setChoice("keep-before")}>
              {LESSON5_KEEP_LABEL}
            </Button>
          </div>
          {choice && (
            <>
              <label className="block text-sm font-medium" htmlFor="m2-l5-reason">我这样选，因为……</label>
              <Textarea id="m2-l5-reason" rows={3} value={reason} onChange={event => setReason(event.target.value)} />
            </>
          )}
          <div className="flex justify-end">
            <Button type="button" disabled={!ready || busy} onClick={() => void save()}>
              {busy ? "正在保存…" : LESSON5_SAVE_ROUND_LABEL}
            </Button>
          </div>
        </>
      )}
      {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {(saved || notice.startsWith("已记下")) && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => void continueSame()}>{LESSON5_CONTINUE_SLOT_LABEL}</Button>
          <Button type="button" variant="outline" onClick={() => void pickAnother()}>{LESSON5_OTHER_SLOT_LABEL}</Button>
        </div>
      )}
      <Lesson5ContinueButton
        enabled={progress === "2/2"}
        toStep={5}
        prevStep={3}
        prevLabel="回第 3 关"
        label={LESSON5_GO_READ_LABEL}
        gateOptions={gateOptions}
        missingItems={progress === "2/2" ? [] : ["还需要两轮能打开、并且四项依据都写清楚的修改。"]}
      />
    </div>
  )
}

function CompareCard({
  badge,
  versionId,
  portfolio,
  versionPreviews,
}: {
  badge: string
  versionId: string
  portfolio: Module2Portfolio
  versionPreviews: Readonly<Record<string, { status: "loading" | "ready" | "missing"; url: string | null; width: number | null; height: number | null }>>
}) {
  const version = portfolio.imageVersions.find(item => item.id === versionId)
  const preview = versionPreviews[versionId]
  const prompt = version ? describeLesson5VersionPrompt(portfolio, version) : { status: "unknown" as const, text: null }
  const slotLabel = version && (version.slot === "opening" || version.slot === "development" || version.slot === "turn" || version.slot === "ending")
    ? LESSON5_PANEL_META[version.slot].label
    : "这一格"
  return (
    <article className="space-y-2 rounded-xl border bg-card p-3">
      <h2 className="text-sm font-bold">{badge}</h2>
      <p className="text-xs text-muted-foreground">{slotLabel}</p>
      <Lesson3ZoomableImage
        status={preview?.status ?? "missing"}
        url={preview?.url ?? null}
        alt={badge}
        title={badge}
        width={preview?.width}
        height={preview?.height}
        frameClassName="h-64 bg-muted/20 object-contain"
        imgClassName="max-h-56 object-contain"
      />
      <details>
        <summary className="cursor-pointer text-xs font-medium">实际提示词与参考图</summary>
        <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed">
          {prompt.status === "unknown" ? LESSON5_UNKNOWN_PROMPT : prompt.text}
        </p>
      </details>
    </article>
  )
}
