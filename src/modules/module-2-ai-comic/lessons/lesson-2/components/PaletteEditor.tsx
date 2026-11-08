/**
 * 文件说明：课时 2 色卡编辑。
 * 职责：默认三格、最多五格。学生用选色器改颜色，可以写颜色名，不必手填十六进制。重复色不写入。
 * 更新触发：色卡格数、预置色说明或颜色名上限变化时，需要同步更新本文件。
 */

import { useState } from "react"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { setModule2Lesson2Palette } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import { canonicalizeModule2Hex } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import type { Lesson2PaletteColor } from "@/modules/module-2-ai-comic/domains/portfolio/types"

const EXTRA_COLORS = ["#7F8C8D", "#FFFFFF", "#1ABC9C", "#8E44AD", "#2980B9"]

function nextHex(palette: readonly Lesson2PaletteColor[]): string | null {
  const used = new Set(palette.map(color => canonicalizeModule2Hex(color.hex)).filter((hex): hex is string => hex !== null))
  return EXTRA_COLORS.find(hex => !used.has(hex)) ?? null
}

export function PaletteEditor() {
  const { portfolio, updatePortfolio } = useModule2State()
  const [error, setError] = useState("")
  const lesson2 = portfolio?.lesson2 ?? null
  const palette = lesson2?.appearance.palette ?? []
  const disabled = !lesson2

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

  return (
    <div className="min-w-0 space-y-3">
      <div>
        <p className="text-sm font-medium">色卡（3—5 个）</p>
        <p className="mt-1 text-sm text-muted-foreground">
          起步建议是 #34495E、#F2E8D5、#D8A66A，可以改成适合你故事的颜色。不必手写颜色代码。色卡是总体方向，不要求每一格都一样亮。
        </p>
      </div>
      <ul className="space-y-3">
        {palette.map((color, index) => {
          const hex = canonicalizeModule2Hex(color.hex) ?? "#000000"
          return (
            <li key={`${hex}-${index}`} className="flex min-w-0 flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor={`m2-l2-color-${index}`}>选择第 {index + 1} 个颜色</label>
              <input
                id={`m2-l2-color-${index}`}
                type="color"
                value={hex.toLowerCase()}
                disabled={disabled}
                className="h-10 w-14 shrink-0 cursor-pointer rounded-md border bg-background p-1"
                onChange={(event) => {
                  const next = palette.map((item, itemIndex) => itemIndex === index ? { ...item, hex: event.target.value } : item)
                  save(next)
                }}
              />
              <span className="h-8 w-8 shrink-0 rounded-md border" style={{ backgroundColor: hex }} aria-hidden="true" />
              <span className="text-xs text-muted-foreground">{hex}</span>
              <label className="sr-only" htmlFor={`m2-l2-color-name-${index}`}>第 {index + 1} 个颜色的名称</label>
              <Input
                id={`m2-l2-color-name-${index}`}
                value={color.label}
                maxLength={30}
                disabled={disabled}
                placeholder="颜色名，可选"
                className="min-w-0 w-full sm:w-40"
                onChange={(event) => {
                  const next = palette.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item)
                  save(next)
                }}
              />
              {palette.length > 3 && (
                <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => save(palette.filter((_, itemIndex) => itemIndex !== index))}>
                  删除
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      {palette.length < 5 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || nextHex(palette) === null}
          onClick={() => {
            const hex = nextHex(palette)
            if (!hex) return
            save([...palette, { hex, label: "" }])
          }}
        >
          再加一个颜色
        </Button>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  )
}
