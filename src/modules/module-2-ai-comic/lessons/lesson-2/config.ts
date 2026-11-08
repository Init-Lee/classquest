/**
 * 文件说明：模块 2 课时 2 静态配置。
 * 职责：统一声明「让角色与风格稳定下来」的四关标题与路径。不加第五关。
 * 更新触发：课时 2 关卡数量、名称、路径或教学顺序变化时，需要同步更新本文件。
 */

export const MODULE2_LESSON2_CONFIG = {
  id: 2,
  title: "让角色与风格稳定下来",
  subtitle: "确定看得见的外观特征、配色和一张角色参考图，并确认四格共同设定",
  totalSteps: 4,
} as const

export const MODULE2_LESSON2_STEPS = [
  { id: 1, path: "step/1", title: "确定角色外观" },
  { id: 2, path: "step/2", title: "确定配色与风格" },
  { id: 3, path: "step/3", title: "制作角色参考图" },
  { id: 4, path: "step/4", title: "检查四格共同设定" },
] as const
