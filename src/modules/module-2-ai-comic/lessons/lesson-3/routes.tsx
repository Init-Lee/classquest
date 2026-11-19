/**
 * 文件说明：模块 2 课时 3「画出“起”和“承”」内部路由与关卡外壳。
 * 职责：挂载 Lesson3AssetsProvider 与 Lesson3TeacherSampleProvider，在页面边界实际核实课时 2 参考图与起/承图片资产的可读性，并在教师讲解模式下提供《关灯这件事》完整样例内存载入与 C1—C4 四组对照上下文；读取尚未完成前显示核对中状态，不误报门禁失败或假完成；学生首次进入且前两课真实完成时仅自动初始化一次（刷新、回看、导入学习包绝不覆盖已有草稿与版本）；挂载四关顶部进度切换条、教师演示横幅，并在教师模式的课时 3 顶栏提供当前演示阶段快照。学生顶栏不放阶段快照。
 * 更新触发：当课时 3 路由路径、自动初始化边界、资产核实等待时机、教师样例上下文挂载或教师顶栏阶段快照入口变化时，需要同步更新本文件。
 */

import { useEffect, useLayoutEffect, useRef } from "react"
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  canStartModule2Lesson3,
  computeModule2Lesson3Gates,
  getModule2Lesson3FurthestStep,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  initializeModule2Lesson3,
  rememberModule2Lesson3Step,
  syncModule2Lesson3Flags,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import type { Module2Lesson3StepId } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { Lesson3StageSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/Lesson3StageSnapshotButton"
import { shouldShowModule2Lesson3TeacherSnapshot } from "@/modules/module-2-ai-comic/features/global-actions/lesson3-stage-snapshot"
import { Module2InnerStepProgress } from "@/modules/module-2-ai-comic/features/progress-ui/InnerStepProgress"
import { MODULE2_LESSON3_CONFIG, MODULE2_LESSON3_STEPS } from "@/modules/module-2-ai-comic/lessons/lesson-3/config"
import {
  canEnterModule2Lesson3Step,
  canOpenModule2Lesson3,
  getModule2Lesson3GuardReason,
  getModule2Lesson3OpenBlockDetail,
  getModule2Lesson3RouteRedirect,
  isModule2Lesson3StepComplete,
  isValidModule2Lesson3Step,
  MODULE2_LESSON3_ENTRY_PATH,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/guards"
import {
  Lesson3AssetsProvider,
  useLesson3Assets,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-asset-check"
import { Lesson3TeacherSampleProvider } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-teacher-sample-context"
import { Lesson3TeacherDemoBanner } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3TeacherDemoBanner"
import Step1NarrativeTask from "./steps/Step1NarrativeTask"
import Step2OpeningPanel from "./steps/Step2OpeningPanel"
import Step3DevelopmentPanel from "./steps/Step3DevelopmentPanel"
import Step4CheckConnection from "./steps/Step4CheckConnection"

function Lesson3Frame({ children }: { children: React.ReactNode }) {
  const { portfolio, loading, loadError, isTeacherMode, updatePortfolio } = useModule2State()
  const { checking, gateOptions } = useLesson3Assets()
  const params = useParams<{ "*": string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const lessonChromeRef = useRef<HTMLDivElement>(null)

  const splat = params["*"] ?? ""
  const stepMatch = /^step\/([1-4])$/.exec(splat)
  const stepId = stepMatch ? Number(stepMatch[1]) : Number.NaN
  const frameReady = !loading && (isTeacherMode || (!checking && portfolio !== null))

  // 学生首次满足前两课完成且可读参考图就绪时，仅初始化一次；刷新、回看或导入绝不覆盖已有 lesson3
  useEffect(() => {
    if (isTeacherMode || loading || checking || !portfolio || portfolio.lesson3 !== null) return
    if (!canStartModule2Lesson3(portfolio, gateOptions)) return
    updatePortfolio((current) => {
      if (current.lesson3 !== null) return current
      const initialized = initializeModule2Lesson3(current, new Date().toISOString(), gateOptions)
      return initialized.ok ? initialized.portfolio : current
    })
  }, [checking, gateOptions, isTeacherMode, loading, portfolio, updatePortfolio])

  // 资产可读性核实完成后，同步派生标记并记住最近可访问关卡
  useEffect(() => {
    if (!frameReady || !portfolio?.lesson3) return
    updatePortfolio((current) => {
      if (!current.lesson3) return current
      const synced = syncModule2Lesson3Flags(current, gateOptions)
      if (!isValidModule2Lesson3Step(stepId)) return synced
      if (!canEnterModule2Lesson3Step(synced, stepId, isTeacherMode, gateOptions)) return synced
      return rememberModule2Lesson3Step(synced, stepId as Module2Lesson3StepId, gateOptions)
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

  // 先检查基础前课资格；若连课时 1/2 都没完成且未开始课时 3，无需等读图即可清晰引导回前课
  if (!canOpenModule2Lesson3(portfolio, isTeacherMode)) {
    const detail = getModule2Lesson3OpenBlockDetail(portfolio)
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <Card>
          <CardHeader><CardTitle>还不能进入课时 3</CardTitle></CardHeader>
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

  // 若首次进入时档案记录存在，但核实发现课时 2 选定角色参考图已损坏/缺失，无法初始化课时 3
  if (!isTeacherMode && portfolio.lesson3 === null && !canStartModule2Lesson3(portfolio, gateOptions)) {
    const detail = getModule2Lesson3OpenBlockDetail(portfolio, gateOptions)
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <Card>
          <CardHeader><CardTitle>暂时无法开始课时 3</CardTitle></CardHeader>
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

  if (!isTeacherMode && portfolio.lesson3 === null && canStartModule2Lesson3(portfolio, gateOptions)) {
    return (
      <div className="py-20 text-center text-sm text-muted-foreground">
        正在准备课时 3……
      </div>
    )
  }

  if (splat === "") {
    if (!isTeacherMode && computeModule2Lesson3Gates(portfolio, gateOptions).completed) {
      return <Navigate to="/module/2/lesson/3/step/4" replace />
    }
    const furthest = isTeacherMode ? 4 : getModule2Lesson3FurthestStep(portfolio, gateOptions)
    const target = isTeacherMode
      ? (portfolio.lesson3?.step ?? 1)
      : Math.min(portfolio.lesson3?.step ?? 1, furthest)
    return <Navigate to={`/module/2/lesson/3/step/${target}`} replace />
  }

  if (!isValidModule2Lesson3Step(stepId)) {
    return <Navigate to={MODULE2_LESSON3_ENTRY_PATH} replace />
  }

  if (!canEnterModule2Lesson3Step(portfolio, stepId, isTeacherMode, gateOptions)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <Card>
          <CardHeader><CardTitle>这一关还没有解锁</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{getModule2Lesson3GuardReason(stepId)}</p>
            <Button
              onClick={() => navigate(
                getModule2Lesson3RouteRedirect(portfolio, stepId, isTeacherMode, gateOptions)
                  ?? MODULE2_LESSON3_ENTRY_PATH,
              )}
            >
              回到当前可进关卡
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const completedStepIds = MODULE2_LESSON3_STEPS
    .filter(step => isModule2Lesson3StepComplete(portfolio, step.id, gateOptions))
    .map(step => step.id)
  const accessibleStepIds = MODULE2_LESSON3_STEPS
    .filter(step => canEnterModule2Lesson3Step(portfolio, step.id, isTeacherMode, gateOptions))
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
              课时 3 · {MODULE2_LESSON3_CONFIG.title}
            </p>
            <Module2InnerStepProgress
              steps={MODULE2_LESSON3_STEPS.map(step => ({ id: step.id, label: step.title }))}
              currentStepId={stepId}
              completedStepIds={completedStepIds}
              accessibleStepIds={accessibleStepIds}
              onStepClick={targetStep => navigate(`/module/2/lesson/3/step/${targetStep}`)}
            />
          </div>
          {shouldShowModule2Lesson3TeacherSnapshot(location.pathname, isTeacherMode) && (
            <Lesson3StageSnapshotButton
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
        <Lesson3TeacherDemoBanner />
        {children}
      </div>
    </>
  )
}

export default function Module2Lesson3Routes() {
  return (
    <Lesson3AssetsProvider>
      <Lesson3TeacherSampleProvider>
        <Lesson3Frame>
          <Routes>
            <Route index element={<Navigate to="step/1" replace />} />
            <Route path="step/1" element={<Step1NarrativeTask />} />
            <Route path="step/2" element={<Step2OpeningPanel />} />
            <Route path="step/3" element={<Step3DevelopmentPanel />} />
            <Route path="step/4" element={<Step4CheckConnection />} />
            <Route path="*" element={<Navigate to="step/1" replace />} />
          </Routes>
        </Lesson3Frame>
      </Lesson3TeacherSampleProvider>
    </Lesson3AssetsProvider>
  )
}
