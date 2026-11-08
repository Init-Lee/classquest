/**
 * 文件说明：课时 2 各关共用的标题和进入下一关按钮。
 * 职责：显示关卡标题；进入下一关前先写入确认并等本机保存完成。失败时留在当前关。
 * 更新触发：关卡标题样式，或下一关前的确认写入、保存等待、失败提示变化时，需要同步更新本文件。
 */

import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { rememberModule2Lesson2Step } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import type { Module2Lesson2StepId, Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"

export function Lesson2StepHeader({
  step,
  title,
  lead,
}: {
  step: number
  title: string
  lead: string
}) {
  return (
    <header className="mb-6 max-w-3xl space-y-2">
      <h1 className="text-2xl font-bold">第 {step} 关 · {title}</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">{lead}</p>
    </header>
  )
}

export function Lesson2ContinueButton({
  enabled,
  toStep,
  label,
  hint,
  prepare,
}: {
  enabled: boolean
  toStep: Module2Lesson2StepId
  label: string
  hint?: string
  prepare?: (current: Module2Portfolio, now: string) => { portfolio: Module2Portfolio; error: string }
}) {
  const navigate = useNavigate()
  const { updatePortfolio, flushPortfolio } = useModule2State()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const go = async () => {
    if (!enabled || busy) return
    setBusy(true)
    setError("")
    try {
      const now = new Date().toISOString()
      if (prepare) {
        let failure = ""
        updatePortfolio((current) => {
          const prepared = prepare(current, now)
          if (prepared.error) {
            failure = prepared.error
            return current
          }
          return rememberModule2Lesson2Step(prepared.portfolio, toStep)
        })
        if (failure) {
          setError(failure)
          return
        }
      } else {
        updatePortfolio(current => rememberModule2Lesson2Step(current, toStep))
      }
      await flushPortfolio()
      navigate(`/module/2/lesson/2/step/${toStep}`)
    } catch {
      setError("还没有保存成功。你写下的内容还在，请重试后再进入下一关。")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-8 space-y-2">
      {hint && !enabled && <p className="text-sm text-muted-foreground">{hint}</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <Button type="button" className="h-auto max-w-full whitespace-normal" onClick={() => void go()} disabled={!enabled || busy}>
        {busy ? "正在保存…" : label}
      </Button>
    </div>
  )
}
