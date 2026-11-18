/**
 * 文件说明：模块 2 课时 3 教师讲解模式演示横幅与第 4 批对照挂载位。
 * 职责：在教师讲解模式下清晰说明当前为独立内存演示状态，一切操作不会写入学生本机数据库或学习包；同时为第 4 批《关灯这件事》6 图载入、C1—C4 四组对照面板与演示上传预留干净的挂载插槽，确保第 3 批教师模式进入四关顺畅渲染不崩溃。
 * 更新触发：第 4 批接入完整教师样例载入按钮与 C1—C4 对照组件时，直接在本组件或对应插槽扩展，无需改动学生端四关主体布局。
 */

import { GraduationCap } from "lucide-react"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"

export function Lesson3TeacherDemoBanner({
  extraSlot,
}: {
  /** 预留给第 4 批挂载「载入讲解样例」与关卡对应对照面板的干净插槽。 */
  extraSlot?: React.ReactNode
}) {
  const { isTeacherMode, portfolio } = useModule2State()
  if (!isTeacherMode) return null

  const hasLoadedSample = portfolio?.sourceSnapshot?.isTeachingSample === true && portfolio.lesson3 !== null

  return (
    <section
      aria-label="教师讲解模式说明"
      className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" />
          <div className="space-y-1">
            <p className="font-semibold text-amber-950">
              教师讲解模式 · 课时 3 演示视图
            </p>
            <p className="text-xs leading-relaxed text-amber-900/90">
              {hasLoadedSample
                ? "当前展示《关灯这件事》课堂讲解样例，仅保存在当前页面内存中，不会写入学生本机档案。"
                : "当前为内存空白演示表单，可自由切换第 1—4 关讲解流程，演示操作不会写入学生本机档案。"}
            </p>
          </div>
        </div>
      </div>
      {extraSlot && <div className="mt-3 border-t border-amber-200 pt-3">{extraSlot}</div>}
    </section>
  )
}
