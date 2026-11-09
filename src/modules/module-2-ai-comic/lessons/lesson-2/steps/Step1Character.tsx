/**
 * 文件说明：课时 2 第 1 关「确定角色外观」。
 * 职责：填写称呼和 3—5 个特征，用四个便签查看原作与四句，并在小说或分镜相对本课 context 变化时显示复核条。下一关按钮放在右侧填写区下面。
 * 更新触发：第 1 关字段、复核条出现条件或进入下一关的缺项说明变化时，需要同步更新本文件。
 */

import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { acknowledgeModule2Lesson2Context, confirmModule2Lesson2Character } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import {
  snapshotModule2Lesson2Storyboard,
  storyboardSnapshotsEqual,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import type { Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { CharacterTraitsForm } from "@/modules/module-2-ai-comic/lessons/lesson-2/components/CharacterTraitsForm"
import { Lesson2ContinueButton, Lesson2StepHeader } from "@/modules/module-2-ai-comic/lessons/lesson-2/components/lesson2-chrome"
import { Lesson2KnowledgePanel } from "@/modules/module-2-ai-comic/lessons/lesson-2/components/Lesson2KnowledgePanel"
import { StoryReferencePanel } from "@/modules/module-2-ai-comic/lessons/lesson-2/components/StoryReferencePanel"
import { LESSON2_PARTS } from "@/modules/module-2-ai-comic/lessons/lesson-2/copy"
import { lesson2CharacterBlockReason } from "@/modules/module-2-ai-comic/lessons/lesson-2/guards"

function sourceIsConfirmed(portfolio: Module2Portfolio): boolean {
  const source = portfolio.sourceSnapshot
  if (!source || source.isTeachingSample) return false
  return portfolio.storyboard.confirmedAt !== null && portfolio.storyboard.sourceSnapshotId === source.id
}

function contextChanged(portfolio: Module2Portfolio): boolean {
  const lesson2 = portfolio.lesson2
  const source = portfolio.sourceSnapshot
  if (!lesson2) return false
  if ((source?.id ?? null) !== lesson2.context.sourceSnapshotId) return true
  return !storyboardSnapshotsEqual(lesson2.context.storyboardSnapshot, snapshotModule2Lesson2Storyboard(portfolio))
}

export default function Step1Character() {
  const { portfolio, updatePortfolio, flushPortfolio } = useModule2State()
  const navigate = useNavigate()
  const [error, setError] = useState("")
  if (!portfolio) return null
  const lesson2 = portfolio.lesson2
  const block = lesson2CharacterBlockReason(lesson2)
  const changed = contextChanged(portfolio)
  const confirmed = sourceIsConfirmed(portfolio)
  const remembered = lesson2
    ? portfolio.sourceHistory.find(item => item.id === lesson2.context.sourceSnapshotId) ?? (portfolio.sourceSnapshot?.id === lesson2.context.sourceSnapshotId ? portfolio.sourceSnapshot : null)
    : null

  const acknowledge = async () => {
    setError("")
    let failure = ""
    updatePortfolio((current) => {
      const result = acknowledgeModule2Lesson2Context(current)
      if (!result.ok) {
        failure = result.reason
        return current
      }
      return result.portfolio
    })
    if (failure) {
      setError(failure)
      return
    }
    try {
      await flushPortfolio()
    } catch {
      setError("还没有保存成功。请重试。")
    }
  }

  return (
    <div className="min-w-0">
      <Lesson2KnowledgePanel />
      {changed && lesson2 && (
        <section className="mb-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          <p>小说或四个画面和本课记下的设定不一样。</p>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="min-w-0">
              <p className="font-medium">本课记下的</p>
              <p className="break-words">{remembered ? remembered.storyTitle : "上一份小说"}</p>
              {LESSON2_PARTS.map(part => (
                <p key={part.id} className="mt-1 break-words">{part.label}：{lesson2.context.storyboardSnapshot[part.id]}</p>
              ))}
            </div>
            <div className="min-w-0">
              <p className="font-medium">现在的</p>
              <p className="break-words">{portfolio.sourceSnapshot?.storyTitle || "还没有小说"}</p>
              {LESSON2_PARTS.map(part => (
                <p key={part.id} className="mt-1 break-words">{part.label}：{portfolio.storyboard.frames[part.id].sceneSentence}</p>
              ))}
            </div>
          </div>
          <div className="mt-3">
            {confirmed ? (
              <Button type="button" className="h-auto max-w-full whitespace-normal" onClick={() => void acknowledge()}>已核对，继续使用这些设定</Button>
            ) : (
              <Button type="button" variant="outline" className="h-auto max-w-full whitespace-normal" onClick={() => navigate("/module/2/lesson/1")}>返回课时 1 核对</Button>
            )}
          </div>
          {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
        </section>
      )}
      <Lesson2StepHeader
        step={1}
        title="确定角色外观"
        lead="选出这个故事的主要角色，写下 3—5 个读者看得见的外观特征。约 10 分钟。"
      />
      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2">
        <StoryReferencePanel portfolio={portfolio} />
        <div className="min-w-0">
          <CharacterTraitsForm />
          <Lesson2ContinueButton
            enabled={block === "" && lesson2 !== null}
            toStep={2}
            label="进入下一关"
            hint={block}
            prepare={(current, now) => {
              const result = confirmModule2Lesson2Character(current, now)
              if (!result.ok) return { portfolio: current, error: result.reason }
              return { portfolio: result.portfolio, error: "" }
            }}
          />
        </div>
      </div>
    </div>
  )
}
