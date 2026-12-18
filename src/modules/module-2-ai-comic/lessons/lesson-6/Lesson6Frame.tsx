/**
 * 课时 6 共用的四关导航。学生由当前作品决定可到达的关卡，教学示例可任选一关。
 */
import type { ReactNode } from "react"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/shared/ui/button"
import { LESSON6_STEPS, type Lesson6Navigation } from "../../domains/portfolio/lesson6-navigation"
import { Module2InnerStepProgress } from "../../features/progress-ui/InnerStepProgress"
import styles from "./Lesson6Student.module.css"

const steps = LESSON6_STEPS.map(({ id, title }) => ({ id, label: title }))

export function Lesson6Frame({ current, view, nav, limit = steps.length, busy = false, error, go, actions, children }: {
  current: number
  view?: boolean
  nav?: Lesson6Navigation
  limit?: number
  busy?: boolean
  error?: string
  go: (target: number | "/module/2") => void
  actions?: ReactNode
  children: ReactNode
}) {
  const accessible = steps.map(s => s.id).filter(id => id <= limit)
  const completed = nav ? accessible.filter(id => id < limit || (id === 4 && nav.completed)) : []
  return (
    <>
      <div className="sticky z-30 border-b bg-white/95 py-2 backdrop-blur" style={{ top: "var(--module2-sticky-stack-height, 4rem)" }}>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 max-[380px]:gap-1 max-[380px]:px-2">
          <div className={styles.progress}>
            <h1 className="text-xs font-medium text-primary">课时 6 · {view ? "我的漫画" : "完成我的漫画"}</h1>
            <Module2InnerStepProgress steps={steps} currentStepId={current}
              completedStepIds={completed} accessibleStepIds={accessible} onStepClick={go} />
          </div>
          {actions}
          <Button variant="outline" size="sm" className="shrink-0 max-[380px]:px-2" aria-label="返回模块首页"
            disabled={busy} onClick={() => go("/module/2")}>
            <ArrowLeft className="size-4" /><span className="hidden md:inline">返回模块首页</span>
          </Button>
        </div>
        {error && <p role="alert" className="mx-auto max-w-7xl px-4 py-1 text-sm text-red-700">{error}</p>}
      </div>
      <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-5">
        {nav && !nav.lesson5Completed && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">
          {nav.lesson5Hint} 可以先完成第六课。
        </p>}
        <fieldset disabled={busy} className="min-w-0" aria-busy={busy}>{children}</fieldset>
      </div>
    </>
  )
}
