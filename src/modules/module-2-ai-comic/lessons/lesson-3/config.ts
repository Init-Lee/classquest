/**
 * 文件说明：模块 2 课时 3「画出“起”和“承”」的静态关卡配置与单格元数据。
 * 职责：统一声明课时 3 的编号、标题、副标题、40 分钟分配（5 + 14 + 14 + 7）与按格子全流程闭环切分的四关元数据，供路由、关卡切换条、门禁守卫与单格工作台共用。
 * 更新触发：当课时 3 的关卡数量、名称、预计用时、路径片段或单格工作台文案元数据调整时，需要同步更新本文件与 lesson3-page.regression.test.ts。
 */

import type { Lesson3PanelSlot, Module2Lesson3StepId } from "@/modules/module-2-ai-comic/domains/portfolio/types"

export const MODULE2_LESSON3_CONFIG = {
  id: 3,
  title: "画出“起”和“承”",
  subtitle: "先走完第 1 格“起”的描述、生图与选图，再对照“起”走完第 2 格“承”，最后并排检查前后衔接",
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
  { id: 2, path: "step/2", title: "画出第 1 格“起”", minutes: 14 },
  { id: 3, path: "step/3", title: "画出第 2 格“承”", minutes: 14 },
  { id: 4, path: "step/4", title: "检查前后衔接", minutes: 7 },
] as const

export interface Lesson3SlotWorkshopMeta {
  slot: Lesson3PanelSlot
  stepId: 2 | 3
  nextStepId: 3 | 4
  shortLabel: "起" | "承"
  orderLabel: string
  stepTitle: string
  stepLead: string
  roleHint: string
  continueLabel: string
}

export const MODULE2_LESSON3_PANEL_META: Readonly<Record<Lesson3PanelSlot, Lesson3SlotWorkshopMeta>> = {
  opening: {
    slot: "opening",
    stepId: 2,
    nextStepId: 3,
    shortLabel: "起",
    orderLabel: "第 1 格 · 起",
    stepTitle: "画出第 1 格“起”",
    stepLead: "专注走完“起”的全流程：先把第 1 格补成看得见的单一瞬间并整理提示词，再到外部工具生成、逐张核对记录，最后选定第 1 格画面。约 14 分钟。",
    roleHint: "交代故事开头的处境或困扰",
    continueLabel: "“起”已选定，进入下一关画“承”",
  },
  development: {
    slot: "development",
    stepId: 3,
    nextStepId: 4,
    shortLabel: "承",
    orderLabel: "第 2 格 · 承",
    stepTitle: "画出第 2 格“承”",
    stepLead: "对照已选定的第 1 格“起”真图，写清“承”增加了什么新情况、稳住同一主角外观，生成核对后选定第 2 格画面。约 14 分钟。",
    roleHint: "承接上一格，增加新情况或新线索",
    continueLabel: "“承”已选定，进入下一关检查衔接",
  },
}
