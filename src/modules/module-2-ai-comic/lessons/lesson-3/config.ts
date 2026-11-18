/**
 * 文件说明：模块 2 课时 3「画出“起”和“承”」的静态关卡配置。
 * 职责：统一声明课时 3 的编号、标题、副标题、40 分钟分配（5 + 8 + 20 + 7）与四关路径元数据，供路由、关卡切换条与门禁守卫共用。
 * 更新触发：当课时 3 的关卡数量、名称、预计用时、路径片段或教学顺序调整时，需要同步更新本文件。
 */

import type { Lesson3PanelSlot, Module2Lesson3StepId } from "@/modules/module-2-ai-comic/domains/portfolio/types"

export const MODULE2_LESSON3_CONFIG = {
  id: 3,
  title: "画出“起”和“承”",
  subtitle: "沿用前课分镜与共同设定，完善画面描述、核对提示词与参考图记录，选出前两格并检查衔接",
  totalSteps: 4,
  totalMinutes: 40,
} as const

export const MODULE2_LESSON3_STEPS: readonly {
  id: Module2Lesson3StepId
  path: `step/${Module2Lesson3StepId}`
  title: string
  minutes: number
}[] = [
  { id: 1, path: "step/1", title: "明确两格叙事任务", minutes: 5 },
  { id: 2, path: "step/2", title: "完善画面描述", minutes: 8 },
  { id: 3, path: "step/3", title: "生成并选图", minutes: 20 },
  { id: 4, path: "step/4", title: "检查前后衔接", minutes: 7 },
] as const

export const MODULE2_LESSON3_PANEL_TABS: readonly {
  slot: Lesson3PanelSlot
  label: string
  orderLabel: string
  roleHint: string
}[] = [
  {
    slot: "opening",
    label: "起",
    orderLabel: "第 1 格 · 起",
    roleHint: "交代故事开头的处境或困扰",
  },
  {
    slot: "development",
    label: "承",
    orderLabel: "第 2 格 · 承",
    roleHint: "承接上一格，增加新情况或新线索",
  },
] as const
