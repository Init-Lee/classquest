/**
 * 文件说明：模块 2 学习档案的 TypeScript 类型与空档案工厂。
 * 职责：保留 v1—v5 输入形状。当前 v6 增加第六课排版、试读与定稿快照，只有根级 selectedVersions 记录当前选图。新档案从第二课到第六课均未开始。
 * 更新触发：档案版本、图片来源、各课状态或确认快照变化时同步更新本文件、validate.ts、migrate.ts 与回归测试。
 *
 * 注意：这里只是静态类型。外部输入须由 validate.ts 按原版本白名单校验，不能用类型断言替代。
 */

export type Module2LessonId = 1 | 2 | 3 | 4 | 5 | 6

export type Module2Lesson1StepId = 1 | 2 | 3 | 4

export type Module2Lesson2StepId = 1 | 2 | 3 | 4

export type Module2Lesson3StepId = 1 | 2 | 3 | 4

export const MODULE2_IMAGE_RECORD_ORIGINS_V2 = ["legacy-v1", "lesson2-upload"] as const
export type Module2ImageRecordOriginV2 = (typeof MODULE2_IMAGE_RECORD_ORIGINS_V2)[number]

export const MODULE2_IMAGE_RECORD_ORIGINS_V3 = ["legacy-v1", "lesson2-upload", "lesson3-upload"] as const
export type Module2ImageRecordOriginV3 = (typeof MODULE2_IMAGE_RECORD_ORIGINS_V3)[number]

export const MODULE2_IMAGE_RECORD_ORIGINS_V4 = [
  "legacy-v1",
  "lesson2-upload",
  "lesson3-upload",
  "lesson4-upload",
] as const
export type Module2ImageRecordOriginV4 = (typeof MODULE2_IMAGE_RECORD_ORIGINS_V4)[number]

export const MODULE2_IMAGE_RECORD_ORIGINS = [
  ...MODULE2_IMAGE_RECORD_ORIGINS_V4,
  "lesson5-upload",
] as const
export type Module2ImageRecordOrigin = (typeof MODULE2_IMAGE_RECORD_ORIGINS)[number]

export const MODULE2_MODULE_ID = "module-2-ai-comic" as const
/** 旧学习包与旧本机记录的 v1 档案版本。只用于识别和校验 v1 输入。 */
export const MODULE2_SCHEMA_VERSION_V1 = 1 as const
/** 旧学习包与旧本机记录的 v2 档案版本。只用于识别和校验 v2 输入。 */
export const MODULE2_SCHEMA_VERSION_V2 = 2 as const
/** 旧学习包与旧本机记录的 v3 档案版本。只用于识别和校验 v3 输入。 */
export const MODULE2_SCHEMA_VERSION_V3 = 3 as const
/** 旧学习包与旧本机记录的 v4 档案版本。只用于识别和校验 v4 输入。 */
export const MODULE2_SCHEMA_VERSION_V4 = 4 as const
/** 只用于识别、校验和迁移历史 v5 档案。 */
export const MODULE2_SCHEMA_VERSION_V5 = 5 as const
/** 当前写入的最新档案版本。高于此版本的记录必须拒绝，不能降级改写。 */
export const MODULE2_SCHEMA_VERSION = 6 as const

export const MODULE2_FOUR_PARTS = ["opening", "development", "turn", "ending"] as const
export type FourPart = (typeof MODULE2_FOUR_PARTS)[number]

/** 课时 3 只处理“起”“承”两个漫画槽位。 */
export const MODULE2_LESSON3_SLOTS = ["opening", "development"] as const
export type Lesson3PanelSlot = (typeof MODULE2_LESSON3_SLOTS)[number]

/** 课时 4 只新画“转”“合”两个漫画槽位。选定仍写在根级 selectedVersions。 */
export const MODULE2_LESSON4_SLOTS = ["turn", "ending"] as const
export type Lesson4PanelSlot = (typeof MODULE2_LESSON4_SLOTS)[number]

/** 课时 5 四格都可以当作修改目标。选定仍只写在根级 selectedVersions。 */
export const MODULE2_LESSON5_SLOTS = MODULE2_FOUR_PARTS
export type Lesson5PanelSlot = FourPart

export type Module2Lesson4StepId = 1 | 2 | 3 | 4

/** 课时 5 五关。contentVersion 为 1 的旧四关草稿仍可能存着 1—4，迁移时按已完成的任务映射。 */
export type Module2Lesson5StepId = 1 | 2 | 3 | 4 | 5

/** 画“转”时允许带上的参考来源：角色、起、承。不含本格和未来的合。 */
export const MODULE2_LESSON4_TURN_SOURCE_ROLES = ["character-reference", "opening", "development"] as const
/** 画“合”时再允许带上刚选定的“转”。仍不含本格自己。 */
export const MODULE2_LESSON4_ENDING_SOURCE_ROLES = [
  "character-reference",
  "opening",
  "development",
  "turn",
] as const
export type Lesson4SourceRole = (typeof MODULE2_LESSON4_ENDING_SOURCE_ROLES)[number]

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
 * 冻结在课时 4 图片上的来源指针。
 * slot 与 role 同值，这样两份来源即使共用同一张二进制，仍能追溯是哪一格。
 */
export interface Lesson4SourcePointer {
  role: Lesson4SourceRole
  slot: Lesson4SourceRole
  versionId: string
  assetId: AssetId
}

/** 进入外部工具时记下的可用来源。mainAssetId 是当时那一版的主图。 */
export interface Lesson4RoundSource {
  role: Lesson4SourceRole
  slot: Lesson4SourceRole
  versionId: string
  mainAssetId: AssetId
  summary: string
}

/**
 * 某一格尚未核对完的出图轮次。
 * 重新进入“外部工具生成”不得覆盖它；上传时可以选择按这一轮保存，或明确按当前选图另开一轮。
 */
export interface Lesson4GenerationRoundBasis {
  roundId: string
  createdAt: string
  sourceSnapshotId: string
  sceneSentence: string
  sceneDescription: string
  settingsSnapshot: Lesson2SettingsSnapshot
  promptDraft: string
  availableSources: Lesson4RoundSource[]
}

/**
 * 课时 4 上传转/合图片时冻结的历史上下文。
 * availableSources 是这一轮允许参考的来源；attachedSources 是学生实际勾选的子集，未附图时为 []。
 * referenceAssetIds 只保存 attachedSources 按 assetId 去重后的结果，不能反过来当来源真相。
 */
export interface Lesson4GenerationContext {
  sourceSnapshotId: string
  slot: Lesson4PanelSlot
  sceneSentence: string
  sceneDescription: string
  settingsSnapshot: Lesson2SettingsSnapshot
  availableSources: Lesson4SourcePointer[]
  attachedSources: Lesson4SourcePointer[]
  roundId: string
  confirmedAt: string
}

/**
 * 课时 5 上传四格任意图片时冻结的历史上下文。
 * 只有 recordOrigin 为 lesson5-upload 才能带非空值；旧图和新课不能冒用 lesson4-upload。
 * attachedAssetIds 是这一轮实际附给外部工具的参考图；noReferenceAttached 为 true 时必须为空。
 */
export interface Lesson5GenerationContext {
  sourceSnapshotId: string
  slot: Lesson5PanelSlot
  beforeVersionId: string
  roundBasisVersionId: string
  problem: string
  changedConditions: string
  keepNote: string
  attachedAssetIds: AssetId[]
  noReferenceAttached: boolean
  roundId: string
  operationId: string
  confirmedAt: string
}

/**
 * v3 图片版本。只用于识别、校验和迁移旧 v3 档案，没有课时 4 上下文。
 * - legacy-v1：lesson2Context = null, lesson3Context = null, promptConfirmedAt = null
 * - lesson2-upload：lesson2Context 必填, lesson3Context = null, promptConfirmedAt = null
 * - lesson3-upload：lesson2Context = null, lesson3Context 必填, promptConfirmedAt 必填非空 ISO 时间
 */
export interface ImageVersionV3 extends ImageVersionV1 {
  recordOrigin: Module2ImageRecordOriginV3
  lesson2Context: Lesson2GenerationContext | null
  lesson3Context: Lesson3GenerationContext | null
  promptConfirmedAt: string | null
}

/**
 * v4 图片版本。只用于识别、校验和迁移旧 v4 档案，没有课时 5 上下文。
 * 旧来源的 lesson4Context 必须为 null；只有 lesson4-upload 才能带非空课时 4 上下文。
 */
export interface ImageVersionV4 extends Omit<ImageVersionV3, "recordOrigin"> {
  recordOrigin: Module2ImageRecordOriginV4
  lesson4Context: Lesson4GenerationContext | null
}

/**
 * v5 和 v6 共用的图片版本。旧来源的 lesson5Context 必须为 null；只有 lesson5-upload 才能带非空课时 5 上下文。
 * lesson5-upload 不能同时带课时 4 上下文，也不能把来源写成 lesson4-upload。
 */
export interface ImageVersion extends Omit<ImageVersionV4, "recordOrigin"> {
  recordOrigin: Module2ImageRecordOrigin
  lesson5Context: Lesson5GenerationContext | null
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

/* ---------------- 课时 4 状态类型 ---------------- */

export interface Lesson4TwoFrameSentences {
  turn: string
  ending: string
}

export interface Lesson4PriorPanelSnapshot {
  openingVersionId: string
  developmentVersionId: string
}

/** 第 1 关确认时冻结的来源、前两格、转合分镜、共同设定和角色参考图。 */
export interface Lesson4ContextSnapshot {
  sourceSnapshotId: string
  storyTitle: string
  priorPanels: Lesson4PriorPanelSnapshot
  sentences: Lesson4TwoFrameSentences
  openingSentence: string
  developmentSentence: string
  settingsSnapshot: Lesson2SettingsSnapshot
  referenceVersionId: string
  referenceAssetId: AssetId
}

export interface Lesson4ContextConfirmation extends Lesson4ContextSnapshot {
  confirmedAt: string
}

export interface Lesson4PromptDraftBasis {
  sceneSentence: string
  sceneDescription: string
  settingsSnapshot: Lesson2SettingsSnapshot
}

/** 转或合一格的画面描述、草稿，以及还没核对完的出图轮次。 */
export interface Lesson4PanelState {
  sceneDescription: string
  promptDraft: string
  promptDraftBasis: Lesson4PromptDraftBasis | null
  descriptionConfirmedAt: string | null
  descriptionConfirmedValue: string | null
  pendingGenerationRound: Lesson4GenerationRoundBasis | null
}

/** 合格复核所对照的当前语义。turnVersionId 只在“合”上绑定当时选定的“转”。 */
export interface Lesson4PanelSemanticSnapshot {
  sourceSnapshotId: string
  sceneSentence: string
  sceneDescription: string
  settingsSnapshot: Lesson2SettingsSnapshot
  referenceVersionId: string
  turnVersionId: string | null
}

export interface Lesson4PanelReview {
  versionId: string
  semanticSnapshot: Lesson4PanelSemanticSnapshot
  reviewedAt: string
}

export interface Lesson4SelectedPanelsSnapshot {
  openingVersionId: string
  developmentVersionId: string
  turnVersionId: string
  endingVersionId: string
}

/** 第 4 关四格连读。转、合各自的多版对比沿用课时 3 的两句结构，不另建第二套选图指针。 */
export interface Lesson4Check1 {
  text: string
  confirmedAt: string | null
  selectedPanels: Lesson4SelectedPanelsSnapshot | null
  versionChoiceReviews: {
    turn: Lesson3VersionChoiceReview | null
    ending: Lesson3VersionChoiceReview | null
  }
}

/** 复核提示。门禁仍按快照重算，这些布尔只是读回后的派生缓存。 */
export interface Lesson4ReviewNeeded {
  source: boolean
  priorPanels: boolean
  storyboard: boolean
  sharedSettings: boolean
  turnPanel: boolean
  endingPanel: boolean
  check1: boolean
}

/**
 * 课时 4「画出转和合」状态。
 * selectedVersions.turn / ending 仍是唯一当前选图；本对象只保留工作副本、轮次、复核和 Check 1。
 */
export interface Module2Lesson4State {
  contentVersion: 1
  startedAt: string
  step: Module2Lesson4StepId
  completed: boolean
  completedAt: string | null
  /** 开始本课时绑定的来源编号，用来发现中途换了故事。 */
  boundSourceSnapshotId: string
  workingNarrative: Lesson4TwoFrameSentences | null
  workingSharedSettings: Lesson3WorkingSharedSettings | null
  workingReferenceVersionId: string | null
  contextConfirmation: Lesson4ContextConfirmation | null
  panels: Record<Lesson4PanelSlot, Lesson4PanelState>
  panelReviews: Record<Lesson4PanelSlot, Lesson4PanelReview | null>
  versionPromptReviews: Record<string, Lesson3VersionPromptReview>
  check1: Lesson4Check1
  reviewNeeded: Lesson4ReviewNeeded
}

export type Lesson4State = Module2Lesson4State

/* ---------------- 课时 5 状态类型 ---------------- */

/** 入场时冻结的四格版本。不是第二套当前选图。 */
export interface Lesson5PanelSet {
  openingVersionId: string
  developmentVersionId: string
  turnVersionId: string
  endingVersionId: string
}

/**
 * 首次选格、课时 5 真正开始时原子写入的入场基线。
 * 用来识别真正的上游变化，并给课时 3/4 门禁提供只读投影，不写回根级 selectedVersions。
 */
export interface Lesson5EntryBaseline {
  sourceSnapshotId: string
  lesson3ConfirmedAt: string
  lesson3SelectedPair: Lesson3SelectedPairSnapshot
  check1ConfirmedAt: string
  check1TextSnapshot: string
  initialPanels: Lesson5PanelSet
}

/** 尚未核对完的出图轮次。再次进入外部工具不得覆盖它。 */
export interface Lesson5GenerationRoundBasis {
  roundId: string
  operationId: string
  createdAt: string
  sourceSnapshotId: string
  slot: Lesson5PanelSlot
  beforeVersionId: string
  roundBasisVersionId: string
  beforeMainAssetId: AssetId
  problem: string
  changedConditions: string
  keepNote: string
  promptDraft: string
}

/**
 * 进行中的单格草稿。已确认轮次的正文只写在根级 iterations，这里不复制一份。
 * actualPromptStatus 为 unknown 时 actualPromptText 必须是 null，不能补造历史提示词。
 */
export interface Lesson5ActiveDraft {
  operationId: string
  slot: Lesson5PanelSlot
  beforeVersionId: string
  roundBasisVersionId: string
  /** 希望读者看出什么，以及容易读成什么，合成这一轮要解决的读图问题。 */
  problem: string
  /** 本轮实际准备调整的条件。 */
  changedConditions: string
  /** 准备保留的画面内容。 */
  keepNote: string
  /** 同格对比时写下的画面可见变化。未对比前可为空。 */
  evidence: string
  promptDraft: string
  actualPromptText: string | null
  actualPromptStatus: "draft" | "confirmed" | "unknown"
  referenceAssetIds: AssetId[]
  noReferenceAttached: boolean
  candidateAfterVersionId: string | null
  choice: "adopt-attempt" | "keep-before" | null
  choiceReason: string
  updatedAt: string
}

/**
 * 已回认或新确认的一轮，只保存指向根级 iterations 的引用和去重键。
 * unorderedPairKey 是两张主图散列的无序对；reclaimSourceKey 绑定原来的记录。
 */
export interface Lesson5RoundBinding {
  iterationId: string
  sourceSnapshotId: string
  slot: Lesson5PanelSlot
  reclaimSourceKey: string
  unorderedPairKey: string
  beforeVersionId: string
  afterVersionId: string
  verifiedAt: string
  countsAsRound: boolean
  replacedCurrentSelection: boolean
}

/** 课时 5 显式替换当前格时留下的登记。偏离初版但不在这里的选图，不能当成课时 5 自己的换图。 */
export interface Lesson5SelectionPromotion {
  slot: Lesson5PanelSlot
  versionId: string
  previousVersionId: string
  promotedAt: string
}

export interface Lesson5ReadThrough {
  text: string
  confirmedAt: string | null
}

/** 完成当时的四格与计入轮次。历史记录，不是当前选图指针。 */
export interface Lesson5CompletionSnapshot {
  confirmedAt: string
  initialPanels: Lesson5PanelSet
  currentPanels: Lesson5PanelSet
  countedIterationIds: string[]
  readThroughText: string
}

/**
 * 上游真的变了才置位。课时 5 自己替换当前格不算 source / check1 失效。
 */
export interface Lesson5ReviewNeeded {
  source: boolean
  lesson3Confirmation: boolean
  check1: boolean
  baselineImages: boolean
}

/**
 * 课时 5「让漫画更清楚」状态。
 * 根级 selectedVersions 仍是唯一当前选图；轮次正文仍是根级 iterations。
 * contentVersion 1 是改成五关之前的四关草稿；2 是五关草稿。
 */
export interface Module2Lesson5State {
  contentVersion: 1 | 2
  startedAt: string
  step: Module2Lesson5StepId
  completed: boolean
  completedAt: string | null
  boundSourceSnapshotId: string
  entryBaseline: Lesson5EntryBaseline
  activeDraft: Lesson5ActiveDraft | null
  pendingGenerationRound: Lesson5GenerationRoundBasis | null
  roundBindings: Lesson5RoundBinding[]
  selectionPromotions: Lesson5SelectionPromotion[]
  readThrough: Lesson5ReadThrough
  completionSnapshot: Lesson5CompletionSnapshot | null
  reviewNeeded: Lesson5ReviewNeeded
}

export type Lesson5State = Module2Lesson5State

/** 第六课依次为示范、排版、试读、定稿。 */
export type Module2Lesson6StepId = 1 | 2 | 3 | 4

export interface Lesson6Caption {
  text: string
  kind: "narration" | "speech"
  position: "below" | "top" | "bottom"
  scale: "regular" | "large"
}

export interface Lesson6VisibleDraft {
  title: string
  byline: string
  layout: "grid2x2"
  captions: Record<FourPart, Lesson6Caption>
}

/** 只记录当时的文字和四张主图引用，不复制图片，也不参与当前选图。 */
export interface Lesson6Composition {
  sourceId: string
  panels: Record<FourPart, { versionId: string; mainAssetId: AssetId }>
  draft: Lesson6VisibleDraft
  layoutVersion: 1
}

export interface Lesson6ReaderCheck {
  read: Lesson6Composition
  accepted: Lesson6Composition
  reflection: string
  confirmedAt: string
}

export interface Lesson6Final {
  work: Lesson6Composition
  check2: Lesson6ReaderCheck
  statement: string
  confirmedAt: string
}

export interface Module2Lesson6State {
  contentVersion: 1
  step: Module2Lesson6StepId
  draft: Lesson6VisibleDraft
  basedOnSourceId: string
  reflectionDraft: string
  statement: string
  check2: Lesson6ReaderCheck | null
  /** 只保留上一次确认的定稿。可能已过期，不能凭此字段独立判断完成。 */
  final: Lesson6Final | null
}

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

/** 历史 v3 档案输入形状。合法 v3 在校验通过后无损迁移为 v4。 */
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
  imageVersions: ImageVersionV3[]
  /** 当前选图的唯一可写指针。 */
  selectedVersions: Partial<Record<SelectableSlot, string>>
  iterations: Iteration[]
}

/** 历史 v4 档案输入形状。合法 v4 在校验通过后无损迁移为 v5。图片还没有课时 5 上下文。 */
export interface Module2PortfolioV4 {
  schemaVersion: 4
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
  lesson3: Module2Lesson3State | null
  /** 未开始课时 4 时为 null。刷新、导入和回看前课都不得重建或覆盖已有对象。 */
  lesson4: Module2Lesson4State | null
  storyboard: Storyboard
  visualDirection: VisualDirection
  assetIds: AssetId[]
  imageVersions: ImageVersionV4[]
  /** 当前选图的唯一可写指针，含 turn 与 ending。 */
  selectedVersions: Partial<Record<SelectableSlot, string>>
  iterations: Iteration[]
}

/** 历史 v5 档案。只用于校验和迁移，不含课时 6。 */
export interface Module2PortfolioV5 {
  schemaVersion: 5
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
  lesson3: Module2Lesson3State | null
  lesson4: Module2Lesson4State | null
  /** 未开始课时 5 时为 null。刷新、导入和回看前课都不得重建或覆盖已有对象。 */
  lesson5: Module2Lesson5State | null
  storyboard: Storyboard
  visualDirection: VisualDirection
  assetIds: AssetId[]
  imageVersions: ImageVersion[]
  /** 当前选图的唯一可写指针。课时 5 换图也写在这里，不在 lesson5 里再存一套。 */
  selectedVersions: Partial<Record<SelectableSlot, string>>
  iterations: Iteration[]
}

export type Module2PortfolioV6 = Omit<Module2PortfolioV5, "schemaVersion"> & {
  schemaVersion: 6
  /** 首次进入本人的排版任务时才建立草稿。 */
  lesson6: Module2Lesson6State | null
}

export type Module2Portfolio = Module2PortfolioV6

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

/** 首次草稿：身份可全空，没有来源、没有任何确认与完成态。revision 为 0，首次成功保存后变为 1。课时 2—6 尚未开始。 */
export function createNewModule2Portfolio(
  student: StudentIdentity = createEmptyStudentIdentity(),
  now: string = new Date().toISOString(),
): Module2Portfolio {
  return {
    schemaVersion: MODULE2_SCHEMA_VERSION,
    lesson2: null,
    lesson3: null,
    lesson4: null,
    lesson5: null,
    lesson6: null,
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
