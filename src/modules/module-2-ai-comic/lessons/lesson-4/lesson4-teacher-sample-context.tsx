/**
 * 文件说明：模块 2 课时 4 教师讲解样例与四关教学对照共享状态上下文。
 * 职责：在教师模式下自动加载 `public/module-2/samples/guan-deng-lesson4/` 元数据清单，提供「载入本课完整讲解样例」「重新载入讲解样例」「清空回空白演示」及缺图/哈希校验失败时的「重试加载」动作（仅写教师内存仓库，退出或重置即释放，绝不触碰学生 IndexedDB）。载入时保留当前档案 id 和当前路由对应的关卡，不把关卡写死成第 1 关。课堂演练标记只在教师临时改勾选时写入当前内存会话。学生模式下不请求教师素材，也不保留演练标记。
 * 更新触发：当课时 4 教师样例载入动作、关卡保留规则、清空重置行为、清单缓存/重试机制或课堂演练标记隔离策略变化时，需要同步更新本文件与 `lesson4-teacher-sample.regression.test.ts`。
 */
/* eslint-disable react-refresh/only-export-components */

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { useLocation } from "react-router-dom"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import type { Module2Lesson4StepId } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import {
  clearLesson4PanelSubstepStay,
  writeLesson4PanelSubstepStay,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/panel-substep"
import {
  loadGuanDengLesson4SampleBundle,
  prepareLesson4CompleteTeacherDemoSample,
  type GuanDengLesson4SampleBundle,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/teacher-sample"

export interface Lesson4TeacherSampleContextValue {
  bundleStatus: "idle" | "loading" | "ready" | "error"
  bundle: GuanDengLesson4SampleBundle | null
  bundleError: string | null
  bundleMissingAssets: string[]
  sampleLoading: boolean
  sampleNotice: string
  sampleActionError: string | null
  sampleMissingAssets: string[]
  /** 仅驻留当前教师内存会话的课堂演练版本标记（versionId -> 演练说明文案）；学生模式下恒为空对象。 */
  classroomDrillMarks: Readonly<Record<string, string>>
  /** 按需确保静态对照清单已加载（教师模式自动触发）。 */
  ensureBundleLoaded: () => Promise<GuanDengLesson4SampleBundle | null>
  /** 重新请求静态清单与配置（用于 404 或校验修复后重试）。 */
  retryLoadBundle: () => Promise<GuanDengLesson4SampleBundle | null>
  /** 仅教师模式：一键载入或重新载入《关灯这件事》完整讲解样例到教师内存。 */
  loadCompleteSample: () => Promise<boolean>
  /** 仅教师模式：清空当前讲解样例，恢复空白内存演示状态并释放内存图片与演练标记。 */
  clearToBlankDemo: () => void
  /** 仅教师模式：登记某次课堂演练模拟上传并勾选参考来源生成的内存版本标记（绝不写入学生档案）。 */
  markClassroomDrillVersion: (versionId: string, label: string) => void
}

const EMPTY_DRILL_MARKS: Readonly<Record<string, string>> = Object.freeze({})

const DEFAULT_CONTEXT: Lesson4TeacherSampleContextValue = {
  bundleStatus: "idle",
  bundle: null,
  bundleError: null,
  bundleMissingAssets: [],
  sampleLoading: false,
  sampleNotice: "",
  sampleActionError: null,
  sampleMissingAssets: [],
  classroomDrillMarks: EMPTY_DRILL_MARKS,
  ensureBundleLoaded: async () => null,
  retryLoadBundle: async () => null,
  loadCompleteSample: async () => false,
  clearToBlankDemo: () => undefined,
  markClassroomDrillVersion: () => undefined,
}

const Lesson4TeacherSampleContext = createContext<Lesson4TeacherSampleContextValue>(DEFAULT_CONTEXT)

/** 从当前地址读出课时 4 关卡。空白演示档案还没有 lesson4 时，载入样例要靠它保留教师正在看的那一关。 */
function readLesson4RouteStep(pathname: string): Module2Lesson4StepId | null {
  const match = /\/lesson\/4\/step\/([1-4])(?:\/|$)/.exec(pathname)
  if (!match) return null
  const step = Number(match[1])
  if (step === 1 || step === 2 || step === 3 || step === 4) return step
  return null
}

export function Lesson4TeacherSampleProvider({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const {
    portfolio,
    isTeacherMode,
    updatePortfolio,
    stageTeacherMemoryAsset,
    resetTeacherMode,
  } = useModule2State()

  const [bundleStatus, setBundleStatus] = useState<"idle" | "loading" | "ready" | "error">("idle")
  const [bundle, setBundle] = useState<GuanDengLesson4SampleBundle | null>(null)
  const [bundleError, setBundleError] = useState<string | null>(null)
  const [bundleMissingAssets, setBundleMissingAssets] = useState<string[]>([])

  const [sampleLoading, setSampleLoading] = useState(false)
  const [sampleNotice, setSampleNotice] = useState("")
  const [sampleActionError, setSampleActionError] = useState<string | null>(null)
  const [sampleMissingAssets, setSampleMissingAssets] = useState<string[]>([])
  const [drillMarksState, setDrillMarksState] = useState<Record<string, string>>({})

  const inflightBundleRef = useRef<Promise<GuanDengLesson4SampleBundle | null> | null>(null)
  const bundleRef = useRef<GuanDengLesson4SampleBundle | null>(null)

  const runFetchBundle = useCallback(async (forceReload: boolean): Promise<GuanDengLesson4SampleBundle | null> => {
    if (!forceReload && bundleRef.current) {
      return bundleRef.current
    }
    if (!forceReload && inflightBundleRef.current) {
      return inflightBundleRef.current
    }

    setBundleStatus("loading")
    setBundleError(null)
    setBundleMissingAssets([])

    const task = loadGuanDengLesson4SampleBundle()
      .then((res) => {
        if (res.ok) {
          bundleRef.current = res.bundle
          setBundle(res.bundle)
          setBundleStatus("ready")
          setBundleError(null)
          setBundleMissingAssets([])
          return res.bundle
        }
        bundleRef.current = null
        setBundle(null)
        setBundleStatus("error")
        setBundleError(res.message)
        setBundleMissingAssets(res.missingAssets)
        return null
      })
      .finally(() => {
        if (inflightBundleRef.current === task) {
          inflightBundleRef.current = null
        }
      })

    inflightBundleRef.current = task
    return task
  }, [])

  const ensureBundleLoaded = useCallback(() => {
    return runFetchBundle(false)
  }, [runFetchBundle])

  const retryLoadBundle = useCallback(() => {
    setSampleActionError(null)
    setSampleMissingAssets([])
    return runFetchBundle(true)
  }, [runFetchBundle])

  // 教师模式开启时自动读取静态对照元数据；退出教师模式时立即清空提示与课堂演练标记
  useEffect(() => {
    if (isTeacherMode) {
      void ensureBundleLoaded()
      return
    }
    setSampleNotice("")
    setSampleActionError(null)
    setSampleMissingAssets([])
    setDrillMarksState({})
  }, [isTeacherMode, ensureBundleLoaded])

  const loadCompleteSample = useCallback(async (): Promise<boolean> => {
    if (!isTeacherMode || !portfolio || sampleLoading) return false
    const targetPortfolioId = portfolio.id
    const routeStep = readLesson4RouteStep(location.pathname)
    setSampleLoading(true)
    setSampleNotice("")
    setSampleActionError(null)
    setSampleMissingAssets([])

    try {
      const prepared = await prepareLesson4CompleteTeacherDemoSample({
        cachedBundle: bundleRef.current,
      })

      if (!prepared.ok) {
        setSampleActionError(prepared.message)
        setSampleMissingAssets(prepared.missingAssets)
        return false
      }

      bundleRef.current = prepared.bundle
      setBundle(prepared.bundle)
      setBundleStatus("ready")
      setBundleError(null)
      setBundleMissingAssets([])
      setDrillMarksState({})

      // 逐张写入教师内存资产库（绝不写入学生 IndexedDB）
      for (const asset of prepared.assets) {
        const staged = await stageTeacherMemoryAsset(asset)
        if (!staged) {
          setSampleActionError("当前未处于教师讲解模式，已阻止写入演示图片。")
          return false
        }
      }

      // 解锁教师样例中“转”和“合”两格的 4 个子步骤，便于讲台任意跳转讲解。键使用载入前的档案 id。
      writeLesson4PanelSubstepStay(targetPortfolioId, "turn", { current: 1, reached: 4 }, true)
      writeLesson4PanelSubstepStay(targetPortfolioId, "ending", { current: 1, reached: 4 }, true)

      updatePortfolio((current) => {
        const step = routeStep ?? current.lesson4?.step ?? 1
        const lesson4 = prepared.portfolio.lesson4
        return {
          ...prepared.portfolio,
          id: current.id,
          lesson4: lesson4 ? { ...lesson4, step } : null,
        }
      })
      setSampleNotice(
        `已载入《${prepared.bundle.story.title}》完整讲解样例（转格预置 2 版示范对比、合格预置 1 版示范免对比；仅驻留当前页面内存，未写入学生档案）。`,
      )
      return true
    } catch {
      setSampleActionError("载入课时 4 教师讲解样例时发生异常，请检查教学素材后点击重试。")
      return false
    } finally {
      setSampleLoading(false)
    }
  }, [isTeacherMode, location.pathname, portfolio, sampleLoading, stageTeacherMemoryAsset, updatePortfolio])

  const clearToBlankDemo = useCallback(() => {
    if (!isTeacherMode) return
    if (portfolio?.id) {
      clearLesson4PanelSubstepStay(portfolio.id, true)
    }
    setSampleActionError(null)
    setSampleMissingAssets([])
    setDrillMarksState({})
    resetTeacherMode()
    setSampleNotice("已清空讲解样例并恢复空白内存演示状态。")
  }, [isTeacherMode, portfolio, resetTeacherMode])

  const markClassroomDrillVersion = useCallback((versionId: string, label: string) => {
    if (!isTeacherMode || !versionId || !label) return
    setDrillMarksState(prev => ({
      ...prev,
      [versionId]: label,
    }))
  }, [isTeacherMode])

  const value: Lesson4TeacherSampleContextValue = {
    bundleStatus,
    bundle,
    bundleError,
    bundleMissingAssets,
    sampleLoading,
    sampleNotice,
    sampleActionError,
    sampleMissingAssets,
    classroomDrillMarks: isTeacherMode ? drillMarksState : EMPTY_DRILL_MARKS,
    ensureBundleLoaded,
    retryLoadBundle,
    loadCompleteSample,
    clearToBlankDemo,
    markClassroomDrillVersion,
  }

  return (
    <Lesson4TeacherSampleContext.Provider value={value}>
      {children}
    </Lesson4TeacherSampleContext.Provider>
  )
}

export function useLesson4TeacherSample(): Lesson4TeacherSampleContextValue {
  return useContext(Lesson4TeacherSampleContext)
}
