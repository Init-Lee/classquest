/**
 * 文件说明：模块 2 课时 3 各关共用的标题头与右下角进入下一关按钮。
 * 职责：展示关卡编号、标题与一句话任务目标；点击主按钮时先在保存协调器写入本关确认与停留关卡，等待 flushPortfolio 持久保存真正落定后再跳转到下一关，失败时保留输入并显示中文提示；教师讲解模式下若尚未载入演示数据也允许浏览跳转。
 * 更新触发：当关卡头部排版、右下角主操作按钮对齐方式、保存等待策略或教师模式放行行为调整时，需要同步更新本文件。
 */

import { useState } from "react"
import { ArrowRight, Loader2 } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import type { Module2Lesson3GateOptions } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import { rememberModule2Lesson3Step } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import type { Module2Lesson3StepId, Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"

export function Lesson3StepHeader({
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

export function Lesson3ContinueButton({
  enabled,
  toStep,
  label,
  hint,
  missingItems,
  gateOptions,
  prepare,
}: {
  enabled: boolean
  toStep: Module2Lesson3StepId
  label: string
  hint?: string
  missingItems?: readonly string[]
  gateOptions?: Module2Lesson3GateOptions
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
          return rememberModule2Lesson3Step(current, toStep, gateOptions)
        }
        const prepared = prepare(current, now)
        if (prepared.error) {
          if (isTeacherMode) {
            // 教师演示模式浏览未填满的关卡时，允许不写入确认直接前往下一关查看界面
            return current
          }
          failure = prepared.error
          return current
        }
        return rememberModule2Lesson3Step(prepared.portfolio, toStep, gateOptions)
      })

      if (failure) {
        setError(failure)
        return
      }

      await flushPortfolio()
      navigate(`/module/2/lesson/3/step/${toStep}`)
    } catch {
      setError("刚才还没有保存成功，你写下的内容和图片都还在，请重试后再进入下一关。")
    } finally {
      setBusy(false)
    }
  }

  const listItems = missingItems?.filter(Boolean) ?? []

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
