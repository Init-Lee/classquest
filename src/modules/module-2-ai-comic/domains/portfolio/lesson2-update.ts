/**
 * 文件说明：模块 2 课时 2 的初始化、修改语义和派生标记。
 * 职责：只在首次进入且课时 1 真实完成时复制视觉方向；之后本课单独修改。改角色、视觉词或色值会清相关确认，但保留图片和历史提示词。小说或四句的真变化不在这里悄悄改写 context。复制配色提示词只记在本课，不回写课时 1。读回时按课时 1、2、3、4 的顺序重算派生缓存。
 * 更新触发：课时 2 初始化、教师讲解样例接入、失效表、复核动作、配色提示词复制记号、旧起步三色清理、完成时间或读回串联规则变化时，需要同步更新本文件、lesson2-selectors.ts 与回归测试。
 */

import { syncModule2Lesson1Flags } from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
import { syncModule2Lesson4Flags } from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import { syncModule2Lesson5Flags } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import { syncModule2Lesson3Flags } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import {
  canonicalizeModule2Hex,
  canStartModule2Lesson2,
  computeModule2Lesson2Gates,
  createModule2Lesson2StarterPalette,
  deriveModule2Lesson2ReviewNeeded,
  getModule2Lesson2FurthestStep,
  isUnmodifiedModule2Lesson2StarterPalette,
  normalizeModule2Lesson2List,
  normalizeModule2Lesson2Text,
  settingsSnapshotsEqual,
  snapshotModule2Lesson2Settings,
  snapshotModule2Lesson2Storyboard,
  storyboardSnapshotsEqual,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  createEmptyStudentIdentity,
  createModule2Id,
  MODULE2_FOUR_PARTS,
  type FourPart,
  type Lesson2Appearance,
  type Lesson2Character,
  type Lesson2PaletteColor,
  type Lesson2ReferenceReview,
  type Lesson2State,
  type Module2Lesson2StepId,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import {
  decodeModule2Portfolio,
  type Module2DecodeResult,
} from "@/modules/module-2-ai-comic/domains/portfolio/validate"

export type Module2Lesson2UpdateResult =
  | { ok: true; portfolio: Module2Portfolio; outcome?: "initialized" | "already-started" }
  | { ok: false; reason: string }

const LIMITS = {
  label: 80,
  trait: 120,
  traits: 5,
  supportingNote: 500,
  word: 30,
  words: 6,
  reason: 1_000,
  choiceReason: 1_000,
  prompt: 8_000,
  palette: 5,
  colorLabel: 30,
  styleId: 64,
} as const

function fail(reason: string): Module2Lesson2UpdateResult {
  return { ok: false, reason }
}

function requireLesson2(portfolio: Module2Portfolio): Lesson2State | null {
  return portfolio.lesson2
}

function commit(portfolio: Module2Portfolio, lesson2: Lesson2State): Module2Portfolio {
  return syncModule2Lesson2Flags({ ...portfolio, lesson2 })
}

function sameText(left: string, right: string): boolean {
  return normalizeModule2Lesson2Text(left) === normalizeModule2Lesson2Text(right)
}

function sameList(left: readonly string[], right: readonly string[]): boolean {
  const a = normalizeModule2Lesson2List(left)
  const b = normalizeModule2Lesson2List(right)
  return a.length === b.length && a.every((item, index) => item === b[index])
}

function paletteHexKey(palette: readonly Lesson2PaletteColor[]): string {
  return palette.map(color => canonicalizeModule2Hex(color.hex) ?? "").join("\n")
}

function paletteLabelKey(palette: readonly Lesson2PaletteColor[]): string {
  return palette.map(color => normalizeModule2Lesson2Text(color.label)).join("\n")
}

/** 只改派生布尔和复核提示。不补造确认时间；未完成时清掉完成时间。 */
export function syncModule2Lesson2Flags(portfolio: Module2Portfolio): Module2Portfolio {
  const lesson2 = portfolio.lesson2
  if (!lesson2) return portfolio
  const gates = computeModule2Lesson2Gates(portfolio)
  const furthest = getModule2Lesson2FurthestStep(portfolio)
  const step: Module2Lesson2StepId = lesson2.step > furthest ? furthest : lesson2.step
  const completedAt = gates.completed ? lesson2.completedAt : null
  const reviewNeeded = deriveModule2Lesson2ReviewNeeded(portfolio, lesson2)
  if (
    lesson2.step === step
    && lesson2.completed === gates.completed
    && lesson2.completedAt === completedAt
    && lesson2.reviewNeeded.source === reviewNeeded.source
    && lesson2.reviewNeeded.storyboard === reviewNeeded.storyboard
    && lesson2.reviewNeeded.reference === reviewNeeded.reference
  ) {
    return portfolio.lesson3 ? syncModule2Lesson3Flags(portfolio) : portfolio
  }
  const updated: Module2Portfolio = {
    ...portfolio,
    lesson2: { ...lesson2, step, completed: gates.completed, completedAt, reviewNeeded },
  }
  return updated.lesson3 ? syncModule2Lesson3Flags(updated) : updated
}

/**
 * 读回入口：先按版本解码（v1/v2/v3/v4 逐级迁到 v5），再重算课时 1、2、3、4、5 派生标记。
 * 不使用当前时间补历史完成时间。解码失败时没有档案可返回，调用方不得新建空档案覆盖。
 */
export function readModule2Portfolio(input: unknown): Module2DecodeResult {
  const decoded = decodeModule2Portfolio(input)
  if (!decoded.ok) return decoded
  const published = syncModule2Lesson5Flags(
    syncModule2Lesson4Flags(
      syncModule2Lesson3Flags(
        syncModule2Lesson2Flags(
          syncModule2Lesson1Flags(decoded.value, decoded.value.updatedAt, { stampCompletedAt: false }),
        ),
      ),
    ),
  )
  return { ok: true, value: published }
}

function cloneInitial(portfolio: Module2Portfolio): Lesson2State["initialVisualDirection"] {
  return {
    words: portfolio.visualDirection.words.map(word => word),
    reason: portfolio.visualDirection.reason,
    referenceStyleId: portfolio.visualDirection.referenceStyleId,
    confirmedAt: portfolio.visualDirection.confirmedAt,
  }
}

/** 学生首次进入和教师讲解样例共用这一份初值。调用前必须已经有来源。 */
function createInitialLesson2State(portfolio: Module2Portfolio, now: string): Lesson2State | null {
  const source = portfolio.sourceSnapshot
  if (!source) return null
  const initialVisualDirection = cloneInitial(portfolio)
  return {
    contentVersion: 1,
    startedAt: now,
    step: 1,
    completed: false,
    completedAt: null,
    initialVisualDirection,
    context: {
      sourceSnapshotId: source.id,
      storyboardSnapshot: snapshotModule2Lesson2Storyboard(portfolio),
    },
    character: { label: "", traits: [], supportingNote: "", confirmedAt: null },
    appearance: {
      words: initialVisualDirection.words.map(word => word),
      palette: createModule2Lesson2StarterPalette(),
      reason: initialVisualDirection.reason,
      referenceStyleId: initialVisualDirection.referenceStyleId,
      confirmedAt: null,
    },
    palettePromptCopiedAt: null,
    promptDraft: "",
    referenceReview: null,
    sharedConfirmation: null,
    reviewNeeded: { source: false, storyboard: false, reference: false },
  }
}

function visualDirectionCanStartLesson2(portfolio: Module2Portfolio): boolean {
  const words = normalizeModule2Lesson2List(portfolio.visualDirection.words)
  return words.length >= 2
    && words.length <= 3
    && normalizeModule2Lesson2Text(portfolio.visualDirection.reason) !== ""
    && portfolio.visualDirection.confirmedAt !== null
}

/** 首次进入才复制课时 1 视觉方向。已有 lesson2 时返回原对象。 */
export function initializeModule2Lesson2(portfolio: Module2Portfolio, now: string): Module2Lesson2UpdateResult {
  if (portfolio.lesson2) return { ok: true, outcome: "already-started", portfolio }
  if (!canStartModule2Lesson2(portfolio) || !portfolio.sourceSnapshot || portfolio.storyboard.confirmedAt === null) {
    return fail("请先完成课时 1，再开始课时 2。")
  }
  if (!visualDirectionCanStartLesson2(portfolio)) return fail("课时 1 的视觉方向还不能作为本课起点。")
  const lesson2 = createInitialLesson2State(portfolio, now)
  if (!lesson2) return fail("请先完成课时 1，再开始课时 2。")
  return { ok: true, outcome: "initialized", portfolio: syncModule2Lesson2Flags({ ...portfolio, lesson2 }) }
}

export interface Module2TeachingDemoSeed {
  storyTitle: string
  novelParts: Record<FourPart, string>
  sceneSentences: Record<FourPart, string>
  words: string[]
  reason: string
  referenceStyleId: string | null
}

/**
 * 只给教师内存演示用。写入教学样例正文和一份未完成的课时 2。
 * 已有课时 2 时不重建。样例正文有空项时拒绝，调用方不得自己编一句补上。
 * 身份留空，课时 1 不会因此变成学生已完成。
 */
export function applyModule2Lesson2TeachingDemo(
  portfolio: Module2Portfolio,
  seed: Module2TeachingDemoSeed,
  now: string,
): Module2Lesson2UpdateResult {
  if (portfolio.lesson2) return { ok: true, outcome: "already-started", portfolio }
  if (portfolio.sourceSnapshot && !portfolio.sourceSnapshot.isTeachingSample) {
    return fail("当前作品已有学生小说，不能改成讲解样例。")
  }
  const storyTitle = normalizeModule2Lesson2Text(seed.storyTitle)
  const novelParts = {} as Record<FourPart, string>
  const sceneSentences = {} as Record<FourPart, string>
  for (const part of MODULE2_FOUR_PARTS) {
    const novel = normalizeModule2Lesson2Text(seed.novelParts[part] ?? "")
    const scene = normalizeModule2Lesson2Text(seed.sceneSentences[part] ?? "")
    if (!novel || !scene) return fail("讲解样例正文不完整，不能补写。")
    novelParts[part] = seed.novelParts[part]
    sceneSentences[part] = seed.sceneSentences[part]
  }
  const words = normalizeModule2Lesson2List(seed.words)
  const reason = seed.reason
  if (!storyTitle || words.length < 2 || words.length > 3 || normalizeModule2Lesson2Text(reason) === "") {
    return fail("讲解样例正文不完整，不能补写。")
  }
  if (seed.referenceStyleId !== null && seed.referenceStyleId.length > LIMITS.styleId) {
    return fail("讲解样例正文不完整，不能补写。")
  }
  const sourceId = createModule2Id("m2src")
  const student = createEmptyStudentIdentity()
  const staged = syncModule2Lesson1Flags({
    ...portfolio,
    student,
    sourceSnapshot: {
      id: sourceId,
      origin: "manual",
      filename: null,
      sourceFileSha256: null,
      importedAt: now,
      studentConfirmedAt: now,
      sourceConfirmedAt: null,
      student,
      storyTitle: seed.storyTitle,
      parts: { ...novelParts },
      isTeachingSample: true,
      importNote: "教师讲解样例，不是学生作品。",
    },
    sourceImportDraft: null,
    storyboard: {
      sourceSnapshotId: sourceId,
      frames: {
        opening: { sceneSentence: sceneSentences.opening },
        development: { sceneSentence: sceneSentences.development },
        turn: { sceneSentence: sceneSentences.turn },
        ending: { sceneSentence: sceneSentences.ending },
      },
      confirmedAt: now,
    },
    visualDirection: {
      words: [...words],
      reason,
      referenceStyleId: seed.referenceStyleId,
      confirmedAt: now,
    },
  }, now)
  const lesson2 = createInitialLesson2State(staged, now)
  if (!lesson2) return fail("讲解样例正文不完整，不能补写。")
  const published = syncModule2Lesson2Flags({ ...staged, lesson2 })
  if (published.lesson1.completed || published.student.studentName !== "") {
    return fail("讲解样例不能写成学生已完成。")
  }
  return { ok: true, outcome: "initialized", portfolio: published }
}

function withCharacter(
  portfolio: Module2Portfolio,
  lesson2: Lesson2State,
  character: Lesson2Character,
  options: { clearReview: boolean; clearShared: boolean },
): Module2Portfolio {
  return commit(portfolio, {
    ...lesson2,
    character,
    referenceReview: options.clearReview ? null : lesson2.referenceReview,
    sharedConfirmation: options.clearShared ? null : lesson2.sharedConfirmation,
  })
}

export function setModule2Lesson2CharacterLabel(portfolio: Module2Portfolio, label: string): Module2Lesson2UpdateResult {
  const lesson2 = requireLesson2(portfolio)
  if (!lesson2) return fail("课时 2 还没有开始。")
  if (label.length > LIMITS.label) return fail("角色称呼超过 80 个字。")
  if (lesson2.character.label === label) return { ok: true, portfolio }
  const changed = !sameText(lesson2.character.label, label)
  return {
    ok: true,
    portfolio: withCharacter(
      portfolio,
      lesson2,
      { ...lesson2.character, label, confirmedAt: changed ? null : lesson2.character.confirmedAt },
      { clearReview: changed, clearShared: changed },
    ),
  }
}

export function setModule2Lesson2CharacterTraits(portfolio: Module2Portfolio, traits: string[]): Module2Lesson2UpdateResult {
  const lesson2 = requireLesson2(portfolio)
  if (!lesson2) return fail("课时 2 还没有开始。")
  if (traits.length > LIMITS.traits) return fail("外观特征最多 5 条。")
  if (traits.some(trait => trait.length > LIMITS.trait)) return fail("单条外观特征超过 120 个字。")
  if (lesson2.character.traits.length === traits.length && lesson2.character.traits.every((trait, index) => trait === traits[index])) {
    return { ok: true, portfolio }
  }
  const changed = !sameList(lesson2.character.traits, traits)
  return {
    ok: true,
    portfolio: withCharacter(
      portfolio,
      lesson2,
      { ...lesson2.character, traits: [...traits], confirmedAt: changed ? null : lesson2.character.confirmedAt },
      { clearReview: changed, clearShared: changed },
    ),
  }
}

export function setModule2Lesson2SupportingNote(portfolio: Module2Portfolio, supportingNote: string): Module2Lesson2UpdateResult {
  const lesson2 = requireLesson2(portfolio)
  if (!lesson2) return fail("课时 2 还没有开始。")
  if (supportingNote.length > LIMITS.supportingNote) return fail("配角说明超过 500 个字。")
  if (lesson2.character.supportingNote === supportingNote) return { ok: true, portfolio }
  const changed = !sameText(lesson2.character.supportingNote, supportingNote)
  return {
    ok: true,
    portfolio: withCharacter(
      portfolio,
      lesson2,
      { ...lesson2.character, supportingNote, confirmedAt: changed ? null : lesson2.character.confirmedAt },
      { clearReview: changed, clearShared: changed },
    ),
  }
}

export function confirmModule2Lesson2Character(portfolio: Module2Portfolio, now: string): Module2Lesson2UpdateResult {
  const lesson2 = requireLesson2(portfolio)
  if (!lesson2) return fail("课时 2 还没有开始。")
  const label = normalizeModule2Lesson2Text(lesson2.character.label)
  const traits = normalizeModule2Lesson2List(lesson2.character.traits)
  if (label === "") return fail("请写下角色称呼。")
  if (traits.length < 3 || traits.length > 5) return fail("请写下 3—5 个看得见的外观特征。")
  const already = lesson2.character.confirmedAt !== null
    && sameText(lesson2.character.label, label)
    && sameList(lesson2.character.traits, traits)
  if (already) return { ok: true, portfolio }
  return {
    ok: true,
    portfolio: commit(portfolio, {
      ...lesson2,
      character: { ...lesson2.character, label, traits, confirmedAt: now },
    }),
  }
}

function withAppearance(
  portfolio: Module2Portfolio,
  lesson2: Lesson2State,
  appearance: Lesson2Appearance,
  options: { clearReview: boolean; clearShared: boolean },
): Module2Portfolio {
  return commit(portfolio, {
    ...lesson2,
    appearance,
    referenceReview: options.clearReview ? null : lesson2.referenceReview,
    sharedConfirmation: options.clearShared ? null : lesson2.sharedConfirmation,
  })
}

export function setModule2Lesson2VisualWords(portfolio: Module2Portfolio, words: string[]): Module2Lesson2UpdateResult {
  const lesson2 = requireLesson2(portfolio)
  if (!lesson2) return fail("课时 2 还没有开始。")
  if (words.length > LIMITS.words) return fail("视觉词最多 6 个。")
  if (words.some(word => word.length > LIMITS.word)) return fail("单个视觉词超过 30 个字。")
  if (lesson2.appearance.words.length === words.length && lesson2.appearance.words.every((word, index) => word === words[index])) {
    return { ok: true, portfolio }
  }
  const changed = !sameList(lesson2.appearance.words, words)
  return {
    ok: true,
    portfolio: withAppearance(
      portfolio,
      lesson2,
      { ...lesson2.appearance, words: [...words], confirmedAt: changed ? null : lesson2.appearance.confirmedAt },
      { clearReview: changed, clearShared: changed },
    ),
  }
}

export function setModule2Lesson2VisualReason(portfolio: Module2Portfolio, reason: string): Module2Lesson2UpdateResult {
  const lesson2 = requireLesson2(portfolio)
  if (!lesson2) return fail("课时 2 还没有开始。")
  if (reason.length > LIMITS.reason) return fail("选择理由超过 1000 个字。")
  if (lesson2.appearance.reason === reason) return { ok: true, portfolio }
  const changed = !sameText(lesson2.appearance.reason, reason)
  return {
    ok: true,
    portfolio: withAppearance(
      portfolio,
      lesson2,
      { ...lesson2.appearance, reason, confirmedAt: changed ? null : lesson2.appearance.confirmedAt },
      { clearReview: false, clearShared: changed },
    ),
  }
}

export function setModule2Lesson2ReferenceStyle(portfolio: Module2Portfolio, referenceStyleId: string | null): Module2Lesson2UpdateResult {
  const lesson2 = requireLesson2(portfolio)
  if (!lesson2) return fail("课时 2 还没有开始。")
  if (referenceStyleId !== null && referenceStyleId.length > LIMITS.styleId) return fail("参考风格编号太长。")
  if (lesson2.appearance.referenceStyleId === referenceStyleId) return { ok: true, portfolio }
  return {
    ok: true,
    portfolio: withAppearance(
      portfolio,
      lesson2,
      { ...lesson2.appearance, referenceStyleId, confirmedAt: null },
      { clearReview: true, clearShared: true },
    ),
  }
}

/**
 * 进入第 2 关时调用。只把尚未确认、且仍是旧起步三色的色卡看成还没选。
 * 不改视觉词、理由、课时 1 视觉方向，也不清学生已经改过或已经确认的颜色。
 */
export function clearUnconfirmedModule2Lesson2StarterPalette(portfolio: Module2Portfolio): Module2Portfolio {
  const lesson2 = portfolio.lesson2
  if (!lesson2) return portfolio
  if (lesson2.appearance.confirmedAt !== null) return portfolio
  if (!isUnmodifiedModule2Lesson2StarterPalette(lesson2.appearance.palette)) return portfolio
  const cleared = setModule2Lesson2Palette(portfolio, [])
  return cleared.ok ? cleared.portfolio : portfolio
}

/** 只记下第 2 关点过复制。不保存外部回复，不填色，也不改课时 1。再次点复制保留第一次的时间。 */
export function markModule2Lesson2PalettePromptCopied(portfolio: Module2Portfolio, now: string): Module2Lesson2UpdateResult {
  const lesson2 = requireLesson2(portfolio)
  if (!lesson2) return fail("课时 2 还没有开始。")
  if (lesson2.palettePromptCopiedAt) return { ok: true, portfolio }
  return { ok: true, portfolio: { ...portfolio, lesson2: { ...lesson2, palettePromptCopiedAt: now } } }
}

export function setModule2Lesson2Palette(portfolio: Module2Portfolio, palette: Lesson2PaletteColor[]): Module2Lesson2UpdateResult {
  const lesson2 = requireLesson2(portfolio)
  if (!lesson2) return fail("课时 2 还没有开始。")
  if (palette.length > LIMITS.palette) return fail("色卡最多 5 个颜色。")
  const normalized: Lesson2PaletteColor[] = []
  const seen = new Set<string>()
  for (const color of palette) {
    if (color.label.length > LIMITS.colorLabel) return fail("颜色名称超过 30 个字。")
    const hex = canonicalizeModule2Hex(color.hex)
    if (!hex) return fail("颜色需要写成 #RGB 或 #RRGGBB。")
    if (seen.has(hex)) continue
    seen.add(hex)
    normalized.push({ hex, label: color.label })
  }
  const sameHex = paletteHexKey(lesson2.appearance.palette) === paletteHexKey(normalized)
  const sameLabel = paletteLabelKey(lesson2.appearance.palette) === paletteLabelKey(normalized)
  if (
    sameHex
    && sameLabel
    && lesson2.appearance.palette.length === normalized.length
    && lesson2.appearance.palette.every((color, index) => color.hex === normalized[index]?.hex && color.label === normalized[index]?.label)
  ) {
    return { ok: true, portfolio }
  }
  return {
    ok: true,
    portfolio: withAppearance(
      portfolio,
      lesson2,
      { ...lesson2.appearance, palette: normalized, confirmedAt: sameHex && sameLabel ? lesson2.appearance.confirmedAt : null },
      { clearReview: !sameHex, clearShared: !(sameHex && sameLabel) },
    ),
  }
}

export function confirmModule2Lesson2Appearance(portfolio: Module2Portfolio, now: string): Module2Lesson2UpdateResult {
  const lesson2 = requireLesson2(portfolio)
  if (!lesson2) return fail("课时 2 还没有开始。")
  const gates = computeModule2Lesson2Gates({
    ...portfolio,
    lesson2: { ...lesson2, appearance: { ...lesson2.appearance, confirmedAt: lesson2.appearance.confirmedAt ?? now } },
  })
  if (!gates.step1) return fail("请先确认角色外观。")
  const words = normalizeModule2Lesson2List(lesson2.appearance.words)
  if (words.length < 2 || words.length > 3) return fail("请保留 2—3 个不同的视觉词。")
  const colors = lesson2.appearance.palette.map(color => canonicalizeModule2Hex(color.hex)).filter((hex): hex is string => hex !== null)
  const uniqueColors = [...new Set(colors)]
  if (uniqueColors.length < 3 || uniqueColors.length > 5) return fail("请选择 3—5 个不同的颜色。")
  if (normalizeModule2Lesson2Text(lesson2.appearance.reason) === "") return fail("请写一句选择理由。")
  if (!lesson2.palettePromptCopiedAt) return fail("请先复制提示词。")
  const nextAppearance: Lesson2Appearance = { ...lesson2.appearance, words, confirmedAt: lesson2.appearance.confirmedAt ?? now }
  const same = lesson2.appearance.confirmedAt !== null && sameList(lesson2.appearance.words, words)
  if (same && settingsSnapshotsEqual(snapshotModule2Lesson2Settings(lesson2), snapshotModule2Lesson2Settings({ ...lesson2, appearance: nextAppearance }))) {
    return { ok: true, portfolio }
  }
  return { ok: true, portfolio: commit(portfolio, { ...lesson2, appearance: { ...nextAppearance, confirmedAt: now } }) }
}

export function setModule2Lesson2PromptDraft(portfolio: Module2Portfolio, promptDraft: string): Module2Lesson2UpdateResult {
  const lesson2 = requireLesson2(portfolio)
  if (!lesson2) return fail("课时 2 还没有开始。")
  if (promptDraft.length > LIMITS.prompt) return fail("提示词草稿超过 8000 个字。")
  if (lesson2.promptDraft === promptDraft) return { ok: true, portfolio }
  return { ok: true, portfolio: { ...portfolio, lesson2: { ...lesson2, promptDraft } } }
}

export function selectModule2Lesson2ReferenceVersion(portfolio: Module2Portfolio, versionId: string): Module2Lesson2UpdateResult {
  const lesson2 = requireLesson2(portfolio)
  if (!lesson2) return fail("课时 2 还没有开始。")
  const version = portfolio.imageVersions.find(item => item.id === versionId)
  if (!version || version.slot !== "character-reference") return fail("请选择一张角色参考图。")
  if (portfolio.selectedVersions["character-reference"] === versionId) return { ok: true, portfolio }
  return {
    ok: true,
    portfolio: commit({
      ...portfolio,
      selectedVersions: { ...portfolio.selectedVersions, "character-reference": versionId },
    }, {
      ...lesson2,
      referenceReview: null,
      sharedConfirmation: null,
    }),
  }
}

export function confirmModule2Lesson2ReferenceReview(
  portfolio: Module2Portfolio,
  input: { featuresVisible: boolean; noObviousConflict: boolean; reusableForLaterFrames: boolean; choiceReason: string },
  now: string,
): Module2Lesson2UpdateResult {
  const lesson2 = requireLesson2(portfolio)
  if (!lesson2) return fail("课时 2 还没有开始。")
  if (!computeModule2Lesson2Gates(portfolio).step2 && lesson2.appearance.confirmedAt === null) {
    return fail("请先确认配色和风格。")
  }
  if (!computeModule2Lesson2Gates({ ...portfolio, lesson2: { ...lesson2, referenceReview: null } }).step2) {
    return fail("请先确认配色和风格。")
  }
  const versionId = portfolio.selectedVersions["character-reference"]
  const version = portfolio.imageVersions.find(item => item.id === versionId)
  if (!version || version.slot !== "character-reference") return fail("请先选定一张角色参考图。")
  if (normalizeModule2Lesson2Text(version.prompt) === "") return fail("这张图还没有实际使用的提示词。")
  if (!input.featuresVisible || !input.noObviousConflict || !input.reusableForLaterFrames) {
    return fail("三项自查都需要确认。")
  }
  if (input.choiceReason.length > LIMITS.choiceReason) return fail("选图理由超过 1000 个字。")
  if (normalizeModule2Lesson2Text(input.choiceReason) === "") return fail("请写下选图理由。")
  const review: Lesson2ReferenceReview = {
    versionId: version.id,
    settingsSnapshot: snapshotModule2Lesson2Settings(lesson2),
    sourceSnapshotId: lesson2.context.sourceSnapshotId,
    storyboardSnapshot: {
      opening: lesson2.context.storyboardSnapshot.opening,
      development: lesson2.context.storyboardSnapshot.development,
      turn: lesson2.context.storyboardSnapshot.turn,
      ending: lesson2.context.storyboardSnapshot.ending,
    },
    featuresVisible: true,
    noObviousConflict: true,
    reusableForLaterFrames: true,
    choiceReason: input.choiceReason,
    confirmedAt: now,
  }
  const previous = lesson2.referenceReview
  if (
    previous
    && previous.versionId === review.versionId
    && previous.featuresVisible && previous.noObviousConflict && previous.reusableForLaterFrames
    && sameText(previous.choiceReason, review.choiceReason)
    && settingsSnapshotsEqual(previous.settingsSnapshot, review.settingsSnapshot)
    && previous.sourceSnapshotId === review.sourceSnapshotId
    && storyboardSnapshotsEqual(previous.storyboardSnapshot, review.storyboardSnapshot)
  ) {
    return { ok: true, portfolio }
  }
  return { ok: true, portfolio: commit(portfolio, { ...lesson2, referenceReview: review }) }
}

/** 学生明确复核后才更新 context。内容已经一致时不清除原有选图核对。 */
export function acknowledgeModule2Lesson2Context(portfolio: Module2Portfolio): Module2Lesson2UpdateResult {
  const lesson2 = requireLesson2(portfolio)
  if (!lesson2) return fail("课时 2 还没有开始。")
  const source = portfolio.sourceSnapshot
  if (!source || portfolio.storyboard.confirmedAt === null || portfolio.storyboard.sourceSnapshotId !== source.id) {
    return fail("请先回到课时 1 核对小说和四个画面。")
  }
  const storyboardSnapshot = snapshotModule2Lesson2Storyboard(portfolio)
  if (lesson2.context.sourceSnapshotId === source.id && storyboardSnapshotsEqual(lesson2.context.storyboardSnapshot, storyboardSnapshot)) {
    return { ok: true, portfolio }
  }
  return {
    ok: true,
    portfolio: commit(portfolio, {
      ...lesson2,
      context: { sourceSnapshotId: source.id, storyboardSnapshot },
      referenceReview: null,
      sharedConfirmation: null,
    }),
  }
}

export function confirmModule2Lesson2SharedSettings(portfolio: Module2Portfolio, now: string): Module2Lesson2UpdateResult {
  const lesson2 = requireLesson2(portfolio)
  if (!lesson2) return fail("课时 2 还没有开始。")
  const source = portfolio.sourceSnapshot
  const selectedId = portfolio.selectedVersions["character-reference"]
  if (!computeModule2Lesson2Gates(portfolio).step3 || !source || !selectedId) {
    return fail("请先完成角色、配色和参考图核对。")
  }
  if (portfolio.storyboard.confirmedAt === null || portfolio.storyboard.sourceSnapshotId !== source.id) {
    return fail("请先回到课时 1 确认四个画面。")
  }
  if (lesson2.context.sourceSnapshotId !== source.id || !storyboardSnapshotsEqual(lesson2.context.storyboardSnapshot, snapshotModule2Lesson2Storyboard(portfolio))) {
    return fail("小说或四个画面有变化，请先在本课核对后再确认。")
  }
  const shared = {
    confirmedAt: now,
    sourceSnapshotId: source.id,
    storyboardSnapshot: snapshotModule2Lesson2Storyboard(portfolio),
    settingsSnapshot: snapshotModule2Lesson2Settings(lesson2),
    selectedVersionId: selectedId,
  }
  const previous = lesson2.sharedConfirmation
  if (
    previous
    && previous.sourceSnapshotId === shared.sourceSnapshotId
    && previous.selectedVersionId === shared.selectedVersionId
    && storyboardSnapshotsEqual(previous.storyboardSnapshot, shared.storyboardSnapshot)
    && settingsSnapshotsEqual(previous.settingsSnapshot, shared.settingsSnapshot)
  ) {
    return { ok: true, portfolio }
  }
  const drafted = commit(portfolio, { ...lesson2, sharedConfirmation: shared })
  if (drafted.lesson2?.completed && drafted.lesson2.completedAt === null) {
    return { ok: true, portfolio: { ...drafted, lesson2: { ...drafted.lesson2, completedAt: now } } }
  }
  return { ok: true, portfolio: drafted }
}

export function rememberModule2Lesson2Step(portfolio: Module2Portfolio, step: Module2Lesson2StepId): Module2Portfolio {
  if (!portfolio.lesson2) return portfolio
  const furthest = getModule2Lesson2FurthestStep(portfolio)
  const bounded: Module2Lesson2StepId = step > furthest ? furthest : step
  if (portfolio.lesson2.step === bounded) return portfolio
  return syncModule2Lesson2Flags({ ...portfolio, lesson2: { ...portfolio.lesson2, step: bounded } })
}
