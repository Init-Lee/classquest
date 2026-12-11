/**
 * 文件说明：模块 2 课时 5 各关共用的标题和底部导航。
 * 职责：标题样式与课时 3/4 一致；底部左侧是上一关，右侧是主按钮。主按钮先写入档案并等保存落定，再进入下一关。
 * 更新触发：关卡标题、底部左右按钮或保存后再跳转的方式变化时，需要同步更新本文件。
 */

import { useState } from "react"
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import type { Lesson5GateOptions } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import { rememberModule2Lesson5Step } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-update"
import type {
  Module2Lesson5StepId,
  Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

export function Lesson5StepHeader({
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

export function Lesson5ContinueButton({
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
  toStep: Module2Lesson5StepId
  label: string
  hint?: string
  missingItems?: readonly string[]
  prevStep?: Module2Lesson5StepId
  prevLabel?: string
  gateOptions?: Lesson5GateOptions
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
        if (!prepare) return rememberModule2Lesson5Step(current, toStep, gateOptions)
        const prepared = prepare(current, now)
        if (prepared.error) {
          if (isTeacherMode) return current
          failure = prepared.error
          return current
        }
        return rememberModule2Lesson5Step(prepared.portfolio, toStep, gateOptions)
      })
      if (failure) {
        setError(failure)
        return
      }
      await flushPortfolio()
      navigate(`/module/2/lesson/5/step/${toStep}`)
    } catch {
      setError("刚才还没有保存成功，你写下的内容和图片都还在，请重试后再进入下一关。")
    } finally {
      setBusy(false)
    }
  }

  const listItems = missingItems?.filter(Boolean) ?? []
  const actions = (
    <>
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
    </>
  )

  return (
    <div className="mt-6 flex max-w-full flex-col gap-2">
      {!isTeacherMode && !enabled && listItems.length > 0 && (
        <ul className="w-full rounded-md border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs leading-relaxed text-amber-950">
          {listItems.map(item => (
            <li key={item} className="break-words">· {item}</li>
          ))}
        </ul>
      )}
      {prevStep !== undefined ? (
        <div className="flex max-w-full flex-wrap items-center justify-between gap-2.5">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            className="h-auto max-w-full shrink-0 whitespace-normal"
            onClick={() => navigate(`/module/2/lesson/5/step/${prevStep}`)}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4 shrink-0" />
            {prevLabel}
          </Button>
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2.5">{actions}</div>
        </div>
      ) : (
        <div className="flex max-w-full flex-wrap items-center justify-end gap-2.5">{actions}</div>
      )}
    </div>
  )
}
