/**
 * 文件说明：第 2、3 关共用的本人漫画编辑区。四格独立，撤销只恢复最近一次排版编辑。
 * 更新触发：配字工具、原作与分镜的只读展示或字段上限变化时同步核对。
 */
import { useState } from "react"
import type { Lesson6Sample } from "./teacher-sample"
import { Undo2 } from "lucide-react"
import { cn } from "@/shared/utils/cn"
import {
  MODULE2_FOUR_PARTS, type FourPart, type Lesson6Caption, type Lesson6VisibleDraft, type Module2Portfolio,
} from "../../domains/portfolio/types"
import { MODULE2_FIELD_LIMITS as limits } from "../../domains/portfolio/validate"
import { formatLesson6Dialogue, parseLesson6Dialogue, type DialogueLine, type DialoguePair } from "../../domains/portfolio/lesson6-dialogue"

const parts = ["起", "承", "转", "合"]
export const textField = "block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm leading-5 text-slate-950 placeholder:text-slate-400"
function Options<T extends string>({ name, values, active, change }: {
  name: string; values: readonly [T, string][]; active: T; change: (value: T) => void
}) {
  return (
    <div role="group" aria-label={name} className="flex min-w-0 gap-1 rounded-lg bg-slate-100 p-1">
      {values.map(([value, label]) => (
        <button type="button" key={value} aria-pressed={active === value}
          className="min-w-0 flex-1 rounded-md px-2 py-1 text-sm whitespace-nowrap text-slate-600 hover:text-slate-950 aria-pressed:bg-white aria-pressed:font-semibold aria-pressed:text-primary aria-pressed:shadow-sm"
          onClick={() => change(value)}>{label}</button>
      ))}
    </div>
  )
}

/** 角色名和台词分别输入。旧稿多于两行时保留全文，允许先整理再拆开。 */
function DialogueEditor({ text, onChange }: { text: string; onChange: (value: string) => void }) {
  const pair = parseLesson6Dialogue(text)
  if (!pair) return (
    <label className="block space-y-1">请把原来的文字整理为一至两句，每句一行
      <textarea className={textField} rows={3} value={text} maxLength={limits.note}
        onChange={event => onChange(event.target.value)} />
    </label>
  )
  function change(index: number, part: keyof DialogueLine, raw: string) {
    if (!pair) return
    const value = part === "speaker" ? raw.replace(/[:：]/gu, "") : raw
    const updated: DialoguePair = [pair[0], pair[1]]
    updated[index] = { ...updated[index], [part]: value }
    const formatted = formatLesson6Dialogue(updated)
    if (formatted.length <= limits.note) onChange(formatted)
  }
  return (
    <div className="space-y-2" role="group" aria-label="角色对话">
      {pair.map(({ speaker, words }, i) => {
        const required = i === 0 || !!(speaker || words)
        return (
          <div key={i} className="grid grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,2fr)] items-center gap-1">
            <span className="mr-1 flex flex-col text-xs leading-4">
              <span className="font-semibold">{i === 0 ? "第一句" : "第二句"}</span>
              <span className={i === 0 ? "text-blue-700" : "text-slate-500"}>{i === 0 ? "必填" : "选填"}</span>
            </span>
            <input aria-label={i === 0 ? "第一位说话人" : "第二位说话人"} placeholder="说话人"
              className={cn(textField, "min-w-0 px-2")} required={required} value={speaker} maxLength={limits.identity}
              onChange={event => change(i, "speaker", event.target.value)} />
            <span aria-hidden="true" className="font-semibold text-slate-500">：</span>
            <input aria-label={i === 0 ? "第一句对话" : "第二句对话"} placeholder="说了什么"
              className={cn(textField, "min-w-0 px-2")} required={required} value={words}
              maxLength={Math.max(0, limits.note - pair[1 - i].speaker.length - pair[1 - i].words.length - speaker.length - 3)}
              onChange={event => change(i, "words", event.target.value)} />
          </div>
        )
      })}
    </div>
  )
}

type EditorSource = { portfolio: Module2Portfolio; sample?: never } | { portfolio?: never; sample: Lesson6Sample }

export function Lesson6Editor({ portfolio, sample, draft, slot, select, save }: EditorSource & {
  draft: Lesson6VisibleDraft; slot: FourPart; select: (slot: FourPart) => void
  save: (draft: Lesson6VisibleDraft) => boolean
}) {
  const [undo, setUndo] = useState<{ draft: Lesson6VisibleDraft; slot: FourPart }>()
  const index = MODULE2_FOUR_PARTS.indexOf(slot)
  const caption = draft.captions[slot]
  const panel = sample?.panels[index]
  function edit(patch: Partial<Lesson6VisibleDraft>) {
    if (save({ ...draft, ...patch })) setUndo({ draft, slot })
  }
  function setCaption(patch: Partial<Lesson6Caption>) {
    edit({ captions: { ...draft.captions, [slot]: { ...caption, ...patch } } })
  }
  const blank = MODULE2_FOUR_PARTS.every(key => !draft.captions[key].text.trim())
  return (
    <div className="space-y-3 text-sm">
      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-3">
        <label className="flex min-w-0 flex-col gap-1 font-medium"><span>作品名</span>
          <input aria-label="作品名" className={textField} value={draft.title} maxLength={limits.storyTitle}
            placeholder="为漫画取个名字" onChange={event => edit({ title: event.target.value })} />
        </label>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-medium">署名 <span className="text-xs font-normal text-slate-500">{sample ? "教学演示" : "自动带入"}</span></p>
          {portfolio ? <p className="flex min-h-[38px] flex-wrap items-center justify-between gap-x-1 rounded-lg border bg-slate-50 px-2 text-sm font-medium text-slate-700" aria-label="姓名和四位班学号">
            <span className="min-w-0 break-all">{portfolio.student.studentName.trim()}</span>
            <span className="tabular-nums">{portfolio.student.classSeatCode.trim()}</span>
          </p> : <p className="flex min-h-[38px] items-center rounded-lg border bg-slate-50 px-2 text-xs text-slate-600">学生姓名与四位班学号</p>}
        </div>
      </div>
      <div className="flex gap-2" role="group" aria-label="当前格">
        {MODULE2_FOUR_PARTS.map((id, n) => (
          <button type="button" key={id} onClick={() => select(id)} aria-pressed={slot === id}
            className={cn("flex-1 rounded-lg border py-2 font-medium hover:border-blue-400",
              id === slot ? "border-blue-400 bg-blue-50 text-blue-700" : "text-slate-600")}>
            {n + 1} · {parts[n]}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Options name="配文类型" values={[["narration", "旁白"], ["speech", "对话"]]} active={caption.kind}
          change={kind => { if (kind !== caption.kind) setCaption({ kind }) }} />
        <Options name="字号" values={[["regular", "常规"], ["large", "大字"]]} active={caption.scale}
          change={scale => { if (scale !== caption.scale) setCaption({ scale }) }} />
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="font-medium">第 {index + 1} 格{caption.kind === "speech" ? "对话" : "配文"}</span>
          <button className="inline-flex items-center gap-1 text-xs text-primary disabled:text-slate-400"
            disabled={!undo} onClick={() => {
              if (undo && save(undo.draft)) { select(undo.slot); setUndo(undefined) }
            }}><Undo2 className="size-3.5" />撤销上次编辑</button>
        </div>
        {caption.kind === "speech" ?
          <DialogueEditor key={slot} text={caption.text} onChange={text => setCaption({ text })} /> :
          <textarea key={slot} id="comic-caption" aria-label={"第 " + (index + 1) + " 格配文"}
            rows={2} className={cn(textField, "resize-y")} maxLength={limits.note} value={caption.text}
            onChange={event => setCaption({ text: event.target.value })} placeholder="补一句画面没说清的事，也可以留白" />}
      </div>
      <Options name="文字位置" values={[["below", "格下"], ["top", "上沿"], ["bottom", "下沿"]]} active={caption.position}
        change={position => { if (position !== caption.position) setCaption({ position }) }} />
      <p className="text-xs leading-5 text-slate-600">{caption.kind === "speech" ? "冒号会自动加上。一人说话只填第一行，两人对话再填第二行。" : blank ? "四格都留白也可以。请读者试一试，能看懂就可以保留。"
        : caption.position !== "below" ? "字挡住表情或重要细节时，换到格下试试。" : "想一想，拿掉这句话，读者会少知道什么？"}</p>
      <details className="rounded-lg border bg-slate-50 px-3 py-2">
        <summary className="cursor-pointer font-medium text-slate-700">看看原作和这格分镜</summary>
        <div className="mt-3 space-y-2 break-words leading-6">
          <h3 className="font-semibold">第 {index + 1} 格 · 原作</h3>
          <p className="max-h-40 overflow-auto whitespace-pre-wrap">{panel?.original ?? portfolio?.sourceSnapshot?.parts[slot]}</p>
          <h3 className="font-semibold">我的分镜</h3>
          <p className="whitespace-pre-wrap">{panel?.alt ?? portfolio?.storyboard.frames[slot].sceneSentence}</p>
        </div>
      </details>
    </div>
  )
}
