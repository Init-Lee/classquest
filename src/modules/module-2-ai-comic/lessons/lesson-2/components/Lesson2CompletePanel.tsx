/**
 * 文件说明：课时 2 完成弹窗。
 * 职责：保存成功后说明本课已保存，用文字列出三项目标并请和老师一起看。说明阶段快照里的系统初看不是教师记录。学生完成本课后可以下载阶段快照。提供保存学习包、进入课时 3 衔接按钮和回到首页。回到首页不改档案。
 * 更新触发：完成弹窗里的目标说明、系统初看说明、阶段快照按钮、学习包按钮、进入课时 3 衔接或回到首页变化时，需要同步更新本文件。
 */

import { useState } from "react"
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
import { computeModule2Lesson2Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { Lesson2StageSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/Lesson2StageSnapshotButton"
import { module2PortfolioRepository } from "@/modules/module-2-ai-comic/infra/persistence/module2-persistence"
import { LEARNING_PACKAGE_MESSAGES } from "@/modules/module-2-ai-comic/features/learning-package/package-contract"
import { prepareModule2LearningPackage } from "@/modules/module-2-ai-comic/features/learning-package/prepare-learning-package"
import { zipWithPackWorker } from "@/modules/module-2-ai-comic/features/learning-package/pack-client"
import { downloadCqpack } from "@/modules/module-2-ai-comic/features/learning-package/download-cqpack"
import { LESSON2_GOALS } from "@/modules/module-2-ai-comic/lessons/lesson-2/copy"

export function Lesson2CompletePanel({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const { portfolio, isTeacherMode, flushPortfolio, saveStatus } = useModule2State()
  const completed = computeModule2Lesson2Gates(portfolio).completed
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)
  const saved = saveStatus.state !== "saving" && saveStatus.state !== "error"
  const savedLine = isTeacherMode
    ? "讲解模式没有写入学生档案。"
    : saved
      ? "本课任务已保存"
      : saveStatus.state === "saving"
        ? "正在保存…"
        : "保存还没有成功，内容还在，请重试。"

  const savePack = async () => {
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
      setNotice(`${prepared.message}。${warning}请到浏览器的下载里查看。`)
    } catch {
      setNotice(LEARNING_PACKAGE_MESSAGES.packFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-[min(100vw-1.5rem,40rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>本课小结</DialogTitle>
          <DialogDescription>
            阶段快照用来交作业，不能恢复学习进度。换设备请保存学习包。
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm font-medium">{savedLine}</p>
        <div>
          <h3 className="text-sm font-semibold">三项学习目标，请与老师一起看</h3>
          <p className="mt-1 text-sm text-muted-foreground">阶段快照里有系统初看，教师记录仍由老师填写。</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
            {LESSON2_GOALS.map(goal => <li key={goal}>{goal}</li>)}
          </ol>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isTeacherMode && completed && (
            <Lesson2StageSnapshotButton mode="student" enabled />
          )}
          <Button type="button" className="h-auto max-w-full whitespace-normal" onClick={() => void savePack()} disabled={isTeacherMode || busy}>
            {busy ? "正在准备…" : "保存学习包"}
          </Button>
          <Button type="button" variant="outline" className="h-auto max-w-full whitespace-normal" onClick={() => navigate("/module/2")}>回到首页</Button>
        </div>
        {isTeacherMode && <p className="text-sm text-amber-800">讲解模式不能保存学习包，避免和学生作品混在一起。</p>}
        {notice && <p role="status" className="text-sm">{notice}</p>}
        <Button
          type="button"
          variant="outline"
          className="h-auto max-w-full whitespace-normal"
          onClick={() => {
            onOpenChange(false)
            navigate("/module/2/lesson/3")
          }}
        >
          进入课时 3
        </Button>
      </DialogContent>
    </Dialog>
  )
}
