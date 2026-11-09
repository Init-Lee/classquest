/**
 * 文件说明：模块 2 课时 2 路由入口。
 * 职责：学生首次进入且课时 1 真实完成时只初始化一次；已有课时 2 则恢复。教师可浏览四关，并可载入讲解样例。载入后把一张故事画面放进教师内存图库，用小字标明讲解示例，并让第 3 关四小步可以点开。教师讲解模式可下载当前演示快照。不写学生仓库。
 * 更新触发：课时 2 路径、初始化时机、教师样例、讲解示例标注、讲解参考图、阶段快照入口或四关进度变化时，需要同步更新本文件。
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  canStartModule2Lesson2,
  getModule2Lesson2FurthestStep,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { initializeModule2Lesson2, rememberModule2Lesson2Step } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import type { Module2Lesson2StepId } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { Lesson2StageSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/Lesson2StageSnapshotButton"
import { shouldShowModule2Lesson2TeacherSnapshot } from "@/modules/module-2-ai-comic/features/global-actions/lesson2-stage-snapshot"
import { Module2InnerStepProgress } from "@/modules/module-2-ai-comic/features/progress-ui/InnerStepProgress"
import { MODULE2_LESSON2_CONFIG, MODULE2_LESSON2_STEPS } from "@/modules/module-2-ai-comic/lessons/lesson-2/config"
import {
  canEnterModule2Lesson2Step,
  canOpenModule2Lesson2,
  getModule2Lesson2GuardReason,
  getModule2Lesson2RouteRedirect,
  isModule2Lesson2StepComplete,
  isValidModule2Lesson2Step,
  MODULE2_LESSON2_ENTRY_PATH,
} from "@/modules/module-2-ai-comic/lessons/lesson-2/guards"
import { writeReferenceSubstepStay } from "@/modules/module-2-ai-comic/lessons/lesson-2/reference-substep"
import {
  attachGuanDengTeachingReference,
  loadLesson2TeachingDemo,
  readGuanDengTeachingReferenceAsset,
} from "@/modules/module-2-ai-comic/lessons/lesson-2/teacher-sample"
import Step1Character from "./steps/Step1Character"
import Step2Style from "./steps/Step2Style"
import Step3Reference from "./steps/Step3Reference"
import Step4Shared from "./steps/Step4Shared"

function TeacherSampleButton() {
  const { portfolio, updatePortfolio, isTeacherMode, stageTeacherMemoryAsset } = useModule2State()
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)
  if (!isTeacherMode || !portfolio || portfolio.lesson2) return null

  const load = async () => {
    setBusy(true)
    setMessage("")
    try {
      const now = new Date().toISOString()
      const result = await loadLesson2TeachingDemo(portfolio, now)
      if (!result.ok) {
        setMessage(result.reason)
        return
      }
      let next = result.portfolio
      let pictureReady = false
      const asset = await readGuanDengTeachingReferenceAsset(now)
      if (asset) {
        const attached = attachGuanDengTeachingReference(result.portfolio, asset.assetId, now)
        if (attached.ok) {
          const held = await stageTeacherMemoryAsset(asset)
          if (held) {
            next = attached.portfolio
            pictureReady = true
          }
        }
      }
      updatePortfolio((current) => current.lesson2 ? current : next)
      if (result.outcome === "initialized") {
        writeReferenceSubstepStay(next.id, { current: 1, reached: 4 })
      }
      setMessage(pictureReady
        ? "讲解样例已载入这次演示。它不是学生作品。"
        : "讲解样例已载入。故事画面没有读到，参考图先空着。")
    } catch {
      setMessage("讲解样例没有读到，表单先空着。")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-4">
      <p className="text-sm text-amber-950">现在是空表单。可以载入《关灯这件事》讲解样例，读不到时仍然只看空表单。</p>
      <Button type="button" className="mt-3 h-auto max-w-full whitespace-normal" disabled={busy} onClick={() => void load()}>
        {busy ? "正在读取…" : "载入讲解样例"}
      </Button>
      {message && <p role="status" className="mt-2 text-sm">{message}</p>}
    </div>
  )
}

function TeachingSampleNote() {
  const { portfolio, isTeacherMode } = useModule2State()
  if (!isTeacherMode || portfolio?.sourceSnapshot?.isTeachingSample !== true) return null
  return (
    <p className="mb-3 text-xs text-muted-foreground">
      这是讲解示例，只在这次教师演示里，不会写入学生档案。小说里看不出的外貌没有补上。
    </p>
  )
}

function Lesson2Frame({ children }: { children: React.ReactNode }) {
  const { portfolio, loading, loadError, isTeacherMode, updatePortfolio } = useModule2State()
  const params = useParams<{ "*": string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const lessonChromeRef = useRef<HTMLDivElement>(null)
  const splat = params["*"] ?? ""
  const stepMatch = /^step\/([1-4])$/.exec(splat)
  const stepId = stepMatch ? Number(stepMatch[1]) : Number.NaN
  const frameReady = !loading && (isTeacherMode || portfolio !== null)

  useEffect(() => {
    if (isTeacherMode || !portfolio || portfolio.lesson2 || !canStartModule2Lesson2(portfolio)) return
    updatePortfolio((current) => {
      if (current.lesson2) return current
      const result = initializeModule2Lesson2(current, new Date().toISOString())
      return result.ok ? result.portfolio : current
    })
  }, [isTeacherMode, portfolio, updatePortfolio])

  useEffect(() => {
    if (!frameReady || !portfolio?.lesson2 || !isValidModule2Lesson2Step(stepId)) return
    if (!canEnterModule2Lesson2Step(portfolio, stepId, isTeacherMode)) return
    updatePortfolio(current => rememberModule2Lesson2Step(current, stepId as Module2Lesson2StepId))
  }, [frameReady, isTeacherMode, portfolio, stepId, updatePortfolio])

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
  if (loading || !portfolio) return <div className="py-20 text-center text-sm text-muted-foreground">正在准备学习档案...</div>
  if (!canOpenModule2Lesson2(portfolio, isTeacherMode)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <Card>
          <CardHeader><CardTitle>还不能进入课时 2</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">请先完成课时 1，再开始课时 2。</p>
            <Button onClick={() => navigate("/module/2")}>返回模块首页</Button>
          </CardContent>
        </Card>
      </div>
    )
  }
  if (!isTeacherMode && !portfolio.lesson2 && canStartModule2Lesson2(portfolio)) {
    return <div className="py-20 text-center text-sm text-muted-foreground">正在准备课时 2...</div>
  }
  if (splat === "") {
    const furthest = isTeacherMode ? 4 : getModule2Lesson2FurthestStep(portfolio)
    const target = Math.min(portfolio.lesson2?.step ?? 1, furthest)
    return <Navigate to={`/module/2/lesson/2/step/${target}`} replace />
  }
  if (!isValidModule2Lesson2Step(stepId)) return <Navigate to={MODULE2_LESSON2_ENTRY_PATH} replace />
  if (!canEnterModule2Lesson2Step(portfolio, stepId, isTeacherMode)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <Card>
          <CardHeader><CardTitle>这一关还没有解锁</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{getModule2Lesson2GuardReason(stepId)}</p>
            <Button onClick={() => navigate(getModule2Lesson2RouteRedirect(portfolio, stepId, isTeacherMode) ?? MODULE2_LESSON2_ENTRY_PATH)}>
              回到当前关卡
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const completedStepIds = MODULE2_LESSON2_STEPS
    .filter(step => isModule2Lesson2StepComplete(portfolio, step.id))
    .map(step => step.id)
  const accessibleStepIds = MODULE2_LESSON2_STEPS
    .filter(step => canEnterModule2Lesson2Step(portfolio, step.id, isTeacherMode))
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
            <p className="text-xs font-medium text-primary">课时 2 · {MODULE2_LESSON2_CONFIG.title}</p>
            <Module2InnerStepProgress
              steps={MODULE2_LESSON2_STEPS.map(step => ({ id: step.id, label: step.title }))}
              currentStepId={stepId}
              completedStepIds={completedStepIds}
              accessibleStepIds={accessibleStepIds}
              onStepClick={targetStep => navigate(`/module/2/lesson/2/step/${targetStep}`)}
            />
          </div>
          {shouldShowModule2Lesson2TeacherSnapshot(location.pathname, isTeacherMode) && (
            <Lesson2StageSnapshotButton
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
        style={{ minHeight: "calc(100dvh - var(--module2-sticky-stack-height, 4rem) - var(--module2-lesson-chrome-height, 5rem))" }}
      >
        <TeacherSampleButton />
        <TeachingSampleNote />
        {children}
      </div>
    </>
  )
}

export default function Module2Lesson2Routes() {
  return (
    <Lesson2Frame>
      <Routes>
        <Route index element={<Navigate to="step/1" replace />} />
        <Route path="step/1" element={<Step1Character />} />
        <Route path="step/2" element={<Step2Style />} />
        <Route path="step/3" element={<Step3Reference />} />
        <Route path="step/4" element={<Step4Shared />} />
        <Route path="*" element={<Navigate to="step/1" replace />} />
      </Routes>
    </Lesson2Frame>
  )
}
