/**
 * 文件说明：模块 2 课时 4 教师讲解样例《关灯这件事》数据加载、6 张公共 JPG 完整性校验与内存演示档案组装器。
 * 职责：从 `public/module-2/samples/guan-deng-lesson4/` 按需读取清单与原稿元数据（`sample-manifest.json`、`story.json`、`demo.json`、`production.json`）。角色、起、承引用课时 3 的 jpg；转、台阶太亮、合使用本目录 2026-12-03 新 jpg，并执行 JPEG/PNG 魔数头、像素尺寸、字节数与 SHA-256 完整性校验。构造第 1—4 关四组先问后析对照（第 3 关 `ending-echo` A 组 `["opening", "opening"]` 保留 2 个独立槽位，不去重）。组装仅驻留教师内存的 `schemaVersion: 4` 样例：转格 2 版、合格 1 版。转、台阶太亮、合的制作附图按 `production.json` 实投记录展示；课堂演练标记只在教师临时改勾选时出现。
 * 更新触发：当课时 4 清单路径、字节数、sha256、对照分组、实投附图记录、构造顺序或课堂演练标记口径变化时，需要同步更新本文件与 `lesson4-teacher-sample.regression.test.ts`。
 */

import {
  createEmptyStudentIdentity,
  MODULE2_MODULE_ID,
  MODULE2_SCHEMA_VERSION,
  type FourPart,
  type ImageVersion,
  type Lesson2PaletteColor,
  type Lesson3VersionPromptReview,
  type Lesson4PanelReview,
  type Lesson4PanelSlot,
  type Module2Lesson4StepId,
  type Module2Portfolio,
  type Module2StoredAsset,
  type SourceSnapshot,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import {
  buildModule2Lesson4GenerationRound,
  snapshotModule2Lesson4Context,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import { readModule2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import {
  readImageHeader,
  sniffImageMime,
} from "@/modules/module-2-ai-comic/features/assets/image-sniff"
import { sha256Hex } from "@/modules/module-2-ai-comic/features/assets/sha256"

export const GUAN_DENG_LESSON4_PUBLIC_BASE = "/module-2/samples/guan-deng-lesson4"

/** 课时 4 教师样例的 6 张核心图。角色、起、承仍指向课时 3；转、台阶太亮、合指向本目录新 jpg。 */
export const GUAN_DENG_LESSON4_CORE_IMAGE_IDS = [
  "character",
  "opening",
  "development",
  "turn",
  "turn-bright",
  "ending",
] as const

export type GuanDengLesson4AssetId = typeof GUAN_DENG_LESSON4_CORE_IMAGE_IDS[number]

export const GUAN_DENG_LESSON4_COMPARISON_IDS = [
  "turn-event",
  "turn-evidence",
  "ending-echo",
  "read-all",
] as const

export type GuanDengLesson4ComparisonId = typeof GUAN_DENG_LESSON4_COMPARISON_IDS[number]

/** 留存状态诚实披露。null 仍是未留存，[] 仍是确认未附图；2026-12-03 的转、台阶太亮、合都有实投附图，不再用这两句描述它们。 */
export const LESSON4_PRODUCTION_INPUTS_MISSING_LABEL = "制作附图未完整留存"
export const LESSON4_PRODUCTION_INPUTS_NONE_LABEL = "确认未附参考图"
export const LESSON4_PRODUCTION_PROMPT_MISSING_LABEL = "制作提示词未留存"

/** 只在教师临时改勾选时打上。不改写 production.json 里已经留存的附图，也不进入学生档案。 */
export const LESSON4_CLASSROOM_DRILL_ENDING_LABEL = "本次课堂演练（临时改勾，不改已留存的合图附图）"
export const LESSON4_CLASSROOM_DRILL_TURN_LABEL = "本次课堂演练（临时改勾，不改已留存的转图附图）"
export const LESSON4_CLASSROOM_DRILL_TURN_BRIGHT_LABEL = "本次课堂演练（临时改勾，不改对照图已留存的底图）"

/** 转格两张新图的真实制作顺序，供第 2 关对照和版本说明共用。 */
export const LESSON4_TURN_CONSTRUCTION_ORDER_NOTE =
  "构造顺序说明：2026-12-03 先用承（development-clear.webp）和林禾参考（linhe-reference.webp）完成正式转图 turn-clear.jpg；再只以这张正式转图（turn-clear.png）做局部重照明，得到台阶太亮的对照图 turn-bright.jpg。课堂可以先看太亮的问题图，再看正式转图。"

/** 固定演示 ID：只存在于教师内存态，带教学样例前缀以便与学生真实作品严格区分。 */
export const LESSON4_TEACHER_SAMPLE_PORTFOLIO_ID = "m2p-teacher-demo-guan-deng-l4"
export const LESSON4_TEACHER_SAMPLE_SOURCE_ID = "m2src-teacher-guan-deng-l4"
export const LESSON4_TEACHER_SAMPLE_VERSION_IDS = {
  charRef: "m2v-teacher-l4-char-ref",
  opening: "m2v-teacher-l4-opening",
  development: "m2v-teacher-l4-development",
  turnBright: "m2v-teacher-l4-turn-bright",
  turn: "m2v-teacher-l4-turn",
  ending: "m2v-teacher-l4-ending",
} as const

/** 与课时 3《关灯这件事》保持一致的前两格分镜短句与林禾标准三色卡。 */
const LESSON4_FRONT_SENTENCES = {
  opening: "昨晚十点半关掉床头灯后，林禾拉紧窗帘，窗外新路灯的白光仍漏在枕头上。",
  development: "第二天下午楼门口，陈叔叔扶着自行车指向阴影里的最下一级台阶，林禾放低手机听他说明。",
} as const

const LESSON4_PALETTE_HEX_BY_LABEL: Readonly<Record<string, string>> = {
  夜蓝: "#152238",
  亮白: "#F4F7FB",
  阴影灰: "#5A6570",
}

const DEFAULT_FALLBACK_HEXES = ["#152238", "#F4F7FB", "#5A6570", "#2C3E50", "#95A5A6"] as const

export interface GuanDengLesson4ImageMeta {
  id: GuanDengLesson4AssetId
  label: string
  alt: string
  publicUrl: string
  fileName: string
  mime: "image/jpeg" | "image/png"
  bytes: number
  sha256: string
  width: number
  height: number
}

export interface GuanDengLesson4Manifest {
  story: string
  notice: string
  images: GuanDengLesson4ImageMeta[]
}

export interface GuanDengLesson4StoryFile {
  title: string
  notice: string
  parts: Record<FourPart, string>
}

export interface GuanDengLesson4DemoPanelConfig {
  slot: Lesson4PanelSlot
  asset: GuanDengLesson4AssetId
  sentence: string
  scene: string
  template: string
  prior: string[]
  nearest: string
}

export interface GuanDengLesson4DemoComparison {
  id: GuanDengLesson4ComparisonId
  gate: Module2Lesson4StepId
  groups: GuanDengLesson4AssetId[][]
  question: string
  evidence: string
}

export interface GuanDengLesson4DemoFile {
  story: string
  settings: {
    character: string
    traits: string[]
    visualWords: string[]
    palette: Lesson2PaletteColor[]
  }
  panels: Record<Lesson4PanelSlot, GuanDengLesson4DemoPanelConfig>
  comparisons: GuanDengLesson4DemoComparison[]
  check1Example: string
}

export type Lesson4ProductionInputsStatus =
  | "unretained"
  | "confirmed-none"
  | "recorded"

export interface GuanDengLesson4ProductionRecord {
  asset: GuanDengLesson4AssetId
  actualProductionPrompt: string | null
  recordedProductionInputs: string[] | null
  inputsStatus: Lesson4ProductionInputsStatus
  inputsDisplayLabel: string
  note: string
  source: string
}

export interface GuanDengLesson4ProductionFile {
  notice: string
  recordsByAsset: Record<GuanDengLesson4AssetId, GuanDengLesson4ProductionRecord>
}

export interface GuanDengLesson4SampleBundle {
  manifest: GuanDengLesson4Manifest
  story: GuanDengLesson4StoryFile
  demo: GuanDengLesson4DemoFile
  production: GuanDengLesson4ProductionFile
  imagesById: Record<GuanDengLesson4AssetId, GuanDengLesson4ImageMeta>
}

export interface Lesson4ComparisonSlotItem {
  /** 按序列与索引独立生成的唯一键，确保 ["opening", "opening"] 渲染 2 个独立画框而不去重。 */
  slotKey: string
  slotLabel: string
  image: GuanDengLesson4ImageMeta
  resolvedUrl: string
  caption?: string
}

export interface Lesson4ComparisonSequenceGroup {
  sequenceKey: string
  sequenceTitle: string
  sequenceSubtitle: string
  slots: Lesson4ComparisonSlotItem[]
}

export type Lesson4ComparisonLayoutKind =
  | "pair"
  | "two-sequences"
  | "four-sequence"

export interface Lesson4ComparisonCardViewModel {
  id: GuanDengLesson4ComparisonId
  stepId: Module2Lesson4StepId
  badgeLabel: string
  title: string
  layout: Lesson4ComparisonLayoutKind
  question: string
  thinkingHint: string
  evidencePoints: string[]
  constructionOrderNote: string | null
  pairSlots: [Lesson4ComparisonSlotItem, Lesson4ComparisonSlotItem] | null
  sequences: [Lesson4ComparisonSequenceGroup, Lesson4ComparisonSequenceGroup] | null
  fourSlots: Lesson4ComparisonSlotItem[] | null
  provenanceRecords: {
    assetId: GuanDengLesson4AssetId
    label: string
    fileName: string
    promptDisplay: string
    inputsStatus: Lesson4ProductionInputsStatus
    inputsDisplayLabel: string
    recordedInputs: string[] | null
    note: string
    source: string
  }[]
}

export type LoadLesson4SampleBundleResult =
  | { ok: true; bundle: GuanDengLesson4SampleBundle }
  | { ok: false; message: string; missingAssets: string[] }

export type FetchLesson4TeacherImageResult =
  | {
      ok: true
      assetId: GuanDengLesson4AssetId
      storedAsset: Module2StoredAsset
      file: File
      imageMeta: GuanDengLesson4ImageMeta
    }
  | {
      ok: false
      assetId: GuanDengLesson4AssetId
      publicUrl: string
      fileName: string
      label: string
      displayName: string
      reason: "http-error" | "corrupt-image"
    }

export type PrepareLesson4TeacherDemoResult =
  | {
      ok: true
      bundle: GuanDengLesson4SampleBundle
      portfolio: Module2Portfolio
      assets: Module2StoredAsset[]
      readableAssetIds: Set<string>
    }
  | {
      ok: false
      message: string
      missingAssets: string[]
    }

export interface Lesson4TeacherUploadDemoVariant {
  variantId: "turn-bright" | "turn" | "ending"
  assetId: "turn-bright" | "turn" | "ending"
  buttonLabel: string
  shortBadge: string
}

export interface Lesson4TeacherUploadDemoPayload {
  slot: Lesson4PanelSlot
  variantId: "turn-bright" | "turn" | "ending"
  assetId: "turn-bright" | "turn" | "ending"
  file: File
  storedAsset: Module2StoredAsset
  imageMeta: GuanDengLesson4ImageMeta
  productionRecord: GuanDengLesson4ProductionRecord
  actualProductionPrompt: string
  historicalReferenceDisclosure: string
  honestAttachedNoneRecommended: boolean
  classroomDrillWarningWhenSourcesChecked: string
  note: string
}

export type PrepareLesson4TeacherUploadDemoResult =
  | { ok: true; payload: Lesson4TeacherUploadDemoPayload }
  | { ok: false; message: string; missingAssets: string[] }

export interface Lesson4TeacherSampleVersionDisclosure {
  versionId: string
  manifestAssetId: GuanDengLesson4AssetId
  fileName: string
  referenceBadgeText: string
  inputsStatus: Lesson4ProductionInputsStatus
  inputsDisplayLabel: string
  actualPromptDisplay: string
  hasRetainedPrompt: boolean
  recordedInputs: string[] | null
  historicalNote: string
  constructionOrderNote: string | null
}

const SHA256_HEX_RE = /^[0-9a-f]{64}$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function own(record: Record<string, unknown>, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined
}

function readNonEmptyString(record: Record<string, unknown>, key: string): string | null {
  const value = own(record, key)
  if (typeof value !== "string" || value.trim() === "") return null
  return value
}

function readPositiveInt(record: Record<string, unknown>, key: string): number | null {
  const value = own(record, key)
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) return null
  return value
}

function extractFileName(publicUrl: string): string {
  const parts = publicUrl.split("/").filter(Boolean)
  return parts[parts.length - 1] ?? publicUrl
}

/**
 * 校验并规范化教师样例静态资源公共路径：
 * 只允许 `/module-2/samples/` 下的安全静态文件，严禁路径穿越、外部协议或请求 `.cursor/`、`build_Plan/`。
 */
export function sanitizeLesson4SamplePublicUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim()
  if (!trimmed.startsWith("/module-2/samples/")) return null
  if (
    trimmed.includes("..")
    || trimmed.includes("\\")
    || trimmed.includes("://")
    || trimmed.startsWith("data:")
    || trimmed.startsWith("blob:")
    || trimmed.includes(".cursor")
    || trimmed.includes("build_Plan")
  ) {
    return null
  }
  const segments = trimmed.split("/").filter(Boolean)
  if (segments.length < 4) return null
  if (segments.some(seg => seg === "." || seg === ".." || !/^[a-zA-Z0-9._-]+$/.test(seg))) {
    return null
  }
  return `/${segments.join("/")}`
}

export function resolveLesson4PublicAssetUrl(
  publicUrl: string,
  publicBaseOverride?: string,
): string {
  if (publicBaseOverride && publicUrl.startsWith(GUAN_DENG_LESSON4_PUBLIC_BASE)) {
    const rest = publicUrl.slice(GUAN_DENG_LESSON4_PUBLIC_BASE.length)
    return `${publicBaseOverride.replace(/\/+$/, "")}${rest}`
  }
  const envBase = typeof import.meta !== "undefined" && import.meta.env?.BASE_URL
    ? import.meta.env.BASE_URL
    : "/"
  const cleanBase = envBase.replace(/\/+$/, "")
  if (!cleanBase || cleanBase === "") return publicUrl
  return `${cleanBase}${publicUrl}`
}

function resolveLesson4JsonUrl(
  fileName: string,
  baseUrl: string = GUAN_DENG_LESSON4_PUBLIC_BASE,
): string {
  const cleanFile = fileName.trim()
  if (
    !cleanFile
    || cleanFile.includes("..")
    || cleanFile.includes("/")
    || cleanFile.includes("\\")
    || !/^[a-zA-Z0-9._-]+$/.test(cleanFile)
  ) {
    throw new Error(`非法的课时 4 样例元数据文件名：${fileName}`)
  }
  const joined = `${baseUrl.replace(/\/+$/, "")}/${cleanFile}`
  return resolveLesson4PublicAssetUrl(joined, baseUrl !== GUAN_DENG_LESSON4_PUBLIC_BASE ? baseUrl : undefined)
}

export function describeLesson4ProductionInputsStatus(
  inputs: string[] | null,
): { status: Lesson4ProductionInputsStatus; label: string } {
  if (inputs === null) {
    return {
      status: "unretained",
      label: LESSON4_PRODUCTION_INPUTS_MISSING_LABEL,
    }
  }
  if (inputs.length === 0) {
    return {
      status: "confirmed-none",
      label: LESSON4_PRODUCTION_INPUTS_NONE_LABEL,
    }
  }
  return {
    status: "recorded",
    label: `制作输入：${inputs.join("、")}`,
  }
}

function parseManifest(raw: unknown): GuanDengLesson4Manifest | null {
  if (!isRecord(raw)) return null
  const story = readNonEmptyString(raw, "story")
  const notice = readNonEmptyString(raw, "notice")
  const rawImages = own(raw, "images")
  if (!story || !notice || !Array.isArray(rawImages)) return null

  const allowedIds = new Set<string>(GUAN_DENG_LESSON4_CORE_IMAGE_IDS)
  const seenIds = new Set<GuanDengLesson4AssetId>()
  const images: GuanDengLesson4ImageMeta[] = []

  for (const item of rawImages) {
    if (!isRecord(item)) return null
    const id = readNonEmptyString(item, "id")
    const label = readNonEmptyString(item, "label")
    const alt = readNonEmptyString(item, "alt")
    const rawUrl = readNonEmptyString(item, "publicUrl")
    const mime = own(item, "mime")
    const bytes = readPositiveInt(item, "bytes")
    const sha256 = readNonEmptyString(item, "sha256")?.toLowerCase() ?? null
    const width = readPositiveInt(item, "width")
    const height = readPositiveInt(item, "height")

    if (
      !id
      || !allowedIds.has(id)
      || !label
      || !alt
      || !rawUrl
      || (mime !== "image/jpeg" && mime !== "image/png")
      || bytes === null
      || !sha256
      || !SHA256_HEX_RE.test(sha256)
      || width === null
      || height === null
    ) {
      return null
    }

    const publicUrl = sanitizeLesson4SamplePublicUrl(rawUrl)
    if (!publicUrl) return null

    const typedId = id as GuanDengLesson4AssetId
    if (seenIds.has(typedId)) return null
    seenIds.add(typedId)

    images.push({
      id: typedId,
      label,
      alt,
      publicUrl,
      fileName: extractFileName(publicUrl),
      mime,
      bytes,
      sha256,
      width,
      height,
    })
  }

  for (const requiredId of GUAN_DENG_LESSON4_CORE_IMAGE_IDS) {
    if (!seenIds.has(requiredId)) return null
  }

  return { story, notice, images }
}

function parseStoryFile(raw: unknown): GuanDengLesson4StoryFile | null {
  if (!isRecord(raw)) return null
  const title = readNonEmptyString(raw, "title")
  const notice = readNonEmptyString(raw, "notice")
  const rawParts = own(raw, "parts")
  if (!title || !notice || !Array.isArray(rawParts)) return null

  const partsMap: Partial<Record<FourPart, string>> = {}
  for (const item of rawParts) {
    if (!isRecord(item)) return null
    const id = readNonEmptyString(item, "id")
    const text = readNonEmptyString(item, "text")
    if (!id || !text) return null
    if (id !== "opening" && id !== "development" && id !== "turn" && id !== "ending") return null
    partsMap[id] = text
  }

  if (!partsMap.opening || !partsMap.development || !partsMap.turn || !partsMap.ending) {
    return null
  }

  return {
    title,
    notice,
    parts: {
      opening: partsMap.opening,
      development: partsMap.development,
      turn: partsMap.turn,
      ending: partsMap.ending,
    },
  }
}

function parseStringList(value: unknown, min: number, max: number): string[] | null {
  if (!Array.isArray(value) || value.length < min || value.length > max) return null
  const out: string[] = []
  for (const item of value) {
    if (typeof item !== "string" || item.trim() === "") return null
    out.push(item.trim())
  }
  return out
}

function mapDemoPalette(rawPalette: unknown): Lesson2PaletteColor[] | null {
  if (!Array.isArray(rawPalette) || rawPalette.length < 3 || rawPalette.length > 5) return null
  const result: Lesson2PaletteColor[] = []
  const usedHex = new Set<string>()
  for (let index = 0; index < rawPalette.length; index += 1) {
    const entry = rawPalette[index]
    if (typeof entry === "string" && entry.trim() !== "") {
      const label = entry.trim()
      const hex = LESSON4_PALETTE_HEX_BY_LABEL[label] ?? DEFAULT_FALLBACK_HEXES[index] ?? "#152238"
      if (usedHex.has(hex)) return null
      usedHex.add(hex)
      result.push({ hex, label })
      continue
    }
    if (isRecord(entry)) {
      const label = readNonEmptyString(entry, "label")
      const hex = readNonEmptyString(entry, "hex")?.toUpperCase() ?? null
      if (!label || !hex || !/^#[0-9A-F]{6}$/.test(hex) || usedHex.has(hex)) return null
      usedHex.add(hex)
      result.push({ hex, label })
      continue
    }
    return null
  }
  return result
}

function parseDemoFile(raw: unknown): GuanDengLesson4DemoFile | null {
  if (!isRecord(raw)) return null
  const story = readNonEmptyString(raw, "story")
  const rawSettings = own(raw, "settings")
  const rawPanels = own(raw, "panels")
  const rawComparisons = own(raw, "comparisons")
  const check1Example = readNonEmptyString(raw, "check1Example")
  if (
    !story
    || !isRecord(rawSettings)
    || !Array.isArray(rawPanels)
    || !Array.isArray(rawComparisons)
    || !check1Example
  ) {
    return null
  }

  const character = readNonEmptyString(rawSettings, "character")
  const traits = parseStringList(own(rawSettings, "traits"), 3, 5)
  const visualWords = parseStringList(own(rawSettings, "visualWords"), 2, 3)
  const palette = mapDemoPalette(own(rawSettings, "palette"))
  if (!character || !traits || !visualWords || !palette) return null

  const allowedAssets = new Set<string>(GUAN_DENG_LESSON4_CORE_IMAGE_IDS)
  const panelsMap: Partial<Record<Lesson4PanelSlot, GuanDengLesson4DemoPanelConfig>> = {}
  for (const item of rawPanels) {
    if (!isRecord(item)) return null
    const slot = readNonEmptyString(item, "slot")
    const asset = readNonEmptyString(item, "asset")
    const sentence = readNonEmptyString(item, "sentence")
    const scene = readNonEmptyString(item, "scene")
    const template = readNonEmptyString(item, "template")
    const prior = parseStringList(own(item, "prior"), 1, 4)
    const nearest = readNonEmptyString(item, "nearest")
    if (
      (slot !== "turn" && slot !== "ending")
      || !asset
      || !allowedAssets.has(asset)
      || !sentence
      || !scene
      || !template
      || !prior
      || !nearest
    ) {
      return null
    }
    panelsMap[slot] = {
      slot,
      asset: asset as GuanDengLesson4AssetId,
      sentence,
      scene,
      template,
      prior,
      nearest,
    }
  }
  if (!panelsMap.turn || !panelsMap.ending) return null

  const allowedComparisonIds = new Set<string>(GUAN_DENG_LESSON4_COMPARISON_IDS)
  const seenComparisons = new Set<GuanDengLesson4ComparisonId>()
  const comparisons: GuanDengLesson4DemoComparison[] = []
  for (const item of rawComparisons) {
    if (!isRecord(item)) return null
    const id = readNonEmptyString(item, "id")
    const gate = own(item, "gate")
    const rawGroups = own(item, "groups")
    const question = readNonEmptyString(item, "question")
    const evidence = readNonEmptyString(item, "evidence")
    if (
      !id
      || !allowedComparisonIds.has(id)
      || (gate !== 1 && gate !== 2 && gate !== 3 && gate !== 4)
      || !Array.isArray(rawGroups)
      || rawGroups.length < 1
      || !question
      || !evidence
    ) {
      return null
    }
    const groups: GuanDengLesson4AssetId[][] = []
    for (const group of rawGroups) {
      if (!Array.isArray(group) || group.length < 1) return null
      const parsedGroup: GuanDengLesson4AssetId[] = []
      for (const assetId of group) {
        if (typeof assetId !== "string" || !allowedAssets.has(assetId)) return null
        // 按原数组顺序逐个推入，绝不去重（保留 ["opening", "opening"] 两个槽位）
        parsedGroup.push(assetId as GuanDengLesson4AssetId)
      }
      groups.push(parsedGroup)
    }
    const typedId = id as GuanDengLesson4ComparisonId
    if (seenComparisons.has(typedId)) return null
    seenComparisons.add(typedId)
    comparisons.push({
      id: typedId,
      gate: gate as Module2Lesson4StepId,
      groups,
      question,
      evidence,
    })
  }

  for (const requiredId of GUAN_DENG_LESSON4_COMPARISON_IDS) {
    if (!seenComparisons.has(requiredId)) return null
  }

  return {
    story,
    settings: {
      character,
      traits,
      visualWords,
      palette,
    },
    panels: {
      turn: panelsMap.turn,
      ending: panelsMap.ending,
    },
    comparisons,
    check1Example,
  }
}

function parseProductionFile(raw: unknown): GuanDengLesson4ProductionFile | null {
  if (!isRecord(raw)) return null
  const notice = readNonEmptyString(raw, "notice")
  const rawRecords = own(raw, "records")
  if (!notice || !Array.isArray(rawRecords)) return null

  const allowedAssets = new Set<string>(GUAN_DENG_LESSON4_CORE_IMAGE_IDS)
  const recordsMap: Partial<Record<GuanDengLesson4AssetId, GuanDengLesson4ProductionRecord>> = {}

  for (const item of rawRecords) {
    if (!isRecord(item)) return null
    const asset = readNonEmptyString(item, "asset")
    const rawPrompt = own(item, "actualProductionPrompt")
    const rawInputs = own(item, "recordedProductionInputs")
    const note = readNonEmptyString(item, "note")
    const source = readNonEmptyString(item, "source")

    if (!asset || !allowedAssets.has(asset) || !note || !source) return null
    if (rawPrompt !== null && (typeof rawPrompt !== "string" || rawPrompt.trim() === "")) {
      return null
    }

    let recordedProductionInputs: string[] | null = null
    if (rawInputs === null) {
      recordedProductionInputs = null
    } else if (Array.isArray(rawInputs)) {
      const list: string[] = []
      for (const entry of rawInputs) {
        if (typeof entry !== "string" || entry.trim() === "") return null
        list.push(entry.trim())
      }
      recordedProductionInputs = list
    } else {
      return null
    }

    const typedAsset = asset as GuanDengLesson4AssetId
    const { status, label } = describeLesson4ProductionInputsStatus(recordedProductionInputs)
    recordsMap[typedAsset] = {
      asset: typedAsset,
      actualProductionPrompt: rawPrompt,
      recordedProductionInputs,
      inputsStatus: status,
      inputsDisplayLabel: label,
      note,
      source,
    }
  }

  for (const requiredId of GUAN_DENG_LESSON4_CORE_IMAGE_IDS) {
    if (!recordsMap[requiredId]) return null
  }

  return {
    notice,
    recordsByAsset: recordsMap as Record<GuanDengLesson4AssetId, GuanDengLesson4ProductionRecord>,
  }
}

/**
 * 加载课时 4 教师讲解样例四份 JSON 元数据（仅教师模式按需调用；学生模式绝不预取）。
 */
export async function loadGuanDengLesson4SampleBundle(options?: {
  baseUrl?: string
  fetchImpl?: typeof fetch
}): Promise<LoadLesson4SampleBundleResult> {
  const baseUrl = options?.baseUrl ?? GUAN_DENG_LESSON4_PUBLIC_BASE
  const fetchImpl = options?.fetchImpl ?? fetch

  const fetchJson = async (fileName: string): Promise<{ ok: true; data: unknown } | { ok: false; missing: string }> => {
    const url = resolveLesson4JsonUrl(fileName, baseUrl)
    try {
      const res = await fetchImpl(url)
      if (!res.ok) return { ok: false, missing: `${fileName}（HTTP ${res.status}）` }
      const data: unknown = await res.json()
      return { ok: true, data }
    } catch {
      return { ok: false, missing: fileName }
    }
  }

  const [manifestRes, storyRes, demoRes, prodRes] = await Promise.all([
    fetchJson("sample-manifest.json"),
    fetchJson("story.json"),
    fetchJson("demo.json"),
    fetchJson("production.json"),
  ])

  const missingAssets: string[] = []
  if (!manifestRes.ok) missingAssets.push(manifestRes.missing)
  if (!storyRes.ok) missingAssets.push(storyRes.missing)
  if (!demoRes.ok) missingAssets.push(demoRes.missing)
  if (!prodRes.ok) missingAssets.push(prodRes.missing)

  if (missingAssets.length > 0) {
    return {
      ok: false,
      message: `无法读取《关灯这件事》课时 4 教学样例配置，缺少或无法访问：${missingAssets.join("、")}。`,
      missingAssets,
    }
  }

  const manifest = manifestRes.ok ? parseManifest(manifestRes.data) : null
  const story = storyRes.ok ? parseStoryFile(storyRes.data) : null
  const demo = demoRes.ok ? parseDemoFile(demoRes.data) : null
  const production = prodRes.ok ? parseProductionFile(prodRes.data) : null

  const invalidFiles: string[] = []
  if (!manifest) invalidFiles.push("sample-manifest.json（格式或核心图片清单不完整）")
  if (!story) invalidFiles.push("story.json（四段正文不完整）")
  if (!demo) invalidFiles.push("demo.json（设定或四组对照配置不完整）")
  if (!production) invalidFiles.push("production.json（制作留存记录不完整）")

  if (!manifest || !story || !demo || !production) {
    return {
      ok: false,
      message: `课时 4 教学样例元数据格式校验未通过：${invalidFiles.join("、")}。`,
      missingAssets: invalidFiles,
    }
  }

  const imagesById = {} as Record<GuanDengLesson4AssetId, GuanDengLesson4ImageMeta>
  for (const image of manifest.images) {
    imagesById[image.id] = image
  }

  return {
    ok: true,
    bundle: {
      manifest,
      story,
      demo,
      production,
      imagesById,
    },
  }
}

/**
 * 抓取单张教师样例图片并执行 JPEG/PNG 魔数头、字节数、像素宽高与 SHA-256 完整性校验。
 */
export async function fetchLesson4TeacherImageAsset(
  imageMeta: GuanDengLesson4ImageMeta,
  now: string,
  options?: {
    fetchImpl?: typeof fetch
  },
): Promise<FetchLesson4TeacherImageResult> {
  const fetchImpl = options?.fetchImpl ?? fetch
  const url = resolveLesson4PublicAssetUrl(imageMeta.publicUrl)
  const displayName = `${imageMeta.fileName}（${imageMeta.label}）`

  try {
    const response = await fetchImpl(url)
    if (!response.ok) {
      return {
        ok: false,
        assetId: imageMeta.id,
        publicUrl: imageMeta.publicUrl,
        fileName: imageMeta.fileName,
        label: imageMeta.label,
        displayName,
        reason: "http-error",
      }
    }

    const buffer = await response.arrayBuffer()
    const bytes = new Uint8Array(buffer)
    if (bytes.byteLength !== imageMeta.bytes) {
      return {
        ok: false,
        assetId: imageMeta.id,
        publicUrl: imageMeta.publicUrl,
        fileName: imageMeta.fileName,
        label: imageMeta.label,
        displayName: `${displayName}（字节数与清单不符）`,
        reason: "corrupt-image",
      }
    }

    const sniff = sniffImageMime(bytes)
    if (!sniff.ok || sniff.mime !== imageMeta.mime) {
      return {
        ok: false,
        assetId: imageMeta.id,
        publicUrl: imageMeta.publicUrl,
        fileName: imageMeta.fileName,
        label: imageMeta.label,
        displayName: `${displayName}（图片文件头与 ${imageMeta.mime} 不符）`,
        reason: "corrupt-image",
      }
    }

    const header = readImageHeader(bytes, sniff.mime)
    if (!header || header.width !== imageMeta.width || header.height !== imageMeta.height) {
      return {
        ok: false,
        assetId: imageMeta.id,
        publicUrl: imageMeta.publicUrl,
        fileName: imageMeta.fileName,
        label: imageMeta.label,
        displayName: `${displayName}（图像尺寸与清单 ${imageMeta.width}×${imageMeta.height} 不符）`,
        reason: "corrupt-image",
      }
    }

    const digest = await sha256Hex(bytes)
    if (digest !== imageMeta.sha256) {
      return {
        ok: false,
        assetId: imageMeta.id,
        publicUrl: imageMeta.publicUrl,
        fileName: imageMeta.fileName,
        label: imageMeta.label,
        displayName: `${displayName}（SHA-256 哈希完整性校验未通过）`,
        reason: "corrupt-image",
      }
    }

    const copy = new Uint8Array(bytes.byteLength)
    copy.set(bytes)
    const blob = new Blob([copy], { type: sniff.mime })
    const file = new File([blob], imageMeta.fileName, { type: sniff.mime })

    const storedAsset: Module2StoredAsset = {
      assetId: `sha256:${digest}`,
      sha256: digest,
      mime: sniff.mime,
      width: header.width,
      height: header.height,
      byteLength: bytes.byteLength,
      blob,
      createdAt: now,
    }

    return {
      ok: true,
      assetId: imageMeta.id,
      storedAsset,
      file,
      imageMeta,
    }
  } catch {
    return {
      ok: false,
      assetId: imageMeta.id,
      publicUrl: imageMeta.publicUrl,
      fileName: imageMeta.fileName,
      label: imageMeta.label,
      displayName,
      reason: "http-error",
    }
  }
}

/**
 * 构建指定关卡对应的教学对照卡片视图模型：
 * - 第 1 关：turn-event（[development, turn]）
 * - 第 2 关：turn-evidence（[turn-bright, turn]，带真实构造顺序说明）
 * - 第 3 关：ending-echo（序列 A ["opening", "opening"] 保留 2 个独立槽位绝不去重 vs 序列 B ["opening", "ending"]）
 * - 第 4 关：read-all（["opening", "development", "turn", "ending"] 四格连读，配合短句先藏后显）
 */
export function getLesson4StepComparisons(
  bundle: GuanDengLesson4SampleBundle,
  stepId: Module2Lesson4StepId,
): Lesson4ComparisonCardViewModel[] {
  const matched = bundle.demo.comparisons.filter(item => item.gate === stepId)

  const sentenceByAsset: Partial<Record<GuanDengLesson4AssetId, string>> = {
    opening: LESSON4_FRONT_SENTENCES.opening,
    development: LESSON4_FRONT_SENTENCES.development,
    turn: bundle.demo.panels.turn.sentence,
    ending: bundle.demo.panels.ending.sentence,
  }

  return matched.map((comp) => {
    const collectProvenance = (assetIds: readonly GuanDengLesson4AssetId[]) => {
      const seen = new Set<GuanDengLesson4AssetId>()
      const out: Lesson4ComparisonCardViewModel["provenanceRecords"] = []
      for (const assetId of assetIds) {
        if (seen.has(assetId)) continue
        seen.add(assetId)
        const meta = bundle.imagesById[assetId]
        const rec = bundle.production.recordsByAsset[assetId]
        out.push({
          assetId,
          label: meta.label,
          fileName: meta.fileName,
          promptDisplay: rec.actualProductionPrompt ?? `（${LESSON4_PRODUCTION_PROMPT_MISSING_LABEL}）`,
          inputsStatus: rec.inputsStatus,
          inputsDisplayLabel: rec.inputsDisplayLabel,
          recordedInputs: rec.recordedProductionInputs,
          note: rec.note,
          source: rec.source,
        })
      }
      return out
    }

    if (comp.id === "turn-event") {
      const group = comp.groups[0] ?? ["development", "turn"]
      const leftId = group[0] ?? "development"
      const rightId = group[1] ?? "turn"
      const leftMeta = bundle.imagesById[leftId]
      const rightMeta = bundle.imagesById[rightId]
      return {
        id: comp.id,
        stepId,
        badgeLabel: "教师课堂对照 · 转折动作",
        title: "先问后析：从“承”到“转”，哪个新动作改变了故事走向？",
        layout: "pair",
        question: comp.question,
        thinkingHint: "先对比两幅图里林禾的姿态、时间光影和视线落点，再总结“转”为什么不是重复“承”。",
        evidencePoints: [
          comp.evidence,
          "“转”要把改变主意的关键动作或现场发现画进同一个瞬间，而不是只换一句旁白。",
        ],
        constructionOrderNote: null,
        pairSlots: [
          {
            slotKey: `${comp.id}-slot-0`,
            slotLabel: "前格 · 第 2 格“承”",
            image: leftMeta,
            resolvedUrl: resolveLesson4PublicAssetUrl(leftMeta.publicUrl),
          },
          {
            slotKey: `${comp.id}-slot-1`,
            slotLabel: "本格 · 第 3 格“转”",
            image: rightMeta,
            resolvedUrl: resolveLesson4PublicAssetUrl(rightMeta.publicUrl),
          },
        ],
        sequences: null,
        fourSlots: null,
        provenanceRecords: collectProvenance([leftId, rightId]),
      }
    }

    if (comp.id === "turn-evidence") {
      const group = comp.groups[0] ?? ["turn-bright", "turn"]
      const leftId = group[0] ?? "turn-bright"
      const rightId = group[1] ?? "turn"
      const leftMeta = bundle.imagesById[leftId]
      const rightMeta = bundle.imagesById[rightId]
      return {
        id: comp.id,
        stepId,
        badgeLabel: "教师课堂对照 · 转折画面依据",
        title: "先问后析：同样画了林禾蹲下，哪张把“为什么改主意”画进了画面？",
        layout: "pair",
        question: comp.question,
        thinkingHint: "提示：盯着路灯亮没亮、最下面一级台阶边沿在不在自行车阴影里。",
        evidencePoints: [
          comp.evidence,
          "示例 A 把台阶照得通明，读者看不出陈叔叔说的安全隐患；示例 B 让亮着的路灯与藏在车影里的台阶同框，画面自己给出了转折依据。",
        ],
        constructionOrderNote: LESSON4_TURN_CONSTRUCTION_ORDER_NOTE,
        pairSlots: [
          {
            slotKey: `${comp.id}-slot-0`,
            slotLabel: "示例 A",
            image: leftMeta,
            resolvedUrl: resolveLesson4PublicAssetUrl(leftMeta.publicUrl),
          },
          {
            slotKey: `${comp.id}-slot-1`,
            slotLabel: "示例 B",
            image: rightMeta,
            resolvedUrl: resolveLesson4PublicAssetUrl(rightMeta.publicUrl),
          },
        ],
        sequences: null,
        fourSlots: null,
        provenanceRecords: collectProvenance([leftId, rightId]),
      }
    }

    if (comp.id === "ending-echo") {
      const rawSeqA = comp.groups[0] ?? ["opening", "opening"]
      const rawSeqB = comp.groups[1] ?? ["opening", "ending"]

      // 严禁按图片 ID 去重合并：按索引逐格生成独立 slotKey，确保 ["opening", "opening"] 渲染 2 个独立画框槽位！
      const buildTwoSlotSequence = (
        seqIndex: number,
        seqTitle: string,
        seqSubtitle: string,
        groupAssets: readonly GuanDengLesson4AssetId[],
      ): Lesson4ComparisonSequenceGroup => {
        const slots: Lesson4ComparisonSlotItem[] = groupAssets.map((assetId, idx) => {
          const meta = bundle.imagesById[assetId]
          const slotLabel = idx === 0
            ? "开头 · 第 1 格“起”"
            : (seqIndex === 0 ? "结尾假设 · 原样重复开头" : "结尾 · 第 4 格“合”")
          return {
            slotKey: `${comp.id}-seq-${seqIndex}-slot-${idx}`,
            slotLabel,
            image: meta,
            resolvedUrl: resolveLesson4PublicAssetUrl(meta.publicUrl),
          }
        })
        return {
          sequenceKey: `${comp.id}-seq-${seqIndex}`,
          sequenceTitle: seqTitle,
          sequenceSubtitle: seqSubtitle,
          slots,
        }
      }

      const seqA = buildTwoSlotSequence(
        0,
        "A 组对照（首尾两格并排）",
        "课堂假设：把第 1 格原样再贴一次当结尾",
        rawSeqA,
      )
      const seqB = buildTwoSlotSequence(
        1,
        "B 组对照（首尾两格并排）",
        "回到同一间卧室，画出可见的收束变化",
        rawSeqB,
      )

      return {
        id: comp.id,
        stepId,
        badgeLabel: "教师课堂对照 · 首尾呼应与变化",
        title: "先问后析：同样回到开头的卧室，怎样才算“有呼应又有变化”的结尾？",
        layout: "two-sequences",
        question: comp.question,
        thinkingHint: "先对比 A 组和 B 组的首尾两格：哪些熟悉元素保留了呼应，哪些光影或动作发生了变化？",
        evidencePoints: [
          comp.evidence,
          "“合”不是把“起”原封不动重画一遍（A 组），而是保留同一空间/线索形成呼应，同时画出困扰缓解后的动作与光影变化（B 组）。",
        ],
        constructionOrderNote: null,
        pairSlots: null,
        sequences: [seqA, seqB],
        fourSlots: null,
        provenanceRecords: collectProvenance([...rawSeqA, ...rawSeqB]),
      }
    }

    // read-all（第 4 关四格连读对照）
    const group = comp.groups[0] ?? ["opening", "development", "turn", "ending"]
    const fourLabels = ["第 1 格 · 起", "第 2 格 · 承", "第 3 格 · 转", "第 4 格 · 合"] as const
    const fourSlots: Lesson4ComparisonSlotItem[] = group.map((assetId, idx) => {
      const meta = bundle.imagesById[assetId]
      return {
        slotKey: `${comp.id}-slot-${idx}`,
        slotLabel: fourLabels[idx] ?? `第 ${idx + 1} 格`,
        image: meta,
        resolvedUrl: resolveLesson4PublicAssetUrl(meta.publicUrl),
        caption: sentenceByAsset[assetId],
      }
    })

    return {
      id: comp.id,
      stepId,
      badgeLabel: "教师课堂对照 · 四格连读示范",
      title: "先问后析：先藏起分镜短句只看四格画，全班能读出哪些变化？",
      layout: "four-sequence",
      question: comp.question,
      thinkingHint: "先请学生不看文字讲出四格发生了什么，再展开四句分镜，讨论哪些信息靠画面就能读懂、哪些留到第 5 课补旁白。",
      evidencePoints: [
        comp.evidence,
        "Check 1 的重点不是挑小瑕疵重画全部，而是确认四格连起来已经能读出“起 → 承 → 转 → 合”的主线变化，并记下第 5 课可用简短文字补足的一处信息。",
      ],
      constructionOrderNote: null,
      pairSlots: null,
      sequences: null,
      fourSlots,
      provenanceRecords: collectProvenance(group),
    }
  })
}

/**
 * 构建仅驻留教师内存态的《关灯这件事》完整课时 4 演示档案（schemaVersion: 4）：
 * - 角色参考图 1 版 + 第 1 格“起” 1 版 + 第 2 格“承” 1 版；
 * - 第 3 格“转”预置 2 版（v1 `turn-bright` 问题对照图 + v2 `turn` 当前选定正式图），预填第 4 关多版对比说明；
 * - 第 4 格“合”预置 1 版（v1 `ending` 当前选定正式图），在第 4 关示范单版免对比（绝不把“起”重复图塞入合的候选列表）；
 * - `isTeachingSample = true`，学生身份为空，`lesson4.completed = false`（`check1.confirmedAt = null`）。
 */
export function buildLesson4CompleteTeacherDemoPortfolio(
  bundle: GuanDengLesson4SampleBundle,
  coreAssets: Record<GuanDengLesson4AssetId, Module2StoredAsset>,
  now: string,
): Module2Portfolio {
  const sourceSnapshot: SourceSnapshot = {
    id: LESSON4_TEACHER_SAMPLE_SOURCE_ID,
    studentConfirmedAt: now,
    origin: "manual",
    filename: "guan-deng-lesson4-story.json",
    sourceFileSha256: null,
    importedAt: now,
    sourceConfirmedAt: now,
    student: createEmptyStudentIdentity(),
    storyTitle: bundle.story.title,
    parts: {
      opening: bundle.story.parts.opening,
      development: bundle.story.parts.development,
      turn: bundle.story.parts.turn,
      ending: bundle.story.parts.ending,
    },
    isTeachingSample: true,
    importNote: `${bundle.story.notice} ${bundle.manifest.notice}`,
  }

  const charAsset = coreAssets.character
  const openingAsset = coreAssets.opening
  const devAsset = coreAssets.development
  const turnBrightAsset = coreAssets["turn-bright"]
  const turnAsset = coreAssets.turn
  const endingAsset = coreAssets.ending

  const charRec = bundle.production.recordsByAsset.character
  const openingRec = bundle.production.recordsByAsset.opening
  const devRec = bundle.production.recordsByAsset.development
  const turnBrightRec = bundle.production.recordsByAsset["turn-bright"]
  const turnRec = bundle.production.recordsByAsset.turn
  const endingRec = bundle.production.recordsByAsset.ending

  const storyboardFrames = {
    opening: LESSON4_FRONT_SENTENCES.opening,
    development: LESSON4_FRONT_SENTENCES.development,
    turn: bundle.demo.panels.turn.sentence,
    ending: bundle.demo.panels.ending.sentence,
  }

  const palette = bundle.demo.settings.palette
  const paletteHexes = palette.map(item => item.hex)

  const settingsSnapshot = {
    characterLabel: bundle.demo.settings.character,
    traits: [...bundle.demo.settings.traits],
    visualWords: [...bundle.demo.settings.visualWords],
    paletteHexes,
    referenceStyleId: null,
    supportingNote: "楼门口三级水泥台阶、停在旁边的自行车、二楼卧室窗帘与窗边枕头",
  }

  const charRefVersion: ImageVersion = {
    id: LESSON4_TEACHER_SAMPLE_VERSION_IDS.charRef,
    slot: "character-reference",
    sourceSnapshotId: sourceSnapshot.id,
    mainAssetId: charAsset.assetId,
    originalAssetId: charAsset.assetId,
    prompt: charRec.actualProductionPrompt ?? "",
    referenceAssetIds: [],
    createdAt: now,
    toolLabel: "教师讲解样例预置",
    note: charRec.note,
    recordOrigin: "legacy-v1",
    lesson2Context: null,
    lesson3Context: null,
    promptConfirmedAt: null,
    lesson4Context: null,
    lesson5Context: null,
  }

  const openingVersion: ImageVersion = {
    id: LESSON4_TEACHER_SAMPLE_VERSION_IDS.opening,
    slot: "opening",
    sourceSnapshotId: sourceSnapshot.id,
    mainAssetId: openingAsset.assetId,
    originalAssetId: openingAsset.assetId,
    prompt: openingRec.actualProductionPrompt ?? "",
    referenceAssetIds: [],
    createdAt: now,
    toolLabel: "教师讲解样例预置（production.json）",
    note: openingRec.note,
    recordOrigin: "legacy-v1",
    lesson2Context: null,
    lesson3Context: null,
    promptConfirmedAt: null,
    lesson4Context: null,
    lesson5Context: null,
  }

  const developmentVersion: ImageVersion = {
    id: LESSON4_TEACHER_SAMPLE_VERSION_IDS.development,
    slot: "development",
    sourceSnapshotId: sourceSnapshot.id,
    mainAssetId: devAsset.assetId,
    originalAssetId: devAsset.assetId,
    prompt: devRec.actualProductionPrompt ?? "",
    referenceAssetIds: [],
    createdAt: now,
    toolLabel: "教师讲解样例预置（production.json）",
    note: devRec.note,
    recordOrigin: "legacy-v1",
    lesson2Context: null,
    lesson3Context: null,
    promptConfirmedAt: null,
    lesson4Context: null,
    lesson5Context: null,
  }

  // 第 3 格“转”版本 v1：台阶被照得太亮的问题对照图（排在 v1 供课堂先看问题）
  const turnBrightVersion: ImageVersion = {
    id: LESSON4_TEACHER_SAMPLE_VERSION_IDS.turnBright,
    slot: "turn",
    sourceSnapshotId: sourceSnapshot.id,
    mainAssetId: turnBrightAsset.assetId,
    originalAssetId: turnBrightAsset.assetId,
    prompt: turnBrightRec.actualProductionPrompt ?? "",
    referenceAssetIds: [],
    createdAt: now,
    toolLabel: "教师讲解对照图（正式转图之后的台阶太亮版）",
    note: turnBrightRec.note,
    recordOrigin: "legacy-v1",
    lesson2Context: null,
    lesson3Context: null,
    promptConfirmedAt: null,
    lesson4Context: null,
    lesson5Context: null,
  }

  // 第 3 格“转”版本 v2：正式转图（当前选定）
  const turnVersion: ImageVersion = {
    id: LESSON4_TEACHER_SAMPLE_VERSION_IDS.turn,
    slot: "turn",
    sourceSnapshotId: sourceSnapshot.id,
    mainAssetId: turnAsset.assetId,
    originalAssetId: turnAsset.assetId,
    prompt: turnRec.actualProductionPrompt ?? "",
    referenceAssetIds: [],
    createdAt: now,
    toolLabel: "教师讲解样例预置（production.json）",
    note: turnRec.note,
    recordOrigin: "legacy-v1",
    lesson2Context: null,
    lesson3Context: null,
    promptConfirmedAt: null,
    lesson4Context: null,
    lesson5Context: null,
  }

  // 第 4 格“合”唯一正式版本 v1（当前选定，示范单版免对比）
  const endingVersion: ImageVersion = {
    id: LESSON4_TEACHER_SAMPLE_VERSION_IDS.ending,
    slot: "ending",
    sourceSnapshotId: sourceSnapshot.id,
    mainAssetId: endingAsset.assetId,
    originalAssetId: endingAsset.assetId,
    prompt: endingRec.actualProductionPrompt ?? "",
    referenceAssetIds: [],
    createdAt: now,
    toolLabel: "教师讲解样例预置（production.json）",
    note: endingRec.note,
    recordOrigin: "legacy-v1",
    lesson2Context: null,
    lesson3Context: null,
    promptConfirmedAt: null,
    lesson4Context: null,
    lesson5Context: null,
  }

  const assetIds = Array.from(
    new Set([
      charAsset.assetId,
      openingAsset.assetId,
      devAsset.assetId,
      turnBrightAsset.assetId,
      turnAsset.assetId,
      endingAsset.assetId,
    ]),
  )

  const readableAssetIds = new Set(assetIds)

  const lesson3PromptReviews: Record<string, Lesson3VersionPromptReview> = {
    [openingVersion.id]: {
      status: "confirmed-existing",
      originalPromptSnapshot: openingVersion.prompt,
      actualPromptText: openingVersion.prompt,
      reviewedAt: now,
      note: `教师样例真实制作记录（${openingRec.inputsDisplayLabel}）`,
    },
    [developmentVersion.id]: {
      status: "confirmed-existing",
      originalPromptSnapshot: developmentVersion.prompt,
      actualPromptText: developmentVersion.prompt,
      reviewedAt: now,
      note: `教师样例真实制作记录（${devRec.inputsDisplayLabel}）`,
    },
  }

  const lesson4PromptReviews: Record<string, Lesson3VersionPromptReview> = {
    [turnBrightVersion.id]: {
      status: "confirmed-existing",
      originalPromptSnapshot: turnBrightVersion.prompt,
      actualPromptText: turnBrightVersion.prompt,
      reviewedAt: now,
      note: `教师对照制作记录（${turnBrightRec.inputsDisplayLabel}；先完成正式转图 turn-clear，再只改台阶照明）`,
    },
    [turnVersion.id]: {
      status: "confirmed-existing",
      originalPromptSnapshot: turnVersion.prompt,
      actualPromptText: turnVersion.prompt,
      reviewedAt: now,
      note: `教师样例真实制作记录（${turnRec.inputsDisplayLabel}）`,
    },
    [endingVersion.id]: {
      status: "confirmed-existing",
      originalPromptSnapshot: endingVersion.prompt,
      actualPromptText: endingVersion.prompt,
      reviewedAt: now,
      note: `教师样例真实制作记录（${endingRec.inputsDisplayLabel}）`,
    },
  }

  const openingDesc = "夜间卧室，林禾站在窗边把窗帘往墙边拉紧，床头灯已关，但窗外新路灯的一道亮白光仍照在枕头上。"
  const developmentDesc = "第二天下午住宅楼门口，陈叔叔扶着自行车指向阴影里的最下一级台阶，林禾放低手机认真倾听。"
  const referenceSnapshot = {
    versionId: charRefVersion.id,
    mainAssetId: charAsset.assetId,
  }

  const turnPanelReview: Lesson4PanelReview = {
    versionId: turnVersion.id,
    reviewedAt: now,
    semanticSnapshot: {
      sourceSnapshotId: sourceSnapshot.id,
      sceneSentence: storyboardFrames.turn,
      sceneDescription: bundle.demo.panels.turn.scene,
      settingsSnapshot,
      referenceVersionId: charRefVersion.id,
      turnVersionId: null,
    },
  }

  const endingPanelReview: Lesson4PanelReview = {
    versionId: endingVersion.id,
    reviewedAt: now,
    semanticSnapshot: {
      sourceSnapshotId: sourceSnapshot.id,
      sceneSentence: storyboardFrames.ending,
      sceneDescription: bundle.demo.panels.ending.scene,
      settingsSnapshot,
      referenceVersionId: charRefVersion.id,
      turnVersionId: turnVersion.id,
    },
  }

  const basePortfolio: Module2Portfolio = {
    schemaVersion: MODULE2_SCHEMA_VERSION,
    id: LESSON4_TEACHER_SAMPLE_PORTFOLIO_ID,
    moduleId: MODULE2_MODULE_ID,
    revision: 1,
    createdAt: now,
    updatedAt: now,
    student: createEmptyStudentIdentity(),
    sourceSnapshot,
    sourceImportDraft: null,
    sourceHistory: [],
    lesson1: {
      contentVersion: 1,
      step: 4,
      step1Completed: false,
      step2Completed: false,
      step3Completed: false,
      step4Completed: false,
      completed: false,
      completedAt: null,
      sampleObservation: "",
      sampleViewed: true,
      reviewNeeded: { storyboard: false, visualDirection: false },
    },
    lesson2: {
      contentVersion: 1,
      startedAt: now,
      step: 4,
      completed: false,
      completedAt: null,
      initialVisualDirection: {
        words: [...bundle.demo.settings.visualWords],
        reason: "清晰线条让楼道台阶和窗框结构一目了然，明暗对比能直观呈现路灯光斑与阴影的变化。",
        referenceStyleId: null,
        confirmedAt: now,
      },
      context: {
        sourceSnapshotId: sourceSnapshot.id,
        storyboardSnapshot: storyboardFrames,
      },
      character: {
        label: bundle.demo.settings.character,
        traits: [...bundle.demo.settings.traits],
        supportingNote: settingsSnapshot.supportingNote,
        confirmedAt: now,
      },
      appearance: {
        words: [...bundle.demo.settings.visualWords],
        palette: palette.map(item => ({ ...item })),
        reason: "夜蓝表现深夜底色，亮白表现路灯漏光，阴影灰表现车影下的台阶暗部。",
        referenceStyleId: null,
        confirmedAt: now,
      },
      palettePromptCopiedAt: now,
      promptDraft: "",
      referenceReview: {
        versionId: charRefVersion.id,
        settingsSnapshot,
        sourceSnapshotId: sourceSnapshot.id,
        storyboardSnapshot: storyboardFrames,
        featuresVisible: true,
        noObviousConflict: true,
        reusableForLaterFrames: true,
        choiceReason: "短黑发、深蓝拉链外套和浅色圆领内搭特征清晰，适合四格连续复用。",
        confirmedAt: now,
      },
      sharedConfirmation: {
        confirmedAt: now,
        sourceSnapshotId: sourceSnapshot.id,
        storyboardSnapshot: storyboardFrames,
        settingsSnapshot,
        selectedVersionId: charRefVersion.id,
      },
      reviewNeeded: { source: false, storyboard: false, reference: false },
    },
    lesson3: {
      contentVersion: 1,
      startedAt: now,
      step: 4,
      completed: false,
      completedAt: null,
      workingNarrative: null,
      workingSharedSettings: null,
      workingReferenceVersionId: charRefVersion.id,
      contextConfirmation: {
        sourceSnapshotId: sourceSnapshot.id,
        storyTitle: bundle.story.title,
        sentences: {
          opening: storyboardFrames.opening,
          development: storyboardFrames.development,
        },
        settingsSnapshot,
        referenceSnapshot,
        confirmedAt: now,
      },
      panels: {
        opening: {
          sceneDescription: openingDesc,
          promptDraft: "",
          promptDraftBasis: null,
          descriptionConfirmedAt: now,
          descriptionConfirmedValue: openingDesc,
        },
        development: {
          sceneDescription: developmentDesc,
          promptDraft: "",
          promptDraftBasis: null,
          descriptionConfirmedAt: now,
          descriptionConfirmedValue: developmentDesc,
        },
      },
      panelReviews: {
        opening: {
          versionId: openingVersion.id,
          reviewedAt: now,
          semanticSnapshot: {
            sourceSnapshotId: sourceSnapshot.id,
            sceneSentence: storyboardFrames.opening,
            sceneDescription: openingDesc,
            settingsSnapshot,
            referenceSnapshot,
          },
        },
        development: {
          versionId: developmentVersion.id,
          reviewedAt: now,
          semanticSnapshot: {
            sourceSnapshotId: sourceSnapshot.id,
            sceneSentence: storyboardFrames.development,
            sceneDescription: developmentDesc,
            settingsSnapshot,
            referenceSnapshot,
          },
        },
      },
      versionPromptReviews: lesson3PromptReviews,
      connectionReview: {
        text: "第 1 格画出深夜漏光困扰，第 2 格转到第二天下午楼门口听陈叔叔指出台阶阴影，人物服装与门厅线索连贯。",
        confirmedAt: null,
        selectedPair: null,
        descriptionSnapshot: null,
        contextSnapshot: null,
        versionChoiceReviews: {
          opening: null,
          development: null,
        },
      },
      reviewNeeded: {
        source: false,
        storyboard: false,
        sharedSettings: false,
        openingPanel: false,
        developmentPanel: false,
        connection: false,
      },
    },
    lesson4: {
      contentVersion: 1,
      startedAt: now,
      step: 1,
      completed: false,
      completedAt: null,
      boundSourceSnapshotId: sourceSnapshot.id,
      workingNarrative: null,
      workingSharedSettings: null,
      workingReferenceVersionId: charRefVersion.id,
      contextConfirmation: null,
      panels: {
        turn: {
          sceneDescription: bundle.demo.panels.turn.scene,
          promptDraft: bundle.demo.panels.turn.template,
          promptDraftBasis: {
            sceneSentence: storyboardFrames.turn,
            sceneDescription: bundle.demo.panels.turn.scene,
            settingsSnapshot,
          },
          descriptionConfirmedAt: now,
          descriptionConfirmedValue: bundle.demo.panels.turn.scene,
          pendingGenerationRound: null,
        },
        ending: {
          sceneDescription: bundle.demo.panels.ending.scene,
          promptDraft: bundle.demo.panels.ending.template,
          promptDraftBasis: {
            sceneSentence: storyboardFrames.ending,
            sceneDescription: bundle.demo.panels.ending.scene,
            settingsSnapshot,
          },
          descriptionConfirmedAt: now,
          descriptionConfirmedValue: bundle.demo.panels.ending.scene,
          pendingGenerationRound: null,
        },
      },
      panelReviews: {
        turn: turnPanelReview,
        ending: endingPanelReview,
      },
      versionPromptReviews: lesson4PromptReviews,
      check1: {
        text: bundle.demo.check1Example,
        confirmedAt: null,
        selectedPanels: null,
        versionChoiceReviews: {
          turn: {
            comparisonVersionId: turnBrightVersion.id,
            selectedVersionId: turnVersion.id,
            adjustmentSummary: "对照版（v1 turn-bright）把左下三级台阶照亮；选定版（v2 turn-clear）保留冷白路灯，同时让自行车影子遮住最下一级边沿。",
            choiceReason: "只有让亮着的路灯和藏在阴影里的最下一级台阶同时入画，读者才能看懂林禾为什么蹲下后改变了单纯调暗路灯的主意。",
            updatedAt: now,
          },
          ending: null,
        },
      },
      reviewNeeded: {
        source: false,
        priorPanels: false,
        storyboard: false,
        sharedSettings: false,
        turnPanel: false,
        endingPanel: false,
        check1: false,
      },
    },
    storyboard: {
      sourceSnapshotId: sourceSnapshot.id,
      frames: {
        opening: { sceneSentence: storyboardFrames.opening },
        development: { sceneSentence: storyboardFrames.development },
        turn: { sceneSentence: storyboardFrames.turn },
        ending: { sceneSentence: storyboardFrames.ending },
      },
      confirmedAt: now,
    },
    visualDirection: {
      words: [...bundle.demo.settings.visualWords],
      reason: "清晰线条适合交代台阶与窗边结构，明暗对比能清楚呈现路灯光斑与阴影的变化。",
      referenceStyleId: null,
      confirmedAt: now,
    },
    lesson5: null,
    lesson6: null,
    assetIds,
    imageVersions: [
      charRefVersion,
      openingVersion,
      developmentVersion,
      turnBrightVersion,
      turnVersion,
      endingVersion,
    ],
    selectedVersions: {
      "character-reference": charRefVersion.id,
      opening: openingVersion.id,
      development: developmentVersion.id,
      turn: turnVersion.id,
      ending: endingVersion.id,
    },
    iterations: [],
  }

  const gateOptions = {
    readableAssetIds,
    readabilityVerified: true,
  }
  const contextSnap = snapshotModule2Lesson4Context(basePortfolio, gateOptions)
  if (!contextSnap || !basePortfolio.lesson4) {
    throw new Error("构建课时 4 教师演示档案失败：上下文快照不完整。")
  }

  const withContext: Module2Portfolio = {
    ...basePortfolio,
    lesson4: {
      ...basePortfolio.lesson4,
      contextConfirmation: {
        ...contextSnap,
        confirmedAt: now,
      },
    },
  }

  const turnRound = buildModule2Lesson4GenerationRound(
    withContext,
    "turn",
    now,
    gateOptions,
    "m2r4-teacher-demo-turn",
  )
  const endingRound = buildModule2Lesson4GenerationRound(
    withContext,
    "ending",
    now,
    gateOptions,
    "m2r4-teacher-demo-ending",
  )

  const assembled: Module2Portfolio = {
    ...withContext,
    lesson4: {
      ...withContext.lesson4!,
      panels: {
        turn: {
          ...withContext.lesson4!.panels.turn,
          pendingGenerationRound: turnRound,
        },
        ending: {
          ...withContext.lesson4!.panels.ending,
          pendingGenerationRound: endingRound,
        },
      },
    },
  }

  const validated = readModule2Portfolio(assembled)
  if (!validated.ok) {
    throw new Error(`课时 4 教师演示档案未通过 v4 数据契约自检：${validated.errors.join("；")}`)
  }

  return validated.value
}

/**
 * 一键准备完整《关灯这件事》课时 4 教师内存样例：
 * 一次性抓取并严格校验全部 6 张核心 `.jpg` 资产（含 SHA-256 与尺寸校验）；任一缺失或篡改时立即报错阻断，不写入残缺状态。
 */
export async function prepareLesson4CompleteTeacherDemoSample(options?: {
  baseUrl?: string
  fetchImpl?: typeof fetch
  now?: string
  cachedBundle?: GuanDengLesson4SampleBundle | null
}): Promise<PrepareLesson4TeacherDemoResult> {
  const now = options?.now ?? new Date().toISOString()
  let bundle = options?.cachedBundle ?? null
  if (!bundle) {
    const loaded = await loadGuanDengLesson4SampleBundle({
      baseUrl: options?.baseUrl,
      fetchImpl: options?.fetchImpl,
    })
    if (!loaded.ok) {
      return loaded
    }
    bundle = loaded.bundle
  }

  const fetchedList = await Promise.all(
    GUAN_DENG_LESSON4_CORE_IMAGE_IDS.map(id =>
      fetchLesson4TeacherImageAsset(bundle.imagesById[id], now, {
        fetchImpl: options?.fetchImpl,
      }),
    ),
  )

  const missingAssets: string[] = []
  const coreAssets = {} as Record<GuanDengLesson4AssetId, Module2StoredAsset>
  for (const item of fetchedList) {
    if (!item.ok) {
      missingAssets.push(item.displayName)
    } else {
      coreAssets[item.assetId] = item.storedAsset
    }
  }

  if (missingAssets.length > 0) {
    return {
      ok: false,
      message: `无法载入完整课时 4 教学样例，缺少或校验未通过的教学图片：${missingAssets.join("、")}。`,
      missingAssets,
    }
  }

  const assets = GUAN_DENG_LESSON4_CORE_IMAGE_IDS.map(id => coreAssets[id])
  const portfolio = buildLesson4CompleteTeacherDemoPortfolio(bundle, coreAssets, now)
  const readableAssetIds = new Set(assets.map(item => item.assetId))

  return {
    ok: true,
    bundle,
    portfolio,
    assets,
    readableAssetIds,
  }
}

export function getLesson4TeacherUploadDemoVariants(
  slot: Lesson4PanelSlot,
): readonly Lesson4TeacherUploadDemoVariant[] {
  if (slot === "turn") {
    return [
      {
        variantId: "turn",
        assetId: "turn",
        buttonLabel: "载入正式“转”（turn-clear.jpg）",
        shortBadge: "附图：承、林禾参考",
      },
      {
        variantId: "turn-bright",
        assetId: "turn-bright",
        buttonLabel: "载入对照图“台阶太亮”（turn-bright.jpg）",
        shortBadge: "底图：turn-clear.png",
      },
    ] as const
  }
  return [
    {
      variantId: "ending",
      assetId: "ending",
      buttonLabel: "载入正式“合”（ending-clear.jpg）",
      shortBadge: "附图：起、林禾参考",
    },
  ] as const
}

/**
 * 为第 2 / 3 关子步骤 3「添加图片并核对」准备真实预置 `.jpg` 文件与 `production.json` 留存记录演示载荷。
 */
export async function prepareLesson4TeacherUploadDemoPayload(
  slot: Lesson4PanelSlot,
  options?: {
    variantId?: "turn-bright" | "turn" | "ending"
    baseUrl?: string
    fetchImpl?: typeof fetch
    now?: string
    cachedBundle?: GuanDengLesson4SampleBundle | null
  },
): Promise<PrepareLesson4TeacherUploadDemoResult> {
  const now = options?.now ?? new Date().toISOString()
  let bundle = options?.cachedBundle ?? null
  if (!bundle) {
    const loaded = await loadGuanDengLesson4SampleBundle({
      baseUrl: options?.baseUrl,
      fetchImpl: options?.fetchImpl,
    })
    if (!loaded.ok) return loaded
    bundle = loaded.bundle
  }

  const targetAssetId: "turn-bright" | "turn" | "ending" = slot === "ending"
    ? "ending"
    : (options?.variantId === "turn-bright" ? "turn-bright" : "turn")

  const imageMeta = bundle.imagesById[targetAssetId]
  const productionRecord = bundle.production.recordsByAsset[targetAssetId]

  const fetched = await fetchLesson4TeacherImageAsset(imageMeta, now, {
    fetchImpl: options?.fetchImpl,
  })
  if (!fetched.ok) {
    return {
      ok: false,
      message: `无法读取教师演示图片：${fetched.displayName}。`,
      missingAssets: [fetched.displayName],
    }
  }

  const actualProductionPrompt = productionRecord.actualProductionPrompt ?? ""

  let historicalReferenceDisclosure: string
  let classroomDrillWarningWhenSourcesChecked: string
  if (targetAssetId === "ending") {
    historicalReferenceDisclosure =
      "这张合图的制作附图已经留存：opening-clear.webp（同一间卧室）和 linhe-reference.webp（林禾）。若在讲台改勾参考来源，只算课堂演练，不改这条记录。"
    classroomDrillWarningWhenSourcesChecked =
      `${LESSON4_CLASSROOM_DRILL_ENDING_LABEL}：历史附图是 opening-clear.webp 与 linhe-reference.webp。当前勾选只留在教师内存中，不写入学生档案。`
  } else if (targetAssetId === "turn") {
    historicalReferenceDisclosure =
      "这张转图的制作附图已经留存：development-clear.webp（承）和 linhe-reference.webp（林禾）。如实核对应按这两张理解；改勾别的来源只算课堂演练。"
    classroomDrillWarningWhenSourcesChecked =
      `${LESSON4_CLASSROOM_DRILL_TURN_LABEL}：历史附图是 development-clear.webp 与 linhe-reference.webp。当前勾选只留在教师内存中。`
  } else {
    historicalReferenceDisclosure = LESSON4_TURN_CONSTRUCTION_ORDER_NOTE
    classroomDrillWarningWhenSourcesChecked =
      `${LESSON4_CLASSROOM_DRILL_TURN_BRIGHT_LABEL}：历史制作输入是 turn-clear.png。当前勾选只作课堂操作演练。`
  }

  return {
    ok: true,
    payload: {
      slot,
      variantId: targetAssetId,
      assetId: targetAssetId,
      file: fetched.file,
      storedAsset: fetched.storedAsset,
      imageMeta,
      productionRecord,
      actualProductionPrompt,
      historicalReferenceDisclosure,
      honestAttachedNoneRecommended: false,
      classroomDrillWarningWhenSourcesChecked,
      note: `教师课堂演练上传（production.json · ${productionRecord.inputsDisplayLabel}）`,
    },
  }
}

/** 判断某个图片版本是否为课时 4 教师样例预置版本（用于诚实披露制作留存状态，不弹学生旧图补核对面板）。 */
export function isLesson4TeacherSamplePreloadedVersion(
  portfolio: Module2Portfolio | null,
  version: ImageVersion,
): boolean {
  if (!portfolio?.sourceSnapshot?.isTeachingSample) return false
  return (
    version.id === LESSON4_TEACHER_SAMPLE_VERSION_IDS.charRef
    || version.id === LESSON4_TEACHER_SAMPLE_VERSION_IDS.opening
    || version.id === LESSON4_TEACHER_SAMPLE_VERSION_IDS.development
    || version.id === LESSON4_TEACHER_SAMPLE_VERSION_IDS.turnBright
    || version.id === LESSON4_TEACHER_SAMPLE_VERSION_IDS.turn
    || version.id === LESSON4_TEACHER_SAMPLE_VERSION_IDS.ending
  )
}

/** 读取教师样例预置版本的真实制作记录。转、台阶太亮、合按 2026-12-03 实投附图展示；角色参考图仍可能是未留存。 */
export function getLesson4TeacherSampleVersionDisclosure(
  versionId: string,
  bundle: GuanDengLesson4SampleBundle | null,
): Lesson4TeacherSampleVersionDisclosure | null {
  let assetId: GuanDengLesson4AssetId | null = null
  if (versionId === LESSON4_TEACHER_SAMPLE_VERSION_IDS.charRef) assetId = "character"
  else if (versionId === LESSON4_TEACHER_SAMPLE_VERSION_IDS.opening) assetId = "opening"
  else if (versionId === LESSON4_TEACHER_SAMPLE_VERSION_IDS.development) assetId = "development"
  else if (versionId === LESSON4_TEACHER_SAMPLE_VERSION_IDS.turnBright) assetId = "turn-bright"
  else if (versionId === LESSON4_TEACHER_SAMPLE_VERSION_IDS.turn) assetId = "turn"
  else if (versionId === LESSON4_TEACHER_SAMPLE_VERSION_IDS.ending) assetId = "ending"

  if (!assetId) return null

  const meta = bundle?.imagesById[assetId] ?? null
  const record = bundle?.production.recordsByAsset[assetId] ?? null

  const defaultFileByAsset: Record<GuanDengLesson4AssetId, string> = {
    character: "linhe-reference.jpg",
    opening: "opening-clear.jpg",
    development: "development-clear.jpg",
    turn: "turn-clear.jpg",
    "turn-bright": "turn-bright.jpg",
    ending: "ending-clear.jpg",
  }

  const defaultInputsByAsset: Record<GuanDengLesson4AssetId, string[] | null> = {
    character: null,
    opening: ["provenance/opening-original-warm.jpg"],
    development: ["provenance/upstream-panel03.jpg"],
    turn: ["development-clear.webp", "linhe-reference.webp"],
    "turn-bright": ["turn-clear.png"],
    ending: ["opening-clear.webp", "linhe-reference.webp"],
  }

  const defaultNotesByAsset: Record<GuanDengLesson4AssetId, string> = {
    character: "沿用课时2人物参考图，原制作提示词及附图清单未留存。",
    opening: "输入是此前暖光卧室版本（provenance/opening-original-warm.jpg）。",
    development: "制作时曾参照教学样例夜间台阶图（provenance/upstream-panel03.jpg），课堂叙事按原文下午组织。",
    turn: "2026-12-03 新画正式转图。附图是承 development-clear.webp 和林禾参考 linhe-reference.webp。",
    "turn-bright": "台阶太亮的对照图。唯一底图是正式转图 turn-clear.png，只改左下三级台阶的照明。",
    ending: "2026-12-03 新画正式合图。附图已留存：起 opening-clear.webp 和林禾参考 linhe-reference.webp。",
  }

  const recordedInputs = record ? record.recordedProductionInputs : defaultInputsByAsset[assetId]
  const { status: inputsStatus, label: inputsDisplayLabel } = describeLesson4ProductionInputsStatus(recordedInputs)

  let referenceBadgeText: string
  if (inputsStatus === "unretained") {
    referenceBadgeText = LESSON4_PRODUCTION_INPUTS_MISSING_LABEL
  } else if (inputsStatus === "confirmed-none") {
    referenceBadgeText = `制作记录：${LESSON4_PRODUCTION_INPUTS_NONE_LABEL}`
  } else if (assetId === "turn-bright") {
    referenceBadgeText = "后置对照：底图 turn-clear.png"
  } else {
    referenceBadgeText = inputsDisplayLabel
  }

  const hasRetainedPrompt = assetId !== "character" && (record ? record.actualProductionPrompt !== null : true)
  const actualPromptDisplay = record
    ? (record.actualProductionPrompt ?? `（${LESSON4_PRODUCTION_PROMPT_MISSING_LABEL}）`)
    : (assetId === "character" ? `（${LESSON4_PRODUCTION_PROMPT_MISSING_LABEL}）` : "（正在读取制作记录…）")

  const constructionOrderNote = assetId === "turn" || assetId === "turn-bright"
    ? LESSON4_TURN_CONSTRUCTION_ORDER_NOTE
    : null

  return {
    versionId,
    manifestAssetId: assetId,
    fileName: meta?.fileName ?? defaultFileByAsset[assetId],
    referenceBadgeText,
    inputsStatus,
    inputsDisplayLabel,
    actualPromptDisplay,
    hasRetainedPrompt,
    recordedInputs,
    historicalNote: record?.note ?? defaultNotesByAsset[assetId],
    constructionOrderNote,
  }
}
