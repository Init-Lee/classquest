/**
 * 文件说明：课时 2 第 4 关「检查四格共同设定」。
 * 职责：展示自动汇总，宽屏由汇总组件左右成对。学生确认一次后，在右下角点「完成本课」。所选图可读且事务成功后才打开完成窗，失败时不把完成状态提前发布。
 * 更新触发：汇总确认的位置、缺项说明、读图检查或完成窗打开时机变化时，需要同步更新本文件。
 */

import { useState } from "react"
import { Button } from "@/shared/ui/button"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { confirmModule2Lesson2SharedSettings } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import { computeModule2Lesson2Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { MODULE2_IMAGE_STUDENT_MESSAGES } from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import { CommonSettingsSummary } from "@/modules/module-2-ai-comic/lessons/lesson-2/components/CommonSettingsSummary"
import { Lesson2CompletePanel } from "@/modules/module-2-ai-comic/lessons/lesson-2/components/Lesson2CompletePanel"
import { Lesson2StepHeader } from "@/modules/module-2-ai-comic/lessons/lesson-2/components/lesson2-chrome"

export default function Step4Shared() {
  const { portfolio, commitWhenSaved, readReferenceAsset } = useModule2State()
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [open, setOpen] = useState(false)
  if (!portfolio) return null
  const gates = computeModule2Lesson2Gates(portfolio)
  const canFinish = accepted && gates.step3 && portfolio.lesson2 !== null

  const finish = async () => {
    if (!canFinish || busy) return
    setBusy(true)
    setError("")
    try {
      const now = new Date().toISOString()
      const preview = confirmModule2Lesson2SharedSettings(portfolio, now)
      if (!preview.ok) {
        setError(preview.reason)
        return
      }
      const versionId = preview.portfolio.selectedVersions["character-reference"]
      const version = preview.portfolio.imageVersions.find(item => item.id === versionId)
      if (!version) {
        setError(MODULE2_IMAGE_STUDENT_MESSAGES.unreadable)
        return
      }
      const [main, original] = await Promise.all([
        readReferenceAsset(version.mainAssetId),
        readReferenceAsset(version.originalAssetId),
      ])
      if (!main?.blob || !original?.blob) {
        setError(MODULE2_IMAGE_STUDENT_MESSAGES.unreadable)
        return
      }
      const saved = await commitWhenSaved((current) => {
        const result = confirmModule2Lesson2SharedSettings(current, now)
        return result.ok ? result.portfolio : current
      })
      if (!computeModule2Lesson2Gates(saved).completed) {
        setError("还没有保存成功。首页不会把本课显示成已完成。")
        return
      }
      setOpen(true)
    } catch {
      setError("还没有保存成功。首页不会把本课显示成已完成。")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-w-0">
      <Lesson2StepHeader
        step={4}
        title="检查四格共同设定"
        lead="下面是系统汇总的设定。看过之后确认一次，再完成本课。约 8 分钟。"
      />
      <CommonSettingsSummary portfolio={portfolio} />
      <div className="mt-4 ml-auto flex w-fit max-w-full flex-col items-end gap-2">
        <label className="flex max-w-full items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1 shrink-0" checked={accepted} onChange={event => setAccepted(event.target.checked)} />
          <span className="min-w-0 break-words text-left">我已看过这些共同设定，后面的画面会参考它们。</span>
        </label>
        <div className="flex max-w-full flex-wrap items-center justify-end gap-2">
          {!gates.step3 && <p className="min-w-0 break-words text-sm text-muted-foreground">请先完成角色、配色和参考图核对。</p>}
          {gates.step3 && !accepted && <p className="min-w-0 break-words text-sm text-muted-foreground">请先确认上面的共同设定。</p>}
          {error && <p role="alert" className="min-w-0 break-words text-sm text-red-600">{error}</p>}
          <Button type="button" className="h-auto max-w-full shrink-0 whitespace-normal" disabled={!canFinish || busy} onClick={() => void finish()}>
            {busy ? "正在保存…" : "完成本课"}
          </Button>
        </div>
      </div>
      <Lesson2CompletePanel open={open} onOpenChange={setOpen} />
    </div>
  )
}
