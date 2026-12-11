/**
 * 文件说明：模块 2 课时 5「让漫画更清楚」的关卡与四格展示配置。
 * 职责：集中声明五关标题、路径和四格网格，供路由、进度条和各关页面复用。
 * 更新触发：关卡名称、时间、四格响应式网格变化时，需要同步更新本文件、routes.tsx 与页面回归测试。
 */

import type { FourPart, Module2Lesson5StepId } from "@/modules/module-2-ai-comic/domains/portfolio/types"

export const MODULE2_LESSON5_CONFIG = {
  id: 5,
  title: "让漫画更清楚",
  subtitle: "找出一处容易看错的画面，改一个条件，再决定哪一版放回四格",
  totalSteps: 5,
  totalMinutes: 40,
} as const

export const MODULE2_LESSON5_STEPS: readonly {
  id: Module2Lesson5StepId
  path: `step/${Module2Lesson5StepId}`
  title: string
  minutes: number
}[] = [
  { id: 1, path: "step/1", title: "找出容易看错的地方", minutes: 6 },
  { id: 2, path: "step/2", title: "想好这次怎么改", minutes: 8 },
  { id: 3, path: "step/3", title: "试画一次，带回新图", minutes: 10 },
  { id: 4, path: "step/4", title: "比较两版，选一张", minutes: 8 },
  { id: 5, path: "step/5", title: "放回四格，再读一次", minutes: 8 },
] as const

/** 四格总览与课时 4 相同：窄屏单列，中屏两列，宽屏一行。 */
export const LESSON5_FOUR_GRID_CLASS = "grid min-w-0 grid-cols-1 gap-3.5 min-[480px]:grid-cols-2 xl:grid-cols-4"

/** 同格对比：窄屏上下排列，仍保留修改前 / 这次尝试。 */
export const LESSON5_COMPARE_GRID_CLASS = "grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2"

export const LESSON5_PANEL_META: Record<FourPart, {
  order: 1 | 2 | 3 | 4
  shortLabel: "起" | "承" | "转" | "合"
  label: string
}> = {
  opening: { order: 1, shortLabel: "起", label: "第 1 格 · 起" },
  development: { order: 2, shortLabel: "承", label: "第 2 格 · 承" },
  turn: { order: 3, shortLabel: "转", label: "第 3 格 · 转" },
  ending: { order: 4, shortLabel: "合", label: "第 4 格 · 合" },
}

export const LESSON5_NEIGHBOR_SLOT: Record<FourPart, FourPart> = {
  opening: "development",
  development: "opening",
  turn: "ending",
  ending: "turn",
}
