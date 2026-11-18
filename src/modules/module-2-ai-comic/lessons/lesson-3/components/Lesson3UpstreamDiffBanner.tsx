/**
 * 文件说明：模块 2 课时 3 前课来源与共同设定变更复核横幅。
 * 职责：当学生已有第 1 关确认快照（contextConfirmation !== null），但后来回到课时 1 或课时 2 修改了小说原作、起/承分镜句、共同设定或角色参考图时，醒目列出具体变化项，说明本课已有草稿与图片均已完整保留，并引导重新核对，绝不自动清空已有内容。
 * 更新触发：当 computeModule2Lesson3UpstreamDiff 的差异项增减、复核跳转入口或说明文案变化时，需要同步更新本文件。
 */

import { AlertTriangle } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import {
  computeModule2Lesson3UpstreamDiff,
  type Module2Lesson3GateOptions,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import type { Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { buildLesson3UpstreamChangedLabels } from "@/modules/module-2-ai-comic/lessons/lesson-3/guards"

export function Lesson3UpstreamDiffBanner({
  portfolio,
  gateOptions,
  currentStep,
}: {
  portfolio: Module2Portfolio
  gateOptions: Module2Lesson3GateOptions
  currentStep: 1 | 2 | 3 | 4
}) {
  const navigate = useNavigate()
  const changedItems = buildLesson3UpstreamChangedLabels(portfolio, gateOptions)
  if (changedItems.length === 0) return null
  const diff = computeModule2Lesson3UpstreamDiff(portfolio, gateOptions)

  return (
    <section
      role="status"
      aria-label="前课设定变更提醒"
      className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-semibold">检测到前课内容相比你上次在本课确认时发生了以下变化：</p>
          <ul className="list-disc space-y-1 pl-5 text-xs sm:text-sm">
            {changedItems.map(item => (
              <li key={item} className="break-words">{item}</li>
            ))}
          </ul>
          <p className="text-xs leading-relaxed text-amber-900/90">
            你在本课已经写下的画面描述、提示词草稿和上传的图片版本都已完整保留，不会被清空。请核对最新设定后重新确认沿用。
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {currentStep !== 1 && !diff.prerequisiteInvalid && (
              <Button
                type="button"
                size="sm"
                className="h-auto whitespace-normal"
                onClick={() => navigate("/module/2/lesson/3/step/1")}
              >
                前往第 1 关重新确认沿用
              </Button>
            )}
            {diff.prerequisiteInvalid && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-auto whitespace-normal"
                  onClick={() => navigate("/module/2/lesson/1/step/3")}
                >
                  回课时 1 检查分镜
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-auto whitespace-normal"
                  onClick={() => navigate("/module/2/lesson/2/step/4")}
                >
                  回课时 2 检查共同设定
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
