/**
 * 文件说明：课时 6 共用试读与定稿表单，学生保存和教师演示分别接入。
 * 更新触发：试读证据、读者可见范围、隐私检查或定稿后的入口变化。
 */
import { useRef, useState, type ReactNode } from "react"
import { ArrowRight, BookOpen, CheckCircle2, Info, LockKeyhole, ShieldCheck } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { cn } from "@/shared/utils/cn"
import { resolveLesson6Evidence } from "../../domains/portfolio/lesson6-navigation"
import { confirmLesson6Check, confirmLesson6Final } from "../../domains/portfolio/lesson6-update"
import type { Lesson6Composition, Module2Portfolio } from "../../domains/portfolio/types"
import { MODULE2_FIELD_LIMITS } from "../../domains/portfolio/validate"
import { textField } from "./Lesson6Editor"
import Lesson6Downloads from "./Lesson6Downloads"
import type { Lesson6Session } from "./useLesson6Session"

const characters = new Intl.Segmenter("zh", { granularity: "grapheme" })
interface TrialControls {
  start: () => void
  editor: ReactNode
  issue?: string
  adjusting: boolean
  onAdjust: (open: boolean) => void
}

export function Lesson6Trial({ portfolio, session, read, clear, ...controls }: TrialControls & {
  portfolio: Module2Portfolio; session: Lesson6Session; read: Lesson6Composition | null; clear: () => void
}) {
  const { check2, reflectionDraft, statement } = portfolio.lesson6!
  const evidence = resolveLesson6Evidence(portfolio)
  return (
    <Lesson6TrialForm {...controls} previous={!!check2} read={!!read} currentRead={evidence.currentRead}
      currentReflection={evidence.currentReflection} readyToConfirm={evidence.readyToConfirm}
      reflectionDraft={reflectionDraft} statement={statement} edit={session.edit}
      confirm={() => session.confirm(current => confirmLesson6Check(current, read, new Date().toISOString()), clear)}
      next={() => session.go(4)} leave={() => session.go("/module/2")} />
  )
}

/** 共用试读表单。教师只传示例原文与内存操作，学生仍由保存队列核对读者版和改稿版。 */
export function Lesson6TrialForm({
  start, editor, issue, adjusting, onAdjust, previous, read, currentRead, currentReflection, readyToConfirm,
  reflectionDraft, statement, edit, confirm, next, leave, teaching = false,
}: TrialControls & {
  previous: boolean; read: boolean; currentRead: boolean; currentReflection: boolean; readyToConfirm: boolean
  reflectionDraft: string; statement: string; teaching?: boolean
  edit: (change: { reflectionDraft: string } | { statement: string }) => void
  confirm: () => void; next: () => void; leave: () => void
}) {
  const confirmed = !read && currentReflection
  const feedback = useRef<HTMLTextAreaElement>(null)
  const adjust = useRef<HTMLDetailsElement>(null)
  const needsRead = !read && !currentRead
  const needsFeedback = !reflectionDraft.trim()
  const canConfirm = !issue && !needsRead && !needsFeedback && !confirmed
  const confirmHint = issue || (needsRead
    ? previous || reflectionDraft || statement
      ? "已保留之前的文字。请让同桌再读一次当前版本，交还后再确认。"
      : "请先让同桌试读。读完点「交还作者」，再写反馈。"
    : needsFeedback ? "请写下同桌读懂了什么、你决定改什么或保留什么。" : "")
  const nextHint = issue ? "请先在「调整画面文字」里修改标题或配文。"
    : needsRead ? "先完成同桌试读，再确认这次调整。"
    : needsFeedback ? "请先填写试读反馈并确认调整。"
    : !confirmed ? "请先点「我确认这次调整」。"
    : !readyToConfirm ? "请补充作品说明，写清楚就可以看定稿。" : ""
  const count = Array.from(characters.segment(statement.replace(/\s/gu, ""))).length
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">让同桌读一读</h2>
        <Button size="sm" disabled={!!issue} onClick={start}><BookOpen className="size-4" />开始试读</Button>
      </div>
      <p className="leading-5 text-slate-600">{teaching ? "请一位同学试读，再示范怎样根据反馈改字或保留原句。" : "先别讲解。请同桌说说发生了什么，在哪一格停了一下。没有读者时，先把草稿留在本机。"}</p>
      {read && <p role="status" className="rounded-lg bg-blue-50 p-2 text-blue-900">已交还。可以改字或保留原样，离开前记得确认这次调整。</p>}
      <details ref={adjust} className="rounded-lg border p-3" open={adjusting} onToggle={event => onAdjust(event.currentTarget.open)}>
        <summary className="cursor-pointer font-semibold text-primary">调整画面文字</summary>
        <div className="mt-4">{editor}</div>
      </details>
      <div>
        <label className="mb-1.5 block font-semibold" htmlFor="comic-feedback">试读反馈{teaching && <span className="ml-2 font-medium text-amber-800">教学示范</span>}</label>
        <textarea ref={feedback} id="comic-feedback" aria-label="试读反馈" rows={2} className={textField} value={reflectionDraft}
          maxLength={MODULE2_FIELD_LIMITS.iterationText} onChange={event => edit({ reflectionDraft: event.target.value })}
          placeholder="同学读完后，我发现……所以我决定……" />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-600">写下改或留的理由，无需写同桌姓名。</span>
          {confirmed ? <span role="status" className="inline-flex items-center gap-1 font-semibold text-emerald-700">
            <CheckCircle2 className="size-4" />已确认这次调整</span> :
            <Button size="sm" disabled={!canConfirm} variant={canConfirm ? "default" : "outline"}
              aria-describedby={confirmHint ? "comic-confirm-hint" : undefined}
              onClick={confirm}>
              我确认这次调整
            </Button>}
        </div>
        {!confirmed && confirmHint && <div className="mt-2 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-950">
          <Info className="size-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p id="comic-confirm-hint" role="status" className="min-w-0 flex-1 font-medium leading-5">{confirmHint}</p>
          {issue ? <Button variant="outline" size="sm" onClick={() => {
            onAdjust(true)
            adjust.current?.scrollIntoView({ block: "center" })
          }}>去调整</Button> : needsRead ? <Button size="sm" onClick={start}>去试读</Button>
            : <Button variant="outline" size="sm" onClick={() => feedback.current?.focus()}>去填写</Button>}
        </div>}
      </div>
      <div className="border-t pt-3">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="comic-statement" className="font-semibold">作品说明</label>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500"><LockKeyhole className="size-3" />{teaching ? "仅示例快照可见" : "仅存入学习记录"}</span>
        </div>
        <textarea id="comic-statement" aria-label="作品说明" value={statement} className={textField} rows={teaching ? 4 : 3}
          maxLength={MODULE2_FIELD_LIMITS.note} onChange={event => edit({ statement: event.target.value })}
          placeholder="你怎样把原作改成漫画？AI 帮了什么忙？你自己做了哪个取舍？" />
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-xs text-slate-500">
          <span>{count} 字 · 建议 100–150 字，写清楚即可</span>
          {!statement && reflectionDraft.trim() && <button className="font-semibold text-primary"
            onClick={() => edit({ statement: reflectionDraft })}>引用试读反馈</button>}
        </div>
      </div>
      <div className="space-y-2">
        {nextHint && <p id="comic-next-hint" role="status" className="flex items-center gap-1.5 text-sm font-medium text-amber-900">
          <Info className="size-4 shrink-0" aria-hidden="true" />{nextHint}
        </p>}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={leave}>{teaching ? "回到排版" : "先存草稿"}</Button>
          <Button className="flex-1" disabled={!!nextHint} aria-describedby={nextHint ? "comic-next-hint" : undefined}
            onClick={next}>看定稿<ArrowRight /></Button>
        </div>
      </div>
    </div>
  )
}

export function Lesson6Final({ portfolio, session, complete, view, valid }: {
  portfolio: Module2Portfolio; session: Lesson6Session; complete: boolean; view: boolean; valid: boolean
}) {
  const expected = portfolio.lesson6!
  return (
    <Lesson6FinalForm complete={complete} view={view} valid={valid} busy={session.busy}
      ready={resolveLesson6Evidence(portfolio).readyToConfirm} go={session.go}
      confirm={() => session.confirm(current => confirmLesson6Final(current, expected, new Date().toISOString()))}>
      <Lesson6Downloads />
      {!view && <Button variant="link" size="sm" className="h-auto w-full py-0" onClick={() => session.go("/module/2/comic")}>查看我的漫画<ArrowRight className="size-4" /></Button>}
    </Lesson6FinalForm>
  )
}

export function Lesson6FinalForm({ complete, valid, ready, go, confirm, children, view = false, busy = false, teaching = false }: {
  complete: boolean; valid: boolean; ready: boolean; go: (step: number) => void; confirm: () => void
  children: ReactNode; view?: boolean; busy?: boolean; teaching?: boolean
}) {
  const [checked, setChecked] = useState(false)
  const reason = !valid ? "请先修改标题或配文，再回来核对。"
    : !ready ? "请先回到第 3 关，完成试读反馈和作品说明。"
    : !checked ? "请勾选上面的核对项，再确认定稿。" : ""
  return (
    <div className="space-y-4 text-sm leading-6">
      {complete && valid ? <>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{teaching ? "示范作品" : view ? "我的漫画" : "你的漫画完成了"}</h2>
          <p role="status" className="flex items-center gap-1.5 font-semibold text-emerald-700"><CheckCircle2 className="size-4" />已定稿</p>
        </div>
        {children}
      </> : <>
        <h2 className="text-xl font-bold">最后看一遍，准备定稿</h2>
        <div className="space-y-2 rounded-lg bg-blue-50 p-4 text-blue-950">
          <h3 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5" />读者会看到什么？</h3>
          <p>{teaching ? "学生作品的标题下会显示姓名和四位班学号。教学演示不显示身份。" : "标题下会显示你的姓名和四位班学号。"}读者还会看到四张图和配文，试读反馈和作品说明只存入学习记录。</p>
        </div>
        <p>放大检查每一格，特别留意背景里的校牌、屏幕和标语。确认文字没有挡住重要画面。</p>
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 font-medium">
          <input type="checkbox" className="mt-1 size-4 shrink-0 accent-blue-600" checked={checked} onChange={event => setChecked(event.target.checked)} />
          {teaching ? "我已核对示例图文，画面中没有学生身份或联系方式。" : "我已核对姓名、四位班学号和图文，画面中没有手机号、他人身份等额外个人信息。"}
        </label>
        {reason && <p id="comic-final-hint" role="status" className="font-medium text-amber-900">{reason}</p>}
        <Button className="w-full" size="lg" disabled={!!reason}
          aria-describedby={reason ? "comic-final-hint" : undefined}
          onClick={confirm}>
          {busy ? "正在核对并保存…" : "确认定稿"}
        </Button>
      </>}
      <div className="flex flex-wrap gap-2 border-t pt-3">
        <Button variant="outline" className="flex-1 px-2" onClick={() => go(2)}>修改标题和配文</Button>
        <Button variant="outline" className="flex-1 px-2" onClick={() => go(3)}>回看试读与说明</Button>
      </div>
      <p className={cn("text-xs leading-5", complete ? "text-amber-800" : "text-slate-500")}>
        修改标题或配文后要重新试读。只改作品说明，重新确认定稿即可。
      </p>
    </div>
  )
}
