/**
 * 文件说明：第 1 关同图三读。教师复用讲解页的示范图，学生独立加载示范后开始本人作品。
 * 更新触发：示范语句、课堂问题、版本切换或原文阅读规则变化。
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { ArrowRight, BookOpen, Check, Lightbulb, Maximize2, Projector } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { cn } from "@/shared/utils/cn"
import { COMIC_HEIGHT, COMIC_WIDTH, comicPanelRect, drawComicPage } from "../../features/comic-export/comic-canvas"
import { loadLesson6Sample, type Lesson6Sample } from "./teacher-sample"
import { SHORTENED_THIRD_CAPTION } from "./Lesson6Controls"
import { Lesson6Projection } from "./Lesson6Projection"
import { PanelDetail } from "./Lesson6Views"
import styles from "./Lesson6Student.module.css"

const versions = [
  { key: "A", name: "只看图", question: "他最后把灯关掉了吗？你从哪一格看出来的？" },
  { key: "B", name: "搬进原文", question: "现在，你先看人物的表情，还是先读下面的文字？" },
  { key: "C", name: "留下短句", question: "哪句话让你明白，他为什么改变了主意？" },
] as const

function ExamplePage({ sample, version, shortened }: {
  sample: Lesson6Sample; version: number; shortened: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [detail, setDetail] = useState<number | null>(null)
  useLayoutEffect(() => {
    const panels = sample.panels.map(({ image, original, caption }, index) => ({
      image, text: version === 0 ? "" : version === 1 ? original : shortened && index === 2 ? SHORTENED_THIRD_CAPTION : caption,
    }))
    const page = canvas.current!
    drawComicPage(page, { title: sample.title, panels }, version === 1 ? "original" : "comic")
    page.setAttribute("aria-label", [sample.title, ...panels.map(panel => panel.text)].filter(Boolean).join("　"))
  }, [sample, version, shortened])
  return (
    <section className={styles.stage} aria-label="示范漫画">
      <div className={styles.caption}>示范作品 · {versions[version].name}</div>
      <div className={styles.paper}>
        <canvas ref={canvas} role="img" width={COMIC_WIDTH} height={COMIC_HEIGHT} className="block w-full" />
        {sample.panels.map((panel, index) => {
          const { x, y, width, height } = comicPanelRect(index)
          return <button key={index} className="absolute cursor-zoom-in hover:ring-2 hover:ring-primary"
            aria-label={"放大第 " + (index + 1) + " 格，" + panel.alt} onClick={() => setDetail(index)}
            style={{ left: x * 100 / COMIC_WIDTH + "%", top: y * 100 / COMIC_HEIGHT + "%",
              width: width * 100 / COMIC_WIDTH + "%", height: height * 100 / COMIC_HEIGHT + "%" }} />
        })}
      </div>
      <button className={styles.expand} onClick={() => setDetail(0)}>
        {version === 1 ? <><BookOpen />展开原文</> : <><Maximize2 />放大看图</>}
      </button>
      {detail !== null && <PanelDetail sample={sample} initial={detail} original={version === 1} close={() => setDetail(null)} />}
    </section>
  )
}

type ExampleView = { version: number; shortened: boolean }

export function Lesson6Example({ foreign, started, start, busy, teacherSample, teacherView, onTeacherViewChange }: {
  foreign: boolean; started: boolean; start: (backedUp: boolean) => void; busy: boolean
  teacherSample?: Lesson6Sample
  teacherView?: ExampleView
  onTeacherViewChange?: (view: ExampleView) => void
}) {
  const [studentSample, setSample] = useState<Lesson6Sample>()
  const sample = teacherSample ?? studentSample
  const [failure, setFailure] = useState("")
  const [attempt, setAttempt] = useState(0)
  const [view, setView] = useState<ExampleView>({ version: 0, shortened: false })
  const { version, shortened } = teacherSample && teacherView ? teacherView : view
  const changeView = teacherSample && onTeacherViewChange ? onTeacherViewChange : setView
  const [projecting, setProjecting] = useState(false)
  const projectionButton = useRef<HTMLButtonElement>(null)
  const [backedUp, setBackedUp] = useState(false)
  useEffect(() => {
    if (teacherSample) return
    const controller = new AbortController()
    let loaded: Lesson6Sample | undefined
    const release = () => loaded?.panels.forEach(panel => panel.image.close())
    void loadLesson6Sample(controller.signal).then(value => {
      loaded = value
      if (controller.signal.aborted) release()
      else setSample(value)
    }).catch(error => {
      if (!controller.signal.aborted) setFailure(error instanceof Error ? error.message : "示范加载失败。")
    })
    return () => { controller.abort(); release() }
  }, [attempt, teacherSample])

  function closeProjection() {
    setProjecting(false)
    requestAnimationFrame(() => projectionButton.current?.focus({ preventScroll: true }))
  }

  return (
    <div className={styles.split}>
      {sample ? <ExamplePage sample={sample} version={version} shortened={shortened} /> :
        <div className={styles.stage} role="status">
          <div className="p-8 text-center">{failure || "正在准备示范漫画…"}
            {failure && <Button variant="outline" className="ml-2" onClick={() => { setFailure(""); setAttempt(attempt + 1) }}>重试</Button>}
          </div>
        </div>}
      <section className={cn(styles.card, teacherSample ? "space-y-4" : "space-y-5")}>
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-primary">第 1 关 · 看示范</p>
            {teacherSample && (
              <Button ref={projectionButton} type="button" variant="outline" size="sm" aria-haspopup="dialog"
                className="border-blue-200 text-blue-700 hover:bg-blue-50 hover:text-blue-800"
                disabled={busy} onClick={() => setProjecting(true)}>
                <Projector className="size-4" />投影演示
              </Button>
            )}
          </div>
          <h2 className="my-2 text-2xl font-bold">同一组图，读三遍</h2>
          <p className="text-sm leading-6 text-slate-600">来回切换这三个版本，看看文字能帮读者弄懂什么。</p>
        </div>
        <div role="group" aria-label="选择示范版本" className="space-y-2">
          {versions.map(({ key, name }, index) => (
            <button key={key} type="button" aria-pressed={index === version} disabled={!sample}
              className={cn("flex w-full items-center gap-3 rounded-xl border text-left font-medium hover:border-blue-300 aria-pressed:border-blue-400 aria-pressed:bg-blue-50 aria-pressed:text-blue-800",
                teacherSample ? "px-3 py-2.5" : "p-3")}
              onClick={() => changeView({ version: index, shortened })}>
              <span className={cn("grid size-7 place-items-center rounded-lg text-sm font-semibold",
                version === index ? "bg-primary text-white" : "bg-slate-100 text-slate-600")}>{key}</span>
              {name}{version === index && <Check className="ml-auto size-5 text-primary" />}
            </button>
          ))}
        </div>
        <div className="flex gap-2 rounded-xl bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
          <Lightbulb className="size-5 shrink-0 text-amber-600" />
          <div aria-live="polite">
            <p>{versions[version].question}</p>
            {version === 2 && <button type="button" onClick={() => changeView({ version, shortened: !shortened })} className="mt-2 font-semibold underline underline-offset-4">
              {shortened ? "恢复第三格后半句" : "试着拿掉第三格后半句"}
            </button>}
          </div>
        </div>
        {!teacherSample && foreign && <div className="space-y-2 rounded-lg border border-amber-300 p-3 text-sm">
          <p>原作已更换。先在右上角保存学习包，以后可导入找回旧稿。开始新作会替换本机的旧排版和试读记录。</p>
          <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={backedUp}
            onChange={event => setBackedUp(event.target.checked)} />我已另存旧稿，开始新作</label>
        </div>}
        <Button type="button" size="lg" className="w-full" disabled={busy || (!teacherSample && foreign && !backedUp)} onClick={() => start(backedUp)}>
          {teacherSample ? "示范排版配字" : started ? "回到我的漫画" : "开始排我的漫画"}<ArrowRight />
        </Button>
      </section>
      {teacherSample && projecting && (
        <Lesson6Projection sample={teacherSample} version={versions[version].key} shortened={shortened} close={closeProjection} />
      )}
    </div>
  )
}
