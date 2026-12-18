/**
 * 文件说明：模块 2 课时 3「画出“起”和“承”」教师讲解样例、6 张核心图与 C1—C4 四组对照加载与内存装配模块。
 * 职责：以 `/module-2/samples/guan-deng-lesson3/sample-manifest.json` 为唯一静态清单，读取并严格白名单校验《关灯这件事》原作、课时 3 教学演示配置（`teacher-demo.json`）与真实制作记录（`generation-log.json`）；构建 C1—C4 四组课堂对照视图模型（其中 C3 严格保留 2 + 2 = 4 个独立图位绝不去重，C4 注明下午日光为正式承及细节差异）；在教师讲解模式下将角色参考图（`linhe-reference.png`）、正式“起”（`opening-clear.png`）、正式“承”（`development-clear.png`）校验魔数与 SHA-256 后仅写入教师内存仓库，并严格区分「中文课堂示范模板」与「generation-log.json 实际制作记录」（无留存如实标“制作提示词未留存”，正式承如实标历史参考 `provenance/upstream-panel03.png`）；同时提供教师预置图真实上传演示载荷与缺图/损坏精确报错。绝不写入学生 IndexedDB。
 * 更新触发：当 `guan-deng-lesson3` 静态素材清单结构、6 张核心图校验规则、C1—C4 对照字段映射、教师内存样例装配逻辑或演示上传真实记录口径变化时，需要同步更新本文件与 `lesson3-teacher-sample.regression.test.ts`。
 */

import {
  addModule2ImageVersion,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import { readModule2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import {
  buildModule2Lesson3PromptDraftBasis,
  snapshotModule2Lesson3Context,
  snapshotModule2Lesson3PanelSemantic,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import { syncModule2Lesson3Flags } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import {
  createEmptyStudentIdentity,
  MODULE2_FOUR_PARTS,
  MODULE2_MODULE_ID,
  MODULE2_SCHEMA_VERSION,
  type AssetId,
  type FourPart,
  type ImageVersion,
  type Lesson2PaletteColor,
  type Lesson3PanelSlot,
  type Lesson3VersionPromptReview,
  type Module2Portfolio,
  type Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { readImageHeader, sniffImageMime } from "@/modules/module-2-ai-comic/features/assets/image-sniff"
import { sha256Hex } from "@/modules/module-2-ai-comic/features/assets/sha256"

export const GUAN_DENG_LESSON3_PUBLIC_BASE = "/module-2/samples/guan-deng-lesson3"

export const GUAN_DENG_LESSON3_REQUIRED_JSON_FILES = [
  "sample-manifest.json",
  "source-novel.json",
  "teacher-demo.json",
  "generation-log.json",
] as const

export const GUAN_DENG_LESSON3_CORE_IMAGE_IDS = [
  "character-reference",
  "opening-clear",
  "development-clear",
  "opening-too-close",
  "development-character-drift",
  "development-wrong-time",
] as const

export type GuanDengLesson3CoreImageId = (typeof GUAN_DENG_LESSON3_CORE_IMAGE_IDS)[number]

export const GUAN_DENG_LESSON3_COMPARISON_IDS = ["C1", "C2", "C3", "C4"] as const
export type GuanDengLesson3ComparisonId = (typeof GUAN_DENG_LESSON3_COMPARISON_IDS)[number]

/** 当某张教学素材在 generation-log.json 中未留存原始制作提示词时展示的标准诚实文案。 */
export const LESSON3_PRODUCTION_PROMPT_MISSING_LABEL = "制作提示词未留存"

/** 中文课堂示范模板的统一标识文案，绝不冒充素材生成当时的历史提示词。 */
export const LESSON3_CLASSROOM_PROMPT_TEMPLATE_BADGE = "课堂示范模板"

/** 教师完整讲解样例预置在内存档案中的固定版本 ID，便于视图层准确挂载 generation-log 真实制作记录。 */
export const LESSON3_TEACHER_SAMPLE_VERSION_IDS = {
  characterReference: "m2v-teacher-l3-char-ref",
  opening: "m2v-teacher-l3-opening-clear",
  development: "m2v-teacher-l3-development-clear",
} as const

export const LESSON3_TEACHER_SAMPLE_SOURCE_ID = "m2src-teacher-guan-deng-l3"

/** C4 时间线对照的方法论诚实附注（来自 teacher-assets.md 与验收红线 A19）。 */
export const LESSON3_C4_METHODOLOGY_NOTE =
  "说明：两幅图除昼夜光线外，主人公身上还存在书包肩带等细节差异，并非严格只改变单一变量的对照实验；本组讨论聚焦原作“第二天下午”与“您今晚回来时”的时间线核对——次日下午日光图才是符合本课“承”的正式示例，夜景图仅作时段误置反例。"

const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/
const ASSET_ID_PATTERN = /^sha256:[0-9a-f]{64}$/

/* ---------------- 静态清单与讲解记录类型 ---------------- */

export interface GuanDengLesson3ManifestImage {
  id: string
  file: string
  label: string
  alt: string
  primary: boolean
  mime: "image/png" | "image/jpeg"
  width: number
  height: number
  bytes: number
  sha256: string
}

export interface GuanDengLesson3Manifest {
  schemaVersion: 1
  sampleId: string
  title: string
  sampleType: string
  assetOrigin: string
  publicBase: string
  novelFile: string
  demoFile: string
  generationLogFile: string
  images: GuanDengLesson3ManifestImage[]
}

export interface GuanDengLesson3SourceNovel {
  title: string
  sourceType: string
  notice: string
  parts: Record<FourPart, string>
}

export interface GuanDengLesson3DemoPanel {
  slot: Lesson3PanelSlot
  label: string
  assetId: string
  sceneSentence: string
  sceneDescription: string
  narrativeTask: string
  promptTemplate: string
  promptTemplateStatus: string
}

export type GuanDengLesson3ComparisonLayout = "pair" | "pair-with-reference" | "two-sequences"

export interface GuanDengLesson3ComparisonRaw {
  id: GuanDengLesson3ComparisonId
  title: string
  gate: 1 | 2 | 3 | 4
  alsoAtGate: 1 | 2 | 3 | 4 | null
  optional: boolean
  layout: GuanDengLesson3ComparisonLayout
  referenceAssetId: string | null
  a: string[]
  b: string[]
  question: string
  evidence: string
  teachingPoint: string
  suggestedChange: string
}

export interface GuanDengLesson3TeacherDemoConfig {
  sampleId: string
  kind: string
  adaptationNote: string
  sharedSettings: {
    characterLabel: string
    traits: string[]
    visualWords: string[]
    palette: Lesson2PaletteColor[]
    referenceAssetId: string
    note: string
  }
  panels: Record<Lesson3PanelSlot, GuanDengLesson3DemoPanel>
  connectionReviewExample: string
  optionalCaption: string
  comparisons: GuanDengLesson3ComparisonRaw[]
  originPolicy: string
}

export interface Lesson3TeacherProductionRecord {
  assetId: string
  file: string
  label: string
  /** 来自 generation-log.json 的真实制作提示词；null 代表未留存。 */
  actualPrompt: string | null
  /** 界面直接展示的制作提示词文本：未留存时固定为“制作提示词未留存”。 */
  actualPromptDisplay: string
  hasRetainedPrompt: boolean
  /** 制作该图时实际使用的参考/底图文件列表（如 ["provenance/upstream-panel03.png"]）。 */
  inputs: string[]
  note: string
  curatedUse: string | null
}

export interface Lesson3ComparisonImageSlot {
  /** 唯一图位键（如 C3-A-0、C3-A-1），保证同 assetId 重复出现时绝不去重合并。 */
  slotKey: string
  assetId: string
  file: string
  url: string
  /** 清单中的用途标签（仅用于展开分析区或缺图报错定位，默认问题区不展示以免剧透）。 */
  manifestLabel: string
  alt: string
  width: number
  height: number
  /** 序列对照中的格序号标签（如“第 1 格”“第 2 格”），普通双图对比为 null。 */
  sequenceStepLabel: string | null
  productionRecord: Lesson3TeacherProductionRecord | null
}

export interface Lesson3ComparisonViewModel {
  id: GuanDengLesson3ComparisonId
  title: string
  gate: 1 | 2 | 3 | 4
  alsoAtGate: 1 | 2 | 3 | 4 | null
  optional: boolean
  layout: GuanDengLesson3ComparisonLayout
  /** 默认问题面板使用的中性组名（绝不提前剧透正误）。 */
  neutralLabelA: string
  neutralLabelB: string
  referenceSlot: Lesson3ComparisonImageSlot | null
  /** A 侧独立图位列表（C3 为 2 个图位，其余为 1 个图位）。 */
  slotsA: Lesson3ComparisonImageSlot[]
  /** B 侧独立图位列表（C3 为 2 个图位，其余为 1 个图位）。 */
  slotsB: Lesson3ComparisonImageSlot[]
  question: string
  /** 补充课堂追问提示（与问题同向启发，不透露答案）。 */
  followUpHint: string
  evidence: string
  teachingPoint: string
  suggestedChange: string
  /** 展开分析区的方法论补充说明（如 C4 的细节差异与时间线聚焦说明）。 */
  methodologyNote: string | null
}

export interface GuanDengLesson3SampleBundle {
  publicBase: string
  manifest: GuanDengLesson3Manifest
  novel: GuanDengLesson3SourceNovel
  demo: GuanDengLesson3TeacherDemoConfig
  imagesById: Readonly<Record<string, GuanDengLesson3ManifestImage>>
  productionByAssetId: Readonly<Record<string, Lesson3TeacherProductionRecord>>
  productionByFile: Readonly<Record<string, Lesson3TeacherProductionRecord>>
  comparisons: Lesson3ComparisonViewModel[]
}

export type LoadGuanDengLesson3BundleResult =
  | { ok: true; bundle: GuanDengLesson3SampleBundle }
  | { ok: false; missingAssets: string[]; message: string }

export interface Lesson3SampleLoaderOptions {
  fetchImpl?: typeof fetch
  publicBase?: string
}

/* ---------------- 安全路径与基础解析工具 ---------------- */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function own(source: Record<string, unknown>, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(source, key) ? source[key] : undefined
}

function readNonEmptyString(source: Record<string, unknown>, key: string): string | null {
  const value = own(source, key)
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null
}

/**
 * 校验并规范化静态样例目录内的相对文件路径（支持一级子目录如 `provenance/xxx.png`，严禁路径穿越或外链协议）。
 */
export function sanitizeLesson3SampleRelativePath(rawPath: string | null | undefined): string | null {
  if (typeof rawPath !== "string") return null
  const normalized = rawPath.replace(/\\/g, "/").trim().replace(/^\/+/, "")
  if (!normalized || normalized.includes("://") || normalized.startsWith("data:") || normalized.startsWith("blob:")) {
    return null
  }
  const segments = normalized.split("/")
  if (segments.length > 2) return null
  for (const segment of segments) {
    if (!segment || segment === "." || segment === ".." || segment.includes("..")) {
      return null
    }
  }
  return segments.join("/")
}

/** 构造课时 3 静态教学素材的受控本地请求 URL（严禁远程外链）。 */
export function guanDengLesson3AssetUrl(
  relativeFile: string,
  publicBase: string = GUAN_DENG_LESSON3_PUBLIC_BASE,
): string {
  const safeRel = sanitizeLesson3SampleRelativePath(relativeFile)
  if (!safeRel) {
    throw new Error(`非法的教学素材相对路径：${relativeFile}`)
  }
  const cleanBase = publicBase.replace(/\/+$/, "") || GUAN_DENG_LESSON3_PUBLIC_BASE
  const encodedPath = safeRel
    .split("/")
    .map(part => encodeURIComponent(part))
    .join("/")
  return `${cleanBase}/${encodedPath}`
}

function resolveFetch(customFetch?: typeof fetch): typeof fetch {
  const fn = customFetch ?? globalThis.fetch
  if (typeof fn !== "function") {
    throw new Error("当前环境不支持 fetch，无法读取静态教学素材。")
  }
  return fn
}

/* ---------------- JSON 清单白名单校验 ---------------- */

function parseManifest(raw: unknown): GuanDengLesson3Manifest | null {
  if (!isRecord(raw)) return null
  if (own(raw, "schemaVersion") !== 1) return null
  const sampleId = readNonEmptyString(raw, "sampleId")
  const title = readNonEmptyString(raw, "title")
  const sampleType = readNonEmptyString(raw, "sampleType")
  const assetOrigin = readNonEmptyString(raw, "assetOrigin")
  const publicBaseRaw = readNonEmptyString(raw, "publicBase") ?? GUAN_DENG_LESSON3_PUBLIC_BASE
  const novelFile = sanitizeLesson3SampleRelativePath(readNonEmptyString(raw, "novel"))
  const demoFile = sanitizeLesson3SampleRelativePath(readNonEmptyString(raw, "demo"))
  const generationLogFile = sanitizeLesson3SampleRelativePath(readNonEmptyString(raw, "generationLog"))
  const imagesRaw = own(raw, "images")

  if (!sampleId || !title || !sampleType || !assetOrigin || !novelFile || !demoFile || !generationLogFile) {
    return null
  }
  if (!Array.isArray(imagesRaw) || imagesRaw.length < GUAN_DENG_LESSON3_CORE_IMAGE_IDS.length) {
    return null
  }

  const images: GuanDengLesson3ManifestImage[] = []
  const seenIds = new Set<string>()
  for (const item of imagesRaw) {
    if (!isRecord(item)) return null
    const id = readNonEmptyString(item, "id")
    const file = sanitizeLesson3SampleRelativePath(readNonEmptyString(item, "file"))
    const label = readNonEmptyString(item, "label")
    const alt = readNonEmptyString(item, "alt")
    const primary = own(item, "primary")
    const mime = own(item, "mime")
    const width = own(item, "width")
    const height = own(item, "height")
    const bytes = own(item, "bytes")
    const sha256 = readNonEmptyString(item, "sha256")?.toLowerCase() ?? null

    if (
      !id
      || seenIds.has(id)
      || !file
      || !label
      || !alt
      || typeof primary !== "boolean"
      || (mime !== "image/png" && mime !== "image/jpeg")
      || typeof width !== "number"
      || width < 1
      || typeof height !== "number"
      || height < 1
      || typeof bytes !== "number"
      || bytes < 1
      || !sha256
      || !SHA256_HEX_PATTERN.test(sha256)
    ) {
      return null
    }
    seenIds.add(id)
    images.push({
      id,
      file,
      label,
      alt,
      primary,
      mime,
      width,
      height,
      bytes,
      sha256,
    })
  }

  // 确认 6 张核心图 ID 全部在清单中命中且均为 primary: true
  for (const coreId of GUAN_DENG_LESSON3_CORE_IMAGE_IDS) {
    const matched = images.find(img => img.id === coreId && img.primary)
    if (!matched) return null
  }

  return {
    schemaVersion: 1,
    sampleId,
    title,
    sampleType,
    assetOrigin,
    publicBase: publicBaseRaw.replace(/\/+$/, "") || GUAN_DENG_LESSON3_PUBLIC_BASE,
    novelFile,
    demoFile,
    generationLogFile,
    images,
  }
}

function parseSourceNovel(raw: unknown): GuanDengLesson3SourceNovel | null {
  if (!isRecord(raw)) return null
  const title = readNonEmptyString(raw, "title")
  const sourceType = readNonEmptyString(raw, "sourceType")
  const notice = readNonEmptyString(raw, "notice")
  const partsRaw = own(raw, "parts")
  if (!title || !sourceType || !notice || !Array.isArray(partsRaw)) return null

  const parts = {} as Record<FourPart, string>
  for (const partId of MODULE2_FOUR_PARTS) {
    const found = partsRaw.find(item => isRecord(item) && own(item, "id") === partId)
    if (!isRecord(found)) return null
    const text = readNonEmptyString(found, "text")
    if (!text) return null
    parts[partId] = text
  }

  return {
    title,
    sourceType,
    notice,
    parts,
  }
}

function parseTeacherDemoConfig(
  raw: unknown,
  knownImageIds: ReadonlySet<string>,
): GuanDengLesson3TeacherDemoConfig | null {
  if (!isRecord(raw)) return null
  const sampleId = readNonEmptyString(raw, "sampleId")
  const kind = readNonEmptyString(raw, "kind")
  const adaptationNote = readNonEmptyString(raw, "adaptationNote")
  const sharedRaw = own(raw, "sharedSettings")
  const panelsRaw = own(raw, "panels")
  const connectionReviewExample = readNonEmptyString(raw, "connectionReviewExample")
  const optionalCaption = typeof own(raw, "optionalCaption") === "string" ? (own(raw, "optionalCaption") as string).trim() : ""
  const comparisonsRaw = own(raw, "comparisons")
  const originPolicy = readNonEmptyString(raw, "originPolicy")

  if (
    !sampleId
    || !kind
    || !adaptationNote
    || !isRecord(sharedRaw)
    || !Array.isArray(panelsRaw)
    || !connectionReviewExample
    || !Array.isArray(comparisonsRaw)
    || !originPolicy
  ) {
    return null
  }

  const characterLabel = readNonEmptyString(sharedRaw, "characterLabel")
  const traitsRaw = own(sharedRaw, "traits")
  const visualWordsRaw = own(sharedRaw, "visualWords")
  const paletteRaw = own(sharedRaw, "palette")
  const referenceAssetId = readNonEmptyString(sharedRaw, "referenceAssetId")
  const sharedNote = readNonEmptyString(sharedRaw, "note")

  if (
    !characterLabel
    || !Array.isArray(traitsRaw)
    || !Array.isArray(visualWordsRaw)
    || !Array.isArray(paletteRaw)
    || !referenceAssetId
    || !knownImageIds.has(referenceAssetId)
    || !sharedNote
  ) {
    return null
  }

  const traits = traitsRaw.filter((item): item is string => typeof item === "string" && item.trim() !== "").map(s => s.trim())
  const visualWords = visualWordsRaw.filter((item): item is string => typeof item === "string" && item.trim() !== "").map(s => s.trim())
  const palette: Lesson2PaletteColor[] = []
  for (const color of paletteRaw) {
    if (!isRecord(color)) return null
    const hex = readNonEmptyString(color, "hex")
    const label = readNonEmptyString(color, "label")
    if (!hex || !label) return null
    palette.push({ hex, label })
  }
  if (traits.length < 3 || visualWords.length < 2 || palette.length < 3) return null

  const panelsMap = {} as Record<Lesson3PanelSlot, GuanDengLesson3DemoPanel>
  for (const slot of ["opening", "development"] as const) {
    const found = panelsRaw.find(item => isRecord(item) && own(item, "slot") === slot)
    if (!isRecord(found)) return null
    const label = readNonEmptyString(found, "label")
    const assetId = readNonEmptyString(found, "assetId")
    const sceneSentence = readNonEmptyString(found, "sceneSentence")
    const sceneDescription = readNonEmptyString(found, "sceneDescription")
    const narrativeTask = readNonEmptyString(found, "narrativeTask")
    const promptTemplate = readNonEmptyString(found, "promptTemplate")
    const promptTemplateStatus = readNonEmptyString(found, "promptTemplateStatus")
    if (
      !label
      || !assetId
      || !knownImageIds.has(assetId)
      || !sceneSentence
      || !sceneDescription
      || !narrativeTask
      || !promptTemplate
      || !promptTemplateStatus
    ) {
      return null
    }
    panelsMap[slot] = {
      slot,
      label,
      assetId,
      sceneSentence,
      sceneDescription,
      narrativeTask,
      promptTemplate,
      promptTemplateStatus,
    }
  }

  const comparisons: GuanDengLesson3ComparisonRaw[] = []
  for (const item of comparisonsRaw) {
    if (!isRecord(item)) return null
    const id = readNonEmptyString(item, "id") as GuanDengLesson3ComparisonId | null
    if (!id || !(GUAN_DENG_LESSON3_COMPARISON_IDS as readonly string[]).includes(id)) return null
    const title = readNonEmptyString(item, "title")
    const gate = own(item, "gate")
    const alsoAtGateRaw = own(item, "alsoAtGate")
    const optional = own(item, "optional")
    const layout = readNonEmptyString(item, "layout") as GuanDengLesson3ComparisonLayout | null
    const refRaw = own(item, "reference")
    const aRaw = own(item, "a")
    const bRaw = own(item, "b")
    const question = readNonEmptyString(item, "question")
    const evidence = readNonEmptyString(item, "evidence")
    const teachingPoint = readNonEmptyString(item, "teachingPoint")
    const suggestedChange = readNonEmptyString(item, "suggestedChange")

    if (
      !title
      || (gate !== 1 && gate !== 2 && gate !== 3 && gate !== 4)
      || (alsoAtGateRaw !== undefined && alsoAtGateRaw !== null && alsoAtGateRaw !== 1 && alsoAtGateRaw !== 2 && alsoAtGateRaw !== 3 && alsoAtGateRaw !== 4)
      || typeof optional !== "boolean"
      || (layout !== "pair" && layout !== "pair-with-reference" && layout !== "two-sequences")
      || !Array.isArray(aRaw)
      || aRaw.length === 0
      || !Array.isArray(bRaw)
      || bRaw.length === 0
      || !question
      || !evidence
      || !teachingPoint
      || !suggestedChange
    ) {
      return null
    }

    const referenceAssetIdItem = typeof refRaw === "string" && refRaw.trim() !== "" ? refRaw.trim() : null
    if (layout === "pair-with-reference" && (!referenceAssetIdItem || !knownImageIds.has(referenceAssetIdItem))) {
      return null
    }

    const aIds: string[] = []
    for (const rawId of aRaw) {
      if (typeof rawId !== "string" || !knownImageIds.has(rawId.trim())) return null
      aIds.push(rawId.trim())
    }
    const bIds: string[] = []
    for (const rawId of bRaw) {
      if (typeof rawId !== "string" || !knownImageIds.has(rawId.trim())) return null
      bIds.push(rawId.trim())
    }

    comparisons.push({
      id,
      title,
      gate,
      alsoAtGate: (alsoAtGateRaw ?? null) as 1 | 2 | 3 | 4 | null,
      optional,
      layout,
      referenceAssetId: referenceAssetIdItem,
      a: aIds,
      b: bIds,
      question,
      evidence,
      teachingPoint,
      suggestedChange,
    })
  }

  for (const expectedId of GUAN_DENG_LESSON3_COMPARISON_IDS) {
    if (!comparisons.some(c => c.id === expectedId)) return null
  }

  return {
    sampleId,
    kind,
    adaptationNote,
    sharedSettings: {
      characterLabel,
      traits,
      visualWords,
      palette,
      referenceAssetId,
      note: sharedNote,
    },
    panels: panelsMap,
    connectionReviewExample,
    optionalCaption,
    comparisons,
    originPolicy,
  }
}

function parseGenerationLog(
  raw: unknown,
  manifestImages: readonly GuanDengLesson3ManifestImage[],
): {
  byAssetId: Record<string, Lesson3TeacherProductionRecord>
  byFile: Record<string, Lesson3TeacherProductionRecord>
} | null {
  if (!isRecord(raw)) return null
  const existingRaw = own(raw, "existing")
  const editsRaw = own(raw, "edits")
  if (!Array.isArray(existingRaw) || !Array.isArray(editsRaw)) return null

  const rawByFile = new Map<string, {
    actualPrompt: string | null
    inputs: string[]
    note: string
    curatedUse: string | null
  }>()

  for (const item of existingRaw) {
    if (!isRecord(item)) return null
    const assetFile = sanitizeLesson3SampleRelativePath(readNonEmptyString(item, "asset"))
    if (!assetFile) return null
    const promptVal = own(item, "prompt")
    if (promptVal !== null && typeof promptVal !== "string") return null
    const cleanedPrompt = typeof promptVal === "string" && promptVal.trim() !== "" ? promptVal.trim() : null
    const inputsArr = Array.isArray(own(item, "inputs"))
      ? (own(item, "inputs") as unknown[])
          .filter((entry): entry is string => typeof entry === "string" && entry.trim() !== "")
          .map(entry => entry.trim())
      : []
    const note = typeof own(item, "note") === "string" ? (own(item, "note") as string).trim() : ""
    rawByFile.set(assetFile, {
      actualPrompt: cleanedPrompt,
      inputs: inputsArr,
      note,
      curatedUse: null,
    })
  }

  for (const item of editsRaw) {
    if (!isRecord(item)) return null
    const assetFile = sanitizeLesson3SampleRelativePath(readNonEmptyString(item, "asset"))
    if (!assetFile) return null
    const promptVal = own(item, "actualPrompt")
    if (promptVal !== null && typeof promptVal !== "string") return null
    const cleanedPrompt = typeof promptVal === "string" && promptVal.trim() !== "" ? promptVal.trim() : null
    const inputsArr = Array.isArray(own(item, "inputs"))
      ? (own(item, "inputs") as unknown[])
          .filter((entry): entry is string => typeof entry === "string" && entry.trim() !== "")
          .map(entry => entry.trim())
      : []
    const curatedUse = readNonEmptyString(item, "curatedUse")
    const note = typeof own(item, "note") === "string" ? (own(item, "note") as string).trim() : ""
    rawByFile.set(assetFile, {
      actualPrompt: cleanedPrompt,
      inputs: inputsArr,
      note,
      curatedUse,
    })
  }

  const byAssetId: Record<string, Lesson3TeacherProductionRecord> = {}
  const byFile: Record<string, Lesson3TeacherProductionRecord> = {}

  for (const img of manifestImages) {
    const logged = rawByFile.get(img.file)
    const actualPrompt = logged?.actualPrompt ?? null
    const hasRetainedPrompt = actualPrompt !== null && actualPrompt.trim() !== ""
    const record: Lesson3TeacherProductionRecord = {
      assetId: img.id,
      file: img.file,
      label: img.label,
      actualPrompt: hasRetainedPrompt ? actualPrompt : null,
      actualPromptDisplay: hasRetainedPrompt && actualPrompt
        ? actualPrompt
        : LESSON3_PRODUCTION_PROMPT_MISSING_LABEL,
      hasRetainedPrompt,
      inputs: logged ? [...logged.inputs] : [],
      note: logged?.note ?? "",
      curatedUse: logged?.curatedUse ?? null,
    }
    byAssetId[img.id] = record
    byFile[img.file] = record
  }

  return { byAssetId, byFile }
}

/* ---------------- 四组对照视图模型构造（C1—C4） ---------------- */

function buildComparisonFollowUpHint(id: GuanDengLesson3ComparisonId): string {
  if (id === "C1") return "思考方向：为什么这一格不能只画出人物不开心的表情？画面里必须看见哪样关键物？"
  if (id === "C2") return "思考方向：对照参考图看发型、发色与外套，不按“哪张更好看”来选。"
  if (id === "C3") return "思考方向：第二格带来了谁的什么新需要？只是重复第一格算不算推进故事？"
  return "思考方向：统一角色与画风，等于每一格都必须画成夜晚吗？结合原文核对此刻时段。"
}

function buildComparisonSlot(
  compId: GuanDengLesson3ComparisonId,
  side: "REF" | "A" | "B",
  index: number,
  assetId: string,
  layout: GuanDengLesson3ComparisonLayout,
  imagesById: Readonly<Record<string, GuanDengLesson3ManifestImage>>,
  productionByAssetId: Readonly<Record<string, Lesson3TeacherProductionRecord>>,
  publicBase: string,
): Lesson3ComparisonImageSlot {
  const meta = imagesById[assetId]
  if (!meta) {
    throw new Error(`对照 ${compId} 引用的素材不存在于 sample-manifest.json：${assetId}`)
  }
  return {
    slotKey: `${compId}-${side}-${index}`,
    assetId: meta.id,
    file: meta.file,
    url: guanDengLesson3AssetUrl(meta.file, publicBase),
    manifestLabel: meta.label,
    alt: meta.alt,
    width: meta.width,
    height: meta.height,
    sequenceStepLabel: layout === "two-sequences" && side !== "REF" ? `第 ${index + 1} 格` : null,
    productionRecord: productionByAssetId[meta.id] ?? null,
  }
}

/**
 * 将 teacher-demo.json 与 sample-manifest.json 直接映射为课堂对照视图模型：
 * - C3 保留序列 A（2 个独立图位）与序列 B（2 个独立图位），合计 4 个图位，严禁因相同 assetId 去重合并；
 * - 默认使用中性“示例 A / 示例 B”或“序列 A / 序列 B”，观察依据与结论收在展开区。
 */
export function buildLesson3ComparisonViewModels(input: {
  publicBase: string
  demo: GuanDengLesson3TeacherDemoConfig
  imagesById: Readonly<Record<string, GuanDengLesson3ManifestImage>>
  productionByAssetId: Readonly<Record<string, Lesson3TeacherProductionRecord>>
}): Lesson3ComparisonViewModel[] {
  const { publicBase, demo, imagesById, productionByAssetId } = input
  return demo.comparisons.map((comp) => {
    const isSequence = comp.layout === "two-sequences"
    const referenceSlot = comp.referenceAssetId
      ? buildComparisonSlot(comp.id, "REF", 0, comp.referenceAssetId, comp.layout, imagesById, productionByAssetId, publicBase)
      : null
    // 按索引逐项构造图位，绝不使用 Set 去重，确保 C3 的 ["opening-clear", "opening-clear"] 真实生成 2 个独立图位
    const slotsA = comp.a.map((assetId, idx) =>
      buildComparisonSlot(comp.id, "A", idx, assetId, comp.layout, imagesById, productionByAssetId, publicBase),
    )
    const slotsB = comp.b.map((assetId, idx) =>
      buildComparisonSlot(comp.id, "B", idx, assetId, comp.layout, imagesById, productionByAssetId, publicBase),
    )

    return {
      id: comp.id,
      title: comp.title,
      gate: comp.gate,
      alsoAtGate: comp.alsoAtGate,
      optional: comp.optional,
      layout: comp.layout,
      neutralLabelA: isSequence ? "序列 A" : "示例 A",
      neutralLabelB: isSequence ? "序列 B" : "示例 B",
      referenceSlot,
      slotsA,
      slotsB,
      question: comp.question,
      followUpHint: buildComparisonFollowUpHint(comp.id),
      evidence: comp.evidence,
      teachingPoint: comp.teachingPoint,
      suggestedChange: comp.suggestedChange,
      methodologyNote: comp.id === "C4" ? LESSON3_C4_METHODOLOGY_NOTE : null,
    }
  })
}

/**
 * 按重构后的课时 3 四关精准返回对应对照：
 * - 第 1 关（明确两格叙事任务）：挂载 C3（故事推进对照：起+重复起 vs 起+承）；
 * - 第 2 关（画出第 1 格“起”）：挂载 C1（画面信息对照：近景缺枕头 vs 完整起）；
 * - 第 3 关（画出第 2 格“承”）：挂载 C2（角色一致对照，含参考图）+ C4（时间线备用对照，optional=true 默认折叠）；
 * - 第 4 关（检查前后衔接）：可按需回看 alsoAtGate === 4 的 C3 对照。
 */
export function getLesson3ComparisonsForStep(
  comparisons: readonly Lesson3ComparisonViewModel[],
  stepId: 1 | 2 | 3 | 4,
): Lesson3ComparisonViewModel[] {
  if (stepId === 1) {
    return comparisons.filter(item => item.id === "C3")
  }
  if (stepId === 2) {
    return comparisons.filter(item => item.id === "C1")
  }
  if (stepId === 3) {
    return comparisons.filter(item => item.id === "C2" || item.id === "C4")
  }
  return comparisons.filter(item => item.alsoAtGate === 4)
}

/* ---------------- 静态清单与 JSON 套装读取（含缺素材定位） ---------------- */

async function fetchSampleJson(
  file: string,
  publicBase: string,
  fetchImpl: typeof fetch,
): Promise<{ ok: true; data: unknown } | { ok: false; file: string }> {
  try {
    const response = await fetchImpl(guanDengLesson3AssetUrl(file, publicBase))
    if (!response.ok) return { ok: false, file }
    const data: unknown = await response.json()
    return { ok: true, data }
  } catch {
    return { ok: false, file }
  }
}

async function probeMissingRequiredJsonFiles(
  publicBase: string,
  fetchImpl: typeof fetch,
): Promise<string[]> {
  const checks: (string | null)[] = await Promise.all(
    GUAN_DENG_LESSON3_REQUIRED_JSON_FILES.map(async (file): Promise<string | null> => {
      try {
        const res = await fetchImpl(guanDengLesson3AssetUrl(file, publicBase))
        return res.ok ? null : file
      } catch {
        return file
      }
    }),
  )
  return checks.filter((item): item is string => item !== null)
}

/**
 * 读取并校验课时 3 教师样例静态清单与配置套装。
 * 任一必需 JSON 404、网络失败或字段损坏时，明确返回具体缺失/损坏文件名列表供界面展示与重试。
 */
export async function loadGuanDengLesson3SampleBundle(
  options: Lesson3SampleLoaderOptions = {},
): Promise<LoadGuanDengLesson3BundleResult> {
  const fetchImpl = resolveFetch(options.fetchImpl)
  const initialBase = options.publicBase ?? GUAN_DENG_LESSON3_PUBLIC_BASE

  const manifestRes = await fetchSampleJson("sample-manifest.json", initialBase, fetchImpl)
  if (!manifestRes.ok) {
    const probed = await probeMissingRequiredJsonFiles(initialBase, fetchImpl)
    const missing = probed.length > 0 ? probed : ["sample-manifest.json"]
    return {
      ok: false,
      missingAssets: missing,
      message: `无法读取课时 3 教学素材清单（缺少或读取失败：${missing.join("、")}）。请检查静态素材后点击重试加载。`,
    }
  }

  const manifest = parseManifest(manifestRes.data)
  if (!manifest) {
    return {
      ok: false,
      missingAssets: ["sample-manifest.json"],
      message: "课时 3 教学素材清单 sample-manifest.json 内容不完整或已损坏，暂无法展示讲解样例。",
    }
  }

  const effectiveBase = options.publicBase ?? manifest.publicBase
  const [novelRes, demoRes, logRes] = await Promise.all([
    fetchSampleJson(manifest.novelFile, effectiveBase, fetchImpl),
    fetchSampleJson(manifest.demoFile, effectiveBase, fetchImpl),
    fetchSampleJson(manifest.generationLogFile, effectiveBase, fetchImpl),
  ])

  const failedJsonFiles: string[] = []
  if (!novelRes.ok) failedJsonFiles.push(manifest.novelFile)
  if (!demoRes.ok) failedJsonFiles.push(manifest.demoFile)
  if (!logRes.ok) failedJsonFiles.push(manifest.generationLogFile)

  if (failedJsonFiles.length > 0) {
    return {
      ok: false,
      missingAssets: failedJsonFiles,
      message: `部分课时 3 教学配置文件读取失败：${failedJsonFiles.join("、")}。`,
    }
  }

  const imagesById: Record<string, GuanDengLesson3ManifestImage> = {}
  const knownImageIds = new Set<string>()
  for (const img of manifest.images) {
    imagesById[img.id] = img
    knownImageIds.add(img.id)
  }

  const invalidJsonFiles: string[] = []
  const novel = novelRes.ok ? parseSourceNovel(novelRes.data) : null
  if (!novel) invalidJsonFiles.push(manifest.novelFile)

  const demo = demoRes.ok ? parseTeacherDemoConfig(demoRes.data, knownImageIds) : null
  if (!demo) invalidJsonFiles.push(manifest.demoFile)

  const parsedLog = logRes.ok ? parseGenerationLog(logRes.data, manifest.images) : null
  if (!parsedLog) invalidJsonFiles.push(manifest.generationLogFile)

  if (!novel || !demo || !parsedLog || invalidJsonFiles.length > 0) {
    return {
      ok: false,
      missingAssets: invalidJsonFiles,
      message: `课时 3 教学配置文件内容不完整或校验未通过：${invalidJsonFiles.join("、")}。`,
    }
  }

  const comparisons = buildLesson3ComparisonViewModels({
    publicBase: effectiveBase,
    demo,
    imagesById,
    productionByAssetId: parsedLog.byAssetId,
  })

  return {
    ok: true,
    bundle: {
      publicBase: effectiveBase,
      manifest,
      novel,
      demo,
      imagesById,
      productionByAssetId: parsedLog.byAssetId,
      productionByFile: parsedLog.byFile,
      comparisons,
    },
  }
}

/* ---------------- 核心 PNG 二进制抓取与魔数 / SHA-256 严格校验 ---------------- */

export type FetchLesson3TeacherPngResult =
  | {
      ok: true
      image: GuanDengLesson3ManifestImage
      storedAsset: Module2StoredAsset
    }
  | {
      ok: false
      assetId: string
      file: string
      label: string
      displayName: string
      reason: "http-error" | "corrupt-image"
    }

/**
 * 读取单张教师样例 PNG 并校验文件头魔数、像素尺寸与 SHA-256 摘要：
 * - 若 404 / 网络失败或图片字节损坏、哈希被替换，明确返回缺失/损坏的具体文件名与中文名称；
 * - 绝不静默返回其他图片顶替。
 */
export async function fetchLesson3TeacherPngAsset(
  image: GuanDengLesson3ManifestImage,
  now: string,
  options: Lesson3SampleLoaderOptions = {},
): Promise<FetchLesson3TeacherPngResult> {
  const fetchImpl = resolveFetch(options.fetchImpl)
  const publicBase = options.publicBase ?? GUAN_DENG_LESSON3_PUBLIC_BASE
  const displayName = `${image.file}（${image.label}）`

  let bytes: Uint8Array
  try {
    const response = await fetchImpl(guanDengLesson3AssetUrl(image.file, publicBase))
    if (!response.ok) {
      return {
        ok: false,
        assetId: image.id,
        file: image.file,
        label: image.label,
        displayName,
        reason: "http-error",
      }
    }
    bytes = new Uint8Array(await response.arrayBuffer())
  } catch {
    return {
      ok: false,
      assetId: image.id,
      file: image.file,
      label: image.label,
      displayName,
      reason: "http-error",
    }
  }

  const sniff = sniffImageMime(bytes)
  if (!sniff.ok || sniff.mime !== image.mime) {
    return {
      ok: false,
      assetId: image.id,
      file: image.file,
      label: image.label,
      displayName,
      reason: "corrupt-image",
    }
  }

  const header = readImageHeader(bytes, sniff.mime)
  if (!header || header.width < 1 || header.height < 1) {
    return {
      ok: false,
      assetId: image.id,
      file: image.file,
      label: image.label,
      displayName,
      reason: "corrupt-image",
    }
  }

  const digest = (await sha256Hex(bytes)).toLowerCase()
  if (digest !== image.sha256.toLowerCase()) {
    return {
      ok: false,
      assetId: image.id,
      file: image.file,
      label: image.label,
      displayName,
      reason: "corrupt-image",
    }
  }

  const assetId: AssetId = `sha256:${digest}`
  if (!ASSET_ID_PATTERN.test(assetId)) {
    return {
      ok: false,
      assetId: image.id,
      file: image.file,
      label: image.label,
      displayName,
      reason: "corrupt-image",
    }
  }

  return {
    ok: true,
    image,
    storedAsset: {
      assetId,
      blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: sniff.mime }),
      mime: sniff.mime,
      byteLength: bytes.byteLength,
      width: header.width,
      height: header.height,
      sha256: digest,
      createdAt: now,
    },
  }
}

/* ---------------- 教师样例版本识别与真实制作记录披露 ---------------- */

export interface Lesson3TeacherVersionDisclosure {
  isTeacherSampleVersion: boolean
  manifestAssetId: "character-reference" | "opening-clear" | "development-clear"
  file: string
  label: string
  referenceBadgeText: string
  actualPromptDisplay: string
  hasRetainedPrompt: boolean
  historicalInputs: string[]
  historicalNote: string
}

/** 判断某条 ImageVersion 是否为课时 3 教师讲解样例预置版本。 */
export function isLesson3TeacherSamplePreloadedVersion(
  portfolio: Module2Portfolio | null | undefined,
  version: Pick<ImageVersion, "id">,
): boolean {
  if (!portfolio || portfolio.sourceSnapshot?.isTeachingSample !== true) return false
  return version.id === LESSON3_TEACHER_SAMPLE_VERSION_IDS.characterReference
    || version.id === LESSON3_TEACHER_SAMPLE_VERSION_IDS.opening
    || version.id === LESSON3_TEACHER_SAMPLE_VERSION_IDS.development
}

/**
 * 读取预置教师样例版本的真实制作记录披露信息（来自 generation-log.json）：
 * - 严格区分课堂中文示范模板与真实制作记录；
 * - 未留存原始提示词时如实返回“制作提示词未留存”；
 * - 正式“承”如实说明历史制作参考图为 `provenance/upstream-panel03.png`，绝不谎称当时附了 `linhe-reference.png`。
 */
export function getLesson3TeacherSampleVersionDisclosure(
  versionId: string,
  bundle: GuanDengLesson3SampleBundle | null,
): Lesson3TeacherVersionDisclosure | null {
  let manifestAssetId: "character-reference" | "opening-clear" | "development-clear" | null = null
  if (versionId === LESSON3_TEACHER_SAMPLE_VERSION_IDS.characterReference) {
    manifestAssetId = "character-reference"
  } else if (versionId === LESSON3_TEACHER_SAMPLE_VERSION_IDS.opening) {
    manifestAssetId = "opening-clear"
  } else if (versionId === LESSON3_TEACHER_SAMPLE_VERSION_IDS.development) {
    manifestAssetId = "development-clear"
  }
  if (!manifestAssetId) return null

  const record = bundle?.productionByAssetId[manifestAssetId] ?? null
  if (manifestAssetId === "character-reference") {
    return {
      isTeacherSampleVersion: true,
      manifestAssetId,
      file: record?.file ?? "linhe-reference.png",
      label: record?.label ?? "参考图",
      referenceBadgeText: "教师样例参考图",
      actualPromptDisplay: record?.actualPromptDisplay ?? LESSON3_PRODUCTION_PROMPT_MISSING_LABEL,
      hasRetainedPrompt: record?.hasRetainedPrompt ?? false,
      historicalInputs: record?.inputs ?? [],
      historicalNote: record?.note || "复用课时 2 简背景角色参考图；本包未取得其原始制作提示词。",
    }
  }

  if (manifestAssetId === "opening-clear") {
    return {
      isTeacherSampleVersion: true,
      manifestAssetId,
      file: record?.file ?? "opening-clear.png",
      label: record?.label ?? "正式起",
      referenceBadgeText: "教师样例 · 基于旧卧室图改白光",
      actualPromptDisplay: record?.actualPromptDisplay ?? LESSON3_PRODUCTION_PROMPT_MISSING_LABEL,
      hasRetainedPrompt: record?.hasRetainedPrompt ?? false,
      historicalInputs: record?.inputs ?? ["provenance/opening-original-warm.png"],
      historicalNote: record?.curatedUse
        ? `${record.curatedUse}（制作输入：${(record.inputs.join("、") || "provenance/opening-original-warm.png")}；未附本轮角色参考图 linhe-reference.png）`
        : "基于 provenance/opening-original-warm.png 将暖光调整为原文白光；未附本轮角色参考图。",
    }
  }

  const devInputs = record?.inputs ?? ["provenance/upstream-panel03.png"]
  return {
    isTeacherSampleVersion: true,
    manifestAssetId,
    file: record?.file ?? "development-clear.png",
    label: record?.label ?? "正式承",
    referenceBadgeText: "教师样例 · 历史参考 upstream-panel03.png",
    actualPromptDisplay: record?.actualPromptDisplay ?? LESSON3_PRODUCTION_PROMPT_MISSING_LABEL,
    hasRetainedPrompt: record?.hasRetainedPrompt ?? false,
    historicalInputs: devInputs,
    historicalNote: record?.note
      ? `${record.note}（历史制作参考文件：${devInputs.join("、") || "provenance/upstream-panel03.png"}）`
      : "原制作提示词来自上游 panel02，制作当时的历史参考图为 provenance/upstream-panel03.png，并非本轮角色参考图 linhe-reference.png。",
  }
}

/* ---------------- 教师完整样例内存档案纯函数构造 ---------------- */

const TURN_SCENE_SENTENCE = "当晚主人公随陈叔叔到楼下台阶边实地观察，路灯虽亮但自行车挡住了最下一级台阶的光，主人公重新修改给物业的留言。"
const ENDING_SCENE_SENTENCE = "物业调整灯光照向位置后，陈叔叔推车上下台阶看得更清，主人公卧室枕头上的亮斑也明显变淡。"

/**
 * 构建课时 3 完整教师讲解样例的内存档案（纯函数）：
 * - 学生身份保持全空，sourceSnapshot.isTeachingSample = true，lesson1/2/3.completed = false；
 * - 载入《关灯这件事》四段原文、起承转合四句、主角“林禾”共同设定（含教学改编补充说明）；
 * - 挂入 `linhe-reference.png`、`opening-clear.png`、`development-clear.png` 3 张正式图（不塞入反例对照图充当学生迭代版本）；
 * - 工作台 promptDraft 填入中文课堂示范模板，而各 ImageVersion.prompt 严格按 generation-log.json 写入真实制作提示词（未留存则为空串），且 referenceAssetIds 绝不谎称附了 linhe-reference.png。
 */
export function buildLesson3CompleteTeacherDemoPortfolio(input: {
  portfolioId: string
  bundle: GuanDengLesson3SampleBundle
  assets: {
    characterReference: Module2StoredAsset
    openingClear: Module2StoredAsset
    developmentClear: Module2StoredAsset
  }
  now: string
}): { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string } {
  const { portfolioId, bundle, assets, now } = input
  const { novel, demo, productionByAssetId } = bundle

  const charProd = productionByAssetId["character-reference"]
  const openingProd = productionByAssetId["opening-clear"]
  const devProd = productionByAssetId["development-clear"]

  if (!openingProd?.actualPrompt || !devProd?.actualPrompt) {
    return {
      ok: false,
      reason: "generation-log.json 中缺少正式“起”或正式“承”的真实制作提示词记录，拒绝使用课堂模板冒充。",
    }
  }

  const storyboardFrames: Record<FourPart, { sceneSentence: string }> = {
    opening: { sceneSentence: demo.panels.opening.sceneSentence },
    development: { sceneSentence: demo.panels.development.sceneSentence },
    turn: { sceneSentence: TURN_SCENE_SENTENCE },
    ending: { sceneSentence: ENDING_SCENE_SENTENCE },
  }

  const storyboardSnapshot = {
    opening: storyboardFrames.opening.sceneSentence,
    development: storyboardFrames.development.sceneSentence,
    turn: storyboardFrames.turn.sceneSentence,
    ending: storyboardFrames.ending.sceneSentence,
  }

  const basePortfolio: Module2Portfolio = {
    schemaVersion: MODULE2_SCHEMA_VERSION,
    id: portfolioId,
    moduleId: MODULE2_MODULE_ID,
    revision: 0,
    createdAt: now,
    updatedAt: now,
    student: createEmptyStudentIdentity(),
    sourceSnapshot: {
      id: LESSON3_TEACHER_SAMPLE_SOURCE_ID,
      origin: "manual",
      filename: null,
      sourceFileSha256: null,
      importedAt: now,
      studentConfirmedAt: now,
      sourceConfirmedAt: null,
      student: createEmptyStudentIdentity(),
      storyTitle: novel.title,
      parts: { ...novel.parts },
      isTeachingSample: true,
      importNote: `${novel.notice} ${demo.adaptationNote}`,
    },
    sourceImportDraft: null,
    sourceHistory: [],
    lesson1: {
      contentVersion: 1,
      step: 1,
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
    storyboard: {
      sourceSnapshotId: LESSON3_TEACHER_SAMPLE_SOURCE_ID,
      frames: storyboardFrames,
      confirmedAt: now,
    },
    visualDirection: {
      words: [...demo.sharedSettings.visualWords],
      reason: demo.sharedSettings.note,
      referenceStyleId: null,
      confirmedAt: now,
    },
    lesson2: {
      contentVersion: 1,
      startedAt: now,
      step: 4,
      completed: false,
      completedAt: null,
      initialVisualDirection: {
        words: [...demo.sharedSettings.visualWords],
        reason: demo.sharedSettings.note,
        referenceStyleId: null,
        confirmedAt: now,
      },
      context: {
        sourceSnapshotId: LESSON3_TEACHER_SAMPLE_SOURCE_ID,
        storyboardSnapshot,
      },
      character: {
        label: demo.sharedSettings.characterLabel,
        traits: [...demo.sharedSettings.traits],
        supportingNote: `${demo.adaptationNote} 陈叔叔穿橄榄绿外套、扶自行车（教学示例补充设定，非原文明写）。`,
        confirmedAt: now,
      },
      appearance: {
        words: [...demo.sharedSettings.visualWords],
        palette: demo.sharedSettings.palette.map(color => ({ ...color })),
        reason: demo.sharedSettings.note,
        referenceStyleId: null,
        confirmedAt: now,
      },
      palettePromptCopiedAt: now,
      promptDraft: "",
      referenceReview: null,
      sharedConfirmation: null,
      reviewNeeded: { source: false, storyboard: false, reference: false },
    },
    lesson3: null,
    lesson4: null,
    lesson5: null,
    lesson6: null,
    assetIds: [],
    imageVersions: [],
    selectedVersions: {},
    iterations: [],
  }

  // 1) 角色参考图版本（generation-log.json 中 prompt 为 null，故 prompt 存空串，绝不用中文模板冒充）
  const charRefVersion: ImageVersion = {
    id: LESSON3_TEACHER_SAMPLE_VERSION_IDS.characterReference,
    slot: "character-reference",
    sourceSnapshotId: LESSON3_TEACHER_SAMPLE_SOURCE_ID,
    mainAssetId: assets.characterReference.assetId,
    originalAssetId: assets.characterReference.assetId,
    prompt: charProd?.actualPrompt ?? "",
    referenceAssetIds: [],
    createdAt: now,
    toolLabel: "",
    note: "教师讲解样例（linhe-reference.png）：复用课时 2 简背景角色参考图；制作提示词未留存。",
    recordOrigin: "legacy-v1",
    lesson2Context: null,
    lesson3Context: null,
    promptConfirmedAt: null,
    lesson4Context: null,
    lesson5Context: null,
  }

  // 2) 正式“起”版本（存 generation-log.json 真实制作 prompt，不伪造 lesson3-upload，不声称附了当前角色参考图）
  const openingVersion: ImageVersion = {
    id: LESSON3_TEACHER_SAMPLE_VERSION_IDS.opening,
    slot: "opening",
    sourceSnapshotId: LESSON3_TEACHER_SAMPLE_SOURCE_ID,
    mainAssetId: assets.openingClear.assetId,
    originalAssetId: assets.openingClear.assetId,
    prompt: openingProd.actualPrompt,
    referenceAssetIds: [],
    createdAt: now,
    toolLabel: "",
    note: `教师讲解样例（opening-clear.png）：来自 generation-log.json 真实制作记录；历史编辑输入为 ${openingProd.inputs.join("、") || "provenance/opening-original-warm.png"}。`,
    recordOrigin: "legacy-v1",
    lesson2Context: null,
    lesson3Context: null,
    promptConfirmedAt: null,
    lesson4Context: null,
    lesson5Context: null,
  }

  // 3) 正式“承”版本（存 generation-log.json 真实制作 prompt，历史参考为 provenance/upstream-panel03.png，绝不谎称附了 linhe-reference.png）
  const developmentVersion: ImageVersion = {
    id: LESSON3_TEACHER_SAMPLE_VERSION_IDS.development,
    slot: "development",
    sourceSnapshotId: LESSON3_TEACHER_SAMPLE_SOURCE_ID,
    mainAssetId: assets.developmentClear.assetId,
    originalAssetId: assets.developmentClear.assetId,
    prompt: devProd.actualPrompt,
    referenceAssetIds: [],
    createdAt: now,
    toolLabel: "",
    note: `教师讲解样例（development-clear.png）：来自 generation-log.json 真实制作记录；历史参考图为 ${devProd.inputs.join("、") || "provenance/upstream-panel03.png"}，非本轮 linhe-reference.png。`,
    recordOrigin: "legacy-v1",
    lesson2Context: null,
    lesson3Context: null,
    promptConfirmedAt: null,
    lesson4Context: null,
    lesson5Context: null,
  }

  let withVersions = addModule2ImageVersion(basePortfolio, charRefVersion).portfolio
  withVersions = addModule2ImageVersion(withVersions, openingVersion).portfolio
  withVersions = addModule2ImageVersion(withVersions, developmentVersion).portfolio

  withVersions = {
    ...withVersions,
    selectedVersions: {
      "character-reference": charRefVersion.id,
      opening: openingVersion.id,
      development: developmentVersion.id,
    },
  }

  const openingDesc = demo.panels.opening.sceneDescription
  const devDesc = demo.panels.development.sceneDescription

  const versionPromptReviews: Record<string, Lesson3VersionPromptReview> = {
    [openingVersion.id]: {
      status: "confirmed-existing",
      originalPromptSnapshot: openingVersion.prompt,
      actualPromptText: openingVersion.prompt,
      reviewedAt: now,
      note: "教学素材真实制作记录（读取自 generation-log.json，非中文课堂示范模板）。",
    },
    [developmentVersion.id]: {
      status: "confirmed-existing",
      originalPromptSnapshot: developmentVersion.prompt,
      actualPromptText: developmentVersion.prompt,
      reviewedAt: now,
      note: "教学素材真实制作记录（读取自 generation-log.json，历史参考图为 provenance/upstream-panel03.png）。",
    },
  }

  const draftLesson3Portfolio: Module2Portfolio = {
    ...withVersions,
    lesson3: {
      contentVersion: 1,
      startedAt: now,
      step: 1,
      completed: false,
      completedAt: null,
      workingNarrative: null,
      workingSharedSettings: null,
      workingReferenceVersionId: null,
      contextConfirmation: null,
      panels: {
        opening: {
          sceneDescription: openingDesc,
          promptDraft: demo.panels.opening.promptTemplate,
          promptDraftBasis: buildModule2Lesson3PromptDraftBasis(withVersions, "opening", openingDesc),
          descriptionConfirmedAt: now,
          descriptionConfirmedValue: openingDesc,
        },
        development: {
          sceneDescription: devDesc,
          promptDraft: demo.panels.development.promptTemplate,
          promptDraftBasis: buildModule2Lesson3PromptDraftBasis(withVersions, "development", devDesc),
          descriptionConfirmedAt: now,
          descriptionConfirmedValue: devDesc,
        },
      },
      panelReviews: {
        opening: null,
        development: null,
      },
      connectionReview: {
        text: demo.connectionReviewExample,
        confirmedAt: null,
        selectedPair: null,
        descriptionSnapshot: null,
        contextSnapshot: null,
        versionChoiceReviews: {
          opening: null,
          development: null,
        },
      },
      versionPromptReviews,
      reviewNeeded: {
        source: false,
        storyboard: false,
        sharedSettings: false,
        openingPanel: false,
        developmentPanel: false,
        connection: false,
      },
    },
  }

  const contextSnap = snapshotModule2Lesson3Context(draftLesson3Portfolio)
  const openingSemantic = snapshotModule2Lesson3PanelSemantic(draftLesson3Portfolio, "opening")
  const devSemantic = snapshotModule2Lesson3PanelSemantic(draftLesson3Portfolio, "development")

  if (!contextSnap || !openingSemantic || !devSemantic || !draftLesson3Portfolio.lesson3) {
    return { ok: false, reason: "教学样例上下文快照构造失败。" }
  }

  const assembled: Module2Portfolio = syncModule2Lesson3Flags({
    ...draftLesson3Portfolio,
    lesson3: {
      ...draftLesson3Portfolio.lesson3,
      contextConfirmation: {
        ...contextSnap,
        confirmedAt: now,
      },
      panelReviews: {
        opening: {
          versionId: openingVersion.id,
          semanticSnapshot: openingSemantic,
          reviewedAt: now,
        },
        development: {
          versionId: developmentVersion.id,
          semanticSnapshot: devSemantic,
          reviewedAt: now,
        },
      },
    },
  })

  // 通过模块统一解码器做完整 v3 白名单自检，确保不产生任何非法结构
  const decoded = readModule2Portfolio(assembled)
  if (!decoded.ok) {
    return { ok: false, reason: `教学样例未通过档案结构校验：${decoded.message}` }
  }

  return { ok: true, portfolio: decoded.value }
}

/* ---------------- 一键载入教师完整样例（仅写教师内存，缺图阻断假就绪） ---------------- */

export type LoadLesson3CompleteTeacherSampleResult =
  | {
      ok: true
      bundle: GuanDengLesson3SampleBundle
      portfolio: Module2Portfolio
    }
  | {
      ok: false
      missingAssets: string[]
      message: string
    }

export async function loadLesson3CompleteTeacherSample(options: {
  isTeacherMode: boolean
  portfolioId: string
  now?: string
  stageTeacherMemoryAsset: (asset: Module2StoredAsset) => Promise<boolean>
  applyTeacherPortfolio: (portfolio: Module2Portfolio) => void
  loaderOptions?: Lesson3SampleLoaderOptions
}): Promise<LoadLesson3CompleteTeacherSampleResult> {
  if (!options.isTeacherMode) {
    return {
      ok: false,
      missingAssets: [],
      message: "仅在教师讲解模式下可载入课堂讲解样例，学生档案不受影响。",
    }
  }

  const now = options.now ?? new Date().toISOString()
  const bundleRes = await loadGuanDengLesson3SampleBundle(options.loaderOptions)
  if (!bundleRes.ok) {
    return bundleRes
  }

  const { bundle } = bundleRes
  const charMeta = bundle.imagesById["character-reference"]
  const openingMeta = bundle.imagesById["opening-clear"]
  const devMeta = bundle.imagesById["development-clear"]

  if (!charMeta || !openingMeta || !devMeta) {
    return {
      ok: false,
      missingAssets: ["sample-manifest.json"],
      message: "教学素材清单缺少核心图片条目（参考图、正式起或正式承）。",
    }
  }

  const [charRes, openingRes, devRes] = await Promise.all([
    fetchLesson3TeacherPngAsset(charMeta, now, {
      ...options.loaderOptions,
      publicBase: bundle.publicBase,
    }),
    fetchLesson3TeacherPngAsset(openingMeta, now, {
      ...options.loaderOptions,
      publicBase: bundle.publicBase,
    }),
    fetchLesson3TeacherPngAsset(devMeta, now, {
      ...options.loaderOptions,
      publicBase: bundle.publicBase,
    }),
  ])

  const failedImages: string[] = []
  if (!charRes.ok) failedImages.push(charRes.displayName)
  if (!openingRes.ok) failedImages.push(openingRes.displayName)
  if (!devRes.ok) failedImages.push(devRes.displayName)

  if (!charRes.ok || !openingRes.ok || !devRes.ok || failedImages.length > 0) {
    return {
      ok: false,
      missingAssets: failedImages,
      message: `无法完整载入课时 3 讲解样例，缺少或无法读取教学素材：${failedImages.join("、")}。未写入残缺样例，请检查素材后点击重试加载。`,
    }
  }

  const built = buildLesson3CompleteTeacherDemoPortfolio({
    portfolioId: options.portfolioId,
    bundle,
    assets: {
      characterReference: charRes.storedAsset,
      openingClear: openingRes.storedAsset,
      developmentClear: devRes.storedAsset,
    },
    now,
  })
  if (!built.ok) {
    return {
      ok: false,
      missingAssets: [],
      message: built.reason,
    }
  }

  // 只向教师内存图库暂存二进制图片；若途中已退出教师模式则立即中止
  for (const stored of [charRes.storedAsset, openingRes.storedAsset, devRes.storedAsset]) {
    const held = await options.stageTeacherMemoryAsset(stored)
    if (!held) {
      return {
        ok: false,
        missingAssets: [],
        message: "当前不在教师讲解模式，已取消演示样例载入。",
      }
    }
  }

  options.applyTeacherPortfolio(built.portfolio)
  return {
    ok: true,
    bundle,
    portfolio: built.portfolio,
  }
}

/* ---------------- 教师「演示上传这张」真实预置图文件准备 ---------------- */

export interface PreparedTeacherUploadDemoPayload {
  slot: Lesson3PanelSlot
  file: File
  imageMeta: GuanDengLesson3ManifestImage
  /** 来自 generation-log.json 的真实制作提示词，绝不用中文课堂模板冒充。 */
  actualProductionPrompt: string
  /** 历史制作参考来源说明，供界面如实展示。 */
  historicalReferenceDisclosure: string
  /** 本次上传记录的当前作品附图资产 ID（两张预置图在制作时均未附本轮 linhe-reference.png，故如实为 []）。 */
  honestReferenceAssetIds: AssetId[]
  note: string
}

export type PrepareLesson3TeacherUploadDemoResult =
  | { ok: true; payload: PreparedTeacherUploadDemoPayload }
  | { ok: false; missingAssets: string[]; message: string }

/**
 * 为教师在第 2 关（起）或第 3 关（承）子步骤 3「添加图片并核对」准备真实预置 PNG 文件与 generation-log 制作记录：
 * - 优先推荐制作记录完整的 `opening-clear.png`（正式“起”）；
 * - 若在“承”演示 `development-clear.png`，如实带入 generation-log 英文制作 prompt，并明确披露当时参考的是 `provenance/upstream-panel03.png` 而非当前 `linhe-reference.png`，因此 `honestReferenceAssetIds` 固定为 `[]`，绝不伪造附图历史。
 */
export async function prepareLesson3TeacherUploadDemoPayload(
  slot: Lesson3PanelSlot,
  options: Lesson3SampleLoaderOptions & {
    cachedBundle?: GuanDengLesson3SampleBundle | null
    now?: string
  } = {},
): Promise<PrepareLesson3TeacherUploadDemoResult> {
  const now = options.now ?? new Date().toISOString()
  let bundle = options.cachedBundle ?? null
  if (!bundle) {
    const loaded = await loadGuanDengLesson3SampleBundle(options)
    if (!loaded.ok) return loaded
    bundle = loaded.bundle
  }

  const targetAssetId = slot === "opening" ? "opening-clear" : "development-clear"
  const imageMeta = bundle.imagesById[targetAssetId]
  const prod = bundle.productionByAssetId[targetAssetId]

  if (!imageMeta) {
    return {
      ok: false,
      missingAssets: [`${targetAssetId}.png`],
      message: `教学素材清单中未找到「${slot === "opening" ? "正式起" : "正式承"}」预置图片配置。`,
    }
  }

  if (!prod?.hasRetainedPrompt || !prod.actualPrompt) {
    return {
      ok: false,
      missingAssets: [bundle.manifest.generationLogFile],
      message: `素材 ${imageMeta.file} 未留存真实制作提示词记录，不能用中文课堂模板冒充上传记录。`,
    }
  }

  const fetched = await fetchLesson3TeacherPngAsset(imageMeta, now, {
    ...options,
    publicBase: bundle.publicBase,
  })
  if (!fetched.ok) {
    return {
      ok: false,
      missingAssets: [fetched.displayName],
      message: `无法读取教师演示图片素材：${fetched.displayName}。请检查静态素材后点击重试加载。`,
    }
  }

  const file = new File([fetched.storedAsset.blob], imageMeta.file, {
    type: fetched.storedAsset.mime,
  })

  const historicalReferenceDisclosure = slot === "opening"
    ? `根据 generation-log.json，本图（${imageMeta.file}）基于 ${prod.inputs.join("、") || "provenance/opening-original-warm.png"} 将暖光调整为白光，当时并未附本轮角色参考图 linhe-reference.png，故演示核对时如实选择“本次未附参考图”。`
    : `根据 generation-log.json，本图（${imageMeta.file}）制作当时的历史参考图为 ${prod.inputs.join("、") || "provenance/upstream-panel03.png"}，并非本轮角色参考图 linhe-reference.png 或第 1 格成图，故演示核对时如实选择“本次未附参考图”，不伪造附图记录。`

  const note = slot === "opening"
    ? "教师演示上传（opening-clear.png · 记录来自 generation-log.json）"
    : "教师演示上传（development-clear.png · 历史参考 provenance/upstream-panel03.png，记录来自 generation-log.json）"

  return {
    ok: true,
    payload: {
      slot,
      file,
      imageMeta,
      actualProductionPrompt: prod.actualPrompt,
      historicalReferenceDisclosure,
      honestReferenceAssetIds: [],
      note,
    },
  }
}
