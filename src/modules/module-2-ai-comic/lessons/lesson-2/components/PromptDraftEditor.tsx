/**
 * 文件说明：课时 2 第 3 关第 1 小步「整理提示词」。
 * 职责：只放一个可编辑文本框。第一次进入由第 3 关按当前角色、风格和颜色填入；学生可以直接改。这一步不复制，按钮只有「重置提示词」。重置按当前设定重算并写回这一个框，不先展开另一份全文。前面的设定变了只留一句短提醒，不改框里已有的字。
 * 更新触发：提示词标题、说明、重置或设定变更提醒变化时，需要同步更新本文件。
 */

import { useEffect, useState } from "react"
import { Button } from "@/shared/ui/button"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { setModule2Lesson2PromptDraft } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import { buildModule2Lesson2PromptDraft } from "@/modules/module-2-ai-comic/lessons/lesson-2/prompt-draft"

/** 记下上次和框里文字对齐时的组装结果。只用来判断要不要提醒，重置不读它。 */
const ALIGNED_PREFIX = "classquest.module2.lesson2.promptAligned."

function readAlignedSuggestion(portfolioId: string): string | null {
  if (!portfolioId) return null
  try {
    return sessionStorage.getItem(ALIGNED_PREFIX + portfolioId)
  } catch {
    return null
  }
}

function writeAlignedSuggestion(portfolioId: string, suggestion: string): void {
  if (!portfolioId) return
  try {
    sessionStorage.setItem(ALIGNED_PREFIX + portfolioId, suggestion)
  } catch {
    // 记不住对齐结果时，框里的提示词仍然保留。
  }
}

export function PromptDraftEditor() {
  const { portfolio, updatePortfolio } = useModule2State()
  const [notice, setNotice] = useState("")
  const lesson2 = portfolio?.lesson2 ?? null
  const portfolioId = portfolio?.id ?? ""
  const disabled = !lesson2
  const suggestion = lesson2
    ? buildModule2Lesson2PromptDraft({
      label: lesson2.character.label,
      traits: lesson2.character.traits,
      words: lesson2.appearance.words,
      palette: lesson2.appearance.palette,
    })
    : ""
  const draft = lesson2?.promptDraft ?? ""
  const aligned = readAlignedSuggestion(portfolioId)
  const settingsChanged = draft !== "" && draft !== suggestion && (aligned === null || aligned !== suggestion)

  useEffect(() => {
    if (!lesson2 || draft !== suggestion) return
    writeAlignedSuggestion(portfolioId, suggestion)
  }, [lesson2, draft, suggestion, portfolioId])

  const writeDraft = (value: string, doneNotice = "") => {
    updatePortfolio((current) => {
      const result = setModule2Lesson2PromptDraft(current, value)
      if (!result.ok) {
        setNotice(result.reason)
        return current
      }
      if (doneNotice) setNotice(doneNotice)
      return result.portfolio
    })
  }

  const resetToCurrent = () => {
    if (!lesson2) return
    writeDraft(suggestion, "已按当前设定重置提示词。")
  }

  return (
    <div className="min-w-0 space-y-3">
      <div className="space-y-2">
        <label htmlFor="m2-l2-prompt-draft" className="text-sm font-medium">提示词</label>
        <p className="text-sm text-muted-foreground">已按前面填写的角色、风格和颜色整理好，可以直接改。</p>
        <Textarea
          id="m2-l2-prompt-draft"
          value={draft}
          maxLength={8000}
          disabled={disabled}
          rows={8}
          className="max-w-full whitespace-pre-wrap break-words"
          onChange={(event) => writeDraft(event.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" className="h-auto max-w-full whitespace-normal" disabled={disabled} onClick={resetToCurrent}>
          重置提示词
        </Button>
        {settingsChanged && (
          <p className="text-sm text-muted-foreground">前面的设定变了，需要的话点重置。</p>
        )}
      </div>
      {notice && <p role="status" className="text-sm">{notice}</p>}
    </div>
  )
}
