/**
 * 文件说明：模块 2 内部路由表。
 * 职责：分发模块首页和六课时。教师使用独立示例，「我的漫画」只供学生查看。图片资产测试页只在开发环境注册。
 * 更新触发：模块 2 调整课时、作品页或开发测试页或变更模块内部路径时，需要同步更新本文件。
 */

import { lazy, Suspense } from "react"
import { Navigate, Route, Routes } from "react-router-dom"
import { useModule2State } from "./app/providers/Module2Provider"

const Module2HomePage = lazy(() => import("./pages/Module2HomePage"))
const Module2Lesson1Routes = lazy(() => import("./lessons/lesson-1/routes"))
const Module2Lesson2Routes = lazy(() => import("./lessons/lesson-2/routes"))
const Module2Lesson3Routes = lazy(() => import("./lessons/lesson-3/routes"))
const Module2Lesson4Routes = lazy(() => import("./lessons/lesson-4/routes"))
const Module2Lesson5Routes = lazy(() => import("./lessons/lesson-5/routes"))
/** 只在开发环境创建懒加载入口；生产构建中 import.meta.env.DEV 为 false，整段被移除，产物不含该页。 */
const Module2AssetsDevPage = import.meta.env.DEV ? lazy(() => import("./pages/dev/Module2AssetsDevPage")) : null
const Lesson6TeacherMemory = lazy(() => import("./lessons/lesson-6/lesson6-teacher-context"))
const Lesson6TeacherPreview = lazy(() => import("./lessons/lesson-6/Lesson6TeacherPreview"))
const Lesson6StudentPreview = lazy(() => import("./lessons/lesson-6/Lesson6StudentPreview"))

export default function Module2Routes() {
  const { isTeacherMode, portfolio } = useModule2State()
  const Lesson6 = isTeacherMode ? Lesson6TeacherPreview : Lesson6StudentPreview
  const pages = (
    <Routes>
      <Route index element={<Module2HomePage />} />
      <Route path="lesson/1/*" element={<Module2Lesson1Routes />} />
      <Route path="lesson/2/*" element={<Module2Lesson2Routes />} />
      <Route path="lesson/3/*" element={<Module2Lesson3Routes />} />
      <Route path="lesson/4/*" element={<Module2Lesson4Routes />} />
      <Route path="lesson/5/*" element={<Module2Lesson5Routes />} />
      {Module2AssetsDevPage && <Route path="dev/assets" element={<Module2AssetsDevPage />} />}
      <Route path="lesson/6" element={<Lesson6 />} />
      <Route path="lesson/6/step/:step" element={<Lesson6 />} />
      {!isTeacherMode && <Route path="comic" element={<Lesson6StudentPreview />} />}
      <Route path="*" element={<Navigate to="/module/2" replace />} />
    </Routes>
  )
  return (
    <Suspense key={isTeacherMode ? "teacher" : "student"} fallback={<div className="py-20 text-center text-sm text-muted-foreground">加载中...</div>}>
      {isTeacherMode
        ? <Lesson6TeacherMemory key={portfolio?.id}>{pages}</Lesson6TeacherMemory>
        : pages}
    </Suspense>
  )
}
