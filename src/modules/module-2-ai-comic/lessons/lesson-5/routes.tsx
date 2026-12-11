/**
 * 文件说明：模块 2 课时 5「让漫画更清楚」的路由和关卡外壳。
 * 职责：挂载图片核实和教师对照。记住学生当前关卡，未解锁时说明该回哪一课。教师讲解只留在内存，对照图按当前一组加载。教师顶栏可以下载当前课阶段快照；学生第 1—4 关不放下载按钮。
 * 更新触发：课时 5 五关路径、旧四关地址的跳转、自动记住关卡、未解锁提示、教师对照或教师顶栏快照变化时，需要同步更新本文件。
 */

import { useEffect, useLayoutEffect, useRef } from "react"
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  applyLesson5FiveStepMigration,
  computeModule2Lesson5Completed,
  getModule2Lesson5FurthestStep,
  mapLegacyLesson5FourStep,
  syncModule2Lesson5Flags,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import { rememberModule2Lesson5Step } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-update"
import type { Module2Lesson5StepId } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { Lesson5StageSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/Lesson5StageSnapshotButton"
import { shouldShowModule2Lesson5TeacherSnapshot } from "@/modules/module-2-ai-comic/features/global-actions/lesson5-stage-snapshot"
import { Module2InnerStepProgress } from "@/modules/module-2-ai-comic/features/progress-ui/InnerStepProgress"
import { MODULE2_LESSON5_CONFIG, MODULE2_LESSON5_STEPS } from "@/modules/module-2-ai-comic/lessons/lesson-5/config"
import {
  canEnterModule2Lesson5Step,
  canOpenModule2Lesson5,
  getModule2Lesson5GuardReason,
  getModule2Lesson5OpenBlockDetail,
  getModule2Lesson5ResumeStep,
  getModule2Lesson5RouteRedirect,
  isValidModule2Lesson5Step,
  MODULE2_LESSON5_ENTRY_PATH,
} from "@/modules/module-2-ai-comic/lessons/lesson-5/guards"
import { Lesson5ComparisonCaseDeck } from "@/modules/module-2-ai-comic/lessons/lesson-5/components/Lesson5ComparisonCaseDeck"
import { Lesson5TeacherDemoBanner } from "@/modules/module-2-ai-comic/lessons/lesson-5/components/Lesson5TeacherDemoBanner"
import { Lesson5AssetsProvider, useLesson5Assets } from "@/modules/module-2-ai-comic/lessons/lesson-5/lesson5-asset-check"
import { Lesson5TeacherSampleProvider } from "@/modules/module-2-ai-comic/lessons/lesson-5/lesson5-teacher-context"
import Step1SelectProblem from "@/modules/module-2-ai-comic/lessons/lesson-5/steps/Step1SelectProblem"
import Step2AdjustConditions from "@/modules/module-2-ai-comic/lessons/lesson-5/steps/Step2AdjustConditions"
import Step3BringImage from "@/modules/module-2-ai-comic/lessons/lesson-5/steps/Step3BringImage"
import Step4CompareVersions from "@/modules/module-2-ai-comic/lessons/lesson-5/steps/Step4CompareVersions"
import Step5ReadThrough from "@/modules/module-2-ai-comic/lessons/lesson-5/steps/Step5ReadThrough"

function Lesson5Frame({ children }: { children: React.ReactNode }) {
  const { portfolio, loading, loadError, isTeacherMode, updatePortfolio } = useModule2State()
  const location = useLocation()
  const { checking, gateOptions } = useLesson5Assets()
  const params = useParams<{ "*": string }>()
  const navigate = useNavigate()
  const lessonChromeRef = useRef<HTMLDivElement>(null)
  const splat = params["*"] ?? ""
  const stepMatch = /^step\/([1-5])$/.exec(splat)
  const stepId = stepMatch ? Number(stepMatch[1]) : Number.NaN
  const frameReady = !loading && (isTeacherMode || (!checking && portfolio !== null))

  useEffect(() => {
    if (!frameReady || !portfolio?.lesson5) return
    if (gateOptions.readabilityVerified === false) return
    if (portfolio.lesson5.contentVersion === 1) {
      updatePortfolio(current => applyLesson5FiveStepMigration(current, gateOptions))
      return
    }
    updatePortfolio((current) => {
      if (!current.lesson5) return current
      const synced = syncModule2Lesson5Flags(current, gateOptions)
      if (!isValidModule2Lesson5Step(stepId)) return synced
      if (!canEnterModule2Lesson5Step(synced, stepId, isTeacherMode, gateOptions)) return synced
      if (synced.lesson5?.step === stepId) return synced
      return rememberModule2Lesson5Step(synced, stepId as Module2Lesson5StepId, gateOptions)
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

  if (loading) {
    return <div className="py-20 text-center text-sm text-muted-foreground">正在准备学习档案……</div>
  }

  if (!portfolio && !isTeacherMode) {
    const detail = getModule2Lesson5OpenBlockDetail(null, gateOptions)
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <Card>
          <CardHeader><CardTitle>还不能进入课时 5</CardTitle></CardHeader>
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

  if (!portfolio) {
    return <div className="py-20 text-center text-sm text-muted-foreground">正在准备学习档案……</div>
  }

  if (!canOpenModule2Lesson5(portfolio, isTeacherMode)) {
    const detail = getModule2Lesson5OpenBlockDetail(portfolio, gateOptions)
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <Card>
          <CardHeader><CardTitle>还不能进入课时 5</CardTitle></CardHeader>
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

  if (!isTeacherMode && checking) {
    return (
      <div role="status" className="py-20 text-center text-sm text-muted-foreground">
        正在读取图片并核对作品状态……
      </div>
    )
  }

  if (splat === "") {
    const target = isTeacherMode
      ? (portfolio.lesson5?.step ?? 1)
      : getModule2Lesson5ResumeStep(portfolio, gateOptions)
    return <Navigate to={`/module/2/lesson/5/step/${target}`} replace />
  }

  if (!isValidModule2Lesson5Step(stepId)) {
    return <Navigate to={MODULE2_LESSON5_ENTRY_PATH} replace />
  }

  if (portfolio.lesson5?.contentVersion === 1 && isValidModule2Lesson5Step(stepId)) {
    const mapped = mapLegacyLesson5FourStep(portfolio.lesson5)
    const furthest = getModule2Lesson5FurthestStep(portfolio, gateOptions)
    const target = mapped > furthest ? furthest : mapped
    if (stepId !== target) {
      return <Navigate to={`/module/2/lesson/5/step/${target}`} replace />
    }
  }

  if (!canEnterModule2Lesson5Step(portfolio, stepId, isTeacherMode, gateOptions)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <Card>
          <CardHeader><CardTitle>这一关还没有解锁</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{getModule2Lesson5GuardReason(stepId)}</p>
            <Button
              onClick={() => navigate(
                getModule2Lesson5RouteRedirect(portfolio, stepId, isTeacherMode, gateOptions)
                  ?? MODULE2_LESSON5_ENTRY_PATH,
              )}
            >
              回到当前可进关卡
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const completedStepIds = MODULE2_LESSON5_STEPS
    .filter(step => {
      if (!portfolio.lesson5) return false
      if (step.id === 5) return computeModule2Lesson5Completed(portfolio, gateOptions)
      return step.id < (portfolio.lesson5.step === 1 ? 1 : portfolio.lesson5.step)
    })
    .map(step => step.id)
  const accessibleStepIds = MODULE2_LESSON5_STEPS
    .filter(step => canEnterModule2Lesson5Step(portfolio, step.id, isTeacherMode, gateOptions))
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
            <p className="text-xs font-medium text-primary">课时 5 · {MODULE2_LESSON5_CONFIG.title}</p>
            <Module2InnerStepProgress
              steps={MODULE2_LESSON5_STEPS.map(step => ({ id: step.id, label: step.title }))}
              currentStepId={stepId}
              completedStepIds={completedStepIds}
              accessibleStepIds={accessibleStepIds}
              onStepClick={targetStep => navigate(`/module/2/lesson/5/step/${targetStep}`)}
            />
          </div>
          {shouldShowModule2Lesson5TeacherSnapshot(location.pathname, isTeacherMode) && (
            <Lesson5StageSnapshotButton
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
          minHeight: "calc(100dvh - var(--module2-sticky-stack-height, 4rem) - var(--module2-lesson-chrome-height, 5rem))",
        }}
      >
        {isTeacherMode && <Lesson5TeacherDemoBanner />}
        {isTeacherMode && <Lesson5ComparisonCaseDeck stepId={stepId as Module2Lesson5StepId} />}
        {children}
      </div>
    </>
  )
}

export default function Module2Lesson5Routes() {
  return (
    <Lesson5AssetsProvider>
      <Lesson5TeacherSampleProvider>
      <Lesson5Frame>
        <Routes>
          <Route index element={<Navigate to="step/1" replace />} />
          <Route path="step/1" element={<Step1SelectProblem />} />
          <Route path="step/2" element={<Step2AdjustConditions />} />
          <Route path="step/3" element={<Step3BringImage />} />
          <Route path="step/4" element={<Step4CompareVersions />} />
          <Route path="step/5" element={<Step5ReadThrough />} />
          <Route path="*" element={<Navigate to={MODULE2_LESSON5_ENTRY_PATH} replace />} />
        </Routes>
      </Lesson5Frame>
      </Lesson5TeacherSampleProvider>
    </Lesson5AssetsProvider>
  )
}
