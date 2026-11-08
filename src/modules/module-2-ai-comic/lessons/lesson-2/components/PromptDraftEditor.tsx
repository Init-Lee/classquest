/**
 * 文件说明：课时 2 提示词草稿编辑。
 * 职责：展示可修改的草稿，提供复制和按当前设定重新整理。草稿已经手改时，覆盖前先确认。字段不一致时只提醒。
 * 更新触发：复制、重新整理或提醒文案变化时，需要同步更新本文件。
 */

import { useState } from "react"
import { Button } from "@/shared/ui/button"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { setModule2Lesson2PromptDraft } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import {
  buildModule2Lesson2PromptDraft,
  lesson2PromptDraftNeedsAttention,
} from "@/modules/module-2-ai-comic/lessons/lesson-2/prompt-draft"

export function PromptDraftEditor() {
  const { portfolio, updatePortfolio } = useModule2State()
  const [notice, setNotice] = useState("")
  const [confirming, setConfirming] = useState(false)
  const lesson2 = portfolio?.lesson2 ?? null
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
  const needsAttention = lesson2PromptDraftNeedsAttention(draft, suggestion)

  const writeDraft = (value: string) => {
    setConfirming(false)
    updatePortfolio((current) => {
      const result = setModule2Lesson2PromptDraft(current, value)
      if (!result.ok) {
        setNotice(result.reason)
        return current
      }
      return result.portfolio
    })
  }

  const copyDraft = async () => {
    if (!draft) {
      setNotice("还没有可以复制的提示词。")
      return
    }
    try {
      await navigator.clipboard.writeText(draft)
      setNotice("提示词已复制。请粘贴到你使用的绘图工具。复制不等于已经发送。")
    } catch {
      setNotice("没有复制成功，请在草稿里自行全选复制。")
    }
  }

  const reorganize = () => {
    if (!lesson2) return
    if (draft === "" || draft === suggestion) {
      writeDraft(suggestion)
      setNotice("已按当前设定整理提示词。")
      return
    }
    setConfirming(true)
  }

  return (
    <div className="min-w-0 space-y-3">
      <div className="space-y-2">
        <label htmlFor="m2-l2-prompt-draft" className="text-sm font-medium">提示词草稿</label>
        <p className="text-sm text-muted-foreground">可以先改再复制。这只是草稿，还不是某张图实际使用的提示词。</p>
        {needsAttention && (
          <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            角色、特征、视觉词或颜色和这份草稿不一致，草稿可能要调整。已写好的文字不会自动被覆盖。
          </p>
        )}
        <Textarea
          id="m2-l2-prompt-draft"
          value={draft}
          maxLength={8000}
          disabled={disabled}
          rows={10}
          className="min-h-40 whitespace-pre-wrap break-words"
          onChange={(event) => writeDraft(event.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="h-auto max-w-full whitespace-normal" disabled={disabled} onClick={() => void copyDraft()}>
          复制提示词
        </Button>
        <Button type="button" variant="outline" className="h-auto max-w-full whitespace-normal" disabled={disabled} onClick={reorganize}>
          按当前设定重新整理
        </Button>
      </div>
      {confirming && (
        <div className="space-y-2 rounded-lg border p-3">
          <p className="text-sm">按当前设定重新整理会覆盖你改过的提示词草稿。</p>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/40 p-3 text-sm">{suggestion}</pre>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => { writeDraft(suggestion); setNotice("已用当前设定覆盖草稿。") }}>覆盖草稿</Button>
            <Button type="button" variant="outline" onClick={() => setConfirming(false)}>先不覆盖</Button>
          </div>
        </div>
      )}
      {notice && <p role="status" className="text-sm">{notice}</p>}
    </div>
  )
}
