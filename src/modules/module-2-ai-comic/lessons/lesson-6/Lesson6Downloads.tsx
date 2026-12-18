/**
 * 文件说明：第 4 关、我的漫画与首页课卡的学生下载入口。
 * 职责：区分班级展示、交作业和自己备份。档案切换或页面卸载后取消在途下载。
 * 更新触发：下载条件、文件用途、Moodle 班级展示及作业路径变化。
 */
import { useLayoutEffect, useRef, useState } from "react"
import { Archive, Camera, Download, ExternalLink, Images, Loader2 } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { useModule2State } from "../../app/providers/Module2Provider"
import { downloadLesson6Final } from "../../features/global-actions/lesson6-download"
import { saveStudentPackage } from "../../features/global-actions/student-file-session"
import { lesson6BoardColumn, lesson6BoardUrl } from "./lesson6-board"

type Format = "jpg" | "html" | "pack"
const sent = {
  jpg: "已请求下载 JPG。请在下载列表里打开检查，再上传到本班展示墙。",
  html: "已请求下载 HTML。请到 Moodle 的第 6 课作业提交这份快照。",
  pack: "已请求下载学习包。请确认下载完成，换电脑时用它恢复进度。",
}

export default function Lesson6Downloads({ cardOnly = false }: { cardOnly?: boolean }) {
  const session = useModule2State()
  const { portfolio, lesson6Nav, isTeacherMode, archiveSession } = session
  const job = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState<Format>()
  const [notice, setNotice] = useState<{ format: Format; message: string; error?: boolean }>()
  useLayoutEffect(() => () => job.current?.abort(), [archiveSession, isTeacherMode])
  if (isTeacherMode || !lesson6Nav?.completed || !portfolio) return null
  const { clazz, classSeatCode } = portfolio.student
  const board = lesson6BoardUrl(clazz, import.meta.env.VITE_MODULE2_MOODLE_BASE_URL, import.meta.env.VITE_MODULE2_MOODLE_BOARDS)

  async function download(format: Format) {
    if (!portfolio || job.current) return
    const task = new AbortController()
    job.current = task
    setBusy(format)
    setNotice(undefined)
    try {
      let message = sent[format]
      if (format === "pack") {
        const result = await saveStudentPackage(session, task.signal)
        if (!result.ok) throw new Error(result.message)
        if (result.warning) message += " " + result.warning
      } else {
        await downloadLesson6Final(format, portfolio, session, task.signal)
      }
      if (!task.signal.aborted) setNotice({ format, message })
    } catch (e) {
      const message = e instanceof Error && /[\u4e00-\u9fff]/u.test(e.message)
        ? e.message : "文件没有生成。请检查图片与本机保存状态，再试一次。"
      if (!task.signal.aborted) setNotice({ format, message, error: true })
    } finally {
      job.current = null
      if (!task.signal.aborted) setBusy(undefined)
    }
  }

  function feedback(format: Format) {
    if (notice?.format !== format) return null
    return <p role={notice.error ? "alert" : "status"}
      className={"mt-1 text-xs leading-5 " + (notice.error ? "text-red-700" : "text-emerald-800")}>{notice.message}</p>
  }
  const spinner = <Loader2 className="size-4 shrink-0 animate-spin" />
  const snapshot = <div>
    <Button type="button" variant="outline" className="h-auto min-h-10 w-full border-green-600 px-2 whitespace-normal text-green-800 hover:bg-green-50"
      disabled={!!busy} onClick={() => void download("html")}>
      {busy === "html" ? spinner : <Camera className="size-4 shrink-0" />}
      {busy === "html" ? "正在准备快照…" : "下载本课阶段快照（交作业用）"}
    </Button>
    {feedback("html")}
  </div>
  if (cardOnly) return snapshot

  return (
    <div className="space-y-4" aria-busy={!!busy}>
      <section aria-label="班级展示" className="space-y-2.5">
        <p id="comic-publish-note" className="text-sm leading-5 text-slate-600">展示图和快照的文件名及内容都带有你的姓名和四位班学号。请检查画面，展示图只发到本班展示墙。</p>
        <Button type="button" size="lg" className="w-full text-base" disabled={!!busy}
          aria-describedby="comic-publish-note" onClick={() => void download("jpg")}>
          {busy === "jpg" ? spinner : <Download className="size-4" />}
          {busy === "jpg" ? "正在生成展示图…" : "下载展示图 JPG"}
        </Button>
        {feedback("jpg")}
        <div className="space-y-1.5 rounded-lg bg-blue-50 px-3.5 py-3 text-sm leading-5 text-slate-700">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-semibold text-blue-950"><Images className="size-4" />班级展示墙</h3>
            {board && <a className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-4"
              href={board} target="_blank" rel="noopener noreferrer">打开班级展示墙<ExternalLink className="size-3.5" /></a>}
          </div>
          {!board && <p className="font-medium text-blue-900">Moodle 本班课程 → 第 6 课 → 班级 AI 漫画展</p>}
          <p>在{lesson6BoardColumn(classSeatCode)}点「＋」，上传一张 JPG，标题只写作品名。读三篇，给一篇点星并留言。</p>
        </div>
      </section>
      <section aria-label="交作业" className="space-y-1.5">
        {snapshot}
        <p className="text-xs leading-5 text-slate-600">把 HTML 交到 Moodle 第 6 课作业。里面有试读反馈和作品说明，请勿发到展示墙。</p>
      </section>
      <section aria-label="自己备份" className="space-y-1.5">
        <Button type="button" variant="outline" className="w-full" disabled={!!busy} onClick={() => void download("pack")}>
          {busy === "pack" ? spinner : <Archive className="size-4" />}
          {busy === "pack" ? "正在准备学习包…" : "保存学习包"}
        </Button>
        {feedback("pack")}
        <p className="text-xs leading-5 text-slate-600">自己留好 .cqpack 文件，换电脑时导入就能继续。</p>
      </section>
    </div>
  )
}
