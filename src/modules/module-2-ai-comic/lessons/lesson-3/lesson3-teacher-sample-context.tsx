/**
 * 文件说明：模块 2 课时 3 教师讲解样例与 C1—C4 对照共享状态上下文。
 * 职责：在教师模式下自动加载课时 3 静态教学清单与 C1—C4 对照配置，并提供「载入本课完整讲解样例」「重新载入讲解样例」「清空回空白演示」及缺图/失败时的「重试加载」动作（仅写教师内存仓库，退出或重置释放内存图片，绝不触碰学生 IndexedDB）；学生模式下默认惰性不请求教师素材，仅在学生主动展开锦囊旁栏对照时按需只读加载，确保教学素材缺失绝不阻断学生正常创作。
 * 更新触发：当课时 3 教师样例载入动作、清空重置行为、清单缓存/重试机制或旁栏按需加载策略变化时，需要同步更新本文件。
 */
/* eslint-disable react-refresh/only-export-components */

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  clearPanelSubstepStay,
  writePanelSubstepStay,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/panel-substep"
import {
  loadGuanDengLesson3SampleBundle,
  loadLesson3CompleteTeacherSample,
  type GuanDengLesson3SampleBundle,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/teacher-sample"

export interface Lesson3TeacherSampleContextValue {
  bundleStatus: "idle" | "loading" | "ready" | "error"
  bundle: GuanDengLesson3SampleBundle | null
  bundleError: string | null
  bundleMissingAssets: string[]
  sampleLoading: boolean
  sampleNotice: string
  sampleActionError: string | null
  sampleMissingAssets: string[]
  /** 按需确保静态对照清单已加载（教师模式自动触发，学生旁栏展开时手动触发）。 */
  ensureBundleLoaded: () => Promise<GuanDengLesson3SampleBundle | null>
  /** 重新请求静态清单与配置（用于 404 或网络恢复后重试）。 */
  retryLoadBundle: () => Promise<GuanDengLesson3SampleBundle | null>
  /** 仅教师模式：一键载入或重新载入《关灯这件事》完整讲解样例到教师内存。 */
  loadCompleteSample: () => Promise<boolean>
  /** 仅教师模式：清空当前讲解样例，恢复空白内存演示状态并释放内存图片。 */
  clearToBlankDemo: () => void
}

const DEFAULT_CONTEXT: Lesson3TeacherSampleContextValue = {
  bundleStatus: "idle",
  bundle: null,
  bundleError: null,
  bundleMissingAssets: [],
  sampleLoading: false,
  sampleNotice: "",
  sampleActionError: null,
  sampleMissingAssets: [],
  ensureBundleLoaded: async () => null,
  retryLoadBundle: async () => null,
  loadCompleteSample: async () => false,
  clearToBlankDemo: () => undefined,
}

const Lesson3TeacherSampleContext = createContext<Lesson3TeacherSampleContextValue>(DEFAULT_CONTEXT)

export function Lesson3TeacherSampleProvider({ children }: { children: React.ReactNode }) {
  const {
    portfolio,
    isTeacherMode,
    updatePortfolio,
    stageTeacherMemoryAsset,
    resetTeacherMode,
  } = useModule2State()

  const [bundleStatus, setBundleStatus] = useState<"idle" | "loading" | "ready" | "error">("idle")
  const [bundle, setBundle] = useState<GuanDengLesson3SampleBundle | null>(null)
  const [bundleError, setBundleError] = useState<string | null>(null)
  const [bundleMissingAssets, setBundleMissingAssets] = useState<string[]>([])

  const [sampleLoading, setSampleLoading] = useState(false)
  const [sampleNotice, setSampleNotice] = useState("")
  const [sampleActionError, setSampleActionError] = useState<string | null>(null)
  const [sampleMissingAssets, setSampleMissingAssets] = useState<string[]>([])

  const inflightBundleRef = useRef<Promise<GuanDengLesson3SampleBundle | null> | null>(null)
  const bundleRef = useRef<GuanDengLesson3SampleBundle | null>(null)

  const runFetchBundle = useCallback(async (forceReload: boolean): Promise<GuanDengLesson3SampleBundle | null> => {
    if (!forceReload && bundleRef.current) {
      return bundleRef.current
    }
    if (!forceReload && inflightBundleRef.current) {
      return inflightBundleRef.current
    }

    setBundleStatus("loading")
    setBundleError(null)
    setBundleMissingAssets([])

    const task = loadGuanDengLesson3SampleBundle()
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

  // 教师模式下进入课时 3 自动预载清单以展示对应关卡的 C1—C4 对照
  useEffect(() => {
    if (!isTeacherMode) {
      setSampleNotice("")
      setSampleActionError(null)
      setSampleMissingAssets([])
      return
    }
    void ensureBundleLoaded()
  }, [ensureBundleLoaded, isTeacherMode])

  const loadCompleteSample = useCallback(async (): Promise<boolean> => {
    if (!isTeacherMode || !portfolio || sampleLoading) return false
    setSampleLoading(true)
    setSampleNotice("")
    setSampleActionError(null)
    setSampleMissingAssets([])

    const targetPortfolioId = portfolio.id
    try {
      const result = await loadLesson3CompleteTeacherSample({
        isTeacherMode: true,
        portfolioId: targetPortfolioId,
        stageTeacherMemoryAsset,
        applyTeacherPortfolio: (assembled) => {
          updatePortfolio((current) => ({
            ...assembled,
            id: current.id,
            lesson3: assembled.lesson3
              ? {
                  ...assembled.lesson3,
                  step: current.lesson3?.step ?? 1,
                }
              : null,
          }))
        },
      })

      if (!result.ok) {
        setSampleActionError(result.message)
        setSampleMissingAssets(result.missingAssets)
        if (result.missingAssets.some(name => name.endsWith(".json"))) {
          bundleRef.current = null
          setBundle(null)
          setBundleStatus("error")
          setBundleError(result.message)
          setBundleMissingAssets(result.missingAssets)
        }
        return false
      }

      bundleRef.current = result.bundle
      setBundle(result.bundle)
      setBundleStatus("ready")
      setBundleError(null)
      setBundleMissingAssets([])

      // 解锁单格工作台全部 4 个子步骤供教师在课堂任意点击跳转讲解
      writePanelSubstepStay(targetPortfolioId, "opening", { current: 1, reached: 4 })
      writePanelSubstepStay(targetPortfolioId, "development", { current: 1, reached: 4 })

      setSampleNotice("已载入《关灯这件事》完整讲解样例（含角色参考图、正式“起”“承”、课堂示范模板与衔接示例，仅保存在当前内存）。")
      return true
    } catch {
      setSampleActionError("读取课时 3 讲解样例失败，请检查静态素材后点击重试加载。")
      return false
    } finally {
      setSampleLoading(false)
    }
  }, [isTeacherMode, portfolio, sampleLoading, stageTeacherMemoryAsset, updatePortfolio])

  const clearToBlankDemo = useCallback(() => {
    if (!isTeacherMode) return
    if (portfolio?.id) {
      clearPanelSubstepStay(portfolio.id)
    }
    setSampleNotice("已清空回空白演示表单（内存图片已释放，学生档案未受影响）。")
    setSampleActionError(null)
    setSampleMissingAssets([])
    resetTeacherMode()
  }, [isTeacherMode, portfolio, resetTeacherMode])

  return (
    <Lesson3TeacherSampleContext.Provider
      value={{
        bundleStatus,
        bundle,
        bundleError,
        bundleMissingAssets,
        sampleLoading,
        sampleNotice,
        sampleActionError,
        sampleMissingAssets,
        ensureBundleLoaded,
        retryLoadBundle,
        loadCompleteSample,
        clearToBlankDemo,
      }}
    >
      {children}
    </Lesson3TeacherSampleContext.Provider>
  )
}

export function useLesson3TeacherSample(): Lesson3TeacherSampleContextValue {
  return useContext(Lesson3TeacherSampleContext)
}
