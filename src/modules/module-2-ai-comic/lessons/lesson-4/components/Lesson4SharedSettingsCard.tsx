/**
 * 文件说明：模块 2 课时 4 四格共同设定结构化展示与本课就地微调卡片。
 * 职责：继承课时 3 有效共同设定（getModule2Lesson3EffectiveSettings），按清晰结构化表单项展示与微调：角色固定特征（主要角色名称 + 3—5 条独立外观特征）、关键道具/时代背景与配角补充说明、风格预设与补充词（2—3 个）、色调氛围色卡（3—5 个 #RRGGBB + 氛围名称）及固定画面禁用元素提示；写入 lesson4.workingSharedSettings，显示「本课已微调」标记与「恢复原设定」按钮，绝不反写课时 2 或课时 3。
 * 更新触发：当课时 4 共同设定结构化表单项、预设风格词、色卡校验或与课时 3 原设定对照逻辑调整时，需要同步更新本文件与页面回归测试。
 */

import { useState } from "react"
import { Ban, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Textarea } from "@/shared/ui/textarea"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  canonicalizeModule2Hex,
  normalizeModule2Lesson2List,
  normalizeModule2Lesson2Text,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { getModule2Lesson3EffectiveSettings } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  getModule2Lesson4EffectiveSettings,
  isModule2Lesson4SettingsModified,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  resetModule2Lesson4WorkingSharedSettings,
  setModule2Lesson4WorkingSharedSettings,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import type { Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { LESSON2_KEEP, LESSON2_VARY } from "@/modules/module-2-ai-comic/lessons/lesson-2/copy"

const PRESET_STYLE_WORDS = [
  "清晰线条",
  "冷暖对比",
  "柔和水彩",
  "低饱和色",
  "黑白线描",
  "强明暗",
  "温暖手绘",
  "细腻线稿",
] as const

const FALLBACK_CANDIDATE_HEXES = [
  "#3B82F6",
  "#F59E0B",
  "#10B981",
  "#6366F1",
  "#EC4899",
  "#1E293B",
  "#F8FAFC",
  "#8B5CF6",
] as const

const FORBIDDEN_ELEMENTS_SUMMARY =
  "不在图内生成中文对白气泡、旁白文字、标题水印，也不把多格拼在同一张图里（自动写入提示词约束）"

interface EditablePaletteRow {
  rawHex: string
  label: string
}

function buildInitialTraitsDraft(traits: readonly string[]): string[] {
  const copy = [...traits]
  while (copy.length < 3) copy.push("")
  return copy.slice(0, 5)
}

function buildInitialPaletteDraft(palette: readonly { hex: string; label: string }[]): EditablePaletteRow[] {
  const rows: EditablePaletteRow[] = palette.slice(0, 5).map(item => ({
    rawHex: canonicalizeModule2Hex(item.hex) ?? item.hex.toUpperCase(),
    label: item.label,
  }))
  const used = new Set(rows.map(r => canonicalizeModule2Hex(r.rawHex)).filter(Boolean))
  for (const hex of FALLBACK_CANDIDATE_HEXES) {
    if (rows.length >= 3) break
    if (!used.has(hex)) {
      used.add(hex)
      rows.push({ rawHex: hex, label: "" })
    }
  }
  return rows
}

function normalizeTypedHexOnBlur(raw: string): string {
  const trimmed = raw.trim()
  if (/^[0-9a-fA-F]{3}$/.test(trimmed) || /^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return canonicalizeModule2Hex(`#${trimmed}`) ?? raw
  }
  return canonicalizeModule2Hex(trimmed) ?? trimmed
}

export function Lesson4SharedSettingsCard({
  portfolio,
  compact = false,
  editable = false,
  onEditingChange,
}: {
  portfolio: Module2Portfolio
  compact?: boolean
  editable?: boolean
  onEditingChange?: (editing: boolean) => void
}) {
  const { updatePortfolio } = useModule2State()
  const effective = getModule2Lesson4EffectiveSettings(portfolio)
  const upstreamLesson3 = getModule2Lesson3EffectiveSettings(portfolio)
  const modified = isModule2Lesson4SettingsModified(portfolio)
  const canEdit = editable && Boolean(portfolio.lesson4)

  const [editing, setEditing] = useState(false)
  const [characterLabel, setCharacterLabel] = useState("")
  const [traitsDraft, setTraitsDraft] = useState<string[]>(["", "", ""])
  const [supportingNote, setSupportingNote] = useState("")
  const [wordsDraft, setWordsDraft] = useState<string[]>([])
  const [customWord, setCustomWord] = useState("")
  const [paletteDraft, setPaletteDraft] = useState<EditablePaletteRow[]>([])
  const [formError, setFormError] = useState("")
  const [savedNotice, setSavedNotice] = useState("")

  if (!effective) {
    return (
      <section className="rounded-xl border bg-muted/25 p-4 text-sm text-muted-foreground">
        尚未读取到四格共同设定。请先确认前课角色与视觉设定，或在教师演示模式载入样例后查看。
      </section>
    )
  }

  const setEditingWithNotify = (next: boolean) => {
    setEditing(next)
    onEditingChange?.(next)
  }

  const openEditor = () => {
    setSavedNotice("")
    setFormError("")
    setCharacterLabel(effective.characterLabel)
    setTraitsDraft(buildInitialTraitsDraft(effective.traits))
    setSupportingNote(effective.supportingNote)
    setWordsDraft(normalizeModule2Lesson2List(effective.visualWords).slice(0, 3))
    setCustomWord("")
    setPaletteDraft(buildInitialPaletteDraft(effective.palette))
    setEditingWithNotify(true)
  }

  const loadLesson3IntoDraft = () => {
    if (!upstreamLesson3) return
    setFormError("")
    setCharacterLabel(upstreamLesson3.characterLabel)
    setTraitsDraft(buildInitialTraitsDraft(upstreamLesson3.traits))
    setSupportingNote(upstreamLesson3.supportingNote)
    setWordsDraft(normalizeModule2Lesson2List(upstreamLesson3.visualWords).slice(0, 3))
    setCustomWord("")
    setPaletteDraft(buildInitialPaletteDraft(upstreamLesson3.palette))
  }

  const handleDirectResetToLesson3 = () => {
    setSavedNotice("")
    setFormError("")
    let failReason = ""
    updatePortfolio((current) => {
      const res = resetModule2Lesson4WorkingSharedSettings(current)
      if (!res.ok) {
        failReason = res.reason
        return current
      }
      return res.portfolio
    })
    if (failReason) {
      setFormError(failReason)
      return
    }
    setEditingWithNotify(false)
    setSavedNotice("已恢复为课时 3 沿用的原共同设定。")
  }

  const togglePresetWord = (word: string) => {
    setFormError("")
    const normalizedCurrent = normalizeModule2Lesson2List(wordsDraft)
    if (normalizedCurrent.includes(word)) {
      setWordsDraft(normalizedCurrent.filter(item => item !== word))
      return
    }
    if (normalizedCurrent.length >= 3) {
      setFormError("最多选择 3 个风格预设与补充词，请先移除一个再添加。")
      return
    }
    setWordsDraft([...normalizedCurrent, word])
  }

  const handleAddCustomWord = () => {
    const trimmed = normalizeModule2Lesson2Text(customWord)
    if (!trimmed) {
      setFormError("请先输入要补充的风格词。")
      return
    }
    if (trimmed.length > 30) {
      setFormError("单个风格词请控制在 30 个字以内。")
      return
    }
    const normalizedCurrent = normalizeModule2Lesson2List(wordsDraft)
    if (normalizedCurrent.includes(trimmed)) {
      setFormError("这个风格词已经在列表中了。")
      return
    }
    if (normalizedCurrent.length >= 3) {
      setFormError("最多保留 3 个风格词，请先移除一个再添加。")
      return
    }
    setFormError("")
    setWordsDraft([...normalizedCurrent, trimmed])
    setCustomWord("")
  }

  const handleAddColorRow = () => {
    if (paletteDraft.length >= 5) return
    setFormError("")
    const used = new Set(paletteDraft.map(item => canonicalizeModule2Hex(item.rawHex)).filter(Boolean))
    const nextHex = FALLBACK_CANDIDATE_HEXES.find(hex => !used.has(hex)) ?? "#64748B"
    setPaletteDraft([...paletteDraft, { rawHex: nextHex, label: "" }])
  }

  const handleSave = () => {
    setFormError("")
    setSavedNotice("")
    const now = new Date().toISOString()
    let failReason = ""
    updatePortfolio((current) => {
      const res = setModule2Lesson4WorkingSharedSettings(
        current,
        {
          characterLabel,
          traits: traitsDraft,
          supportingNote,
          visualWords: wordsDraft,
          palette: paletteDraft.map(row => ({
            hex: normalizeTypedHexOnBlur(row.rawHex),
            label: row.label,
          })),
        },
        now,
      )
      if (!res.ok) {
        failReason = res.reason
        return current
      }
      return res.portfolio
    })

    if (failReason) {
      setFormError(failReason)
      return
    }
    setEditingWithNotify(false)
    setSavedNotice("本课共同设定微调已保存（仅作用于课时 4，不回写课时 2 或课时 3）。")
  }

  const traits = effective.traits.map(item => item.trim()).filter(Boolean)
  const words = effective.visualWords.map(item => item.trim()).filter(Boolean)
  const colors = effective.palette
    .map((color) => {
      const hex = canonicalizeModule2Hex(color.hex)
      return hex ? { hex, label: color.label.trim() } : null
    })
    .filter((item): item is { hex: string; label: string } => item !== null)

  return (
    <section
      aria-label="四格共同设定摘要"
      className="min-w-0 space-y-3 rounded-xl border bg-card p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold">四格共同设定（继承课时 3）</h2>
          {modified && (
            <Badge variant="secondary" className="border-amber-300 bg-amber-50 text-amber-900">
              本课已微调
            </Badge>
          )}
        </div>

        {canEdit && !editing && (
          <div className="flex flex-wrap items-center gap-1.5">
            {modified && upstreamLesson3 && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                onClick={handleDirectResetToLesson3}
              >
                <RotateCcw className="h-3 w-3" />
                恢复原设定
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 gap-1 px-2.5 text-xs"
              onClick={openEditor}
            >
              <Pencil className="h-3 w-3" />
              微调设定
            </Button>
          </div>
        )}
      </div>

      {savedNotice && !editing && (
        <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50/80 px-2.5 py-1.5 text-xs text-emerald-900">
          {savedNotice}
        </p>
      )}

      {editing ? (
        <div className="space-y-4 rounded-lg border bg-muted/15 p-3.5 text-xs sm:text-sm">
          <p className="text-xs text-muted-foreground">
            以下结构化微调只保存在课时 4 的工作副本中，不会修改课时 2 和课时 3 已确认的原记录。
          </p>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* 左列结构化表单：角色固定特征 + 关键道具 / 时代背景 / 配角补充说明 */}
            <div className="min-w-0 space-y-3 rounded-lg border bg-sky-50/60 p-3 dark:bg-sky-950/25">
              <div className="space-y-1">
                <label htmlFor="m2-l4-edit-char-label" className="block text-xs font-semibold">
                  主要角色名称（必填）
                </label>
                <Input
                  id="m2-l4-edit-char-label"
                  maxLength={80}
                  value={characterLabel}
                  onChange={(event) => {
                    setCharacterLabel(event.target.value)
                    setFormError("")
                  }}
                  placeholder="例如：林禾 / 发条小鸟"
                  className="h-8 bg-background text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold">角色固定特征（3—5 条独立特征）</p>
                {traitsDraft.map((trait, idx) => (
                  <div key={idx} className="flex min-w-0 items-center gap-1.5">
                    <label className="sr-only" htmlFor={`m2-l4-edit-trait-${idx}`}>
                      角色固定特征 {idx + 1}
                    </label>
                    <Input
                      id={`m2-l4-edit-trait-${idx}`}
                      maxLength={120}
                      value={trait}
                      onChange={(event) => {
                        const val = event.target.value
                        setTraitsDraft(prev => prev.map((item, i) => (i === idx ? val : item)))
                        setFormError("")
                      }}
                      placeholder={`固定特征 ${idx + 1}（发型、衣着或标志物）`}
                      className="h-8 min-w-0 bg-background text-xs sm:text-sm"
                    />
                    {traitsDraft.length > 3 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`删除特征 ${idx + 1}`}
                        className="h-8 shrink-0 px-2 text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          setTraitsDraft(prev => prev.filter((_, i) => i !== idx))
                          setFormError("")
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
                {traitsDraft.length < 5 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 bg-background text-xs"
                    onClick={() => setTraitsDraft(prev => [...prev, ""])}
                  >
                    <Plus className="h-3 w-3" />
                    添加特征
                  </Button>
                )}
              </div>

              <div className="space-y-1 border-t border-sky-200/70 pt-2.5">
                <label htmlFor="m2-l4-edit-supporting" className="block text-xs font-semibold">
                  关键道具、时代背景与配角说明（选填）
                </label>
                <Textarea
                  id="m2-l4-edit-supporting"
                  rows={2}
                  maxLength={500}
                  value={supportingNote}
                  onChange={(event) => {
                    setSupportingNote(event.target.value)
                    setFormError("")
                  }}
                  placeholder="例如：老式居民楼道、手电筒光束；同场配角穿浅灰睡衣（没有可留空）"
                  className="bg-background text-xs sm:text-sm"
                />
              </div>
            </div>

            {/* 右列结构化表单：风格预设 + 补充词、色调氛围色卡、固定禁用元素说明 */}
            <div className="min-w-0 space-y-3 rounded-lg border bg-amber-50/60 p-3 dark:bg-amber-950/25">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold">风格预设与补充说明（保留 2—3 个）</p>
                <div className="flex flex-wrap gap-1.5">
                  {wordsDraft.length === 0 ? (
                    <span className="text-xs text-muted-foreground">请点选下方风格预设或输入补充词</span>
                  ) : (
                    wordsDraft.map(word => (
                      <span
                        key={word}
                        className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-0.5 text-xs font-medium"
                      >
                        {word}
                        <button
                          type="button"
                          aria-label={`移除风格词${word}`}
                          className="text-muted-foreground hover:text-foreground"
                          onClick={() => {
                            setWordsDraft(prev => prev.filter(item => item !== word))
                            setFormError("")
                          }}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>

                <div className="flex flex-wrap gap-1 pt-0.5">
                  {PRESET_STYLE_WORDS.map((preset) => {
                    const active = wordsDraft.includes(preset)
                    return (
                      <button
                        key={preset}
                        type="button"
                        aria-pressed={active}
                        onClick={() => togglePresetWord(preset)}
                        className={`rounded border px-2 py-0.5 text-[11px] transition-colors ${
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                        }`}
                      >
                        {preset}
                      </button>
                    )
                  })}
                </div>

                <div className="flex min-w-0 items-center gap-1.5 pt-0.5">
                  <label htmlFor="m2-l4-custom-style-word" className="sr-only">
                    补充自定义风格词
                  </label>
                  <Input
                    id="m2-l4-custom-style-word"
                    maxLength={30}
                    value={customWord}
                    onChange={event => setCustomWord(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault()
                        handleAddCustomWord()
                      }
                    }}
                    placeholder="补充风格说明词"
                    className="h-7 min-w-0 bg-background text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 shrink-0 bg-background px-2.5 text-xs"
                    onClick={handleAddCustomWord}
                  >
                    添加
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-amber-200/70 pt-2.5">
                <p className="text-xs font-semibold">色调氛围（3—5 个颜色色卡）</p>
                <div className="space-y-1.5">
                  {paletteDraft.map((row, idx) => {
                    const validHex = canonicalizeModule2Hex(normalizeTypedHexOnBlur(row.rawHex))
                    return (
                      <div key={idx} className="flex min-w-0 flex-wrap items-center gap-1.5 sm:flex-nowrap">
                        <label htmlFor={`m2-l4-color-picker-${idx}`} className="sr-only">
                          选择第 {idx + 1} 个色调颜色
                        </label>
                        <input
                          id={`m2-l4-color-picker-${idx}`}
                          type="color"
                          value={(validHex ?? "#808080").toLowerCase()}
                          onChange={(event) => {
                            const pickedHex = event.target.value.toUpperCase()
                            setPaletteDraft(prev =>
                              prev.map((item, i) => (i === idx ? { ...item, rawHex: pickedHex } : item)),
                            )
                            setFormError("")
                          }}
                          className="h-8 w-10 shrink-0 cursor-pointer rounded border bg-background p-0.5"
                        />
                        <label htmlFor={`m2-l4-color-hex-${idx}`} className="sr-only">
                          第 {idx + 1} 个颜色 HEX 代码
                        </label>
                        <Input
                          id={`m2-l4-color-hex-${idx}`}
                          maxLength={7}
                          value={row.rawHex}
                          onChange={(event) => {
                            const val = event.target.value
                            setPaletteDraft(prev =>
                              prev.map((item, i) => (i === idx ? { ...item, rawHex: val } : item)),
                            )
                            setFormError("")
                          }}
                          onBlur={() => {
                            setPaletteDraft(prev =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, rawHex: normalizeTypedHexOnBlur(item.rawHex) } : item,
                              ),
                            )
                          }}
                          placeholder="#RRGGBB"
                          className="h-8 w-24 shrink-0 bg-background font-mono text-xs uppercase"
                        />
                        <label htmlFor={`m2-l4-color-label-${idx}`} className="sr-only">
                          第 {idx + 1} 个色调氛围说明
                        </label>
                        <Input
                          id={`m2-l4-color-label-${idx}`}
                          maxLength={30}
                          value={row.label}
                          onChange={(event) => {
                            const val = event.target.value
                            setPaletteDraft(prev =>
                              prev.map((item, i) => (i === idx ? { ...item, label: val } : item)),
                            )
                            setFormError("")
                          }}
                          placeholder="色调氛围（如：暖黄灯光）"
                          className="h-8 min-w-0 flex-1 bg-background text-xs"
                        />
                        {paletteDraft.length > 3 && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={`删除第 ${idx + 1} 个颜色`}
                            className="h-8 shrink-0 px-1.5 text-muted-foreground hover:text-destructive"
                            onClick={() => {
                              setPaletteDraft(prev => prev.filter((_, i) => i !== idx))
                              setFormError("")
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    )
                  })}
                </div>
                {paletteDraft.length < 5 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 bg-background text-xs"
                    onClick={handleAddColorRow}
                  >
                    <Plus className="h-3 w-3" />
                    添加色调颜色
                  </Button>
                )}
              </div>

              <div className="rounded-md border border-dashed bg-background/85 px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground">
                <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                  <Ban className="h-3 w-3 text-amber-700" />
                  禁用元素：
                </span>
                {FORBIDDEN_ELEMENTS_SUMMARY}
              </div>
            </div>
          </div>

          {formError && (
            <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div>
              {upstreamLesson3 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-8 gap-1 px-2 text-xs"
                  onClick={loadLesson3IntoDraft}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  填入原设定
                </Button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                onClick={() => {
                  setFormError("")
                  setEditingWithNotify(false)
                }}
              >
                取消
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-8 text-xs"
                onClick={handleSave}
              >
                保存修改
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="flex h-full flex-col rounded-lg border bg-sky-50/70 p-3 dark:bg-sky-950/30">
              <p className="text-xs font-medium text-muted-foreground">角色固定特征与关键道具</p>
              <p className="mt-1 break-words text-sm font-semibold">
                {effective.characterLabel.trim() || "尚未填写角色称呼"}
              </p>
              {traits.length > 0 ? (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs sm:text-sm">
                  {traits.map(trait => (
                    <li key={trait} className="break-words">{trait}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">尚未填写固定特征</p>
              )}
              {effective.supportingNote.trim() !== "" && (
                <p className="mt-2 break-words text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">关键道具 / 背景与配角：</span>
                  {effective.supportingNote}
                </p>
              )}
            </div>

            <div className="flex h-full flex-col rounded-lg border bg-amber-50/70 p-3 dark:bg-amber-950/30">
              <p className="text-xs font-medium text-muted-foreground">风格预设与色调氛围</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {words.length > 0 ? (
                  words.map(word => (
                    <Badge key={word} variant="secondary" className="text-xs">
                      {word}
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">尚未选择风格词</span>
                )}
              </div>
              {colors.length > 0 && (
                <ul className="mt-2.5 flex flex-wrap gap-1.5">
                  {colors.map(color => (
                    <li
                      key={color.hex}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-md border bg-background px-2 py-1 text-xs"
                    >
                      <span
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0 rounded border"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="break-words font-medium">{color.label || color.hex}</span>
                      {color.label && <span className="text-muted-foreground">{color.hex}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {!compact && modified && upstreamLesson3 && (
            <details className="rounded-lg border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
              <summary className="cursor-pointer select-none font-medium text-foreground">
                查看课时 3 沿用的原设定对照
              </summary>
              <div className="mt-2 space-y-1 border-t pt-2 leading-relaxed">
                <p className="break-words">
                  <span className="font-medium text-foreground">原角色与固定特征：</span>
                  {upstreamLesson3.characterLabel}（{upstreamLesson3.traits.filter(Boolean).join("、")}）
                </p>
                <p className="break-words">
                  <span className="font-medium text-foreground">原风格与色调色卡：</span>
                  {upstreamLesson3.visualWords.filter(Boolean).join("、")}
                  {" · "}
                  {upstreamLesson3.palette
                    .map(c => canonicalizeModule2Hex(c.hex))
                    .filter(Boolean)
                    .join(" / ")}
                </p>
              </div>
            </details>
          )}

          {!compact && (
            <div className="grid grid-cols-1 gap-2.5 text-xs text-muted-foreground md:grid-cols-3">
              <div className="rounded-md border bg-muted/20 px-2.5 py-2">
                <span className="font-medium text-foreground">共同保持：</span>
                {LESSON2_KEEP.join("、")}
              </div>
              <div className="rounded-md border bg-muted/20 px-2.5 py-2">
                <span className="font-medium text-foreground">本课可变：</span>
                {LESSON2_VARY.join("、")}
              </div>
              <div className="rounded-md border bg-muted/20 px-2.5 py-2">
                <span className="font-medium text-foreground">禁用元素：</span>
                单格画面不生成气泡字、字幕水印或多格拼贴
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}
