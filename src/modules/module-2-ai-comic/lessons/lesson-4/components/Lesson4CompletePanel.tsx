/**
 * 文件说明：模块 2 课时 4 完成弹窗组件。
 * 职责：在第 4 关学生保存事务真正落定（或教师演示完成）后弹出，展示课时 4 三项学习目标回顾（T1 / T2 / T3）、区分学生本机保存状态与教师内存演示状态，提供「保存学习包」「回到首页」以及进入课时 5。阶段快照按钮由第 4 关通过 snapshotSlot 传入：学生仅在课时 4 完成时可下载，教师模式下载当前演示快照。阶段快照不能恢复学习进度。
 * 更新触发：当课时 4 完成弹窗文案、学习目标列表、保存学习包交互或阶段快照插槽位置变化时，需要同步更新本文件与页面回归测试。
 */

import { useState } from "react"
import { CheckCircle2, Download, Loader2 } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { downloadCqpack } from "@/modules/module-2-ai-comic/features/learning-package/download-cqpack"
import { zipWithPackWorker } from "@/modules/module-2-ai-comic/features/learning-package/pack-client"
import { LEARNING_PACKAGE_MESSAGES } from "@/modules/module-2-ai-comic/features/learning-package/package-contract"
import { prepareModule2LearningPackage } from "@/modules/module-2-ai-comic/features/learning-package/prepare-learning-package"
import { module2PortfolioRepository } from "@/modules/module-2-ai-comic/infra/persistence/module2-persistence"
import { LESSON4_GOALS } from "@/modules/module-2-ai-comic/lessons/lesson-4/copy"

export function Lesson4CompletePanel({
  open,
  onOpenChange,
  snapshotSlot,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 由第 4 关传入的阶段快照按钮。 */
  snapshotSlot?: React.ReactNode
}) {
  const navigate = useNavigate()
  const { isTeacherMode, flushPortfolio, saveStatus } = useModule2State()
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)

  const savedOk = saveStatus.state !== "saving" && saveStatus.state !== "error"
  const statusHeadline = isTeacherMode
    ? "课堂演示状态仅留在当前页面内存中，没有写入学生本机档案。"
    : savedOk
      ? "四格初版与阶段自检 Check 1 已保存到这台电脑。"
      : saveStatus.state === "saving"
        ? "正在保存…"
        : "保存还没有成功，内容仍在页面中，请重试。"

  const handleSaveLearningPackage = async () => {
    if (isTeacherMode || busy) return
    setBusy(true)
    setNotice(LEARNING_PACKAGE_MESSAGES.preparing)
    try {
      const prepared = await prepareModule2LearningPackage({
        flush: flushPortfolio,
        readSnapshot: id => module2PortfolioRepository.readExportSnapshot(id),
        zip: zipWithPackWorker,
      })
      if (!prepared.ok) {
        setNotice(prepared.message)
        return
      }
      downloadCqpack(prepared.bytes, prepared.filename)
      const warning = prepared.warning ? ` ${prepared.warning}` : ""
      setNotice(`${prepared.message}。${warning}请到浏览器的下载列表查看。`)
    } catch {
      setNotice(LEARNING_PACKAGE_MESSAGES.packFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-[min(100vw-1.5rem,42rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            {isTeacherMode ? "课时 4 · 页面里的演示已记下" : "课时 4 · 本课小结"}
          </DialogTitle>
          <DialogDescription>
            换电脑或下次课堂继续学习时，请记得保存本模块学习包（.cqpack）。
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border bg-emerald-50/70 px-3.5 py-2.5 text-sm font-medium text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100">
          {statusHeadline}
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold">本课三项学习目标（请与老师一起对照四格画面与依据）</h3>
          <p className="text-xs text-muted-foreground">
            完成确认只代表四格初版材料、选图与 Check 1 记录填写齐全，作品叙事效果由你和老师一起讨论，系统不自动打分。
          </p>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
            {LESSON4_GOALS.map(goal => (
              <li key={goal}>{goal}</li>
            ))}
          </ol>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {snapshotSlot}
          <Button
            type="button"
            className="h-auto max-w-full whitespace-normal"
            disabled={isTeacherMode || busy}
            onClick={() => void handleSaveLearningPackage()}
          >
            {busy ? (
              <>
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                正在准备…
              </>
            ) : (
              <>
                <Download className="mr-1.5 h-4 w-4" />
                保存学习包
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-auto max-w-full whitespace-normal"
            onClick={() => {
              onOpenChange(false)
              navigate("/module/2")
            }}
          >
            回到首页
          </Button>
        </div>

        {isTeacherMode && (
          <p className="text-xs text-amber-800">
            讲解模式不能保存学生学习包，避免把演示内容与学生作品混在一起。
          </p>
        )}
        {notice && (
          <p role="status" className="text-sm text-muted-foreground">{notice}</p>
        )}

        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed bg-muted/35 px-3 py-2 text-xs text-muted-foreground">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onOpenChange(false)
              navigate("/module/2/lesson/5/step/1")
            }}
          >
            进入课时 5
          </Button>
          <span>围绕当时的 Check 1，把某一格改得更清楚。</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
