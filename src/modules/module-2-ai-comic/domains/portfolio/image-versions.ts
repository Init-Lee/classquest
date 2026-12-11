/**
 * 文件说明：模块 2 图片版本构造、上传上下文捕获冻结与资产库存追加纯函数。
 * 职责：把新的图片版本连同其原图、主图和实际附图资产编号加入档案库存（按哈希去重，不自动改写选图指针）；提供课时 2、3、4、5 的上传上下文冻结。课时 5 上传标记为 lesson5-upload，不能冒用 lesson4-upload。不依赖任何 IO、React 或 IndexedDB。
 * 更新触发：图片版本字段、库存去重规则、课时 2/3/4/5 版本来源与生成上下文抄录规则、出图轮次选择或版本编号唯一性规则变化时，需要同步更新本文件、image-submit.ts、validate.ts 与相关回归测试。
 */

import type {
  Module2CreateLesson3ImageCaptureInput,
  Module2CreateLesson4ImageCaptureInput,
  Module2CreateLesson5ImageCaptureInput,
  Module2ImageUploadCapture,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import {
  snapshotModule2Lesson2Settings,
  snapshotModule2Lesson2Storyboard,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  describeModule2Lesson4RoundDrift,
  resolveModule2Lesson4UploadBasis,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import {
  inspectModule2Lesson5RoundDrift,
  resolveModule2Lesson5UploadBasis,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-update"
import {
  dedupeLesson4SourceAssetIds,
  lesson4SourcePointerKey,
  pointerFromRoundSource,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  getModule2Lesson3EffectiveReferenceVersion,
  normalizeModule2Lesson3Text,
  snapshotModule2Lesson3EffectiveSettings,
  snapshotModule2Lesson3Sentences,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  MODULE2_LESSON3_SLOTS,
  MODULE2_LESSON4_SLOTS,
  MODULE2_LESSON5_SLOTS,
  type AssetId,
  type ImageVersion,
  type Lesson2GenerationContext,
  type Lesson2SettingsSnapshot,
  type Lesson3GenerationContext,
  type Lesson3PanelSlot,
  type Lesson4GenerationContext,
  type Lesson4PanelSlot,
  type Lesson4SourcePointer,
  type Lesson5GenerationContext,
  type Lesson5PanelSlot,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { MODULE2_FIELD_LIMITS } from "@/modules/module-2-ai-comic/domains/portfolio/validate"

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/
const ASSET_ID_PATTERN = /^sha256:[0-9a-f]{64}$/
const EMBEDDED_BINARY_PATTERN = /^\s*(?:data:|blob:)/i
const MAX_REFERENCE_ASSET_IDS = 20

export interface AddImageVersionResult {
  portfolio: Module2Portfolio
  /** 本次真正新增到库存的资产编号（已在库存中的不计入）。 */
  addedAssetIds: AssetId[]
}

/** 课时 3 单张漫画图点击“确认记录并保存这张”时的前置校验输入。 */
export interface Module2Lesson3UploadInput {
  /** 仅允许 "opening" | "development"，严禁借用 character-reference 或其他槽位。 */
  slot: Lesson3PanelSlot
  /** 学生从外部工具逐张核对后的本图实际提示词（必须非空；空白拒绝提交）。 */
  prompt: string
  /** 学生点击确认保存时的非空 ISO 8601 时间字符串（必填）。 */
  promptConfirmedAt: string
  /** 仅包含本次实际附给外部工具的参考图资产 ID；未附图传 [] 或省略，绝不默认自动填入可用参考图。 */
  referenceAssetIds?: readonly AssetId[]
  /** 外部绘图工具名称（选填，可空，自动清洗首尾空白）。 */
  toolName?: string
  /** 兼容别名：未传 toolName 时读取 toolLabel。 */
  toolLabel?: string
  /** 选填备注。 */
  note?: string
  /** 默认为 true（写入活动档案）；开发夹具可设为 false。 */
  activate?: boolean
}

export type Module2Lesson3ValidatedUploadSpec =
  | { ok: true; value: Module2CreateLesson3ImageCaptureInput }
  | { ok: false; message: string }

/** 判断槽位是否为合法的课时 3 起/承面板槽位。 */
export function isModule2Lesson3PanelSlot(slot: unknown): slot is Lesson3PanelSlot {
  return typeof slot === "string" && (MODULE2_LESSON3_SLOTS as readonly string[]).includes(slot)
}

/** 判断是否为非空且格式合法的 ISO 8601 时间字符串（与 validate.ts 口径一致）。 */
export function isValidModule2IsoTimestamp(value: unknown): value is string {
  return typeof value === "string"
    && ISO_DATE_PATTERN.test(value)
    && !Number.isNaN(Date.parse(value))
}

function cloneSettingsSnapshot(settings: Lesson2SettingsSnapshot): Lesson2SettingsSnapshot {
  return {
    characterLabel: settings.characterLabel,
    traits: [...settings.traits],
    visualWords: [...settings.visualWords],
    paletteHexes: [...settings.paletteHexes],
    referenceStyleId: settings.referenceStyleId,
    supportingNote: settings.supportingNote,
  }
}

/** 深拷贝课时 2 生成上下文快照，隔绝外部对象与数组引用突变。 */
export function cloneModule2Lesson2GenerationContext(
  context: Lesson2GenerationContext,
): Lesson2GenerationContext {
  return {
    sourceSnapshotId: context.sourceSnapshotId,
    storyboardSnapshot: {
      opening: context.storyboardSnapshot.opening,
      development: context.storyboardSnapshot.development,
      turn: context.storyboardSnapshot.turn,
      ending: context.storyboardSnapshot.ending,
    },
    settingsSnapshot: cloneSettingsSnapshot(context.settingsSnapshot),
  }
}

/** 深拷贝课时 3 生成上下文快照，隔绝异步图片准备期间外部草稿、页签或设定变化引起的引用污染。 */
export function cloneModule2Lesson3GenerationContext(
  context: Lesson3GenerationContext,
): Lesson3GenerationContext {
  return {
    sourceSnapshotId: context.sourceSnapshotId,
    slot: context.slot,
    sentencesSnapshot: {
      opening: context.sentencesSnapshot.opening,
      development: context.sentencesSnapshot.development,
    },
    settingsSnapshot: cloneSettingsSnapshot(context.settingsSnapshot),
    sceneDescriptionSnapshot: context.sceneDescriptionSnapshot,
    availableReference: context.availableReference
      ? {
          versionId: context.availableReference.versionId,
          mainAssetId: context.availableReference.mainAssetId,
        }
      : null,
    confirmedAt: context.confirmedAt,
  }
}

/** 深拷贝课时 4 生成上下文，隔绝上传排队期间外部轮次或勾选被改掉。 */
export function cloneModule2Lesson4GenerationContext(
  context: Lesson4GenerationContext,
): Lesson4GenerationContext {
  return {
    sourceSnapshotId: context.sourceSnapshotId,
    slot: context.slot,
    sceneSentence: context.sceneSentence,
    sceneDescription: context.sceneDescription,
    settingsSnapshot: cloneSettingsSnapshot(context.settingsSnapshot),
    availableSources: context.availableSources.map(source => ({ ...source })),
    attachedSources: context.attachedSources.map(source => ({ ...source })),
    roundId: context.roundId,
    confirmedAt: context.confirmedAt,
  }
}

/** 深拷贝完整上传捕获载荷（按判别来源处理各自上下文与参考图数组）。 */
export function cloneModule2Lesson5GenerationContext(
  context: Lesson5GenerationContext,
): Lesson5GenerationContext {
  return {
    ...context,
    attachedAssetIds: [...context.attachedAssetIds],
  }
}

export function cloneModule2ImageUploadCapture<T extends Module2ImageUploadCapture>(capture: T): T {
  if (capture.origin === "lesson5-upload") {
    return {
      ...capture,
      referenceAssetIds: [...capture.referenceAssetIds],
      lesson5Context: cloneModule2Lesson5GenerationContext(capture.lesson5Context),
    } as T
  }
  if (capture.origin === "lesson4-upload") {
    return {
      ...capture,
      referenceAssetIds: [...capture.referenceAssetIds],
      lesson4Context: cloneModule2Lesson4GenerationContext(capture.lesson4Context),
    } as T
  }
  if (capture.origin === "lesson3-upload") {
    return {
      ...capture,
      referenceAssetIds: [...capture.referenceAssetIds],
      lesson3Context: cloneModule2Lesson3GenerationContext(capture.lesson3Context),
    } as T
  }
  return {
    ...capture,
    referenceAssetIds: [...capture.referenceAssetIds],
    lesson2Context: cloneModule2Lesson2GenerationContext(capture.lesson2Context),
  } as T
}

/**
 * 点击上传时抄下当前来源、四句和课时 2 设定。
 * 还没有来源时返回 null。课时 2 还没开始时，设定用空壳，不能写成旧版本。
 */
export function captureModule2Lesson2UploadContext(portfolio: Module2Portfolio): Lesson2GenerationContext | null {
  const sourceSnapshotId = portfolio.sourceSnapshot?.id
  if (!sourceSnapshotId) return null
  const empty = createModule2ImageGenerationContext(sourceSnapshotId)
  return cloneModule2Lesson2GenerationContext({
    sourceSnapshotId,
    storyboardSnapshot: snapshotModule2Lesson2Storyboard(portfolio),
    settingsSnapshot: portfolio.lesson2 ? snapshotModule2Lesson2Settings(portfolio.lesson2) : empty.settingsSnapshot,
  })
}

/** 给必须携带的生成上下文一个空语义壳。调用方仍要填入真实来源编号，不能拿它冒充旧版本。 */
export function createModule2ImageGenerationContext(sourceSnapshotId: string): Lesson2GenerationContext {
  return {
    sourceSnapshotId,
    storyboardSnapshot: { opening: "", development: "", turn: "", ending: "" },
    settingsSnapshot: {
      characterLabel: "",
      traits: [],
      visualWords: [],
      paletteHexes: [],
      referenceStyleId: null,
      supportingNote: "",
    },
  }
}

/**
 * 课时 3 点击“确认记录并保存这张”时冻结当时的生成上下文快照（深拷贝）：
 * - 抄录当时的 sourceSnapshotId、slot（仅 opening | development）、起承两句快照、共同设定快照、该格画面描述快照、当时可用参考图（versionId / mainAssetId）与确认时间；
 * - 若尚无小说来源、slot 非法或 confirmedAt 不是合法 ISO 时间，返回 null。
 */
export function captureModule2Lesson3UploadContext(
  portfolio: Module2Portfolio,
  slot: Lesson3PanelSlot,
  confirmedAt: string = new Date().toISOString(),
): Lesson3GenerationContext | null {
  const sourceSnapshotId = portfolio.sourceSnapshot?.id
  if (!sourceSnapshotId) return null
  if (!isModule2Lesson3PanelSlot(slot)) return null
  if (!isValidModule2IsoTimestamp(confirmedAt)) return null

  const emptySettings = createModule2ImageGenerationContext(sourceSnapshotId).settingsSnapshot
  const availableRefVersion = getModule2Lesson3EffectiveReferenceVersion(portfolio)
  const rawDescription = portfolio.lesson3?.panels[slot].sceneDescription ?? ""

  return cloneModule2Lesson3GenerationContext({
    sourceSnapshotId,
    slot,
    sentencesSnapshot: snapshotModule2Lesson3Sentences(portfolio),
    settingsSnapshot: snapshotModule2Lesson3EffectiveSettings(portfolio) ?? emptySettings,
    sceneDescriptionSnapshot: normalizeModule2Lesson3Text(rawDescription),
    availableReference: availableRefVersion
      ? {
          versionId: availableRefVersion.id,
          mainAssetId: availableRefVersion.mainAssetId,
        }
      : null,
    confirmedAt,
  })
}

/**
 * 在发起异步图片准备之前，同步校验并冻结课时 3 面板图片上传输入：
 * - 拒绝非 opening / development 的非法 slot；
 * - 拒绝空白、超长或含 data:/blob: 临时地址的实际提示词；
 * - 拒绝缺失或非法的 promptConfirmedAt；
 * - referenceAssetIds 默认空数组 []，绝不因为可用参考图存在而自动填入；若显式传入则去重并校验必须存在于本档案 assetIds 库存中；
 * - toolName 选填并自动 trim；深拷贝冻结 lesson3Context。
 */
export function validateAndFreezeModule2Lesson3UploadInput(
  portfolio: Module2Portfolio | null,
  input: Module2Lesson3UploadInput,
): Module2Lesson3ValidatedUploadSpec {
  if (!portfolio || !portfolio.sourceSnapshot?.id) {
    return { ok: false, message: "请先确认这一课的小说，再选择图片。" }
  }
  if (!isModule2Lesson3PanelSlot(input.slot)) {
    return { ok: false, message: "课时 3 只能上传“起”或“承”两格的漫画图片。" }
  }
  if (typeof input.prompt !== "string" || normalizeModule2Lesson3Text(input.prompt) === "") {
    return { ok: false, message: "请先核对并填写这张图实际使用的提示词，不能为空。" }
  }
  if (input.prompt.length > MODULE2_FIELD_LIMITS.prompt) {
    return { ok: false, message: `实际提示词不能超过 ${MODULE2_FIELD_LIMITS.prompt} 个字。` }
  }
  if (EMBEDDED_BINARY_PATTERN.test(input.prompt)) {
    return { ok: false, message: "实际提示词中不能包含图片数据或临时地址。" }
  }
  if (!isValidModule2IsoTimestamp(input.promptConfirmedAt)) {
    return { ok: false, message: "缺少有效的提示词核对时间，请重新确认后再保存。" }
  }

  const rawTool = input.toolName ?? input.toolLabel ?? ""
  if (typeof rawTool !== "string") {
    return { ok: false, message: "外部工具名称格式不正确。" }
  }
  const cleanedTool = rawTool.trim()
  if (cleanedTool.length > MODULE2_FIELD_LIMITS.toolLabel) {
    return { ok: false, message: `外部工具名称不能超过 ${MODULE2_FIELD_LIMITS.toolLabel} 个字。` }
  }

  const note = input.note ?? ""
  if (typeof note !== "string" || note.length > MODULE2_FIELD_LIMITS.note) {
    return { ok: false, message: `图片说明不能超过 ${MODULE2_FIELD_LIMITS.note} 个字。` }
  }
  if (EMBEDDED_BINARY_PATTERN.test(note)) {
    return { ok: false, message: "图片说明中不能包含图片数据或临时地址。" }
  }

  const frozenReferenceAssetIds: AssetId[] = []
  if (input.referenceAssetIds !== undefined) {
    if (!Array.isArray(input.referenceAssetIds)) {
      return { ok: false, message: "参考图记录格式不正确。" }
    }
    const inventory = new Set(portfolio.assetIds)
    const seen = new Set<AssetId>()
    for (const rawId of input.referenceAssetIds) {
      if (typeof rawId !== "string" || !ASSET_ID_PATTERN.test(rawId) || !inventory.has(rawId)) {
        return { ok: false, message: "勾选的参考图不在当前作品中，请重新核对本次实际附给工具的参考图。" }
      }
      if (seen.has(rawId)) continue
      seen.add(rawId)
      frozenReferenceAssetIds.push(rawId)
    }
    if (frozenReferenceAssetIds.length > MAX_REFERENCE_ASSET_IDS) {
      return { ok: false, message: "单张图片记录的参考图数量超出限制。" }
    }
  }

  const lesson3Context = captureModule2Lesson3UploadContext(portfolio, input.slot, input.promptConfirmedAt)
  if (!lesson3Context) {
    return { ok: false, message: "暂时无法读取当前作品设定，请刷新页面后重试。" }
  }

  return {
    ok: true,
    value: {
      origin: "lesson3-upload",
      slot: input.slot,
      sourceSnapshotId: lesson3Context.sourceSnapshotId,
      prompt: input.prompt,
      promptConfirmedAt: input.promptConfirmedAt,
      referenceAssetIds: frozenReferenceAssetIds,
      toolLabel: cleanedTool,
      note,
      activate: input.activate ?? true,
      lesson3Context,
    },
  }
}

/** 课时 2 上传必须自带生成上下文，标记为 lesson2-upload，且 lesson3Context 与 promptConfirmedAt 固定为 null。 */
export function buildModule2Lesson2ImageVersion(
  version: Omit<ImageVersion, "recordOrigin" | "lesson2Context" | "lesson3Context" | "promptConfirmedAt" | "lesson4Context" | "lesson5Context"> & {
    lesson2Context: Lesson2GenerationContext
  },
): ImageVersion {
  return {
    ...version,
    referenceAssetIds: [...version.referenceAssetIds],
    recordOrigin: "lesson2-upload",
    lesson2Context: cloneModule2Lesson2GenerationContext(version.lesson2Context),
    lesson3Context: null,
    promptConfirmedAt: null,
    lesson4Context: null,
    lesson5Context: null,
  }
}

/**
 * 课时 3 上传单格漫画图版本工厂：
 * - 强制 slot 只能为 "opening" | "development"，且与 lesson3Context.slot 一致；
 * - 强制 prompt 非空、promptConfirmedAt 为有效 ISO 时间字符串；
 * - 生成满足 v3 白名单校验的记录：recordOrigin = "lesson3-upload", lesson2Context = null, lesson3Context 深拷贝；
 * - referenceAssetIds 原样深拷贝去重（只保留本次实际附图的资产 ID，绝不自动补填）。
 */
export function buildModule2Lesson3ImageVersion(
  version: Omit<ImageVersion, "slot" | "recordOrigin" | "lesson2Context" | "lesson3Context" | "promptConfirmedAt" | "lesson4Context" | "lesson5Context"> & {
    slot: Lesson3PanelSlot
    lesson3Context: Lesson3GenerationContext
    promptConfirmedAt: string
  },
): ImageVersion {
  if (!isModule2Lesson3PanelSlot(version.slot)) {
    throw new Error(`课时 3 上传图片的槽位只能是 opening 或 development：${String(version.slot)}`)
  }
  if (!version.lesson3Context || version.lesson3Context.slot !== version.slot) {
    throw new Error("课时 3 生成上下文缺失或槽位与图片槽位不一致。")
  }
  if (normalizeModule2Lesson3Text(version.prompt) === "" || EMBEDDED_BINARY_PATTERN.test(version.prompt)) {
    throw new Error("课时 3 上传图片必须带有核对后的非空实际提示词。")
  }
  if (!isValidModule2IsoTimestamp(version.promptConfirmedAt) || !isValidModule2IsoTimestamp(version.lesson3Context.confirmedAt)) {
    throw new Error("课时 3 上传图片必须带有有效的提示词核对时间。")
  }
  const uniqueRefs: AssetId[] = []
  const seenRefs = new Set<AssetId>()
  for (const assetId of version.referenceAssetIds) {
    if (!ASSET_ID_PATTERN.test(assetId)) {
      throw new Error(`非法参考图资产编号：${assetId}`)
    }
    if (seenRefs.has(assetId)) continue
    seenRefs.add(assetId)
    uniqueRefs.push(assetId)
  }

  return {
    ...version,
    slot: version.slot,
    toolLabel: version.toolLabel.trim(),
    referenceAssetIds: uniqueRefs,
    recordOrigin: "lesson3-upload",
    lesson2Context: null,
    lesson3Context: cloneModule2Lesson3GenerationContext(version.lesson3Context),
    promptConfirmedAt: version.promptConfirmedAt,
    lesson4Context: null,
    lesson5Context: null,
  }
}

export function isModule2Lesson4PanelSlot(slot: unknown): slot is Lesson4PanelSlot {
  return typeof slot === "string" && (MODULE2_LESSON4_SLOTS as readonly string[]).includes(slot)
}

/** 课时 4 上传必须自带生成上下文。referenceAssetIds 由实际勾选来源去重，不由调用方另写一份。 */
export function buildModule2Lesson4ImageVersion(
  version: Omit<ImageVersion, "slot" | "recordOrigin" | "lesson2Context" | "lesson3Context" | "promptConfirmedAt" | "lesson4Context" | "lesson5Context" | "referenceAssetIds"> & {
    slot: Lesson4PanelSlot
    lesson4Context: Lesson4GenerationContext
    promptConfirmedAt: string
    referenceAssetIds?: readonly AssetId[]
  },
): ImageVersion {
  if (!isModule2Lesson4PanelSlot(version.slot)) {
    throw new Error(`课时 4 上传图片的槽位只能是 turn 或 ending：${String(version.slot)}`)
  }
  if (!version.lesson4Context || version.lesson4Context.slot !== version.slot) {
    throw new Error("课时 4 生成上下文缺失或槽位与图片槽位不一致。")
  }
  if (normalizeModule2Lesson3Text(version.prompt) === "" || EMBEDDED_BINARY_PATTERN.test(version.prompt)) {
    throw new Error("课时 4 上传图片必须带有核对后的非空实际提示词。")
  }
  if (!isValidModule2IsoTimestamp(version.promptConfirmedAt)) {
    throw new Error("课时 4 上传图片必须带有有效的提示词核对时间。")
  }
  const referenceAssetIds = dedupeLesson4SourceAssetIds(version.lesson4Context.attachedSources)
  return {
    ...version,
    slot: version.slot,
    toolLabel: version.toolLabel.trim(),
    referenceAssetIds,
    recordOrigin: "lesson4-upload",
    lesson2Context: null,
    lesson3Context: null,
    promptConfirmedAt: version.promptConfirmedAt,
    lesson4Context: cloneModule2Lesson4GenerationContext(version.lesson4Context),
    lesson5Context: null,
  }
}

export interface Module2Lesson4UploadInput {
  slot: Lesson4PanelSlot
  prompt: string
  promptConfirmedAt: string
  /** 学生实际勾选的来源。明确不附参考图时传 []。 */
  attachedSources: readonly Lesson4SourcePointer[]
  /** keep-original-round 按尚未核对的旧轮次保存；start-new-round 按当前选图另开一轮。 */
  roundDecision?: "keep-original-round" | "start-new-round"
  toolName?: string
  toolLabel?: string
  note?: string
  activate?: boolean
}

export type Module2Lesson4ValidatedUploadSpec =
  | { ok: true; value: Module2CreateLesson4ImageCaptureInput; portfolio: Module2Portfolio }
  | { ok: false; message: string }

function freezeLesson4Context(
  round: NonNullable<Module2Portfolio["lesson4"]>["panels"]["turn"]["pendingGenerationRound"],
  slot: Lesson4PanelSlot,
  attachedSources: readonly Lesson4SourcePointer[],
  confirmedAt: string,
): Lesson4GenerationContext | null {
  if (!round) return null
  return {
    sourceSnapshotId: round.sourceSnapshotId,
    slot,
    sceneSentence: round.sceneSentence,
    sceneDescription: round.sceneDescription,
    settingsSnapshot: cloneSettingsSnapshot(round.settingsSnapshot),
    availableSources: round.availableSources.map(pointerFromRoundSource),
    attachedSources: attachedSources.map(source => ({ ...source })),
    roundId: round.roundId,
    confirmedAt,
  }
}

/**
 * 上传前同步决定按哪一轮保存。
 * 当前选图和待核对轮次不一致时，不会悄悄改用新选图；调用方必须明确传入 roundDecision。
 */
export function validateAndFreezeModule2Lesson4UploadInput(
  portfolio: Module2Portfolio | null,
  input: Module2Lesson4UploadInput,
): Module2Lesson4ValidatedUploadSpec {
  if (!portfolio?.lesson4 || !portfolio.sourceSnapshot?.id) {
    return { ok: false, message: "请先开始课时 4，并确认这一课的小说。" }
  }
  if (!isModule2Lesson4PanelSlot(input.slot)) {
    return { ok: false, message: "课时 4 只能上传“转”或“合”的漫画图片。" }
  }
  if (typeof input.prompt !== "string" || normalizeModule2Lesson3Text(input.prompt) === "") {
    return { ok: false, message: "请先核对并填写这张图实际使用的提示词，不能为空。" }
  }
  if (input.prompt.length > MODULE2_FIELD_LIMITS.prompt) {
    return { ok: false, message: `实际提示词不能超过 ${MODULE2_FIELD_LIMITS.prompt} 个字。` }
  }
  if (EMBEDDED_BINARY_PATTERN.test(input.prompt)) {
    return { ok: false, message: "实际提示词中不能包含图片数据或临时地址。" }
  }
  if (!isValidModule2IsoTimestamp(input.promptConfirmedAt)) {
    return { ok: false, message: "缺少有效的提示词核对时间，请重新确认后再保存。" }
  }
  const rawTool = input.toolName ?? input.toolLabel ?? ""
  if (typeof rawTool !== "string" || rawTool.trim().length > MODULE2_FIELD_LIMITS.toolLabel) {
    return { ok: false, message: "外部工具名称格式不正确。" }
  }
  const note = input.note ?? ""
  if (typeof note !== "string" || note.length > MODULE2_FIELD_LIMITS.note || EMBEDDED_BINARY_PATTERN.test(note)) {
    return { ok: false, message: "图片说明不正确，或里面包含了图片数据。" }
  }
  if (!Array.isArray(input.attachedSources)) {
    return { ok: false, message: "参考图勾选记录格式不正确。" }
  }
  const decision = input.roundDecision ?? "keep-original-round"
  const drift = describeModule2Lesson4RoundDrift(portfolio, input.slot)
  if (drift.status === "drifted" && input.roundDecision === undefined) {
    return { ok: false, message: drift.message ?? "作画时的参考图和现在选的不一样，请确认按哪一轮保存。" }
  }
  const resolved = resolveModule2Lesson4UploadBasis(portfolio, input.slot, decision, input.promptConfirmedAt)
  if (!resolved.ok || !resolved.round) return { ok: false, message: resolved.ok ? "没能读取这一轮的作画依据。" : resolved.reason }
  const availableKeys = new Set(resolved.round.availableSources.map(source => lesson4SourcePointerKey(pointerFromRoundSource(source))))
  const seen = new Set<string>()
  for (const source of input.attachedSources) {
    const key = lesson4SourcePointerKey(source)
    if (seen.has(key)) return { ok: false, message: "同一张参考来源不用重复勾选。" }
    seen.add(key)
    if (!availableKeys.has(key)) {
      return { ok: false, message: "勾选的参考图不属于这一轮可以带上的画面。" }
    }
  }
  const lesson4Context = freezeLesson4Context(resolved.round, input.slot, input.attachedSources, input.promptConfirmedAt)
  if (!lesson4Context) return { ok: false, message: "暂时无法读取这一轮的作画依据，请重试。" }
  return {
    ok: true,
    portfolio: resolved.portfolio,
    value: {
      origin: "lesson4-upload",
      slot: input.slot,
      sourceSnapshotId: lesson4Context.sourceSnapshotId,
      prompt: input.prompt,
      promptConfirmedAt: input.promptConfirmedAt,
      referenceAssetIds: dedupeLesson4SourceAssetIds(lesson4Context.attachedSources),
      toolLabel: rawTool.trim(),
      note,
      activate: input.activate ?? true,
      lesson4Context,
    },
  }
}

export function isModule2Lesson5PanelSlot(slot: unknown): slot is Lesson5PanelSlot {
  return typeof slot === "string" && (MODULE2_LESSON5_SLOTS as readonly string[]).includes(slot)
}

export function buildModule2Lesson5ImageVersion(
  version: Omit<ImageVersion, "slot" | "recordOrigin" | "lesson2Context" | "lesson3Context" | "promptConfirmedAt" | "lesson4Context" | "lesson5Context" | "referenceAssetIds"> & {
    slot: Lesson5PanelSlot
    lesson5Context: Lesson5GenerationContext
    promptConfirmedAt: string
    referenceAssetIds?: readonly AssetId[]
  },
): ImageVersion {
  if (!isModule2Lesson5PanelSlot(version.slot)) {
    throw new Error(`课时 5 上传图片的槽位只能是起承转合：${String(version.slot)}`)
  }
  if (version.lesson5Context.slot !== version.slot) {
    throw new Error("课时 5 生成上下文缺失或槽位与图片槽位不一致。")
  }
  if (normalizeModule2Lesson3Text(version.prompt) === "" || EMBEDDED_BINARY_PATTERN.test(version.prompt)) {
    throw new Error("课时 5 上传图片必须带有核对后的非空实际提示词。")
  }
  if (!isValidModule2IsoTimestamp(version.promptConfirmedAt)) {
    throw new Error("课时 5 上传图片必须带有有效的提示词核对时间。")
  }
  const referenceAssetIds = version.lesson5Context.noReferenceAttached
    ? []
    : [...new Set(version.lesson5Context.attachedAssetIds)]
  return {
    ...version,
    slot: version.slot,
    toolLabel: version.toolLabel.trim(),
    referenceAssetIds,
    recordOrigin: "lesson5-upload",
    lesson2Context: null,
    lesson3Context: null,
    promptConfirmedAt: version.promptConfirmedAt,
    lesson4Context: null,
    lesson5Context: cloneModule2Lesson5GenerationContext({
      ...version.lesson5Context,
      attachedAssetIds: referenceAssetIds,
    }),
  }
}

export interface Module2Lesson5UploadInput {
  slot: Lesson5PanelSlot
  prompt: string
  promptConfirmedAt: string
  attachedAssetIds: readonly AssetId[]
  noReferenceAttached: boolean
  roundDecision?: "keep-original-round" | "start-new-round"
  toolName?: string
  toolLabel?: string
  note?: string
  activate?: boolean
}

export type Module2Lesson5ValidatedUploadSpec =
  | { ok: true; value: Module2CreateLesson5ImageCaptureInput; portfolio: Module2Portfolio }
  | { ok: false; message: string }

export function validateAndFreezeModule2Lesson5UploadInput(
  portfolio: Module2Portfolio | null,
  input: Module2Lesson5UploadInput,
): Module2Lesson5ValidatedUploadSpec {
  if (!portfolio?.lesson5 || !portfolio.sourceSnapshot?.id) {
    return { ok: false, message: "请先从我的四格开始，再上传修改后的画面。" }
  }
  if (!isModule2Lesson5PanelSlot(input.slot)) {
    return { ok: false, message: "课时 5 只能上传起、承、转、合其中一格的漫画图片。" }
  }
  if (typeof input.prompt !== "string" || normalizeModule2Lesson3Text(input.prompt) === "") {
    return { ok: false, message: "请先核对并填写这张图实际使用的提示词，不能为空。" }
  }
  if (input.prompt.length > MODULE2_FIELD_LIMITS.prompt || EMBEDDED_BINARY_PATTERN.test(input.prompt)) {
    return { ok: false, message: "实际提示词过长，或里面包含了图片数据。" }
  }
  if (!isValidModule2IsoTimestamp(input.promptConfirmedAt)) {
    return { ok: false, message: "缺少有效的提示词核对时间，请重新确认后再保存。" }
  }
  const rawTool = input.toolName ?? input.toolLabel ?? ""
  if (typeof rawTool !== "string" || rawTool.trim().length > MODULE2_FIELD_LIMITS.toolLabel) {
    return { ok: false, message: "外部工具名称格式不正确。" }
  }
  const note = input.note ?? ""
  if (typeof note !== "string" || note.length > MODULE2_FIELD_LIMITS.note || EMBEDDED_BINARY_PATTERN.test(note)) {
    return { ok: false, message: "图片说明不正确，或里面包含了图片数据。" }
  }
  if (!Array.isArray(input.attachedAssetIds) || typeof input.noReferenceAttached !== "boolean") {
    return { ok: false, message: "请明确这一轮有没有把参考图交给外部工具。" }
  }
  if (input.noReferenceAttached && input.attachedAssetIds.length > 0) {
    return { ok: false, message: "已经勾了参考图，就不能再选「本次未附参考图」。" }
  }
  if (!input.noReferenceAttached && input.attachedAssetIds.length === 0) {
    return { ok: false, message: "如果这轮没有附参考图，请勾选「本次未附参考图」。" }
  }
  const drift = inspectModule2Lesson5RoundDrift(portfolio)
  if (drift.status === "drifted" && input.roundDecision === undefined) {
    return { ok: false, message: drift.message ?? "作画时的画面和现在选的不一样，请确认按哪一轮保存。" }
  }
  const decision = input.roundDecision ?? "keep-original-round"
  const resolved = resolveModule2Lesson5UploadBasis(portfolio, input.slot, decision, input.promptConfirmedAt)
  if (!resolved.ok || !resolved.round) {
    return { ok: false, message: resolved.ok ? "没能读取这一轮的作画依据。" : resolved.reason }
  }
  if (resolved.round.slot !== input.slot) {
    return { ok: false, message: "这一轮依据的格子和正在上传的格子不一致。" }
  }
  const inventory = new Set(portfolio.assetIds)
  const attached: AssetId[] = []
  const seen = new Set<string>()
  for (const assetId of input.attachedAssetIds) {
    if (typeof assetId !== "string" || !ASSET_ID_PATTERN.test(assetId) || !inventory.has(assetId)) {
      return { ok: false, message: "勾选的参考图不在当前作品中，请重新核对。" }
    }
    if (seen.has(assetId)) continue
    seen.add(assetId)
    attached.push(assetId)
  }
  const lesson5Context: Lesson5GenerationContext = {
    sourceSnapshotId: resolved.round.sourceSnapshotId,
    slot: input.slot,
    beforeVersionId: resolved.round.beforeVersionId,
    roundBasisVersionId: resolved.round.roundBasisVersionId,
    problem: resolved.round.problem,
    changedConditions: resolved.round.changedConditions,
    keepNote: resolved.round.keepNote,
    attachedAssetIds: input.noReferenceAttached ? [] : attached,
    noReferenceAttached: input.noReferenceAttached,
    roundId: resolved.round.roundId,
    operationId: resolved.round.operationId,
    confirmedAt: input.promptConfirmedAt,
  }
  return {
    ok: true,
    portfolio: resolved.portfolio,
    value: {
      origin: "lesson5-upload",
      slot: input.slot,
      sourceSnapshotId: lesson5Context.sourceSnapshotId,
      prompt: input.prompt,
      promptConfirmedAt: input.promptConfirmedAt,
      referenceAssetIds: [...lesson5Context.attachedAssetIds],
      toolLabel: rawTool.trim(),
      note,
      activate: input.activate ?? true,
      lesson5Context,
    },
  }
}

export function addModule2ImageVersion(portfolio: Module2Portfolio, version: ImageVersion): AddImageVersionResult {
  if (portfolio.imageVersions.some(item => item.id === version.id)) {
    throw new Error(`图片版本编号重复：${version.id}`)
  }
  const inventory = new Set(portfolio.assetIds)
  const addedAssetIds: AssetId[] = []
  for (const assetId of [version.originalAssetId, version.mainAssetId, ...version.referenceAssetIds]) {
    if (inventory.has(assetId)) continue
    inventory.add(assetId)
    addedAssetIds.push(assetId)
  }
  return {
    portfolio: {
      ...portfolio,
      assetIds: [...portfolio.assetIds, ...addedAssetIds],
      imageVersions: [...portfolio.imageVersions, version],
    },
    addedAssetIds,
  }
}
