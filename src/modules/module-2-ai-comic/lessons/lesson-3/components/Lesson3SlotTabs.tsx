/**
 * 文件说明：模块 2 课时 3 的「起」「承」文件夹页签切换条。
 * 职责：延续课时 2 的醒目文件夹页签交互（支持点击与键盘左右方向键切换），在第 2 关与第 3 关顶部清晰展示“第 1 格·起”和“第 2 格·承”及其当前状态徽章，减少同屏堆叠负担。
 * 更新触发：当课时 3 页签视觉样式、状态徽章配色或无障碍键盘导航逻辑调整时，需要同步更新本文件。
 */

import type { KeyboardEvent } from "react"
import { Badge } from "@/shared/ui/badge"
import { cn } from "@/shared/utils/cn"
import type { Lesson3PanelSlot } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { MODULE2_LESSON3_PANEL_TABS } from "@/modules/module-2-ai-comic/lessons/lesson-3/config"

export interface Lesson3SlotTabBadge {
  text: string
  variant: "default" | "secondary" | "success" | "warning" | "outline"
}

export function Lesson3SlotTabs({
  idPrefix,
  panelElementId,
  activeSlot,
  badges,
  onSelect,
}: {
  idPrefix: string
  panelElementId: string
  activeSlot: Lesson3PanelSlot
  badges: Record<Lesson3PanelSlot, Lesson3SlotTabBadge>
  onSelect: (slot: Lesson3PanelSlot) => void
}) {
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = MODULE2_LESSON3_PANEL_TABS.length - 1
    let nextIndex = index
    if (event.key === "ArrowRight") nextIndex = index === last ? 0 : index + 1
    else if (event.key === "ArrowLeft") nextIndex = index === 0 ? last : index - 1
    else if (event.key === "Home") nextIndex = 0
    else if (event.key === "End") nextIndex = last
    else return

    event.preventDefault()
    const target = MODULE2_LESSON3_PANEL_TABS[nextIndex]
    if (!target) return
    onSelect(target.slot)
    document.getElementById(`${idPrefix}-tab-${target.slot}`)?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label="切换起和承两格"
      className="flex flex-wrap items-end gap-1.5 px-1 sm:px-2"
    >
      {MODULE2_LESSON3_PANEL_TABS.map((tab, index) => {
        const selected = tab.slot === activeSlot
        const badge = badges[tab.slot]
        return (
          <button
            key={tab.slot}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${tab.slot}`}
            aria-selected={selected}
            aria-controls={panelElementId}
            tabIndex={selected ? 0 : -1}
            onClick={() => onSelect(tab.slot)}
            onKeyDown={event => handleKeyDown(event, index)}
            className={cn(
              "flex min-w-0 items-center gap-2 rounded-t-xl border px-4 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "relative z-10 -mb-px border-b-transparent bg-card font-semibold text-foreground shadow-sm"
                : "relative z-0 -mb-px mt-1 bg-muted/50 font-medium text-muted-foreground hover:bg-muted/80 hover:text-foreground",
            )}
          >
            <span className="text-sm sm:text-base">{tab.orderLabel}</span>
            <Badge variant={badge.variant} className="shrink-0 text-[11px]">
              {badge.text}
            </Badge>
          </button>
        )
      })}
    </div>
  )
}
