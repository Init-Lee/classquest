/**
 * 文件说明：模块 2 课时 3 右侧滑出知识折叠栏。
 * 职责：默认折叠收起，不占主视野；点开后展示“单一瞬间”“关键物可见”“整体配色与分场景光线”“文字留第 6 课排版”四条紧凑锦囊，支持 Esc 键关闭，开合状态仅存于本地组件内存，不写入学习档案。
 * 更新触发：当课时 3 知识折叠栏文案、滑出抽屉尺寸或默认折叠策略调整时，需要同步更新本文件。
 */

import { useEffect, useId, useState } from "react"
import { X } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { cn } from "@/shared/utils/cn"
import { LESSON3_KNOWLEDGE_ITEMS } from "@/modules/module-2-ai-comic/lessons/lesson-3/copy"

const PANEL_WIDTH = "min(100% - 2rem, 380px)"

export function Lesson3KnowledgePanel() {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const closeLabel = "收起画画锦囊"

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
        aria-label={open ? closeLabel : "打开画画锦囊"}
        onClick={() => setOpen(current => !current)}
        className={cn(
          "fixed z-[22] flex w-8 items-center justify-center border bg-background shadow-md transition-[right,background-color] duration-300 hover:bg-accent",
          "right-0 top-[calc(var(--module2-sticky-stack-height,4rem)+var(--module2-lesson-chrome-height,5rem)+1.5rem)] h-36 rounded-l-md border-r-0",
        )}
        style={open ? { right: PANEL_WIDTH } : undefined}
      >
        <span className="text-[11px] font-medium leading-none [writing-mode:vertical-rl]">画画锦囊</span>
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
          aria-label="画画锦囊"
          aria-hidden={open ? undefined : true}
          inert={open ? undefined : true}
          className={cn(
            "flex h-full min-w-0 flex-col border-l bg-background shadow-xl transition-transform duration-300",
            open ? "translate-x-0" : "translate-x-full",
          )}
        >
          <div className="flex items-center justify-between gap-3 border-b px-4 py-2.5">
            <h2 className="text-sm font-semibold">画好“起”和“承”的锦囊</h2>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-8 w-8 shrink-0 p-0"
              onClick={() => setOpen(false)}
              aria-label={closeLabel}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
            {LESSON3_KNOWLEDGE_ITEMS.map(item => (
              <section key={item.title} className="rounded-lg border bg-muted/25 p-3">
                <h3 className="text-sm font-semibold">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.body}</p>
              </section>
            ))}
          </div>
        </aside>
      </div>
    </>
  )
}
