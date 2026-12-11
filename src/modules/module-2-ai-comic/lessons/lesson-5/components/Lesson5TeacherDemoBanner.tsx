/**
 * 文件说明：模块 2 课时 5 教师讲解条。
 * 职责：在教师模式下说明当前演示只留在页面内存，并在清单读失败时列出缺什么、允许重试。不提供写入学生档案的按钮。
 * 更新触发：讲解条要说明的三组对照、重试方式或「不写入学生档案」的说法变化时，需要同步更新本文件。
 */

import { AlertTriangle, GraduationCap, Loader2, RefreshCw } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { useLesson5TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-5/lesson5-teacher-context"

export function Lesson5TeacherDemoBanner() {
  const { isTeacherMode } = useModule2State()
  const {
    bundleStatus,
    bundleError,
    bundleMissingAssets,
    retryCatalog,
  } = useLesson5TeacherSample()

  if (!isTeacherMode) return null

  return (
    <section
      aria-label="教师讲解模式说明"
      className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 shadow-sm"
    >
      <div className="flex items-start gap-2.5">
        <GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" />
        <div className="min-w-0 space-y-1">
          <p className="font-semibold">教师讲解模式 · 课时 5 演示</p>
          <p className="text-xs leading-relaxed text-amber-900/95">
            五关都可以点开。上面先看问题和图，讲解依据要再点开。灯这组可以把示例放回教学四格，也可以试改后保留正式的转。岸是视线，信是投信。这些操作只留在当前页面内存，不会写入学生档案。
          </p>
          {bundleStatus === "loading" && (
            <p role="status" className="flex items-center gap-1.5 text-xs">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              正在读取三组对照的清单……
            </p>
          )}
          {bundleStatus === "ready" && (
            <p className="text-xs text-amber-900">清单已读到。图片会等你打开某一组再加载。</p>
          )}
        </div>
      </div>
      {bundleStatus === "error" && (
        <div role="alert" className="mt-3 space-y-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-950">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">{bundleError || "教学对照暂时读不到。"}</p>
                {bundleMissingAssets.length > 0 && (
                  <ul className="mt-1 list-disc pl-5">
                    {bundleMissingAssets.map(item => <li key={item} className="break-all">{item}</li>)}
                  </ul>
                )}
              </div>
            </div>
            <Button type="button" size="sm" variant="outline" className="h-8 gap-1 border-red-400 bg-white text-xs text-red-900" onClick={() => void retryCatalog()}>
              <RefreshCw className="h-3.5 w-3.5" />
              重试加载
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
