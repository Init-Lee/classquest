/**
 * 文件说明：模块 2 首页。
 * 职责：介绍模块目标，按实际完成情况展示六课时进度、续学入口和阶段快照。课时 5 待补时另列课时 6 入口。教师按口令进入独立演示，课时 6 从第 1 关起讲。
 * 更新触发：课时开放状态、课卡徽章与标题、首页续学入口、课卡按钮文案、课卡阶段快照、教师入口或身份登记策略变化时，需要同步更新本文件。
 */

import { lazy, Suspense, useState } from "react"
import { ArrowRight, CheckCircle2, Eye, GraduationCap, Images, Info, Lock } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card"
import { Input } from "@/shared/ui/input"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  canAccessModule2Lesson,
  isModule2LessonAvailable,
  MODULE2_LESSON_REGISTRY,
} from "@/modules/module-2-ai-comic/app/lesson-registry"
import { verifyModule2TeacherPassphrase } from "@/modules/module-2-ai-comic/constants/teacher-passphrase"
import { Lesson1StageSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/Lesson1StageSnapshotButton"
import { Lesson2StageSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/Lesson2StageSnapshotButton"
import { Lesson3StageSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/Lesson3StageSnapshotButton"
import { Lesson4StageSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/Lesson4StageSnapshotButton"
import { Lesson5StageSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/Lesson5StageSnapshotButton"
import { getModule2LessonCardSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/lesson1-stage-snapshot"
import { getModule2Lesson2CardSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/lesson2-stage-snapshot"
import { getModule2Lesson3CardSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/lesson3-stage-snapshot"
import { getModule2Lesson4CardSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/lesson4-stage-snapshot"
import { getModule2Lesson5CardSnapshotButton } from "@/modules/module-2-ai-comic/features/global-actions/lesson5-stage-snapshot"
import { MODULE2_CONFIG } from "@/modules/module-2-ai-comic/module.config"
import { resolveModule2HomeContinue } from "@/modules/module-2-ai-comic/pages/module2-home-continue"

const Lesson6Downloads = lazy(() => import("../lessons/lesson-6/Lesson6Downloads"))
const LESSON1_ENTRY = "/module/2/lesson/1"

/** 没有本机档案时课卡只写课时号；有档案后与模块一相同：已完成、进行中、未解锁、待开发。 */
function module2LessonCardBadge(
  hasArchive: boolean,
  lessonId: number,
  available: boolean,
  complete: boolean,
  accessible: boolean,
): string {
  if (!hasArchive) return `课时 ${lessonId}`
  if (complete) return "已完成"
  if (accessible) return "进行中"
  if (available) return "未解锁"
  return "待开发"
}

function module2LessonCardBadgeVariant(
  hasArchive: boolean,
  available: boolean,
  complete: boolean,
  accessible: boolean,
): "default" | "secondary" | "success" {
  if (!hasArchive) return available ? "default" : "secondary"
  if (complete) return "success"
  if (accessible) return "default"
  return "secondary"
}

function TeacherModeEntry() {
  const { enterTeacherMode } = useModule2State()
  const navigate = useNavigate()
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [showInput, setShowInput] = useState(false)

  const handleEnter = () => {
    if (verifyModule2TeacherPassphrase(password)) {
      enterTeacherMode()
      navigate("/module/2")
      return
    }
    setError("口令错误，请重试")
    setPassword("")
  }

  return (
    <Card className="mx-auto max-w-md border-amber-200 bg-amber-50">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-amber-800">
          <GraduationCap className="h-5 w-5" />
          教师讲解模式
        </CardTitle>
        <CardDescription className="text-amber-700/80">
          可浏览课时 1—6。进入课时 6 第 1 关可打开投影演示。演示不写入学生本机档案。
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!showInput ? (
          <Button
            variant="outline"
            className="w-full border-amber-400 text-amber-800 hover:bg-amber-100"
            onClick={() => setShowInput(true)}
          >
            <Eye className="mr-2 h-4 w-4" />
            进入讲解模式
          </Button>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="module2-teacher-passphrase" className="text-sm font-medium text-amber-800">请输入教师口令</label>
              <Input
                id="module2-teacher-passphrase"
                type="password"
                placeholder="输入口令后按回车"
                value={password}
                onChange={event => { setPassword(event.target.value); setError("") }}
                onKeyDown={event => { if (event.key === "Enter") handleEnter() }}
                autoFocus
                className="border-amber-300 focus:border-amber-500"
              />
              {error && <p className="text-xs text-red-600">{error}</p>}
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 text-xs"
                onClick={() => { setShowInput(false); setPassword(""); setError("") }}
              >
                取消
              </Button>
              <Button
                className="flex-1 bg-amber-500 text-xs text-white hover:bg-amber-600"
                onClick={handleEnter}
                disabled={!password}
              >
                确认进入
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default function Module2HomePage() {
  const { portfolio, isTeacherMode, loading, loadError, lesson6Nav, archiveSession } = useModule2State()
  const navigate = useNavigate()
  const homeContinue = resolveModule2HomeContinue(isTeacherMode ? null : portfolio, lesson6Nav)
  const hasArchive = Boolean(portfolio) || isTeacherMode

  if (loading && !isTeacherMode) {
    return <div className="py-24 text-center text-sm text-muted-foreground">正在读取本机学习档案...</div>
  }

  const completedLessons = new Set(MODULE2_LESSON_REGISTRY
    .filter(lesson => lesson.isComplete(portfolio, lesson6Nav))
    .map(lesson => lesson.id))

  return (
    <div className="mx-auto w-full max-w-7xl space-y-10 px-4 py-8">
      <section className="space-y-3 py-6 text-center">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
          <Images className="h-4 w-4" />
          七年级 · 模块二
        </div>
        <h1 className="text-3xl font-bold">{MODULE2_CONFIG.subtitle}</h1>
        <p className="mx-auto max-w-2xl text-sm leading-relaxed text-muted-foreground">
          从模块一完成的小说出发，选出起、承、转、合四个关键画面，确定角色与视觉风格，
          再借助外部 AI 绘图工具生成、比较和修改，完成一部属于自己的四格漫画。
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={() => navigate(isTeacherMode ? LESSON1_ENTRY : homeContinue.path)}>
            {isTeacherMode ? "浏览课时 1" : homeContinue.label}
            <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
          {lesson6Nav?.canEnter && !lesson6Nav.lesson5Completed && (
            <Button variant="outline" size="lg" className="border-blue-300 text-primary" onClick={() => navigate(lesson6Nav.path)}>
              {lesson6Nav.completed ? "我的漫画" : "先把四格排成漫画"}
              <ArrowRight className="size-4" />
            </Button>
          )}
        </div>
        {!isTeacherMode && homeContinue.hint && (
          <p className="text-xs text-muted-foreground">{homeContinue.hint}</p>
        )}
        {lesson6Nav?.slot && lesson6Nav.repairPath && (
          <p role="status" className="text-sm text-amber-900">
            {lesson6Nav.reason} <Link className="font-semibold underline underline-offset-4" to={lesson6Nav.repairPath}>{lesson6Nav.repairLabel}</Link>
          </p>
        )}
        {!isTeacherMode && !portfolio && !loadError && (
          <p className="text-xs text-muted-foreground">已有学习包请用右上角的「导入学习包」。</p>
        )}
        {!isTeacherMode && loadError && (
          <p className="text-xs text-destructive">{loadError}</p>
        )}
        {!portfolio && <p className="text-xs text-muted-foreground">首次进入不需要先登记身份。第 1 关会根据你的小说文件核对班级与姓名。</p>}
      </section>

      <Card className="mx-auto max-w-3xl border-dashed bg-muted/30">
        <CardContent className="flex gap-3 pt-6 text-sm text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          {isTeacherMode ? (
            <p>点击「浏览本课」选择课时。进入课时 6 后，先在第 1 关看《关灯这件事》，也可以打开投影演示。点击关卡编号可直接示范排版、试读和定稿。</p>
          ) : <p>
            学习记录保存在这台电脑上。换电脑或下次上课前，请用右上角的「保存学习包」备份，回来后用「导入学习包」接着做。
            课时 6 定稿后，下载 JPG 发到班级展示墙，下载 HTML 阶段快照交作业。
          </p>}
        </CardContent>
      </Card>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">本模块包含 6 个课时</h2>
          {!isTeacherMode && portfolio && (
            <span className="text-sm font-medium text-muted-foreground" role="status">
              已完成 {completedLessons.size}/{MODULE2_LESSON_REGISTRY.length} 个课时
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {MODULE2_LESSON_REGISTRY.map((lesson) => {
            const sixth = lesson.id === 6 ? lesson6Nav : undefined
            const available = isModule2LessonAvailable(lesson.id)
            const accessible = canAccessModule2Lesson(portfolio, lesson.id, isTeacherMode, sixth)
            const complete = completedLessons.has(lesson.id)
            const snapshotButton = lesson.id === 5
              ? getModule2Lesson5CardSnapshotButton(lesson.id, { available, completed: complete })
              : lesson.id === 4
              ? getModule2Lesson4CardSnapshotButton(lesson.id, { available, completed: complete })
              : lesson.id === 3
                ? getModule2Lesson3CardSnapshotButton(lesson.id, { available, completed: complete })
                : lesson.id === 2
                  ? getModule2Lesson2CardSnapshotButton(lesson.id, { available, completed: complete })
                  : getModule2LessonCardSnapshotButton(lesson.id, { available, completed: complete })
            const badge = isTeacherMode && accessible ? "可讲解"
              : lesson.id === 5 && lesson6Nav?.canEnter && !lesson6Nav.lesson5Completed ? "待补"
              : sixth?.loading ? "验图中"
              : sixth?.canEnter && !sixth.started ? "可进入"
              : module2LessonCardBadge(hasArchive, lesson.id, available, complete, accessible)
            const showActions = hasArchive && accessible
            const title = (
              <CardTitle className={hasArchive ? "text-base" : "mt-2 text-base"}>
                {hasArchive ? `课时 ${lesson.id}：${lesson.title}` : lesson.title}
              </CardTitle>
            )
            return (
              <Card key={lesson.id} className={!available ? "opacity-65" : ""}>
                <CardHeader className={hasArchive ? undefined : "pb-3"}>
                  <div className="flex items-center justify-between">
                    <Badge variant={module2LessonCardBadgeVariant(hasArchive, available, complete, accessible)}>
                      {badge}
                    </Badge>
                    {!hasArchive
                      ? !available && <Lock className="h-4 w-4 text-muted-foreground" />
                      : complete
                        ? <CheckCircle2 className="h-4 w-4 text-green-600" />
                        : !accessible && <Lock className="h-4 w-4 text-muted-foreground" />}
                  </div>
                  {sixth && showActions ? (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-3 max-[350px]:[&>h3]:text-sm">
                      {title}
                      <span role="status" className="text-xs leading-5 text-primary">{sixth.previewLabel}</span>
                    </div>
                  ) : title}
                  <CardDescription className={hasArchive ? undefined : "text-xs"}>{lesson.subtitle}</CardDescription>
                  {sixth && hasArchive && !accessible && (
                    <p className="pt-1 text-xs leading-5 text-amber-800" role="status">
                      {sixth.previewLabel}
                    </p>
                  )}
                </CardHeader>
                {sixth && hasArchive && !accessible && sixth.repairPath && (
                  <CardContent>
                    <Button asChild variant="outline" className="w-full">
                      <Link to={sixth.repairPath}>{sixth.repairLabel}</Link>
                    </Button>
                  </CardContent>
                )}
                {showActions && (
                  <CardContent className="space-y-2">
                    <Button variant="outline" className="w-full" onClick={() => navigate(lesson.id === 1 ? LESSON1_ENTRY : (sixth?.path ?? lesson.path))}>
                      {sixth ? sixth.label : isTeacherMode ? "浏览本课" : complete ? "查看本课" : "进入课时"}
                    </Button>
                    {sixth?.completed && !isTeacherMode && (
                      <Suspense fallback={<p className="text-xs text-slate-500">正在准备下载入口…</p>}>
                        <Lesson6Downloads key={archiveSession} cardOnly />
                      </Suspense>
                    )}
                    {lesson.id !== 6 && snapshotButton.visible && portfolio && (
                      <div>
                        {lesson.id === 5 ? (
                          <Lesson5StageSnapshotButton
                            mode={isTeacherMode ? "teacher" : "student"}
                            enabled={snapshotButton.enabled}
                            disabledHint={snapshotButton.hint}
                            className="w-full"
                          />
                        ) : lesson.id === 4 ? (
                          <Lesson4StageSnapshotButton
                            mode={isTeacherMode ? "teacher" : "student"}
                            enabled={snapshotButton.enabled}
                            disabledHint={snapshotButton.hint}
                            className="w-full"
                          />
                        ) : lesson.id === 3 ? (
                          <Lesson3StageSnapshotButton
                            mode={isTeacherMode ? "teacher" : "student"}
                            enabled={snapshotButton.enabled}
                            disabledHint={snapshotButton.hint}
                            className="w-full"
                          />
                        ) : lesson.id === 2 ? (
                          <Lesson2StageSnapshotButton
                            mode={isTeacherMode ? "teacher" : "student"}
                            enabled={snapshotButton.enabled}
                            disabledHint={snapshotButton.hint}
                            className="w-full"
                          />
                        ) : (
                          <Lesson1StageSnapshotButton
                            portfolio={portfolio}
                            enabled={snapshotButton.enabled}
                            disabledHint={snapshotButton.hint}
                            className="w-full"
                          />
                        )}
                        {!snapshotButton.enabled && (
                          <p className="mt-1 text-xs text-muted-foreground">{snapshotButton.hint}</p>
                        )}
                      </div>
                    )}
                  </CardContent>
                )}
              </Card>
            )
          })}
        </div>
      </section>

      <Card className="bg-muted/30">
        <CardContent className="pt-6">
          <h2 className="mb-3 text-sm font-semibold">闯关须知</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />请先在模块一「我的小说」下载自己的小说，课时 1 第 1 关会用到它。</li>
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />图片在课堂指定的外部 AI 工具中生成；本模块负责规划画面、记录提示词与版本、比较修改。</li>
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />每关完成后才会解锁下一关；完成按钮只代表信息填写齐全，作品质量由老师和你一起检查。</li>
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />每课完成后，可以在本课卡片下载阶段快照交作业。快照不能恢复进度，系统初看不是成绩。</li>
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />{isTeacherMode ? "教师可任选课时和关卡，学生按自己的作品进度进入。课时 6 示范文件不含学生身份。" : "确认第四课初版、四格图片齐全后，可以先进入课时 6。课时 5 剩余的任务仍要完成。"}</li>
          </ul>
        </CardContent>
      </Card>

      {isTeacherMode ? (
        <Card className="bg-amber-50">
          <CardContent className="pt-6 text-sm text-amber-900">
            教师讲解模式使用独立演示状态，演示操作不会写入、覆盖或清除本机学生档案。
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-muted" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-background px-4 text-xs text-muted-foreground">教师入口</span>
            </div>
          </div>
          <TeacherModeEntry />
        </>
      )}
    </div>
  )
}
