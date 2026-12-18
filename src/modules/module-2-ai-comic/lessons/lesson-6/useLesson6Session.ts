/**
 * 文件说明：学生四关的保存与会话边界。关卡、档案、原作或四格变动后，旧回调不能继续导航。
 * 更新触发：换档、存储、画布验图、试读或定稿依据变化。
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useModule2State } from "../../app/providers/Module2Provider"
import { MODULE2_FOUR_PARTS, type Lesson6Composition, type Module2Portfolio } from "../../domains/portfolio/types"
import { sameLesson6Composition } from "../../domains/portfolio/lesson6-composition"
import { editLesson6, lesson6Work, startLesson6 } from "../../domains/portfolio/lesson6-update"
import { selectLesson6MainAssets } from "../../domains/portfolio/lesson6-selectors"
import { decodeLesson6MainImage, probeLesson6Assets } from "../../features/assets/lesson6-asset-check"
import { checkLesson6Layout } from "../../features/comic-export/comic-canvas"

const stepPath = (step: number) => "/module/2/lesson/6/step/" + step

/** 调用方按档案会话与选图重新挂载。输入文字、切换焦点及保存修订不会关闭图片。 */
export function useLesson6Images(portfolio: Module2Portfolio) {
  const { readReferenceAsset } = useModule2State()
  const [selection] = useState(() => selectLesson6MainAssets(portfolio))
  const [images, setImages] = useState<ImageBitmap[]>()
  const [failure, setFailure] = useState("")
  useEffect(() => {
    if (selection.status !== "selected") return
    const assets = selection.mainAssetIds
    const decoded: ImageBitmap[] = []
    const controller = new AbortController()
    const { signal } = controller
    const release = () => decoded.splice(0).forEach(image => image.close())
    async function load() {
      await document.fonts.ready
      for (const slot of MODULE2_FOUR_PARTS) {
        if (signal.aborted) return
        const id = assets[slot]
        const asset = await readReferenceAsset(id)
        if (signal.aborted) return
        // 入口验图和画布取图之间，本机内容可能已变。只显示刚核对过摘要和尺寸的位图。
        const image = asset && await decodeLesson6MainImage(id, asset, signal)
        if (!image) throw new Error()
        if (signal.aborted) { image.close(); return }
        decoded.push(image)
      }
      setImages([...decoded])
    }
    void load().catch(() => {
      if (!signal.aborted) setFailure("第 " + (decoded.length + 1) + " 格暂时无法显示。请刷新核对当前选图，已存的文字会保留。")
      release()
    })
    return () => { controller.abort(); release() }
  }, [selection, readReferenceAsset])
  return { images, failure }
}

function message(reason: unknown) {
  if (reason instanceof Error && /空间不足|QuotaExceeded/i.test(reason.name + reason.message)) {
    return "本机存储空间不足，这次操作没有保存。请保留页面，腾出空间后再次确认。"
  }
  return reason instanceof Error && /[\u4e00-\u9fff]/u.test(reason.message)
    ? reason.message : "这次操作没有保存。请检查本机空间后重试，先保留当前页面。"
}

export function useLesson6Session(portfolio: Module2Portfolio) {
  const { readLivePortfolio, readReferenceAsset, updatePortfolio, commitWhenSaved, flushPortfolio } = useModule2State()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const task = useRef<AbortController | null>(null)
  useLayoutEffect(() => () => { task.current?.abort() }, [])

  function run(action: (signal: AbortSignal) => Promise<void>) {
    if (task.current) return
    const operation = new AbortController()
    task.current = operation
    setError("")
    setBusy(true)
    void action(operation.signal).catch(reason => {
      if (!operation.signal.aborted) setError(message(reason))
    }).finally(() => {
      if (!operation.signal.aborted) {
        task.current = null
        setBusy(false)
      }
    })
  }

  function edit(patch: Parameters<typeof editLesson6>[1]) {
    if (task.current) return false
    try {
      updatePortfolio(current => editLesson6(current, patch))
      setError("")
      return true
    } catch (reason) {
      setError(message(reason))
      return false
    }
  }

  function start(backedUp: boolean) {
    run(async signal => {
      if (!portfolio.lesson6 || portfolio.lesson6.basedOnSourceId !== portfolio.sourceSnapshot?.id) {
        await commitWhenSaved(current => {
          signal.throwIfAborted()
          if (current.id !== portfolio.id || current.sourceSnapshot?.id !== portfolio.sourceSnapshot?.id) throw new Error("原作已更换，请重新进入。")
          return startLesson6(current, backedUp)
        })
      } else await flushPortfolio()
      if (!signal.aborted) navigate(stepPath(2))
    })
  }

  function go(target: number | "/module/2" | "/module/2/comic") {
    run(async signal => {
      if (target === 3 && portfolio.lesson6 && portfolio.lesson6.step < 3) {
        updatePortfolio(current => editLesson6(current, { step: 3 }))
      }
      const saved = await flushPortfolio()
      if (!signal.aborted && saved === readLivePortfolio()) navigate(typeof target === "number" ? stepPath(target) : target)
    })
  }

  /** 比较学生眼前的图文。真正提交时还要在保存队列内部重新比对，避免验图期间换稿。 */
  function unchanged(current: Module2Portfolio | null, expected: Lesson6Composition) {
    if (!current || current.id !== portfolio.id || !sameLesson6Composition(lesson6Work(current), expected)
      || current.lesson6?.reflectionDraft !== portfolio.lesson6?.reflectionDraft
      || current.lesson6?.statement !== portfolio.lesson6?.statement) {
      throw new Error("作品或记录已变动，请核对当前版本再试。")
    }
    const issue = checkLesson6Layout(expected.draft)[0]
    if (issue) throw new Error(issue)
  }

  function verified(action: (work: Lesson6Composition, signal: AbortSignal) => Promise<void>, intent: "read" | "commit" = "read") {
    run(async signal => {
      const work = lesson6Work(portfolio)
      // 读者看到的是已保存的草稿。确认则交给同一队列的原子提交，允许前次写入失败后重试。
      // commitWhenSaved 会等待前序任务，并在写入前拒绝跨页冲突和已换档任务。
      if (intent === "read") await flushPortfolio()
      signal.throwIfAborted()
      const result = await probeLesson6Assets(portfolio, readReferenceAsset, signal)
      signal.throwIfAborted()
      if (result.status !== "ready") {
        const at = "slot" in result ? "第 " + (MODULE2_FOUR_PARTS.indexOf(result.slot) + 1) + " 格" : "四格"
        throw new Error(at + "的图片无法核对。请刷新后找回图片。")
      }
      unchanged(readLivePortfolio(), work)
      await action(work, signal)
    })
  }

  function confirm(update: (current: Module2Portfolio) => Module2Portfolio, done?: () => void) {
    verified(async (work, signal) => {
      await commitWhenSaved(current => {
        signal.throwIfAborted()
        unchanged(current, work)
        return update(current)
      })
      if (!signal.aborted) done?.()
    }, "commit")
  }
  return { busy, error, edit, start, go, verified, confirm }
}

export type Lesson6Session = ReturnType<typeof useLesson6Session>
