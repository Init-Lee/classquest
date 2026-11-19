/**
 * 文件说明：模块 2 课时 3 教师讲解模式演示横幅与完整样例控制条。
 * 职责：在教师讲解模式下清晰说明当前为独立内存演示状态，一切操作绝不写入学生本机 IndexedDB 或学习包；提供一键「载入本课完整讲解样例」「重新载入讲解样例」与「清空回空白演示」按钮，明确标注主角“林禾”及外观特征属于教学改编补充而非原文明写；当清单或任一核心图片素材 404 / 解码失败时，明确列出具体缺少的教学素材名称并提供「重试加载」按钮，绝不报假就绪。
 * 更新触发：当课时 3 教师样例载入交互、清空重置行为、教学改编说明或素材缺失告警文案调整时，需要同步更新本文件与 `lesson3-teacher-sample.regression.test.ts`。
 */

import { AlertTriangle, CheckCircle2, GraduationCap, Loader2, RefreshCw, RotateCcw, Sparkles } from "lucide-react"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { useLesson3TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-teacher-sample-context"

export function Lesson3TeacherDemoBanner({
  extraSlot,
}: {
  extraSlot?: React.ReactNode
}) {
  const { isTeacherMode, portfolio } = useModule2State()
  const {
    bundle,
    bundleStatus,
    bundleError,
    bundleMissingAssets,
    sampleLoading,
    sampleNotice,
    sampleActionError,
    sampleMissingAssets,
    loadCompleteSample,
    clearToBlankDemo,
    retryLoadBundle,
  } = useLesson3TeacherSample()

  if (!isTeacherMode) return null

  const hasLoadedSample = portfolio?.sourceSnapshot?.isTeachingSample === true && portfolio.lesson3 !== null
  const activeError = sampleActionError ?? (bundleStatus === "error" ? bundleError : null)
  const missingList = sampleMissingAssets.length > 0 ? sampleMissingAssets : bundleMissingAssets

  const handleRetry = () => {
    if (sampleActionError) {
      void loadCompleteSample()
      return
    }
    void retryLoadBundle()
  }

  return (
    <section
      aria-label="教师讲解模式说明"
      className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" />
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold text-amber-950">
                教师讲解模式 · 课时 3 演示视图
              </p>
              {hasLoadedSample && !activeError && (
                <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
                  <CheckCircle2 className="h-3 w-3" />
                  《关灯这件事》样例已载入内存
                </Badge>
              )}
            </div>

            <p className="break-words text-xs leading-relaxed text-amber-900/95">
              {hasLoadedSample
                ? "当前展示《关灯这件事》完整讲解样例（含角色参考图、正式“起”“承”、课堂示范模板与衔接说明），仅保存在当前页面内存中，退出即释放，绝不写入学生本机档案。"
                : "当前为内存空白演示表单，可自由切换第 1—4 关浏览，也可一键载入《关灯这件事》完整讲解样例；所有演示操作均不会写入学生本机档案。"}
            </p>

            {hasLoadedSample && (
              <p className="break-words text-xs leading-relaxed text-amber-800">
                教学改编说明：{bundle?.demo.adaptationNote ?? "原作第一人称主人公未命名，“林禾”及短黑发、深蓝拉链外套等外观特征属于漫画教学改编设定，不是原文明写；课堂对照图是构造示例，不计入学生多轮迭代次数。"}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!hasLoadedSample ? (
            <Button
              type="button"
              size="sm"
              disabled={sampleLoading}
              onClick={() => void loadCompleteSample()}
              className="h-auto gap-1.5 whitespace-normal py-1.5 text-xs"
            >
              {sampleLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  正在读取样例…
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  载入本课完整讲解样例
                </>
              )}
            </Button>
          ) : (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={sampleLoading}
                onClick={() => void loadCompleteSample()}
                className="h-8 gap-1.5 border-amber-500 bg-white text-xs text-amber-950 hover:bg-amber-100"
              >
                {sampleLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    正在重载…
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" />
                    重新载入讲解样例
                  </>
                )}
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={sampleLoading}
                onClick={clearToBlankDemo}
                className="h-8 gap-1.5 border-amber-500 bg-white text-xs text-amber-950 hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                清空回空白演示
              </Button>
            </>
          )}
        </div>
      </div>

      {sampleNotice && !activeError && (
        <p role="status" className="mt-2.5 rounded-lg border border-emerald-300 bg-emerald-50/90 px-3 py-2 text-xs font-medium text-emerald-950">
          {sampleNotice}
        </p>
      )}

      {activeError && (
        <div
          role="alert"
          className="mt-3 space-y-2 rounded-lg border border-red-300 bg-red-50/95 p-3 text-xs text-red-950"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              <div className="min-w-0 space-y-1">
                <p className="break-words font-semibold">{activeError}</p>
                {missingList.length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-5">
                    {missingList.map(item => (
                      <li key={item} className="break-all">缺少或无法读取教学素材：{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={sampleLoading || bundleStatus === "loading"}
              onClick={handleRetry}
              className="h-8 shrink-0 gap-1.5 border-red-400 bg-white text-xs text-red-900 hover:bg-red-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              重试加载
            </Button>
          </div>
        </div>
      )}

      {extraSlot && <div className="mt-3 border-t border-amber-200 pt-3">{extraSlot}</div>}
    </section>
  )
}
