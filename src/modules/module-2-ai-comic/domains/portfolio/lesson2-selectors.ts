/**
 * 文件说明：模块 2 课时 2 的纯比较与门禁。
 * 职责：把角色、视觉词、色值和四句收成稳定快照；G1—G4 只按真实字段重算，不相信 completed。已开始的课时 2 不因课时 1 后来只改视觉词而被锁住。
 * 更新触发：课时 2 门禁条件、快照字段、文本或颜色规范化规则、旧起步三色判定变化时，需要同步更新本文件、lesson2-update.ts 与回归测试。
 */

import { computeModule2Lesson1Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
import {
  type Lesson2PaletteColor,
  type Lesson2ReviewNeeded,
  type Lesson2SettingsSnapshot,
  type Lesson2State,
  type Lesson2StoryboardSnapshot,
  type Module2Lesson2StepId,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

export interface Module2Lesson2Gates {
  step1: boolean
  step2: boolean
  step3: boolean
  step4: boolean
  completed: boolean
}

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

/** 比较用文本：去首尾空白并做 Unicode NFC。编辑框仍保存学生原来的输入。 */
export function normalizeModule2Lesson2Text(value: string): string {
  return value.normalize("NFC").trim()
}

/** 去空白、做 NFC、去掉空项并按规范值去重，保留第一次出现的顺序。数量上下限由门禁和结构校验分别判断。 */
export function normalizeModule2Lesson2List(values: readonly string[]): string[] {
  const result: string[] = []
  for (const value of values) {
    const normalized = normalizeModule2Lesson2Text(value)
    if (!normalized || result.includes(normalized)) continue
    result.push(normalized)
  }
  return result
}

/** #RGB 或 #RRGGBB 展开成大写六位。其他写法返回 null，调用方不得用默认色代替。 */
export function canonicalizeModule2Hex(value: string): string | null {
  const trimmed = value.trim()
  if (!HEX_COLOR.test(trimmed)) return null
  const body = trimmed.slice(1).toUpperCase()
  const full = body.length === 3 ? body.split("").map(char => char + char).join("") : body
  return `#${full}`
}

/** 旧页面写入、学生尚未改名也尚未确认的起步三色。新档案不再放入这些颜色。 */
const LEGACY_UNMODIFIED_STARTER_HEXES = ["#34495E", "#F2E8D5", "#D8A66A"] as const

/** 新进入课时 2 时的色卡。空数组表示还没选，不放入建议色。已有档案不会在这里被改写。 */
export function createModule2Lesson2StarterPalette(): Lesson2PaletteColor[] {
  return []
}

/** 色值和顺序都还是旧起步三色，且颜色名是空的。改过色值、改过颜色名或已确认的不算。 */
export function isUnmodifiedModule2Lesson2StarterPalette(palette: readonly Lesson2PaletteColor[]): boolean {
  if (palette.length !== LEGACY_UNMODIFIED_STARTER_HEXES.length) return false
  return palette.every((color, index) => {
    return canonicalizeModule2Hex(color.hex) === LEGACY_UNMODIFIED_STARTER_HEXES[index]
      && normalizeModule2Lesson2Text(color.label) === ""
  })
}

export function snapshotModule2Lesson2Storyboard(portfolio: Module2Portfolio): Lesson2StoryboardSnapshot {
  return {
    opening: normalizeModule2Lesson2Text(portfolio.storyboard.frames.opening.sceneSentence),
    development: normalizeModule2Lesson2Text(portfolio.storyboard.frames.development.sceneSentence),
    turn: normalizeModule2Lesson2Text(portfolio.storyboard.frames.turn.sceneSentence),
    ending: normalizeModule2Lesson2Text(portfolio.storyboard.frames.ending.sceneSentence),
  }
}

export function canonicalModule2Lesson2Storyboard(snapshot: Lesson2StoryboardSnapshot): string {
  return JSON.stringify([
    normalizeModule2Lesson2Text(snapshot.opening),
    normalizeModule2Lesson2Text(snapshot.development),
    normalizeModule2Lesson2Text(snapshot.turn),
    normalizeModule2Lesson2Text(snapshot.ending),
  ])
}

export function snapshotModule2Lesson2Settings(lesson2: Lesson2State): Lesson2SettingsSnapshot {
  return {
    characterLabel: normalizeModule2Lesson2Text(lesson2.character.label),
    traits: normalizeModule2Lesson2List(lesson2.character.traits),
    visualWords: normalizeModule2Lesson2List(lesson2.appearance.words),
    paletteHexes: canonicalPaletteHexes(lesson2.appearance.palette),
    referenceStyleId: lesson2.appearance.referenceStyleId,
    supportingNote: normalizeModule2Lesson2Text(lesson2.character.supportingNote),
  }
}

export function canonicalModule2Lesson2Settings(snapshot: Lesson2SettingsSnapshot): string {
  return JSON.stringify([
    snapshot.characterLabel,
    snapshot.traits,
    snapshot.visualWords,
    snapshot.paletteHexes,
    snapshot.referenceStyleId,
    snapshot.supportingNote,
  ])
}

function canonicalPaletteHexes(palette: readonly Lesson2PaletteColor[]): string[] {
  const result: string[] = []
  for (const color of palette) {
    const hex = canonicalizeModule2Hex(color.hex)
    if (!hex || result.includes(hex)) continue
    result.push(hex)
  }
  return result
}

export function storyboardSnapshotsEqual(left: Lesson2StoryboardSnapshot, right: Lesson2StoryboardSnapshot): boolean {
  return canonicalModule2Lesson2Storyboard(left) === canonicalModule2Lesson2Storyboard(right)
}

export function settingsSnapshotsEqual(left: Lesson2SettingsSnapshot, right: Lesson2SettingsSnapshot): boolean {
  return canonicalModule2Lesson2Settings(left) === canonicalModule2Lesson2Settings(right)
}

function selectedReferenceVersion(portfolio: Module2Portfolio) {
  const selectedId = portfolio.selectedVersions["character-reference"]
  if (!selectedId) return null
  return portfolio.imageVersions.find(version => version.id === selectedId) ?? null
}

/** 选图核对是否仍描述当前版本、当前设定和当前已复核的来源/分镜。 */
export function module2Lesson2ReferenceReviewMatches(portfolio: Module2Portfolio, lesson2: Lesson2State): boolean {
  const review = lesson2.referenceReview
  const version = selectedReferenceVersion(portfolio)
  if (!review || !version) return false
  if (review.versionId !== version.id || version.slot !== "character-reference") return false
  if (normalizeModule2Lesson2Text(version.prompt) === "") return false
  if (normalizeModule2Lesson2Text(review.choiceReason) === "") return false
  if (!review.featuresVisible || !review.noObviousConflict || !review.reusableForLaterFrames) return false
  if (!settingsSnapshotsEqual(review.settingsSnapshot, snapshotModule2Lesson2Settings(lesson2))) return false
  if (review.sourceSnapshotId !== lesson2.context.sourceSnapshotId) return false
  if (!storyboardSnapshotsEqual(review.storyboardSnapshot, lesson2.context.storyboardSnapshot)) return false
  const inventory = new Set(portfolio.assetIds)
  if (!inventory.has(version.mainAssetId) || !inventory.has(version.originalAssetId)) return false
  return version.referenceAssetIds.every(assetId => inventory.has(assetId))
}

function currentSourceConfirmed(portfolio: Module2Portfolio): boolean {
  const source = portfolio.sourceSnapshot
  if (!source || source.isTeachingSample) return false
  return portfolio.storyboard.confirmedAt !== null && portfolio.storyboard.sourceSnapshotId === source.id
}

function contextMatchesCurrent(portfolio: Module2Portfolio, lesson2: Lesson2State): boolean {
  const source = portfolio.sourceSnapshot
  if (!source || lesson2.context.sourceSnapshotId !== source.id) return false
  return storyboardSnapshotsEqual(lesson2.context.storyboardSnapshot, snapshotModule2Lesson2Storyboard(portfolio))
}

function sharedConfirmationMatches(portfolio: Module2Portfolio, lesson2: Lesson2State): boolean {
  const shared = lesson2.sharedConfirmation
  const source = portfolio.sourceSnapshot
  const selectedId = portfolio.selectedVersions["character-reference"]
  if (!shared || !source || !selectedId) return false
  if (!currentSourceConfirmed(portfolio) || !contextMatchesCurrent(portfolio, lesson2)) return false
  if (shared.sourceSnapshotId !== source.id || shared.selectedVersionId !== selectedId) return false
  if (!storyboardSnapshotsEqual(shared.storyboardSnapshot, snapshotModule2Lesson2Storyboard(portfolio))) return false
  return settingsSnapshotsEqual(shared.settingsSnapshot, snapshotModule2Lesson2Settings(lesson2))
}

/**
 * G1：称呼非空，3—5 个去重特征，角色确认仍在。
 * G2：另加 2—3 个视觉词、3—5 个不同色值、非空理由和外观确认。
 * G3：另加当前选中的角色参考图、非空实际提示词和选图理由、三项自查，且核对匹配当前设定与 context。
 * G4：另加当前小说和四句已确认、context 匹配、最终确认逐项匹配。
 * 色卡要有学生自己选的 3—5 个不同颜色才算这一关的材料。课时 1 的视觉确认变了，不进入这些条件。
 */
export function computeModule2Lesson2Gates(portfolio: Module2Portfolio | null): Module2Lesson2Gates {
  const empty = { step1: false, step2: false, step3: false, step4: false, completed: false }
  const lesson2 = portfolio?.lesson2
  if (!portfolio || !lesson2) return empty
  const label = normalizeModule2Lesson2Text(lesson2.character.label)
  const traits = normalizeModule2Lesson2List(lesson2.character.traits)
  const step1 = label !== ""
    && traits.length >= 3
    && traits.length <= 5
    && lesson2.character.confirmedAt !== null
  const words = normalizeModule2Lesson2List(lesson2.appearance.words)
  const colors = canonicalPaletteHexes(lesson2.appearance.palette)
  const step2 = step1
    && words.length >= 2
    && words.length <= 3
    && colors.length >= 3
    && colors.length <= 5
    && normalizeModule2Lesson2Text(lesson2.appearance.reason) !== ""
    && lesson2.appearance.confirmedAt !== null
  const step3 = step2 && module2Lesson2ReferenceReviewMatches(portfolio, lesson2)
  const step4 = step3 && sharedConfirmationMatches(portfolio, lesson2)
  return { step1, step2, step3, step4, completed: step4 }
}

export function getModule2Lesson2FurthestStep(portfolio: Module2Portfolio | null): Module2Lesson2StepId {
  const gates = computeModule2Lesson2Gates(portfolio)
  if (gates.step3) return 4
  if (gates.step2) return 3
  if (gates.step1) return 2
  return 1
}

/** 第一次进入要求课时 1 按真实字段完成，不能只看 completed。 */
export function canStartModule2Lesson2(portfolio: Module2Portfolio | null): boolean {
  if (!portfolio || portfolio.lesson2) return false
  return computeModule2Lesson1Gates(portfolio).completed
}

/** 已经有课时 2 状态就可以回来查看；课时 1 后来只改视觉词不会把学生锁在门外。 */
export function canResumeModule2Lesson2(portfolio: Module2Portfolio | null): boolean {
  return Boolean(portfolio?.lesson2)
}

export function countModule2CharacterReferenceVersions(portfolio: Module2Portfolio): number {
  return portfolio.imageVersions.filter(version => version.slot === "character-reference").length
}

export function deriveModule2Lesson2ReviewNeeded(portfolio: Module2Portfolio, lesson2: Lesson2State): Lesson2ReviewNeeded {
  const sourceId = portfolio.sourceSnapshot?.id ?? null
  const source = lesson2.context.sourceSnapshotId !== sourceId
  const storyboard = !currentSourceConfirmed(portfolio)
    || !contextMatchesCurrent(portfolio, lesson2)
  const selected = Boolean(portfolio.selectedVersions["character-reference"])
  const reference = selected && !module2Lesson2ReferenceReviewMatches(portfolio, lesson2)
  return { source, storyboard, reference }
}
