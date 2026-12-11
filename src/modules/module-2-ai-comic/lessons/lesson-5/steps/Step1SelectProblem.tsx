/**
 * 文件说明：课时 5 第 1 关「找出容易看错的地方」。
 * 职责：资料齐时直接显示学生自己的四格；选格时才开始课时 5。默认遮住分镜。学生写下一句观察后，用「去想怎么改」保存并进入第 2 关。历史核对只在学生主动打开，并且一次只给一张卡。
 * 更新触发：第 1 关的选格、观察填写、前进按钮位置、历史入口一次只展示一对、教师投屏是否隐藏补做提示，或折叠示例的位置变化时，需要同步更新本文件与页面回归测试。
 */

import { useState } from "react"
import { ArrowRight, Loader2 } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { getModule2Lesson3EffectiveNarrative } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import { getModule2Lesson4EffectiveSentences } from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  canEnterModule2Lesson5ReadThrough,
  deriveModule2Lesson5ReviewNeeded,
  describeLesson5VersionPrompt,
  isLesson5SubstantiveText,
  listCountedLesson5Rounds,
  scanModule2Lesson5HistoricalCandidates,
  type Lesson5HistoricalCandidate,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import {
  assessModule2Lesson5Entry,
  initializeModule2Lesson5,
  rememberModule2Lesson5Step,
  setModule2Lesson5ActiveDraft,
  verifyModule2Lesson5HistoricalRound,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-update"
import type { FourPart, Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"
import { Lesson5SampleFold } from "@/modules/module-2-ai-comic/lessons/lesson-5/components/Lesson5ComparisonCaseDeck"
import { Lesson5FourStrip } from "@/modules/module-2-ai-comic/lessons/lesson-5/components/Lesson5FourStrip"
import { Lesson5StepHeader } from "@/modules/module-2-ai-comic/lessons/lesson-5/components/lesson5-chrome"
import { LESSON5_PANEL_META } from "@/modules/module-2-ai-comic/lessons/lesson-5/config"
import {
  LESSON5_DIRECT_READ_LABEL,
  LESSON5_GO_PLAN_LABEL,
  LESSON5_HIDE_SENTENCES,
  LESSON5_HISTORY_LABEL,
  LESSON5_PROBLEM_HINT,
  LESSON5_PULL_OBSERVATION_LABEL,
  LESSON5_REPLACE_LABEL,
  LESSON5_SAME_IMAGE_NOTE,
  LESSON5_SHOW_SENTENCES,
  LESSON5_UNKNOWN_PROMPT,
} from "@/modules/module-2-ai-comic/lessons/lesson-5/copy"
import { getModule2Lesson5OpenBlockDetail } from "@/modules/module-2-ai-comic/lessons/lesson-5/guards"
import {
  lesson5EvidencedHistory,
  lesson5ShowsHistoryEntry,
  resolveLesson5HistoryCard,
  type Lesson5HistorySelection,
} from "@/modules/module-2-ai-comic/lessons/lesson-5/lesson5-history-flow"
import { useLesson5Assets } from "@/modules/module-2-ai-comic/lessons/lesson-5/lesson5-asset-check"

function sentencesOf(portfolio: Module2Portfolio): Record<FourPart, string> {
  const front = getModule2Lesson3EffectiveNarrative(portfolio)
  const back = getModule2Lesson4EffectiveSentences(portfolio)
  return {
    opening: front.opening,
    development: front.development,
    turn: back.turn,
    ending: back.ending,
  }
}

function currentPanelIds(portfolio: Module2Portfolio): Record<FourPart, string | null> {
  return {
    opening: portfolio.selectedVersions.opening ?? null,
    development: portfolio.selectedVersions.development ?? null,
    turn: portfolio.selectedVersions.turn ?? null,
    ending: portfolio.selectedVersions.ending ?? null,
  }
}

function reviewLines(review: ReturnType<typeof deriveModule2Lesson5ReviewNeeded>): string[] {
  const lines: string[] = []
  if (review.source) lines.push("小说来源和开始课时 5 时不一样")
  if (review.lesson3Confirmation) lines.push("课时 3 的确认或起承选图变了")
  if (review.check1) lines.push("课时 4 的 Check 1 或当时四格变了")
  if (review.baselineImages) lines.push("开始时的四格里有图暂时打不开")
  return lines
}

function slotObservation(portfolio: Module2Portfolio, slot: FourPart | null): string {
  if (!slot) return ""
  const review = slot === "opening" || slot === "development"
    ? portfolio.lesson3?.connectionReview.versionChoiceReviews[slot]
    : portfolio.lesson4?.check1.versionChoiceReviews[slot]
  const parts = [review?.adjustmentSummary ?? "", review?.choiceReason ?? ""]
    .map(item => item.trim())
    .filter(item => isLesson5SubstantiveText(item))
  return parts.join("。")
}

function versionsOnSlot(portfolio: Module2Portfolio, slot: FourPart) {
  const sourceId = portfolio.sourceSnapshot?.id
  return portfolio.imageVersions.filter(item => item.slot === slot && item.sourceSnapshotId === sourceId)
}

export default function Step1SelectProblem() {
  const navigate = useNavigate()
  const { portfolio, isTeacherMode, updatePortfolio, flushPortfolio } = useModule2State()
  const { gateOptions, versionPreviews } = useLesson5Assets()
  const draft = portfolio?.lesson5?.activeDraft ?? null
  const [slot, setSlot] = useState<FourPart | null>(draft?.slot ?? null)
  const [problem, setProblem] = useState(draft?.problem ?? "")
  const [showSentences, setShowSentences] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyPick, setHistoryPick] = useState<Lesson5HistorySelection>({
    recordKey: null,
    leftId: null,
    rightId: null,
  })
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)
  const [directBusy, setDirectBusy] = useState(false)

  if (!portfolio) return null
  const lesson5 = portfolio.lesson5
  const entryOk = assessModule2Lesson5Entry(portfolio, gateOptions).ok || Boolean(lesson5)
  const review = deriveModule2Lesson5ReviewNeeded(portfolio, gateOptions)
  const blocked = reviewLines(review).length > 0 && (
    review.source || review.lesson3Confirmation || review.check1 || review.baselineImages
  )
  const canReadThrough = canEnterModule2Lesson5ReadThrough(portfolio, gateOptions)
  const scan = lesson5 ? scanModule2Lesson5HistoricalCandidates(portfolio, gateOptions) : null
  const check1Text = lesson5?.entryBaseline.check1TextSnapshot ?? portfolio.lesson4?.check1.text ?? ""
  const sentences = sentencesOf(portfolio)
  const problemReady = Boolean(slot) && isLesson5SubstantiveText(problem)
  const evidenced = slot && scan ? lesson5EvidencedHistory(scan.candidates, slot) : []
  const slotVersions = slot ? versionsOnSlot(portfolio, slot) : []
  const showHistory = Boolean(slot) && lesson5ShowsHistoryEntry(slotVersions.length, evidenced.length)
  const historyCard = slot && scan
    ? resolveLesson5HistoryCard(scan.candidates, slot, historyPick)
    : null
  const block = getModule2Lesson5OpenBlockDetail(portfolio, gateOptions)

  const saveDraft = (nextSlot: FourPart, nextProblem: string) => {
    const now = new Date().toISOString()
    let failure = ""
    updatePortfolio((current) => {
      let working = current
      if (!working.lesson5) {
        const started = initializeModule2Lesson5(working, now, gateOptions)
        if (!started.ok) {
          failure = started.reason
          return current
        }
        working = started.portfolio
      }
      const drafted = setModule2Lesson5ActiveDraft(working, {
        slot: nextSlot,
        problem: nextProblem,
      }, now, gateOptions)
      if (!drafted.ok) {
        failure = drafted.reason
        return current
      }
      return drafted.portfolio
    })
    setError(failure)
  }

  const chooseSlot = (next: FourPart) => {
    setSlot(next)
    setHistoryOpen(false)
    setHistoryPick({ recordKey: null, leftId: null, rightId: null })
    saveDraft(next, problem)
  }

  const goPlan = async () => {
    if (!slot || !problemReady || busy || blocked) return
    setBusy(true)
    setError("")
    try {
      let failure = ""
      updatePortfolio((current) => {
        let working = current
        const now = new Date().toISOString()
        if (!working.lesson5) {
          const started = initializeModule2Lesson5(working, now, gateOptions)
          if (!started.ok) {
            failure = started.reason
            return current
          }
          working = started.portfolio
        }
        const drafted = setModule2Lesson5ActiveDraft(working, {
          slot,
          problem,
        }, now, gateOptions)
        if (!drafted.ok) {
          failure = drafted.reason
          return current
        }
        return rememberModule2Lesson5Step(drafted.portfolio, 2, gateOptions)
      })
      if (failure) {
        setError(failure)
        return
      }
      await flushPortfolio()
      navigate("/module/2/lesson/5/step/2")
    } catch {
      setError("还没有保存成功，写下的观察还在，请再试一次。")
    } finally {
      setBusy(false)
    }
  }

  const pullObservation = () => {
    if (problem.trim()) {
      setNotice("你已经写了观察，可以在框里接着改。")
      return
    }
    const text = slotObservation(portfolio, slot) || check1Text.trim()
    if (!isLesson5SubstantiveText(text)) {
      setNotice("上次自查里还没有可以搬过来的具体观察。")
      return
    }
    setProblem(text)
    setNotice("已放入上次的观察，可以改成这一格现在的问题。")
    if (slot) saveDraft(slot, text)
  }

  const goReadThrough = async () => {
    if (directBusy || !canReadThrough) return
    setDirectBusy(true)
    setError("")
    try {
      updatePortfolio(current => rememberModule2Lesson5Step(current, 5, gateOptions))
      await flushPortfolio()
      navigate("/module/2/lesson/5/step/5")
    } catch {
      setError("还没有保存成功，请再试一次。")
    } finally {
      setDirectBusy(false)
    }
  }

  return (
    <div className="min-w-0 max-w-full space-y-4">
      <Lesson5StepHeader
        step={1}
        title="找出容易看错的地方"
        lead="先别看文字。如果同桌没读过你的小说，哪一格最容易让他看错？"
      />
      <Lesson5SampleFold stepId={1} />

      {lesson5 && reviewLines(review).length > 0 && (
        <section role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">开始这一课时记下的依据有变化，请先看清是哪一项：</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {reviewLines(review).map(line => <li key={line}>{line}</li>)}
          </ul>
        </section>
      )}

      {!entryOk && !lesson5 ? (
        isTeacherMode ? null : (
          <section className="rounded-xl border bg-card p-4">
            <p className="text-sm leading-relaxed">{block.message}</p>
            <Button type="button" className="mt-3" onClick={() => navigate(block.backPath)}>{block.backLabel}</Button>
          </section>
        )
      ) : (
        <>
          <div className="flex justify-end">
            <Button type="button" size="sm" variant="outline" onClick={() => setShowSentences(value => !value)}>
              {showSentences ? LESSON5_HIDE_SENTENCES : LESSON5_SHOW_SENTENCES}
            </Button>
          </div>
          <Lesson5FourStrip
            portfolio={portfolio}
            versionPreviews={versionPreviews}
            panelIds={currentPanelIds(portfolio)}
            showSentences={showSentences}
            sentences={sentences}
            activeSlot={slot}
            onChoose={chooseSlot}
          />

          {slot && (
            <section className="rounded-xl border border-primary/40 bg-card p-4">
              <h2 className="text-sm font-semibold">这一格哪里容易看错？</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                正在看{LESSON5_PANEL_META[slot].label}。上面的另外三格还在，需要对照时可以直接看。
              </p>
              <p className="mt-2 text-xs text-muted-foreground">可以照这个句式，也可以就写一句：{LESSON5_PROBLEM_HINT}</p>
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
                <Textarea
                  id="m2-l5-problem"
                  className="min-w-0 flex-1"
                  rows={3}
                  value={problem}
                  placeholder={LESSON5_PROBLEM_HINT}
                  onChange={(event) => {
                    const next = event.target.value
                    setProblem(next)
                    saveDraft(slot, next)
                  }}
                />
                <Button
                  type="button"
                  className="h-auto shrink-0 whitespace-normal"
                  disabled={busy || (!isTeacherMode && (!problemReady || blocked))}
                  onClick={() => void goPlan()}
                >
                  {busy ? (
                    <>
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                      正在保存…
                    </>
                  ) : (
                    <>
                      {LESSON5_GO_PLAN_LABEL}
                      <ArrowRight className="ml-1.5 h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={pullObservation}>
                  {LESSON5_PULL_OBSERVATION_LABEL}
                </Button>
                {notice && <p className="text-xs text-muted-foreground">{notice}</p>}
              </div>
              {!problemReady && (
                <p className="mt-2 text-xs text-muted-foreground">写清这一格容易看错的地方，就可以去想怎么改。只写「好看」还不够。</p>
              )}
            </section>
          )}
        </>
      )}

      {(entryOk || lesson5) && (
        <div className="grid min-w-0 grid-cols-1 items-start gap-3 sm:grid-cols-2">
          <details className="min-w-0 rounded-xl border bg-card p-4">
            <summary className="cursor-pointer text-sm font-semibold">上次的 Check 1</summary>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">
              {check1Text.trim() || "课时 4 还没有留下 Check 1。"}
            </p>
          </details>
          <details className="min-w-0 rounded-xl border bg-card p-4">
            <summary className="cursor-pointer text-sm font-semibold">当时的选版理由</summary>
            <ChoiceNotes portfolio={portfolio} />
          </details>
        </div>
      )}

      {showHistory && slot && scan && (
        <div>
          <Button type="button" variant="outline" onClick={() => setHistoryOpen(value => !value)}>
            {LESSON5_HISTORY_LABEL}
          </Button>
          {historyOpen && (
            <section className="mt-3 space-y-3 rounded-xl border bg-card p-4">
              <p className="text-sm text-muted-foreground">一次只核对一对。选好两张之后，下面只出现这一张卡。</p>
              {evidenced.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {evidenced.map(candidate => (
                    <Button
                      key={candidate.reclaimSourceKey}
                      type="button"
                      size="sm"
                      variant={historyPick.recordKey === candidate.reclaimSourceKey ? "default" : "outline"}
                      onClick={() => setHistoryPick({
                        recordKey: candidate.reclaimSourceKey,
                        leftId: null,
                        rightId: null,
                      })}
                    >
                      打开已有依据的记录
                    </Button>
                  ))}
                </div>
              )}
              {slotVersions.length >= 2 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="text-xs font-medium">
                    修改前
                    <select
                      className="mt-1 w-full rounded-md border bg-background px-2 py-2 text-sm"
                      value={historyPick.leftId ?? ""}
                      onChange={(event) => setHistoryPick({
                        recordKey: null,
                        leftId: event.target.value || null,
                        rightId: historyPick.rightId,
                      })}
                    >
                      <option value="">选一张</option>
                      {slotVersions.map((version, index) => (
                        <option key={version.id} value={version.id}>第 {index + 1} 张 · {version.createdAt.slice(0, 16).replace("T", " ")}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs font-medium">
                    当时的尝试
                    <select
                      className="mt-1 w-full rounded-md border bg-background px-2 py-2 text-sm"
                      value={historyPick.rightId ?? ""}
                      onChange={(event) => setHistoryPick({
                        recordKey: null,
                        leftId: historyPick.leftId,
                        rightId: event.target.value || null,
                      })}
                    >
                      <option value="">选另一张</option>
                      {slotVersions.map((version, index) => (
                        <option key={version.id} value={version.id}>第 {index + 1} 张 · {version.createdAt.slice(0, 16).replace("T", " ")}</option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
              {historyCard && (
                <HistoryCard
                  key={`${historyCard.reclaimSourceKey}:${historyPick.leftId ?? ""}:${historyPick.rightId ?? ""}`}
                  portfolio={portfolio}
                  candidate={historyCard}
                  beforeId={historyPick.recordKey ? historyCard.leftVersionId : (historyPick.leftId ?? historyCard.leftVersionId)}
                  afterId={historyPick.recordKey ? historyCard.rightVersionId : (historyPick.rightId ?? historyCard.rightVersionId)}
                  versionPreviews={versionPreviews}
                  disabled={blocked}
                  onSave={(input) => {
                    let message = ""
                    updatePortfolio((current) => {
                      const next = verifyModule2Lesson5HistoricalRound(current, input, new Date().toISOString(), gateOptions)
                      if (!next.ok) {
                        message = next.reason
                        return current
                      }
                      if (next.outcome === "same-image") message = LESSON5_SAME_IMAGE_NOTE
                      else if (next.outcome === "duplicate") message = "这一对已经记过，不会再加一轮。"
                      else message = input.replaceCurrent ? "已记下。当前这一格已按你的选择替换。" : "已记下。当前四格没有改。"
                      return next.portfolio
                    })
                    return message
                  }}
                />
              )}
            </section>
          )}
        </div>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {canReadThrough && (
        <div className="flex justify-end">
          <Button type="button" variant="outline" disabled={directBusy} onClick={() => void goReadThrough()}>
            {directBusy ? "正在保存…" : LESSON5_DIRECT_READ_LABEL}
          </Button>
        </div>
      )}
    </div>
  )
}

function ChoiceNotes({ portfolio }: { portfolio: Module2Portfolio }) {
  const lesson3 = portfolio.lesson3?.connectionReview.versionChoiceReviews
  const lesson4 = portfolio.lesson4?.check1.versionChoiceReviews
  const rows: { label: string; summary: string; reason: string }[] = [
    { label: "第 1 格 · 起", summary: lesson3?.opening?.adjustmentSummary ?? "", reason: lesson3?.opening?.choiceReason ?? "" },
    { label: "第 2 格 · 承", summary: lesson3?.development?.adjustmentSummary ?? "", reason: lesson3?.development?.choiceReason ?? "" },
    { label: "第 3 格 · 转", summary: lesson4?.turn?.adjustmentSummary ?? "", reason: lesson4?.turn?.choiceReason ?? "" },
    { label: "第 4 格 · 合", summary: lesson4?.ending?.adjustmentSummary ?? "", reason: lesson4?.ending?.choiceReason ?? "" },
  ]
  return (
    <ul className="mt-3 min-w-0 space-y-2 text-sm">
      {rows.map(row => (
        <li key={row.label} className="min-w-0 rounded-lg border bg-muted/20 p-2">
          <p className="font-medium">{row.label}</p>
          {row.summary || row.reason ? (
            <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed">
              {row.summary ? `当时调整：${row.summary}` : ""}
              {row.reason ? `${row.summary ? "。" : ""}选择理由：${row.reason}` : ""}
            </p>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">这一格当时只有一版，不用对比。</p>
          )}
        </li>
      ))}
    </ul>
  )
}

function HistoryCard({
  portfolio,
  candidate,
  beforeId,
  afterId,
  versionPreviews,
  disabled,
  onSave,
}: {
  portfolio: Module2Portfolio
  candidate: Lesson5HistoricalCandidate
  beforeId: string
  afterId: string
  versionPreviews: Readonly<Record<string, { status: "loading" | "ready" | "missing"; url: string | null; width: number | null; height: number | null; versionId: string }>>
  disabled: boolean
  onSave: (input: {
    reclaimSourceKey: string
    beforeVersionId: string
    afterVersionId: string
    problem: string
    changedConditions: string
    evidence: string
    choiceReason: string
    selectedVersionId: string
    replaceCurrent: boolean
  }) => string
}) {
  const [problem, setProblem] = useState(candidate.prefilledProblem)
  const [changed, setChanged] = useState(candidate.prefilledChangedConditions)
  const [evidence, setEvidence] = useState(candidate.prefilledEvidence)
  const [reason, setReason] = useState(candidate.prefilledChoiceReason)
  const [selectedId, setSelectedId] = useState(candidate.suggestedSelectedVersionId ?? "")
  const [replaceCurrent, setReplaceCurrent] = useState(false)
  const [cardNotice, setCardNotice] = useState("")
  const meta = LESSON5_PANEL_META[candidate.slot]
  const already = listCountedLesson5Rounds(portfolio).some(round => round.binding.reclaimSourceKey === candidate.reclaimSourceKey)

  const save = () => {
    const result = onSave({
      reclaimSourceKey: candidate.reclaimSourceKey,
      beforeVersionId: beforeId,
      afterVersionId: afterId,
      problem,
      changedConditions: changed,
      evidence,
      choiceReason: reason,
      selectedVersionId: selectedId || candidate.leftVersionId,
      replaceCurrent,
    })
    setCardNotice(result)
  }

  return (
    <article className="space-y-3 rounded-xl border p-3">
      <h3 className="text-sm font-semibold">{meta.label}的这一对</h3>
      {candidate.orderUnverified && (
        <p className="text-xs text-muted-foreground">旧记录不直接当成谁先谁后。左边按你选的修改前，右边按当时的尝试。</p>
      )}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {([
          [beforeId, "修改前"],
          [afterId, "当时的尝试"],
        ] as const).map(([versionId, badge]) => {
          const version = portfolio.imageVersions.find(item => item.id === versionId)
          const prompt = version ? describeLesson5VersionPrompt(portfolio, version) : { status: "unknown" as const, text: null }
          const preview = versionPreviews[versionId]
          return (
            <div key={versionId} className="space-y-2 rounded-lg border p-2">
              <p className="text-xs font-medium">{badge}</p>
              <Lesson3ZoomableImage
                status={preview?.status ?? "missing"}
                url={preview?.url ?? null}
                alt={`${meta.label}${badge}`}
                title={badge}
                width={preview?.width}
                height={preview?.height}
                frameClassName="h-40 bg-muted/20 object-contain"
                imgClassName="max-h-36 object-contain"
              />
              <p className="text-xs">提示词：{prompt.status === "unknown" ? LESSON5_UNKNOWN_PROMPT : prompt.text}</p>
            </div>
          )
        })}
      </div>
      <label className="block text-xs font-medium">当时担心的读图问题</label>
      <Textarea rows={2} value={problem} onChange={event => setProblem(event.target.value)} />
      <label className="block text-xs font-medium">实际调整</label>
      <Textarea rows={2} value={changed} onChange={event => setChanged(event.target.value)} />
      <label className="block text-xs font-medium">画面依据</label>
      <Textarea rows={2} value={evidence} onChange={event => setEvidence(event.target.value)} />
      <label className="block text-xs font-medium">选择理由</label>
      <Textarea rows={2} value={reason} onChange={event => setReason(event.target.value)} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant={selectedId === beforeId ? "default" : "outline"} onClick={() => setSelectedId(beforeId)}>
          当时留下修改前
        </Button>
        <Button type="button" size="sm" variant={selectedId === afterId ? "default" : "outline"} onClick={() => setSelectedId(afterId)}>
          当时留下尝试
        </Button>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={replaceCurrent} onChange={event => setReplaceCurrent(event.target.checked)} />
        <span>{LESSON5_REPLACE_LABEL}（不勾选就不会改现在的四格）</span>
      </label>
      {cardNotice && <p role="status" className="text-sm text-muted-foreground">{cardNotice}</p>}
      <Button type="button" disabled={disabled || already} onClick={save}>核实这一轮</Button>
    </article>
  )
}
