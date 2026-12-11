/**
 * 文件说明：模块 2 课时 5 教师对照的纯内存上下文。
 * 职责：教师模式按需读取三组对照的 JSON 清单，并记住当前看哪一组、讲解是否展开、灯组有没有放回四格。进入后跨关沿用这一组，只留在当前页面，不调用档案更新，因此不会因为写关卡而再保存一轮，也不会碰学生 IndexedDB。
 * 更新触发：教师进入或退出时的加载时机、清单重试，或放回四格、保留旧版、同一张不计轮、跨关是否换案例的内存动作变化时，需要同步更新本文件与回归测试。
 */
/* eslint-disable react-refresh/only-export-components */

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  LESSON5_TEACHER_DEMO_INITIAL,
  loadLesson5TeachingCatalog,
  reduceLesson5TeacherDemo,
  type Lesson5TeacherDemoAction,
  type Lesson5TeacherDemoState,
  type Lesson5TeachingBundle,
} from "@/modules/module-2-ai-comic/lessons/lesson-5/teacher-catalog"

export interface Lesson5TeacherSampleContextValue {
  bundleStatus: "idle" | "loading" | "ready" | "error"
  bundle: Lesson5TeachingBundle | null
  bundleError: string | null
  bundleMissingAssets: string[]
  demo: Lesson5TeacherDemoState
  ensureCatalog: () => Promise<Lesson5TeachingBundle | null>
  retryCatalog: () => Promise<Lesson5TeachingBundle | null>
  dispatchDemo: (action: Lesson5TeacherDemoAction) => void
}

const DEFAULT_CONTEXT: Lesson5TeacherSampleContextValue = {
  bundleStatus: "idle",
  bundle: null,
  bundleError: null,
  bundleMissingAssets: [],
  demo: LESSON5_TEACHER_DEMO_INITIAL,
  ensureCatalog: async () => null,
  retryCatalog: async () => null,
  dispatchDemo: () => undefined,
}

const Lesson5TeacherSampleContext = createContext<Lesson5TeacherSampleContextValue>(DEFAULT_CONTEXT)

export function Lesson5TeacherSampleProvider({ children }: { children: React.ReactNode }) {
  const { isTeacherMode } = useModule2State()
  const [bundleStatus, setBundleStatus] = useState<"idle" | "loading" | "ready" | "error">("idle")
  const [bundle, setBundle] = useState<Lesson5TeachingBundle | null>(null)
  const [bundleError, setBundleError] = useState<string | null>(null)
  const [bundleMissingAssets, setBundleMissingAssets] = useState<string[]>([])
  const [demo, setDemo] = useState<Lesson5TeacherDemoState>(LESSON5_TEACHER_DEMO_INITIAL)
  const bundleRef = useRef<Lesson5TeachingBundle | null>(null)
  const inflightRef = useRef<Promise<Lesson5TeachingBundle | null> | null>(null)

  const runLoad = useCallback(async (force: boolean): Promise<Lesson5TeachingBundle | null> => {
    if (!force && bundleRef.current) return bundleRef.current
    if (!force && inflightRef.current) return inflightRef.current
    setBundleStatus("loading")
    setBundleError(null)
    setBundleMissingAssets([])
    const task = loadLesson5TeachingCatalog()
      .then((result) => {
        if (result.ok) {
          bundleRef.current = result.bundle
          setBundle(result.bundle)
          setBundleStatus("ready")
          setBundleError(null)
          setBundleMissingAssets([])
          return result.bundle
        }
        bundleRef.current = null
        setBundle(null)
        setBundleStatus("error")
        setBundleError(result.message)
        setBundleMissingAssets(result.missingAssets)
        return null
      })
      .finally(() => {
        if (inflightRef.current === task) inflightRef.current = null
      })
    inflightRef.current = task
    return task
  }, [])

  const ensureCatalog = useCallback(() => runLoad(false), [runLoad])
  const retryCatalog = useCallback(() => runLoad(true), [runLoad])

  useEffect(() => {
    if (!isTeacherMode) {
      // 退出讲解时清掉本次案例。下次进入才按关卡默认重选，跨关沿用仍只发生在同一次讲解里。
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 退出教师模式必须清掉内存演示，不能留到下一次进入
      setDemo(LESSON5_TEACHER_DEMO_INITIAL)
      return
    }
    void ensureCatalog()
  }, [ensureCatalog, isTeacherMode])

  const dispatchDemo = useCallback((action: Lesson5TeacherDemoAction) => {
    setDemo(current => reduceLesson5TeacherDemo(current, action))
  }, [])

  const value: Lesson5TeacherSampleContextValue = {
    bundleStatus,
    bundle,
    bundleError,
    bundleMissingAssets,
    demo: isTeacherMode ? demo : LESSON5_TEACHER_DEMO_INITIAL,
    ensureCatalog,
    retryCatalog,
    dispatchDemo,
  }

  return (
    <Lesson5TeacherSampleContext.Provider value={value}>
      {children}
    </Lesson5TeacherSampleContext.Provider>
  )
}

export function useLesson5TeacherSample(): Lesson5TeacherSampleContextValue {
  return useContext(Lesson5TeacherSampleContext)
}
