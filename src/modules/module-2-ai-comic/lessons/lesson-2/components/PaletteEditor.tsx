/**
 * 文件说明：课时 2 色卡编辑。
 * 职责：默认展示三格空位、最多五格。学生自己选颜色，可以写颜色名，不必手填十六进制。色卡下面提供一段可复制的外部配色提示词。点过复制只记在课时 2，不请求模型，也不把回复填进色卡。
 * 更新触发：色卡格数、自选说明、复制提示词的记住方式或颜色名上限变化时，需要同步更新本文件。
 */

import { useState } from "react"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { markModule2Lesson2PalettePromptCopied, setModule2Lesson2Palette } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import { canonicalizeModule2Hex } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { buildModule2Lesson2PalettePrompt } from "@/modules/module-2-ai-comic/lessons/lesson-2/palette-prompt"
import type { Lesson2PaletteColor } from "@/modules/module-2-ai-comic/domains/portfolio/types"

const MIN_SLOTS = 3
const MAX_SLOTS = 5
/** 只给还没选的选色器一个控件初值，不写入档案，也不当建议色展示。 */
const UNSELECTED_PICKER_VALUE = "#808080"

export function PaletteEditor() {
  const { portfolio, updatePortfolio } = useModule2State()
  const [error, setError] = useState("")
  const [copyNotice, setCopyNotice] = useState("")
  const [slotCount, setSlotCount] = useState(MIN_SLOTS)
  const lesson2 = portfolio?.lesson2 ?? null
  const palette = lesson2?.appearance.palette ?? []
  const disabled = !lesson2
  const visible = Math.min(MAX_SLOTS, Math.max(MIN_SLOTS, palette.length, slotCount))
  const chosen = new Set(
    palette.map(color => canonicalizeModule2Hex(color.hex)).filter((hex): hex is string => hex !== null),
  )
  const prompt = buildModule2Lesson2PalettePrompt(portfolio)

  const save = (next: Lesson2PaletteColor[]) => {
    const hexes = next.map(color => canonicalizeModule2Hex(color.hex))
    if (hexes.some(hex => hex === null)) {
      setError("这个颜色不能使用。")
      return
    }
    if (new Set(hexes).size !== hexes.length) {
      setError("这个颜色已经有了，请换一个。")
      return
    }
    setError("")
    updatePortfolio((current) => {
      const result = setModule2Lesson2Palette(current, next)
      if (!result.ok) {
        setError(result.reason)
        return current
      }
      return result.portfolio
    })
  }

  const copyPrompt = async () => {
    const now = new Date().toISOString()
    updatePortfolio((current) => {
      const result = markModule2Lesson2PalettePromptCopied(current, now)
      return result.ok ? result.portfolio : current
    })
    try {
      await navigator.clipboard.writeText(prompt)
      setCopyNotice("提示词已复制。请粘贴到你常用的 AI 工具。看完建议后，回到这里自己选颜色。")
    } catch {
      setCopyNotice("没有复制成功。提示词就在上面，可以自己选中复制。")
    }
  }
  const alreadyCopied = Boolean(lesson2?.palettePromptCopiedAt)

  return (
    <div className="min-w-0 space-y-3">
      <div>
        <p className="text-sm font-medium">色卡（3—5 个）</p>
        <p className="mt-1 text-sm text-muted-foreground">
          请自己选适合这篇小说的颜色。可以写颜色名，不必手填颜色代码。
        </p>
        {chosen.size < MIN_SLOTS && (
          <p className="mt-1 text-sm text-muted-foreground">还要选满 3 个不同的颜色，才能进入下一关。</p>
        )}
      </div>
      <ul className="space-y-3">
        {Array.from({ length: visible }, (_, index) => {
          const color = palette[index]
          const chosenHex = color ? canonicalizeModule2Hex(color.hex) : null
          const isNextEmpty = !color && index === palette.length
          const pickerValue = (chosenHex ?? UNSELECTED_PICKER_VALUE).toLowerCase()
          return (
            <li key={`slot-${index}`} className="flex min-w-0 flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor={`m2-l2-color-${index}`}>选择第 {index + 1} 个颜色</label>
              <input
                id={`m2-l2-color-${index}`}
                type="color"
                value={pickerValue}
                disabled={disabled || (!color && !isNextEmpty)}
                className="h-10 w-14 shrink-0 cursor-pointer rounded-md border bg-background p-1"
                onChange={(event) => {
                  if (!color) {
                    save([...palette, { hex: event.target.value, label: "" }])
                    return
                  }
                  const next = palette.map((item, itemIndex) => itemIndex === index ? { ...item, hex: event.target.value } : item)
                  save(next)
                }}
              />
              {chosenHex ? (
                <span className="h-8 w-8 shrink-0 rounded-md border" style={{ backgroundColor: chosenHex }} aria-hidden="true" />
              ) : (
                <span className="h-8 w-8 shrink-0 rounded-md border border-dashed bg-muted" aria-hidden="true" />
              )}
              <span className="text-xs text-muted-foreground">{chosenHex ?? "未选择"}</span>
              <label className="sr-only" htmlFor={`m2-l2-color-name-${index}`}>第 {index + 1} 个颜色的名称</label>
              <Input
                id={`m2-l2-color-name-${index}`}
                value={color?.label ?? ""}
                maxLength={30}
                disabled={disabled || !color}
                placeholder="颜色名，可选"
                className="min-w-0 w-full sm:w-40"
                onChange={(event) => {
                  if (!color) return
                  const next = palette.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item)
                  save(next)
                }}
              />
              {color && palette.length > MIN_SLOTS && (
                <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => save(palette.filter((_, itemIndex) => itemIndex !== index))}>
                  删除
                </Button>
              )}
              {!color && visible > MIN_SLOTS && index === visible - 1 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() => setSlotCount(Math.max(MIN_SLOTS, visible - 1))}
                >
                  删除
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      {visible < MAX_SLOTS && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => setSlotCount(count => Math.min(MAX_SLOTS, Math.max(count, palette.length) + 1))}
        >
          再加一个颜色
        </Button>
      )}
      <div className="space-y-2 rounded-md border p-3">
        <p className="text-sm font-medium">向外部 AI 要配色建议</p>
        <p className="text-sm text-muted-foreground">
          复制提示词后，粘贴到你常用的 AI 工具。本页不会请求模型，也不会把回复填进色卡。看完建议后，回到这里自己选颜色。
        </p>
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/40 p-3 text-sm">{prompt}</pre>
        <Button type="button" variant="outline" size="sm" onClick={() => void copyPrompt()}>
          复制提示词
        </Button>
        {(copyNotice || alreadyCopied) && (
          <p role="status" className="text-sm">
            {copyNotice || "提示词已经复制过。看完建议后，回到这里自己选颜色。"}
          </p>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  )
}
