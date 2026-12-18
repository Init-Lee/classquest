/**
 * 文件说明：模块 2 学习档案 v1—v6 运行时白名单校验与统一解码。
 * 职责：各版先按原形状校验，再把旧档迁移并复核为 v6。保留历史 v4 开发态兼容规则。第六课的草稿和历史证据独立重建，课堂完成另行计算。
 * 更新触发：档案字段、长度上限、引用规则、课时状态或迁移入口变化时同步更新 migrate.ts 与回归测试。
 *
 * 安全约定：只读取输入对象的自有属性（hasOwnProperty），`__proto__`、`constructor` 等危险键既不读取也不复制，
 * 输出对象逐字段新建，不做任何原型合并或展开拷贝。
 */

import { RESOURCE_LIMITS } from "@/modules/module-2-ai-comic/constants/resource-limits"
import { canonicalizeModule2Hex } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  dedupeLesson4SourceAssetIds,
  isLesson4SourceRoleAllowed,
  lesson4SourcePointerKey,
  sameLesson4AssetIdSet,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  isLesson6PanelVersion,
  sameLesson6Composition,
  sameLesson6Panels,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson6-composition"
import {
  migrateModule2PortfolioV1ToCurrent,
  migrateModule2PortfolioV2ToCurrent,
  migrateModule2PortfolioV3ToCurrent,
  migrateModule2PortfolioV4ToV5,
  migrateModule2PortfolioV5ToV6,
} from "@/modules/module-2-ai-comic/domains/portfolio/migrate"
import {
  MODULE2_FOUR_PARTS,
  MODULE2_IMAGE_RECORD_ORIGINS_V2,
  MODULE2_IMAGE_RECORD_ORIGINS_V3,
  MODULE2_IMAGE_SLOTS,
  MODULE2_LESSON3_SLOTS,
  MODULE2_LESSON4_ENDING_SOURCE_ROLES,
  MODULE2_LESSON4_SLOTS,
  MODULE2_LESSON5_SLOTS,
  MODULE2_MODULE_ID,
  MODULE2_SCHEMA_VERSION,
  MODULE2_SCHEMA_VERSION_V1,
  MODULE2_SCHEMA_VERSION_V2,
  MODULE2_SCHEMA_VERSION_V3,
  MODULE2_SCHEMA_VERSION_V4,
  MODULE2_SCHEMA_VERSION_V5,
  MODULE2_SELECTABLE_SLOTS,
  MODULE2_SOURCE_ORIGINS,
  MODULE2_VERSION_PROMPT_REVIEW_STATUSES,
  type FourPart,
  type ImageVersion,
  type ImageVersionV4,
  type ImageVersionV1,
  type ImageVersionV2,
  type ImageVersionV3,
  type Lesson4Check1,
  type Lesson4ContextConfirmation,
  type Lesson4RoundSource,
  type Lesson4GenerationContext,
  type Lesson4GenerationRoundBasis,
  type Lesson4PanelReview,
  type Lesson4PanelSemanticSnapshot,
  type Lesson4PanelSlot,
  type Lesson4PanelState,
  type Lesson4ReviewNeeded,
  type Lesson4SourcePointer,
  type Lesson5ActiveDraft,
  type Lesson5CompletionSnapshot,
  type Lesson5EntryBaseline,
  type Lesson5GenerationContext,
  type Lesson5GenerationRoundBasis,
  type Lesson5PanelSet,
  type Lesson5ReadThrough,
  type Lesson5ReviewNeeded,
  type Lesson5RoundBinding,
  type Lesson5SelectionPromotion,
  type Module2Lesson4State,
  type Module2Lesson5State,
  type Lesson6Caption,
  type Lesson6Composition,
  type Lesson6Final,
  type Lesson6ReaderCheck,
  type Lesson6VisibleDraft,
  type Module2Lesson6State,
  type Module2PortfolioV5,
  type Module2PortfolioV6,
  type Module2Lesson4StepId,
  type Module2PortfolioV3,
  type Module2PortfolioV4,
  type Iteration,
  type Lesson2Appearance,
  type Lesson2Character,
  type Lesson2Context,
  type Lesson2GenerationContext,
  type Lesson2PaletteColor,
  type Lesson2ReferenceReview,
  type Lesson2ReviewNeeded,
  type Lesson2SettingsSnapshot,
  type Lesson2SharedConfirmation,
  type Lesson2State,
  type Lesson2StoryboardSnapshot,
  type Lesson2VisualSnapshot,
  type Lesson3ConnectionReview,
  type Lesson3ContextConfirmation,
  type Lesson3ContextSnapshot,
  type Lesson3GenerationContext,
  type Lesson3PanelReview,
  type Lesson3PanelSemanticSnapshot,
  type Lesson3PanelSlot,
  type Lesson3PanelState,
  type Lesson3PromptDraftBasis,
  type Lesson3ReferenceSnapshot,
  type Lesson3ReviewNeeded,
  type Lesson3SelectedPairSnapshot,
  type Lesson3TwoFrameSentences,
  type Lesson3VersionChoiceReview,
  type Lesson3VersionPromptReview,
  type Lesson3WorkingSharedSettings,
  type Module2Lesson1State,
  type Module2Lesson1StepId,
  type Module2Lesson2StepId,
  type Module2Lesson3State,
  type Module2Lesson3StepId,
  type Module2Portfolio,
  type Module2PortfolioV1,
  type Module2PortfolioV2,
  type SelectableSlot,
  type SourceImportDraft,
  type SourceSnapshot,
  type Storyboard,
  type StudentIdentity,
  type VisualDirection,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

/** 字段长度上限（字符数）。小说正文上限取 RESOURCE_LIMITS，其余为结构性上限。 */
export const MODULE2_FIELD_LIMITS = {
  id: 128,
  identity: 64,
  filename: 255,
  storyTitle: 200,
  novelPart: RESOURCE_LIMITS.novelPartMaxChars,
  importNote: 2_000,
  sampleObservation: 2_000,
  sceneSentence: 500,
  sceneDescription: 2_000,
  visualWord: 30,
  visualWordsMax: 6,
  visualReason: 1_000,
  referenceStyleId: 64,
  prompt: 8_000,
  toolLabel: 100,
  note: 2_000,
  iterationText: 2_000,
  connectionText: 3_000,
  listMax: 2_000,
  characterLabel: 80,
  trait: 120,
  traitsMax: 5,
  supportingNote: 500,
  paletteMax: 5,
  colorLabel: 30,
  choiceReason: 1_000,
} as const

export type Module2ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: "future-version" | "invalid"; message: string; errors: string[] }

export type Module2DecodeResult = Module2ValidationResult<Module2Portfolio>

const EMBEDDED_BINARY = /^\s*(?:data:|blob:)/i

const SHA256_HEX = /^[0-9a-f]{64}$/
const ASSET_ID = /^sha256:[0-9a-f]{64}$/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/

type Record_ = Record<string, unknown>

class Collector {
  readonly errors: string[] = []
  add(path: string, message: string): void {
    if (this.errors.length < 50) this.errors.push(`${path}：${message}`)
  }
}

function isRecord(value: unknown): value is Record_ {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** 只读取自有属性，防止从原型链读到被污染的值。 */
function own(source: Record_, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(source, key) ? source[key] : undefined
}

function readRecord(c: Collector, source: Record_, key: string, path: string): Record_ | null {
  const value = own(source, key)
  if (!isRecord(value)) {
    c.add(`${path}.${key}`, "须为对象")
    return null
  }
  return value
  }

function readString(c: Collector, source: Record_, key: string, path: string, max: number): string {
  const value = own(source, key)
    if (typeof value !== "string") {
    c.add(`${path}.${key}`, "须为字符串")
      return ""
    }
  if (value.length > max) c.add(`${path}.${key}`, `长度超过 ${max} 字符`)
    return value
  }

function readNonEmptyString(c: Collector, source: Record_, key: string, path: string, max: number): string {
  const value = readString(c, source, key, path, max)
  if (typeof own(source, key) === "string" && value.trim() === "") c.add(`${path}.${key}`, "不能为空")
  return value
}

function readNullableString(c: Collector, source: Record_, key: string, path: string, max: number): string | null {
  const value = own(source, key)
    if (value === null) return null
  return readString(c, source, key, path, max)
  }

function readBoolean(c: Collector, source: Record_, key: string, path: string): boolean {
  const value = own(source, key)
    if (typeof value !== "boolean") {
    c.add(`${path}.${key}`, "须为布尔值")
      return false
    }
    return value
  }

function readIso(c: Collector, source: Record_, key: string, path: string): string {
  const value = own(source, key)
  if (typeof value !== "string" || !ISO_DATE.test(value) || Number.isNaN(Date.parse(value))) {
    c.add(`${path}.${key}`, "须为 ISO 8601 时间字符串")
    return typeof value === "string" ? value : ""
    }
    return value
  }

function readNullableIso(c: Collector, source: Record_, key: string, path: string): string | null {
  if (own(source, key) === null) return null
  return readIso(c, source, key, path)
}

/** 字段不存在或 IndexedDB 结构化克隆保留为 undefined/null 时均视为 null，不把存量档案判成损坏。 */
function readOptionalNullableIso(c: Collector, source: Record_, key: string, path: string): string | null {
  if (!Object.prototype.hasOwnProperty.call(source, key)) return null
  const raw = own(source, key)
  if (raw === null || raw === undefined) return null
  return readIso(c, source, key, path)
}

function readEnum<T extends string>(c: Collector, source: Record_, key: string, path: string, allowed: readonly T[]): T {
  const value = own(source, key)
  if (typeof value !== "string" || !(allowed as readonly string[]).includes(value)) {
    c.add(`${path}.${key}`, `须为 ${allowed.join(" / ")} 之一`)
    return allowed[0]
  }
  return value as T
}

function readArray(c: Collector, source: Record_, key: string, path: string, max: number = MODULE2_FIELD_LIMITS.listMax): unknown[] {
  const value = own(source, key)
  if (!Array.isArray(value)) {
    c.add(`${path}.${key}`, "须为数组")
    return []
  }
  if (value.length > max) c.add(`${path}.${key}`, `条目数超过 ${max}`)
  return value.slice(0, max)
}

function readAssetId(c: Collector, value: unknown, path: string): string {
  if (typeof value !== "string" || !ASSET_ID.test(value)) {
    c.add(path, "须为 sha256: 加 64 位小写十六进制")
    return typeof value === "string" ? value : ""
    }
    return value
  }

function parseIdentity(c: Collector, source: Record_, key: string, path: string): StudentIdentity {
  const record = readRecord(c, source, key, path) ?? {}
  const base = `${path}.${key}`
  return {
    clazz: readString(c, record, "clazz", base, MODULE2_FIELD_LIMITS.identity),
    studentName: readString(c, record, "studentName", base, MODULE2_FIELD_LIMITS.identity),
    classSeatCode: readString(c, record, "classSeatCode", base, MODULE2_FIELD_LIMITS.identity),
  }
}

function parseParts(c: Collector, source: Record_, path: string, requireFilled: boolean): Record<FourPart, string> {
  const record = readRecord(c, source, "parts", path) ?? {}
  const read = requireFilled ? readNonEmptyString : readString
  const result = {} as Record<FourPart, string>
  for (const part of MODULE2_FOUR_PARTS) {
    result[part] = read(c, record, part, `${path}.parts`, MODULE2_FIELD_LIMITS.novelPart)
  }
  return result
}

/** 候选与已确认快照共用字段；已确认快照要求题目与四段完整。 */
function parseSourceCommon(c: Collector, record: Record_, path: string, confirmed: boolean): SourceImportDraft {
  const fileSha = readNullableString(c, record, "sourceFileSha256", path, 64)
  if (fileSha !== null && !SHA256_HEX.test(fileSha)) c.add(`${path}.sourceFileSha256`, "须为 64 位小写十六进制或 null")
  const readTitle = confirmed ? readNonEmptyString : readString
  return {
    origin: readEnum(c, record, "origin", path, MODULE2_SOURCE_ORIGINS),
    filename: readNullableString(c, record, "filename", path, MODULE2_FIELD_LIMITS.filename),
    sourceFileSha256: fileSha,
    importedAt: readIso(c, record, "importedAt", path),
    sourceConfirmedAt: readNullableIso(c, record, "sourceConfirmedAt", path),
    student: parseIdentity(c, record, "student", path),
    storyTitle: readTitle(c, record, "storyTitle", path, MODULE2_FIELD_LIMITS.storyTitle),
    parts: parseParts(c, record, path, confirmed),
    isTeachingSample: readBoolean(c, record, "isTeachingSample", path),
    importNote: readString(c, record, "importNote", path, MODULE2_FIELD_LIMITS.importNote),
  }
}

function parseSnapshot(c: Collector, value: unknown, path: string): SourceSnapshot | null {
  if (!isRecord(value)) {
    c.add(path, "须为对象")
    return null
  }
  return {
    id: readNonEmptyString(c, value, "id", path, MODULE2_FIELD_LIMITS.id),
    studentConfirmedAt: readIso(c, value, "studentConfirmedAt", path),
    ...parseSourceCommon(c, value, path, true),
  }
}

function parseLesson1(c: Collector, source: Record_, path: string): Module2Lesson1State {
  const record = readRecord(c, source, "lesson1", path) ?? {}
  const base = `${path}.lesson1`
  if (own(record, "contentVersion") !== 1) c.add(`${base}.contentVersion`, "须为 1")
  const step = own(record, "step")
  if (step !== 1 && step !== 2 && step !== 3 && step !== 4) c.add(`${base}.step`, "须为 1—4")
  const review = readRecord(c, record, "reviewNeeded", base) ?? {}
  return {
    contentVersion: 1,
    step: (typeof step === "number" && step >= 1 && step <= 4 ? step : 1) as Module2Lesson1StepId,
    step1Completed: readBoolean(c, record, "step1Completed", base),
    step2Completed: readBoolean(c, record, "step2Completed", base),
    step3Completed: readBoolean(c, record, "step3Completed", base),
    step4Completed: readBoolean(c, record, "step4Completed", base),
    completed: readBoolean(c, record, "completed", base),
    completedAt: readNullableIso(c, record, "completedAt", base),
    sampleObservation: readString(c, record, "sampleObservation", base, MODULE2_FIELD_LIMITS.sampleObservation),
    sampleViewed: readBoolean(c, record, "sampleViewed", base),
    reviewNeeded: {
      storyboard: readBoolean(c, review, "storyboard", `${base}.reviewNeeded`),
      visualDirection: readBoolean(c, review, "visualDirection", `${base}.reviewNeeded`),
    },
  }
}

function parseStoryboard(c: Collector, source: Record_, path: string): Storyboard {
  const record = readRecord(c, source, "storyboard", path) ?? {}
  const base = `${path}.storyboard`
  const frames = readRecord(c, record, "frames", base) ?? {}
  const parsedFrames = {} as Storyboard["frames"]
  for (const part of MODULE2_FOUR_PARTS) {
    const frame = readRecord(c, frames, part, `${base}.frames`) ?? {}
    parsedFrames[part] = {
      sceneSentence: readString(c, frame, "sceneSentence", `${base}.frames.${part}`, MODULE2_FIELD_LIMITS.sceneSentence),
    }
  }
  return {
    sourceSnapshotId: readNullableString(c, record, "sourceSnapshotId", base, MODULE2_FIELD_LIMITS.id),
    frames: parsedFrames,
    confirmedAt: readNullableIso(c, record, "confirmedAt", base),
  }
}

function parseVisualDirection(c: Collector, source: Record_, path: string): VisualDirection {
  const record = readRecord(c, source, "visualDirection", path) ?? {}
  const base = `${path}.visualDirection`
  const words = readArray(c, record, "words", base, MODULE2_FIELD_LIMITS.visualWordsMax).map((word, index) => {
    if (typeof word !== "string") {
      c.add(`${base}.words[${index}]`, "须为字符串")
      return ""
    }
    if (word.length > MODULE2_FIELD_LIMITS.visualWord) c.add(`${base}.words[${index}]`, `长度超过 ${MODULE2_FIELD_LIMITS.visualWord} 字符`)
    return word
  })
  return {
    words,
    reason: readString(c, record, "reason", base, MODULE2_FIELD_LIMITS.visualReason),
    referenceStyleId: readNullableString(c, record, "referenceStyleId", base, MODULE2_FIELD_LIMITS.referenceStyleId),
    confirmedAt: readNullableIso(c, record, "confirmedAt", base),
  }
}

function rejectEmbeddedBinary(c: Collector, value: string, path: string): void {
  if (EMBEDDED_BINARY.test(value)) c.add(path, "不能保存图片数据或临时地址")
}

function parseImageVersionV1(c: Collector, value: unknown, path: string): ImageVersionV1 | null {
  if (!isRecord(value)) {
    c.add(path, "须为对象")
    return null
  }
  const prompt = readString(c, value, "prompt", path, MODULE2_FIELD_LIMITS.prompt)
  const note = readString(c, value, "note", path, MODULE2_FIELD_LIMITS.note)
  rejectEmbeddedBinary(c, prompt, `${path}.prompt`)
  rejectEmbeddedBinary(c, note, `${path}.note`)
  return {
    id: readNonEmptyString(c, value, "id", path, MODULE2_FIELD_LIMITS.id),
    slot: readEnum(c, value, "slot", path, MODULE2_IMAGE_SLOTS),
    sourceSnapshotId: readNonEmptyString(c, value, "sourceSnapshotId", path, MODULE2_FIELD_LIMITS.id),
    mainAssetId: readAssetId(c, own(value, "mainAssetId"), `${path}.mainAssetId`),
    originalAssetId: readAssetId(c, own(value, "originalAssetId"), `${path}.originalAssetId`),
    prompt,
    referenceAssetIds: readArray(c, value, "referenceAssetIds", path, 20)
      .map((item, index) => readAssetId(c, item, `${path}.referenceAssetIds[${index}]`)),
    createdAt: readIso(c, value, "createdAt", path),
    toolLabel: readString(c, value, "toolLabel", path, MODULE2_FIELD_LIMITS.toolLabel),
    note,
  }
}

function parseIteration(c: Collector, value: unknown, path: string): Iteration | null {
  if (!isRecord(value)) {
    c.add(path, "须为对象")
    return null
  }
  const text = (key: string) => readString(c, value, key, path, MODULE2_FIELD_LIMITS.iterationText)
  const versionRef = (key: string) => readNonEmptyString(c, value, key, path, MODULE2_FIELD_LIMITS.id)
  return {
    id: readNonEmptyString(c, value, "id", path, MODULE2_FIELD_LIMITS.id),
    problem: text("problem"),
    evidence: text("evidence"),
    changedConditions: text("changedConditions"),
    beforeVersionId: versionRef("beforeVersionId"),
    afterVersionId: versionRef("afterVersionId"),
    judgment: text("judgment"),
    selectedVersionId: versionRef("selectedVersionId"),
    createdAt: readIso(c, value, "createdAt", path),
  }
}

function parseSelectedVersions(c: Collector, source: Record_, path: string): Partial<Record<SelectableSlot, string>> {
  const record = readRecord(c, source, "selectedVersions", path) ?? {}
  const result: Partial<Record<SelectableSlot, string>> = {}
  for (const key of Object.keys(record)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") continue
    if (!(MODULE2_SELECTABLE_SLOTS as readonly string[]).includes(key)) {
      c.add(`${path}.selectedVersions.${key}`, "未知的选图槽位")
      continue
    }
    const rawSlotValue = own(record, key)
    // IndexedDB 结构化克隆会保留 { turn: undefined } 等未选图槽位自有键，安全视为未选图
    if (rawSlotValue === undefined || rawSlotValue === null) continue
    result[key as SelectableSlot] = readNonEmptyString(c, record, key, `${path}.selectedVersions`, MODULE2_FIELD_LIMITS.id)
  }
  return result
}

function checkUnique(c: Collector, ids: string[], path: string): void {
  const seen = new Set<string>()
  for (const id of ids) {
    if (seen.has(id)) c.add(path, `ID 重复：${id}`)
    seen.add(id)
  }
}

interface ReferenceCarrier {
  sourceSnapshot: { id: string } | null
  sourceHistory: { id: string }[]
  storyboard: { sourceSnapshotId: string | null }
  assetIds: string[]
  imageVersions: Pick<ImageVersionV1, "id" | "sourceSnapshotId" | "mainAssetId" | "originalAssetId" | "referenceAssetIds">[]
  selectedVersions: Partial<Record<string, string>>
  iterations: Pick<Iteration, "id" | "beforeVersionId" | "afterVersionId" | "selectedVersionId">[]
}

/** 引用关系：版本引用的资产在库存中；选中版本与修改记录引用的版本存在；版本与选景引用的来源存在。 */
function checkReferences(c: Collector, portfolio: ReferenceCarrier): void {
  const snapshotIds = new Set<string>(portfolio.sourceHistory.map(item => item.id))
  if (portfolio.sourceSnapshot) snapshotIds.add(portfolio.sourceSnapshot.id)
  checkUnique(c, [
    ...(portfolio.sourceSnapshot ? [portfolio.sourceSnapshot.id] : []),
    ...portfolio.sourceHistory.map(item => item.id),
  ], "portfolio.sourceSnapshot/sourceHistory")
  checkUnique(c, portfolio.assetIds, "portfolio.assetIds")
  checkUnique(c, portfolio.imageVersions.map(item => item.id), "portfolio.imageVersions")
  checkUnique(c, portfolio.iterations.map(item => item.id), "portfolio.iterations")

  const sbSource = portfolio.storyboard.sourceSnapshotId
  if (sbSource !== null && !snapshotIds.has(sbSource)) {
    c.add("portfolio.storyboard.sourceSnapshotId", `引用的来源不存在：${sbSource}`)
  }

  const inventory = new Set(portfolio.assetIds)
  const versionIds = new Set<string>()
  portfolio.imageVersions.forEach((version, index) => {
    const path = `portfolio.imageVersions[${index}]`
    versionIds.add(version.id)
    if (!snapshotIds.has(version.sourceSnapshotId)) c.add(`${path}.sourceSnapshotId`, `引用的来源不存在：${version.sourceSnapshotId}`)
    for (const assetId of [version.mainAssetId, version.originalAssetId, ...version.referenceAssetIds]) {
      if (!inventory.has(assetId)) c.add(path, `引用的资产不在 assetIds 中：${assetId}`)
    }
  })

  for (const [slot, versionId] of Object.entries(portfolio.selectedVersions)) {
    if (versionId && !versionIds.has(versionId)) c.add(`portfolio.selectedVersions.${slot}`, `引用的版本不存在：${versionId}`)
  }

  portfolio.iterations.forEach((iteration, index) => {
    const path = `portfolio.iterations[${index}]`
    for (const key of ["beforeVersionId", "afterVersionId", "selectedVersionId"] as const) {
      if (!versionIds.has(iteration[key])) c.add(`${path}.${key}`, `引用的版本不存在：${iteration[key]}`)
    }
    if (iteration.selectedVersionId !== iteration.beforeVersionId && iteration.selectedVersionId !== iteration.afterVersionId) {
      c.add(`${path}.selectedVersionId`, "须为 beforeVersionId 或 afterVersionId")
    }
  })
}

function invalid<T>(errors: string[]): Module2ValidationResult<T> {
  return { ok: false, reason: "invalid", message: "学习记录内容不完整或已损坏，当前作品未改变。", errors }
}

function futureVersion<T>(schemaVersion: number, supportedVersion: number): Module2ValidationResult<T> {
    return {
      ok: false,
    reason: "future-version",
    message: `这份学习记录来自更新版本（格式版本 ${schemaVersion}），当前页面只能读取版本 ${supportedVersion}。请使用更新后的页面打开，当前作品未改变。`,
    errors: [`portfolio.schemaVersion：不支持未来版本 ${schemaVersion}`],
  }
}

/**
 * 只校验 v1。schema 不是 1 时拒绝，不用默认值补字段，也不把 v2/v3 当成 v1 读掉新字段。
 * 只判断结构是否合法；是否“完成”由 gate 函数按真实字段重算。
 */
export function validateModule2PortfolioV1(input: unknown): Module2ValidationResult<Module2PortfolioV1> {
  if (!isRecord(input)) {
    return { ok: false, reason: "invalid", message: "学习记录格式不正确。", errors: ["portfolio：须为对象"] }
  }
  const schemaVersion = own(input, "schemaVersion")
  const c = new Collector()
  const path = "portfolio"
  if (schemaVersion !== MODULE2_SCHEMA_VERSION_V1) c.add(`${path}.schemaVersion`, `须为 ${MODULE2_SCHEMA_VERSION_V1}`)
  if (own(input, "moduleId") !== MODULE2_MODULE_ID) c.add(`${path}.moduleId`, `须为 ${MODULE2_MODULE_ID}`)
  const revision = own(input, "revision")
  if (typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 0) c.add(`${path}.revision`, "须为非负整数")

  const rawSnapshot = own(input, "sourceSnapshot")
  const rawDraft = own(input, "sourceImportDraft")
  let sourceImportDraft: SourceImportDraft | null = null
  if (rawDraft !== null) {
    if (isRecord(rawDraft)) sourceImportDraft = parseSourceCommon(c, rawDraft, `${path}.sourceImportDraft`, false)
    else c.add(`${path}.sourceImportDraft`, "须为对象或 null")
  }

  const portfolio: Module2PortfolioV1 = {
    schemaVersion: MODULE2_SCHEMA_VERSION_V1,
    id: readNonEmptyString(c, input, "id", path, MODULE2_FIELD_LIMITS.id),
    moduleId: MODULE2_MODULE_ID,
    revision: typeof revision === "number" ? revision : 0,
    createdAt: readIso(c, input, "createdAt", path),
    updatedAt: readIso(c, input, "updatedAt", path),
    student: parseIdentity(c, input, "student", path),
    sourceSnapshot: rawSnapshot === null ? null : parseSnapshot(c, rawSnapshot, `${path}.sourceSnapshot`),
    sourceImportDraft,
    sourceHistory: readArray(c, input, "sourceHistory", path)
      .map((item, index) => parseSnapshot(c, item, `${path}.sourceHistory[${index}]`))
      .filter((item): item is SourceSnapshot => item !== null),
    lesson1: parseLesson1(c, input, path),
    storyboard: parseStoryboard(c, input, path),
    visualDirection: parseVisualDirection(c, input, path),
    assetIds: readArray(c, input, "assetIds", path)
      .map((item, index) => readAssetId(c, item, `${path}.assetIds[${index}]`)),
    imageVersions: readArray(c, input, "imageVersions", path)
      .map((item, index) => parseImageVersionV1(c, item, `${path}.imageVersions[${index}]`))
      .filter((item): item is ImageVersionV1 => item !== null),
    selectedVersions: parseSelectedVersions(c, input, path),
    iterations: readArray(c, input, "iterations", path)
      .map((item, index) => parseIteration(c, item, `${path}.iterations[${index}]`))
      .filter((item): item is Iteration => item !== null),
  }

  if (c.errors.length === 0) checkReferences(c, portfolio)
  if (c.errors.length > 0) return invalid(c.errors)
  return { ok: true, value: portfolio }
}

function parseHex(c: Collector, value: unknown, path: string): string {
  if (typeof value !== "string") {
    c.add(path, "须为 #RGB 或 #RRGGBB")
    return ""
  }
  const hex = canonicalizeModule2Hex(value)
  if (!hex) c.add(path, "须为 #RGB 或 #RRGGBB")
  return hex ?? ""
}

function parseStringList(c: Collector, source: Record_, key: string, path: string, itemMax: number, listMax: number): string[] {
  return readArray(c, source, key, path, listMax).map((item, index) => {
    if (typeof item !== "string") {
      c.add(`${path}.${key}[${index}]`, "须为字符串")
      return ""
    }
    if (item.length > itemMax) c.add(`${path}.${key}[${index}]`, `长度超过 ${itemMax} 字符`)
    return item
  })
}

function parseStoryboardSnapshot(c: Collector, value: unknown, path: string): Lesson2StoryboardSnapshot {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  const read = (key: keyof Lesson2StoryboardSnapshot) => readString(c, source, key, path, MODULE2_FIELD_LIMITS.sceneSentence)
  return { opening: read("opening"), development: read("development"), turn: read("turn"), ending: read("ending") }
}

function parseSettingsSnapshot(c: Collector, value: unknown, path: string): Lesson2SettingsSnapshot {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  const paletteHexes = readArray(c, source, "paletteHexes", path, MODULE2_FIELD_LIMITS.paletteMax)
    .map((item, index) => parseHex(c, item, `${path}.paletteHexes[${index}]`))
  const seen = new Set<string>()
  for (const hex of paletteHexes) {
    if (!hex || seen.has(hex)) c.add(`${path}.paletteHexes`, "色值重复或无效")
    if (hex) seen.add(hex)
  }
  return {
    characterLabel: readString(c, source, "characterLabel", path, MODULE2_FIELD_LIMITS.characterLabel),
    traits: parseStringList(c, source, "traits", path, MODULE2_FIELD_LIMITS.trait, MODULE2_FIELD_LIMITS.traitsMax),
    visualWords: parseStringList(c, source, "visualWords", path, MODULE2_FIELD_LIMITS.visualWord, MODULE2_FIELD_LIMITS.visualWordsMax),
    paletteHexes,
    referenceStyleId: readNullableString(c, source, "referenceStyleId", path, MODULE2_FIELD_LIMITS.referenceStyleId),
    supportingNote: readString(c, source, "supportingNote", path, MODULE2_FIELD_LIMITS.supportingNote),
  }
}

function parseLesson2GenerationContext(c: Collector, value: unknown, path: string): Lesson2GenerationContext | null {
  if (!isRecord(value)) {
    c.add(path, "须为对象")
    return null
  }
  return {
    sourceSnapshotId: readNonEmptyString(c, value, "sourceSnapshotId", path, MODULE2_FIELD_LIMITS.id),
    storyboardSnapshot: parseStoryboardSnapshot(c, own(value, "storyboardSnapshot"), `${path}.storyboardSnapshot`),
    settingsSnapshot: parseSettingsSnapshot(c, own(value, "settingsSnapshot"), `${path}.settingsSnapshot`),
  }
}

function parseImageVersionV2(c: Collector, value: unknown, path: string): ImageVersionV2 | null {
  const base = parseImageVersionV1(c, value, path)
  if (!base || !isRecord(value)) return null
  const recordOrigin = readEnum(c, value, "recordOrigin", path, MODULE2_IMAGE_RECORD_ORIGINS_V2)
  const rawContext = own(value, "lesson2Context")
  if (recordOrigin === "legacy-v1") {
    if (rawContext !== null && rawContext !== undefined) {
      c.add(`${path}.lesson2Context`, "旧版本的生成上下文必须是 null")
    }
    return { ...base, recordOrigin, lesson2Context: null }
  }
  if (rawContext === null || rawContext === undefined) {
    c.add(`${path}.lesson2Context`, "课时 2 上传的图片必须带生成上下文，不能补成旧版本")
    return { ...base, recordOrigin: "lesson2-upload", lesson2Context: null }
  }
  return { ...base, recordOrigin: "lesson2-upload", lesson2Context: parseLesson2GenerationContext(c, rawContext, `${path}.lesson2Context`) }
}

function parseTwoFrameSentences(c: Collector, value: unknown, path: string): Lesson3TwoFrameSentences {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  const opening = readString(c, source, "opening", path, MODULE2_FIELD_LIMITS.sceneDescription)
  const development = readString(c, source, "development", path, MODULE2_FIELD_LIMITS.sceneDescription)
  rejectEmbeddedBinary(c, opening, `${path}.opening`)
  rejectEmbeddedBinary(c, development, `${path}.development`)
  return { opening, development }
}

function parseTwoFrameSentencesShort(c: Collector, value: unknown, path: string): Lesson3TwoFrameSentences {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  return {
    opening: readString(c, source, "opening", path, MODULE2_FIELD_LIMITS.sceneSentence),
    development: readString(c, source, "development", path, MODULE2_FIELD_LIMITS.sceneSentence),
  }
}

function parseReferenceSnapshot(c: Collector, value: unknown, path: string): Lesson3ReferenceSnapshot {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  return {
    versionId: readNonEmptyString(c, source, "versionId", path, MODULE2_FIELD_LIMITS.id),
    mainAssetId: readAssetId(c, own(source, "mainAssetId"), `${path}.mainAssetId`),
  }
}

function parseNullableReferenceSnapshot(c: Collector, value: unknown, path: string): Lesson3ReferenceSnapshot | null {
  if (value === null || value === undefined) return null
  if (!isRecord(value)) {
    c.add(path, "须为对象或 null")
    return null
  }
  return parseReferenceSnapshot(c, value, path)
}

function parseLesson3GenerationContext(c: Collector, value: unknown, path: string): Lesson3GenerationContext | null {
  if (!isRecord(value)) {
    c.add(path, "须为对象")
    return null
  }
  const sceneDescriptionSnapshot = readString(c, value, "sceneDescriptionSnapshot", path, MODULE2_FIELD_LIMITS.sceneDescription)
  rejectEmbeddedBinary(c, sceneDescriptionSnapshot, `${path}.sceneDescriptionSnapshot`)
  return {
    sourceSnapshotId: readNonEmptyString(c, value, "sourceSnapshotId", path, MODULE2_FIELD_LIMITS.id),
    slot: readEnum(c, value, "slot", path, MODULE2_LESSON3_SLOTS),
    sentencesSnapshot: parseTwoFrameSentencesShort(c, own(value, "sentencesSnapshot"), `${path}.sentencesSnapshot`),
    settingsSnapshot: parseSettingsSnapshot(c, own(value, "settingsSnapshot"), `${path}.settingsSnapshot`),
    sceneDescriptionSnapshot,
    availableReference: parseNullableReferenceSnapshot(c, own(value, "availableReference"), `${path}.availableReference`),
    confirmedAt: readIso(c, value, "confirmedAt", path),
  }
}

function parseImageVersionV3(c: Collector, value: unknown, path: string): ImageVersionV3 | null {
  const base = parseImageVersionV1(c, value, path)
  if (!base || !isRecord(value)) return null
  const recordOrigin = readEnum(c, value, "recordOrigin", path, MODULE2_IMAGE_RECORD_ORIGINS_V3)
  const rawLesson2Context = own(value, "lesson2Context")
  const rawLesson3Context = own(value, "lesson3Context")
  const rawPromptConfirmedAt = own(value, "promptConfirmedAt")

  if (recordOrigin === "legacy-v1") {
    if (rawLesson2Context !== null && rawLesson2Context !== undefined) {
      c.add(`${path}.lesson2Context`, "旧版本的课时 2 生成上下文必须是 null")
    }
    if (rawLesson3Context !== null && rawLesson3Context !== undefined) {
      c.add(`${path}.lesson3Context`, "旧版本的课时 3 生成上下文必须是 null")
    }
    if (rawPromptConfirmedAt !== null && rawPromptConfirmedAt !== undefined) {
      c.add(`${path}.promptConfirmedAt`, "旧版本的提示词确认时间必须是 null")
    }
    return {
      ...base,
      recordOrigin: "legacy-v1",
      lesson2Context: null,
      lesson3Context: null,
      promptConfirmedAt: null,
    }
  }

  if (recordOrigin === "lesson2-upload") {
    if (rawLesson3Context !== null && rawLesson3Context !== undefined) {
      c.add(`${path}.lesson3Context`, "课时 2 上传图片的课时 3 生成上下文必须是 null")
    }
    if (rawPromptConfirmedAt !== null && rawPromptConfirmedAt !== undefined) {
      c.add(`${path}.promptConfirmedAt`, "课时 2 上传图片的提示词确认时间必须是 null")
    }
    if (rawLesson2Context === null || rawLesson2Context === undefined) {
      c.add(`${path}.lesson2Context`, "课时 2 上传的图片必须带生成上下文，不能补成旧版本")
      return {
        ...base,
        recordOrigin: "lesson2-upload",
        lesson2Context: null,
        lesson3Context: null,
        promptConfirmedAt: null,
      }
    }
    return {
      ...base,
      recordOrigin: "lesson2-upload",
      lesson2Context: parseLesson2GenerationContext(c, rawLesson2Context, `${path}.lesson2Context`),
      lesson3Context: null,
      promptConfirmedAt: null,
    }
  }

  // recordOrigin === "lesson3-upload"
  if (rawLesson2Context !== null && rawLesson2Context !== undefined) {
    c.add(`${path}.lesson2Context`, "课时 3 上传图片的课时 2 生成上下文必须是 null")
  }
  const promptConfirmedAt = readIso(c, value, "promptConfirmedAt", path)
  if (base.prompt.trim() === "") {
    c.add(`${path}.prompt`, "课时 3 上传的图片必须核对并填写实际使用的提示词")
  }
  if (base.slot !== "opening" && base.slot !== "development") {
    c.add(`${path}.slot`, "课时 3 上传的图片槽位只能是 opening 或 development")
  }
  if (rawLesson3Context === null || rawLesson3Context === undefined) {
    c.add(`${path}.lesson3Context`, "课时 3 上传的图片必须带生成上下文")
    return {
      ...base,
      recordOrigin: "lesson3-upload",
      lesson2Context: null,
      lesson3Context: null,
      promptConfirmedAt,
    }
  }
  const lesson3Context = parseLesson3GenerationContext(c, rawLesson3Context, `${path}.lesson3Context`)
  if (lesson3Context && lesson3Context.slot !== base.slot) {
    c.add(`${path}.lesson3Context.slot`, "课时 3 生成上下文槽位必须与图片槽位一致")
  }
  return {
    ...base,
    recordOrigin: "lesson3-upload",
    lesson2Context: null,
    lesson3Context,
    promptConfirmedAt,
  }
}

function parseLesson4SourcePointer(
  c: Collector,
  value: unknown,
  path: string,
  panelSlot: Lesson4PanelSlot,
): Lesson4SourcePointer | null {
  if (!isRecord(value)) {
    c.add(path, "须为对象")
    return null
  }
  const role = readEnum(c, value, "role", path, MODULE2_LESSON4_ENDING_SOURCE_ROLES)
  const slot = readEnum(c, value, "slot", path, MODULE2_LESSON4_ENDING_SOURCE_ROLES)
  if (role !== slot) c.add(`${path}.slot`, "来源槽位必须和来源角色一致")
  if (!isLesson4SourceRoleAllowed(panelSlot, role)) {
    c.add(`${path}.role`, panelSlot === "turn"
      ? "画“转”只能参考角色、起或承，不能参考本格或“合”"
      : "画“合”只能参考角色、起、承或转，不能参考本格")
  }
  return {
    role,
    slot,
    versionId: readNonEmptyString(c, value, "versionId", path, MODULE2_FIELD_LIMITS.id),
    assetId: readAssetId(c, own(value, "assetId"), `${path}.assetId`),
  }
}

function parseLesson4SourceList(
  c: Collector,
  value: unknown,
  path: string,
  panelSlot: Lesson4PanelSlot,
): Lesson4SourcePointer[] {
  if (!Array.isArray(value)) {
    c.add(path, "须为数组")
    return []
  }
  if (value.length > 8) c.add(path, "来源数量超出限制")
  return value.slice(0, 8).map((item, index) =>
    parseLesson4SourcePointer(c, item, `${path}[${index}]`, panelSlot),
  ).filter((item): item is Lesson4SourcePointer => item !== null)
}

function parseLesson4GenerationContext(c: Collector, value: unknown, path: string): Lesson4GenerationContext | null {
  if (!isRecord(value)) {
    c.add(path, "须为对象")
    return null
  }
  const slot = readEnum(c, value, "slot", path, MODULE2_LESSON4_SLOTS)
  const sceneSentence = readString(c, value, "sceneSentence", path, MODULE2_FIELD_LIMITS.sceneSentence)
  const sceneDescription = readString(c, value, "sceneDescription", path, MODULE2_FIELD_LIMITS.sceneDescription)
  rejectEmbeddedBinary(c, sceneSentence, `${path}.sceneSentence`)
  rejectEmbeddedBinary(c, sceneDescription, `${path}.sceneDescription`)
  return {
    sourceSnapshotId: readNonEmptyString(c, value, "sourceSnapshotId", path, MODULE2_FIELD_LIMITS.id),
    slot,
    sceneSentence,
    sceneDescription,
    settingsSnapshot: parseSettingsSnapshot(c, own(value, "settingsSnapshot"), `${path}.settingsSnapshot`),
    availableSources: parseLesson4SourceList(c, own(value, "availableSources"), `${path}.availableSources`, slot),
    attachedSources: parseLesson4SourceList(c, own(value, "attachedSources"), `${path}.attachedSources`, slot),
    roundId: readNonEmptyString(c, value, "roundId", path, MODULE2_FIELD_LIMITS.id),
    confirmedAt: readIso(c, value, "confirmedAt", path),
  }
}

function parseImageVersionV4(c: Collector, value: unknown, path: string): ImageVersionV4 | null {
  if (!isRecord(value)) {
    parseImageVersionV3(c, value, path)
    return null
  }
  if (own(value, "recordOrigin") === "lesson4-upload") {
    const base = parseImageVersionV1(c, value, path)
    if (!base) return null
    if (base.slot !== "turn" && base.slot !== "ending") {
      c.add(`${path}.slot`, "课时 4 上传的图片槽位只能是 turn 或 ending")
    }
    if (base.prompt.trim() === "") c.add(`${path}.prompt`, "课时 4 上传的图片必须核对并填写实际使用的提示词")
    const promptConfirmedAt = readIso(c, value, "promptConfirmedAt", path)
    const rawL2Context = own(value, "lesson2Context")
    const rawL3Context = own(value, "lesson3Context")
    if (rawL2Context !== null && rawL2Context !== undefined) {
      c.add(`${path}.lesson2Context`, "课时 4 上传图片的课时 2 生成上下文必须是 null")
    }
    if (rawL3Context !== null && rawL3Context !== undefined) {
      c.add(`${path}.lesson3Context`, "课时 4 上传图片的课时 3 生成上下文必须是 null")
    }
    const rawContext = own(value, "lesson4Context")
    if (rawContext === null || rawContext === undefined) {
      c.add(`${path}.lesson4Context`, "课时 4 上传的图片必须带生成上下文")
      return {
        ...base,
        recordOrigin: "lesson4-upload",
        lesson2Context: null,
        lesson3Context: null,
        promptConfirmedAt,
        lesson4Context: null,
      }
    }
    const lesson4Context = parseLesson4GenerationContext(c, rawContext, `${path}.lesson4Context`)
    const panelSlot: Lesson4PanelSlot = base.slot === "ending" ? "ending" : "turn"
    if (lesson4Context && lesson4Context.slot !== panelSlot) {
      c.add(`${path}.lesson4Context.slot`, "课时 4 生成上下文槽位必须与图片槽位一致")
    }
    if (lesson4Context) {
      const availableKeys = new Set(lesson4Context.availableSources.map(lesson4SourcePointerKey))
      const seenAttached = new Set<string>()
      for (const [index, attached] of lesson4Context.attachedSources.entries()) {
        const key = lesson4SourcePointerKey(attached)
        if (seenAttached.has(key)) c.add(`${path}.lesson4Context.attachedSources[${index}]`, "同一来源不能重复勾选")
        seenAttached.add(key)
        if (!availableKeys.has(key)) {
          c.add(`${path}.lesson4Context.attachedSources[${index}]`, "实际附图必须来自这一轮可用的参考图")
        }
      }
      const deduped = dedupeLesson4SourceAssetIds(lesson4Context.attachedSources)
      if (!sameLesson4AssetIdSet(deduped, base.referenceAssetIds)) {
        c.add(`${path}.referenceAssetIds`, "参考图资产必须与实际勾选来源按图片去重后的结果一致")
      }
    }
    return {
      ...base,
      slot: panelSlot,
      recordOrigin: "lesson4-upload",
      lesson2Context: null,
      lesson3Context: null,
      promptConfirmedAt,
      lesson4Context,
    }
  }

  const legacy = parseImageVersionV3(c, value, path)
  if (!legacy) return null
  const rawLesson4Context = own(value, "lesson4Context")
  if (rawLesson4Context !== null && rawLesson4Context !== undefined) {
    c.add(`${path}.lesson4Context`, "只有课时 4 上传的图片才能带课时 4 生成上下文")
  }
  return { ...legacy, lesson4Context: null }
}

function parseLesson5GenerationContext(c: Collector, value: unknown, path: string): Lesson5GenerationContext | null {
  if (!isRecord(value)) {
    c.add(path, "须为对象")
    return null
  }
  const problem = readString(c, value, "problem", path, MODULE2_FIELD_LIMITS.iterationText)
  const changedConditions = readString(c, value, "changedConditions", path, MODULE2_FIELD_LIMITS.iterationText)
  const keepNote = readString(c, value, "keepNote", path, MODULE2_FIELD_LIMITS.iterationText)
  rejectEmbeddedBinary(c, problem, `${path}.problem`)
  rejectEmbeddedBinary(c, changedConditions, `${path}.changedConditions`)
  rejectEmbeddedBinary(c, keepNote, `${path}.keepNote`)
  const noReferenceAttached = readBoolean(c, value, "noReferenceAttached", path)
  const attachedAssetIds = readArray(c, value, "attachedAssetIds", path, 20)
    .map((item, index) => readAssetId(c, item, `${path}.attachedAssetIds[${index}]`))
  if (noReferenceAttached && attachedAssetIds.length > 0) {
    c.add(`${path}.attachedAssetIds`, "未附参考图时不能再列出参考图")
  }
  if (!noReferenceAttached && attachedAssetIds.length === 0) {
    c.add(`${path}.noReferenceAttached`, "附了参考图时不能标记为未附")
  }
  return {
    sourceSnapshotId: readNonEmptyString(c, value, "sourceSnapshotId", path, MODULE2_FIELD_LIMITS.id),
    slot: readEnum(c, value, "slot", path, MODULE2_LESSON5_SLOTS),
    beforeVersionId: readNonEmptyString(c, value, "beforeVersionId", path, MODULE2_FIELD_LIMITS.id),
    roundBasisVersionId: readNonEmptyString(c, value, "roundBasisVersionId", path, MODULE2_FIELD_LIMITS.id),
    problem,
    changedConditions,
    keepNote,
    attachedAssetIds,
    noReferenceAttached,
    roundId: readNonEmptyString(c, value, "roundId", path, MODULE2_FIELD_LIMITS.id),
    operationId: readNonEmptyString(c, value, "operationId", path, MODULE2_FIELD_LIMITS.id),
    confirmedAt: readIso(c, value, "confirmedAt", path),
  }
}

function parseImageVersionV5(c: Collector, value: unknown, path: string): ImageVersion | null {
  if (!isRecord(value)) {
    parseImageVersionV4(c, value, path)
    return null
  }
  if (own(value, "recordOrigin") === "lesson5-upload") {
    const base = parseImageVersionV1(c, value, path)
    if (!base) return null
    if (!(MODULE2_LESSON5_SLOTS as readonly string[]).includes(base.slot)) {
      c.add(`${path}.slot`, "课时 5 上传的图片槽位只能是 opening、development、turn 或 ending")
    }
    if (base.prompt.trim() === "") c.add(`${path}.prompt`, "课时 5 上传的图片必须核对并填写实际使用的提示词")
    const promptConfirmedAt = readIso(c, value, "promptConfirmedAt", path)
    for (const key of ["lesson2Context", "lesson3Context", "lesson4Context"] as const) {
      const raw = own(value, key)
      if (raw !== null && raw !== undefined) c.add(`${path}.${key}`, "课时 5 上传图片不能带前课生成上下文，也不能冒用课时 4 上传")
    }
    const rawContext = own(value, "lesson5Context")
    if (rawContext === null || rawContext === undefined) {
      c.add(`${path}.lesson5Context`, "课时 5 上传的图片必须带生成上下文")
      return {
        ...base,
        recordOrigin: "lesson5-upload",
        lesson2Context: null,
        lesson3Context: null,
        promptConfirmedAt,
        lesson4Context: null,
        lesson5Context: null,
      }
    }
    const lesson5Context = parseLesson5GenerationContext(c, rawContext, `${path}.lesson5Context`)
    const panelSlot = (MODULE2_LESSON5_SLOTS as readonly string[]).includes(base.slot)
      ? base.slot as Lesson5GenerationContext["slot"]
      : "opening"
    if (lesson5Context && lesson5Context.slot !== panelSlot) {
      c.add(`${path}.lesson5Context.slot`, "课时 5 生成上下文槽位必须与图片槽位一致")
    }
    if (lesson5Context && !sameLesson4AssetIdSet(lesson5Context.attachedAssetIds, base.referenceAssetIds)) {
      c.add(`${path}.referenceAssetIds`, "参考图资产必须与实际附图一致")
    }
    return {
      ...base,
      slot: panelSlot,
      recordOrigin: "lesson5-upload",
      lesson2Context: null,
      lesson3Context: null,
      promptConfirmedAt,
      lesson4Context: null,
      lesson5Context,
    }
  }

  const legacy = parseImageVersionV4(c, value, path)
  if (!legacy) return null
  const rawLesson5Context = own(value, "lesson5Context")
  if (rawLesson5Context !== null && rawLesson5Context !== undefined) {
    c.add(`${path}.lesson5Context`, "只有课时 5 上传的图片才能带课时 5 生成上下文")
  }
  return { ...legacy, lesson5Context: null }
}

function parseVisualSnapshot(c: Collector, value: unknown, path: string): Lesson2VisualSnapshot {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  return {
    words: parseStringList(c, source, "words", path, MODULE2_FIELD_LIMITS.visualWord, MODULE2_FIELD_LIMITS.visualWordsMax),
    reason: readString(c, source, "reason", path, MODULE2_FIELD_LIMITS.visualReason),
    referenceStyleId: readNullableString(c, source, "referenceStyleId", path, MODULE2_FIELD_LIMITS.referenceStyleId),
    confirmedAt: readNullableIso(c, source, "confirmedAt", path),
  }
}

function parsePalette(c: Collector, source: Record_, path: string): Lesson2PaletteColor[] {
  const colors = readArray(c, source, "palette", path, MODULE2_FIELD_LIMITS.paletteMax).map((item, index) => {
    const colorPath = `${path}.palette[${index}]`
    if (!isRecord(item)) {
      c.add(colorPath, "须为对象")
      return { hex: "", label: "" }
    }
    return {
      hex: parseHex(c, own(item, "hex"), `${colorPath}.hex`),
      label: readString(c, item, "label", colorPath, MODULE2_FIELD_LIMITS.colorLabel),
    }
  })
  const seen = new Set<string>()
  for (const color of colors) {
    if (!color.hex || seen.has(color.hex)) c.add(`${path}.palette`, "色值重复或无效")
    if (color.hex) seen.add(color.hex)
  }
  return colors
}

function parseCharacter(c: Collector, value: unknown, path: string): Lesson2Character {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  return {
    label: readString(c, source, "label", path, MODULE2_FIELD_LIMITS.characterLabel),
    traits: parseStringList(c, source, "traits", path, MODULE2_FIELD_LIMITS.trait, MODULE2_FIELD_LIMITS.traitsMax),
    supportingNote: readString(c, source, "supportingNote", path, MODULE2_FIELD_LIMITS.supportingNote),
    confirmedAt: readNullableIso(c, source, "confirmedAt", path),
  }
}

function parseAppearance(c: Collector, value: unknown, path: string): Lesson2Appearance {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  const reason = readString(c, source, "reason", path, MODULE2_FIELD_LIMITS.visualReason)
  rejectEmbeddedBinary(c, reason, `${path}.reason`)
  return {
    words: parseStringList(c, source, "words", path, MODULE2_FIELD_LIMITS.visualWord, MODULE2_FIELD_LIMITS.visualWordsMax),
    palette: parsePalette(c, source, path),
    reason,
    referenceStyleId: readNullableString(c, source, "referenceStyleId", path, MODULE2_FIELD_LIMITS.referenceStyleId),
    confirmedAt: readNullableIso(c, source, "confirmedAt", path),
  }
}

function parseReferenceReview(c: Collector, value: unknown, path: string): Lesson2ReferenceReview | null {
  if (value === null || value === undefined) return null
  if (!isRecord(value)) {
    c.add(path, "须为对象或 null")
    return null
  }
  const choiceReason = readString(c, value, "choiceReason", path, MODULE2_FIELD_LIMITS.choiceReason)
  rejectEmbeddedBinary(c, choiceReason, `${path}.choiceReason`)
  return {
    versionId: readNonEmptyString(c, value, "versionId", path, MODULE2_FIELD_LIMITS.id),
    settingsSnapshot: parseSettingsSnapshot(c, own(value, "settingsSnapshot"), `${path}.settingsSnapshot`),
    sourceSnapshotId: readNonEmptyString(c, value, "sourceSnapshotId", path, MODULE2_FIELD_LIMITS.id),
    storyboardSnapshot: parseStoryboardSnapshot(c, own(value, "storyboardSnapshot"), `${path}.storyboardSnapshot`),
    featuresVisible: readBoolean(c, value, "featuresVisible", path),
    noObviousConflict: readBoolean(c, value, "noObviousConflict", path),
    reusableForLaterFrames: readBoolean(c, value, "reusableForLaterFrames", path),
    choiceReason,
    confirmedAt: readIso(c, value, "confirmedAt", path),
  }
}

function parseSharedConfirmation(c: Collector, value: unknown, path: string): Lesson2SharedConfirmation | null {
  if (value === null || value === undefined) return null
  if (!isRecord(value)) {
    c.add(path, "须为对象或 null")
    return null
  }
  return {
    confirmedAt: readIso(c, value, "confirmedAt", path),
    sourceSnapshotId: readNonEmptyString(c, value, "sourceSnapshotId", path, MODULE2_FIELD_LIMITS.id),
    storyboardSnapshot: parseStoryboardSnapshot(c, own(value, "storyboardSnapshot"), `${path}.storyboardSnapshot`),
    settingsSnapshot: parseSettingsSnapshot(c, own(value, "settingsSnapshot"), `${path}.settingsSnapshot`),
    selectedVersionId: readNonEmptyString(c, value, "selectedVersionId", path, MODULE2_FIELD_LIMITS.id),
  }
}

function parseReviewNeeded(c: Collector, value: unknown, path: string): Lesson2ReviewNeeded {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  return {
    source: readBoolean(c, source, "source", path),
    storyboard: readBoolean(c, source, "storyboard", path),
    reference: readBoolean(c, source, "reference", path),
  }
}

function parseContext(c: Collector, value: unknown, path: string): Lesson2Context {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  return {
    sourceSnapshotId: readNonEmptyString(c, source, "sourceSnapshotId", path, MODULE2_FIELD_LIMITS.id),
    storyboardSnapshot: parseStoryboardSnapshot(c, own(source, "storyboardSnapshot"), `${path}.storyboardSnapshot`),
  }
}

function parseLesson2(c: Collector, source: Record_, path: string): Lesson2State | null {
  const raw = own(source, "lesson2")
  if (raw === undefined) {
    c.add(`${path}.lesson2`, "须为课时 2 状态或 null")
    return null
  }
  if (raw === null) return null
  if (!isRecord(raw)) {
    c.add(`${path}.lesson2`, "须为课时 2 状态或 null")
    return null
  }
  const base = `${path}.lesson2`
  if (own(raw, "contentVersion") !== 1) c.add(`${base}.contentVersion`, "须为 1")
  const step = own(raw, "step")
  if (step !== 1 && step !== 2 && step !== 3 && step !== 4) c.add(`${base}.step`, "须为 1—4")
  const promptDraft = readString(c, raw, "promptDraft", base, MODULE2_FIELD_LIMITS.prompt)
  rejectEmbeddedBinary(c, promptDraft, `${base}.promptDraft`)
  return {
    contentVersion: 1,
    startedAt: readIso(c, raw, "startedAt", base),
    step: (step === 1 || step === 2 || step === 3 || step === 4 ? step : 1) as Module2Lesson2StepId,
    completed: readBoolean(c, raw, "completed", base),
    completedAt: readNullableIso(c, raw, "completedAt", base),
    initialVisualDirection: parseVisualSnapshot(c, own(raw, "initialVisualDirection"), `${base}.initialVisualDirection`),
    context: parseContext(c, own(raw, "context"), `${base}.context`),
    character: parseCharacter(c, own(raw, "character"), `${base}.character`),
    appearance: parseAppearance(c, own(raw, "appearance"), `${base}.appearance`),
    palettePromptCopiedAt: readOptionalNullableIso(c, raw, "palettePromptCopiedAt", base),
    promptDraft,
    referenceReview: parseReferenceReview(c, own(raw, "referenceReview"), `${base}.referenceReview`),
    sharedConfirmation: parseSharedConfirmation(c, own(raw, "sharedConfirmation"), `${base}.sharedConfirmation`),
    reviewNeeded: parseReviewNeeded(c, own(raw, "reviewNeeded"), `${base}.reviewNeeded`),
  }
}

/* ---------------- 课时 3 白名单解析 ---------------- */

function parseLesson3ContextSnapshot(c: Collector, value: unknown, path: string): Lesson3ContextSnapshot {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  return {
    sourceSnapshotId: readNonEmptyString(c, source, "sourceSnapshotId", path, MODULE2_FIELD_LIMITS.id),
    storyTitle: readString(c, source, "storyTitle", path, MODULE2_FIELD_LIMITS.storyTitle),
    sentences: parseTwoFrameSentencesShort(c, own(source, "sentences"), `${path}.sentences`),
    settingsSnapshot: parseSettingsSnapshot(c, own(source, "settingsSnapshot"), `${path}.settingsSnapshot`),
    referenceSnapshot: parseReferenceSnapshot(c, own(source, "referenceSnapshot"), `${path}.referenceSnapshot`),
  }
}

function parseLesson3ContextConfirmation(c: Collector, value: unknown, path: string): Lesson3ContextConfirmation | null {
  if (value === null || value === undefined) return null
  if (!isRecord(value)) {
    c.add(path, "须为对象或 null")
    return null
  }
  return {
    ...parseLesson3ContextSnapshot(c, value, path),
    confirmedAt: readIso(c, value, "confirmedAt", path),
  }
}

function parseLesson3PromptDraftBasis(c: Collector, value: unknown, path: string): Lesson3PromptDraftBasis | null {
  if (value === null || value === undefined) return null
  if (!isRecord(value)) {
    c.add(path, "须为对象或 null")
    return null
  }
  const sceneDescription = readString(c, value, "sceneDescription", path, MODULE2_FIELD_LIMITS.sceneDescription)
  rejectEmbeddedBinary(c, sceneDescription, `${path}.sceneDescription`)
  return {
    sceneSentence: readString(c, value, "sceneSentence", path, MODULE2_FIELD_LIMITS.sceneSentence),
    sceneDescription,
    settingsSnapshot: parseSettingsSnapshot(c, own(value, "settingsSnapshot"), `${path}.settingsSnapshot`),
  }
}

function parseLesson3PanelState(c: Collector, value: unknown, path: string): Lesson3PanelState {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  const sceneDescription = readString(c, source, "sceneDescription", path, MODULE2_FIELD_LIMITS.sceneDescription)
  const promptDraft = readString(c, source, "promptDraft", path, MODULE2_FIELD_LIMITS.prompt)
  const descriptionConfirmedValue = readNullableString(
    c,
    source,
    "descriptionConfirmedValue",
    path,
    MODULE2_FIELD_LIMITS.sceneDescription,
  )
  rejectEmbeddedBinary(c, sceneDescription, `${path}.sceneDescription`)
  rejectEmbeddedBinary(c, promptDraft, `${path}.promptDraft`)
  if (descriptionConfirmedValue !== null) {
    rejectEmbeddedBinary(c, descriptionConfirmedValue, `${path}.descriptionConfirmedValue`)
  }
  return {
    sceneDescription,
    promptDraft,
    promptDraftBasis: parseLesson3PromptDraftBasis(c, own(source, "promptDraftBasis"), `${path}.promptDraftBasis`),
    descriptionConfirmedAt: readNullableIso(c, source, "descriptionConfirmedAt", path),
    descriptionConfirmedValue,
  }
}

function parseLesson3PanelSemanticSnapshot(c: Collector, value: unknown, path: string): Lesson3PanelSemanticSnapshot {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  const sceneDescription = readString(c, source, "sceneDescription", path, MODULE2_FIELD_LIMITS.sceneDescription)
  rejectEmbeddedBinary(c, sceneDescription, `${path}.sceneDescription`)
  return {
    sourceSnapshotId: readNonEmptyString(c, source, "sourceSnapshotId", path, MODULE2_FIELD_LIMITS.id),
    sceneSentence: readString(c, source, "sceneSentence", path, MODULE2_FIELD_LIMITS.sceneSentence),
    sceneDescription,
    settingsSnapshot: parseSettingsSnapshot(c, own(source, "settingsSnapshot"), `${path}.settingsSnapshot`),
    referenceSnapshot: parseReferenceSnapshot(c, own(source, "referenceSnapshot"), `${path}.referenceSnapshot`),
  }
}

function parseLesson3PanelReview(c: Collector, value: unknown, path: string): Lesson3PanelReview | null {
  if (value === null || value === undefined) return null
  if (!isRecord(value)) {
    c.add(path, "须为对象或 null")
    return null
  }
  return {
    versionId: readNonEmptyString(c, value, "versionId", path, MODULE2_FIELD_LIMITS.id),
    semanticSnapshot: parseLesson3PanelSemanticSnapshot(c, own(value, "semanticSnapshot"), `${path}.semanticSnapshot`),
    reviewedAt: readIso(c, value, "reviewedAt", path),
  }
}

function parseLesson3SelectedPair(c: Collector, value: unknown, path: string): Lesson3SelectedPairSnapshot | null {
  if (value === null || value === undefined) return null
  if (!isRecord(value)) {
    c.add(path, "须为对象或 null")
    return null
  }
  return {
    openingVersionId: readNonEmptyString(c, value, "openingVersionId", path, MODULE2_FIELD_LIMITS.id),
    developmentVersionId: readNonEmptyString(c, value, "developmentVersionId", path, MODULE2_FIELD_LIMITS.id),
  }
}

function parseLesson3VersionChoiceReview(
  c: Collector,
  value: unknown,
  path: string,
): Lesson3VersionChoiceReview | null {
  if (value === null || value === undefined) return null
  if (!isRecord(value)) {
    c.add(path, "须为对象或 null")
    return null
  }
  const adjustmentSummary = readString(c, value, "adjustmentSummary", path, MODULE2_FIELD_LIMITS.iterationText)
  const choiceReason = readString(c, value, "choiceReason", path, MODULE2_FIELD_LIMITS.iterationText)
  rejectEmbeddedBinary(c, adjustmentSummary, `${path}.adjustmentSummary`)
  rejectEmbeddedBinary(c, choiceReason, `${path}.choiceReason`)
  return {
    comparisonVersionId: readNonEmptyString(c, value, "comparisonVersionId", path, MODULE2_FIELD_LIMITS.id),
    selectedVersionId: readNonEmptyString(c, value, "selectedVersionId", path, MODULE2_FIELD_LIMITS.id),
    adjustmentSummary,
    choiceReason,
    updatedAt: readIso(c, value, "updatedAt", path),
  }
}

function parseLesson3VersionChoiceReviews(
  c: Collector,
  source: Record_,
  path: string,
): Lesson3ConnectionReview["versionChoiceReviews"] {
  // 平滑兼容已有 v3 档案：缺省 versionChoiceReviews（或为 null/undefined，或仅含旧 optionalIteration）时自动归一化补齐
  if (!Object.prototype.hasOwnProperty.call(source, "versionChoiceReviews")) {
    return { opening: null, development: null }
  }
  const raw = own(source, "versionChoiceReviews")
  if (raw === null || raw === undefined) {
    return { opening: null, development: null }
  }
  const reviewsPath = `${path}.versionChoiceReviews`
  if (!isRecord(raw)) {
    c.add(reviewsPath, "须为对象")
    return { opening: null, development: null }
  }
  return {
    opening: Object.prototype.hasOwnProperty.call(raw, "opening")
      ? parseLesson3VersionChoiceReview(c, own(raw, "opening"), `${reviewsPath}.opening`)
      : null,
    development: Object.prototype.hasOwnProperty.call(raw, "development")
      ? parseLesson3VersionChoiceReview(c, own(raw, "development"), `${reviewsPath}.development`)
      : null,
  }
}

function parseLesson3ConnectionReview(c: Collector, value: unknown, path: string): Lesson3ConnectionReview {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  const text = readString(c, source, "text", path, MODULE2_FIELD_LIMITS.connectionText)
  rejectEmbeddedBinary(c, text, `${path}.text`)
  const rawDesc = own(source, "descriptionSnapshot")
  const rawContext = own(source, "contextSnapshot")
  return {
    text,
    confirmedAt: readNullableIso(c, source, "confirmedAt", path),
    selectedPair: parseLesson3SelectedPair(c, own(source, "selectedPair"), `${path}.selectedPair`),
    descriptionSnapshot: rawDesc === null || rawDesc === undefined
      ? null
      : parseTwoFrameSentences(c, rawDesc, `${path}.descriptionSnapshot`),
    contextSnapshot: rawContext === null || rawContext === undefined
      ? null
      : parseLesson3ContextSnapshot(c, rawContext, `${path}.contextSnapshot`),
    versionChoiceReviews: parseLesson3VersionChoiceReviews(c, source, path),
  }
}

function parseVersionPromptReviews(
  c: Collector,
  value: unknown,
  path: string,
): Record<string, Lesson3VersionPromptReview> {
  if (!isRecord(value)) {
    c.add(path, "须为对象")
    return {}
  }
  const keys = Object.keys(value).filter(key => key !== "__proto__" && key !== "constructor" && key !== "prototype")
  if (keys.length > MODULE2_FIELD_LIMITS.listMax) {
    c.add(path, `条目数超过 ${MODULE2_FIELD_LIMITS.listMax}`)
  }
  const result: Record<string, Lesson3VersionPromptReview> = {}
  for (const key of keys.slice(0, MODULE2_FIELD_LIMITS.listMax)) {
    const entryPath = `${path}.${key}`
    if (key.trim() === "" || key.length > MODULE2_FIELD_LIMITS.id) {
      c.add(entryPath, "版本编号不合法")
      continue
    }
    const raw = own(value, key)
    if (!isRecord(raw)) {
      c.add(entryPath, "须为对象")
      continue
    }
    const status = readEnum(c, raw, "status", entryPath, MODULE2_VERSION_PROMPT_REVIEW_STATUSES)
    const originalPromptSnapshot = readString(c, raw, "originalPromptSnapshot", entryPath, MODULE2_FIELD_LIMITS.prompt)
    const actualPromptText = readNullableString(c, raw, "actualPromptText", entryPath, MODULE2_FIELD_LIMITS.prompt)
    const note = readString(c, raw, "note", entryPath, MODULE2_FIELD_LIMITS.note)
    rejectEmbeddedBinary(c, originalPromptSnapshot, `${entryPath}.originalPromptSnapshot`)
    if (actualPromptText !== null) rejectEmbeddedBinary(c, actualPromptText, `${entryPath}.actualPromptText`)
    rejectEmbeddedBinary(c, note, `${entryPath}.note`)

    if (status === "unknown") {
      if (actualPromptText !== null) {
        c.add(`${entryPath}.actualPromptText`, "无法核实状态下实际提示词须为 null")
      }
    } else if (actualPromptText === null || actualPromptText.trim() === "") {
      c.add(`${entryPath}.actualPromptText`, "确认或补录状态下实际提示词不能为空")
    }
    if (status === "confirmed-existing" && originalPromptSnapshot.trim() === "") {
      c.add(`${entryPath}.originalPromptSnapshot`, "确认原记录准确时，原提示词快照不能为空")
    }

    result[key] = {
      status,
      originalPromptSnapshot,
      actualPromptText,
      reviewedAt: readIso(c, raw, "reviewedAt", entryPath),
      note,
    }
  }
  return result
}

function parseLesson3ReviewNeeded(c: Collector, value: unknown, path: string): Lesson3ReviewNeeded {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  return {
    source: readBoolean(c, source, "source", path),
    storyboard: readBoolean(c, source, "storyboard", path),
    sharedSettings: readBoolean(c, source, "sharedSettings", path),
    openingPanel: readBoolean(c, source, "openingPanel", path),
    developmentPanel: readBoolean(c, source, "developmentPanel", path),
    connection: readBoolean(c, source, "connection", path),
  }
}

function parseLesson3WorkingNarrative(
  c: Collector,
  source: Record_,
  key: string,
  base: string,
): Lesson3TwoFrameSentences | null {
  if (!Object.prototype.hasOwnProperty.call(source, key)) return null
  const raw = own(source, key)
  if (raw === null || raw === undefined) return null
  const path = `${base}.${key}`
  if (!isRecord(raw)) {
    c.add(path, "须为对象或 null")
    return null
  }
  const opening = readNonEmptyString(c, raw, "opening", path, MODULE2_FIELD_LIMITS.sceneSentence)
  const development = readNonEmptyString(c, raw, "development", path, MODULE2_FIELD_LIMITS.sceneSentence)
  rejectEmbeddedBinary(c, opening, `${path}.opening`)
  rejectEmbeddedBinary(c, development, `${path}.development`)
  return { opening, development }
}

function parseLesson3WorkingSharedSettings(
  c: Collector,
  source: Record_,
  key: string,
  base: string,
): Lesson3WorkingSharedSettings | null {
  if (!Object.prototype.hasOwnProperty.call(source, key)) return null
  const raw = own(source, key)
  if (raw === null || raw === undefined) return null
  const path = `${base}.${key}`
  if (!isRecord(raw)) {
    c.add(path, "须为对象或 null")
    return null
  }
  const characterLabel = readNonEmptyString(c, raw, "characterLabel", path, MODULE2_FIELD_LIMITS.characterLabel)
  const traits = parseStringList(c, raw, "traits", path, MODULE2_FIELD_LIMITS.trait, MODULE2_FIELD_LIMITS.traitsMax)
  const supportingNote = readString(c, raw, "supportingNote", path, MODULE2_FIELD_LIMITS.supportingNote)
  const visualWords = parseStringList(c, raw, "visualWords", path, MODULE2_FIELD_LIMITS.visualWord, MODULE2_FIELD_LIMITS.visualWordsMax)
  const palette = parsePalette(c, raw, path)
  if (palette.length < 3) {
    c.add(`${path}.palette`, "须包含 3—5 个有效色值")
  }
  rejectEmbeddedBinary(c, characterLabel, `${path}.characterLabel`)
  rejectEmbeddedBinary(c, supportingNote, `${path}.supportingNote`)
  traits.forEach((item, index) => rejectEmbeddedBinary(c, item, `${path}.traits[${index}]`))
  visualWords.forEach((item, index) => rejectEmbeddedBinary(c, item, `${path}.visualWords[${index}]`))
  palette.forEach((item, index) => rejectEmbeddedBinary(c, item.label, `${path}.palette[${index}].label`))

  return {
    characterLabel,
    traits,
    supportingNote,
    visualWords,
    palette,
    referenceStyleId: readNullableString(c, raw, "referenceStyleId", path, MODULE2_FIELD_LIMITS.referenceStyleId),
    updatedAt: readIso(c, raw, "updatedAt", path),
  }
}

function parseOptionalNullableId(
  c: Collector,
  source: Record_,
  key: string,
  base: string,
): string | null {
  if (!Object.prototype.hasOwnProperty.call(source, key)) return null
  const raw = own(source, key)
  if (raw === null || raw === undefined) return null
  return readNonEmptyString(c, source, key, base, MODULE2_FIELD_LIMITS.id)
}

function parseLesson3(c: Collector, source: Record_, path: string): Module2Lesson3State | null {
  const raw = own(source, "lesson3")
  if (raw === undefined) {
    c.add(`${path}.lesson3`, "须为课时 3 状态或 null")
    return null
  }
  if (raw === null) return null
  if (!isRecord(raw)) {
    c.add(`${path}.lesson3`, "须为课时 3 状态或 null")
    return null
  }
  const base = `${path}.lesson3`
  if (own(raw, "contentVersion") !== 1) c.add(`${base}.contentVersion`, "须为 1")
  const step = own(raw, "step")
  if (step !== 1 && step !== 2 && step !== 3 && step !== 4) c.add(`${base}.step`, "须为 1—4")
  const panelsRaw = readRecord(c, raw, "panels", base) ?? {}
  const panelReviewsRaw = readRecord(c, raw, "panelReviews", base) ?? {}
  const panels = {} as Record<Lesson3PanelSlot, Lesson3PanelState>
  const panelReviews = {} as Record<Lesson3PanelSlot, Lesson3PanelReview | null>
  for (const slot of MODULE2_LESSON3_SLOTS) {
    panels[slot] = parseLesson3PanelState(c, own(panelsRaw, slot), `${base}.panels.${slot}`)
    panelReviews[slot] = parseLesson3PanelReview(c, own(panelReviewsRaw, slot), `${base}.panelReviews.${slot}`)
  }
  return {
    contentVersion: 1,
    startedAt: readIso(c, raw, "startedAt", base),
    step: (step === 1 || step === 2 || step === 3 || step === 4 ? step : 1) as Module2Lesson3StepId,
    completed: readBoolean(c, raw, "completed", base),
    completedAt: readNullableIso(c, raw, "completedAt", base),
    workingNarrative: parseLesson3WorkingNarrative(c, raw, "workingNarrative", base),
    workingSharedSettings: parseLesson3WorkingSharedSettings(c, raw, "workingSharedSettings", base),
    workingReferenceVersionId: parseOptionalNullableId(c, raw, "workingReferenceVersionId", base),
    contextConfirmation: parseLesson3ContextConfirmation(c, own(raw, "contextConfirmation"), `${base}.contextConfirmation`),
    panels,
    panelReviews,
    connectionReview: parseLesson3ConnectionReview(c, own(raw, "connectionReview"), `${base}.connectionReview`),
    versionPromptReviews: parseVersionPromptReviews(c, own(raw, "versionPromptReviews"), `${base}.versionPromptReviews`),
    reviewNeeded: parseLesson3ReviewNeeded(c, own(raw, "reviewNeeded"), `${base}.reviewNeeded`),
  }
}

function parseLesson4RoundSource(
  c: Collector,
  value: unknown,
  path: string,
  panelSlot: Lesson4PanelSlot,
): Lesson4RoundSource | null {
  if (!isRecord(value)) {
    c.add(path, "须为对象")
    return null
  }
  const role = readEnum(c, value, "role", path, MODULE2_LESSON4_ENDING_SOURCE_ROLES)
  const slot = readEnum(c, value, "slot", path, MODULE2_LESSON4_ENDING_SOURCE_ROLES)
  if (role !== slot) c.add(`${path}.slot`, "来源槽位必须和来源角色一致")
  if (!isLesson4SourceRoleAllowed(panelSlot, role)) {
    c.add(`${path}.role`, panelSlot === "turn"
      ? "画“转”只能参考角色、起或承，不能参考本格或“合”"
      : "画“合”只能参考角色、起、承或转，不能参考本格")
  }
  const summary = readString(c, value, "summary", path, MODULE2_FIELD_LIMITS.sceneSentence)
  rejectEmbeddedBinary(c, summary, `${path}.summary`)
  return {
    role,
    slot,
    versionId: readNonEmptyString(c, value, "versionId", path, MODULE2_FIELD_LIMITS.id),
    mainAssetId: readAssetId(c, own(value, "mainAssetId"), `${path}.mainAssetId`),
    summary,
  }
}

function parseLesson4GenerationRound(c: Collector, value: unknown, path: string, panelSlot: Lesson4PanelSlot): Lesson4GenerationRoundBasis | null {
  if (value === null || value === undefined) return null
  if (!isRecord(value)) {
    c.add(path, "须为对象或 null")
    return null
  }
  const sceneSentence = readString(c, value, "sceneSentence", path, MODULE2_FIELD_LIMITS.sceneSentence)
  const sceneDescription = readString(c, value, "sceneDescription", path, MODULE2_FIELD_LIMITS.sceneDescription)
  const promptDraft = readString(c, value, "promptDraft", path, MODULE2_FIELD_LIMITS.prompt)
  rejectEmbeddedBinary(c, sceneSentence, `${path}.sceneSentence`)
  rejectEmbeddedBinary(c, sceneDescription, `${path}.sceneDescription`)
  rejectEmbeddedBinary(c, promptDraft, `${path}.promptDraft`)
  const rawSources = own(value, "availableSources")
  const availableSources = Array.isArray(rawSources)
    ? rawSources.map((item, index) => parseLesson4RoundSource(c, item, `${path}.availableSources[${index}]`, panelSlot)).filter((item): item is NonNullable<typeof item> => item !== null)
    : []
  if (!Array.isArray(rawSources)) c.add(`${path}.availableSources`, "须为数组")
  return {
    roundId: readNonEmptyString(c, value, "roundId", path, MODULE2_FIELD_LIMITS.id),
    createdAt: readIso(c, value, "createdAt", path),
    sourceSnapshotId: readNonEmptyString(c, value, "sourceSnapshotId", path, MODULE2_FIELD_LIMITS.id),
    sceneSentence,
    sceneDescription,
    settingsSnapshot: parseSettingsSnapshot(c, own(value, "settingsSnapshot"), `${path}.settingsSnapshot`),
    promptDraft,
    availableSources,
  }
}

function parseLesson4PanelState(c: Collector, value: unknown, path: string, slot: Lesson4PanelSlot): Lesson4PanelState {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  const sceneDescription = readString(c, source, "sceneDescription", path, MODULE2_FIELD_LIMITS.sceneDescription)
  const promptDraft = readString(c, source, "promptDraft", path, MODULE2_FIELD_LIMITS.prompt)
  const descriptionConfirmedValue = readNullableString(c, source, "descriptionConfirmedValue", path, MODULE2_FIELD_LIMITS.sceneDescription)
  rejectEmbeddedBinary(c, sceneDescription, `${path}.sceneDescription`)
  rejectEmbeddedBinary(c, promptDraft, `${path}.promptDraft`)
  if (descriptionConfirmedValue !== null) {
    rejectEmbeddedBinary(c, descriptionConfirmedValue, `${path}.descriptionConfirmedValue`)
  }
  const rawBasis = own(source, "promptDraftBasis")
  let promptDraftBasis: Lesson4PanelState["promptDraftBasis"] = null
  if (rawBasis !== null && rawBasis !== undefined) {
    if (!isRecord(rawBasis)) {
      c.add(`${path}.promptDraftBasis`, "须为对象或 null")
    } else {
      const basisSentence = readString(c, rawBasis, "sceneSentence", `${path}.promptDraftBasis`, MODULE2_FIELD_LIMITS.sceneSentence)
      const basisDescription = readString(c, rawBasis, "sceneDescription", `${path}.promptDraftBasis`, MODULE2_FIELD_LIMITS.sceneDescription)
      rejectEmbeddedBinary(c, basisSentence, `${path}.promptDraftBasis.sceneSentence`)
      rejectEmbeddedBinary(c, basisDescription, `${path}.promptDraftBasis.sceneDescription`)
      promptDraftBasis = {
        sceneSentence: basisSentence,
        sceneDescription: basisDescription,
        settingsSnapshot: parseSettingsSnapshot(c, own(rawBasis, "settingsSnapshot"), `${path}.promptDraftBasis.settingsSnapshot`),
      }
    }
  }
  return {
    sceneDescription,
    promptDraft,
    promptDraftBasis,
    descriptionConfirmedAt: readNullableIso(c, source, "descriptionConfirmedAt", path),
    descriptionConfirmedValue,
    pendingGenerationRound: parseLesson4GenerationRound(c, own(source, "pendingGenerationRound"), `${path}.pendingGenerationRound`, slot),
  }
}

function parseLesson4PanelSemantic(c: Collector, value: unknown, path: string): Lesson4PanelSemanticSnapshot {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  const sceneSentence = readString(c, source, "sceneSentence", path, MODULE2_FIELD_LIMITS.sceneSentence)
  const sceneDescription = readString(c, source, "sceneDescription", path, MODULE2_FIELD_LIMITS.sceneDescription)
  rejectEmbeddedBinary(c, sceneSentence, `${path}.sceneSentence`)
  rejectEmbeddedBinary(c, sceneDescription, `${path}.sceneDescription`)
  // 兼容早期 v4 开发态 semanticSnapshot：{ referenceSnapshot: { versionId }, priorTurnVersionId }
  const legacyRef = isRecord(own(source, "referenceSnapshot")) ? own(source, "referenceSnapshot") as Record_ : null
  const referenceVersionId = own(source, "referenceVersionId") === undefined && legacyRef
    ? readNonEmptyString(c, legacyRef, "versionId", `${path}.referenceSnapshot`, MODULE2_FIELD_LIMITS.id)
    : readNonEmptyString(c, source, "referenceVersionId", path, MODULE2_FIELD_LIMITS.id)
  const hasTurnKey = Object.prototype.hasOwnProperty.call(source, "turnVersionId")
  const turnKey = !hasTurnKey && Object.prototype.hasOwnProperty.call(source, "priorTurnVersionId")
    ? "priorTurnVersionId"
    : "turnVersionId"
  const rawTurn = own(source, turnKey)
  return {
    sourceSnapshotId: readNonEmptyString(c, source, "sourceSnapshotId", path, MODULE2_FIELD_LIMITS.id),
    sceneSentence,
    sceneDescription,
    settingsSnapshot: parseSettingsSnapshot(c, own(source, "settingsSnapshot"), `${path}.settingsSnapshot`),
    referenceVersionId,
    turnVersionId: rawTurn === null || rawTurn === undefined
      ? null
      : readNonEmptyString(c, source, turnKey, path, MODULE2_FIELD_LIMITS.id),
  }
}

function parseLesson4PanelReview(c: Collector, value: unknown, path: string): Lesson4PanelReview | null {
  if (value === null || value === undefined) return null
  if (!isRecord(value)) {
    c.add(path, "须为对象或 null")
    return null
  }
  return {
    versionId: readNonEmptyString(c, value, "versionId", path, MODULE2_FIELD_LIMITS.id),
    semanticSnapshot: parseLesson4PanelSemantic(c, own(value, "semanticSnapshot"), `${path}.semanticSnapshot`),
    reviewedAt: readIso(c, value, "reviewedAt", path),
  }
}

function parseLesson4ContextConfirmation(c: Collector, value: unknown, path: string): Lesson4ContextConfirmation | null {
  if (value === null || value === undefined) return null
  if (!isRecord(value)) {
    c.add(path, "须为对象或 null")
    return null
  }
  const sentences = isRecord(own(value, "sentences")) ? own(value, "sentences") as Record_ : {}
  if (!isRecord(own(value, "sentences"))) c.add(`${path}.sentences`, "须为对象")
  const rawPrior = own(value, "priorPanels")
  const legacyRef = isRecord(own(value, "referenceSnapshot")) ? own(value, "referenceSnapshot") as Record_ : null
  const isLegacyFlatConfirmation = rawPrior === undefined
    && legacyRef !== null
    && typeof own(value, "openingVersionId") === "string"
    && typeof own(value, "developmentVersionId") === "string"

  let priorPanels: Lesson4ContextConfirmation["priorPanels"]
  if (isLegacyFlatConfirmation) {
    priorPanels = {
      openingVersionId: readNonEmptyString(c, value, "openingVersionId", path, MODULE2_FIELD_LIMITS.id),
      developmentVersionId: readNonEmptyString(c, value, "developmentVersionId", path, MODULE2_FIELD_LIMITS.id),
    }
  } else {
    const prior = isRecord(rawPrior) ? rawPrior : {}
    if (!isRecord(rawPrior)) c.add(`${path}.priorPanels`, "须为对象")
    priorPanels = {
      openingVersionId: readNonEmptyString(c, prior, "openingVersionId", `${path}.priorPanels`, MODULE2_FIELD_LIMITS.id),
      developmentVersionId: readNonEmptyString(c, prior, "developmentVersionId", `${path}.priorPanels`, MODULE2_FIELD_LIMITS.id),
    }
  }

  const storyTitle = readString(c, value, "storyTitle", path, MODULE2_FIELD_LIMITS.storyTitle)
  const turnSentence = readString(c, sentences, "turn", `${path}.sentences`, MODULE2_FIELD_LIMITS.sceneSentence)
  const endingSentence = readString(c, sentences, "ending", `${path}.sentences`, MODULE2_FIELD_LIMITS.sceneSentence)
  const openingSentence = isLegacyFlatConfirmation && own(value, "openingSentence") === undefined
    ? ""
    : readString(c, value, "openingSentence", path, MODULE2_FIELD_LIMITS.sceneSentence)
  const developmentSentence = isLegacyFlatConfirmation && own(value, "developmentSentence") === undefined
    ? ""
    : readString(c, value, "developmentSentence", path, MODULE2_FIELD_LIMITS.sceneSentence)
  rejectEmbeddedBinary(c, storyTitle, `${path}.storyTitle`)
  rejectEmbeddedBinary(c, turnSentence, `${path}.sentences.turn`)
  rejectEmbeddedBinary(c, endingSentence, `${path}.sentences.ending`)
  rejectEmbeddedBinary(c, openingSentence, `${path}.openingSentence`)
  rejectEmbeddedBinary(c, developmentSentence, `${path}.developmentSentence`)

  const referenceVersionId = isLegacyFlatConfirmation && own(value, "referenceVersionId") === undefined && legacyRef
    ? readNonEmptyString(c, legacyRef, "versionId", `${path}.referenceSnapshot`, MODULE2_FIELD_LIMITS.id)
    : readNonEmptyString(c, value, "referenceVersionId", path, MODULE2_FIELD_LIMITS.id)
  const referenceAssetId = isLegacyFlatConfirmation && own(value, "referenceAssetId") === undefined && legacyRef
    ? readAssetId(c, own(legacyRef, "mainAssetId"), `${path}.referenceSnapshot.mainAssetId`)
    : readAssetId(c, own(value, "referenceAssetId"), `${path}.referenceAssetId`)

  return {
    sourceSnapshotId: readNonEmptyString(c, value, "sourceSnapshotId", path, MODULE2_FIELD_LIMITS.id),
    storyTitle,
    priorPanels,
    sentences: {
      turn: turnSentence,
      ending: endingSentence,
    },
    openingSentence,
    developmentSentence,
    settingsSnapshot: parseSettingsSnapshot(c, own(value, "settingsSnapshot"), `${path}.settingsSnapshot`),
    referenceVersionId,
    referenceAssetId,
    confirmedAt: readIso(c, value, "confirmedAt", path),
  }
}

function parseLesson4ReviewNeeded(c: Collector, value: unknown, path: string): Lesson4ReviewNeeded {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  return {
    source: readBoolean(c, source, "source", path),
    priorPanels: readBoolean(c, source, "priorPanels", path),
    storyboard: readBoolean(c, source, "storyboard", path),
    sharedSettings: readBoolean(c, source, "sharedSettings", path),
    turnPanel: readBoolean(c, source, "turnPanel", path),
    endingPanel: readBoolean(c, source, "endingPanel", path),
    check1: readBoolean(c, source, "check1", path),
  }
}

function parseLesson4Check1(c: Collector, value: unknown, path: string): Lesson4Check1 {
  const record = isRecord(value) ? value : null
  if (!record) c.add(path, "须为对象")
  const source = record ?? {}
  const text = readString(c, source, "text", path, MODULE2_FIELD_LIMITS.connectionText)
  rejectEmbeddedBinary(c, text, `${path}.text`)
  const hasSelectedPanels = Object.prototype.hasOwnProperty.call(source, "selectedPanels")
  const panelsKey = !hasSelectedPanels && Object.prototype.hasOwnProperty.call(source, "selectedQuad")
    ? "selectedQuad"
    : "selectedPanels"
  const rawPanels = own(source, panelsKey)
  const rawReviewsVal = own(source, "versionChoiceReviews")
  const rawReviews = isRecord(rawReviewsVal) ? rawReviewsVal : null
  if (rawReviewsVal !== undefined && rawReviewsVal !== null && !rawReviews) {
    c.add(`${path}.versionChoiceReviews`, "须为对象")
  }
  if (rawPanels !== null && rawPanels !== undefined && !isRecord(rawPanels)) {
    c.add(`${path}.${panelsKey}`, "须为对象或 null")
  }
  return {
    text,
    confirmedAt: readNullableIso(c, source, "confirmedAt", path),
    selectedPanels: rawPanels === null || rawPanels === undefined || !isRecord(rawPanels)
      ? null
      : {
          openingVersionId: readNonEmptyString(c, rawPanels, "openingVersionId", `${path}.${panelsKey}`, MODULE2_FIELD_LIMITS.id),
          developmentVersionId: readNonEmptyString(c, rawPanels, "developmentVersionId", `${path}.${panelsKey}`, MODULE2_FIELD_LIMITS.id),
          turnVersionId: readNonEmptyString(c, rawPanels, "turnVersionId", `${path}.${panelsKey}`, MODULE2_FIELD_LIMITS.id),
          endingVersionId: readNonEmptyString(c, rawPanels, "endingVersionId", `${path}.${panelsKey}`, MODULE2_FIELD_LIMITS.id),
        },
    versionChoiceReviews: {
      turn: rawReviews && own(rawReviews, "turn") !== null && own(rawReviews, "turn") !== undefined
        ? parseLesson3VersionChoiceReview(c, own(rawReviews, "turn"), `${path}.versionChoiceReviews.turn`)
        : null,
      ending: rawReviews && own(rawReviews, "ending") !== null && own(rawReviews, "ending") !== undefined
        ? parseLesson3VersionChoiceReview(c, own(rawReviews, "ending"), `${path}.versionChoiceReviews.ending`)
        : null,
    },
  }
}

/** 判断是否为早期 v4 开发态落盘的旧课时 4 草稿（缺少正式版 boundSourceSnapshotId 字段）。 */
function isLegacyDevLesson4Draft(raw: Record_): boolean {
  const rawBound = own(raw, "boundSourceSnapshotId")
  return rawBound === undefined || rawBound === null
}

/** 深度扫描未知对象是否携带嵌入式 data:/blob: 二进制字符串，防止回退分支放过恶意载荷。 */
function containsEmbeddedBinaryInUnknown(value: unknown, depth = 0): boolean {
  if (depth > 16 || value === null || value === undefined) return false
  if (typeof value === "string") return EMBEDDED_BINARY.test(value)
  if (Array.isArray(value)) return value.some(item => containsEmbeddedBinaryInUnknown(item, depth + 1))
  if (isRecord(value)) {
    for (const key of Object.keys(value)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") continue
      if (containsEmbeddedBinaryInUnknown(own(value, key), depth + 1)) return true
    }
  }
  return false
}

function parseLesson4(
  c: Collector,
  source: Record_,
  path: string,
  fallbackSourceSnapshotId: string | null,
): Module2Lesson4State | null {
  const raw = own(source, "lesson4")
  if (raw === undefined || raw === null) return null
  if (!isRecord(raw)) {
    c.add(`${path}.lesson4`, "须为课时 4 状态或 null")
    return null
  }
  const base = `${path}.lesson4`
  if (own(raw, "contentVersion") !== 1) c.add(`${base}.contentVersion`, "须为 1")
  const step = own(raw, "step")
  if (step !== 1 && step !== 2 && step !== 3 && step !== 4) c.add(`${base}.step`, "须为 1—4")
  const panelsRaw = readRecord(c, raw, "panels", base) ?? {}
  const reviewsRaw = readRecord(c, raw, "panelReviews", base) ?? {}
  const rawNarrative = own(raw, "workingNarrative")
  const legacyDevDraft = isLegacyDevLesson4Draft(raw)

  let boundSourceSnapshotId = ""
  if (legacyDevDraft) {
    const rawConfirm = own(raw, "contextConfirmation")
    const confirmSourceId = isRecord(rawConfirm) && typeof own(rawConfirm, "sourceSnapshotId") === "string"
      ? (own(rawConfirm, "sourceSnapshotId") as string).trim()
      : ""
    const candidateId = confirmSourceId || (fallbackSourceSnapshotId ?? "")
    if (candidateId && candidateId.length <= MODULE2_FIELD_LIMITS.id) {
      boundSourceSnapshotId = candidateId
      rejectEmbeddedBinary(c, boundSourceSnapshotId, `${base}.boundSourceSnapshotId`)
    } else {
      boundSourceSnapshotId = readNonEmptyString(c, raw, "boundSourceSnapshotId", base, MODULE2_FIELD_LIMITS.id)
    }
  } else {
    boundSourceSnapshotId = readNonEmptyString(c, raw, "boundSourceSnapshotId", base, MODULE2_FIELD_LIMITS.id)
  }

  let workingNarrative: Module2Lesson4State["workingNarrative"] = null
  if (rawNarrative !== null && rawNarrative !== undefined) {
    if (!isRecord(rawNarrative)) {
      c.add(`${base}.workingNarrative`, "须为对象或 null")
    } else {
      const turnText = readString(c, rawNarrative, "turn", `${base}.workingNarrative`, MODULE2_FIELD_LIMITS.sceneSentence)
      const endingText = readString(c, rawNarrative, "ending", `${base}.workingNarrative`, MODULE2_FIELD_LIMITS.sceneSentence)
      rejectEmbeddedBinary(c, turnText, `${base}.workingNarrative.turn`)
      rejectEmbeddedBinary(c, endingText, `${base}.workingNarrative.ending`)
      workingNarrative = { turn: turnText, ending: endingText }
    }
  }

  const rawPromptReviews = own(raw, "versionPromptReviews")
  const versionPromptReviews = legacyDevDraft && (rawPromptReviews === undefined || rawPromptReviews === null)
    ? {}
    : parseVersionPromptReviews(c, rawPromptReviews, `${base}.versionPromptReviews`)

  return {
    contentVersion: 1,
    startedAt: readIso(c, raw, "startedAt", base),
    step: (step === 1 || step === 2 || step === 3 || step === 4 ? step : 1) as Module2Lesson4StepId,
    completed: readBoolean(c, raw, "completed", base),
    completedAt: readNullableIso(c, raw, "completedAt", base),
    boundSourceSnapshotId,
    workingNarrative,
    workingSharedSettings: parseLesson3WorkingSharedSettings(c, raw, "workingSharedSettings", base),
    workingReferenceVersionId: parseOptionalNullableId(c, raw, "workingReferenceVersionId", base),
    contextConfirmation: parseLesson4ContextConfirmation(c, own(raw, "contextConfirmation"), `${base}.contextConfirmation`),
    panels: {
      turn: parseLesson4PanelState(c, own(panelsRaw, "turn"), `${base}.panels.turn`, "turn"),
      ending: parseLesson4PanelState(c, own(panelsRaw, "ending"), `${base}.panels.ending`, "ending"),
    },
    panelReviews: {
      turn: parseLesson4PanelReview(c, own(reviewsRaw, "turn"), `${base}.panelReviews.turn`),
      ending: parseLesson4PanelReview(c, own(reviewsRaw, "ending"), `${base}.panelReviews.ending`),
    },
    versionPromptReviews,
    check1: parseLesson4Check1(c, own(raw, "check1"), `${base}.check1`),
    reviewNeeded: parseLesson4ReviewNeeded(c, own(raw, "reviewNeeded"), `${base}.reviewNeeded`),
  }
}

interface Lesson2ReferenceCarrier {
  sourceSnapshot: { id: string } | null
  sourceHistory: { id: string }[]
  lesson2: Lesson2State | null
  imageVersions: Pick<ImageVersionV2, "id" | "recordOrigin" | "lesson2Context">[]
}

function checkLesson2References(c: Collector, portfolio: Lesson2ReferenceCarrier): void {
  const lesson2 = portfolio.lesson2
  const snapshotIds = new Set<string>(portfolio.sourceHistory.map(item => item.id))
  if (portfolio.sourceSnapshot) snapshotIds.add(portfolio.sourceSnapshot.id)
  const versionIds = new Set(portfolio.imageVersions.map(version => version.id))
  portfolio.imageVersions.forEach((version, index) => {
    const path = `portfolio.imageVersions[${index}]`
    if (version.recordOrigin === "lesson2-upload") {
      if (!version.lesson2Context) c.add(`${path}.lesson2Context`, "课时 2 上传的图片必须带生成上下文，不能补成旧版本")
      else if (!snapshotIds.has(version.lesson2Context.sourceSnapshotId)) {
        c.add(`${path}.lesson2Context.sourceSnapshotId`, `引用的来源不存在：${version.lesson2Context.sourceSnapshotId}`)
      }
    }
    if (version.recordOrigin === "legacy-v1" && version.lesson2Context !== null) {
      c.add(`${path}.lesson2Context`, "旧版本的生成上下文必须是 null")
    }
  })
  if (!lesson2) return
  if (!snapshotIds.has(lesson2.context.sourceSnapshotId)) {
    c.add("portfolio.lesson2.context.sourceSnapshotId", `引用的来源不存在：${lesson2.context.sourceSnapshotId}`)
  }
  const review = lesson2.referenceReview
  if (review) {
    if (!versionIds.has(review.versionId)) c.add("portfolio.lesson2.referenceReview.versionId", `引用的版本不存在：${review.versionId}`)
    if (!snapshotIds.has(review.sourceSnapshotId)) {
      c.add("portfolio.lesson2.referenceReview.sourceSnapshotId", `引用的来源不存在：${review.sourceSnapshotId}`)
    }
  }
  const shared = lesson2.sharedConfirmation
  if (shared) {
    if (!versionIds.has(shared.selectedVersionId)) {
      c.add("portfolio.lesson2.sharedConfirmation.selectedVersionId", `引用的版本不存在：${shared.selectedVersionId}`)
    }
    if (!snapshotIds.has(shared.sourceSnapshotId)) {
      c.add("portfolio.lesson2.sharedConfirmation.sourceSnapshotId", `引用的来源不存在：${shared.sourceSnapshotId}`)
    }
  }
}

interface Lesson3CheckTarget {
  sourceSnapshot: SourceSnapshot | null
  sourceHistory: SourceSnapshot[]
  assetIds: string[]
  imageVersions: ReadonlyArray<{
    id: string
    slot: string
    recordOrigin: string
    lesson3Context: Lesson3GenerationContext | null
  }>
  lesson3: Module2Lesson3State | null
}

function checkLesson3References(c: Collector, portfolio: Lesson3CheckTarget): void {
  const snapshotIds = new Set<string>(portfolio.sourceHistory.map(item => item.id))
  if (portfolio.sourceSnapshot) snapshotIds.add(portfolio.sourceSnapshot.id)
  const inventory = new Set(portfolio.assetIds)
  const versionMap = new Map(portfolio.imageVersions.map(version => [version.id, version]))

  portfolio.imageVersions.forEach((version, index) => {
    const path = `portfolio.imageVersions[${index}]`
    if (version.recordOrigin === "lesson3-upload") {
      if (!version.lesson3Context) {
        c.add(`${path}.lesson3Context`, "课时 3 上传的图片必须带生成上下文")
        return
      }
      if (!snapshotIds.has(version.lesson3Context.sourceSnapshotId)) {
        c.add(`${path}.lesson3Context.sourceSnapshotId`, `引用的来源不存在：${version.lesson3Context.sourceSnapshotId}`)
      }
      const ref = version.lesson3Context.availableReference
      if (ref) {
        if (!versionMap.has(ref.versionId)) {
          c.add(`${path}.lesson3Context.availableReference.versionId`, `引用的版本不存在：${ref.versionId}`)
        }
        if (!inventory.has(ref.mainAssetId)) {
          c.add(`${path}.lesson3Context.availableReference.mainAssetId`, `引用的资产不在 assetIds 中：${ref.mainAssetId}`)
        }
      }
    }
  })

  const lesson3 = portfolio.lesson3
  if (!lesson3) return

  if (lesson3.workingReferenceVersionId) {
    const workingRef = versionMap.get(lesson3.workingReferenceVersionId)
    if (!workingRef) {
      c.add("portfolio.lesson3.workingReferenceVersionId", `引用的版本不存在：${lesson3.workingReferenceVersionId}`)
    } else if (workingRef.slot !== "character-reference") {
      c.add("portfolio.lesson3.workingReferenceVersionId", "本课角色参考图必须引用 character-reference 槽位版本")
    }
  }

  const checkContextSnapshot = (ctx: Lesson3ContextSnapshot, path: string) => {
    if (!snapshotIds.has(ctx.sourceSnapshotId)) {
      c.add(`${path}.sourceSnapshotId`, `引用的来源不存在：${ctx.sourceSnapshotId}`)
    }
    if (!versionMap.has(ctx.referenceSnapshot.versionId)) {
      c.add(`${path}.referenceSnapshot.versionId`, `引用的版本不存在：${ctx.referenceSnapshot.versionId}`)
    }
    if (!inventory.has(ctx.referenceSnapshot.mainAssetId)) {
      c.add(`${path}.referenceSnapshot.mainAssetId`, `引用的资产不在 assetIds 中：${ctx.referenceSnapshot.mainAssetId}`)
    }
  }

  if (lesson3.contextConfirmation) {
    checkContextSnapshot(lesson3.contextConfirmation, "portfolio.lesson3.contextConfirmation")
  }

  for (const slot of MODULE2_LESSON3_SLOTS) {
    const review = lesson3.panelReviews[slot]
    if (!review) continue
    const path = `portfolio.lesson3.panelReviews.${slot}`
    if (!versionMap.has(review.versionId)) {
      c.add(`${path}.versionId`, `引用的版本不存在：${review.versionId}`)
    }
    if (!snapshotIds.has(review.semanticSnapshot.sourceSnapshotId)) {
      c.add(`${path}.semanticSnapshot.sourceSnapshotId`, `引用的来源不存在：${review.semanticSnapshot.sourceSnapshotId}`)
    }
    if (!versionMap.has(review.semanticSnapshot.referenceSnapshot.versionId)) {
      c.add(`${path}.semanticSnapshot.referenceSnapshot.versionId`, `引用的版本不存在：${review.semanticSnapshot.referenceSnapshot.versionId}`)
    }
    if (!inventory.has(review.semanticSnapshot.referenceSnapshot.mainAssetId)) {
      c.add(`${path}.semanticSnapshot.referenceSnapshot.mainAssetId`, `引用的资产不在 assetIds 中：${review.semanticSnapshot.referenceSnapshot.mainAssetId}`)
    }
  }

  const pair = lesson3.connectionReview.selectedPair
  if (pair) {
    if (!versionMap.has(pair.openingVersionId)) {
      c.add("portfolio.lesson3.connectionReview.selectedPair.openingVersionId", `引用的版本不存在：${pair.openingVersionId}`)
    }
    if (!versionMap.has(pair.developmentVersionId)) {
      c.add("portfolio.lesson3.connectionReview.selectedPair.developmentVersionId", `引用的版本不存在：${pair.developmentVersionId}`)
    }
  }

  if (lesson3.connectionReview.contextSnapshot) {
    checkContextSnapshot(lesson3.connectionReview.contextSnapshot, "portfolio.lesson3.connectionReview.contextSnapshot")
  }

  for (const slot of MODULE2_LESSON3_SLOTS) {
    const choiceReview = lesson3.connectionReview.versionChoiceReviews[slot]
    if (!choiceReview) continue
    const reviewPath = `portfolio.lesson3.connectionReview.versionChoiceReviews.${slot}`
    const compVer = versionMap.get(choiceReview.comparisonVersionId)
    if (!compVer) {
      c.add(`${reviewPath}.comparisonVersionId`, `引用的版本不存在：${choiceReview.comparisonVersionId}`)
    } else if (compVer.slot !== slot) {
      c.add(`${reviewPath}.comparisonVersionId`, `对比版本槽位须为 ${slot}`)
    }
    const selVer = versionMap.get(choiceReview.selectedVersionId)
    if (!selVer) {
      c.add(`${reviewPath}.selectedVersionId`, `引用的版本不存在：${choiceReview.selectedVersionId}`)
    } else if (selVer.slot !== slot) {
      c.add(`${reviewPath}.selectedVersionId`, `选定版本槽位须为 ${slot}`)
    }
  }

  for (const versionId of Object.keys(lesson3.versionPromptReviews)) {
    if (!versionMap.has(versionId)) {
      c.add(`portfolio.lesson3.versionPromptReviews.${versionId}`, `引用的版本不存在：${versionId}`)
    }
  }
}

/** 只校验 v2（历史版本）。缺 lesson2、缺图片来源或上传图缺上下文都拒绝，不用 legacy 标签补救。 */
export function validateModule2PortfolioV2(input: unknown): Module2ValidationResult<Module2PortfolioV2> {
  if (!isRecord(input)) return invalid(["portfolio：须为对象"])
  const schemaVersion = own(input, "schemaVersion")
  if (typeof schemaVersion === "number" && Number.isInteger(schemaVersion) && schemaVersion > MODULE2_SCHEMA_VERSION_V2) {
    return futureVersion(schemaVersion, MODULE2_SCHEMA_VERSION_V2)
  }
  const c = new Collector()
  const path = "portfolio"
  if (schemaVersion !== MODULE2_SCHEMA_VERSION_V2) c.add(`${path}.schemaVersion`, `须为 ${MODULE2_SCHEMA_VERSION_V2}`)
  if (own(input, "moduleId") !== MODULE2_MODULE_ID) c.add(`${path}.moduleId`, `须为 ${MODULE2_MODULE_ID}`)
  const revision = own(input, "revision")
  if (typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 0) c.add(`${path}.revision`, "须为非负整数")
  const rawSnapshot = own(input, "sourceSnapshot")
  const rawDraft = own(input, "sourceImportDraft")
  let sourceImportDraft: SourceImportDraft | null = null
  if (rawDraft !== null) {
    if (isRecord(rawDraft)) sourceImportDraft = parseSourceCommon(c, rawDraft, `${path}.sourceImportDraft`, false)
    else c.add(`${path}.sourceImportDraft`, "须为对象或 null")
  }
  const portfolio: Module2PortfolioV2 = {
    schemaVersion: MODULE2_SCHEMA_VERSION_V2,
    id: readNonEmptyString(c, input, "id", path, MODULE2_FIELD_LIMITS.id),
    moduleId: MODULE2_MODULE_ID,
    revision: typeof revision === "number" ? revision : 0,
    createdAt: readIso(c, input, "createdAt", path),
    updatedAt: readIso(c, input, "updatedAt", path),
    student: parseIdentity(c, input, "student", path),
    sourceSnapshot: rawSnapshot === null ? null : parseSnapshot(c, rawSnapshot, `${path}.sourceSnapshot`),
    sourceImportDraft,
    sourceHistory: readArray(c, input, "sourceHistory", path)
      .map((item, index) => parseSnapshot(c, item, `${path}.sourceHistory[${index}]`))
      .filter((item): item is SourceSnapshot => item !== null),
    lesson1: parseLesson1(c, input, path),
    lesson2: parseLesson2(c, input, path),
    storyboard: parseStoryboard(c, input, path),
    visualDirection: parseVisualDirection(c, input, path),
    assetIds: readArray(c, input, "assetIds", path)
      .map((item, index) => readAssetId(c, item, `${path}.assetIds[${index}]`)),
    imageVersions: readArray(c, input, "imageVersions", path)
      .map((item, index) => parseImageVersionV2(c, item, `${path}.imageVersions[${index}]`))
      .filter((item): item is ImageVersionV2 => item !== null),
    selectedVersions: parseSelectedVersions(c, input, path),
    iterations: readArray(c, input, "iterations", path)
      .map((item, index) => parseIteration(c, item, `${path}.iterations[${index}]`))
      .filter((item): item is Iteration => item !== null),
  }
  if (c.errors.length === 0) {
    checkReferences(c, portfolio)
    checkLesson2References(c, portfolio)
  }
  if (c.errors.length > 0) return invalid(c.errors)
  return { ok: true, value: portfolio }
}

function checkLesson4SourcePointers(
  c: Collector,
  pointers: readonly Lesson4SourcePointer[],
  path: string,
  context: Lesson4GenerationContext,
  versionMap: ReadonlyMap<string, { slot: string; mainAssetId: string; sourceSnapshotId: string }>,
  inventory: Set<string>,
): void {
  pointers.forEach((pointer, index) => {
    const itemPath = `${path}[${index}]`
    const version = versionMap.get(pointer.versionId)
    if (!version) {
      c.add(`${itemPath}.versionId`, `引用的版本不存在：${pointer.versionId}`)
      return
    }
    if (version.slot !== pointer.slot) c.add(`${itemPath}.slot`, "来源槽位与被引用版本不一致")
    if (version.sourceSnapshotId !== context.sourceSnapshotId) {
      c.add(`${itemPath}.versionId`, "不能引用另一份故事快照里的图片")
    }
    if (version.mainAssetId !== pointer.assetId) c.add(`${itemPath}.assetId`, "来源主图与版本记录不一致")
    if (!inventory.has(pointer.assetId)) c.add(`${itemPath}.assetId`, `引用的资产不在 assetIds 中：${pointer.assetId}`)
    const sourceSlot: string = pointer.slot
    if (sourceSlot === context.slot || (context.slot === "turn" && sourceSlot === "ending")) {
      c.add(`${itemPath}.slot`, "不能引用本格或更后面的格子")
    }
  })
}

function checkLesson4References(
  c: Collector,
  portfolio: Pick<Module2PortfolioV4, "sourceSnapshot" | "sourceHistory" | "assetIds" | "lesson4"> & {
    imageVersions: ReadonlyArray<ImageVersionV4 | ImageVersion>
  },
): void {
  const snapshotIds = new Set<string>(portfolio.sourceHistory.map(item => item.id))
  if (portfolio.sourceSnapshot) snapshotIds.add(portfolio.sourceSnapshot.id)
  const inventory = new Set(portfolio.assetIds)
  const versionMap = new Map(portfolio.imageVersions.map(version => [version.id, version]))
  portfolio.imageVersions.forEach((version, index) => {
    if (version.recordOrigin !== "lesson4-upload" || !version.lesson4Context) return
    const path = `portfolio.imageVersions[${index}].lesson4Context`
    const context = version.lesson4Context
    if (!snapshotIds.has(context.sourceSnapshotId)) {
      c.add(`${path}.sourceSnapshotId`, `引用的来源不存在：${context.sourceSnapshotId}`)
    }
    checkLesson4SourcePointers(c, context.availableSources, `${path}.availableSources`, context, versionMap, inventory)
    checkLesson4SourcePointers(c, context.attachedSources, `${path}.attachedSources`, context, versionMap, inventory)
  })
  const lesson4 = portfolio.lesson4
  if (!lesson4) return
  if (!snapshotIds.has(lesson4.boundSourceSnapshotId)) {
    c.add("portfolio.lesson4.boundSourceSnapshotId", `引用的来源不存在：${lesson4.boundSourceSnapshotId}`)
  }
  if (lesson4.workingReferenceVersionId) {
    const version = versionMap.get(lesson4.workingReferenceVersionId)
    if (!version) c.add("portfolio.lesson4.workingReferenceVersionId", `引用的版本不存在：${lesson4.workingReferenceVersionId}`)
    else if (version.slot !== "character-reference") c.add("portfolio.lesson4.workingReferenceVersionId", "本课角色参考图必须引用 character-reference 槽位版本")
  }
  const confirmed = lesson4.contextConfirmation
  if (confirmed) {
    if (!versionMap.has(confirmed.referenceVersionId)) {
      c.add("portfolio.lesson4.contextConfirmation.referenceVersionId", `引用的版本不存在：${confirmed.referenceVersionId}`)
    }
    if (!inventory.has(confirmed.referenceAssetId)) {
      c.add("portfolio.lesson4.contextConfirmation.referenceAssetId", `引用的资产不在 assetIds 中：${confirmed.referenceAssetId}`)
    }
    if (!versionMap.has(confirmed.priorPanels.openingVersionId)) {
      c.add("portfolio.lesson4.contextConfirmation.priorPanels.openingVersionId", `引用的版本不存在：${confirmed.priorPanels.openingVersionId}`)
    }
    if (!versionMap.has(confirmed.priorPanels.developmentVersionId)) {
      c.add("portfolio.lesson4.contextConfirmation.priorPanels.developmentVersionId", `引用的版本不存在：${confirmed.priorPanels.developmentVersionId}`)
    }
  }
  for (const slot of MODULE2_LESSON4_SLOTS) {
    const review = lesson4.panelReviews[slot]
    if (review && !versionMap.has(review.versionId)) {
      c.add(`portfolio.lesson4.panelReviews.${slot}.versionId`, `引用的版本不存在：${review.versionId}`)
    }
    const round = lesson4.panels[slot].pendingGenerationRound
    round?.availableSources.forEach((source, index) => {
      if (!versionMap.has(source.versionId)) {
        c.add(`portfolio.lesson4.panels.${slot}.pendingGenerationRound.availableSources[${index}].versionId`, `引用的版本不存在：${source.versionId}`)
      }
    })
    const choice = lesson4.check1.versionChoiceReviews[slot]
    if (!choice) continue
    const comparison = versionMap.get(choice.comparisonVersionId)
    if (!comparison) c.add(`portfolio.lesson4.check1.versionChoiceReviews.${slot}.comparisonVersionId`, `引用的版本不存在：${choice.comparisonVersionId}`)
    else if (comparison.slot !== slot) c.add(`portfolio.lesson4.check1.versionChoiceReviews.${slot}.comparisonVersionId`, `对比版本槽位须为 ${slot}`)
    const selected = versionMap.get(choice.selectedVersionId)
    if (!selected) c.add(`portfolio.lesson4.check1.versionChoiceReviews.${slot}.selectedVersionId`, `引用的版本不存在：${choice.selectedVersionId}`)
    else if (selected.slot !== slot) c.add(`portfolio.lesson4.check1.versionChoiceReviews.${slot}.selectedVersionId`, `选定版本槽位须为 ${slot}`)
  }
  for (const versionId of Object.keys(lesson4.versionPromptReviews)) {
    if (!versionMap.has(versionId)) {
      c.add(`portfolio.lesson4.versionPromptReviews.${versionId}`, `引用的版本不存在：${versionId}`)
    }
  }
}

/** 只校验历史 v3。必须包含 lesson2、lesson3 以及完整 v3 图片版本字段；不读取课时 4。高于 3 直接拒绝。 */
export function validateModule2PortfolioV3(input: unknown): Module2ValidationResult<Module2PortfolioV3> {
  if (!isRecord(input)) return invalid(["portfolio：须为对象"])
  const schemaVersion = own(input, "schemaVersion")
  if (typeof schemaVersion === "number" && Number.isInteger(schemaVersion) && schemaVersion > MODULE2_SCHEMA_VERSION_V3) {
    return futureVersion(schemaVersion, MODULE2_SCHEMA_VERSION_V3)
  }
  const c = new Collector()
  const path = "portfolio"
  if (schemaVersion !== MODULE2_SCHEMA_VERSION_V3) c.add(`${path}.schemaVersion`, `须为 ${MODULE2_SCHEMA_VERSION_V3}`)
  if (own(input, "moduleId") !== MODULE2_MODULE_ID) c.add(`${path}.moduleId`, `须为 ${MODULE2_MODULE_ID}`)
  const revision = own(input, "revision")
  if (typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 0) c.add(`${path}.revision`, "须为非负整数")
  const rawSnapshot = own(input, "sourceSnapshot")
  const rawDraft = own(input, "sourceImportDraft")
  let sourceImportDraft: SourceImportDraft | null = null
  if (rawDraft !== null) {
    if (isRecord(rawDraft)) sourceImportDraft = parseSourceCommon(c, rawDraft, `${path}.sourceImportDraft`, false)
    else c.add(`${path}.sourceImportDraft`, "须为对象或 null")
  }
  const portfolio: Module2PortfolioV3 = {
    schemaVersion: MODULE2_SCHEMA_VERSION_V3,
    id: readNonEmptyString(c, input, "id", path, MODULE2_FIELD_LIMITS.id),
    moduleId: MODULE2_MODULE_ID,
    revision: typeof revision === "number" ? revision : 0,
    createdAt: readIso(c, input, "createdAt", path),
    updatedAt: readIso(c, input, "updatedAt", path),
    student: parseIdentity(c, input, "student", path),
    sourceSnapshot: rawSnapshot === null ? null : parseSnapshot(c, rawSnapshot, `${path}.sourceSnapshot`),
    sourceImportDraft,
    sourceHistory: readArray(c, input, "sourceHistory", path)
      .map((item, index) => parseSnapshot(c, item, `${path}.sourceHistory[${index}]`))
      .filter((item): item is SourceSnapshot => item !== null),
    lesson1: parseLesson1(c, input, path),
    lesson2: parseLesson2(c, input, path),
    lesson3: parseLesson3(c, input, path),
    storyboard: parseStoryboard(c, input, path),
    visualDirection: parseVisualDirection(c, input, path),
    assetIds: readArray(c, input, "assetIds", path)
      .map((item, index) => readAssetId(c, item, `${path}.assetIds[${index}]`)),
    imageVersions: readArray(c, input, "imageVersions", path)
      .map((item, index) => parseImageVersionV3(c, item, `${path}.imageVersions[${index}]`))
      .filter((item): item is ImageVersionV3 => item !== null),
    selectedVersions: parseSelectedVersions(c, input, path),
    iterations: readArray(c, input, "iterations", path)
      .map((item, index) => parseIteration(c, item, `${path}.iterations[${index}]`))
      .filter((item): item is Iteration => item !== null),
  }
  if (c.errors.length === 0) {
    checkReferences(c, portfolio)
    checkLesson2References(c, {
      sourceSnapshot: portfolio.sourceSnapshot,
      sourceHistory: portfolio.sourceHistory,
      lesson2: portfolio.lesson2,
      imageVersions: portfolio.imageVersions
        .filter((version): version is ImageVersionV3 & { recordOrigin: "legacy-v1" | "lesson2-upload" } =>
          version.recordOrigin === "legacy-v1" || version.recordOrigin === "lesson2-upload"),
    })
    checkLesson3References(c, portfolio)
  }
  if (c.errors.length > 0) return invalid(c.errors)
  return { ok: true, value: portfolio }
}

/** 只校验历史 v4。必须能读课时 4；高于 4 直接拒绝，不改写调用方手里的旧档案。 */
export function validateModule2PortfolioV4(input: unknown): Module2ValidationResult<Module2PortfolioV4> {
  if (!isRecord(input)) return invalid(["portfolio：须为对象"])
  const schemaVersion = own(input, "schemaVersion")
  if (typeof schemaVersion === "number" && Number.isInteger(schemaVersion) && schemaVersion > MODULE2_SCHEMA_VERSION_V4) {
    return futureVersion(schemaVersion, MODULE2_SCHEMA_VERSION_V4)
  }
  const c = new Collector()
  const path = "portfolio"
  if (schemaVersion !== MODULE2_SCHEMA_VERSION_V4) c.add(`${path}.schemaVersion`, `须为 ${MODULE2_SCHEMA_VERSION_V4}`)
  if (own(input, "moduleId") !== MODULE2_MODULE_ID) c.add(`${path}.moduleId`, `须为 ${MODULE2_MODULE_ID}`)
  const revision = own(input, "revision")
  if (typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 0) c.add(`${path}.revision`, "须为非负整数")
  const rawSnapshot = own(input, "sourceSnapshot")
  const rawDraft = own(input, "sourceImportDraft")
  let sourceImportDraft: SourceImportDraft | null = null
  if (rawDraft !== null) {
    if (isRecord(rawDraft)) sourceImportDraft = parseSourceCommon(c, rawDraft, `${path}.sourceImportDraft`, false)
    else c.add(`${path}.sourceImportDraft`, "须为对象或 null")
  }
  const parsedSnapshot = rawSnapshot === null ? null : parseSnapshot(c, rawSnapshot, `${path}.sourceSnapshot`)
  const portfolio: Module2PortfolioV4 = {
    schemaVersion: MODULE2_SCHEMA_VERSION_V4,
    id: readNonEmptyString(c, input, "id", path, MODULE2_FIELD_LIMITS.id),
    moduleId: MODULE2_MODULE_ID,
    revision: typeof revision === "number" ? revision : 0,
    createdAt: readIso(c, input, "createdAt", path),
    updatedAt: readIso(c, input, "updatedAt", path),
    student: parseIdentity(c, input, "student", path),
    sourceSnapshot: parsedSnapshot,
    sourceImportDraft,
    sourceHistory: readArray(c, input, "sourceHistory", path)
      .map((item, index) => parseSnapshot(c, item, `${path}.sourceHistory[${index}]`))
      .filter((item): item is SourceSnapshot => item !== null),
    lesson1: parseLesson1(c, input, path),
    lesson2: parseLesson2(c, input, path),
    lesson3: parseLesson3(c, input, path),
    lesson4: parseLesson4(c, input, path, parsedSnapshot?.id ?? null),
    storyboard: parseStoryboard(c, input, path),
    visualDirection: parseVisualDirection(c, input, path),
    assetIds: readArray(c, input, "assetIds", path)
      .map((item, index) => readAssetId(c, item, `${path}.assetIds[${index}]`)),
    imageVersions: readArray(c, input, "imageVersions", path)
      .map((item, index) => parseImageVersionV4(c, item, `${path}.imageVersions[${index}]`))
      .filter((item): item is ImageVersionV4 => item !== null),
    selectedVersions: parseSelectedVersions(c, input, path),
    iterations: readArray(c, input, "iterations", path)
      .map((item, index) => parseIteration(c, item, `${path}.iterations[${index}]`))
      .filter((item): item is Iteration => item !== null),
  }
  const runV4ReferenceChecks = (target: Collector, candidate: Module2PortfolioV4): void => {
    checkReferences(target, candidate)
    checkLesson2References(target, {
      sourceSnapshot: candidate.sourceSnapshot,
      sourceHistory: candidate.sourceHistory,
      lesson2: candidate.lesson2,
      imageVersions: candidate.imageVersions
        .filter((version): version is ImageVersion & { recordOrigin: "legacy-v1" | "lesson2-upload" } =>
          version.recordOrigin === "legacy-v1" || version.recordOrigin === "lesson2-upload"),
    })
    checkLesson3References(target, candidate)
    checkLesson4References(target, candidate)
  }
  if (c.errors.length === 0) {
    runV4ReferenceChecks(c, portfolio)
  }
  if (c.errors.length > 0) {
    const rawLesson4 = own(input, "lesson4")
    const onlyLesson4Errors = c.errors.every(
      err => err.startsWith("portfolio.lesson4.") || err.startsWith("portfolio.lesson4："),
    )
    // 若浏览器存量 v4 的 lesson4 为旧开发态不兼容草稿（缺 boundSourceSnapshotId）且不含嵌入式二进制，
    // 在主体课时 1—3 与资产引用完全合法的前提下安全重置 lesson4: null，保住课时 1—3 档案。
    if (
      isRecord(rawLesson4)
      && isLegacyDevLesson4Draft(rawLesson4)
      && onlyLesson4Errors
      && !containsEmbeddedBinaryInUnknown(rawLesson4)
    ) {
      const versionIds = new Set(portfolio.imageVersions.map(v => v.id))
      const cleanedSelected = { ...portfolio.selectedVersions }
      if (cleanedSelected.turn && !versionIds.has(cleanedSelected.turn)) delete cleanedSelected.turn
      if (cleanedSelected.ending && !versionIds.has(cleanedSelected.ending)) delete cleanedSelected.ending
      const fallbackPortfolio: Module2PortfolioV4 = {
        ...portfolio,
        lesson4: null,
        selectedVersions: cleanedSelected,
      }
      const fallbackCollector = new Collector()
      runV4ReferenceChecks(fallbackCollector, fallbackPortfolio)
      if (fallbackCollector.errors.length === 0) {
        return { ok: true, value: fallbackPortfolio }
      }
    }
    return invalid(c.errors)
  }
  return { ok: true, value: portfolio }
}

function parseLesson5PanelSet(c: Collector, value: unknown, path: string): Lesson5PanelSet {
  const source = isRecord(value) ? value : {}
  if (!isRecord(value)) c.add(path, "须为对象")
  return {
    openingVersionId: readNonEmptyString(c, source, "openingVersionId", path, MODULE2_FIELD_LIMITS.id),
    developmentVersionId: readNonEmptyString(c, source, "developmentVersionId", path, MODULE2_FIELD_LIMITS.id),
    turnVersionId: readNonEmptyString(c, source, "turnVersionId", path, MODULE2_FIELD_LIMITS.id),
    endingVersionId: readNonEmptyString(c, source, "endingVersionId", path, MODULE2_FIELD_LIMITS.id),
  }
}

function parseLesson5Text(c: Collector, source: Record_, key: string, path: string): string {
  const text = readString(c, source, key, path, MODULE2_FIELD_LIMITS.iterationText)
  rejectEmbeddedBinary(c, text, `${path}.${key}`)
  return text
}

function parseLesson5(c: Collector, source: Record_, path: string): Module2Lesson5State | null {
  const raw = own(source, "lesson5")
  if (raw === undefined || raw === null) return null
  if (!isRecord(raw)) {
    c.add(`${path}.lesson5`, "须为课时 5 状态或 null")
    return null
  }
  const base = `${path}.lesson5`
  const contentVersion = own(raw, "contentVersion")
  if (contentVersion !== 1 && contentVersion !== 2) c.add(`${base}.contentVersion`, "须为 1 或 2")
  const step = own(raw, "step")
  const fiveStep = contentVersion === 2
  const stepOk = step === 1 || step === 2 || step === 3 || step === 4 || (fiveStep && step === 5)
  if (!stepOk) c.add(`${base}.step`, fiveStep ? "须为 1—5" : "须为 1—4")
  const entryRaw = own(raw, "entryBaseline")
  const entryRecord = isRecord(entryRaw) ? entryRaw : {}
  if (!isRecord(entryRaw)) c.add(`${base}.entryBaseline`, "须为对象")
  const pairRaw = isRecord(entryRaw) ? own(entryRaw, "lesson3SelectedPair") : undefined
  const pair = isRecord(pairRaw) ? pairRaw : {}
  if (!isRecord(pairRaw)) c.add(`${base}.entryBaseline.lesson3SelectedPair`, "须为对象")
  const check1Text = readString(c, entryRecord, "check1TextSnapshot", `${base}.entryBaseline`, MODULE2_FIELD_LIMITS.connectionText)
  rejectEmbeddedBinary(c, check1Text, `${base}.entryBaseline.check1TextSnapshot`)
  const entryBaseline: Lesson5EntryBaseline = {
    sourceSnapshotId: readNonEmptyString(c, entryRecord, "sourceSnapshotId", `${base}.entryBaseline`, MODULE2_FIELD_LIMITS.id),
    lesson3ConfirmedAt: readIso(c, entryRecord, "lesson3ConfirmedAt", `${base}.entryBaseline`),
    lesson3SelectedPair: {
      openingVersionId: readNonEmptyString(c, pair, "openingVersionId", `${base}.entryBaseline.lesson3SelectedPair`, MODULE2_FIELD_LIMITS.id),
      developmentVersionId: readNonEmptyString(c, pair, "developmentVersionId", `${base}.entryBaseline.lesson3SelectedPair`, MODULE2_FIELD_LIMITS.id),
    },
    check1ConfirmedAt: readIso(c, entryRecord, "check1ConfirmedAt", `${base}.entryBaseline`),
    check1TextSnapshot: check1Text,
    initialPanels: parseLesson5PanelSet(c, own(entryRecord, "initialPanels"), `${base}.entryBaseline.initialPanels`),
  }
  const draftRaw = own(raw, "activeDraft")
  let activeDraft: Lesson5ActiveDraft | null = null
  if (draftRaw !== null && draftRaw !== undefined) {
    if (!isRecord(draftRaw)) c.add(`${base}.activeDraft`, "须为对象或 null")
    else {
      const promptStatus = own(draftRaw, "actualPromptStatus")
      if (promptStatus !== "draft" && promptStatus !== "confirmed" && promptStatus !== "unknown") {
        c.add(`${base}.activeDraft.actualPromptStatus`, "须为 draft、confirmed 或 unknown")
      }
      const choice = own(draftRaw, "choice")
      if (choice !== null && choice !== "adopt-attempt" && choice !== "keep-before") {
        c.add(`${base}.activeDraft.choice`, "须为 adopt-attempt、keep-before 或 null")
      }
      const actualPromptText = own(draftRaw, "actualPromptText") === null
        ? null
        : readString(c, draftRaw, "actualPromptText", `${base}.activeDraft`, MODULE2_FIELD_LIMITS.prompt)
      if (promptStatus === "unknown" && actualPromptText !== null) {
        c.add(`${base}.activeDraft.actualPromptText`, "未知提示词必须保持为 null")
      }
      if (actualPromptText) rejectEmbeddedBinary(c, actualPromptText, `${base}.activeDraft.actualPromptText`)
      activeDraft = {
        operationId: readNonEmptyString(c, draftRaw, "operationId", `${base}.activeDraft`, MODULE2_FIELD_LIMITS.id),
        slot: readEnum(c, draftRaw, "slot", `${base}.activeDraft`, MODULE2_LESSON5_SLOTS),
        beforeVersionId: readNonEmptyString(c, draftRaw, "beforeVersionId", `${base}.activeDraft`, MODULE2_FIELD_LIMITS.id),
        roundBasisVersionId: readNonEmptyString(c, draftRaw, "roundBasisVersionId", `${base}.activeDraft`, MODULE2_FIELD_LIMITS.id),
        problem: parseLesson5Text(c, draftRaw, "problem", `${base}.activeDraft`),
        changedConditions: parseLesson5Text(c, draftRaw, "changedConditions", `${base}.activeDraft`),
        keepNote: parseLesson5Text(c, draftRaw, "keepNote", `${base}.activeDraft`),
        evidence: parseLesson5Text(c, draftRaw, "evidence", `${base}.activeDraft`),
        promptDraft: readString(c, draftRaw, "promptDraft", `${base}.activeDraft`, MODULE2_FIELD_LIMITS.prompt),
        actualPromptText,
        actualPromptStatus: promptStatus === "confirmed" || promptStatus === "unknown" ? promptStatus : "draft",
        referenceAssetIds: readArray(c, draftRaw, "referenceAssetIds", `${base}.activeDraft`, 20)
          .map((item, index) => readAssetId(c, item, `${base}.activeDraft.referenceAssetIds[${index}]`)),
        noReferenceAttached: readBoolean(c, draftRaw, "noReferenceAttached", `${base}.activeDraft`),
        candidateAfterVersionId: own(draftRaw, "candidateAfterVersionId") === null
          ? null
          : readNonEmptyString(c, draftRaw, "candidateAfterVersionId", `${base}.activeDraft`, MODULE2_FIELD_LIMITS.id),
        choice: choice === "adopt-attempt" || choice === "keep-before" ? choice : null,
        choiceReason: parseLesson5Text(c, draftRaw, "choiceReason", `${base}.activeDraft`),
        updatedAt: readIso(c, draftRaw, "updatedAt", `${base}.activeDraft`),
      }
      rejectEmbeddedBinary(c, activeDraft.promptDraft, `${base}.activeDraft.promptDraft`)
    }
  }
  const roundRaw = own(raw, "pendingGenerationRound")
  let pendingGenerationRound: Lesson5GenerationRoundBasis | null = null
  if (roundRaw !== null && roundRaw !== undefined) {
    if (!isRecord(roundRaw)) c.add(`${base}.pendingGenerationRound`, "须为对象或 null")
    else {
      pendingGenerationRound = {
        roundId: readNonEmptyString(c, roundRaw, "roundId", `${base}.pendingGenerationRound`, MODULE2_FIELD_LIMITS.id),
        operationId: readNonEmptyString(c, roundRaw, "operationId", `${base}.pendingGenerationRound`, MODULE2_FIELD_LIMITS.id),
        createdAt: readIso(c, roundRaw, "createdAt", `${base}.pendingGenerationRound`),
        sourceSnapshotId: readNonEmptyString(c, roundRaw, "sourceSnapshotId", `${base}.pendingGenerationRound`, MODULE2_FIELD_LIMITS.id),
        slot: readEnum(c, roundRaw, "slot", `${base}.pendingGenerationRound`, MODULE2_LESSON5_SLOTS),
        beforeVersionId: readNonEmptyString(c, roundRaw, "beforeVersionId", `${base}.pendingGenerationRound`, MODULE2_FIELD_LIMITS.id),
        roundBasisVersionId: readNonEmptyString(c, roundRaw, "roundBasisVersionId", `${base}.pendingGenerationRound`, MODULE2_FIELD_LIMITS.id),
        beforeMainAssetId: readAssetId(c, own(roundRaw, "beforeMainAssetId"), `${base}.pendingGenerationRound.beforeMainAssetId`),
        problem: parseLesson5Text(c, roundRaw, "problem", `${base}.pendingGenerationRound`),
        changedConditions: parseLesson5Text(c, roundRaw, "changedConditions", `${base}.pendingGenerationRound`),
        keepNote: parseLesson5Text(c, roundRaw, "keepNote", `${base}.pendingGenerationRound`),
        promptDraft: readString(c, roundRaw, "promptDraft", `${base}.pendingGenerationRound`, MODULE2_FIELD_LIMITS.prompt),
      }
      rejectEmbeddedBinary(c, pendingGenerationRound.promptDraft, `${base}.pendingGenerationRound.promptDraft`)
    }
  }
  const bindings = readArray(c, raw, "roundBindings", base, 64).map((item, index) => {
    const itemPath = `${base}.roundBindings[${index}]`
    if (!isRecord(item)) {
      c.add(itemPath, "须为对象")
      return null
    }
    const slot = readEnum(c, item, "slot", itemPath, MODULE2_LESSON5_SLOTS)
    return {
      iterationId: readNonEmptyString(c, item, "iterationId", itemPath, MODULE2_FIELD_LIMITS.id),
      sourceSnapshotId: readNonEmptyString(c, item, "sourceSnapshotId", itemPath, MODULE2_FIELD_LIMITS.id),
      slot,
      reclaimSourceKey: readNonEmptyString(c, item, "reclaimSourceKey", itemPath, MODULE2_FIELD_LIMITS.id),
      unorderedPairKey: readNonEmptyString(c, item, "unorderedPairKey", itemPath, 300),
      beforeVersionId: readNonEmptyString(c, item, "beforeVersionId", itemPath, MODULE2_FIELD_LIMITS.id),
      afterVersionId: readNonEmptyString(c, item, "afterVersionId", itemPath, MODULE2_FIELD_LIMITS.id),
      verifiedAt: readIso(c, item, "verifiedAt", itemPath),
      countsAsRound: readBoolean(c, item, "countsAsRound", itemPath),
      replacedCurrentSelection: readBoolean(c, item, "replacedCurrentSelection", itemPath),
    } satisfies Lesson5RoundBinding
  }).filter((item): item is Lesson5RoundBinding => item !== null)
  const promotions = readArray(c, raw, "selectionPromotions", base, 32).map((item, index) => {
    const itemPath = `${base}.selectionPromotions[${index}]`
    if (!isRecord(item)) {
      c.add(itemPath, "须为对象")
      return null
    }
    return {
      slot: readEnum(c, item, "slot", itemPath, MODULE2_LESSON5_SLOTS),
      versionId: readNonEmptyString(c, item, "versionId", itemPath, MODULE2_FIELD_LIMITS.id),
      previousVersionId: readNonEmptyString(c, item, "previousVersionId", itemPath, MODULE2_FIELD_LIMITS.id),
      promotedAt: readIso(c, item, "promotedAt", itemPath),
    } satisfies Lesson5SelectionPromotion
  }).filter((item): item is Lesson5SelectionPromotion => item !== null)
  const readThroughRaw = isRecord(own(raw, "readThrough")) ? own(raw, "readThrough") as Record_ : {}
  if (!isRecord(own(raw, "readThrough"))) c.add(`${base}.readThrough`, "须为对象")
  const readThroughText = readString(c, readThroughRaw, "text", `${base}.readThrough`, MODULE2_FIELD_LIMITS.connectionText)
  rejectEmbeddedBinary(c, readThroughText, `${base}.readThrough.text`)
  const readThrough: Lesson5ReadThrough = {
    text: readThroughText,
    confirmedAt: readNullableIso(c, readThroughRaw, "confirmedAt", `${base}.readThrough`),
  }
  const snapshotRaw = own(raw, "completionSnapshot")
  let completionSnapshot: Lesson5CompletionSnapshot | null = null
  if (snapshotRaw !== null && snapshotRaw !== undefined) {
    if (!isRecord(snapshotRaw)) c.add(`${base}.completionSnapshot`, "须为对象或 null")
    else {
      const snapshotText = readString(c, snapshotRaw, "readThroughText", `${base}.completionSnapshot`, MODULE2_FIELD_LIMITS.connectionText)
      rejectEmbeddedBinary(c, snapshotText, `${base}.completionSnapshot.readThroughText`)
      completionSnapshot = {
        confirmedAt: readIso(c, snapshotRaw, "confirmedAt", `${base}.completionSnapshot`),
        initialPanels: parseLesson5PanelSet(c, own(snapshotRaw, "initialPanels"), `${base}.completionSnapshot.initialPanels`),
        currentPanels: parseLesson5PanelSet(c, own(snapshotRaw, "currentPanels"), `${base}.completionSnapshot.currentPanels`),
        countedIterationIds: readArray(c, snapshotRaw, "countedIterationIds", `${base}.completionSnapshot`, 64)
          .map((item, index) => readNonEmptyString(c, { id: item }, "id", `${base}.completionSnapshot.countedIterationIds[${index}]`, MODULE2_FIELD_LIMITS.id)),
        readThroughText: snapshotText,
      }
    }
  }
  const reviewRaw = isRecord(own(raw, "reviewNeeded")) ? own(raw, "reviewNeeded") as Record_ : {}
  if (!isRecord(own(raw, "reviewNeeded"))) c.add(`${base}.reviewNeeded`, "须为对象")
  const reviewNeeded: Lesson5ReviewNeeded = {
    source: readBoolean(c, reviewRaw, "source", `${base}.reviewNeeded`),
    lesson3Confirmation: readBoolean(c, reviewRaw, "lesson3Confirmation", `${base}.reviewNeeded`),
    check1: readBoolean(c, reviewRaw, "check1", `${base}.reviewNeeded`),
    baselineImages: readBoolean(c, reviewRaw, "baselineImages", `${base}.reviewNeeded`),
  }
  const normalizedStep = stepOk && (step === 2 || step === 3 || step === 4 || step === 5) ? step : 1
  return {
    contentVersion: contentVersion === 2 ? 2 : 1,
    startedAt: readIso(c, raw, "startedAt", base),
    step: normalizedStep,
    completed: readBoolean(c, raw, "completed", base),
    completedAt: readNullableIso(c, raw, "completedAt", base),
    boundSourceSnapshotId: readNonEmptyString(c, raw, "boundSourceSnapshotId", base, MODULE2_FIELD_LIMITS.id),
    entryBaseline,
    activeDraft,
    pendingGenerationRound,
    roundBindings: bindings,
    selectionPromotions: promotions,
    readThrough,
    completionSnapshot,
    reviewNeeded,
  }
}

type PortfolioThroughLesson5 = Omit<Module2PortfolioV5, "schemaVersion">

function checkLesson5References(c: Collector, portfolio: PortfolioThroughLesson5): void {
  const lesson5 = portfolio.lesson5
  if (!lesson5) return
  const versionMap = new Map(portfolio.imageVersions.map(version => [version.id, version]))
  const requireVersion = (versionId: string, path: string, slot?: string) => {
    const version = versionMap.get(versionId)
    if (!version) c.add(path, `引用的版本不存在：${versionId}`)
    else if (slot && version.slot !== slot) c.add(path, `版本槽位须为 ${slot}`)
  }
  for (const slot of MODULE2_LESSON5_SLOTS) {
    requireVersion(
      lesson5PanelId(lesson5.entryBaseline.initialPanels, slot),
      `portfolio.lesson5.entryBaseline.initialPanels.${slot}VersionId`,
      slot,
    )
  }
  if (lesson5.activeDraft) {
    requireVersion(lesson5.activeDraft.beforeVersionId, "portfolio.lesson5.activeDraft.beforeVersionId", lesson5.activeDraft.slot)
    if (lesson5.activeDraft.candidateAfterVersionId) {
      requireVersion(lesson5.activeDraft.candidateAfterVersionId, "portfolio.lesson5.activeDraft.candidateAfterVersionId", lesson5.activeDraft.slot)
    }
  }
  if (lesson5.pendingGenerationRound) {
    requireVersion(
      lesson5.pendingGenerationRound.beforeVersionId,
      "portfolio.lesson5.pendingGenerationRound.beforeVersionId",
      lesson5.pendingGenerationRound.slot,
    )
  }
  lesson5.roundBindings.forEach((binding, index) => {
    requireVersion(binding.beforeVersionId, `portfolio.lesson5.roundBindings[${index}].beforeVersionId`, binding.slot)
    requireVersion(binding.afterVersionId, `portfolio.lesson5.roundBindings[${index}].afterVersionId`, binding.slot)
    if (!portfolio.iterations.some(item => item.id === binding.iterationId)) {
      c.add(`portfolio.lesson5.roundBindings[${index}].iterationId`, `引用的修改记录不存在：${binding.iterationId}`)
    }
  })
  portfolio.imageVersions.forEach((version, index) => {
    if (version.recordOrigin !== "lesson5-upload" || !version.lesson5Context) return
    const context = version.lesson5Context
    if (context.slot !== version.slot) c.add(`portfolio.imageVersions[${index}].lesson5Context.slot`, "必须与图片槽位一致")
    requireVersion(context.beforeVersionId, `portfolio.imageVersions[${index}].lesson5Context.beforeVersionId`, context.slot)
  })
}

function lesson5PanelId(panels: Lesson5PanelSet, slot: "opening" | "development" | "turn" | "ending"): string {
  if (slot === "opening") return panels.openingVersionId
  if (slot === "development") return panels.developmentVersionId
  if (slot === "turn") return panels.turnVersionId
  return panels.endingVersionId
}

/** v5、v6 一到五课的存储形状相同。版本号与第六课由各自入口校验。 */
function parsePortfolioThroughLesson5(input: Record_): Module2ValidationResult<PortfolioThroughLesson5> {
  const c = new Collector()
  const path = "portfolio"
  if (own(input, "moduleId") !== MODULE2_MODULE_ID) c.add(`${path}.moduleId`, `须为 ${MODULE2_MODULE_ID}`)
  const revision = own(input, "revision")
  if (typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 0) c.add(`${path}.revision`, "须为非负整数")
  const rawSnapshot = own(input, "sourceSnapshot")
  const rawDraft = own(input, "sourceImportDraft")
  let sourceImportDraft: SourceImportDraft | null = null
  if (rawDraft !== null) {
    if (isRecord(rawDraft)) sourceImportDraft = parseSourceCommon(c, rawDraft, `${path}.sourceImportDraft`, false)
    else c.add(`${path}.sourceImportDraft`, "须为对象或 null")
  }
  const parsedSnapshot = rawSnapshot === null ? null : parseSnapshot(c, rawSnapshot, `${path}.sourceSnapshot`)
  const portfolio: PortfolioThroughLesson5 = {
    id: readNonEmptyString(c, input, "id", path, MODULE2_FIELD_LIMITS.id),
    moduleId: MODULE2_MODULE_ID,
    revision: typeof revision === "number" ? revision : 0,
    createdAt: readIso(c, input, "createdAt", path),
    updatedAt: readIso(c, input, "updatedAt", path),
    student: parseIdentity(c, input, "student", path),
    sourceSnapshot: parsedSnapshot,
    sourceImportDraft,
    sourceHistory: readArray(c, input, "sourceHistory", path)
      .map((item, index) => parseSnapshot(c, item, `${path}.sourceHistory[${index}]`))
      .filter((item): item is SourceSnapshot => item !== null),
    lesson1: parseLesson1(c, input, path),
    lesson2: parseLesson2(c, input, path),
    lesson3: parseLesson3(c, input, path),
    lesson4: parseLesson4(c, input, path, parsedSnapshot?.id ?? null),
    lesson5: parseLesson5(c, input, path),
    storyboard: parseStoryboard(c, input, path),
    visualDirection: parseVisualDirection(c, input, path),
    assetIds: readArray(c, input, "assetIds", path)
      .map((item, index) => readAssetId(c, item, `${path}.assetIds[${index}]`)),
    imageVersions: readArray(c, input, "imageVersions", path)
      .map((item, index) => parseImageVersionV5(c, item, `${path}.imageVersions[${index}]`))
      .filter((item): item is ImageVersion => item !== null),
    selectedVersions: parseSelectedVersions(c, input, path),
    iterations: readArray(c, input, "iterations", path)
      .map((item, index) => parseIteration(c, item, `${path}.iterations[${index}]`))
      .filter((item): item is Iteration => item !== null),
  }
  if (c.errors.length === 0) {
    checkReferences(c, portfolio)
    checkLesson2References(c, {
      sourceSnapshot: portfolio.sourceSnapshot,
      sourceHistory: portfolio.sourceHistory,
      lesson2: portfolio.lesson2,
      imageVersions: portfolio.imageVersions
        .filter((version): version is ImageVersion & { recordOrigin: "legacy-v1" | "lesson2-upload" } =>
          version.recordOrigin === "legacy-v1" || version.recordOrigin === "lesson2-upload"),
    })
    checkLesson3References(c, portfolio)
    checkLesson4References(c, portfolio)
    checkLesson5References(c, portfolio)
  }
  if (c.errors.length > 0) {
    const rawLesson4 = own(input, "lesson4")
    const onlyLesson4Errors = c.errors.every(
      err => err.startsWith("portfolio.lesson4.") || err.startsWith("portfolio.lesson4："),
    )
    // 旧开发态课时 4 草稿升到当前版本后仍然只丢掉坏掉的课时 4，保住课时 1—3。
    if (
      isRecord(rawLesson4)
      && isLegacyDevLesson4Draft(rawLesson4)
      && onlyLesson4Errors
      && !containsEmbeddedBinaryInUnknown(rawLesson4)
    ) {
      const versionIds = new Set(portfolio.imageVersions.map(item => item.id))
      const cleanedSelected = { ...portfolio.selectedVersions }
      if (cleanedSelected.turn && !versionIds.has(cleanedSelected.turn)) delete cleanedSelected.turn
      if (cleanedSelected.ending && !versionIds.has(cleanedSelected.ending)) delete cleanedSelected.ending
      const fallbackPortfolio: PortfolioThroughLesson5 = {
        ...portfolio,
        lesson4: null,
        selectedVersions: cleanedSelected,
      }
      const fallbackCollector = new Collector()
      checkReferences(fallbackCollector, fallbackPortfolio)
      checkLesson2References(fallbackCollector, {
        sourceSnapshot: fallbackPortfolio.sourceSnapshot,
        sourceHistory: fallbackPortfolio.sourceHistory,
        lesson2: fallbackPortfolio.lesson2,
        imageVersions: fallbackPortfolio.imageVersions
          .filter((version): version is ImageVersion & { recordOrigin: "legacy-v1" | "lesson2-upload" } =>
            version.recordOrigin === "legacy-v1" || version.recordOrigin === "lesson2-upload"),
      })
      checkLesson3References(fallbackCollector, fallbackPortfolio)
      checkLesson4References(fallbackCollector, fallbackPortfolio)
      checkLesson5References(fallbackCollector, fallbackPortfolio)
      if (fallbackCollector.errors.length === 0) return { ok: true, value: fallbackPortfolio }
    }
    return invalid(c.errors)
  }
  return { ok: true, value: portfolio }
}

/** v5 输入只认旧版本号。课时 6 不属于其白名单，不能用 v5 校验器读取 v6。 */
export function validateModule2PortfolioV5(input: unknown): Module2ValidationResult<Module2PortfolioV5> {
  if (!isRecord(input)) return invalid(["portfolio：须为对象"])
  const schemaVersion = own(input, "schemaVersion")
  if (typeof schemaVersion === "number" && Number.isInteger(schemaVersion) && schemaVersion > MODULE2_SCHEMA_VERSION_V5) {
    return futureVersion(schemaVersion, MODULE2_SCHEMA_VERSION_V5)
  }
  if (schemaVersion !== MODULE2_SCHEMA_VERSION_V5) return invalid(["portfolio.schemaVersion：须为 5"])
  const parsed = parsePortfolioThroughLesson5(input)
  if (!parsed.ok) return parsed
  return { ok: true, value: { ...parsed.value, schemaVersion } }
}

function readLesson6Record(
  c: Collector, source: Record_, key: string, path: string, fields: readonly string[],
): Record_ {
  const record = readRecord(c, source, key, path) ?? {}
  if (Object.keys(record).some(name => !fields.includes(name))) c.add(`${path}.${key}`, "含有未知字段")
  return record
}

function readLesson6Text(
  c: Collector, source: Record_, key: string, path: string, max: number, required = false,
): string {
  const text = required ? readNonEmptyString(c, source, key, path, max) : readString(c, source, key, path, max)
  rejectEmbeddedBinary(c, text, `${path}.${key}`)
  return text
}

function readLesson6Slots<T>(
  c: Collector, source: Record_, key: string, path: string, fields: readonly string[],
  parse: (item: Record_, base: string, slot: FourPart) => T,
): Record<FourPart, T> {
  const record = readLesson6Record(c, source, key, path, MODULE2_FOUR_PARTS)
  const base = `${path}.${key}`
  const read = (slot: FourPart) =>
    parse(readLesson6Record(c, record, slot, base, fields), `${base}.${slot}`, slot)
  return { opening: read("opening"), development: read("development"), turn: read("turn"), ending: read("ending") }
}

function parseLesson6Draft(c: Collector, source: Record_, path: string): Lesson6VisibleDraft {
  const raw = readLesson6Record(c, source, "draft", path, ["title", "byline", "layout", "captions"])
  const base = `${path}.draft`
  // 兼容旧笔名。只有合成署名可以额外存放全角空格和四位学号，历史记录不要求与当前身份相同。
  const byline = readLesson6Text(c, raw, "byline", base, MODULE2_FIELD_LIMITS.identity + 5)
  if (byline.length > MODULE2_FIELD_LIMITS.identity && !/\u3000\d{4}$/u.test(byline)) {
    c.add(`${base}.byline`, "超长署名须含全角空格和四位学号")
  }
  return {
    title: readLesson6Text(c, raw, "title", base, MODULE2_FIELD_LIMITS.storyTitle),
    byline,
    layout: readEnum(c, raw, "layout", base, ["grid2x2"] as const),
    captions: readLesson6Slots<Lesson6Caption>(c, raw, "captions", base,
      ["text", "kind", "position", "scale"], (caption, captionPath) => ({
        text: readLesson6Text(c, caption, "text", captionPath, MODULE2_FIELD_LIMITS.note),
        kind: readEnum(c, caption, "kind", captionPath, ["narration", "speech"] as const),
        position: readEnum(c, caption, "position", captionPath, ["below", "top", "bottom"] as const),
        scale: readEnum(c, caption, "scale", captionPath, ["regular", "large"] as const),
      })),
  }
}

/** 当前原作、选图和草稿均可改变。只核对证据内部的一致性，不要求历史证据仍是当前定稿。 */
function parseLesson6(c: Collector, input: Record_, portfolio: PortfolioThroughLesson5): Module2Lesson6State | null {
  if (own(input, "lesson6") === null) return null
  const path = "portfolio.lesson6"
  const raw = readLesson6Record(c, input, "lesson6", "portfolio", [
    "contentVersion", "step", "draft", "basedOnSourceId", "reflectionDraft", "statement", "check2", "final",
  ])
  if (own(raw, "contentVersion") !== 1) c.add(`${path}.contentVersion`, "须为 1")
  const step = own(raw, "step")
  const stepOk = step === 1 || step === 2 || step === 3 || step === 4
  if (!stepOk) c.add(`${path}.step`, "须为 1—4")
  const basedOnSourceId = readNonEmptyString(c, raw, "basedOnSourceId", path, MODULE2_FIELD_LIMITS.id)
  const source = portfolio.sourceSnapshot?.id === basedOnSourceId
    ? portfolio.sourceSnapshot
    : portfolio.sourceHistory.find(snapshot => snapshot.id === basedOnSourceId)
  if (!source || source.isTeachingSample) c.add(`${path}.basedOnSourceId`, "须引用本档案的学生原作")
  const versions = new Map(portfolio.imageVersions.map(version => [version.id, version]))

  function composition(parent: Record_, key: string, base: string): Lesson6Composition {
    const item = readLesson6Record(c, parent, key, base, ["sourceId", "panels", "draft", "layoutVersion"])
    const itemPath = `${base}.${key}`
    const sourceId = readNonEmptyString(c, item, "sourceId", itemPath, MODULE2_FIELD_LIMITS.id)
    if (sourceId !== basedOnSourceId) c.add(`${itemPath}.sourceId`, "与排版的原作不符")
    if (own(item, "layoutVersion") !== 1) c.add(`${itemPath}.layoutVersion`, "须为 1")
    const panels = readLesson6Slots(c, item, "panels", itemPath, ["versionId", "mainAssetId"], (panel, panelPath, slot) => {
      const versionId = readNonEmptyString(c, panel, "versionId", panelPath, MODULE2_FIELD_LIMITS.id)
      const mainAssetId = readAssetId(c, own(panel, "mainAssetId"), `${panelPath}.mainAssetId`)
      const version = versions.get(versionId)
      if (!version || !isLesson6PanelVersion(version, slot, sourceId) || version.mainAssetId !== mainAssetId) {
        c.add(panelPath, "图片版本、格位、原作或主图不符")
      }
      return { versionId, mainAssetId }
    })
    return { sourceId, panels, draft: parseLesson6Draft(c, item, itemPath), layoutVersion: 1 }
  }

  function readerCheck(parent: Record_, base: string): Lesson6ReaderCheck {
    const item = readLesson6Record(c, parent, "check2", base, ["read", "accepted", "reflection", "confirmedAt"])
    const itemPath = `${base}.check2`
    const read = composition(item, "read", itemPath)
    const accepted = composition(item, "accepted", itemPath)
    if (!sameLesson6Panels(read, accepted)) c.add(itemPath, "试读期间不能替换图片")
    return {
      read, accepted,
      reflection: readLesson6Text(c, item, "reflection", itemPath, MODULE2_FIELD_LIMITS.iterationText, true),
      confirmedAt: readIso(c, item, "confirmedAt", itemPath),
    }
  }

  let final: Lesson6Final | null = null
  if (own(raw, "final") !== null) {
    const item = readLesson6Record(c, raw, "final", path, ["work", "check2", "statement", "confirmedAt"])
    const itemPath = `${path}.final`
    const work = composition(item, "work", itemPath)
    const check2 = readerCheck(item, itemPath)
    if (!work.draft.title.trim()) c.add(`${itemPath}.work.draft.title`, "定稿标题不能为空")
    if (!sameLesson6Composition(work, check2.accepted)) c.add(itemPath, "定稿与当次试读确认的作品不符")
    final = {
      work, check2,
      statement: readLesson6Text(c, item, "statement", itemPath, MODULE2_FIELD_LIMITS.iterationText, true),
      confirmedAt: readIso(c, item, "confirmedAt", itemPath),
    }
  }
  return {
    contentVersion: 1,
    step: stepOk ? step : 1,
    draft: parseLesson6Draft(c, raw, path),
    basedOnSourceId,
    reflectionDraft: readLesson6Text(c, raw, "reflectionDraft", path, MODULE2_FIELD_LIMITS.iterationText),
    statement: readLesson6Text(c, raw, "statement", path, MODULE2_FIELD_LIMITS.iterationText),
    check2: own(raw, "check2") === null ? null : readerCheck(raw, path),
    final,
  }
}

export function validateModule2PortfolioV6(input: unknown): Module2ValidationResult<Module2PortfolioV6> {
  if (!isRecord(input)) return invalid(["portfolio：须为对象"])
  const schemaVersion = own(input, "schemaVersion")
  if (typeof schemaVersion === "number" && Number.isInteger(schemaVersion) && schemaVersion > MODULE2_SCHEMA_VERSION) {
    return futureVersion(schemaVersion, MODULE2_SCHEMA_VERSION)
  }
  if (schemaVersion !== MODULE2_SCHEMA_VERSION) return invalid(["portfolio.schemaVersion：须为 6"])
  // 早期开发草稿只在旧版入口归一化。v6 不得以历史兼容为由清掉受损的课时记录。
  const lesson4 = own(input, "lesson4")
  if (lesson4 === undefined || (isRecord(lesson4) && isLegacyDevLesson4Draft(lesson4))) {
    return invalid(["portfolio.lesson4：须为完整的课时 4 记录或 null"])
  }
  if (own(input, "lesson5") === undefined) return invalid(["portfolio.lesson5：须为课时 5 记录或 null"])
  if (own(input, "lesson6") === undefined) return invalid(["portfolio.lesson6：须为课时 6 记录或 null"])
  const parsed = parsePortfolioThroughLesson5(input)
  if (!parsed.ok) return parsed
  const c = new Collector()
  const lesson6 = parseLesson6(c, input, parsed.value)
  if (c.errors.length > 0) return invalid(c.errors)
  return { ok: true, value: { ...parsed.value, schemaVersion, lesson6 } }
}

/** 旧档按其版本校验，逐级迁移后再以 v6 白名单复查。新档直接校验，不回写输入。 */
export function decodeModule2Portfolio(input: unknown): Module2DecodeResult {
  if (!isRecord(input)) return invalid(["portfolio：须为对象"])
  const schemaVersion = own(input, "schemaVersion")
  if (typeof schemaVersion === "number" && Number.isInteger(schemaVersion) && schemaVersion > MODULE2_SCHEMA_VERSION) {
    return futureVersion(schemaVersion, MODULE2_SCHEMA_VERSION)
  }
  if (schemaVersion === MODULE2_SCHEMA_VERSION_V1) {
    const validated = validateModule2PortfolioV1(input)
    if (!validated.ok) return validated
    return validateModule2PortfolioV6(migrateModule2PortfolioV1ToCurrent(validated.value))
  }
  if (schemaVersion === MODULE2_SCHEMA_VERSION_V2) {
    const validated = validateModule2PortfolioV2(input)
    if (!validated.ok) return validated
    return validateModule2PortfolioV6(migrateModule2PortfolioV2ToCurrent(validated.value))
  }
  if (schemaVersion === MODULE2_SCHEMA_VERSION_V3) {
    const validated = validateModule2PortfolioV3(input)
    if (!validated.ok) return validated
    return validateModule2PortfolioV6(migrateModule2PortfolioV3ToCurrent(validated.value))
  }
  if (schemaVersion === MODULE2_SCHEMA_VERSION_V4) {
    const validated = validateModule2PortfolioV4(input)
    if (!validated.ok) return validated
    return validateModule2PortfolioV6(migrateModule2PortfolioV5ToV6(migrateModule2PortfolioV4ToV5(validated.value)))
  }
  if (schemaVersion === MODULE2_SCHEMA_VERSION_V5) {
    const validated = validateModule2PortfolioV5(input)
    if (!validated.ok) return validated
    return validateModule2PortfolioV6(migrateModule2PortfolioV5ToV6(validated.value))
  }
  if (schemaVersion === MODULE2_SCHEMA_VERSION) return validateModule2PortfolioV6(input)
  return invalid(["portfolio.schemaVersion：须为 1、2、3、4、5 或 6"])
}

/** 本机读回和学习包读取使用的结构解码。派生完成标记由 readModule2Portfolio 再重算。 */
export function validateModule2Portfolio(input: unknown): Module2DecodeResult {
  return decodeModule2Portfolio(input)
}
