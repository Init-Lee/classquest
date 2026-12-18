/**
 * 课时 6 教师讲解。只使用独立的教学示例，沿用学生四关的布局、选格、试读与定稿控件。
 * 退出课时释放位图和下载任务，跨关与回到模块首页时由教师会话保留本次讲解。
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { ArrowRight, Camera, Download, Maximize2 } from "lucide-react"
import { Navigate, useNavigate, useParams } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { MODULE2_FOUR_PARTS } from "../../domains/portfolio/types"
import { LESSON6_STEPS } from "../../domains/portfolio/lesson6-navigation"
import { checkLesson6TeachingLayout, drawLesson6TeachingArtwork } from "../../features/comic-export/comic-canvas"
import { buildLesson6TeachingFile, type Lesson6TeachingRecord } from "../../features/global-actions/lesson6-teacher-export"
import { Lesson6Artwork } from "./Lesson6Artwork"
import { Lesson6Editor } from "./Lesson6Editor"
import { Lesson6Example } from "./Lesson6Example"
import { Lesson6Frame } from "./Lesson6Frame"
import { Lesson6FinalForm, Lesson6TrialForm } from "./Lesson6Tasks"
import { ComicReader } from "./Lesson6Views"
import { useLesson6Teaching } from "./lesson6-teacher-context"
import { createTeachingSession, updateTeachingSession, type TeachingAction } from "./lesson6-teaching"
import { loadLesson6Sample, type Lesson6Sample } from "./teacher-sample"
import styles from "./Lesson6Student.module.css"

type Format = "jpg" | "html"

function useTeachingDownload(record: Lesson6TeachingRecord, images: ImageBitmap[]) {
  const pending = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState<Format>()
  const [error, setError] = useState("")
  useLayoutEffect(() => () => pending.current?.abort(), [])
  async function download(format: Format) {
    if (pending.current || (format === "jpg" && !record.finalized)) return
    const request = new AbortController()
    pending.current = request
    setBusy(format)
    setError("")
    try {
      const file = await buildLesson6TeachingFile(format, record, images, request.signal)
      request.signal.throwIfAborted()
      const url = URL.createObjectURL(file.blob)
      try {
        const link = document.createElement("a")
        link.href = url
        link.download = file.filename
        link.click()
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
      }
    } catch (reason) {
      if (!request.signal.aborted) setError(reason instanceof Error ? reason.message : "示范文件暂时无法下载，请重试。")
    } finally {
      if (!request.signal.aborted) {
        pending.current = null
        setBusy(undefined)
      }
    }
  }
  return { download, busy, error }
}

function TeachingFiles({ download }: { download: (format: Format) => void }) {
  return (
    <div className="space-y-3">
      <section className="space-y-2">
        <Button size="lg" className="w-full" onClick={() => download("jpg")}><Download />下载示范 JPG</Button>
        <p className="rounded-lg bg-blue-50 px-3 py-2 text-blue-950">
          <strong>班级展示墙 Board · JPG</strong><br />只发整张漫画，帖子标题写作品名。学生的图片带姓名和四位班学号，只发本班。
        </p>
      </section>
      <section className="space-y-1.5">
        <Button variant="outline" className="w-full border-green-500 text-green-800" onClick={() => download("html")}>
          <Camera />下载教学演示快照 HTML
        </Button>
        <p><strong>Moodle 作业 · HTML</strong> 含试读反馈、作品说明和三项目标，单独交给老师。</p>
      </section>
      <p className="rounded-lg bg-slate-50 px-3 py-2 text-slate-700">
        <strong>自己备份 · 学习包</strong> 学生保存 .cqpack，换电脑时导入。教师演示只留在内存中，不生成学习包。
      </p>
    </div>
  )
}

function TeachingRoom({ sample, current }: { sample: Lesson6Sample; current: number }) {
  const navigate = useNavigate()
  const [saved, save] = useLesson6Teaching()
  const [initial] = useState(() => createTeachingSession(sample))
  const state = saved ?? initial
  const { slot, record, trial } = state
  const { draft, confirmed, finalized, feedback, statement } = record
  const images = useMemo(() => sample.panels.map(panel => panel.image), [sample])
  const { busy, error, download } = useTeachingDownload(record, images)
  const [adjusting, setAdjusting] = useState(false)
  const [reader, setReader] = useState<{ page: HTMLCanvasElement; reading: boolean }>()
  const [problem, setProblem] = useState("")
  const go = (target: number | "/module/2") => navigate(typeof target === "number" ? "/module/2/lesson/6/step/" + target : target)
  const dispatch = useCallback((action: TeachingAction) => {
    save(previous => updateTeachingSession(previous ?? initial, action))
  }, [initial, save])
  const close = useCallback(() => {
    if (reader?.reading) dispatch({ type: "returned" })
    setReader(undefined)
  }, [dispatch, reader])

  const issue = checkLesson6TeachingLayout(draft)[0]
  const ready = confirmed && !!statement.trim()
  const open = (reading: boolean) => {
    const page = document.createElement("canvas")
    const message = drawLesson6TeachingArtwork(page, draft, images)[0]
    if (message) { setProblem(message); return }
    setProblem("")
    page.setAttribute("aria-label", [draft.title, ...MODULE2_FOUR_PARTS.map(key => draft.captions[key].text)].filter(Boolean).join("　"))
    setReader({ page, reading })
  }
  const select = (next: typeof slot) => save(previous => ({ ...(previous ?? initial), slot: next }))
  const editor = <Lesson6Editor sample={sample} draft={draft} slot={slot} select={select}
    save={next => { dispatch({ type: "draft", draft: next, adjusting: current === 3 }); return true }} />

  const action = <Button variant="outline" size="sm" aria-label="下载示例快照" title="下载示例快照"
    disabled={!!busy || !!issue} onClick={() => download("html")} className="shrink-0 border-green-500 px-2 text-green-800 sm:px-3">
    <Camera className="size-4" /><span className="hidden sm:inline">{busy === "html" ? "生成中…" : "下载示例快照"}</span>
  </Button>
  return (
    <Lesson6Frame current={current} go={go} busy={!!busy} actions={action}
      error={error || problem || (current === 1 && issue ? issue + "请到第 2 关调整后再下载示例快照。" : undefined)}>
      {current === 1 ? (
        <Lesson6Example foreign={false} started={false} busy={!!busy} teacherSample={sample}
          teacherView={state.example} onTeacherViewChange={example => save(previous => ({ ...(previous ?? initial), example }))}
          start={() => go(2)} />
      ) : (
        <div className={styles.split}>
          <section className={styles.stage} aria-label="教学漫画预览">
            <div className={styles.caption}>{current === 2 ? "排版示范" : current === 3 ? "试读示范" : "读者看到的作品"}</div>
            <Lesson6Artwork draft={draft} images={images} selected={slot} draw={drawLesson6TeachingArtwork}
              onSelect={current === 4 ? undefined : key => {
                select(key)
                if (current === 3) setAdjusting(true)
              }} className={styles.paper} />
            <button className={styles.expand} onClick={() => open(false)} disabled={!!issue}><Maximize2 />预览整页</button>
          </section>
          <section className={styles.card}>
            {current === 2 && <div className="space-y-3">
              <div>
                <h2 className="text-xl font-bold">给我的漫画配字</h2>
                <p className="mt-1 text-sm text-slate-600">点第 2 格，试试用两句对话说出陈叔叔的顾虑。</p>
              </div>
              {editor}
              {issue && <p role="alert" className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">{issue}</p>}
              <Button className="w-full" disabled={!!issue} onClick={() => go(3)}>请同桌来读<ArrowRight /></Button>
            </div>}
            {current === 3 && <Lesson6TrialForm teaching previous={!!record.before} read={trial === "returned"}
              currentRead={trial !== "needed"} currentReflection={confirmed} readyToConfirm={ready}
              start={() => open(true)} editor={editor} issue={issue} adjusting={adjusting} onAdjust={setAdjusting}
              reflectionDraft={feedback} statement={statement}
              edit={change => dispatch("reflectionDraft" in change
                ? { type: "feedback", value: change.reflectionDraft } : { type: "statement", value: change.statement })}
              confirm={() => dispatch({ type: "confirm" })} leave={() => go(2)} next={() => go(4)} />}
            {current === 4 && <Lesson6FinalForm teaching valid={!issue} complete={finalized} ready={ready} go={go}
              confirm={() => dispatch({ type: "finalize" })}>
              <TeachingFiles download={download} />
            </Lesson6FinalForm>}
          </section>
        </div>
      )}
      {reader && <ComicReader page={reader.page} close={close}
        closeLabel={reader.reading ? "交还作者" : current === 4 ? "返回作品" : "返回编辑"} />}
    </Lesson6Frame>
  )
}

export default function Lesson6TeacherPreview() {
  const { step } = useParams()
  const current = LESSON6_STEPS.find(s => String(s.id) === step)?.id
  const [sample, setSample] = useState<Lesson6Sample>()
  const [error, setError] = useState("")
  const [attempt, retry] = useState(0)
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [current])
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let loaded: Lesson6Sample | undefined
    const release = () => loaded?.panels.forEach(panel => panel.image.close())
    async function prepare() {
      await document.fonts.ready
      signal.throwIfAborted()
      loaded = await loadLesson6Sample(signal)
      if (signal.aborted) release()
      else setSample(loaded)
    }
    void prepare().catch(reason => {
      if (!signal.aborted) setError(reason instanceof Error ? reason.message : "示范图片暂时无法打开。")
    })
    return () => { controller.abort(); release() }
  }, [attempt])
  if (!current) return <Navigate replace to="/module/2/lesson/6/step/1" />
  if (sample) return <TeachingRoom key={current} current={current} sample={sample} />
  return (
    <div className="mx-auto my-16 max-w-lg space-y-3 px-4 text-center">
      <p role="status">{error || "正在准备《关灯这件事》的四幅画…"}</p>
      {error && <Button onClick={() => { setError(""); retry(n => n + 1) }}>重新加载</Button>}
    </div>
  )
}
