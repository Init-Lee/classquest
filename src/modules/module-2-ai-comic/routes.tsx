/**
 * 文件说明：模块 2 内部路由表。
 * 职责：分发模块首页、课时 1 和课时 2；开发环境额外注册图片资产开发测试页 /module/2/dev/assets；未开放课时（课时 3—6）与未知地址一律安全带回模块首页。
 * 更新触发：模块 2 新增开放课时、开放“我的漫画”、开发测试页或模块内部路径变化时，需要同步更新本文件。
 */

import { lazy, Suspense } from "react"
import { Navigate, Route, Routes } from "react-router-dom"

const Module2HomePage = lazy(() => import("./pages/Module2HomePage"))
const Module2Lesson1Routes = lazy(() => import("./lessons/lesson-1/routes"))
const Module2Lesson2Routes = lazy(() => import("./lessons/lesson-2/routes"))
/** 只在开发环境创建懒加载入口；生产构建中 import.meta.env.DEV 为 false，整段被移除，产物不含该页。 */
const Module2AssetsDevPage = import.meta.env.DEV ? lazy(() => import("./pages/dev/Module2AssetsDevPage")) : null

export default function Module2Routes() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-sm text-muted-foreground">加载中...</div>}>
      <Routes>
        <Route index element={<Module2HomePage />} />
        <Route path="lesson/1/*" element={<Module2Lesson1Routes />} />
        <Route path="lesson/2/*" element={<Module2Lesson2Routes />} />
        {Module2AssetsDevPage && <Route path="dev/assets" element={<Module2AssetsDevPage />} />}
        {/* 课时 3—6 尚未开放，/module/2/comic 尚未开放：直连均回首页 */}
        <Route path="*" element={<Navigate to="/module/2" replace />} />
      </Routes>
    </Suspense>
  )
}
