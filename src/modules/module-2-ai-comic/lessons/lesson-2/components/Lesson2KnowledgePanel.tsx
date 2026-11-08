/**
 * 文件说明：课时 2 第 1 关右侧滑出知识栏。
 * 职责：默认收起。说明性格要写成看得见的样子，并说明主角可以不是人。开合不写入档案。
 * 更新触发：知识短段、滑出宽度或默认收起规则变化时，需要同步更新本文件。
 */

import { useEffect, useId, useState } from "react"
import { X } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { cn } from "@/shared/utils/cn"
import { LESSON2_KNOWLEDGE } from "@/modules/module-2-ai-comic/lessons/lesson-2/copy"

const PANEL_WIDTH = "min(100% - 2rem, 380px)"

export function Lesson2KnowledgePanel() {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const closeLabel = "收起怎样写特征"

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open])

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? closeLabel : "打开怎样写特征"}
        onClick={() => setOpen(current => !current)}
        className={cn(
          "fixed z-[22] flex w-8 items-center justify-center border bg-background shadow-md transition-[right,background-color] duration-300 hover:bg-accent",
          "right-0 top-[calc(var(--module2-sticky-stack-height,4rem)+var(--module2-lesson-chrome-height,5rem)+1.5rem)] h-36 rounded-l-md border-r-0",
        )}
        style={open ? { right: PANEL_WIDTH } : undefined}
      >
        <span className="text-[11px] font-medium leading-none [writing-mode:vertical-rl]">怎样写特征</span>
      </button>
      <div
        className={cn(
          "fixed bottom-0 right-0 z-[21] overflow-hidden",
          "top-[calc(var(--module2-sticky-stack-height,4rem)+var(--module2-lesson-chrome-height,5rem))]",
          open ? "" : "pointer-events-none",
        )}
        style={{ width: PANEL_WIDTH }}
      >
        <aside
          id={panelId}
          role="complementary"
          aria-label="怎样写特征"
          aria-hidden={open ? undefined : true}
          inert={open ? undefined : true}
          className={cn(
            "flex h-full min-w-0 flex-col border-l bg-background shadow-xl transition-transform duration-300",
            open ? "translate-x-0" : "translate-x-full",
          )}
        >
          <div className="flex items-center justify-between gap-3 border-b px-4 py-2.5">
            <h2 className="text-sm font-semibold">怎样写特征</h2>
            <Button type="button" size="sm" variant="ghost" className="h-8 w-8 shrink-0 p-0" onClick={() => setOpen(false)} aria-label={closeLabel}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
            {LESSON2_KNOWLEDGE.map(item => (
              <p key={item} className="text-sm leading-relaxed">{item}</p>
            ))}
          </div>
        </aside>
      </div>
    </>
  )
}
