/**
 * 文件说明：模块 2 顶部课时进度状态计算器。
 * 职责：以注册表、档案、教师模式和当前路由纯计算六课时的状态、状态文字、目标路径与可点击性，供顶部进度和测试复用。
 * 更新触发：模块 2 课时开放范围、访问规则、状态文字或顶部入口策略变化时，需要同步更新本文件。
 */

import {
  canAccessModule2Lesson,
  isModule2LessonAvailable,
  MODULE2_LESSON_REGISTRY,
} from "@/modules/module-2-ai-comic/app/lesson-registry"
import type { Lesson6Navigation } from "@/modules/module-2-ai-comic/domains/portfolio/lesson6-navigation"
import type { Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"

/** upcoming = 本站尚未开放（显示「待开发」，与课卡一致）；locked = 已开放但尚未通过前置核对。 */
export type Module2TopLessonStatus = "completed" | "current" | "available" | "locked" | "upcoming"

export interface Module2TopProgressItem {
  id: number
  title: string
  subtitle: string
  status: Module2TopLessonStatus
  /** 颜色之外的文字区分，供 title 与读屏使用。 */
  statusLabel: string
  target: string | null
  clickable: boolean
}

const STATUS_LABELS: Record<Module2TopLessonStatus, string> = {
  completed: "已完成",
  current: "当前课时",
  available: "可进入",
  locked: "未解锁",
  upcoming: "待开发",
}

export function buildModule2TopProgressItems(
  portfolio: Module2Portfolio | null,
  currentLessonId: number,
  isTeacherMode = false,
  lesson6Nav?: Lesson6Navigation,
): Module2TopProgressItem[] {
  // 学生进入第六课后只展示前课进度，避免从排版、试读或定稿页跳回去改图。
  const inStudentComic = currentLessonId === 6 && !isTeacherMode && lesson6Nav?.canEnter
  return MODULE2_LESSON_REGISTRY.map((lesson) => {
    const sixth = lesson.id === 6 && !isTeacherMode ? lesson6Nav : undefined
    const accessible = canAccessModule2Lesson(portfolio, lesson.id, isTeacherMode, sixth)
    const progressOnly = inStudentComic && lesson.id < 6
    const clickable = accessible && !progressOnly
    const completed = accessible && lesson.isComplete(portfolio, sixth)
    const current = accessible && lesson.id === currentLessonId
    const status: Module2TopLessonStatus = !isModule2LessonAvailable(lesson.id)
      ? "upcoming"
      : completed
        ? "completed"
        : current
          ? "current"
          : accessible
            ? "available"
            : "locked"

    return {
      id: lesson.id,
      title: lesson.title,
      subtitle: lesson.subtitle,
      status,
      statusLabel: progressOnly && status === "available" ? "待完成" : sixth && !accessible ? sixth.previewLabel : STATUS_LABELS[status],
      target: clickable ? (sixth?.path ?? lesson.path) : null,
      clickable,
    }
  })
}
