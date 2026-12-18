/**
 * 文件说明：模块 2 课时 4「画出“转”和“合”」内部路由与关卡外壳守卫。
 * 职责：挂载 Lesson4AssetsProvider 与 Lesson4TeacherSampleProvider，实际核实角色参考图与四格图片资产可读性；学生首次满足前三课完成时仅做一次幂等初始化，刷新、回看或导入绝不覆盖已有草稿与版本；挂载与课时 3 完全一致的顶部四关进度切换条、高度同步与切关置顶；已完成默认定位到第 4 关回看，未解锁时说明该回哪一课并给出返回按钮；教师讲解模式挂载 Lesson4TeacherDemoBanner，并在课时顶栏提供当前演示阶段快照。学生顶栏不放阶段快照。
 * 更新触发：课时 4 路径、自动开始、资产核实等待时机、教师讲解横幅挂载、教师顶栏阶段快照、当前关卡记忆或外层壳样式变化时，需要同步更新本文件。图片尚未核实完成时，不要把教师当前关卡写回第 1 关。
 */

import { useEffect, useLayoutEffect, useRef } from "react"
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  computeModule2Lesson4Gates,
  getModule2Lesson4FurthestStep,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  canStartModule2Lesson4,
  initializeModule2Lesson4,
  rememberModule2Lesson4Step,
  syncModule2Lesson4Flags,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import type { Module2Lesson4StepId } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { Lesson4StageSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/Lesson4StageSnapshotButton"
import { shouldShowModule2Lesson4TeacherSnapshot } from "@/modules/module-2-ai-comic/features/global-actions/lesson4-stage-snapshot"
import { Module2InnerStepProgress } from "@/modules/module-2-ai-comic/features/progress-ui/InnerStepProgress"
import { MODULE2_LESSON4_CONFIG, MODULE2_LESSON4_STEPS } from "@/modules/module-2-ai-comic/lessons/lesson-4/config"
import {
  canEnterModule2Lesson4Step,
  canOpenModule2Lesson4,
  getModule2Lesson4GuardReason,
  getModule2Lesson4OpenBlockDetail,
  getModule2Lesson4RouteRedirect,
  isModule2Lesson4StepComplete,
  isValidModule2Lesson4Step,
  MODULE2_LESSON4_ENTRY_PATH,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/guards"
import { getLesson4SourceReview } from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-source-review"
import { Lesson4SourceReviewPanel } from "./components/Lesson4SourceReviewPanel"
import { Lesson4AssetsProvider, useLesson4Assets } from "@/modules/module-2-ai-comic/lessons/lesson-4/lesson4-asset-check"
import { Lesson4TeacherDemoBanner } from "@/modules/module-2-ai-comic/lessons/lesson-4/components/Lesson4TeacherDemoBanner"
import { Lesson4TeacherSampleProvider } from "@/modules/module-2-ai-comic/lessons/lesson-4/lesson4-teacher-sample-context"
import Step1TurnEndingTask from "@/modules/module-2-ai-comic/lessons/lesson-4/steps/Step1TurnEndingTask"
import Step2TurnPanel from "@/modules/module-2-ai-comic/lessons/lesson-4/steps/Step2TurnPanel"
import Step3EndingPanel from "@/modules/module-2-ai-comic/lessons/lesson-4/steps/Step3EndingPanel"
import Step4ReadThrough from "@/modules/module-2-ai-comic/lessons/lesson-4/steps/Step4ReadThrough"

function Lesson4Frame({ children }: { children: React.ReactNode }) {
  const { portfolio, loading, loadError, isTeacherMode, updatePortfolio, archiveSession } = useModule2State()
  const { checking, gateOptions } = useLesson4Assets()
  const params = useParams<{ "*": string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const lessonChromeRef = useRef<HTMLDivElement>(null)

  const splat = params["*"] ?? ""
  const stepMatch = /^step\/([1-4])$/.exec(splat)
  const stepId = stepMatch ? Number(stepMatch[1]) : Number.NaN
  const frameReady = !loading && (isTeacherMode || (!checking && portfolio !== null))

  // 学生首次满足前三课完成且可读参考图/起承选图就绪时，仅初始化一次；刷新、回看或导入绝不覆盖已有 lesson4
  useEffect(() => {
    if (isTeacherMode || loading || checking || !portfolio || portfolio.lesson4 !== null) return
    if (!canStartModule2Lesson4(portfolio, gateOptions)) return
    updatePortfolio((current) => {
      if (current.lesson4 !== null) return current
      const initialized = initializeModule2Lesson4(current, new Date().toISOString(), gateOptions)
      return initialized.ok ? initialized.portfolio : current
    })
  }, [checking, gateOptions, isTeacherMode, loading, portfolio, updatePortfolio])

  // 资产可读性核实完成后，同步派生标记并记住最近可访问关卡。
  // 图片还在读取时不要把关卡夹回第 1 关，否则教师在第 2—4 关载入样例会被写死成第 1 关。
  useEffect(() => {
    if (!frameReady || !portfolio?.lesson4) return
    if (gateOptions.readabilityVerified === false) return
    updatePortfolio((current) => {
      if (!current.lesson4) return current
      const synced = syncModule2Lesson4Flags(current, gateOptions)
      if (!isValidModule2Lesson4Step(stepId)) return synced
      if (!canEnterModule2Lesson4Step(synced, stepId, isTeacherMode, gateOptions)) return synced
      return rememberModule2Lesson4Step(synced, stepId as Module2Lesson4StepId, gateOptions)
    })
  }, [frameReady, gateOptions, isTeacherMode, portfolio, stepId, updatePortfolio])

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" })
  }, [stepId])

  useLayoutEffect(() => {
    const element = lessonChromeRef.current
    if (!frameReady || !element) return
    const update = () => {
      document.documentElement.style.setProperty("--module2-lesson-chrome-height", `${element.offsetHeight}px`)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => {
      observer.disconnect()
      document.documentElement.style.removeProperty("--module2-lesson-chrome-height")
    }
  }, [frameReady, stepId])

  if (!isTeacherMode && loadError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <Card>
          <CardHeader><CardTitle>暂时无法继续</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{loadError}</p>
            <Button variant="outline" onClick={() => navigate("/module/2")}>返回模块首页</Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (loading || !portfolio) {
    return (
      <div className="py-20 text-center text-sm text-muted-foreground">
        正在准备学习档案……
      </div>
    )
  }

  // 先检查基础前课资格；若前课未完成且尚未开始课时 4，清晰引导回对应课时
  if (!canOpenModule2Lesson4(portfolio, isTeacherMode)) {
    const detail = getModule2Lesson4OpenBlockDetail(portfolio)
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <Card>
          <CardHeader><CardTitle>还不能进入课时 4</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-relaxed text-muted-foreground">{detail.message}</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => navigate(detail.backPath)}>{detail.backLabel}</Button>
              <Button variant="outline" onClick={() => navigate("/module/2")}>返回模块首页</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // 资产二进制可读性尚在异步核实中：显示核对中状态，不误报缺图或越级，也不提前渲染假完成
  if (!isTeacherMode && checking) {
    return (
      <div role="status" className="py-20 text-center text-sm text-muted-foreground">
        正在读取图片并核对作品状态……
      </div>
    )
  }

  // 开课前区分已核实的旧版选图和真正缺失的图片，未确认时不写入档案。
  if (!isTeacherMode && portfolio.lesson4 === null && !canStartModule2Lesson4(portfolio, gateOptions)) {
    const review = getLesson4SourceReview(portfolio, gateOptions)
    if (review?.kind === "review") {
      return <Lesson4SourceReviewPanel key={archiveSession + review.key} review={review} />
    }
    const detail = getModule2Lesson4OpenBlockDetail(portfolio, gateOptions)
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <Card>
          <CardHeader><CardTitle>暂时无法开始课时 4</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-relaxed text-muted-foreground">{review?.reason ?? detail.message}</p>
            <div className="flex flex-wrap gap-2">
              {!review && <Button onClick={() => navigate(detail.backPath)}>{detail.backLabel}</Button>}
              <Button variant="outline" onClick={() => navigate("/module/2")}>返回模块首页</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!isTeacherMode && portfolio.lesson4 === null && canStartModule2Lesson4(portfolio, gateOptions)) {
    return (
      <div className="py-20 text-center text-sm text-muted-foreground">
        正在准备课时 4……
      </div>
    )
  }

  if (splat === "") {
    if (!isTeacherMode && computeModule2Lesson4Gates(portfolio, gateOptions).completed) {
      return <Navigate to="/module/2/lesson/4/step/4" replace />
    }
    const furthest = isTeacherMode ? 4 : getModule2Lesson4FurthestStep(portfolio, gateOptions)
    const target = isTeacherMode
      ? (portfolio.lesson4?.step ?? 1)
      : Math.min(portfolio.lesson4?.step ?? 1, furthest)
    return <Navigate to={`/module/2/lesson/4/step/${target}`} replace />
  }

  if (!isValidModule2Lesson4Step(stepId)) {
    return <Navigate to={MODULE2_LESSON4_ENTRY_PATH} replace />
  }

  if (!canEnterModule2Lesson4Step(portfolio, stepId, isTeacherMode, gateOptions)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <Card>
          <CardHeader><CardTitle>这一关还没有解锁</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{getModule2Lesson4GuardReason(stepId)}</p>
            <Button
              onClick={() => navigate(
                getModule2Lesson4RouteRedirect(portfolio, stepId, isTeacherMode, gateOptions)
                  ?? MODULE2_LESSON4_ENTRY_PATH,
              )}
            >
              回到当前可进关卡
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const completedStepIds = MODULE2_LESSON4_STEPS
    .filter(step => isModule2Lesson4StepComplete(portfolio, step.id, gateOptions))
    .map(step => step.id)
  const accessibleStepIds = MODULE2_LESSON4_STEPS
    .filter(step => canEnterModule2Lesson4Step(portfolio, step.id, isTeacherMode, gateOptions))
    .map(step => step.id)

  return (
    <>
      <div
        ref={lessonChromeRef}
        className="sticky z-30 border-b bg-background/95 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/90"
        style={{ top: "var(--module2-sticky-stack-height, 4rem)" }}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-medium text-primary">
              课时 4 · {MODULE2_LESSON4_CONFIG.title}
            </p>
            <Module2InnerStepProgress
              steps={MODULE2_LESSON4_STEPS.map(step => ({ id: step.id, label: step.title }))}
              currentStepId={stepId}
              completedStepIds={completedStepIds}
              accessibleStepIds={accessibleStepIds}
              onStepClick={targetStep => navigate(`/module/2/lesson/4/step/${targetStep}`)}
            />
          </div>
          {shouldShowModule2Lesson4TeacherSnapshot(location.pathname, isTeacherMode) && (
            <Lesson4StageSnapshotButton
              mode="teacher"
              enabled
              label="下载当前课阶段快照"
              className="shrink-0"
            />
          )}
        </div>
      </div>

      <div
        className="mx-auto w-full max-w-7xl px-4 py-6"
        style={{
          minHeight:
            "calc(100dvh - var(--module2-sticky-stack-height, 4rem) - var(--module2-lesson-chrome-height, 5rem))",
        }}
      >
        <Lesson4TeacherDemoBanner />
        {children}
      </div>
    </>
  )
}

export default function Module2Lesson4Routes() {
  return (
    <Lesson4AssetsProvider>
      <Lesson4TeacherSampleProvider>
        <Lesson4Frame>
          <Routes>
            <Route index element={<Navigate to="step/1" replace />} />
            <Route path="step/1" element={<Step1TurnEndingTask />} />
            <Route path="step/2" element={<Step2TurnPanel />} />
            <Route path="step/3" element={<Step3EndingPanel />} />
            <Route path="step/4" element={<Step4ReadThrough />} />
            <Route path="*" element={<Navigate to="step/1" replace />} />
          </Routes>
        </Lesson4Frame>
      </Lesson4TeacherSampleProvider>
    </Lesson4AssetsProvider>
  )
}
