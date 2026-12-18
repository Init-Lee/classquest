/**
 * 文件说明：模块 2 课时 5 完成弹窗。
 * 职责：连读保存成功后展示本课三项目标，提供学习包、阶段快照、首页和课时 6 入口。阶段快照只在这个完成弹窗里下载，不出现在第 1—4 关。教师演示不写学生学习包，但可以下载教学演示快照。
 * 更新触发：完成弹窗文案、学习包按钮、阶段快照按钮或课时 6 提示变化时，需要同步更新本文件。
 */

import { useState } from "react"
import { CheckCircle2, Clock, Download, Loader2 } from "lucide-react"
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
import { computeModule2Lesson5Completed } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import { Lesson5StageSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/Lesson5StageSnapshotButton"
import { downloadCqpack } from "@/modules/module-2-ai-comic/features/learning-package/download-cqpack"
import { zipWithPackWorker } from "@/modules/module-2-ai-comic/features/learning-package/pack-client"
import { LEARNING_PACKAGE_MESSAGES } from "@/modules/module-2-ai-comic/features/learning-package/package-contract"
import { prepareModule2LearningPackage } from "@/modules/module-2-ai-comic/features/learning-package/prepare-learning-package"
import { module2PortfolioRepository } from "@/modules/module-2-ai-comic/infra/persistence/module2-persistence"
import { LESSON5_GOALS } from "@/modules/module-2-ai-comic/lessons/lesson-5/copy"

export function Lesson5CompletePanel({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const { portfolio, isTeacherMode, flushPortfolio, saveStatus, lesson6Nav } = useModule2State()
  const completed = computeModule2Lesson5Completed(portfolio)
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)
  const savedOk = saveStatus.state !== "saving" && saveStatus.state !== "error"
  const statusHeadline = isTeacherMode
    ? "课堂演示状态仅留在当前页面内存中，没有写入学生本机档案。"
    : savedOk
      ? "这一课的修改记录和连读说明已保存到这台电脑。"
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
            {isTeacherMode ? "课时 5 · 页面里的演示已记下" : "课时 5 · 本课小结"}
          </DialogTitle>
          <DialogDescription>
            换电脑或下次课堂继续学习时，请记得保存本模块学习包（.cqpack）。
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-lg border bg-emerald-50/70 px-3.5 py-2.5 text-sm font-medium text-emerald-950">
          {statusHeadline}
        </div>
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">本课三项学习目标（请和老师一起看画面和依据）</h3>
          <p className="text-xs text-muted-foreground">
            完成只表示两轮修改和连读说明已经记下。画面是否更清楚，由你和老师一起看。系统不打分。阶段快照里的系统初看不是成绩，也不能恢复进度。
          </p>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
            {LESSON5_GOALS.map(goal => (
              <li key={goal}>{goal}</li>
            ))}
          </ol>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Lesson5StageSnapshotButton
            mode={isTeacherMode ? "teacher" : "student"}
            enabled={isTeacherMode || completed}
          />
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
        {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
        {isTeacherMode ? (
          <Button type="button" onClick={() => {
            onOpenChange(false)
            navigate("/module/2/lesson/6/step/1")
          }}>浏览课时 6</Button>
        ) : lesson6Nav?.canEnter ? (
          <Button type="button" disabled={busy || !savedOk} onClick={async () => {
            setBusy(true)
            try {
              await flushPortfolio()
              onOpenChange(false)
              navigate(lesson6Nav.path)
            } catch {
              setNotice("当前修改还未保存，请先检查顶部保存提示。")
            } finally {
              setBusy(false)
            }
          }}>{lesson6Nav.label}</Button>
        ) : (
          <div className="flex items-center gap-2 rounded-lg border border-dashed bg-muted/35 px-3 py-2 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>{lesson6Nav?.previewLabel ?? "正在核对四格图片…"}</span>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
