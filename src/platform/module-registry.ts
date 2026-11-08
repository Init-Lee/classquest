/**
 * 文件说明：ClassQuest 平台模块注册表。
 * 职责：统一声明门户首页展示的模块入口和平台级模块元数据。
 * 更新触发：新增课程模块、调整模块入口路径或改变模块上线状态时，需要同步更新本文件。
 */

import type { PlatformModuleEntry } from "./types"

export const MODULE_REGISTRY: PlatformModuleEntry[] = [
  {
    id: "module-1",
    slug: "ai-story",
    title: "未来来信",
    subtitle: "课时 1、课时 2 已开放：从主题推进到写作风格与人物弧光。",
    route: "/module/1",
    status: "active",
    grade: "七年级 · 模块一",
  },
  {
    id: "module-2",
    slug: "ai-comic",
    title: "AI 四格漫画",
    subtitle: "图像生成：把模块一的小说改编成四格漫画。课时 1 和课时 2 已开放，课时 3—6 后续开放。",
    route: "/module/2",
    status: "active",
    grade: "七年级 · 模块二",
  },
  {
    id: "module-3",
    slug: "ai-science-station",
    title: "AI 科学传播站",
    subtitle: "已完成 6 个课时，保留本地优先学习进度、跨角色文件与阶段快照。",
    route: "/module/3",
    status: "active",
    grade: "七年级 · 模块三",
  },
  {
    id: "module-4",
    slug: "ai-info-detective",
    title: "AI 信息辨识员",
    subtitle: "课时 1—6 已开放；含本地优先进度、继续学习包、公共挑战与教师控制台。",
    route: "/module/4",
    status: "active",
    grade: "七年级 · 模块四",
  },
]
