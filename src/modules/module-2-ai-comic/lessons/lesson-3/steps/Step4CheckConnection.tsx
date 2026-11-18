/**
 * 文件说明：模块 2 课时 3 第 4 关「检查前后衔接」页面组件（预计 7 分钟）。
 * 职责：上方将当前选定的「起」「承」两幅画面等大并排对照（桌面双列、窄屏纵排，object-fit: contain 完整等比展示 + 点击放大灯箱），每幅图下方展示前课分镜句、当前画面描述摘要与默认折叠的「查看本图实际提示词」；下方左栏提供紧凑 3 点观察引导与默认折叠的选填真实修改记录；下方右栏只留唯一一个必填整合反思框「前后衔接检查说明」（支持写“未发现明显问题”并给依据），右栏下方靠右放置主按钮（学生模式经 commitWhenSaved 持久保存成功后弹出完成窗；教师模式显示「演示完成」只写内存并提示「讲解样例已就绪」）。
 * 更新触发：当第 4 关并排对照结构、观察引导文案、选填修改记录字段、学生 commitWhenSaved 完成发布或教师「演示完成」行为调整时，需要同步更新本文件与回归测试。
 */

import { useState } from "react"
import { CheckCircle2, Eye, Loader2, SlidersHorizontal } from "lucide-react"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  computeModule2Lesson3Gates,
  verifyModule2Lesson3VersionPrompt,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  confirmModule2Lesson3Completion,
  setModule2Lesson3ConnectionText,
  setModule2Lesson3OptionalIteration,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import type {
  ImageVersion,
  Lesson3PanelSlot,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import {
  LESSON3_STEP4_OBSERVATION_POINTS,
  LESSON3_STEP4_REFLECTION_TEMPLATE_HINT,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/copy"
import {
  lesson3Step4BlockReason,
  resolveLesson3ReferenceBadgeText,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/guards"
import {
  useLesson3Assets,
  verifyLesson3CriticalAssetsOnce,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-asset-check"
import { Lesson3CompletePanel } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3CompletePanel"
import { Lesson3StepHeader } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/lesson3-chrome"
import { Lesson3KnowledgePanel } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3KnowledgePanel"
import { Lesson3UpstreamDiffBanner } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3UpstreamDiffBanner"
import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"

function findSelectedSlotEntry(
  versions: readonly ImageVersion[],
  slot: Lesson3PanelSlot,
  selectedId: string | undefined,
): { version: ImageVersion; number: number } | null {
  if (!selectedId) return null
  const slotList = versions.filter(v => v.slot === slot)
  const index = slotList.findIndex(v => v.id === selectedId)
  if (index < 0) return null
  return { version: slotList[index]!, number: index + 1 }
}

export default function Step4CheckConnection() {
  const {
    portfolio,
    isTeacherMode,
    updatePortfolio,
    commitWhenSaved,
    readReferenceAsset,
  } = useModule2State()
  const { gateOptions, versionPreviews } = useLesson3Assets()

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [teacherReadyNotice, setTeacherReadyNotice] = useState("")
  const [completeOpen, setCompleteOpen] = useState(false)

  const existingOptional = portfolio?.lesson3?.connectionReview.optionalIteration ?? null
  const [iterSlot, setIterSlot] = useState<Lesson3PanelSlot>(existingOptional?.slot ?? "opening")
  const [beforeId, setBeforeId] = useState<string>(existingOptional?.beforeVersionId ?? "")
  const [afterId, setAfterId] = useState<string>(existingOptional?.afterVersionId ?? "")
  const [iterProblem, setIterProblem] = useState<string>(existingOptional?.problem ?? "")
  const [iterChanged, setIterChanged] = useState<string>(existingOptional?.changedConditions ?? "")
  const [iterJudgment, setIterJudgment] = useState<string>(existingOptional?.judgment ?? "")
  const [iterNotice, setIterNotice] = useState<string>("")

  if (!portfolio) return null

  const lesson3 = portfolio.lesson3
  const openingEntry = findSelectedSlotEntry(
    portfolio.imageVersions,
    "opening",
    portfolio.selectedVersions.opening,
  )
  const developmentEntry = findSelectedSlotEntry(
    portfolio.imageVersions,
    "development",
    portfolio.selectedVersions.development,
  )

  const slotsPair: readonly {
    slot: Lesson3PanelSlot
    title: string
    entry: { version: ImageVersion; number: number } | null
  }[] = [
    { slot: "opening", title: "第 1 格 · 起", entry: openingEntry },
    { slot: "development", title: "第 2 格 · 承", entry: developmentEntry },
  ]

  const blockReason = lesson3Step4BlockReason(portfolio, gateOptions)
  const canStudentFinish = blockReason === "" && lesson3 !== null

  const slotCandidateVersions = portfolio.imageVersions
    .filter(v => v.slot === iterSlot)
    .map((version, idx) => ({ version, number: idx + 1 }))

  const handleReflectionChange = (value: string) => {
    setError("")
    setTeacherReadyNotice("")
    updatePortfolio((current) => {
      const res = setModule2Lesson3ConnectionText(current, value, gateOptions)
      return res.ok ? res.portfolio : current
    })
  }

  const handleSaveOptionalIteration = () => {
    setIterNotice("")
    let failReason = ""
    updatePortfolio((current) => {
      const res = setModule2Lesson3OptionalIteration(
        current,
        {
          slot: iterSlot,
          beforeVersionId: beforeId,
          afterVersionId: afterId,
          problem: iterProblem,
          changedConditions: iterChanged,
          judgment: iterJudgment,
        },
        gateOptions,
      )
      if (!res.ok) {
        failReason = res.reason
        return current
      }
      return res.portfolio
    })
    if (failReason) {
      setIterNotice(failReason)
      return
    }
    setIterNotice("已保存本课选填修改记录。")
  }

  const handleClearOptionalIteration = () => {
    setIterNotice("")
    updatePortfolio((current) => {
      const res = setModule2Lesson3OptionalIteration(current, null, gateOptions)
      return res.ok ? res.portfolio : current
    })
    setBeforeId("")
    setAfterId("")
    setIterProblem("")
    setIterChanged("")
    setIterJudgment("")
    setIterNotice("已清空选填修改记录。")
  }

  const handleFinish = async () => {
    if (busy) return
    setError("")
    setTeacherReadyNotice("")

    // 教师模式：「演示完成」只更新教师内存态，绝不触碰学生数据库，也不假报学生本机已保存。
    if (isTeacherMode) {
      setBusy(true)
      try {
        const now = new Date().toISOString()
        updatePortfolio((current) => {
          if (!current.lesson3) return current
          const res = confirmModule2Lesson3Completion(current, now)
          return res.ok ? res.portfolio : current
        })
        setTeacherReadyNotice("讲解样例已就绪（仅保存在当前页面内存中，未写入学生本机档案）。")
        setCompleteOpen(true)
      } finally {
        setBusy(false)
      }
      return
    }

    if (!canStudentFinish) return
    setBusy(true)
    try {
      const freshOptions = await verifyLesson3CriticalAssetsOnce(portfolio, readReferenceAsset)
      const now = new Date().toISOString()
      const preview = confirmModule2Lesson3Completion(portfolio, now, freshOptions)
      if (!preview.ok) {
        setError(preview.reason)
        return
      }

      const saved = await commitWhenSaved((current) => {
        const res = confirmModule2Lesson3Completion(current, now, freshOptions)
        return res.ok ? res.portfolio : current
      })

      if (!computeModule2Lesson3Gates(saved, freshOptions).completed) {
        setError("保存尚未真正完成，请检查图片与说明后重试。")
        return
      }
      setCompleteOpen(true)
    } catch {
      setError("刚才没能保存到这台电脑，你写下的衔接说明还在，请点击重试。")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-w-0 max-w-full space-y-6">
      <Lesson3KnowledgePanel />
      <Lesson3UpstreamDiffBanner portfolio={portfolio} gateOptions={gateOptions} currentStep={4} />

      <Lesson3StepHeader
        step={4}
        title="检查前后衔接"
        lead="把选定的“起”和“承”两幅图等大并排放在一起看，结合具体画面依据说明衔接情况。约 7 分钟。"
      />

      {/* 上方：「起」「承」两张当前选定图等大并排对照 */}
      <section aria-label="起与承两格并排对照" className="grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2">
        {slotsPair.map(({ slot, title, entry }) => {
          const sentence = portfolio.storyboard.frames[slot].sceneSentence
          const desc = lesson3?.panels[slot].sceneDescription ?? ""
          const preview = entry
            ? (versionPreviews[entry.version.id] ?? {
                versionId: entry.version.id,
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
          const promptVerification = entry && lesson3
            ? verifyModule2Lesson3VersionPrompt(entry.version, lesson3)
            : null

          return (
            <article key={slot} className="flex min-w-0 flex-col rounded-xl border bg-card p-4 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold">{title}</h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  {entry ? (
                    <>
                      <Badge variant="secondary">v{entry.number}</Badge>
                      <Badge variant="outline">{resolveLesson3ReferenceBadgeText(entry.version)}</Badge>
                    </>
                  ) : (
                    <Badge variant="warning">尚未选定图片</Badge>
                  )}
                </div>
              </div>

              <Lesson3ZoomableImage
                status={preview.status}
                url={preview.url}
                alt={`${title}当前选定画面`}
                title={`${title}${entry ? ` · v${entry.number}` : ""}`}
                caption={sentence}
                width={preview.width}
                height={preview.height}
                frameClassName="h-72 bg-muted/25"
                imgClassName="max-h-64"
              />

              <div className="mt-3 space-y-2 text-xs sm:text-sm">
                <div className="rounded-lg border bg-muted/25 p-2.5">
                  <p className="text-xs font-medium text-muted-foreground">课时 1 分镜句</p>
                  <p className="mt-0.5 whitespace-pre-wrap break-words font-medium leading-relaxed">
                    {sentence.trim() || "（尚未填写）"}
                  </p>
                </div>

                <div className="rounded-lg border bg-muted/15 p-2.5">
                  <p className="text-xs font-medium text-muted-foreground">本课画面描述摘要</p>
                  <p className="mt-0.5 whitespace-pre-wrap break-words leading-relaxed">
                    {desc.trim() || "（尚未填写）"}
                  </p>
                </div>

                <details className="rounded-lg border bg-muted/20 px-3 py-2">
                  <summary className="cursor-pointer select-none text-xs font-medium text-foreground">
                    查看本图实际提示词
                  </summary>
                  <div className="mt-2 border-t pt-2">
                    {promptVerification?.verified ? (
                      <>
                        {promptVerification.kind !== "lesson3-upload" && (
                          <p className="mb-1 text-xs font-medium text-amber-800">
                            （当前补核对 · {promptVerification.kind === "supplemented" ? "外部记录补录" : "确认原提示词"}）
                          </p>
                        )}
                        <pre className="whitespace-pre-wrap break-words rounded border bg-background p-2 font-sans text-xs leading-relaxed">
                          {promptVerification.actualPrompt}
                        </pre>
                      </>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        {entry?.version.prompt.trim() || "（尚无可核对的实际提示词记录）"}
                      </p>
                    )}
                  </div>
                </details>
              </div>
            </article>
          )
        })}
      </section>

      {/* 下方双列：左栏观察引导 + 默认折叠选填真实修改；右栏唯一必填整合反思框 + 右栏下方靠右主按钮 */}
      <div className="grid min-w-0 grid-cols-1 items-start gap-6 md:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <section aria-label="两格衔接观察引导" className="rounded-xl border bg-primary/[0.04] p-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Eye className="h-4 w-4 shrink-0" />
              并排观察这 3 点，再写右边那一段说明
            </h2>
            <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-foreground sm:text-sm">
              {LESSON3_STEP4_OBSERVATION_POINTS.map(point => (
                <li key={point}>{point}</li>
              ))}
            </ol>
          </section>

          <details className="rounded-xl border bg-card p-4 shadow-sm">
            <summary className="flex cursor-pointer select-none items-center justify-between gap-2 text-sm font-medium">
              <span className="inline-flex items-center gap-1.5">
                <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
                记录一次真实修改（选填，不填也可完成本课）
              </span>
              <span className="text-xs text-muted-foreground">可选展开</span>
            </summary>

            <div className="mt-3 space-y-3 border-t pt-3 text-xs sm:text-sm">
              <p className="text-xs leading-relaxed text-muted-foreground">
                如果你在本课同一格生成过前后两个不同版本并做了针对性调整，可以在这里顺手记下（模块正式修改对比主要在第 5 课进行，这里不填也完全不影响完成本课）。
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium">选择图格：</span>
                {(["opening", "development"] as const).map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => { setIterSlot(s); setBeforeId(""); setAfterId(""); setIterNotice("") }}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                      iterSlot === s
                        ? "bg-primary text-primary-foreground"
                        : "border bg-muted/40 text-muted-foreground"
                    }`}
                  >
                    {s === "opening" ? "起格" : "承格"}
                  </button>
                ))}
              </div>

              {slotCandidateVersions.length < 2 ? (
                <p className="rounded-md border bg-muted/25 p-2.5 text-xs text-muted-foreground">
                  当前「{iterSlot === "opening" ? "起" : "承"}」格已保存 {slotCandidateVersions.length} 个版本。至少保存 2 个版本时才可填写前后对比记录。
                </p>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="space-y-1 text-xs">
                      <span className="font-medium">修改前版本</span>
                      <select
                        value={beforeId}
                        onChange={e => setBeforeId(e.target.value)}
                        className="h-8 w-full rounded-md border bg-background px-2 text-xs"
                      >
                        <option value="">请选择版本</option>
                        {slotCandidateVersions.map(item => (
                          <option key={item.version.id} value={item.version.id}>
                            v{item.number}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium">修改后版本</span>
                      <select
                        value={afterId}
                        onChange={e => setAfterId(e.target.value)}
                        className="h-8 w-full rounded-md border bg-background px-2 text-xs"
                      >
                        <option value="">请选择版本</option>
                        {slotCandidateVersions.map(item => (
                          <option key={item.version.id} value={item.version.id}>
                            v{item.number}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="m2-l3-iter-problem" className="block text-xs font-medium">原本画面有什么问题？</label>
                    <Input
                      id="m2-l3-iter-problem"
                      maxLength={1000}
                      value={iterProblem}
                      onChange={e => setIterProblem(e.target.value)}
                      placeholder="例如：v1 近景裁掉了枕头上的白光"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="m2-l3-iter-changed" className="block text-xs font-medium">调整了什么提示词或附图条件？</label>
                    <Input
                      id="m2-l3-iter-changed"
                      maxLength={1000}
                      value={iterChanged}
                      onChange={e => setIterChanged(e.target.value)}
                      placeholder="例如：补充写清窗帘缝隙白光落在床头枕头上"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="m2-l3-iter-judgment" className="block text-xs font-medium">修改后的判断</label>
                    <Input
                      id="m2-l3-iter-judgment"
                      maxLength={1000}
                      value={iterJudgment}
                      onChange={e => setIterJudgment(e.target.value)}
                      placeholder="例如：v2 同时看清了拉窗帘动作与枕头白光"
                      className="h-8 text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={handleSaveOptionalIteration}>
                      保存这条修改记录
                    </Button>
                    {existingOptional && (
                      <Button type="button" size="sm" variant="ghost" className="h-8 text-xs" onClick={handleClearOptionalIteration}>
                        清除记录
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {iterNotice && <p role="status" className="text-xs text-muted-foreground">{iterNotice}</p>}
            </div>
          </details>
        </div>

        {/* 右栏：唯一一个必填整合反思框 + 右栏下方靠右主操作按钮 */}
        <div className="min-w-0 space-y-4 rounded-xl border bg-card p-4 shadow-sm">
          <div className="space-y-2">
            <label htmlFor="m2-l3-connection-review" className="block text-base font-semibold">
              前后衔接检查说明
            </label>
            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {LESSON3_STEP4_REFLECTION_TEMPLATE_HINT}
            </p>
            <Textarea
              id="m2-l3-connection-review"
              rows={6}
              maxLength={2000}
              disabled={!isTeacherMode && !lesson3}
              placeholder="接得上的地方是……；目前最需要处理的是……，因为图中……"
              value={lesson3?.connectionReview.text ?? ""}
              onChange={event => handleReflectionChange(event.target.value)}
              className="max-w-full whitespace-pre-wrap break-words"
            />
          </div>

          {teacherReadyNotice && (
            <p role="status" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950">
              {teacherReadyNotice}
            </p>
          )}

          <div className="flex max-w-full flex-wrap items-center justify-end gap-2.5 pt-2">
            {!isTeacherMode && !canStudentFinish && blockReason && (
              <p className="min-w-0 break-words text-right text-sm text-muted-foreground">
                {blockReason}
              </p>
            )}
            {error && (
              <p role="alert" className="min-w-0 break-words text-right text-sm text-red-600">
                {error}
              </p>
            )}
            <Button
              type="button"
              disabled={busy || (!isTeacherMode && !canStudentFinish)}
              onClick={() => void handleFinish()}
              className="h-auto max-w-full shrink-0 whitespace-normal"
            >
              {busy ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  {isTeacherMode ? "正在更新演示…" : "正在保存…"}
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-1.5 h-4 w-4 shrink-0" />
                  {isTeacherMode ? "演示完成" : "保存并完成本课"}
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      <Lesson3CompletePanel open={completeOpen} onOpenChange={setCompleteOpen} />
    </div>
  )
}
