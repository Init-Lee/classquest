/**
 * 文件说明：课时 6 三版对照与短句编辑。
 * 职责：组织课堂追问、四格定位和示范文字的修改。原文只可放大阅读。
 * 更新触发：示例文字或教师演示流程变化时同步核对。
 */

import { useState } from "react"
import { ArrowRight, BookOpen, MessageCircleQuestion, RotateCcw, ZoomIn } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Textarea } from "@/shared/ui/textarea"
import { cn } from "@/shared/utils/cn"
import type { Lesson6Sample } from "./teacher-sample"
import { PanelImage } from "./Lesson6Views"
import styles from "./Lesson6Demo.module.css"

export const SHORTENED_THIRD_CAPTION = "灯还亮着。"

const VERSIONS = {
  A: ["只看图", "他最后把灯关了吗？", "你从哪一格看出来的？"],
  B: ["搬进原文", "你先看人物，还是先读文字？", "读这一页时，你在哪里停得最久？"],
  C: ["留下短句", "哪句话让你明白他为什么改变主意？", "拿掉第三格的后半句，你还能读出他的决定吗？"],
}
export type Version = keyof typeof VERSIONS

export function Comparison({ version, change }: { version: Version; change: (version: Version) => void }) {
  const [followUp, setFollowUp] = useState(false)
  return (
    <>
      <div>
        <h2 className="mb-3 text-xl font-bold sm:text-2xl">同一组图，三种讲法</h2>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="选择版本">
          {(["A", "B", "C"] as const).map(key => (
            <Button key={key} aria-pressed={key === version} variant={key === version ? "default" : "ghost"}
              className={cn("h-11 gap-1 rounded-lg px-1 sm:gap-2 sm:text-base", key === version ? "shadow-sm" : "text-slate-600 hover:bg-white/80")}
              onClick={() => { change(key); setFollowUp(false) }}>
              <span className="font-bold">{key}</span>{VERSIONS[key][0]}
            </Button>
          ))}
        </div>
      </div>
      <section className={styles.question}>
        <div className="flex items-center justify-between gap-2 text-sm font-semibold text-blue-700">
          <h3 className="flex items-center gap-2"><MessageCircleQuestion className="size-[18px]" />课堂提问</h3>
          <Button variant="ghost" size="sm" className="-mr-2 h-8 hover:bg-blue-100 hover:text-blue-800"
            onClick={() => setFollowUp(!followUp)}>
            {followUp ? "回到首问" : "追问"}<ArrowRight className="size-4" />
          </Button>
        </div>
        <p aria-live="polite" className="mt-1 text-lg font-semibold leading-relaxed text-slate-900 sm:text-xl sm:leading-relaxed">
          {VERSIONS[version][followUp ? 2 : 1]}
        </p>
      </section>
    </>
  )
}

export function InspectPanels({ sample, original, inspect }: {
  sample: Lesson6Sample; original: boolean; inspect: (index: number) => void
}) {
  return (
    <section>
      <h3 className="mb-4 flex items-center gap-2 font-semibold">
        {original ? <BookOpen className="size-[18px]" /> : <ZoomIn className="size-[18px]" />}
        {original ? "选一格，展开读原文" : "选一格，放大看细节"}
      </h3>
      <div className="grid grid-cols-4 gap-3">
        {sample.panels.map(({ image, alt }, i) => (
          <button key={i} type="button" onClick={() => inspect(i)}
            className="group rounded-lg text-sm text-slate-600 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={original ? `展开第 ${i + 1} 格原文` : `查看第 ${i + 1} 格细节`}>
            <span className="mb-2 block overflow-hidden rounded-lg group-hover:ring-2 group-hover:ring-primary">
              <PanelImage image={image} alt={alt} />
            </span>
            第 {i + 1} 格
          </button>
        ))}
      </div>
    </section>
  )
}

export function CaptionEditor({ sample, title, setTitle, index, select, text, update }: {
  sample: Lesson6Sample; title: string; setTitle: (value: string) => void; index: number
  select: (index: number) => void; text: string; update: (value: string) => void
}) {
  const original = sample.panels[index].caption
  return (
    <section className={styles.editor}>
      <label className="block font-semibold">
        漫画标题
        <Input value={title} onChange={event => setTitle(event.target.value)} className="mt-2 text-base font-normal" />
      </label>
      <div role="group" aria-label="选择要修改的画面" className="grid grid-cols-4 gap-2">
        {sample.panels.map((_, i) => (
          <Button key={i} aria-pressed={index === i} variant="outline" onClick={() => select(i)}
            className={cn("px-1", index === i && "border-primary bg-blue-50 font-semibold text-blue-700 hover:bg-blue-100 hover:text-blue-700")}>
            第 {i + 1} 格
          </Button>
        ))}
      </div>
      <div>
        <Textarea aria-label={`第 ${index + 1} 格配文`} rows={2} value={text} placeholder="可以写一句话，也可以留白"
          className="min-h-0 resize-none text-base leading-relaxed" onChange={event => update(event.target.value)} />
        <div className="mt-1 flex items-center gap-1">
          {index === 2 && text === original && (
            <Button size="sm" variant="link" className="px-1" onClick={() => update(SHORTENED_THIRD_CAPTION)}>只留前半句</Button>
          )}
          <Button size="sm" variant="ghost" className="ml-auto px-2 text-slate-600" disabled={!text} onClick={() => update("")}>清空</Button>
          <Button size="sm" variant="ghost" className="px-2 text-slate-600" disabled={text === original} onClick={() => update(original)}>
            <RotateCcw className="size-3.5" />恢复原句
          </Button>
        </div>
      </div>
    </section>
  )
}
