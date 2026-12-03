/**
 * 文件说明：模块 2 课时 4「画出“转”和“合”」关卡、槽位元信息与响应式网格配置。
 * 职责：集中声明四关标题、预计分钟数、路由路径、单格工作台四子步标签、转/合两格的元信息，以及第 4 关四格同屏总览网格类名，供路由、进度条与各关页面统一复用。
 * 更新触发：当课时 4 关卡数量、名称、时间分配、单格四子步标签或第 4 关四格同屏响应式布局类名变化时，需要同步更新本文件、routes.tsx 与页面回归测试。
 */

import type {
  Lesson4PanelSlot,
  Module2Lesson4StepId,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

export const MODULE2_LESSON4_CONFIG = {
  id: 4,
  title: "画出“转”和“合”",
  subtitle: "先画第 3 格“转”，再画第 4 格“合”，最后把四格连起来做阶段自检 Check 1",
  totalSteps: 4,
  totalMinutes: 40,
} as const

export const MODULE2_LESSON4_STEPS: readonly {
  id: Module2Lesson4StepId
  path: `step/${Module2Lesson4StepId}`
  title: string
  minutes: number
}[] = [
  { id: 1, path: "step/1", title: "明确“转”和“合”的任务", minutes: 5 },
  { id: 2, path: "step/2", title: "画出第 3 格“转”", minutes: 14 },
  { id: 3, path: "step/3", title: "画出第 4 格“合”", minutes: 14 },
  { id: 4, path: "step/4", title: "四格连读与 Check 1", minutes: 7 },
] as const

/** 四格总览：窄屏单列，中屏 2x2 双列，宽屏 1x4 一行四格，配合 min-w-0 杜绝横向硬撑溢出。 */
export const LESSON4_FOUR_GRID_CLASS = "grid min-w-0 grid-cols-1 gap-3.5 min-[480px]:grid-cols-2 xl:grid-cols-4"

export const LESSON4_PANEL_SUBSTEPS = [
  { id: 1, title: "画面与提示词", label: "1. 画面与提示词" },
  { id: 2, title: "外部工具生成", label: "2. 外部工具生成" },
  { id: 3, title: "添加图片并核对", label: "3. 添加图片并核对" },
  { id: 4, title: "选定本格画面", label: "4. 选定本格画面" },
] as const

export const MODULE2_LESSON4_PANEL_META: Record<
  Lesson4PanelSlot,
  {
    stepId: 2 | 3
    nextStepId: 3 | 4
    shortLabel: "转" | "合"
    orderLabel: "第 3 格 · 转" | "第 4 格 · 合"
    roleHint: string
    stepTitle: string
    stepLead: string
    continueLabel: string
  }
> = {
  turn: {
    stepId: 2,
    nextStepId: 3,
    shortLabel: "转",
    orderLabel: "第 3 格 · 转",
    roleHint: "展现改变事情走向的关键动作、发现或决定",
    stepTitle: "画出第 3 格“转”",
    stepLead: "参照前两格已选画面与共同设定，把故事转折定格成一个看得见的瞬间，生成、核对并选定第 3 格。约 14 分钟。",
    continueLabel: "“转”已选定，进入第 3 关画“合”",
  },
  ending: {
    stepId: 3,
    nextStepId: 4,
    shortLabel: "合",
    orderLabel: "第 4 格 · 合",
    roleHint: "回应前文关键事件，呈现看得见的结局变化",
    stepTitle: "画出第 4 格“合”",
    stepLead: "结合刚选定的第 3 格“转”与前两格画面，画出能够收束全篇的第 4 格结局瞬间，生成、核对并选定。约 14 分钟。",
    continueLabel: "“合”已选定，进入第 4 关四格连读",
  },
}
