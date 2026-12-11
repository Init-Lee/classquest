/**
 * 文件说明：课时 5 第 5 关「放回四格，再读一次」。
 * 职责：把当前选中的版本放回四格，默认遮住文字。带回开头的问题，请学生写下现在从哪里能看明白、还有哪里可能看错。保存前重读关键图片。完成处沿用已有学习包入口。不把初版四格写回根上的选图。
 * 更新触发：连读切换、开头问题的带回方式、完成前重验、教师投屏连读提问，或完成弹窗条件变化时，需要同步更新本文件与页面回归测试。
 */

import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { getModule2Lesson3EffectiveNarrative } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import { getModule2Lesson4EffectiveSentences } from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  computeModule2Lesson5Completed,
  isLesson5SubstantiveText,
  listCountedLesson5Rounds,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import { lesson5PanelVersionId } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-projection"
import {
  confirmModule2Lesson5ReadThrough,
  setModule2Lesson5ReadThroughText,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-update"
import {
  MODULE2_FOUR_PARTS,
  type FourPart,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"
import { Lesson5CompletePanel } from "@/modules/module-2-ai-comic/lessons/lesson-5/components/Lesson5CompletePanel"
import { Lesson5FourStrip } from "@/modules/module-2-ai-comic/lessons/lesson-5/components/Lesson5FourStrip"
import { Lesson5StepHeader } from "@/modules/module-2-ai-comic/lessons/lesson-5/components/lesson5-chrome"
import { LESSON5_PANEL_META } from "@/modules/module-2-ai-comic/lessons/lesson-5/config"
import {
  LESSON5_BASELINE_VIEW,
  LESSON5_CURRENT_VIEW,
  LESSON5_HIDE_SENTENCES,
  LESSON5_SAVE_LABEL,
  LESSON5_SENTENCE_TOGGLE_NOTE,
  LESSON5_SHOW_SENTENCES,
} from "@/modules/module-2-ai-comic/lessons/lesson-5/copy"
import {
  describeLesson5PageStatus,
  lesson5RoundProgressLabel,
} from "@/modules/module-2-ai-comic/lessons/lesson-5/guards"
import {
  probeLesson5CriticalAssetsOnce,
  useLesson5Assets,
} from "@/modules/module-2-ai-comic/lessons/lesson-5/lesson5-asset-check"
import { useLesson5TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-5/lesson5-teacher-context"
import { cn } from "@/shared/utils/cn"

/** 教学四格已经放在屏幕上时，直接问学生连起来读。 */
const LESSON5_TEACHER_READ_QUESTION = "把四格连起来看，刚才容易看错的地方，现在看清楚了吗？你从画面哪里看出来的？"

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

export default function Step5ReadThrough() {
  const navigate = useNavigate()
  const {
    portfolio,
    isTeacherMode,
    updatePortfolio,
    flushPortfolio,
    commitWhenSaved,
    readLivePortfolio,
    readReferenceAsset,
  } = useModule2State()
  const { gateOptions, versionPreviews } = useLesson5Assets()
  const { demo } = useLesson5TeacherSample()
  const [showSentences, setShowSentences] = useState(false)
  const [view, setView] = useState<"baseline" | "current">("current")
  const [tab, setTab] = useState<"strip" | "rounds">("strip")
  const [focusSlot, setFocusSlot] = useState<FourPart | null>(null)
  const [text, setText] = useState(portfolio?.lesson5?.readThrough.text ?? "")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState(false)

  if (!portfolio?.lesson5) {
    if (isTeacherMode) {
      const teachingStripVisible = demo.stripVisible && demo.caseId === "lamp"
      return (
        <div>
          <Lesson5StepHeader
            step={5}
            title="放回四格，再读一次"
            lead={teachingStripVisible
              ? LESSON5_TEACHER_READ_QUESTION
              : "现在看的是放回四格之后的画面。先别看文字。可以请同桌读，也可以自己重读。"}
          />
        </div>
      )
    }
    return (
      <div>
        <Lesson5StepHeader step={5} title="放回四格，再读一次" lead="请先从第 1 关开始。" />
        <p className="rounded-lg border bg-muted/30 p-4 text-sm leading-relaxed">
          还不能连读。请先完成前面的比较，或在第 1 关核对已经有的两轮。
        </p>
      </div>
    )
  }

  const lesson5 = portfolio.lesson5
  const baseline = lesson5.entryBaseline.initialPanels
  const changed = new Set<FourPart>(MODULE2_FOUR_PARTS.filter(slot =>
    (portfolio.selectedVersions[slot] ?? "") !== lesson5PanelVersionId(baseline, slot),
  ))
  const panelIds = view === "baseline"
    ? {
      opening: baseline.openingVersionId,
      development: baseline.developmentVersionId,
      turn: baseline.turnVersionId,
      ending: baseline.endingVersionId,
    }
    : {
      opening: portfolio.selectedVersions.opening ?? null,
      development: portfolio.selectedVersions.development ?? null,
      turn: portfolio.selectedVersions.turn ?? null,
      ending: portfolio.selectedVersions.ending ?? null,
    }
  const rounds = listCountedLesson5Rounds(portfolio, gateOptions)
  const status = describeLesson5PageStatus(portfolio, gateOptions)
  const progress = lesson5RoundProgressLabel(portfolio, gateOptions)
  const completed = computeModule2Lesson5Completed(portfolio, gateOptions)
  const canFinish = isLesson5SubstantiveText(text) && progress === "2/2"

  const onText = (value: string) => {
    setText(value)
    updatePortfolio(current => {
      const next = setModule2Lesson5ReadThroughText(current, value, gateOptions)
      return next.ok ? next.portfolio : current
    })
  }

  const save = async () => {
    if (saving) return
    setSaving(true)
    setError("")
    try {
      const live = readLivePortfolio() ?? portfolio
      const probed = await probeLesson5CriticalAssetsOnce(live, readReferenceAsset)
      const now = new Date().toISOString()
      if (isTeacherMode) {
        let failure = ""
        updatePortfolio((current) => {
          const next = confirmModule2Lesson5ReadThrough(current, now, probed)
          if (!next.ok) {
            failure = next.reason
            return current
          }
          return next.portfolio
        })
        if (failure) setError(failure)
        else setOpen(true)
        return
      }
      let failure = ""
      await commitWhenSaved((current) => {
        const next = confirmModule2Lesson5ReadThrough(current, now, probed)
        if (!next.ok) {
          failure = next.reason
          return current
        }
        return next.portfolio
      })
      if (failure) {
        setError(failure)
        return
      }
      await flushPortfolio()
      setOpen(true)
    } catch {
      setError("还没有保存成功。连读说明还在，请重试。")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-w-0 max-w-full space-y-5">
      <Lesson5StepHeader
        step={5}
        title="放回四格，再读一次"
        lead="现在看的是放回四格之后的画面。先别看文字。可以请同桌读，也可以自己重读。"
      />
      <p className="rounded-lg border bg-card p-3 text-sm leading-relaxed">
        <span className="font-medium">开头的问题：</span>
        {(lesson5.activeDraft?.problem || rounds[0]?.iteration.problem || "").trim() || "第 1 关还没有留下问题。"}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant={view === "baseline" ? "default" : "outline"} aria-pressed={view === "baseline"} onClick={() => setView("baseline")}>
          {LESSON5_BASELINE_VIEW}
        </Button>
        <Button type="button" size="sm" variant={view === "current" ? "default" : "outline"} aria-pressed={view === "current"} onClick={() => setView("current")}>
          {LESSON5_CURRENT_VIEW}
        </Button>
        <Button type="button" size="sm" variant="outline" aria-pressed={showSentences} onClick={() => setShowSentences(value => !value)}>
          {showSentences ? LESSON5_HIDE_SENTENCES : LESSON5_SHOW_SENTENCES}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{LESSON5_SENTENCE_TOGGLE_NOTE}</p>

      <div role="tablist" aria-label="连读与两轮判断" className="grid min-w-0 grid-cols-2 items-end gap-1 px-1">
        {([
          ["strip", "遮字连读"],
          ["rounds", "两轮判断"],
        ] as const).map(([id, label]) => {
          const selected = tab === id
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setTab(id)}
              className={selected
                ? "relative z-10 -mb-px rounded-t-xl border border-b-transparent bg-card px-2 py-2 text-sm font-semibold"
                : "relative z-0 mt-1 rounded-t-xl border bg-muted/45 px-2 py-1.5 text-sm text-muted-foreground"}
            >
              {label}
            </button>
          )
        })}
      </div>
      <div role="tabpanel" className="rounded-b-xl border bg-card p-4">
        {tab === "strip" && (
          <Lesson5FourStrip
            portfolio={portfolio}
            versionPreviews={versionPreviews}
            panelIds={panelIds}
            showSentences={showSentences}
            sentences={sentencesOf(portfolio)}
            highlighted={changed}
          />
        )}
        {tab === "rounds" && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {MODULE2_FOUR_PARTS.filter(slot => rounds.some(round => round.binding.slot === slot)).map(slot => (
                <Button key={slot} type="button" size="sm" variant={focusSlot === slot ? "default" : "outline"} onClick={() => setFocusSlot(slot)}>
                  {LESSON5_PANEL_META[slot].label}
                </Button>
              ))}
            </div>
            {rounds.filter(round => !focusSlot || round.binding.slot === focusSlot).map(round => {
              const before = versionPreviews[round.iteration.beforeVersionId]
              const after = versionPreviews[round.iteration.afterVersionId]
              const selectedIsAfter = round.iteration.selectedVersionId === round.iteration.afterVersionId
              return (
                <article key={round.iteration.id} className="space-y-2 rounded-lg border p-3 text-sm">
                  <h3 className="font-semibold">{LESSON5_PANEL_META[round.binding.slot].label}</h3>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div>
                      <p className="mb-1 text-xs font-medium">A · 修改前</p>
                      <Lesson3ZoomableImage status={before?.status ?? "missing"} url={before?.url ?? null} alt="修改前" title="修改前" width={before?.width} height={before?.height} frameClassName="h-40 object-contain" imgClassName="max-h-36 object-contain" />
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-medium">B · 这次尝试</p>
                      <Lesson3ZoomableImage status={after?.status ?? "missing"} url={after?.url ?? null} alt="这次尝试" title="这次尝试" width={after?.width} height={after?.height} frameClassName="h-40 object-contain" imgClassName="max-h-36 object-contain" />
                    </div>
                  </div>
                  <p>问题：{round.iteration.problem}</p>
                  <p>实际调整：{round.iteration.changedConditions}</p>
                  <p>画面依据：{round.iteration.evidence}</p>
                  <p>选择理由：{round.iteration.judgment}</p>
                  <p>留下的是：{selectedIsAfter ? "这次尝试" : "修改前"}</p>
                </article>
              )
            })}
            {rounds.length === 0 && <p className="text-sm text-muted-foreground">还没有核实过的两轮。</p>}
          </div>
        )}
      </div>

      {changed.size > 0 && (
        <p className="text-sm text-muted-foreground">
          带「课时 5 换过」的格子，是现在四格里已经换上的新版。看课时四初版时，画面仍是当时交上去的那四张。
        </p>
      )}

      <section className="space-y-2" aria-label="系统初看">
        {status.map(item => (
          <p key={item.label} className="text-sm">
            <span className={cn(
              "mr-2 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold",
              item.level === "材料齐全" && "bg-emerald-100 text-emerald-900",
              item.level === "待补充" && "bg-amber-100 text-amber-950",
              item.level === "需教师判断" && "bg-sky-100 text-sky-950",
            )}>
              {item.level}
            </span>
            {item.label}：{item.fact}
          </p>
        ))}
      </section>

      <label className="block text-sm font-semibold" htmlFor="m2-l5-read">现在从哪里能看明白了？还有哪里可能看错？</label>
      <Textarea id="m2-l5-read" rows={4} value={text} onChange={event => onText(event.target.value)} />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5">
        <Button type="button" variant="outline" disabled={saving} onClick={() => navigate("/module/2/lesson/5/step/4")}>
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          上一关
        </Button>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => navigate("/module/2/lesson/5/step/2")}>
            还想再改，回第 2 关
          </Button>
          {completed && (
            <Button type="button" variant="secondary" onClick={() => setOpen(true)}>查看本课小结</Button>
          )}
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <Button type="button" disabled={saving || (!isTeacherMode && !canFinish)} onClick={() => void save()}>
            {saving ? (
              <>
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                正在保存…
              </>
            ) : (
              <>
                <CheckCircle2 className="mr-1.5 h-4 w-4" />
                {LESSON5_SAVE_LABEL}
              </>
            )}
          </Button>
        </div>
      </div>
      <Lesson5CompletePanel open={open} onOpenChange={setOpen} />
    </div>
  )
}
