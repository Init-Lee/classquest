/**
 * 文件说明：模块 2 课时 5 的三组教学对照牌，以及学生第 1—3 关的折叠示例。
 * 职责：教师可以切换灯、岸、信，默认只给问题和 A/B 图；灯组可以把某一版放回教学四格，也可以试改后保留正式的转。学生示例收着时不挂图片，打开后才加载这一组的缩略图，不把示例写进学生的输入框。
 * 更新触发：三组切换、跨关是否沿用当前案例、放回四格、保留旧版、投影高清或学生折叠的打开时机变化时，需要同步更新本文件与回归测试。
 */

import { useEffect, useRef, useState } from "react"
import { Eye, EyeOff, ImageOff, RefreshCw, ZoomIn } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import type { Module2Lesson5StepId } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { useLesson5TeacherSample } from "@/modules/module-2-ai-comic/lessons/lesson-5/lesson5-teacher-context"
import { LESSON5_COMPARE_GRID_CLASS, LESSON5_FOUR_GRID_CLASS } from "@/modules/module-2-ai-comic/lessons/lesson-5/config"
import {
  LESSON5_STUDENT_EXAMPLE_CASE,
  describeLesson5TeacherDemo,
  lesson5LampStripIds,
  lesson5PairImageIds,
  lesson5ProductionLookup,
  lesson5TeacherDemoRoundCount,
  reduceLesson5TeacherDemo,
  LESSON5_TEACHER_DEMO_INITIAL,
  type Lesson5TeacherDemoAction,
  type Lesson5TeacherDemoState,
  type Lesson5TeachingBundle,
  type Lesson5TeachingCaseId,
  type Lesson5TeachingImage,
} from "@/modules/module-2-ai-comic/lessons/lesson-5/teacher-catalog"

const CASE_BUTTONS: { id: Lesson5TeachingCaseId; label: string }[] = [
  { id: "lamp", label: "灯：关灯这件事" },
  { id: "shore", label: "岸：视线" },
  { id: "letter", label: "信：投信" },
]

const STRIP_CAPTIONS = ["第 1 格 · 起", "第 2 格 · 承", "第 3 格 · 转", "第 4 格 · 合"] as const

function withRetry(url: string, retry: number): string {
  if (retry === 0) return url
  return `${url}${url.includes("?") ? "&" : "?"}retry=${retry}`
}

function Lesson5TeachingFigure({
  image,
  publicAlt,
  caption,
  highQuality,
}: {
  image: Lesson5TeachingImage
  publicAlt: string
  caption: string
  highQuality: boolean
}) {
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const [zoom, setZoom] = useState(false)
  const [spoken, setSpoken] = useState(false)
  const zoomRef = useRef<HTMLButtonElement>(null)
  const tier = highQuality ? "web" : "thumb"
  const src = withRetry(highQuality ? image.web.url : image.thumb.url, retry)

  const speak = () => {
    const next = !spoken
    setSpoken(next)
    if (!next || typeof window === "undefined" || !window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") return
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(image.alt))
  }

  return (
    <div className="min-w-0 space-y-1.5" data-lesson5-figure={image.id}>
      <p className="text-xs font-semibold text-slate-800">{caption}</p>
      {failed ? (
        <div role="alert" className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-center text-xs text-red-950">
          <ImageOff className="h-5 w-5" />
          <p>这张示例暂时打不开。可以重试，已经写下的内容还在。</p>
          <Button type="button" size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => { setFailed(false); setRetry(count => count + 1) }}>
            <RefreshCw className="h-3 w-3" />
            重试加载
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-background p-1.5">
          <img
            src={src}
            alt={publicAlt}
            width={highQuality ? 768 : 256}
            height={highQuality ? 768 : 256}
            loading="lazy"
            decoding="async"
            data-lesson5-tier={tier}
            className="aspect-square w-full object-contain"
            onError={() => setFailed(true)}
          />
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        <Button
          ref={zoomRef}
          type="button"
          size="sm"
          variant="outline"
          className="h-7 gap-1 px-2 text-xs"
          aria-expanded={zoom}
          onClick={() => setZoom(true)}
        >
          <ZoomIn className="h-3 w-3" />
          放大
        </Button>
        <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-xs" aria-expanded={spoken} onClick={speak}>
          {spoken ? "收起画面描述" : "听画面描述"}
        </Button>
      </div>
      {spoken && <p role="status" className="text-xs leading-relaxed text-muted-foreground">{image.alt}</p>}
      {zoom && (
        <div role="dialog" aria-label={publicAlt} className="space-y-2 rounded-lg border bg-background p-2">
          <img
            src={image.web.url}
            alt={publicAlt}
            width={768}
            height={768}
            data-lesson5-tier="web"
            className="max-h-[70vh] w-full object-contain"
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setZoom(false)
              zoomRef.current?.focus()
            }}
          >
            关闭放大
          </Button>
        </div>
      )}
    </div>
  )
}

export function Lesson5ComparisonCaseView({
  bundle,
  demo,
  audience,
  onAction,
}: {
  bundle: Lesson5TeachingBundle
  demo: Lesson5TeacherDemoState
  audience: "teacher" | "student"
  onAction: (action: Lesson5TeacherDemoAction) => void
}) {
  const teachingCase = bundle.casesById[demo.caseId]
  const [leftId, rightId] = lesson5PairImageIds(teachingCase, demo.sameImageDrill)
  const left = bundle.imagesById[leftId]
  const right = bundle.imagesById[rightId]
  const sideName = teachingCase.reconstruction ? "教学重构" : "示例"
  const statuses = describeLesson5TeacherDemo(demo, true)
  const stripIds = demo.stripVisible && teachingCase.id === "lamp" ? lesson5LampStripIds(demo.placedTurnId) : null

  return (
    <article
      data-comparison-case={teachingCase.id}
      className="min-w-0 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 sm:p-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded bg-indigo-600 px-2 py-0.5 text-xs font-semibold text-white">
          {audience === "teacher" ? "课堂对照" : "看一组示例"}
        </span>
        <h3 className="text-sm font-bold">{teachingCase.title}</h3>
        <span className="text-xs text-muted-foreground">{teachingCase.mode}</span>
      </div>

      {audience === "teacher" && (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="切换教学对照">
          {CASE_BUTTONS.map(item => (
            <Button
              key={item.id}
              type="button"
              size="sm"
              variant={demo.caseId === item.id ? "default" : "outline"}
              className="h-8 whitespace-normal text-xs"
              aria-pressed={demo.caseId === item.id}
              onClick={() => onAction({ type: "switch-case", caseId: item.id })}
            >
              {item.label}
            </Button>
          ))}
        </div>
      )}

      <p className="mt-3 rounded-lg border bg-background p-3 text-sm leading-relaxed">
        <span className="font-semibold">先看图：</span>
        {teachingCase.question}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">示例只供对照，不会填进学生的回答。</p>

      <div className={`mt-3 ${LESSON5_COMPARE_GRID_CLASS}`}>
        <Lesson5TeachingFigure image={left} publicAlt={`教学对照 A`} caption={`${sideName} A`} highQuality={demo.highQuality} />
        <Lesson5TeachingFigure image={right} publicAlt={`教学对照 B`} caption={`${sideName} B`} highQuality={demo.highQuality} />
      </div>

      {demo.sameImageDrill && (
        <p className="mt-2 text-xs leading-relaxed text-amber-950">同一张图，保留过程记录，这一对不能计成一轮。当前演示轮次 {lesson5TeacherDemoRoundCount()}/2。</p>
      )}

      {audience === "teacher" && (
        <div className="mt-3 flex flex-wrap gap-2">
          {teachingCase.id === "lamp" && teachingCase.teachingOrder && (
            <>
              <Button type="button" size="sm" variant="outline" className="h-8 whitespace-normal text-xs" onClick={() => onAction({ type: "place-turn", imageId: "lamp-turn-bright" })}>
                用 A 放回四格
              </Button>
              <Button type="button" size="sm" variant="outline" className="h-8 whitespace-normal text-xs" onClick={() => onAction({ type: "place-turn", imageId: "lamp-turn" })}>
                用 B 放回四格
              </Button>
              <Button type="button" size="sm" variant="outline" className="h-8 whitespace-normal text-xs" onClick={() => onAction({ type: "keep-old" })}>
                试改后保留旧版
              </Button>
            </>
          )}
          <Button type="button" size="sm" variant="outline" className="h-8 whitespace-normal text-xs" onClick={() => onAction({ type: "same-image" })}>
            演示同一张再传一次
          </Button>
        </div>
      )}

      {demo.keptOld && (
        <p className="mt-2 text-sm text-amber-950">试改后保留了正式的转。教学四格仍用旧版。</p>
      )}

      {stripIds && (
        <section className="mt-3 space-y-2" aria-label="教学四格">
          <h4 className="text-sm font-semibold">放回四格</h4>
          <p className="text-xs text-muted-foreground">这是讲解用的四格，只在当前页面内存里，不替换学生现在的四格。</p>
          <div className={LESSON5_FOUR_GRID_CLASS}>
            {stripIds.map((imageId, index) => (
              <Lesson5TeachingFigure
                key={`${imageId}-${index}`}
                image={bundle.imagesById[imageId]}
                publicAlt="教学对照"
                caption={STRIP_CAPTIONS[index]}
                highQuality={demo.highQuality}
              />
            ))}
          </div>
        </section>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" className="h-8 gap-1 text-xs" aria-expanded={demo.notesOpen} onClick={() => onAction({ type: "toggle-notes" })}>
          <Eye className="h-3.5 w-3.5" />
          {demo.notesOpen ? "收起讲解依据" : "展开讲解依据"}
        </Button>
        <Button type="button" size="sm" variant="outline" className="h-8 gap-1 text-xs" aria-pressed={demo.highQuality} onClick={() => onAction({ type: "toggle-quality" })}>
          {demo.highQuality ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {demo.highQuality ? "改回缩略图" : "投影高清"}
        </Button>
        <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={() => onAction({ type: "reset-case" })}>
          重置本组
        </Button>
      </div>

      {demo.notesOpen && (
        <div className="mt-3 space-y-2 rounded-lg border bg-background p-3 text-sm leading-relaxed">
          <p><span className="font-semibold">画面依据：</span>{teachingCase.observe}</p>
          <p><span className="font-semibold">可以改的条件：</span>{teachingCase.change}</p>
          <p><span className="font-semibold">可以这样选：</span>{teachingCase.decision}</p>
          {teachingCase.id === "lamp" && (
            <p className="text-xs text-amber-950">制作时先有正式的转，过亮版是后来只改了台阶的光。课堂可以先看过亮的这张。优先放回的是正式的转。</p>
          )}
          {teachingCase.reconstruction && (
            <p className="text-xs text-muted-foreground">教学重构 A/B 来自同一张双联画，不要写成学生实际跑过两次生成。</p>
          )}
          {audience === "teacher" && [left, right].map(image => {
            const record = lesson5ProductionLookup(bundle, image.id)
            if (!record) return null
            return (
              <details key={image.id} className="rounded border bg-muted/30 p-2 text-xs">
                <summary className="cursor-pointer">{image.label}的制作记录</summary>
                <p className="mt-2">{record.inputsLabel}</p>
                <p className="mt-1">{record.note}</p>
                {record.prompt && <pre className="mt-2 whitespace-pre-wrap break-words font-sans">{record.prompt}</pre>}
              </details>
            )
          })}
        </div>
      )}

      {audience === "teacher" && (
        <ul className="mt-3 space-y-1 text-xs text-muted-foreground" aria-label="系统状态">
          {statuses.map(item => (
            <li key={item.label}>{item.label}：{item.level}。{item.fact}</li>
          ))}
        </ul>
      )}
    </article>
  )
}

export function Lesson5ComparisonCaseDeck({ stepId }: { stepId: Module2Lesson5StepId }) {
  const { isTeacherMode } = useModule2State()
  const {
    bundleStatus,
    bundle,
    bundleError,
    bundleMissingAssets,
    demo,
    retryCatalog,
    dispatchDemo,
  } = useLesson5TeacherSample()

  useEffect(() => {
    if (!isTeacherMode) return
    // 只在还没选定案例时按当前关给默认组；已经在讲的那一组由 reducer 留住。
    dispatchDemo({ type: "follow-step", stepId })
  }, [dispatchDemo, isTeacherMode, stepId])

  if (!isTeacherMode) return null
  if (bundleStatus === "loading" || bundleStatus === "idle") {
    return <p role="status" className="mb-4 text-sm text-muted-foreground">正在准备课堂对照……这一步还没有请求图片。</p>
  }
  if (bundleStatus === "error" || !bundle) {
    return (
      <section role="alert" className="mb-4 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-950">
        <p>{bundleError || "课堂对照暂时读不到。"}</p>
        {bundleMissingAssets.length > 0 && (
          <ul className="mt-2 list-disc pl-5 text-xs">
            {bundleMissingAssets.map(item => <li key={item}>{item}</li>)}
          </ul>
        )}
        <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => void retryCatalog()}>重试加载</Button>
      </section>
    )
  }

  return (
    <div className="mb-5">
      <Lesson5ComparisonCaseView bundle={bundle} demo={demo} audience="teacher" onAction={dispatchDemo} />
    </div>
  )
}

export function Lesson5SampleFold({ stepId }: { stepId: 1 | 2 | 3 }) {
  const { isTeacherMode } = useModule2State()
  const sample = useLesson5TeacherSample()
  const [open, setOpen] = useState(false)
  const [demo, setDemo] = useState<Lesson5TeacherDemoState>({
    ...LESSON5_TEACHER_DEMO_INITIAL,
    caseId: LESSON5_STUDENT_EXAMPLE_CASE[stepId],
  })
  const toggleRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open || isTeacherMode) return
    void sample.ensureCatalog()
  }, [isTeacherMode, open, sample.ensureCatalog])

  if (isTeacherMode) return null

  const closeOrOpen = () => {
    setOpen((current) => {
      const next = !current
      if (!next) queueMicrotask(() => toggleRef.current?.focus())
      return next
    })
  }

  return (
    <section className="mb-4 rounded-xl border bg-card p-3" aria-label="看一组示例">
      <button
        ref={toggleRef}
        type="button"
        className="text-sm font-semibold text-primary"
        aria-expanded={open}
        onClick={closeOrOpen}
      >
        {open ? "收起示例" : "看一组示例"}
      </button>
      {open && sample.bundleStatus === "loading" && <p role="status" className="mt-2 text-xs text-muted-foreground">正在读取这一组示例……</p>}
      {open && sample.bundleStatus === "error" && (
        <p role="alert" className="mt-2 text-xs text-red-700">{sample.bundleError || "这一组示例暂时打不开。"}</p>
      )}
      {open && sample.bundle && (
        <div className="mt-3">
          <Lesson5ComparisonCaseView
            bundle={sample.bundle}
            demo={demo}
            audience="student"
            onAction={(action) => {
              if (action.type === "place-turn" || action.type === "keep-old" || action.type === "same-image" || action.type === "switch-case" || action.type === "follow-step") {
                return
              }
              setDemo(current => reduceLesson5TeacherDemo(current, action))
            }}
          />
        </div>
      )}
    </section>
  )
}
