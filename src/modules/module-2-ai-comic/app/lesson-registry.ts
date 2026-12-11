/**
 * 文件说明：模块 2 六课时注册表与课时级访问判定纯函数。
 * 职责：统一声明模块 2 六个课时的标题、产出简介、入口路径、开放状态（当前开放课时 1—5，课时 6 与 /module/2/comic 保持锁定）以及按真实门禁重算的完成判定函数，严格区分“本站已开放”与“前课已完成 / 已开始续学”两类条件。
 * 更新触发：当课时标题、开放范围（如后续开放课时 5—6 或“我的漫画”）、完成判定口径或教师讲解模式放行规则变化时，需要同步更新本文件与 module2.regression.test.ts。
 */

import type { Module2LessonId, Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { computeModule2Lesson1Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
import { canResumeModule2Lesson2, computeModule2Lesson2Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { canResumeModule2Lesson3, computeModule2Lesson3Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import { canResumeModule2Lesson4, computeModule2Lesson4Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import { canResumeModule2Lesson5, computeModule2Lesson5Completed } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"

export interface Module2LessonEntry {
  id: Module2LessonId
  title: string
  subtitle: string
  path: string
  available: boolean
  isComplete: (portfolio: Module2Portfolio | null) => boolean
}

/** 课时六尚未开放，开放前完成判定恒为 false。 */
const notYetTracked = () => false

export const MODULE2_LESSON_REGISTRY: Module2LessonEntry[] = [
  { id: 1, title: "小说怎样变成漫画", subtitle: "接入我的小说，写出四句画面，选定 2—3 个视觉词与理由", path: "/module/2/lesson/1/step/1", available: true, isComplete: p => computeModule2Lesson1Gates(p).completed },
  { id: 2, title: "让角色与风格稳定下来", subtitle: "确定 3—5 个外观特征，制作角色参考图与四格共同设定", path: "/module/2/lesson/2", available: true, isComplete: p => computeModule2Lesson2Gates(p).completed },
  { id: 3, title: "画出“起”和“承”", subtitle: "完成前两格的画面描述、提示词与可用图片", path: "/module/2/lesson/3", available: true, isComplete: p => computeModule2Lesson3Gates(p).completed },
  { id: 4, title: "画出“转”和“合”", subtitle: "完成四格初版并连读检查", path: "/module/2/lesson/4", available: true, isComplete: p => computeModule2Lesson4Gates(p).completed },
  { id: 5, title: "让漫画更清楚", subtitle: "围绕具体问题有依据地修改，比较修改前后", path: "/module/2/lesson/5/step/1", available: true, isComplete: p => computeModule2Lesson5Completed(p) },
  { id: 6, title: "完成我的漫画", subtitle: "排版文字、写作品说明、读者检视后确认定稿", path: "/module/2/lesson/6/step/1", available: false, isComplete: notYetTracked },
]

export function getModule2LessonEntry(lessonId: number): Module2LessonEntry | undefined {
  return MODULE2_LESSON_REGISTRY.find(lesson => lesson.id === lessonId)
}

/** 条件一：课时是否已在本站开放（与学生进度无关）。 */
export function isModule2LessonAvailable(lessonId: number): boolean {
  return Boolean(getModule2LessonEntry(lessonId)?.available)
}

/** 条件二：前一课是否已完成。课时一没有前置课，视为满足；不要求先登记身份。 */
export function isModule2PreviousLessonComplete(
  portfolio: Module2Portfolio | null,
  lessonId: number,
): boolean {
  if (lessonId === 1) return true
  const previous = getModule2LessonEntry(lessonId - 1)
  return Boolean(previous?.isComplete(portfolio))
}

/** 访问规则：必须已开放；教师讲解模式可越过“前一课已完成”，但不能进入未开放课时；已开始的课时 2、3、4、5 允许回来续学与复核。 */
export function canAccessModule2Lesson(
  portfolio: Module2Portfolio | null,
  lessonId: number,
  isTeacherMode = false,
): boolean {
  if (!isModule2LessonAvailable(lessonId)) return false
  if (isTeacherMode) return true
  if (lessonId === 2 && canResumeModule2Lesson2(portfolio)) return true
  if (lessonId === 3 && canResumeModule2Lesson3(portfolio)) return true
  if (lessonId === 4 && canResumeModule2Lesson4(portfolio)) return true
  if (lessonId === 5 && canResumeModule2Lesson5(portfolio)) return true
  return isModule2PreviousLessonComplete(portfolio, lessonId)
}
