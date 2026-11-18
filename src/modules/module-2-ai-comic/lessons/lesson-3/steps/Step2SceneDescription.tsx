/**
 * 文件说明：模块 2 课时 3 第 2 关「完善画面描述」页面组件（预计 8 分钟）。
 * 职责：通过顶部醒目的「起」「承」文件夹页签切换两格；每格只读显示课时 1 分镜句、提供唯一一个「这一格要画出的画面」文本框，并配备默认折叠的「用于生成的提示词（可展开检查或微调）」；当学生改过提示词后又更新了描述或共同设定时，仅显示温和过时提醒与「按当前设定重新整理」按钮，绝不静默覆盖；右下主按钮同时确认起、承两段非空描述后进入第 3 关。
 * 更新触发：当第 2 关页签交互、唯一描述框引导语、提示词草稿首次起稿/手动重整边界或 G2 确认逻辑变化时，需要同步更新本文件与回归测试。
 */

import { useEffect, useState } from "react"
import { RefreshCw, Sparkles } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  isModule2Lesson3PromptDraftStale,
  module2Lesson3PanelDescriptionConfirmed,
  normalizeModule2Lesson3Text,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  confirmModule2Lesson3Descriptions,
  setModule2Lesson3PromptDraft,
  setModule2Lesson3SceneDescription,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import {
  MODULE2_LESSON3_SLOTS,
  type Lesson3PanelSlot,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import {
  LESSON3_PROMPT_STALE_NOTICE,
  LESSON3_STEP2_DESCRIPTION_GUIDE,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/copy"
import { lesson3Step2BlockReason } from "@/modules/module-2-ai-comic/lessons/lesson-3/guards"
import { useLesson3Assets } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-asset-check"
import { buildModule2Lesson3PromptDraftFromPortfolio } from "@/modules/module-2-ai-comic/lessons/lesson-3/prompt-draft"
import {
  Lesson3ContinueButton,
  Lesson3StepHeader,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/components/lesson3-chrome"
import { Lesson3KnowledgePanel } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3KnowledgePanel"
import { Lesson3SharedSettingsCard } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3SharedSettingsCard"
import {
  Lesson3SlotTabs,
  type Lesson3SlotTabBadge,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3SlotTabs"
import { Lesson3UpstreamDiffBanner } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3UpstreamDiffBanner"

function slotBadgeForStep2(
  hasLesson3: boolean,
  confirmed: boolean,
  nonEmpty: boolean,
): Lesson3SlotTabBadge {
  if (!hasLesson3) return { text: "待填写", variant: "outline" }
  if (confirmed) return { text: "已确认", variant: "success" }
  if (nonEmpty) return { text: "已填写·待确认", variant: "secondary" }
  return { text: "待填写", variant: "warning" }
}

export default function Step2SceneDescription() {
  const { portfolio, updatePortfolio } = useModule2State()
  const { gateOptions } = useLesson3Assets()
  const [activeSlot, setActiveSlot] = useState<Lesson3PanelSlot>("opening")
  const [notice, setNotice] = useState("")

  // 仅当某格从未建立过草稿（promptDraft === "" 且 promptDraftBasis === null）时自动初始化一次，已有草稿绝不静默改写。
  useEffect(() => {
    if (!portfolio?.lesson3 || !portfolio.lesson2) return
    const missingSlots = MODULE2_LESSON3_SLOTS.filter((slot) => {
      const panel = portfolio.lesson3?.panels[slot]
      return Boolean(panel && panel.promptDraft === "" && panel.promptDraftBasis === null)
    })
    if (missingSlots.length === 0) return

    updatePortfolio((current) => {
      if (!current.lesson3 || !current.lesson2) return current
      let next = current
      for (const slot of missingSlots) {
        const panel = next.lesson3?.panels[slot]
        if (!panel || panel.promptDraft !== "" || panel.promptDraftBasis !== null) continue
        const draft = buildModule2Lesson3PromptDraftFromPortfolio(next, slot)
        const updated = setModule2Lesson3PromptDraft(next, slot, draft, { rebuildBasis: true })
        if (updated.ok) next = updated.portfolio
      }
      return next
    })
  }, [portfolio, updatePortfolio])

  if (!portfolio) return null

  const lesson3 = portfolio.lesson3
  const openingPanel = lesson3?.panels.opening
  const developmentPanel = lesson3?.panels.development

  const badges: Record<Lesson3PanelSlot, Lesson3SlotTabBadge> = {
    opening: slotBadgeForStep2(
      Boolean(lesson3),
      Boolean(openingPanel && module2Lesson3PanelDescriptionConfirmed(openingPanel)),
      Boolean(openingPanel && normalizeModule2Lesson3Text(openingPanel.sceneDescription) !== ""),
    ),
    development: slotBadgeForStep2(
      Boolean(lesson3),
      Boolean(developmentPanel && module2Lesson3PanelDescriptionConfirmed(developmentPanel)),
      Boolean(developmentPanel && normalizeModule2Lesson3Text(developmentPanel.sceneDescription) !== ""),
    ),
  }

  const activePanel = lesson3?.panels[activeSlot]
  const activeSentence = portfolio.storyboard.frames[activeSlot].sceneSentence
  const slotLabel = activeSlot === "opening" ? "起" : "承"
  const otherSlot: Lesson3PanelSlot = activeSlot === "opening" ? "development" : "opening"
  const otherLabel = otherSlot === "opening" ? "起" : "承"
  const promptStale = isModule2Lesson3PromptDraftStale(portfolio, activeSlot)
  const blockReason = lesson3Step2BlockReason(portfolio, gateOptions)

  const handleDescriptionChange = (value: string) => {
    setNotice("")
    updatePortfolio((current) => {
      const res = setModule2Lesson3SceneDescription(current, activeSlot, value, gateOptions)
      if (!res.ok) {
        setNotice(res.reason)
        return current
      }
      return res.portfolio
    })
  }

  const handlePromptDraftChange = (value: string) => {
    setNotice("")
    updatePortfolio((current) => {
      const res = setModule2Lesson3PromptDraft(current, activeSlot, value)
      if (!res.ok) {
        setNotice(res.reason)
        return current
      }
      return res.portfolio
    })
  }

  const handleRebuildPrompt = () => {
    setNotice("")
    updatePortfolio((current) => {
      if (!current.lesson3) return current
      const rebuilt = buildModule2Lesson3PromptDraftFromPortfolio(current, activeSlot)
      const res = setModule2Lesson3PromptDraft(current, activeSlot, rebuilt, { rebuildBasis: true })
      if (!res.ok) {
        setNotice(res.reason)
        return current
      }
      setNotice(`已按最新画面描述与共同设定重新整理「${slotLabel}」格提示词草稿。`)
      return res.portfolio
    })
  }

  return (
    <div className="min-w-0 max-w-full">
      <Lesson3KnowledgePanel />
      <Lesson3UpstreamDiffBanner portfolio={portfolio} gateOptions={gateOptions} currentStep={2} />

      <Lesson3StepHeader
        step={2}
        title="完善画面描述"
        lead="把“起”和“承”两句分镜分别补成人物、地点、动作和关键物都能看见的单一瞬间。约 8 分钟。"
      />

      <Lesson3SlotTabs
        idPrefix="m2-l3-step2"
        panelElementId="m2-l3-step2-panel"
        activeSlot={activeSlot}
        badges={badges}
        onSelect={(slot) => { setActiveSlot(slot); setNotice("") }}
      />

      <div
        role="tabpanel"
        id="m2-l3-step2-panel"
        aria-labelledby={`m2-l3-step2-tab-${activeSlot}`}
        className="rounded-b-xl rounded-tr-xl border bg-card p-4 shadow-sm sm:p-5"
      >
        <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          {/* 左栏：当前格分镜只读句 + 唯一一个画面描述框 + 默认折叠提示词草稿 */}
          <div className="min-w-0 space-y-4">
            <div className="rounded-lg border bg-muted/30 p-3.5">
              <p className="text-xs font-medium text-muted-foreground">
                课时 1 写下的「{slotLabel}」格分镜句（只读参照）
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm font-medium leading-relaxed">
                {activeSentence.trim() || "（尚未在课时 1 填写这一格分镜句）"}
              </p>
            </div>

            <div className="space-y-2">
              <label
                htmlFor={`m2-l3-scene-desc-${activeSlot}`}
                className="block text-sm font-semibold"
              >
                这一格要画出的画面（第 {activeSlot === "opening" ? 1 : 2} 格 · {slotLabel}）
              </label>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {LESSON3_STEP2_DESCRIPTION_GUIDE}
              </p>
              <Textarea
                id={`m2-l3-scene-desc-${activeSlot}`}
                rows={5}
                maxLength={2000}
                disabled={!lesson3}
                placeholder={`把「${slotLabel}」这一格定格成一个具体瞬间，写清谁在哪里、正在做什么、必须看见什么关键物……`}
                value={activePanel?.sceneDescription ?? ""}
                onChange={event => handleDescriptionChange(event.target.value)}
                className="max-w-full whitespace-pre-wrap break-words"
              />
            </div>

            {promptStale && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-950"
              >
                <span>{LESSON3_PROMPT_STALE_NOTICE}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 border-amber-400 bg-white text-xs text-amber-950 hover:bg-amber-100"
                  onClick={handleRebuildPrompt}
                >
                  <RefreshCw className="h-3 w-3" />
                  按当前设定重新整理
                </Button>
              </div>
            )}

            <details className="group rounded-xl border bg-muted/20 p-3.5">
              <summary className="flex cursor-pointer select-none items-center justify-between gap-2 text-sm font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-primary" />
                  用于生成的提示词（可展开检查或微调）
                </span>
                <span className="text-xs text-muted-foreground group-open:hidden">默认折叠 · 点击展开</span>
                <span className="hidden text-xs text-muted-foreground group-open:inline">点击收起</span>
              </summary>

              <div className="mt-3 space-y-2.5 border-t pt-3">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  系统已按你的共同设定与本格画面描述整理草稿。你可以直接微调；后面修改描述时不会自动覆盖你的改动，只有点下方按钮才会重新整理。
                </p>
                <Textarea
                  id={`m2-l3-prompt-draft-${activeSlot}`}
                  aria-label={`「${slotLabel}」格用于生成的提示词`}
                  rows={7}
                  maxLength={8000}
                  disabled={!lesson3}
                  value={activePanel?.promptDraft ?? ""}
                  onChange={event => handlePromptDraftChange(event.target.value)}
                  className="max-w-full whitespace-pre-wrap break-words bg-background text-xs sm:text-sm"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!lesson3}
                    onClick={handleRebuildPrompt}
                    className="h-8 gap-1 text-xs"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    按当前设定重新整理
                  </Button>
                </div>
              </div>
            </details>

            {notice && <p role="status" className="text-xs text-primary sm:text-sm">{notice}</p>}
          </div>

          {/* 右栏：两格进度引导 + 紧凑共同设定速览 + 右栏下方靠右主按钮 */}
          <div className="min-w-0 space-y-4">
            <section className="rounded-xl border bg-muted/20 p-3.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  另一格（第 {otherSlot === "opening" ? 1 : 2} 格 · {otherLabel}）：{badges[otherSlot].text}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() => { setActiveSlot(otherSlot); setNotice("") }}
                >
                  切到「{otherLabel}」格检查
                </Button>
              </div>
            </section>

            <Lesson3SharedSettingsCard portfolio={portfolio} compact />

            <Lesson3ContinueButton
              enabled={blockReason === ""}
              toStep={3}
              label="两格描述已准备好，进入下一关"
              hint={blockReason}
              gateOptions={gateOptions}
              prepare={(current, now) => {
                const res = confirmModule2Lesson3Descriptions(current, now, gateOptions)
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
