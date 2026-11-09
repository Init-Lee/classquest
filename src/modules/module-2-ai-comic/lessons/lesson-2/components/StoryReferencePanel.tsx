/**
 * 文件说明：课时 2 原作与四句分镜的只读参照。
 * 职责：用四个文件夹便签一次显示一段原作和对应画面句。左栏不超过一屏，多出来的正文在卡片里滚动。不提供编辑，也不把空内容编成正文。
 * 更新触发：参照字段、便签切换或左栏高度变化时，需要同步更新本文件。
 */

import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { LESSON2_PARTS } from "@/modules/module-2-ai-comic/lessons/lesson-2/copy"
import type { Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"

type PartId = (typeof LESSON2_PARTS)[number]["id"]

export function StoryReferencePanel({ portfolio }: { portfolio: Module2Portfolio }) {
  const source = portfolio.sourceSnapshot
  const [activeId, setActiveId] = useState<PartId>("opening")
  const panelRef = useRef<HTMLDivElement>(null)
  const active = LESSON2_PARTS.find(part => part.id === activeId) ?? LESSON2_PARTS[0]
  const sceneSentence = portfolio.storyboard.frames[active.id].sceneSentence

  useEffect(() => {
    if (panelRef.current) panelRef.current.scrollTop = 0
  }, [active.id])

  const selectByKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = LESSON2_PARTS.length - 1
    let next = index
    if (event.key === "ArrowRight") next = index === last ? 0 : index + 1
    else if (event.key === "ArrowLeft") next = index === 0 ? last : index - 1
    else if (event.key === "Home") next = 0
    else if (event.key === "End") next = last
    else return
    event.preventDefault()
    const part = LESSON2_PARTS[next]
    setActiveId(part.id)
    document.getElementById(`m2-l2-story-tab-${part.id}`)?.focus()
  }

  return (
    <section
      className="flex min-h-0 min-w-0 max-h-[min(100dvh,calc(100dvh-var(--module2-sticky-stack-height,4rem)-var(--module2-lesson-chrome-height,5rem)-7.5rem))] flex-col overflow-hidden"
      aria-label="原作和四句分镜"
    >
      <p className="shrink-0 text-sm text-muted-foreground">只读。要改小说或四个画面，请回课时 1。</p>
      <p className="mt-2 shrink-0 break-words text-sm">
        <span className="font-medium">题目：</span>
        {source ? source.storyTitle : "还没有小说。"}
      </p>
      {/* 四个便签始终露在卡片上方，一次只打开点中的那一段。 */}
      <div role="tablist" aria-label="起承转合" className="mt-3 flex shrink-0 items-end gap-1 px-2">
        {LESSON2_PARTS.map((part, index) => {
          const selected = part.id === active.id
          return (
            <button
              key={part.id}
              type="button"
              role="tab"
              id={`m2-l2-story-tab-${part.id}`}
              aria-selected={selected}
              aria-controls="m2-l2-story-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveId(part.id)}
              onKeyDown={event => selectByKey(event, index)}
              className={
                selected
                  ? "relative z-10 -mb-px rounded-t-lg border border-b-transparent bg-muted/20 px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  : "relative z-0 -mb-px mt-1.5 rounded-t-lg border bg-background px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              }
            >
              {part.label}
            </button>
          )
        })}
      </div>
      <div
        ref={panelRef}
        role="tabpanel"
        id="m2-l2-story-panel"
        aria-labelledby={`m2-l2-story-tab-${active.id}`}
        className="min-h-0 overflow-y-auto rounded-lg border bg-muted/20 p-4"
      >
        <article className="space-y-3">
          <div>
            <h3 className="text-sm font-medium">{active.label} · 原作</h3>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">
              {source ? source.parts[active.id] : "还没有小说。"}
            </p>
          </div>
          <div>
            <h3 className="text-sm font-medium">{active.label} · 画面</h3>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">
              {sceneSentence || "还没有这一句。"}
            </p>
          </div>
        </article>
      </div>
    </section>
  )
}
