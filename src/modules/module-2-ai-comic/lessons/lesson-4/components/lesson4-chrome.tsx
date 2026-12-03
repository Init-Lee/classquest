/**
 * 文件说明：模块 2 课时 4 各关共用的标题头、变更复核横幅与关卡底部导航按钮。
 * 职责：渲染与课时 3 完全一致的关卡标题头与琥珀色变更复核横幅（明确说明已有草稿与已上传图片不会丢失）；提供底部关卡推进按钮（支持可选左侧返回上一关按钮、右侧缺项原因提示与等待 flushPortfolio 持久保存真正落定后再跳转下一关，教师演示模式允许浏览跳转）。
 * 更新触发：当关卡头部排版、上游变更横幅文案、关卡底部左右按钮位置或保存等待跳转策略调整时，需要同步更新本文件。
 */

import { useState } from "react"
import { AlertTriangle, ArrowLeft, ArrowRight, Loader2 } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import type { Module2Lesson4GateOptions } from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import { rememberModule2Lesson4Step } from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import type {
  Module2Lesson4StepId,
  Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { buildLesson4UpstreamChangedLabels } from "@/modules/module-2-ai-comic/lessons/lesson-4/guards"

export function Lesson4StepHeader({
  step,
  title,
  lead,
}: {
  step: number
  title: string
  lead: string
}) {
  return (
    <header className="mb-6 max-w-3xl space-y-1.5">
      <h1 className="text-2xl font-bold tracking-tight">第 {step} 关 · {title}</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">{lead}</p>
    </header>
  )
}

export function Lesson4UpstreamDiffBanner({
  portfolio,
  gateOptions,
  currentStep,
}: {
  portfolio: Module2Portfolio
  gateOptions: Module2Lesson4GateOptions
  currentStep: 1 | 2 | 3 | 4
}) {
  const navigate = useNavigate()
  const changedItems = buildLesson4UpstreamChangedLabels(portfolio, gateOptions)
  if (changedItems.length === 0) return null

  return (
    <section
      role="status"
      aria-label="设定或前格变更复核提醒"
      className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-semibold">检测到本课当前分镜、前两格或共同设定相比上次确认时有更新：</p>
          <ul className="list-disc space-y-1 pl-5 text-xs sm:text-sm">
            {changedItems.map(item => (
              <li key={item} className="break-words">{item}</li>
            ))}
          </ul>
          <p className="text-xs leading-relaxed text-amber-900/90">
            {currentStep === 1
              ? "你在本课已经写下的画面描述、提示词草稿和上传的图片版本都已完整保留，不会被清空。请在下方卡片核对无误后，点击右下角主按钮完成确认。"
              : "你在本课已经写下的画面描述、提示词草稿和上传的图片版本都已完整保留，不会被清空。请回到第 1 关就地核对或调整设定并重新确认。"}
          </p>
          {currentStep !== 1 && (
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                className="h-auto whitespace-normal"
                onClick={() => navigate("/module/2/lesson/4/step/1")}
              >
                前往第 1 关重新确认任务
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export function Lesson4ContinueButton({
  enabled,
  toStep,
  label,
  hint,
  missingItems,
  prevStep,
  prevLabel = "上一关",
  gateOptions,
  prepare,
}: {
  enabled: boolean
  toStep: Module2Lesson4StepId
  label: string
  hint?: string
  missingItems?: readonly string[]
  prevStep?: Module2Lesson4StepId
  prevLabel?: string
  gateOptions?: Module2Lesson4GateOptions
  prepare?: (current: Module2Portfolio, now: string) => { portfolio: Module2Portfolio; error: string }
}) {
  const navigate = useNavigate()
  const { isTeacherMode, updatePortfolio, flushPortfolio } = useModule2State()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const canProceed = isTeacherMode || enabled

  const handleGo = async () => {
    if (!canProceed || busy) return
    setBusy(true)
    setError("")
    try {
      const now = new Date().toISOString()
      let failure = ""
      updatePortfolio((current) => {
        if (!prepare) {
          return rememberModule2Lesson4Step(current, toStep, gateOptions)
        }
        const prepared = prepare(current, now)
        if (prepared.error) {
          if (isTeacherMode) {
            return current
          }
          failure = prepared.error
          return current
        }
        return rememberModule2Lesson4Step(prepared.portfolio, toStep, gateOptions)
      })

      if (failure) {
        setError(failure)
        return
      }

      await flushPortfolio()
      navigate(`/module/2/lesson/4/step/${toStep}`)
    } catch {
      setError("刚才还没有保存成功，你写下的内容和图片都还在，请重试后再进入下一关。")
    } finally {
      setBusy(false)
    }
  }

  const listItems = missingItems?.filter(Boolean) ?? []

  if (prevStep !== undefined) {
    return (
      <div className="mt-6 flex max-w-full flex-col gap-2">
        {!isTeacherMode && !enabled && listItems.length > 0 && (
          <ul className="w-full rounded-md border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs leading-relaxed text-amber-950">
            {listItems.map(item => (
              <li key={item} className="break-words">· {item}</li>
            ))}
          </ul>
        )}
        <div className="flex max-w-full flex-wrap items-center justify-between gap-2.5">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            className="h-auto max-w-full shrink-0 whitespace-normal"
            onClick={() => navigate(`/module/2/lesson/4/step/${prevStep}`)}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4 shrink-0" />
            {prevLabel}
          </Button>

          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2.5">
            {!isTeacherMode && !enabled && hint && listItems.length === 0 && (
              <p className="min-w-0 break-words text-right text-sm text-muted-foreground">{hint}</p>
            )}
            {isTeacherMode && !enabled && (
              <p className="min-w-0 break-words text-right text-xs text-amber-800">
                教师模式可直接浏览下一关（当前未满足学生过关条件）
              </p>
            )}
            {error && (
              <p role="alert" className="min-w-0 break-words text-right text-sm text-red-600">{error}</p>
            )}
            <Button
              type="button"
              className="h-auto max-w-full shrink-0 whitespace-normal"
              disabled={!canProceed || busy}
              onClick={() => void handleGo()}
            >
              {busy ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  正在保存…
                </>
              ) : (
                <>
                  {label}
                  <ArrowRight className="ml-1.5 h-4 w-4 shrink-0" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mt-6 flex max-w-full flex-col items-end gap-2">
      {!isTeacherMode && !enabled && listItems.length > 0 && (
        <ul className="w-full rounded-md border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs leading-relaxed text-amber-950">
          {listItems.map(item => (
            <li key={item} className="break-words">· {item}</li>
          ))}
        </ul>
      )}
      <div className="flex max-w-full flex-wrap items-center justify-end gap-2.5">
        {!isTeacherMode && !enabled && hint && listItems.length === 0 && (
          <p className="min-w-0 break-words text-right text-sm text-muted-foreground">{hint}</p>
        )}
        {isTeacherMode && !enabled && (
          <p className="min-w-0 break-words text-right text-xs text-amber-800">
            教师模式可直接浏览下一关（当前未满足学生过关条件）
          </p>
        )}
        {error && (
          <p role="alert" className="min-w-0 break-words text-right text-sm text-red-600">{error}</p>
        )}
        <Button
          type="button"
          className="h-auto max-w-full shrink-0 whitespace-normal"
          disabled={!canProceed || busy}
          onClick={() => void handleGo()}
        >
          {busy ? (
            <>
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              正在保存…
            </>
          ) : (
            <>
              {label}
              <ArrowRight className="ml-1.5 h-4 w-4 shrink-0" />
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
