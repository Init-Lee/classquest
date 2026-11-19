/**
 * 文件说明：模块 2 学习档案的 TypeScript 类型与空档案工厂。
 * 职责：保留课时 1 的 v1 输入形状与课时 2 的 v2 输入形状；定义当前最新档案 v3（根上的 lesson2、lesson3、图片版本来源、逐图提示词核对、旧图提示词补核对与按格多版本选择依据）。createNewModule2Portfolio 生成尚未开始课时 2 和课时 3 的 v3 空档案草稿。
 * 更新触发：档案 schemaVersion、课时 1/2/3 状态字段、图片版本来源、生成上下文、旧图提示词补核对枚举、按格多版本选择依据结构或空档案初值变化时，需要同步更新本文件、validate.ts、migrate.ts 与相关回归测试。
 *
 * 注意：这里只是静态类型。外部输入必须经 validate.ts 按 v1 / v2 / v3 分开白名单校验，禁止用类型断言冒充校验。
 */

export type Module2LessonId = 1 | 2 | 3 | 4 | 5 | 6

export type Module2Lesson1StepId = 1 | 2 | 3 | 4

export type Module2Lesson2StepId = 1 | 2 | 3 | 4

export type Module2Lesson3StepId = 1 | 2 | 3 | 4

export const MODULE2_IMAGE_RECORD_ORIGINS_V2 = ["legacy-v1", "lesson2-upload"] as const
export type Module2ImageRecordOriginV2 = (typeof MODULE2_IMAGE_RECORD_ORIGINS_V2)[number]

export const MODULE2_IMAGE_RECORD_ORIGINS = ["legacy-v1", "lesson2-upload", "lesson3-upload"] as const
export type Module2ImageRecordOrigin = (typeof MODULE2_IMAGE_RECORD_ORIGINS)[number]

export const MODULE2_MODULE_ID = "module-2-ai-comic" as const
/** 旧学习包与旧本机记录的 v1 档案版本。只用于识别和校验 v1 输入。 */
export const MODULE2_SCHEMA_VERSION_V1 = 1 as const
/** 旧学习包与旧本机记录的 v2 档案版本。只用于识别和校验 v2 输入。 */
export const MODULE2_SCHEMA_VERSION_V2 = 2 as const
/** 当前写入的最新档案版本。高于此版本的记录必须拒绝，不能降级改写。 */
export const MODULE2_SCHEMA_VERSION = 3 as const

export const MODULE2_FOUR_PARTS = ["opening", "development", "turn", "ending"] as const
export type FourPart = (typeof MODULE2_FOUR_PARTS)[number]

/** 课时 3 只处理“起”“承”两个漫画槽位。 */
export const MODULE2_LESSON3_SLOTS = ["opening", "development"] as const
export type Lesson3PanelSlot = (typeof MODULE2_LESSON3_SLOTS)[number]

export const MODULE2_SOURCE_ORIGINS = [
  "classquest-html-v1",
  "classquest-html-legacy",
  "classquest-md-legacy",
  "manual",
] as const
export type SourceOrigin = (typeof MODULE2_SOURCE_ORIGINS)[number]

export const MODULE2_IMAGE_SLOTS = ["character-reference", ...MODULE2_FOUR_PARTS, "other"] as const
export type ImageSlot = (typeof MODULE2_IMAGE_SLOTS)[number]

export const MODULE2_SELECTABLE_SLOTS = [...MODULE2_FOUR_PARTS, "character-reference"] as const
export type SelectableSlot = (typeof MODULE2_SELECTABLE_SLOTS)[number]

/** 'sha256:' + 64 位小写十六进制；摘要基于图片实际二进制字节。 */
export type AssetId = string

export const MODULE2_SUPPORTED_IMAGE_MIMES = ["image/png", "image/jpeg", "image/webp"] as const
export type Module2ImageMime = (typeof MODULE2_SUPPORTED_IMAGE_MIMES)[number]

export interface StudentIdentity {
  clazz: string
  studentName: string
  classSeatCode: string
}

export interface SourceSnapshot {
  id: string
  origin: SourceOrigin
  filename: string | null
  sourceFileSha256: string | null
  importedAt: string
  /** 本模块中学生确认的时间。 */
  studentConfirmedAt: string
  /** 原文件确有元数据才有，绝不以导入时间补造。 */
  sourceConfirmedAt: string | null
  /** 文件原有身份副本；当前档案身份在 portfolio.student。 */
  student: StudentIdentity
  storyTitle: string
  parts: Record<FourPart, string>
  isTeachingSample: boolean
  /** 人工核对 / 身份更正等来源说明，不冒充原文件字段。 */
  importNote: string
}

/** 未确认候选：纯文本字段允许为空，学生确认后才成为 SourceSnapshot。 */
export type SourceImportDraft = Omit<SourceSnapshot, "id" | "studentConfirmedAt">

export interface Module2Lesson1State {
  contentVersion: 1
  step: Module2Lesson1StepId
  step1Completed: boolean
  step2Completed: boolean
  step3Completed: boolean
  step4Completed: boolean
  completed: boolean
  completedAt: string | null
  sampleObservation: string
  sampleViewed: boolean
  reviewNeeded: { storyboard: boolean; visualDirection: boolean }
}

export interface Storyboard {
  sourceSnapshotId: string | null
  frames: Record<FourPart, { sceneSentence: string }>
  confirmedAt: string | null
}

export interface VisualDirection {
  /** 2—3 个；仅去空白 / 去重，不限定预设词。 */
  words: string[]
  reason: string
  /** 参考风格可不选；自定义仍有效。 */
  referenceStyleId: string | null
  confirmedAt: string | null
}

/** v1 图片版本。没有来源标记；只有合法 v1 迁移才能补上 legacy-v1。 */
export interface ImageVersionV1 {
  id: string
  slot: ImageSlot
  sourceSnapshotId: string
  mainAssetId: AssetId
  /** 首版默认保留原图；未压缩时与 mainAssetId 相同。 */
  originalAssetId: AssetId
  prompt: string
  /** 仅记录本次实际附给外部工具的参考图资产 ID；可用参考图不等于已附。 */
  referenceAssetIds: AssetId[]
  createdAt: string
  /** 外部工具名称，可空；不伪造模型版本。 */
  toolLabel: string
  note: string
}

/** 首次进入课时 2 时从课时 1 深拷贝的视觉方向，只作初始历史依据。 */
export interface Lesson2VisualSnapshot {
  words: string[]
  reason: string
  referenceStyleId: string | null
  confirmedAt: string | null
}

/** 四句按 opening / development / turn / ending 固定顺序保存，比较时不依赖对象遍历。 */
export interface Lesson2StoryboardSnapshot {
  opening: string
  development: string
  turn: string
  ending: string
}

export interface Lesson2PaletteColor {
  hex: string
  label: string
}

/** 会使选图核对失效的语义值。不含理由正文、颜色显示名、revision 和关卡。 */
export interface Lesson2SettingsSnapshot {
  characterLabel: string
  traits: string[]
  visualWords: string[]
  paletteHexes: string[]
  referenceStyleId: string | null
  supportingNote: string
}

/** 课时 2 生成当时的角色、外观、来源与四句。比较用语义快照，不含保存次数和界面状态。 */
export interface Lesson2GenerationContext {
  sourceSnapshotId: string
  storyboardSnapshot: Lesson2StoryboardSnapshot
  settingsSnapshot: Lesson2SettingsSnapshot
}

/** v2 图片版本。只用于识别、校验和迁移旧 v2 档案。 */
export interface ImageVersionV2 extends ImageVersionV1 {
  recordOrigin: Module2ImageRecordOriginV2
  lesson2Context: Lesson2GenerationContext | null
}

/** 课时 3 起、承两句分镜的语义快照（不含转、合，使只改转合时不清空起承确认）。 */
export interface Lesson3TwoFrameSentences {
  opening: string
  development: string
}

/** 当时可用角色参考图的版本与主图资产标识快照。 */
export interface Lesson3ReferenceSnapshot {
  versionId: string
  mainAssetId: AssetId
}

/**
 * 课时 3 上传单张漫画图时冻结的历史生成上下文。
 * slot 仅限 opening / development；一旦落盘只读保留，后续改设定或复核旧图绝不改写此字段。
 */
export interface Lesson3GenerationContext {
  sourceSnapshotId: string
  slot: Lesson3PanelSlot
  sentencesSnapshot: Lesson3TwoFrameSentences
  settingsSnapshot: Lesson2SettingsSnapshot
  sceneDescriptionSnapshot: string
  availableReference: Lesson3ReferenceSnapshot | null
  confirmedAt: string
}

/**
 * v3 图片版本：
 * - legacy-v1：lesson2Context = null, lesson3Context = null, promptConfirmedAt = null
 * - lesson2-upload：lesson2Context 必填, lesson3Context = null, promptConfirmedAt = null
 * - lesson3-upload：lesson2Context = null, lesson3Context 必填, promptConfirmedAt 必填非空 ISO 时间
 */
export interface ImageVersion extends ImageVersionV1 {
  recordOrigin: Module2ImageRecordOrigin
  lesson2Context: Lesson2GenerationContext | null
  lesson3Context: Lesson3GenerationContext | null
  promptConfirmedAt: string | null
}

export interface Lesson2Context {
  sourceSnapshotId: string
  storyboardSnapshot: Lesson2StoryboardSnapshot
}

export interface Lesson2Character {
  label: string
  traits: string[]
  supportingNote: string
  confirmedAt: string | null
}

export interface Lesson2Appearance {
  words: string[]
  palette: Lesson2PaletteColor[]
  reason: string
  referenceStyleId: string | null
  confirmedAt: string | null
}

export interface Lesson2ReferenceReview {
  versionId: string
  settingsSnapshot: Lesson2SettingsSnapshot
  sourceSnapshotId: string
  storyboardSnapshot: Lesson2StoryboardSnapshot
  /** 关键特征看得清。 */
  featuresVisible: boolean
  /** 与原作没有明显冲突。 */
  noObviousConflict: boolean
  /** 后面的画面可以参考它。 */
  reusableForLaterFrames: boolean
  choiceReason: string
  confirmedAt: string
}

export interface Lesson2SharedConfirmation {
  confirmedAt: string
  sourceSnapshotId: string
  storyboardSnapshot: Lesson2StoryboardSnapshot
  settingsSnapshot: Lesson2SettingsSnapshot
  selectedVersionId: string
}

/** 复核提示。不能单靠这些布尔判断门禁，门禁仍按快照重算。 */
export interface Lesson2ReviewNeeded {
  source: boolean
  storyboard: boolean
  reference: boolean
}

export interface Lesson2State {
  contentVersion: 1
  startedAt: string
  step: Module2Lesson2StepId
  /** 派生缓存。读取时按门禁重算，不能单独相信它。 */
  completed: boolean
  completedAt: string | null
  initialVisualDirection: Lesson2VisualSnapshot
  context: Lesson2Context
  character: Lesson2Character
  appearance: Lesson2Appearance
  /**
   * 第 2 关点过「复制提示词」的时间。只表示点过复制，不是成绩，也不保存外部 AI 的回复。
   * 旧档案没有这个字段时读成 null。不写入课时 1。
   */
  palettePromptCopiedAt: string | null
  /** 当前可编辑草稿，不等于任一图片版本上的历史 prompt。 */
  promptDraft: string
  referenceReview: Lesson2ReferenceReview | null
  sharedConfirmation: Lesson2SharedConfirmation | null
  reviewNeeded: Lesson2ReviewNeeded
}

/* ---------------- 课时 3 状态类型 ---------------- */

/** 课时 3 对前课（原作、起承两句、共同设定、可用参考图）的比较快照。 */
export interface Lesson3ContextSnapshot {
  sourceSnapshotId: string
  storyTitle: string
  sentences: Lesson3TwoFrameSentences
  settingsSnapshot: Lesson2SettingsSnapshot
  referenceSnapshot: Lesson3ReferenceSnapshot
}

/** 第 1 关「明确两格叙事任务」确认快照。 */
export interface Lesson3ContextConfirmation extends Lesson3ContextSnapshot {
  confirmedAt: string
}

/** 组装单格提示词草稿当时的依据快照，用于判断草稿是否落后于最新描述或设定。 */
export interface Lesson3PromptDraftBasis {
  sceneSentence: string
  sceneDescription: string
  settingsSnapshot: Lesson2SettingsSnapshot
}

/** 单格（起 / 承）画面描述与待生成提示词草稿（第 2 关专注「起」，第 3 关专注「承」）。 */
export interface Lesson3PanelState {
  sceneDescription: string
  promptDraft: string
  promptDraftBasis: Lesson3PromptDraftBasis | null
  descriptionConfirmedAt: string | null
  descriptionConfirmedValue: string | null
}

/** 单格选图复核所绑定的当前语义快照。 */
export interface Lesson3PanelSemanticSnapshot {
  sourceSnapshotId: string
  sceneSentence: string
  sceneDescription: string
  settingsSnapshot: Lesson2SettingsSnapshot
  referenceSnapshot: Lesson3ReferenceSnapshot
}

/**
 * 单格选图复核记录。
 * 用于确认当前选图（含设定变化后继续沿用的旧图）符合当前描述与共同设定；绝不回改版本自身的历史上下文。
 */
export interface Lesson3PanelReview {
  versionId: string
  semanticSnapshot: Lesson3PanelSemanticSnapshot
  reviewedAt: string
}

/** 旧漫画图提示词补核对的三种状态：确认原记录准确、从外部记录补录、无法核实。 */
export const MODULE2_VERSION_PROMPT_REVIEW_STATUSES = [
  "confirmed-existing",
  "supplemented",
  "unknown",
] as const
export type Module2VersionPromptReviewStatus = (typeof MODULE2_VERSION_PROMPT_REVIEW_STATUSES)[number]

/**
 * 针对旧图片版本（如 legacy-v1）在当前课时进行的提示词补核对记录。
 * 按 versionId 存在 lesson3.versionPromptReviews 中；原版本的 prompt、promptConfirmedAt:null 和历史上下文保持不变。
 */
export interface Lesson3VersionPromptReview {
  status: Module2VersionPromptReviewStatus
  /** 补核对时该版本原有的 version.prompt 文本副本。 */
  originalPromptSnapshot: string
  /** confirmed-existing / supplemented 时为非空实际提示词文本；unknown 时为 null。 */
  actualPromptText: string | null
  reviewedAt: string
  note: string
}

export interface Lesson3SelectedPairSnapshot {
  openingVersionId: string
  developmentVersionId: string
}

/** 第 4 关单格多版本选择依据记录（同格版本数 >= 2 时必填，单版本免填）。 */
export interface Module2Lesson3VersionChoiceReview {
  /** 拿来对比的同 slot 另一版本 ID。 */
  comparisonVersionId: string
  /** 当前最终选定的版本 ID。 */
  selectedVersionId: string
  /** 必填短句：调整了什么提示词或附图条件（若只是重新抽卡微调也可如实写）。 */
  adjustmentSummary: string
  /** 必填短句：为什么最终选定当前版 / 画面比对比版好在哪里。 */
  choiceReason: string
  updatedAt: string
}

export type Lesson3VersionChoiceReview = Module2Lesson3VersionChoiceReview

/** 第 4 关「检查前后衔接」反思、按格多版本选择依据与最终完成确认快照。 */
export interface Module2Lesson3ConnectionReview {
  text: string
  confirmedAt: string | null
  selectedPair: Lesson3SelectedPairSnapshot | null
  descriptionSnapshot: Lesson3TwoFrameSentences | null
  contextSnapshot: Lesson3ContextSnapshot | null
  versionChoiceReviews: {
    opening: Module2Lesson3VersionChoiceReview | null
    development: Module2Lesson3VersionChoiceReview | null
  }
}

export type Lesson3ConnectionReview = Module2Lesson3ConnectionReview

/** 课时 3 复核提示派生缓存。门禁判定仍只按真实字段与快照重算，不单靠这些布尔值。 */
export interface Lesson3ReviewNeeded {
  source: boolean
  storyboard: boolean
  sharedSettings: boolean
  openingPanel: boolean
  developmentPanel: boolean
  connection: boolean
}

/**
 * 课时 3 在本课就地微调的四格共同设定工作副本。
 * 仅作用于课时 3，绝不反写 portfolio.lesson2 或清除课时 2 已完成状态。
 */
export interface Lesson3WorkingSharedSettings {
  characterLabel: string
  traits: string[]
  supportingNote: string
  visualWords: string[]
  palette: Lesson2PaletteColor[]
  referenceStyleId: string | null
  updatedAt: string
}

/**
 * 课时 3「画出起和承」状态。
 * 注意：根上的 selectedVersions 仍是唯一可写选图指针，本课可独立维护 workingReferenceVersionId 而不破坏课时 2 选图门禁。
 */
export interface Module2Lesson3State {
  contentVersion: 1
  startedAt: string
  step: Module2Lesson3StepId
  /** 派生缓存。门禁绝不信任缓存，一律按字段、引用和快照重算。 */
  completed: boolean
  completedAt: string | null
  /** 本课就地微调的起、承两格分镜句；为 null 或旧 v3 档案缺省时沿用课时 1 storyboard 的起承两句。 */
  workingNarrative?: Lesson3TwoFrameSentences | null
  /** 本课就地微调的四格共同设定；为 null 或旧 v3 档案缺省时沿用课时 2 的共同设定。 */
  workingSharedSettings?: Lesson3WorkingSharedSettings | null
  /** 本课当前选用的角色参考图版本 ID；为 null 或旧 v3 档案缺省时沿用 selectedVersions["character-reference"]。 */
  workingReferenceVersionId?: string | null
  contextConfirmation: Lesson3ContextConfirmation | null
  panels: Record<Lesson3PanelSlot, Lesson3PanelState>
  panelReviews: Record<Lesson3PanelSlot, Lesson3PanelReview | null>
  connectionReview: Lesson3ConnectionReview
  versionPromptReviews: Record<string, Lesson3VersionPromptReview>
  reviewNeeded: Lesson3ReviewNeeded
}

export type Lesson3State = Module2Lesson3State

export interface Iteration {
  id: string
  problem: string
  evidence: string
  changedConditions: string
  beforeVersionId: string
  afterVersionId: string
  judgment: string
  /** before 或 after；可记录改善失败。 */
  selectedVersionId: string
  createdAt: string
}

export interface Module2PortfolioV1 {
  schemaVersion: 1
  id: string
  moduleId: typeof MODULE2_MODULE_ID
  /** 每次成功保存单调增加，导出快照用。 */
  revision: number
  createdAt: string
  updatedAt: string
  student: StudentIdentity
  sourceSnapshot: SourceSnapshot | null
  /** 未确认候选，也随学习包备份。 */
  sourceImportDraft: SourceImportDraft | null
  sourceHistory: SourceSnapshot[]
  lesson1: Module2Lesson1State
  storyboard: Storyboard
  visualDirection: VisualDirection
  /** 本作品全部已保存资产库存；去重，不只选中图。 */
  assetIds: AssetId[]
  /** 课时一保持空。v1 版本没有 recordOrigin。 */
  imageVersions: ImageVersionV1[]
  selectedVersions: Partial<Record<SelectableSlot, string>>
  /** 课时一保持空，不提前要求学生填写。 */
  iterations: Iteration[]
}

/** 历史 v2 档案输入形状。合法 v2 在校验通过后无损迁移为 v3。 */
export interface Module2PortfolioV2 {
  schemaVersion: 2
  id: string
  moduleId: typeof MODULE2_MODULE_ID
  revision: number
  createdAt: string
  updatedAt: string
  student: StudentIdentity
  sourceSnapshot: SourceSnapshot | null
  sourceImportDraft: SourceImportDraft | null
  sourceHistory: SourceSnapshot[]
  lesson1: Module2Lesson1State
  /** 未开始课时 2 时为 null。刷新、导入和查看课时 1 都不得重建已有对象。 */
  lesson2: Lesson2State | null
  storyboard: Storyboard
  /** 始终属于课时 1，课时 2 不回写。 */
  visualDirection: VisualDirection
  assetIds: AssetId[]
  imageVersions: ImageVersionV2[]
  /** 当前选图唯一真相源仍是 selectedVersions，核对里的 versionId 不是第二个写指针。 */
  selectedVersions: Partial<Record<SelectableSlot, string>>
  iterations: Iteration[]
}

/** 当前运行中的最新 v3 档案。合法 v1/v2 只在校验通过后迁入这个形状，不在原对象上就地改写。 */
export interface Module2PortfolioV3 {
  schemaVersion: 3
  id: string
  moduleId: typeof MODULE2_MODULE_ID
  revision: number
  createdAt: string
  updatedAt: string
  student: StudentIdentity
  sourceSnapshot: SourceSnapshot | null
  sourceImportDraft: SourceImportDraft | null
  sourceHistory: SourceSnapshot[]
  lesson1: Module2Lesson1State
  lesson2: Lesson2State | null
  /** 未开始课时 3 时为 null。刷新、导入和回看前课都不得重建或覆盖已有对象。 */
  lesson3: Module2Lesson3State | null
  storyboard: Storyboard
  visualDirection: VisualDirection
  assetIds: AssetId[]
  imageVersions: ImageVersion[]
  /** 当前选图的唯一可写指针。 */
  selectedVersions: Partial<Record<SelectableSlot, string>>
  iterations: Iteration[]
}

export type Module2Portfolio = Module2PortfolioV3

/** assets store 中的一条持久资产记录（data-contract 第 2 节）。 */
export interface Module2StoredAsset {
  assetId: AssetId
  blob: Blob
  mime: Module2ImageMime
  byteLength: number
  width: number
  height: number
  /** 64 位小写十六进制，与 assetId 去掉前缀后一致。 */
  sha256: string
  createdAt: string
}

/** 生成稳定 ID；randomUUID 只在安全上下文可用，http 课堂访问时退回时间 + 随机数。 */
export function createModule2Id(prefix: string): string {
  const random = globalThis.crypto?.randomUUID?.()
    ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  return `${prefix}-${random}`
}

export function createEmptyStudentIdentity(): StudentIdentity {
  return { clazz: "", studentName: "", classSeatCode: "" }
}

export function createEmptyFourParts<T>(factory: () => T): Record<FourPart, T> {
  return {
    opening: factory(),
    development: factory(),
    turn: factory(),
    ending: factory(),
  }
}

/** 首次草稿：身份可全空，没有来源、没有任何确认与完成态。revision 为 0，首次成功保存后变为 1。课时 2 与课时 3 尚未开始。 */
export function createNewModule2Portfolio(
  student: StudentIdentity = createEmptyStudentIdentity(),
  now: string = new Date().toISOString(),
): Module2Portfolio {
  return {
    schemaVersion: MODULE2_SCHEMA_VERSION,
    lesson2: null,
    lesson3: null,
    id: createModule2Id("m2p"),
    moduleId: MODULE2_MODULE_ID,
    revision: 0,
    createdAt: now,
    updatedAt: now,
    student: { ...student },
    sourceSnapshot: null,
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
      sampleViewed: false,
      reviewNeeded: { storyboard: false, visualDirection: false },
    },
    storyboard: {
      sourceSnapshotId: null,
      frames: createEmptyFourParts(() => ({ sceneSentence: "" })),
      confirmedAt: null,
    },
    visualDirection: {
      words: [],
      reason: "",
      referenceStyleId: null,
      confirmedAt: null,
    },
    assetIds: [],
    imageVersions: [],
    selectedVersions: {},
    iterations: [],
  }
}
