/**
 * 文件说明：模块 2 课时 4 教师讲解模式演示横幅与完整样例控制条。
 * 职责：1:1 对齐课时 3 `Lesson3TeacherDemoBanner` 的琥珀色横幅样式与按钮位置；在教师讲解模式下清晰说明当前为独立内存演示状态，一切操作绝不写入学生本机 IndexedDB；提供一键「载入本课完整讲解样例」「重新载入讲解样例」与「清空回空白演示」按钮，诚实说明教学改编设定、构造顺序与历史留存边界；当清单或任一核心图片缺失 / 哈希校验失败时，明确列出具体问题素材并提供「重试加载」按钮，绝不静默吞异常。
 * 更新触发：当课时 4 教师样例载入交互、清空重置行为、诚实披露文案或素材缺失告警文案调整时，需要同步更新本文件与 `lesson4-teacher-sample.regression.test.ts`。阶段快照按钮在课时顶栏，不放在本横幅里。
 */

import { AlertTriangle, CheckCircle2, GraduationCap, Loader2, RefreshCw, RotateCcw, Sparkles } from "lucide-react"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { useLesson4TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-4/lesson4-teacher-sample-context"

export function Lesson4TeacherDemoBanner() {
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
  } = useLesson4TeacherSample()

  if (!isTeacherMode) return null

  const storyTitle = bundle?.story.title ?? "关灯这件事"
  const hasLoadedSample = portfolio?.sourceSnapshot?.isTeachingSample === true && portfolio.lesson4 !== null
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
                教师讲解模式 · 课时 4 演示视图
              </p>
              {hasLoadedSample && !activeError && (
                <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
                  <CheckCircle2 className="h-3 w-3" />
                  《{storyTitle}》样例已载入内存
                </Badge>
              )}
            </div>

            <p className="break-words text-xs leading-relaxed text-amber-900/95">
              {hasLoadedSample
                ? `当前展示《${storyTitle}》完整讲解样例（含角色参考图、正式“起”“承”、第 3 格“转”2 版对比与第 4 格“合”1 版免对比示范），仅保存在当前页面内存中，退出即释放，绝不写入学生本机档案。`
                : `当前为内存空白演示表单，可无拦截自由切换第 1—4 关浏览教学对照，也可一键载入《${storyTitle}》完整讲解样例；所有演示操作均不会写入学生本机档案。`}
            </p>

            {hasLoadedSample && (
              <p className="break-words text-xs leading-relaxed text-amber-800">
                教学改编与留存说明：{bundle?.story.notice ?? "教师虚构原作，林禾及其外观是漫画改编设定。"}
                正式转图 turn-clear 先完成，附图是承和林禾参考；“台阶太亮”后来只改了这张转图的台阶。合图 ending-clear 的附图也已留存：同一间卧室的起，以及林禾参考。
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
                      <li key={item} className="break-all">缺少或校验未通过的教学素材：{item}</li>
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
    </section>
  )
}
