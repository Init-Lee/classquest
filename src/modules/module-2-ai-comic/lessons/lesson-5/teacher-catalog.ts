/**
 * 文件说明：模块 2 课时 5 三组教学对照的静态目录。
 * 职责：从 `public/module-2/samples/lesson5-comparisons/` 读取清单、原创提示词和原作制作记录；校验路径只落在这个目录，并给缩略图 256、主图 768 和 SHA-256 提供核对函数。页面只按当前打开的一组取图，不把这些图写进学生档案。
 * 更新触发：三组对照的编号、尺寸、哈希、课堂顺序，或「放回四格 / 保留旧版 / 同一张不计轮 / 跨关沿用当前案例」的内存规则变化时，需要同步更新本文件与 `lesson5-teacher-sample.regression.test.ts`。
 */

import {
  readImageHeader,
  sniffImageMime,
} from "@/modules/module-2-ai-comic/features/assets/image-sniff"
import { sha256Hex } from "@/modules/module-2-ai-comic/features/assets/sha256"
import type { Module2Lesson5StepId } from "@/modules/module-2-ai-comic/domains/portfolio/types"

export const LESSON5_COMPARISONS_PUBLIC_BASE = "/module-2/samples/lesson5-comparisons"

export const LESSON5_TEACHING_IMAGE_IDS = [
  "lamp-opening",
  "lamp-development",
  "lamp-turn",
  "lamp-turn-bright",
  "lamp-ending",
  "shore-down",
  "shore-up",
  "letter-hold",
  "letter-insert",
] as const

export const LESSON5_TEACHING_CASE_IDS = ["lamp", "shore", "letter"] as const

export type Lesson5TeachingImageId = typeof LESSON5_TEACHING_IMAGE_IDS[number]
export type Lesson5TeachingCaseId = typeof LESSON5_TEACHING_CASE_IDS[number]

/** 学生第 1—3 关各自默认展开的那一组。第 4、5 关不放学生示例。 */
export const LESSON5_STUDENT_EXAMPLE_CASE: Record<1 | 2 | 3, Lesson5TeachingCaseId> = {
  1: "lamp",
  2: "shore",
  3: "letter",
}

/** 教师第一次进入课时五、停在某一关时，对照牌先打开的那一组。进入之后跨关不再跟着换，直到手动切换或重置讲解。 */
export const LESSON5_TEACHER_CASE_BY_STEP: Record<Module2Lesson5StepId, Lesson5TeachingCaseId> = {
  1: "lamp",
  2: "shore",
  3: "letter",
  4: "letter",
  5: "lamp",
}

const JSON_FILES = ["catalog.json", "generation-prompts.json", "teacher-production.json"] as const
const SHA256_HEX_RE = /^[0-9a-f]{64}$/
const RELATIVE_WEBP_RE = /^(thumb|web)\/[a-z0-9-]+\.webp$/

export interface Lesson5TeachingVariant {
  path: string
  width: number
  height: number
  bytes: number
  sha256: string
  url: string
}

export interface Lesson5TeachingImage {
  id: Lesson5TeachingImageId
  label: string
  alt: string
  sourceKind: "existing-teacher-art" | "fictional-teaching-reconstruction"
  thumb: Lesson5TeachingVariant
  web: Lesson5TeachingVariant
}

export interface Lesson5TeachingCase {
  id: Lesson5TeachingCaseId
  title: string
  mode: string
  before: Lesson5TeachingImageId
  after: Lesson5TeachingImageId
  preferred: Lesson5TeachingImageId
  question: string
  observe: string
  change: string
  decision: string
  stages: number[]
  strip: Lesson5TeachingImageId[] | null
  teachingOrder: [Lesson5TeachingImageId, Lesson5TeachingImageId] | null
  productionOrder: Lesson5TeachingImageId[] | null
  reconstruction: boolean
}

export interface Lesson5TeachingPromptSheet {
  id: string
  actualProductionPrompt: string
  recordedProductionInputs: string[]
}

export interface Lesson5TeachingProductionRecord {
  asset: string
  actualProductionPrompt: string | null
  recordedProductionInputs: string[] | null
  note: string
}

export interface Lesson5TeachingBundle {
  imagesById: Record<Lesson5TeachingImageId, Lesson5TeachingImage>
  cases: Lesson5TeachingCase[]
  casesById: Record<Lesson5TeachingCaseId, Lesson5TeachingCase>
  promptsById: Record<string, Lesson5TeachingPromptSheet>
  productionByAsset: Record<string, Lesson5TeachingProductionRecord>
}

export type LoadLesson5TeachingCatalogResult =
  | { ok: true; bundle: Lesson5TeachingBundle }
  | { ok: false; message: string; missingAssets: string[] }

export type Lesson5TeacherStatusLevel = "材料齐全" | "待补充" | "需教师判断"

export interface Lesson5TeacherStatusItem {
  label: string
  level: Lesson5TeacherStatusLevel
  fact: string
}

/** 只存在于当前页面内存。不进入学生档案，也不计学生轮次。刷新或离开这段讲解即可丢失。 */
export interface Lesson5TeacherDemoState {
  caseId: Lesson5TeachingCaseId
  /** 已经按进入时的关卡选定案例。为真时，前进、回看和跳关都不再改案例。 */
  caseHeld: boolean
  notesOpen: boolean
  descriptionsOpen: boolean
  highQuality: boolean
  stripVisible: boolean
  placedTurnId: "lamp-turn" | "lamp-turn-bright"
  keptOld: boolean
  sameImageDrill: boolean
}

export const LESSON5_TEACHER_DEMO_INITIAL: Lesson5TeacherDemoState = {
  caseId: "lamp",
  caseHeld: false,
  notesOpen: false,
  descriptionsOpen: false,
  highQuality: false,
  stripVisible: false,
  placedTurnId: "lamp-turn",
  keptOld: false,
  sameImageDrill: false,
}

export type Lesson5TeacherDemoAction =
  | { type: "switch-case"; caseId: Lesson5TeachingCaseId }
  | { type: "follow-step"; stepId: Module2Lesson5StepId }
  | { type: "toggle-notes" }
  | { type: "toggle-descriptions" }
  | { type: "toggle-quality" }
  | { type: "place-turn"; imageId: "lamp-turn" | "lamp-turn-bright" }
  | { type: "keep-old" }
  | { type: "same-image" }
  | { type: "reset-case" }

const LAMP_PRODUCTION_ASSET: Partial<Record<Lesson5TeachingImageId, string>> = {
  "lamp-opening": "opening",
  "lamp-development": "development",
  "lamp-turn": "turn",
  "lamp-turn-bright": "turn-bright",
  "lamp-ending": "ending",
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function readString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key]
  if (typeof value !== "string" || value.trim() === "") return null
  return value
}

function isImageId(value: string): value is Lesson5TeachingImageId {
  return (LESSON5_TEACHING_IMAGE_IDS as readonly string[]).includes(value)
}

function isCaseId(value: string): value is Lesson5TeachingCaseId {
  return (LESSON5_TEACHING_CASE_IDS as readonly string[]).includes(value)
}

export function readLesson5PublicBase(): string {
  const raw = typeof import.meta !== "undefined" && import.meta.env?.BASE_URL
    ? import.meta.env.BASE_URL
    : "/"
  return raw || "/"
}

/** 只接受站内基路径。拒绝技能目录、计划目录和路径穿越。 */
export function sanitizeLesson5TeachingBase(rawBase: string): string | null {
  const trimmed = rawBase.trim() || "/"
  if (
    trimmed.includes("..")
    || trimmed.includes("\\")
    || trimmed.includes("://")
    || trimmed.includes(".cursor")
    || trimmed.includes("build_Plan")
  ) {
    return null
  }
  if (trimmed !== "/" && !trimmed.startsWith("/")) return null
  return trimmed
}

export function lesson5TeachingJsonUrl(fileName: string, baseUrl?: string): string | null {
  if (!(JSON_FILES as readonly string[]).includes(fileName)) return null
  const base = sanitizeLesson5TeachingBase(baseUrl ?? readLesson5PublicBase())
  if (!base) return null
  const prefix = base === "/" ? "" : base.replace(/\/+$/, "")
  return `${prefix}${LESSON5_COMPARISONS_PUBLIC_BASE}/${fileName}`
}

function variantUrl(baseUrl: string, path: string, sha256: string): string {
  const prefix = baseUrl === "/" ? "" : baseUrl.replace(/\/+$/, "")
  return `${prefix}${LESSON5_COMPARISONS_PUBLIC_BASE}/${path}?v=${sha256.slice(0, 12)}`
}

function parseVariant(
  raw: unknown,
  kind: "thumb" | "web",
  baseUrl: string,
): Lesson5TeachingVariant | null {
  if (!isRecord(raw)) return null
  const path = readString(raw, "path")
  const width = raw.width
  const height = raw.height
  const bytes = raw.bytes
  const sha256 = readString(raw, "sha256")?.toLowerCase() ?? null
  const expected = kind === "thumb" ? 256 : 768
  if (
    !path
    || !RELATIVE_WEBP_RE.test(path)
    || !path.startsWith(`${kind}/`)
    || typeof width !== "number"
    || width !== expected
    || typeof height !== "number"
    || height !== expected
    || typeof bytes !== "number"
    || !Number.isInteger(bytes)
    || bytes < 1
    || !sha256
    || !SHA256_HEX_RE.test(sha256)
  ) {
    return null
  }
  return { path, width, height, bytes, sha256, url: variantUrl(baseUrl, path, sha256) }
}

function parseImageList(raw: unknown, baseUrl: string): Record<Lesson5TeachingImageId, Lesson5TeachingImage> | null {
  if (!Array.isArray(raw)) return null
  const images = {} as Record<Lesson5TeachingImageId, Lesson5TeachingImage>
  for (const item of raw) {
    if (!isRecord(item)) return null
    const id = readString(item, "id")
    const label = readString(item, "label")
    const alt = readString(item, "alt")
    const source = item.source
    if (!id || !isImageId(id) || !label || !alt || !isRecord(source)) return null
    const sourceKind = source.kind
    if (sourceKind !== "existing-teacher-art" && sourceKind !== "fictional-teaching-reconstruction") return null
    const thumb = parseVariant(item.thumb, "thumb", baseUrl)
    const web = parseVariant(item.web, "web", baseUrl)
    if (!thumb || !web || images[id]) return null
    images[id] = { id, label, alt, sourceKind, thumb, web }
  }
  for (const id of LESSON5_TEACHING_IMAGE_IDS) {
    if (!images[id]) return null
  }
  return images
}

function parseIdList(value: unknown): Lesson5TeachingImageId[] | null {
  if (!Array.isArray(value) || value.length === 0) return null
  const list: Lesson5TeachingImageId[] = []
  for (const item of value) {
    if (typeof item !== "string" || !isImageId(item)) return null
    list.push(item)
  }
  return list
}

function parseCases(
  raw: unknown,
  images: Record<Lesson5TeachingImageId, Lesson5TeachingImage>,
): Lesson5TeachingCase[] | null {
  if (!Array.isArray(raw)) return null
  const cases: Lesson5TeachingCase[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (!isRecord(item)) return null
    const id = readString(item, "id")
    const title = readString(item, "title")
    const mode = readString(item, "mode")
    const before = readString(item, "before")
    const after = readString(item, "after")
    const preferred = readString(item, "preferred")
    const question = readString(item, "question")
    const observe = readString(item, "observe")
    const change = readString(item, "change")
    const decision = readString(item, "decision")
    const stages = item.stage
    if (
      !id || !isCaseId(id) || seen.has(id) || !title || !mode
      || !before || !isImageId(before) || !images[before]
      || !after || !isImageId(after) || !images[after]
      || before === after
      || !preferred || !isImageId(preferred)
      || (preferred !== before && preferred !== after)
      || !question || !observe || !change || !decision
      || !Array.isArray(stages) || stages.length === 0
      || stages.some(stage => typeof stage !== "number")
    ) {
      return null
    }
    seen.add(id)
    const strip = item.strip === undefined ? null : parseIdList(item.strip)
    const teachingOrder = item.teachingOrder === undefined ? null : parseIdList(item.teachingOrder)
    const productionOrder = item.productionOrder === undefined ? null : parseIdList(item.productionOrder)
    if (item.strip !== undefined && !strip) return null
    if (item.teachingOrder !== undefined && (!teachingOrder || teachingOrder.length !== 2)) return null
    if (item.productionOrder !== undefined && !productionOrder) return null
    const reconstruction = images[before].sourceKind === "fictional-teaching-reconstruction"
    cases.push({
      id,
      title,
      mode,
      before,
      after,
      preferred,
      question,
      observe,
      change,
      decision,
      stages: stages as number[],
      strip,
      teachingOrder: teachingOrder ? [teachingOrder[0], teachingOrder[1]] : null,
      productionOrder,
      reconstruction,
    })
  }
  if (cases.length !== LESSON5_TEACHING_CASE_IDS.length) return null
  for (const id of LESSON5_TEACHING_CASE_IDS) {
    if (!seen.has(id)) return null
  }
  const lamp = cases.find(item => item.id === "lamp")
  if (!lamp?.strip || lamp.strip.length !== 4 || !lamp.teachingOrder || lamp.preferred !== "lamp-turn") return null
  return cases
}

function parsePromptFile(raw: unknown): Record<string, Lesson5TeachingPromptSheet> | null {
  if (!isRecord(raw) || !Array.isArray(raw.sheets)) return null
  const prompts: Record<string, Lesson5TeachingPromptSheet> = {}
  for (const item of raw.sheets) {
    if (!isRecord(item)) return null
    const id = readString(item, "id")
    const actualProductionPrompt = readString(item, "actualProductionPrompt")
    const inputs = item.recordedProductionInputs
    if (!id || !actualProductionPrompt || !Array.isArray(inputs)) return null
    const recordedProductionInputs: string[] = []
    for (const entry of inputs) {
      if (typeof entry !== "string") return null
      recordedProductionInputs.push(entry)
    }
    prompts[id] = { id, actualProductionPrompt, recordedProductionInputs }
  }
  if (!prompts.shore || !prompts.letter) return null
  if (prompts.shore.recordedProductionInputs.length !== 0 || prompts.letter.recordedProductionInputs.length !== 0) {
    return null
  }
  return prompts
}

function parseProductionFile(raw: unknown): Record<string, Lesson5TeachingProductionRecord> | null {
  if (!isRecord(raw) || typeof raw.notice !== "string" || !Array.isArray(raw.records)) return null
  const records: Record<string, Lesson5TeachingProductionRecord> = {}
  for (const item of raw.records) {
    if (!isRecord(item)) return null
    const asset = readString(item, "asset")
    const note = readString(item, "note")
    const prompt = item.actualProductionPrompt
    const inputs = item.recordedProductionInputs
    if (!asset || !note) return null
    if (prompt !== null && typeof prompt !== "string") return null
    let recordedProductionInputs: string[] | null = null
    if (inputs === null) recordedProductionInputs = null
    else if (Array.isArray(inputs) && inputs.every(entry => typeof entry === "string")) {
      recordedProductionInputs = inputs
    } else return null
    records[asset] = {
      asset,
      actualProductionPrompt: prompt,
      recordedProductionInputs,
      note,
    }
  }
  for (const asset of ["turn", "turn-bright", "ending"]) {
    if (!records[asset]) return null
  }
  return records
}

export function parseLesson5TeachingCatalog(
  catalog: unknown,
  prompts: unknown,
  production: unknown,
  baseUrl: string,
): Lesson5TeachingBundle | null {
  const safeBase = sanitizeLesson5TeachingBase(baseUrl)
  if (!safeBase || !isRecord(catalog)) return null
  const imagesById = parseImageList(catalog.images, safeBase)
  if (!imagesById) return null
  const cases = parseCases(catalog.cases, imagesById)
  const promptsById = parsePromptFile(prompts)
  const productionByAsset = parseProductionFile(production)
  if (!cases || !promptsById || !productionByAsset) return null
  const casesById = {} as Record<Lesson5TeachingCaseId, Lesson5TeachingCase>
  for (const item of cases) casesById[item.id] = item
  return { imagesById, cases, casesById, promptsById, productionByAsset }
}

export async function verifyLesson5TeachingBytes(
  bytes: Uint8Array,
  expected: Pick<Lesson5TeachingVariant, "width" | "height" | "bytes" | "sha256">,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (bytes.byteLength !== expected.bytes) return { ok: false, reason: "字节数与清单不符" }
  const sniff = sniffImageMime(bytes)
  if (!sniff.ok || sniff.mime !== "image/webp") return { ok: false, reason: "不是 WebP" }
  const header = readImageHeader(bytes, "image/webp")
  if (!header || header.width !== expected.width || header.height !== expected.height) {
    return { ok: false, reason: `尺寸不是 ${expected.width}×${expected.height}` }
  }
  const digest = await sha256Hex(bytes)
  if (digest !== expected.sha256) return { ok: false, reason: "SHA-256 与清单不符" }
  return { ok: true }
}

export async function loadLesson5TeachingCatalog(options?: {
  baseUrl?: string
  fetchImpl?: typeof fetch
}): Promise<LoadLesson5TeachingCatalogResult> {
  const baseUrl = options?.baseUrl ?? readLesson5PublicBase()
  const fetchImpl = options?.fetchImpl ?? fetch
  const missingAssets: string[] = []
  const loaded: Partial<Record<typeof JSON_FILES[number], unknown>> = {}

  await Promise.all(JSON_FILES.map(async (fileName) => {
    const url = lesson5TeachingJsonUrl(fileName, baseUrl)
    if (!url) {
      missingAssets.push(fileName)
      return
    }
    try {
      const response = await fetchImpl(url)
      if (!response.ok) {
        missingAssets.push(`${fileName}（HTTP ${response.status}）`)
        return
      }
      loaded[fileName] = await response.json()
    } catch {
      missingAssets.push(fileName)
    }
  }))

  if (missingAssets.length > 0) {
    return {
      ok: false,
      message: `课时 5 教学对照清单没有读全：${missingAssets.join("、")}。`,
      missingAssets,
    }
  }

  const bundle = parseLesson5TeachingCatalog(
    loaded["catalog.json"],
    loaded["generation-prompts.json"],
    loaded["teacher-production.json"],
    baseUrl,
  )
  if (!bundle) {
    return {
      ok: false,
      message: "课时 5 教学对照清单格式没有通过核对。",
      missingAssets: ["catalog.json"],
    }
  }
  return { ok: true, bundle }
}

export function lesson5PairImageIds(
  teachingCase: Lesson5TeachingCase,
  sameImage: boolean,
): [Lesson5TeachingImageId, Lesson5TeachingImageId] {
  if (sameImage) return [teachingCase.before, teachingCase.before]
  if (teachingCase.teachingOrder) return teachingCase.teachingOrder
  return [teachingCase.before, teachingCase.after]
}

export function lesson5LampStripIds(
  placedTurnId: "lamp-turn" | "lamp-turn-bright",
): [Lesson5TeachingImageId, Lesson5TeachingImageId, Lesson5TeachingImageId, Lesson5TeachingImageId] {
  return ["lamp-opening", "lamp-development", placedTurnId, "lamp-ending"]
}

/** 教学演示不写学生轮次。同一张图再传一次也仍是 0。 */
export function lesson5TeacherDemoRoundCount(): 0 {
  return 0
}

export function reduceLesson5TeacherDemo(
  state: Lesson5TeacherDemoState,
  action: Lesson5TeacherDemoAction,
): Lesson5TeacherDemoState {
  switch (action.type) {
    case "switch-case":
      if (!isCaseId(action.caseId) || state.caseId === action.caseId) return state
      return { ...state, caseId: action.caseId, caseHeld: true, notesOpen: false, descriptionsOpen: false, sameImageDrill: false }
    case "follow-step": {
      // 第一次进入仍按关卡默认选案例；之后跨关沿用屏幕上这一组，直到手动切换。
      if (state.caseHeld) return state
      const caseId = LESSON5_TEACHER_CASE_BY_STEP[action.stepId]
      if (!caseId || state.caseId === caseId) return { ...state, caseHeld: true }
      return { ...state, caseId, caseHeld: true, notesOpen: false, descriptionsOpen: false }
    }
    case "toggle-notes":
      return { ...state, notesOpen: !state.notesOpen }
    case "toggle-descriptions":
      return { ...state, descriptionsOpen: !state.descriptionsOpen }
    case "toggle-quality":
      return { ...state, highQuality: !state.highQuality }
    case "place-turn":
      return {
        ...state,
        caseId: "lamp",
        placedTurnId: action.imageId,
        stripVisible: true,
        keptOld: false,
        sameImageDrill: false,
      }
    case "keep-old":
      return {
        ...state,
        caseId: "lamp",
        placedTurnId: "lamp-turn",
        stripVisible: true,
        keptOld: true,
        sameImageDrill: false,
      }
    case "same-image":
      return { ...state, sameImageDrill: true }
    case "reset-case":
      return { ...LESSON5_TEACHER_DEMO_INITIAL, caseId: state.caseId, caseHeld: state.caseHeld }
    default:
      return state
  }
}

export function describeLesson5TeacherDemo(
  state: Lesson5TeacherDemoState,
  catalogReady: boolean,
): Lesson5TeacherStatusItem[] {
  const material: Lesson5TeacherStatusItem = catalogReady
    ? { label: "对照素材", level: "材料齐全", fact: "三组清单已经读到。图片只加载当前打开的一组。" }
    : { label: "对照素材", level: "待补充", fact: "清单还没读到，可以重试。图片先不请求。" }
  let choice: Lesson5TeacherStatusItem
  if (state.sameImageDrill) {
    choice = { label: "同一张再传", level: "待补充", fact: "两处是同一张图，这一对不计成一轮。" }
  } else if (state.keptOld) {
    choice = { label: "这一轮选择", level: "需教师判断", fact: "试过另一版之后，教学四格仍用正式的转。系统不打分。" }
  } else if (state.stripVisible && state.placedTurnId === "lamp-turn-bright") {
    choice = { label: "这一轮选择", level: "需教师判断", fact: "过亮的转已经放进教学四格。要不要留它，由老师看画面判断。" }
  } else if (state.stripVisible) {
    choice = { label: "这一轮选择", level: "需教师判断", fact: "正式的转放在教学四格里。是不是更清楚，由老师判断。" }
  } else {
    choice = { label: "放回四格", level: "待补充", fact: "还没把灯这组的某一版放回教学四格。" }
  }
  return [material, choice]
}

export function lesson5ProductionLookup(
  bundle: Lesson5TeachingBundle,
  imageId: Lesson5TeachingImageId,
): { prompt: string | null; inputsLabel: string; note: string } | null {
  const asset = LAMP_PRODUCTION_ASSET[imageId]
  if (asset) {
    const record = bundle.productionByAsset[asset]
    if (!record) return null
    const inputsLabel = record.recordedProductionInputs === null
      ? "制作附图未完整留存"
      : record.recordedProductionInputs.length === 0
        ? "确认未附参考图"
        : `制作输入：${record.recordedProductionInputs.join("、")}`
    return { prompt: record.actualProductionPrompt, inputsLabel, note: record.note }
  }
  const sheetId = imageId.startsWith("shore-") ? "shore" : imageId.startsWith("letter-") ? "letter" : null
  if (!sheetId) return null
  const sheet = bundle.promptsById[sheetId]
  if (!sheet) return null
  return {
    prompt: sheet.actualProductionPrompt,
    inputsLabel: "确认未附参考图",
    note: "这是一次教学重构，A/B 来自同一张双联画，不是学生先后生成的两次记录。",
  }
}
