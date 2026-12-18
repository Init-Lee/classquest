/**
 * 文件说明：课时 6 学生关卡和「我的漫画」。按当前选图、试读与定稿证据校验直达路径。
 * 更新触发：可达关卡、换档、作者区与读者区的边界、试读和定稿规则变化。
 */
import { useCallback, useLayoutEffect, useState, type ReactNode } from "react"
import { ArrowRight, ImageOff, Maximize2 } from "lucide-react"
import { Link, Navigate, useLocation, useParams } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { useModule2State } from "../../app/providers/Module2Provider"
import {
  MODULE2_FOUR_PARTS, type FourPart, type Lesson6Composition, type Lesson6VisibleDraft, type Module2Portfolio,
} from "../../domains/portfolio/types"
import { lesson6VisibleDraft } from "../../domains/portfolio/lesson6-update"
import {
  LESSON6_STEPS, resolveLesson6Target, type Lesson6Navigation,
} from "../../domains/portfolio/lesson6-navigation"
import { Lesson6Frame } from "./Lesson6Frame"
import { checkLesson6Layout, drawLesson6Artwork } from "../../features/comic-export/comic-canvas"
import { Lesson6Example } from "./Lesson6Example"
import { Lesson6Artwork } from "./Lesson6Artwork"
import { Lesson6Editor } from "./Lesson6Editor"
import { Lesson6Trial, Lesson6Final } from "./Lesson6Tasks"
import { ComicReader } from "./Lesson6Views"
import { useLesson6Images, useLesson6Session, type Lesson6Session } from "./useLesson6Session"
import styles from "./Lesson6Student.module.css"

const parts = { opening: "起", development: "承", turn: "转", ending: "合" }

function DraftText({ draft }: { draft: Lesson6VisibleDraft }) {
  return (
    <details className="mt-4 rounded-lg border bg-white p-3 text-sm">
      <summary className="cursor-pointer font-medium text-primary">查看已保存的文字</summary>
      <p className="my-2 break-words font-semibold">{draft.title || "尚未取名"} {draft.byline}</p>
      {MODULE2_FOUR_PARTS.map(slot => (
        <p className="whitespace-pre-wrap break-words py-1" key={slot}><span className="mr-3 font-semibold">{parts[slot]}</span>{draft.captions[slot].text || "留白"}</p>
      ))}
    </details>
  )
}

interface RoomProps {
  portfolio: Module2Portfolio
  nav: Lesson6Navigation
  current: number
  view: boolean
}

function Frame({ nav, current, view, session, limit, children }: RoomProps & {
  session: Lesson6Session; limit: number; children: ReactNode
}) {
  return (
    <Lesson6Frame current={current} view={view} nav={nav} limit={limit}
      busy={session.busy} error={session.error} go={session.go}>
      {children}
    </Lesson6Frame>
  )
}

function Studio(props: RoomProps & { session: Lesson6Session }) {
  const { portfolio, current, session, nav, view } = props
  const { images, failure } = useLesson6Images(portfolio)
  const [slot, select] = useState<FourPart>("opening")
  const [adjusting, setAdjusting] = useState(false)
  const [read, setRead] = useState<Lesson6Composition | null>(null)
  const [reader, setReader] = useState<{ page: HTMLCanvasElement; work: Lesson6Composition | null }>()
  const closeReader = useCallback(() => {
    if (reader?.work) setRead(reader.work)
    setReader(undefined)
  }, [reader])
  const draft = lesson6VisibleDraft(portfolio)
  if (!images) return (
    <section className="mx-auto max-w-lg p-6">
      {failure ? <><p role="alert">{failure}</p><DraftText draft={draft} /></> : <p role="status">正在准备你的四格漫画…</p>}
    </section>
  )
  if (reader) return <ComicReader page={reader.page} close={closeReader} closeLabel={reader.work ? "交还作者" : current === 4 ? "返回作品" : "返回编辑"} />

  const issues = checkLesson6Layout(draft)
  const valid = issues.length === 0
  const limit = !valid ? 2 : read ? 3 : nav.furthest
  const showPage = (trial: boolean) => session.verified(async work => {
    const page = document.createElement("canvas")
    const problems = drawLesson6Artwork(page, work.draft, images)
    if (problems.length) throw new Error(problems[0])
    page.setAttribute("aria-label", [work.draft.title, work.draft.byline,
      ...MODULE2_FOUR_PARTS.map(key => work.draft.captions[key].text)].filter(Boolean).join("　"))
    setReader({ page, work: trial ? work : null })
  })
  const editor = <Lesson6Editor portfolio={portfolio} draft={draft} slot={slot} select={select}
    save={next => session.edit({ draft: next })} />
  const review = valid && !read && (current === 2 || current === 4) ? nav.review : ""
  return (
    <Frame {...props} limit={limit}>
      <div className={styles.split}>
        <section className={styles.stage} aria-label="我的漫画预览">
          <div className={styles.caption}>{current === 2 ? "我的四格" : current === 3 ? "当前版本" : "读者看到的作品"}</div>
          <Lesson6Artwork draft={draft} images={images} selected={slot} onSelect={current < 4 ? key => {
            select(key)
            if (current === 3) setAdjusting(true)
          } : undefined}
            className={styles.paper} />
          <button className={styles.expand} onClick={() => showPage(false)} disabled={!valid}><Maximize2 />预览整页</button>
        </section>
        <section className={styles.card}>
          {review && <p role="status" className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{review}</p>}
          {!valid && current === 4 && <div role="alert" className="mb-3 space-y-1 rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {issues.map(issue => <p key={issue}>{issue}</p>)}
            <p>原文字已保留。修改后就能预览整页。</p>
          </div>}
          {current === 2 && <div className="space-y-3">
            <div>
              <h2 className="text-xl font-bold">给我的漫画配字</h2>
              <p className="mt-1 text-sm text-slate-600">点选画面或序号来配字。姓名和四位班学号会显示在标题下方。</p>
            </div>
            {editor}
            {!valid && <p id="comic-layout-issue" role="alert" className="rounded-lg bg-amber-50 p-2.5 text-sm font-medium text-amber-950">{issues[0]}</p>}
            <Button className="w-full" aria-describedby={valid ? undefined : "comic-layout-issue"} disabled={!valid} onClick={() => session.go(3)}>请同桌来读<ArrowRight /></Button>
          </div>}
          {current === 3 && <Lesson6Trial portfolio={portfolio} session={session} issue={issues[0]}
            adjusting={adjusting} onAdjust={setAdjusting} read={read} start={() => showPage(true)} clear={() => setRead(null)} editor={editor} />}
          {current === 4 && <Lesson6Final portfolio={portfolio} session={session} valid={valid} complete={nav.completed} view={view} />}
        </section>
      </div>
    </Frame>
  )
}

function Room(props: RoomProps) {
  const { portfolio, nav, current } = props
  const session = useLesson6Session(portfolio)
  // 进入时把关。已在试读中改字的作者可暂时清空标题，仍能留在这里补写。
  const [entered] = useState(current <= nav.furthest)
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [])
  if (!entered || (current > 1 && !nav.started)) return <Navigate replace to={nav.path} />
  if (current === 1) return (
    <Frame {...props} session={session} limit={nav.furthest}>
      <Lesson6Example started={nav.started} foreign={!!portfolio.lesson6 && !nav.started}
        start={session.start} busy={session.busy} />
    </Frame>
  )
  return <Studio {...props} session={session} />
}

export default function Lesson6StudentPreview() {
  const { portfolio, loading, loadError, archiveSession, lesson6Nav: nav } = useModule2State()
  const { step } = useParams()
  const { pathname } = useLocation()
  if (!nav) return <Navigate replace to="/module/2" />
  if (loading || nav.loading) {
    return <p role="status" className="py-20 text-center text-sm text-muted-foreground">{loading ? "正在读取作品…" : nav.reason}</p>
  }

  const state = portfolio?.lesson6
  const draft = portfolio && state && state.basedOnSourceId === portfolio.sourceSnapshot?.id
    ? lesson6VisibleDraft(portfolio) : undefined
  if (!portfolio || !nav.canEnter || loadError) {
    return (
      <section className="mx-auto my-12 max-w-xl rounded-xl border bg-white p-6 shadow-sm">
        <p className="flex items-center gap-2 text-sm font-medium text-amber-800"><ImageOff className="size-4" />课时 6 · 完成我的漫画</p>
        <h1 className="mt-3 text-xl font-semibold">{nav.slot ? "先找回这一格的图片" : "先核对前面的作品"}</h1>
        <p className="mt-3 text-sm leading-6" role="alert">{loadError || nav.reason}</p>
        {draft && <DraftText draft={draft} />}
        <div className="mt-6 flex flex-wrap gap-2">
          {!loadError && nav.repairPath && <Button asChild><Link to={nav.repairPath}>{nav.repairLabel}<ArrowRight className="ml-2 size-4" /></Link></Button>}
          <Button asChild variant="outline"><Link to="/module/2">返回模块首页</Link></Button>
        </div>
      </section>
    )
  }

  const current = LESSON6_STEPS.find(task => String(task.id) === step)?.id
  const view = pathname === "/module/2/comic" && nav.completed
  if (!current && !view) return <Navigate replace to={resolveLesson6Target(nav)} />
  const key = JSON.stringify([archiveSession, portfolio.id, portfolio.sourceSnapshot?.id, pathname,
    portfolio.student.studentName, portfolio.student.classSeatCode,
    ...MODULE2_FOUR_PARTS.map(slot => portfolio.selectedVersions[slot])])
  return <Room key={key} portfolio={portfolio} nav={nav} current={current ?? 4} view={view} />
}
