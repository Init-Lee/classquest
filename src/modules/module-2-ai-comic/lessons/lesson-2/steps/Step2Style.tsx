/**
 * 文件说明：课时 2 第 2 关「确定配色与风格」。
 * 职责：左列只放上一课带来的视觉词和较矮的选择理由；右列放空的色卡、配色提示词和进入下一关。宽屏两列，窄屏先左后右。
 * 更新触发：两列内容、理由高度、进入下一关的位置，或复制提示词与填色门禁变化时，需要同步更新本文件。
 */

import { useEffect, useRef, useState } from "react"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  clearUnconfirmedModule2Lesson2StarterPalette,
  confirmModule2Lesson2Appearance,
  setModule2Lesson2VisualReason,
  setModule2Lesson2VisualWords,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import { normalizeModule2Lesson2List } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { PaletteEditor } from "@/modules/module-2-ai-comic/lessons/lesson-2/components/PaletteEditor"
import { Lesson2ContinueButton, Lesson2StepHeader } from "@/modules/module-2-ai-comic/lessons/lesson-2/components/lesson2-chrome"
import { lesson2StyleContinueBlockReason } from "@/modules/module-2-ai-comic/lessons/lesson-2/guards"

export default function Step2Style() {
  const { portfolio, updatePortfolio } = useModule2State()
  const [custom, setCustom] = useState("")
  const [wordError, setWordError] = useState("")
  const starterPaletteChecked = useRef(false)
  useEffect(() => {
    if (starterPaletteChecked.current || !portfolio?.lesson2) return
    starterPaletteChecked.current = true
    updatePortfolio(current => clearUnconfirmedModule2Lesson2StarterPalette(current))
  }, [portfolio, updatePortfolio])
  if (!portfolio) return null
  const lesson2 = portfolio.lesson2
  const words = lesson2?.appearance.words ?? []
  const normalized = normalizeModule2Lesson2List(words)
  const block = lesson2StyleContinueBlockReason(lesson2)

  const addWord = () => {
    const word = custom.trim()
    if (!word) {
      setWordError("请先写一个视觉词。")
      return
    }
    if (word.length > 30) {
      setWordError("一个视觉词请控制在 30 个字以内。")
      return
    }
    const next = normalizeModule2Lesson2List([...words, word])
    if (next.length > 3) {
      setWordError("最多 3 个视觉词，请先删除一个。")
      return
    }
    if (next.length === normalized.length) {
      setWordError("这个词已经有了。")
      return
    }
    setWordError("")
    setCustom("")
    updatePortfolio((current) => {
      const result = setModule2Lesson2VisualWords(current, next)
      return result.ok ? result.portfolio : current
    })
  }

  return (
    <div className="min-w-0">
      <Lesson2StepHeader
        step={2}
        title="确定配色与风格"
        lead="这是上一课的初步方向，本课可以调整。约 7 分钟。"
      />
      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <div className="space-y-2">
            <p className="text-sm font-medium">视觉词（2—3 个，可以自己写）</p>
            {words.length === 0 ? (
              <p className="text-sm text-muted-foreground">还没有视觉词</p>
            ) : (
              <div className="flex min-w-0 flex-wrap gap-2">
                {words.map((word, index) => (
                  <span key={`${word}-${index}`} className="inline-flex max-w-full items-center gap-1 rounded-md bg-secondary px-2 py-1 text-sm">
                    <span className="min-w-0 break-words">{word}</span>
                    <button
                      type="button"
                      className="shrink-0 rounded px-1 text-xs text-muted-foreground hover:text-foreground"
                      aria-label={`删除视觉词${word}`}
                      onClick={() => updatePortfolio(current => {
                        const result = setModule2Lesson2VisualWords(current, current.lesson2?.appearance.words.filter((_, item) => item !== index) ?? [])
                        return result.ok ? result.portfolio : current
                      })}
                    >
                      删除
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex min-w-0 flex-wrap gap-2">
              <label className="sr-only" htmlFor="m2-l2-custom-word">自己写一个视觉词</label>
              <Input id="m2-l2-custom-word" value={custom} maxLength={30} className="min-w-0 w-full sm:w-48" onChange={event => setCustom(event.target.value)} />
              <Button type="button" variant="outline" onClick={addWord}>加入这个词</Button>
            </div>
            {wordError && <p role="alert" className="text-sm text-red-600">{wordError}</p>}
          </div>
          <div className="space-y-2">
            <label htmlFor="m2-l2-style-reason" className="text-sm font-medium">选择理由</label>
            <p className="text-sm text-muted-foreground">这些颜色和画风怎样帮助表达故事？</p>
            <Textarea
              id="m2-l2-style-reason"
              value={lesson2?.appearance.reason ?? ""}
              maxLength={1000}
              rows={3}
              className="min-h-[4.5rem]"
              disabled={!lesson2}
              onChange={(event) => updatePortfolio(current => {
                const result = setModule2Lesson2VisualReason(current, event.target.value)
                return result.ok ? result.portfolio : current
              })}
            />
          </div>
        </div>
        <div className="min-w-0">
          <PaletteEditor />
          <Lesson2ContinueButton
            enabled={block === "" && lesson2 !== null}
            toStep={3}
            label="进入下一关"
            hint={block}
            prepare={(current, now) => {
              const result = confirmModule2Lesson2Appearance(current, now)
              if (!result.ok) return { portfolio: current, error: result.reason }
              return { portfolio: result.portfolio, error: "" }
            }}
          />
        </div>
      </div>
    </div>
  )
}
