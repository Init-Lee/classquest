/**
 * 文件说明：模块 2 课时 3 四格共同设定摘要与紧凑速览卡片。
 * 职责：只读展示学生在课时 2 确认的角色称呼、稳定外观特征、配角区分说明、视觉方向词和整体配色色卡（色块 + 名称 + HEX），供第 1 关右栏完整核对及第 2 关右侧紧凑速览共用，不把课时 2 的编辑表单带入本课。
 * 更新触发：当共同设定展示字段、色卡渲染样式或紧凑模式版式调整时，需要同步更新本文件。
 */

import { Badge } from "@/shared/ui/badge"
import { canonicalizeModule2Hex } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { LESSON2_KEEP, LESSON2_VARY } from "@/modules/module-2-ai-comic/lessons/lesson-2/copy"
import type { Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"

export function Lesson3SharedSettingsCard({
  portfolio,
  compact = false,
}: {
  portfolio: Module2Portfolio
  compact?: boolean
}) {
  const lesson2 = portfolio.lesson2
  if (!lesson2) {
    return (
      <section className="rounded-xl border bg-muted/25 p-4 text-sm text-muted-foreground">
        尚未读取到课时 2 的四格共同设定。教师演示模式下将在载入讲解样例后展示角色与配色设定。
      </section>
    )
  }

  const traits = lesson2.character.traits.map(item => item.trim()).filter(Boolean)
  const words = lesson2.appearance.words.map(item => item.trim()).filter(Boolean)
  const colors = lesson2.appearance.palette
    .map((color) => {
      const hex = canonicalizeModule2Hex(color.hex)
      return hex ? { hex, label: color.label.trim() } : null
    })
    .filter((item): item is { hex: string; label: string } => item !== null)

  return (
    <section
      aria-label="四格共同设定摘要"
      className="min-w-0 space-y-3 rounded-xl border bg-card p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">四格共同设定摘要</h2>
        <span className="text-xs text-muted-foreground">只读 · 来自课时 2</span>
      </div>

      <div className="rounded-lg border bg-sky-50/70 p-3 dark:bg-sky-950/30">
        <p className="text-xs font-medium text-muted-foreground">主要角色与稳定外观特征</p>
        <p className="mt-1 break-words text-sm font-semibold">
          {lesson2.character.label.trim() || "尚未填写角色称呼"}
        </p>
        {traits.length > 0 ? (
          <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs sm:text-sm">
            {traits.map(trait => (
              <li key={trait} className="break-words">{trait}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-xs text-muted-foreground">尚未填写外观特征</p>
        )}
        {lesson2.character.supportingNote.trim() !== "" && (
          <p className="mt-2 break-words text-xs text-muted-foreground">
            <span className="font-medium text-foreground">配角区分：</span>
            {lesson2.character.supportingNote}
          </p>
        )}
      </div>

      <div className="rounded-lg border bg-amber-50/70 p-3 dark:bg-amber-950/30">
        <p className="text-xs font-medium text-muted-foreground">视觉方向词与整体配色方向</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {words.length > 0 ? (
            words.map(word => (
              <Badge key={word} variant="secondary" className="text-xs">
                {word}
              </Badge>
            ))
          ) : (
            <span className="text-xs text-muted-foreground">尚未选择视觉词</span>
          )}
        </div>
        {colors.length > 0 && (
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {colors.map(color => (
              <li
                key={color.hex}
                className="inline-flex max-w-full items-center gap-1.5 rounded-md border bg-background px-2 py-1 text-xs"
              >
                <span
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 rounded border"
                  style={{ backgroundColor: color.hex }}
                />
                <span className="break-words font-medium">{color.label || color.hex}</span>
                {color.label && <span className="text-muted-foreground">{color.hex}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>

      {!compact && (
        <div className="grid grid-cols-1 gap-2 text-xs text-muted-foreground sm:grid-cols-2">
          <div className="rounded-md border bg-muted/20 px-2.5 py-2">
            <span className="font-medium text-foreground">共同保持：</span>
            {LESSON2_KEEP.join("、")}
          </div>
          <div className="rounded-md border bg-muted/20 px-2.5 py-2">
            <span className="font-medium text-foreground">本课可变：</span>
            {LESSON2_VARY.join("、")}
          </div>
        </div>
      )}
    </section>
  )
}
