/**
 * 文件说明：模块 2 内部路由表。
 * 职责：分发模块首页与已开放的课时 1—5；开发环境额外按 import.meta.env.DEV 条件懒加载注册图片资产开发测试页 /module/2/dev/assets；未开放的课时 6、尚未开放的 /module/2/comic 及未知地址一律安全重定向回模块首页。
 * 更新触发：模块 2 新增开放课时、开放“我的漫画”、调整开发测试页或变更模块内部路径时，需要同步更新本文件。
 */

import { lazy, Suspense } from "react"
import { Navigate, Route, Routes } from "react-router-dom"

const Module2HomePage = lazy(() => import("./pages/Module2HomePage"))
const Module2Lesson1Routes = lazy(() => import("./lessons/lesson-1/routes"))
const Module2Lesson2Routes = lazy(() => import("./lessons/lesson-2/routes"))
const Module2Lesson3Routes = lazy(() => import("./lessons/lesson-3/routes"))
const Module2Lesson4Routes = lazy(() => import("./lessons/lesson-4/routes"))
const Module2Lesson5Routes = lazy(() => import("./lessons/lesson-5/routes"))
/** 只在开发环境创建懒加载入口；生产构建中 import.meta.env.DEV 为 false，整段被移除，产物不含该页。 */
const Module2AssetsDevPage = import.meta.env.DEV ? lazy(() => import("./pages/dev/Module2AssetsDevPage")) : null

export default function Module2Routes() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-sm text-muted-foreground">加载中...</div>}>
      <Routes>
        <Route index element={<Module2HomePage />} />
        <Route path="lesson/1/*" element={<Module2Lesson1Routes />} />
        <Route path="lesson/2/*" element={<Module2Lesson2Routes />} />
        <Route path="lesson/3/*" element={<Module2Lesson3Routes />} />
        <Route path="lesson/4/*" element={<Module2Lesson4Routes />} />
        <Route path="lesson/5/*" element={<Module2Lesson5Routes />} />
        {Module2AssetsDevPage && <Route path="dev/assets" element={<Module2AssetsDevPage />} />}
        {/* 课时 6 与 /module/2/comic 尚未开放：直连均回首页 */}
        <Route path="*" element={<Navigate to="/module/2" replace />} />
      </Routes>
    </Suspense>
  )
}
