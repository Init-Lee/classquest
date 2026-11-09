/**
 * 文件说明：课时 2 角色称呼、外观特征和可选配角说明。
 * 职责：默认三行特征，最多五行。写入已有的角色修改函数，不去空白去重之前的编辑原文。没有课时 2 时只显示空框。
 * 更新触发：特征行数、配角说明或字段上限变化时，需要同步更新本文件。
 */

import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  setModule2Lesson2CharacterLabel,
  setModule2Lesson2CharacterTraits,
  setModule2Lesson2SupportingNote,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"

function traitRows(traits: readonly string[]): string[] {
  if (traits.length >= 3) return [...traits]
  return [...traits, ...Array.from({ length: 3 - traits.length }, () => "")]
}

export function CharacterTraitsForm() {
  const { portfolio, updatePortfolio } = useModule2State()
  const lesson2 = portfolio?.lesson2 ?? null
  const disabled = !lesson2
  const rows = traitRows(lesson2?.character.traits ?? [])

  return (
    <div className="min-w-0 space-y-4">
      <div className="space-y-2">
        <label htmlFor="m2-l2-character-label" className="text-sm font-medium">角色称呼</label>
        <p className="text-sm text-muted-foreground">故事的主人公。用故事里的叫法即可。</p>
        <Input
          id="m2-l2-character-label"
          value={lesson2?.character.label ?? ""}
          maxLength={80}
          disabled={disabled}
          onChange={(event) => {
            const message = document.getElementById("m2-l2-character-error")
            updatePortfolio((current) => {
              const result = setModule2Lesson2CharacterLabel(current, event.target.value)
              if (!result.ok) {
                if (message) message.textContent = result.reason
                return current
              }
              if (message) message.textContent = ""
              return result.portfolio
            })
          }}
        />
        <p id="m2-l2-character-error" role="alert" className="text-sm text-red-600" />
      </div>
      <div className="space-y-2">
        <p className="text-sm font-medium">看得见的外观特征（3—5 个）</p>
        <p className="text-sm text-muted-foreground">空行和重复的不计数。性格请写成能画出来的样子。</p>
        {rows.map((trait, index) => (
          <div key={index} className="flex min-w-0 items-center gap-2">
            <label className="sr-only" htmlFor={`m2-l2-trait-${index}`}>特征 {index + 1}</label>
            <Input
              id={`m2-l2-trait-${index}`}
              value={trait}
              maxLength={120}
              disabled={disabled}
              className="min-w-0"
              onChange={(event) => {
                const next = rows.map((item, itemIndex) => itemIndex === index ? event.target.value : item)
                updatePortfolio((current) => {
                  const result = setModule2Lesson2CharacterTraits(current, next)
                  return result.ok ? result.portfolio : current
                })
              }}
            />
            {rows.length > 3 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                disabled={disabled}
                onClick={() => {
                  const next = rows.filter((_, itemIndex) => itemIndex !== index)
                  updatePortfolio((current) => {
                    const result = setModule2Lesson2CharacterTraits(current, next)
                    return result.ok ? result.portfolio : current
                  })
                }}
              >
                删除
              </Button>
            )}
          </div>
        ))}
        {rows.length < 5 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => {
              updatePortfolio((current) => {
                const result = setModule2Lesson2CharacterTraits(current, [...rows, ""])
                return result.ok ? result.portfolio : current
              })
            }}
          >
            再加一条特征
          </Button>
        )}
      </div>
      <div className="space-y-2">
        <label htmlFor="m2-l2-supporting" className="text-sm font-medium">重要配角（可选）</label>
        <Textarea
          id="m2-l2-supporting"
          value={lesson2?.character.supportingNote ?? ""}
          maxLength={500}
          disabled={disabled}
          placeholder="如果需要和主角区分，写一句看得见的差别。没有可以留空。"
          onChange={(event) => {
            const value = event.target.value
            updatePortfolio((current) => {
              const result = setModule2Lesson2SupportingNote(current, value)
              return result.ok ? result.portfolio : current
            })
          }}
        />
      </div>
    </div>
  )
}
