/**
 * 文件说明：课时 4 阶段快照下载按钮。
 * 职责：供完成弹窗、首页课卡和教师课时页共用同一份 HTML 导出。外观为描边按钮，绿色边框和文字，位置与课时 3 相同。学生未完成时不可点。下载前直接调用现有的 flushPortfolio、readLivePortfolio、readReferenceAsset，不给 Provider 新增快照方法。教师模式走内存讲解协调器，不写学生 IndexedDB。失败时只显示原因，不写出残缺快照。
 * 更新触发：按钮文案、颜色、禁用旁注或三个下载入口的启用规则变化时，需要同步更新本文件。
 */

import { useState } from "react"
import { Camera } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { cn } from "@/shared/utils/cn"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  downloadModule2Lesson4StageSnapshot,
  type Module2Lesson4SnapshotMode,
} from "@/modules/module-2-ai-comic/features/global-actions/lesson4-stage-snapshot"

export function Lesson4StageSnapshotButton({
  mode,
  enabled,
  label = "下载本课阶段快照（交作业用）",
  disabledHint = "完成本课后可下载",
  className,
}: {
  mode: Module2Lesson4SnapshotMode
  enabled: boolean
  label?: string
  disabledHint?: string
  className?: string
}) {
  const { flushPortfolio, readLivePortfolio, readReferenceAsset } = useModule2State()
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)

  const download = async () => {
    if (!enabled || busy) return
    setBusy(true)
    setMessage("")
    try {
      const result = await downloadModule2Lesson4StageSnapshot(mode, {
        flush: flushPortfolio,
        readCurrent: readLivePortfolio,
        readAsset: readReferenceAsset,
      })
      if (!result.ok) setMessage(result.message)
    } catch {
      setMessage("这次快照没有生成。")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={cn("min-w-0", className)}>
      <Button
        type="button"
        variant="outline"
        className={cn("border-green-600 text-green-800 hover:bg-green-50", className)}
        disabled={!enabled || busy}
        title={enabled ? "交作业用。阶段快照不能恢复进度。" : disabledHint}
        onClick={() => { void download() }}
      >
        <Camera className="mr-1 h-4 w-4" />
        {busy ? "正在准备快照…" : label}
      </Button>
      {message && <p role="alert" className="mt-1 text-xs text-red-700">{message}</p>}
    </div>
  )
}
