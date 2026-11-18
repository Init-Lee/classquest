/**
 * 文件说明：模块 2 课时 3 第 1 关「明确两格叙事任务」页面组件（预计 5 分钟）。
 * 职责：左栏只读展示课时 1 的「起」「承」两格分镜便签、轻量思考提示（无必填问答框）以及可展开切换查看的本人小说原文；右栏展示课时 2 选定的角色参考图（object-contain 等比完整显示 + 点击放大灯箱）与四格共同设定摘要；提供回前课改分镜或改设定的清晰链接；右下主按钮「沿用这两格，进入下一关」写入 contextConfirmation 并等待保存落定后进入第 2 关。
 * 更新触发：当第 1 关版式、思考引导文案、回前课跳转路径或 G1 确认写入逻辑调整时，需要同步更新本文件。
 */

import { useState } from "react"
import { BookOpen, ExternalLink, Lightbulb } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { confirmModule2Lesson3Context } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import type { FourPart } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import {
  LESSON3_ALL_PARTS,
  LESSON3_STEP1_THINKING_PROMPT,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/copy"
import { lesson3Step1BlockReason } from "@/modules/module-2-ai-comic/lessons/lesson-3/guards"
import { useLesson3Assets } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-asset-check"
import {
  Lesson3ContinueButton,
  Lesson3StepHeader,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/components/lesson3-chrome"
import { Lesson3KnowledgePanel } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3KnowledgePanel"
import { Lesson3SharedSettingsCard } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3SharedSettingsCard"
import { Lesson3UpstreamDiffBanner } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3UpstreamDiffBanner"
import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"

export default function Step1NarrativeTask() {
  const { portfolio } = useModule2State()
  const { gateOptions, versionPreviews } = useLesson3Assets()
  const navigate = useNavigate()
  const [novelPart, setNovelPart] = useState<FourPart>("opening")

  if (!portfolio) return null

  const source = portfolio.sourceSnapshot
  const openingSentence = portfolio.storyboard.frames.opening.sceneSentence.trim()
  const developmentSentence = portfolio.storyboard.frames.development.sceneSentence.trim()

  const refVersionId = portfolio.selectedVersions["character-reference"] ?? null
  const refVersion = refVersionId
    ? portfolio.imageVersions.find(v => v.id === refVersionId && v.slot === "character-reference") ?? null
    : null
  const refPreview = refVersion
    ? (versionPreviews[refVersion.id] ?? {
        versionId: refVersion.id,
        status: "loading" as const,
        url: null,
        width: null,
        height: null,
      })
    : {
        versionId: "",
        status: "missing" as const,
        url: null,
        width: null,
        height: null,
      }

  const blockReason = lesson3Step1BlockReason(portfolio, gateOptions)

  return (
    <div className="min-w-0 max-w-full">
      <Lesson3KnowledgePanel />
      <Lesson3UpstreamDiffBanner portfolio={portfolio} gateOptions={gateOptions} currentStep={1} />

      <Lesson3StepHeader
        step={1}
        title="明确两格叙事任务"
        lead="对照前课确定的“起”“承”分镜与共同设定，看清前两格怎样接起来讲清楚故事的开头。约 5 分钟。"
      />

      <div className="grid min-w-0 grid-cols-1 items-start gap-6 md:grid-cols-2">
        {/* 左栏：起承两格分镜便签 + 思考提示 + 可展开本人小说原文 */}
        <div className="min-w-0 space-y-4">
          <section aria-label="前课起承两格分镜" className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">本课要画的前两格（来自课时 1 分镜）</h2>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 gap-1 px-2 text-xs"
                onClick={() => navigate("/module/2/lesson/1/step/3")}
              >
                回课时 1 修改分镜
                <ExternalLink className="h-3 w-3" />
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <article className="rounded-lg border border-sky-200 bg-sky-50/80 p-3.5 dark:border-sky-900 dark:bg-sky-950/35">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-md bg-sky-600 px-2 py-0.5 text-xs font-semibold text-white">
                    第 1 格 · 起
                  </span>
                  <span className="text-xs text-muted-foreground">交代开头处境或困扰</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                  {openingSentence || "（尚未填写“起”的分镜句）"}
                </p>
              </article>

              <article className="rounded-lg border border-indigo-200 bg-indigo-50/80 p-3.5 dark:border-indigo-900 dark:bg-indigo-950/35">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-md bg-indigo-600 px-2 py-0.5 text-xs font-semibold text-white">
                    第 2 格 · 承
                  </span>
                  <span className="text-xs text-muted-foreground">增加新情况或新线索</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                  {developmentSentence || "（尚未填写“承”的分镜句）"}
                </p>
              </article>
            </div>

            <div className="flex items-start gap-2.5 rounded-lg border border-primary/25 bg-primary/5 p-3 text-sm">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="space-y-0.5">
                <p className="font-medium text-foreground">先在心里想一想（不用填表）：</p>
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {LESSON3_STEP1_THINKING_PROMPT}
                </p>
              </div>
            </div>
          </section>

          <details className="group rounded-xl border bg-card p-4 shadow-sm">
            <summary className="flex cursor-pointer select-none items-center justify-between gap-2 text-sm font-semibold">
              <span className="inline-flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary" />
                查看我的小说原文
                {source?.storyTitle ? `《${source.storyTitle}》` : ""}
              </span>
              <span className="text-xs font-normal text-muted-foreground group-open:hidden">点击展开</span>
              <span className="hidden text-xs font-normal text-muted-foreground group-open:inline">点击收起</span>
            </summary>

            <div className="mt-3 space-y-3 border-t pt-3">
              {source ? (
                <>
                  <div role="tablist" aria-label="切换小说四段" className="flex flex-wrap gap-1">
                    {LESSON3_ALL_PARTS.map((part) => {
                      const active = novelPart === part.id
                      return (
                        <button
                          key={part.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setNovelPart(part.id)}
                          className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                            active
                              ? "bg-primary text-primary-foreground"
                              : "border bg-muted/40 text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          {part.label}
                        </button>
                      )
                    })}
                  </div>
                  <div className="max-h-60 overflow-y-auto rounded-lg border bg-muted/20 p-3">
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                      {source.parts[novelPart] || "（本段暂无内容）"}
                    </p>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">尚未导入确认本人小说。</p>
              )}
            </div>
          </details>
        </div>

        {/* 右栏：课时 2 选定角色参考图 + 四格共同设定摘要 + 主操作按钮靠右在下 */}
        <div className="min-w-0 space-y-4">
          <section aria-label="选定的角色参考图" className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">课时 2 选定的角色参考图</h2>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 gap-1 px-2 text-xs"
                onClick={() => navigate("/module/2/lesson/2/step/4")}
              >
                回课时 2 修改共同设定
                <ExternalLink className="h-3 w-3" />
              </Button>
            </div>

            <Lesson3ZoomableImage
              status={refPreview.status}
              url={refPreview.url}
              alt="课时 2 选定的角色参考图"
              title="课时 2 选定的角色参考图"
              caption={
                portfolio.lesson2?.character.label
                  ? `主要角色：${portfolio.lesson2.character.label}`
                  : "用于保持后续各格主要角色外观一致"
              }
              width={refPreview.width}
              height={refPreview.height}
              imgClassName="max-h-64"
            />
          </section>

          <Lesson3SharedSettingsCard portfolio={portfolio} />

          <Lesson3ContinueButton
            enabled={blockReason === ""}
            toStep={2}
            label="沿用这两格，进入下一关"
            hint={blockReason}
            gateOptions={gateOptions}
            prepare={(current, now) => {
              const res = confirmModule2Lesson3Context(current, now, gateOptions)
              if (!res.ok) return { portfolio: current, error: res.reason }
              return { portfolio: res.portfolio, error: "" }
            }}
          />
        </div>
      </div>
    </div>
  )
}
