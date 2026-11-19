/**
 * 文件说明：模块 2 课时 3 右侧滑出知识折叠栏与课堂对照启发抽屉。
 * 职责：默认折叠收起，不占主视野；点开后展示“单一瞬间”“关键物可见”“整体配色与分场景光线”“文字留第 6 课排版”四条紧凑锦囊，并在底部提供默认收起的「看看本关课堂对照示例（不计分）」（学生点开时才惰性加载对应关卡的 C1—C4 中性问题与对照图，不剧透答案、不计分、缺图不阻断学生创作）；支持 Esc 键关闭，开合状态仅存于本地组件内存，不写入学习档案。
 * 更新触发：当课时 3 知识折叠栏文案、旁栏对照按需加载策略、滑出抽屉尺寸或默认折叠策略调整时，需要同步更新本文件。
 */

import { useEffect, useId, useState } from "react"
import { ChevronDown, ChevronUp, X } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { cn } from "@/shared/utils/cn"
import { LESSON3_KNOWLEDGE_ITEMS } from "@/modules/module-2-ai-comic/lessons/lesson-3/copy"
import { Lesson3ComparisonDeck } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ComparisonDeck"
import { useLesson3TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-teacher-sample-context"

const PANEL_WIDTH = "min(100% - 2rem, 420px)"

export function Lesson3KnowledgePanel({
  stepId = 1,
}: {
  stepId?: 1 | 2 | 3 | 4
}) {
  const [open, setOpen] = useState(false)
  const [showComparisons, setShowComparisons] = useState(false)
  const { ensureBundleLoaded } = useLesson3TeacherSample()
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

  const handleToggleComparisons = () => {
    setShowComparisons((prev) => {
      const next = !prev
      if (next) {
        void ensureBundleLoaded()
      }
      return next
    })
  }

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

            <section className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-xs font-semibold text-foreground sm:text-sm">
                    课堂画面对照启发（不计分）
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    按需展开查看本关对应的《关灯这件事》画面对照问题
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-expanded={showComparisons}
                  onClick={handleToggleComparisons}
                  className="h-7 shrink-0 gap-1 bg-background px-2 text-xs"
                >
                  {showComparisons ? (
                    <>
                      收起
                      <ChevronUp className="h-3 w-3" />
                    </>
                  ) : (
                    <>
                      查看
                      <ChevronDown className="h-3 w-3" />
                    </>
                  )}
                </Button>
              </div>

              {showComparisons && (
                <div className="mt-3">
                  <Lesson3ComparisonDeck
                    stepId={stepId}
                    onlyTeacherMode={false}
                    compact
                    className="mb-0"
                  />
                </div>
              )}
            </section>
          </div>
        </aside>
      </div>
    </>
  )
}
