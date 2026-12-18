/**
 * 文件说明：模块 2 学习档案与单一保存队列 Provider。
 * 职责：从本机数据库读取活动档案、学生首次进入课时 1 时按需创建空草稿档案；通过保存协调器提供乐观更新、串行保存、flush、重试、原子替换，以及课时 2 参考图、课时 3 起承图、课时 4 转合图和课时 5 四格修改图的上传捕获冻结和已准备图片提交，并发布 saveState；当读取异常（loadError）后通过导入学习包或重置本机记录恢复时同步清理错误锁定；
 *       教师讲解模式使用独立内存档案、内存图片和内存缩略图，不碰学生数据库；替换/清除学生档案在教师模式下一律 no-op，退出或重置教师模式时使旧演示在途上传作废并释放内存图片。
 * 更新触发：模块 2 状态容器字段、仓库边界、课时 2/3/4 图片上传捕获与提交入口、教师内存图片暂存与隔离释放、最终确认发布时机、阶段快照读取当前内存档案、读取异常自救恢复、首次建档策略或保存状态展示变化时，需要同步更新本文件。
 */
/* eslint-disable react-refresh/only-export-components */

import { resolveLesson6Navigation, type Lesson6Navigation } from "@/modules/module-2-ai-comic/domains/portfolio/lesson6-navigation"
import { useLesson6Assets } from "@/modules/module-2-ai-comic/features/assets/lesson6-asset-check"
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import {
  captureModule2Lesson2UploadContext,
  validateAndFreezeModule2Lesson3UploadInput,
  type Module2Lesson3UploadInput,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import {
  captureModule2Lesson4PanelUpload,
  type Module2Lesson4PanelUploadRequest,
} from "@/modules/module-2-ai-comic/features/assets/upload-lesson4-panel-image"
import {
  captureModule2Lesson5PanelUpload,
  type Module2Lesson5PanelUploadRequest,
} from "@/modules/module-2-ai-comic/features/assets/upload-lesson5-panel-image"
import {
  MODULE2_IMAGE_STUDENT_MESSAGES,
  module2ImageResult,
  type Module2ImageSubmitResult,
  type Module2ImageUploadCapture,
  type Module2Lesson2ImageUploadCapture,
  type Module2Lesson3ImageUploadCapture,
  type Module2Lesson4ImageUploadCapture,
  type Module2Lesson5ImageUploadCapture,
  type PreparedModule2Image,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import {
  createModule2Id,
  createNewModule2Portfolio,
  type AssetId,
  type ImageSlot,
  type Module2Portfolio,
  type Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { readModule2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import { module2AssetRepository, module2PortfolioRepository } from "@/modules/module-2-ai-comic/infra/persistence/module2-persistence"
import {
  Module2SaveCoordinator,
  type Module2PersistenceBoundary,
  type Module2SaveStatus,
} from "@/modules/module-2-ai-comic/app/providers/module2-save-coordinator"
import {
  createModule2MemoryPersistence,
  runModule2StudentArchiveMutation,
} from "@/modules/module-2-ai-comic/app/providers/module2-teacher-mode"

export type Module2Lesson3PanelCaptureInput = Omit<Module2Lesson3UploadInput, "promptConfirmedAt"> & {
  /** 点击“确认记录并保存这张”的非空 ISO 时间字符串；省略时自动取点击时刻，显式传空串或非法时间则拒绝。 */
  promptConfirmedAt?: string
}

interface Module2ContextValue {
  /** 替换或清空后即使档案 ID 相同，也要清除上一次试读的临时状态。 */
  archiveSession: number
  lesson6Nav?: Lesson6Navigation
  /** 当前生效档案：教师模式下为内存演示档案，学生模式为本机活动档案（尚未建档时为 null）。 */
  portfolio: Module2Portfolio | null
  loading: boolean
  /** 本机记录读取失败的课堂提示；非空时不会自动新建档案，避免覆盖原记录。 */
  loadError: string | null
  saveStatus: Module2SaveStatus
  isTeacherMode: boolean
  updatePortfolio: (updater: (current: Module2Portfolio) => Module2Portfolio) => Module2Portfolio
  flushPortfolio: () => Promise<Module2Portfolio>
  /** 保存协调器里的当前档案。阶段快照用它发现生成途中是否换了作品。 */
  readLivePortfolio: () => Module2Portfolio | null
  /** 事务成功后才发布。课时最终确认用它，失败时不要提前当成已完成。 */
  commitWhenSaved: (updater: (current: Module2Portfolio) => Module2Portfolio) => Promise<Module2Portfolio>
  /** 读取当前学生或教师会话自己的图片，不跨到另一边的库。 */
  readReferenceAsset: (assetId: AssetId) => Promise<Module2StoredAsset | null>
  /** 只把讲解图放进教师内存图库。学生模式返回 false，不写数据库。 */
  stageTeacherMemoryAsset: (asset: Module2StoredAsset) => Promise<boolean>
  retrySave: () => void
  ensureStudentPortfolio: () => Promise<Module2Portfolio | null>
  /** 导入学习包使用；教师模式下 no-op 返回 false。 */
  replaceStudentPortfolio: (portfolio: Module2Portfolio, assets: Module2StoredAsset[]) => Promise<boolean>
  /** 只清除模块二当前档案；教师模式下 no-op 返回 false，不写数据库。 */
  clearStudentPortfolio: () => Promise<boolean>
  /** 课时 2：点击上传时抄下当前档案、代次、来源、设定和学生核实过的提示词。 */
  captureReferenceImageUpload: (input: {
    prompt: string
    slot?: ImageSlot
    note?: string
    toolLabel?: string
    /** 默认 true。课时 4 新传参考图时传 false，避免改写课时 2 的当前选图。 */
    activate?: boolean
  }) => { ok: true; capture: Module2Lesson2ImageUploadCapture } | { ok: false; message: string }
  /** 课时 3：点击“确认记录并保存这张”时校验并冻结起/承槽位、实际提示词、确认时间、实际附图与上下文快照（学生与教师演示共用）。 */
  captureLesson3PanelImageUpload: (
    input: Module2Lesson3PanelCaptureInput,
  ) => { ok: true; capture: Module2Lesson3ImageUploadCapture } | { ok: false; message: string }
  /** 课时 4：点击保存转/合图片时冻结轮次、实际提示词和勾选来源。开始新一轮时先写回当前会话。 */
  captureLesson4PanelImageUpload: (
    input: Module2Lesson4PanelUploadRequest,
  ) => { ok: true; capture: Module2Lesson4ImageUploadCapture } | { ok: false; message: string }
  /** 课时 5：点击保存某一格的新图时冻结轮次、实际提示词和附图。不自动改当前选图。 */
  captureLesson5PanelImageUpload: (
    input: Module2Lesson5PanelUploadRequest,
  ) => { ok: true; capture: Module2Lesson5ImageUploadCapture } | { ok: false; message: string }
  /** 提交一张已经准备好的图片（支持课时 2、3、4、5，按会话写入本机库或教师内存库）。页面不要自己写数据库。 */
  submitPreparedImage: (prepared: PreparedModule2Image, capture: Module2ImageUploadCapture) => Promise<Module2ImageSubmitResult>
  /** 课时 2 兼容别名：等价于 submitPreparedImage。 */
  submitPreparedReferenceImage: (prepared: PreparedModule2Image, capture: Module2ImageUploadCapture) => Promise<Module2ImageSubmitResult>
  /** 图片还在异步准备时于任何 await 前登记，导出学习包会等待其落定后再读快照。 */
  trackImageWork: (work: Promise<unknown>) => void
  /** 课时 2 兼容别名：等价于 trackImageWork。 */
  trackReferenceImageWork: (work: Promise<unknown>) => void
  enterTeacherMode: () => void
  exitTeacherMode: () => void
  resetTeacherMode: () => void
}

const Module2Context = createContext<Module2ContextValue | null>(null)

const IDLE_STATUS: Module2SaveStatus = { state: "idle", error: null }

const studentPersistence: Module2PersistenceBoundary = {
  save: portfolio => module2PortfolioRepository.savePortfolio(portfolio),
  replace: (portfolio, assets) => module2PortfolioRepository.replaceAtomically(portfolio, assets),
  clear: expected => module2PortfolioRepository.clearActivePortfolio(expected),
  commitImage: (portfolio, assets, options) => module2PortfolioRepository.saveImageVersion(portfolio, assets, { activate: options?.activate ?? true }),
  assets: {
    getAsset: assetId => module2AssetRepository.getAsset(assetId),
    getThumbnail: (assetId, presetVersion) => module2AssetRepository.getThumbnail(assetId, presetVersion),
    putThumbnail: record => module2AssetRepository.putThumbnail(record),
    release: () => undefined,
  },
}

/** 教师演示档案：空草稿，不预置任何完成标记，演示不等于学生完成。 */
function createTeacherDemoPortfolio(): Module2Portfolio {
  return createNewModule2Portfolio()
}

function hydrateFlags(portfolio: Module2Portfolio): Module2Portfolio {
  const published = readModule2Portfolio(portfolio)
  return published.ok ? published.value : portfolio
}

export function Module2Provider({ children }: { children: React.ReactNode }) {
  const [portfolio, setPortfolio] = useState<Module2Portfolio | null>(null)
  const [demoPortfolio, setDemoPortfolio] = useState<Module2Portfolio | null>(null)
  const [isTeacherMode, setIsTeacherMode] = useState(false)
  const [archiveSession, setArchiveSession] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveStatus, setSaveStatus] = useState<Module2SaveStatus>(IDLE_STATUS)
  const isTeacherModeRef = useRef(false)
  const teacherCoordinatorRef = useRef<Module2SaveCoordinator | null>(null)
  const creatingRef = useRef<Promise<Module2Portfolio | null> | null>(null)
  const [coordinator] = useState(() => new Module2SaveCoordinator(studentPersistence, (status) => {
    if (status.error) console.error("[module2 persistence] save failed", status.error)
    setSaveStatus(status)
  }))

  const getTeacherCoordinator = useCallback(() => {
    if (!teacherCoordinatorRef.current) {
      teacherCoordinatorRef.current = new Module2SaveCoordinator(createModule2MemoryPersistence(), () => undefined, { session: "teacher" })
    }
    return teacherCoordinatorRef.current
  }, [])

  useEffect(() => {
    let cancelled = false
    module2PortfolioRepository.getActivePortfolio()
      .then((loaded) => {
        if (cancelled) return
        const hydrated = loaded ? hydrateFlags(loaded) : null
        coordinator.hydrate(hydrated)
        setPortfolio(hydrated)
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        console.error("[module2 persistence] load failed", error)
        setLoadError("本机学习记录暂时无法读取。请刷新页面重试；如果仍然失败，请告诉老师。")
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [coordinator])

  const updatePortfolio = useCallback((updater: (current: Module2Portfolio) => Module2Portfolio) => {
    const publish = (current: Module2Portfolio) => {
      const updated = updater(current)
      if (updated === current) return current
      const published = readModule2Portfolio(updated)
      return published.ok ? published.value : updated
    }
    if (isTeacherMode) {
      const next = getTeacherCoordinator().update(publish)
      setDemoPortfolio(next)
      return next
    }
    const next = coordinator.update(publish)
    setPortfolio(next)
    return next
  }, [coordinator, getTeacherCoordinator, isTeacherMode])

  const flushPortfolio = useCallback(async () => {
    if (isTeacherMode) return getTeacherCoordinator().flush()
    const latest = await coordinator.flush()
    setPortfolio(latest)
    return latest
  }, [coordinator, getTeacherCoordinator, isTeacherMode])

  const commitWhenSaved = useCallback(async (updater: (current: Module2Portfolio) => Module2Portfolio) => {
    const teacher = isTeacherMode
    const target = teacher ? getTeacherCoordinator() : coordinator
    const saved = await target.commitWhenSaved(updater)
    if (teacher) setDemoPortfolio(target.getCurrent())
    else setPortfolio(target.getCurrent())
    return saved
  }, [coordinator, getTeacherCoordinator, isTeacherMode])

  const retrySave = useCallback(() => {
    if (isTeacherMode) return
    void coordinator.retry().then(() => setPortfolio(coordinator.getCurrent()))
  }, [coordinator, isTeacherMode])

  const ensureStudentPortfolio = useCallback(async () => {
    if (isTeacherMode) return getTeacherCoordinator().getCurrent()
    if (loading || loadError) return null
    const existing = coordinator.getCurrent()
    if (existing) return existing
    if (!creatingRef.current) {
      creatingRef.current = coordinator.replace(createNewModule2Portfolio(), [], "initialize")
        .then((created) => {
          setPortfolio(created)
          return created
        })
        .catch((error: unknown) => {
          console.error("[module2 persistence] create draft failed", error)
          return null
        })
        .finally(() => { creatingRef.current = null })
    }
    return creatingRef.current
  }, [coordinator, getTeacherCoordinator, isTeacherMode, loadError, loading])

  const replaceStudentPortfolio = useCallback(async (next: Module2Portfolio, assets: Module2StoredAsset[]) => {
    return runModule2StudentArchiveMutation(isTeacherMode, async () => {
      const replaced = await coordinator.replace(next, assets)
      setArchiveSession(n => n + 1)
      setPortfolio(hydrateFlags(replaced))
      setLoadError(null)
      setSaveStatus(IDLE_STATUS)
    })
  }, [coordinator, isTeacherMode])

  const clearStudentPortfolio = useCallback(async () => {
    return runModule2StudentArchiveMutation(isTeacherMode, async () => {
      await coordinator.clear(Boolean(loadError))
      setArchiveSession(n => n + 1)
      setPortfolio(null)
      setLoadError(null)
      setSaveStatus(IDLE_STATUS)
    })
  }, [coordinator, isTeacherMode, loadError])

  const activeCoordinator = useCallback(() => {
    return isTeacherMode ? getTeacherCoordinator() : coordinator
  }, [coordinator, getTeacherCoordinator, isTeacherMode])

  const readLivePortfolio = useCallback(() => {
    return activeCoordinator().getCurrent()
  }, [activeCoordinator])

  const readReferenceAsset = useCallback((assetId: AssetId) => {
    return activeCoordinator().readAsset(assetId)
  }, [activeCoordinator])

  const stageTeacherMemoryAsset = useCallback(async (asset: Module2StoredAsset) => {
    if (!isTeacherMode) return false
    return getTeacherCoordinator().holdMemoryAsset(asset)
  }, [getTeacherCoordinator, isTeacherMode])

  const captureReferenceImageUpload = useCallback((input: { prompt: string; slot?: ImageSlot; note?: string; toolLabel?: string; activate?: boolean }) => {
    const target = activeCoordinator()
    const current = target.getCurrent()
    const lesson2Context = current ? captureModule2Lesson2UploadContext(current) : null
    if (!current || !lesson2Context) {
      return { ok: false as const, message: "请先确认这一课的小说，再选择图片。" }
    }
    return {
      ok: true as const,
      capture: target.createImageCapture({
        origin: "lesson2-upload",
        prompt: input.prompt,
        slot: input.slot ?? "character-reference",
        note: input.note ?? "",
        toolLabel: input.toolLabel ?? "",
        referenceAssetIds: [],
        activate: input.activate ?? true,
        sourceSnapshotId: lesson2Context.sourceSnapshotId,
        lesson2Context,
      }),
    }
  }, [activeCoordinator])

  const captureLesson3PanelImageUpload = useCallback((input: Module2Lesson3PanelCaptureInput) => {
    const target = activeCoordinator()
    const current = target.getCurrent()
    const promptConfirmedAt = input.promptConfirmedAt === undefined
      ? new Date().toISOString()
      : input.promptConfirmedAt
    const frozen = validateAndFreezeModule2Lesson3UploadInput(current, {
      ...input,
      promptConfirmedAt,
    })
    if (!frozen.ok) {
      return { ok: false as const, message: frozen.message }
    }
    return {
      ok: true as const,
      capture: target.createImageCapture(frozen.value),
    }
  }, [activeCoordinator])

  const captureLesson4PanelImageUpload = useCallback((input: Module2Lesson4PanelUploadRequest) => {
    const target = activeCoordinator()
    const result = captureModule2Lesson4PanelUpload({
      getCurrent: () => target.getCurrent(),
      createImageCapture: value => target.createImageCapture(value),
      commitPortfolio: portfolio => {
        target.update(() => portfolio)
      },
    }, input)
    if (isTeacherModeRef.current) setDemoPortfolio(target.getCurrent())
    else setPortfolio(target.getCurrent())
    return result
  }, [activeCoordinator])

  const captureLesson5PanelImageUpload = useCallback((input: Module2Lesson5PanelUploadRequest) => {
    const target = activeCoordinator()
    const result = captureModule2Lesson5PanelUpload({
      getCurrent: () => target.getCurrent(),
      createImageCapture: value => target.createImageCapture(value),
      commitPortfolio: next => {
        target.update(() => next)
      },
    }, input)
    if (isTeacherModeRef.current) setDemoPortfolio(target.getCurrent())
    else setPortfolio(target.getCurrent())
    return result
  }, [activeCoordinator])

  const submitPreparedImage = useCallback(async (prepared: PreparedModule2Image, capture: Module2ImageUploadCapture) => {
    if (capture.session === "teacher") {
      const target = teacherCoordinatorRef.current
      if (!isTeacherModeRef.current || !target) {
        return module2ImageResult(
          "cancelled",
          capture?.operationId ?? createModule2Id("m2op-cancelled"),
          MODULE2_IMAGE_STUDENT_MESSAGES.contextSwitched,
        )
      }
      const result = await target.submitPreparedImage(prepared, capture)
      if (isTeacherModeRef.current && teacherCoordinatorRef.current === target) {
        setDemoPortfolio(target.getCurrent())
      }
      return result.portfolio ? result : { ...result, portfolio: target.getCurrent() }
    }

    const result = await coordinator.submitPreparedImage(prepared, capture)
    setPortfolio(coordinator.getCurrent())
    return result.portfolio ? result : { ...result, portfolio: coordinator.getCurrent() }
  }, [coordinator])

  // 保留课时 2 原入口名 100% 兼容
  const submitPreparedReferenceImage = submitPreparedImage

  const trackImageWork = useCallback((work: Promise<unknown>) => {
    activeCoordinator().trackImageWork(work)
  }, [activeCoordinator])

  const trackReferenceImageWork = trackImageWork

  const enterTeacherMode = useCallback(() => {
    void (async () => {
      await coordinator.finishOpenImageCommitThenInvalidate()
      const demo = createTeacherDemoPortfolio()
      const teacher = getTeacherCoordinator()
      teacher.releaseHeldImages()
      teacher.hydrate(demo)
      isTeacherModeRef.current = true
      setDemoPortfolio(demo)
      setIsTeacherMode(true)
    })()
  }, [coordinator, getTeacherCoordinator])

  const exitTeacherMode = useCallback(() => {
    isTeacherModeRef.current = false
    const previousTeacher = teacherCoordinatorRef.current
    teacherCoordinatorRef.current = null
    if (previousTeacher) {
      void previousTeacher.finishOpenImageCommitThenInvalidate().finally(() => {
        previousTeacher.hydrate(null)
        previousTeacher.releaseHeldImages()
      })
    }
    setIsTeacherMode(false)
    setDemoPortfolio(null)
  }, [])

  const resetTeacherMode = useCallback(() => {
    const teacher = getTeacherCoordinator()
    void teacher.finishOpenImageCommitThenInvalidate().then(() => {
      if (!isTeacherModeRef.current || teacherCoordinatorRef.current !== teacher) return
      teacher.releaseHeldImages()
      const demo = createTeacherDemoPortfolio()
      teacher.hydrate(demo)
      setDemoPortfolio(demo)
    })
  }, [getTeacherCoordinator])

  const lesson6Assets = useLesson6Assets(portfolio, readReferenceAsset, !loading && !loadError && !isTeacherMode, archiveSession)
  const lesson6Nav = useMemo(() => !isTeacherMode
    ? resolveLesson6Navigation(portfolio, lesson6Assets)
    : undefined, [portfolio, lesson6Assets, isTeacherMode])

  return (
    <Module2Context.Provider value={{
      lesson6Nav,
      archiveSession,
      portfolio: isTeacherMode ? demoPortfolio : portfolio,
      loading,
      loadError: isTeacherMode ? null : loadError,
      saveStatus: isTeacherMode ? IDLE_STATUS : saveStatus,
      isTeacherMode,
      updatePortfolio,
      flushPortfolio,
      readLivePortfolio,
      commitWhenSaved,
      readReferenceAsset,
      stageTeacherMemoryAsset,
      retrySave,
      ensureStudentPortfolio,
      replaceStudentPortfolio,
      clearStudentPortfolio,
      captureReferenceImageUpload,
      captureLesson3PanelImageUpload,
      captureLesson4PanelImageUpload,
      captureLesson5PanelImageUpload,
      submitPreparedImage,
      submitPreparedReferenceImage,
      trackImageWork,
      trackReferenceImageWork,
      enterTeacherMode,
      exitTeacherMode,
      resetTeacherMode,
    }}>
      {children}
    </Module2Context.Provider>
  )
}

export function useModule2State(): Module2ContextValue {
  const context = useContext(Module2Context)
  if (!context) throw new Error("useModule2State 必须在 Module2Provider 内使用")
  return context
}
