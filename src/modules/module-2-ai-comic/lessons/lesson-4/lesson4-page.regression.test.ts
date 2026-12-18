/**
 * 文件说明：模块 2 课时 4 学生四关页面、单格四子步工作台、四格连读 Check 1 与模块入口回归测试。
 * 职责：覆盖 B2 阶段全部验收契约——第 1 关结构化共同设定微调（Lesson4SharedSettingsCard）与转/合短句微调、同源角色参考图切换均不回写前课；第 2/3 关参考来源上限（转最多 3 项、合最多 4 项）、单张下载、重进子步 2 不覆盖未完成轮次、附图与「本次未附图」互斥、轮次差异提示（A03）双操作按钮、上传不自动选定、legacy-v1 三态提示词补核对；第 4 关四格同屏与「短句先藏后显」开关不影响完成、单版免对比与多版必对比（含同 mainAssetId 多版本计数）、Check 1 四条观察线索与支持有依据的「暂未发现明显问题」、损坏图片拦截与恢复指引；模块入口、顶栏进度、首页续学、学习包导入预览自然中文状态，以及课时 5、6 已开放，学生直达仍需通过前课核对。
 * 更新触发：当课时 4 四关页面组件、单格工作台、门禁选择器、更新函数、入口衔接、学习包预览字段，或课时 5 开放后的完成面板入口变化时，需要同步更新本文件。
 */

import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  canAccessModule2Lesson,
  MODULE2_LESSON_REGISTRY,
} from "@/modules/module-2-ai-comic/app/lesson-registry"
import { buildModule2TopProgressItems } from "@/modules/module-2-ai-comic/app/layout/module2-top-progress-state"
import {
  addModule2ImageVersion,
  buildModule2Lesson2ImageVersion,
  buildModule2Lesson3ImageVersion,
  buildModule2Lesson4ImageVersion,
  captureModule2Lesson2UploadContext,
  captureModule2Lesson3UploadContext,
  validateAndFreezeModule2Lesson4UploadInput,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import {
  confirmModule2SourceImportDraft,
  confirmModule2Storyboard,
  confirmModule2VisualDirection,
  markModule2SampleViewed,
  saveModule2SourceImportDraft,
  setModule2SampleObservation,
  setModule2SceneSentence,
  setModule2VisualReason,
  setModule2VisualWords,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
import {
  confirmModule2Lesson2Appearance,
  confirmModule2Lesson2Character,
  confirmModule2Lesson2ReferenceReview,
  confirmModule2Lesson2SharedSettings,
  initializeModule2Lesson2,
  markModule2Lesson2PalettePromptCopied,
  selectModule2Lesson2ReferenceVersion,
  setModule2Lesson2CharacterLabel,
  setModule2Lesson2CharacterTraits,
  setModule2Lesson2Palette,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import {
  confirmModule2Lesson3BothPanels,
  confirmModule2Lesson3Completion,
  confirmModule2Lesson3Context,
  confirmModule2Lesson3PanelDescription,
  confirmModule2Lesson3PanelReview,
  initializeModule2Lesson3,
  selectModule2Lesson3PanelVersion,
  setModule2Lesson3ConnectionText,
  setModule2Lesson3PromptDraft,
  setModule2Lesson3SceneDescription,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import {
  computeModule2Lesson4Gates,
  countModule2Lesson4ReadablePanelVersions,
  getModule2Lesson4EffectiveReferenceVersion,
  getModule2Lesson4EffectiveSentences,
  getModule2Lesson4EffectiveSettings,
  getModule2Lesson4NarrativeModification,
  isModule2Lesson4PromptDraftStale,
  isModule2Lesson4ReferenceModified,
  isModule2Lesson4SettingsModified,
  lesson4ChoiceReviewRequired,
  listModule2Lesson4AvailableSources,
  pointerFromRoundSource,
  verifyLesson4CriticalAssetsOnce,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  confirmModule2Lesson4Check1,
  confirmModule2Lesson4Context,
  confirmModule2Lesson4PanelDescription,
  confirmModule2Lesson4PanelReview,
  describeModule2Lesson4RoundDrift,
  initializeModule2Lesson4,
  rememberModule2Lesson4GenerationRound,
  resetModule2Lesson4ReferenceVersion,
  resetModule2Lesson4WorkingNarrative,
  resetModule2Lesson4WorkingSharedSettings,
  reviewModule2Lesson4LegacyVersionPrompt,
  selectModule2Lesson4PanelVersion,
  selectModule2Lesson4ReferenceVersion,
  setModule2Lesson4Check1Text,
  setModule2Lesson4PromptDraft,
  setModule2Lesson4SceneDescription,
  setModule2Lesson4WorkingNarrative,
  setModule2Lesson4WorkingSharedSettings,
  updateModule2Lesson4VersionChoiceReview,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import {
  createNewModule2Portfolio,
  type ImageVersion,
  type Lesson4PanelSlot,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { describeLearningPackage } from "@/modules/module-2-ai-comic/features/learning-package/package-contract"
import { LESSON4_FOUR_GRID_CLASS } from "@/modules/module-2-ai-comic/lessons/lesson-4/config"
import {
  LESSON4_CHECK1_HINT,
  LESSON4_CHECK1_OBSERVATION_CLUES,
  LESSON4_CONFIRM_CONTEXT_LABEL,
  LESSON4_KEEP_ROUND_LABEL,
  LESSON4_MULTI_VERSION_NOTE,
  LESSON4_NEW_ROUND_LABEL,
  LESSON4_SAVE_LABEL,
  LESSON4_SENTENCE_TOGGLE_NOTE,
  LESSON4_SINGLE_VERSION_NOTE,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/copy"
import {
  lesson4SlotVersionGroups,
  resolveInitialLesson4CheckTab,
  resolveLesson4AttachedBadgeText,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/guards"
import {
  isLesson4PanelSubstepUnlocked,
  normalizeLesson4PanelSubstepStay,
  resolveEffectiveLesson4PanelSubstep,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/panel-substep"
import { buildModule2Lesson4PromptDraftFromPortfolio } from "@/modules/module-2-ai-comic/lessons/lesson-4/prompt-draft"
import { resolveModule2HomeContinue } from "@/modules/module-2-ai-comic/pages/module2-home-continue"

const NOW = "2026-11-26T08:00:00.000Z"
const LATER = "2026-11-26T08:20:00.000Z"
const REF_ASSET_1 = `sha256:${"11".repeat(32)}`
const REF_ASSET_2 = `sha256:${"22".repeat(32)}`
const OPEN_ASSET = `sha256:${"33".repeat(32)}`
const DEV_ASSET = `sha256:${"44".repeat(32)}`
const TURN_ASSET_A = `sha256:${"55".repeat(32)}`
const TURN_ASSET_B = `sha256:${"66".repeat(32)}`
const END_ASSET_A = `sha256:${"77".repeat(32)}`
const LEGACY_ASSET = `sha256:${"88".repeat(32)}`

function source(path: string): string {
  return readFileSync(path, "utf8")
}

function must<T extends { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }>(res: T): Module2Portfolio {
  if (!res.ok) throw new Error(res.reason)
  return res.portfolio
}

function buildLesson3CompletedPortfolio(): Module2Portfolio {
  const base = createNewModule2Portfolio(
    { clazz: "初一（2）班", studentName: "林小雨", classSeatCode: "0215" },
    NOW,
  )
  const staged = saveModule2SourceImportDraft(base, {
    origin: "classquest-html-v1",
    filename: "走廊字条.html",
    sourceFileSha256: "a".repeat(64),
    importedAt: NOW,
    sourceConfirmedAt: null,
    student: { ...base.student },
    storyTitle: "走廊里的半张字条",
    parts: {
      opening: "晚自习下课后，林小雨独自走在安静的走廊里。",
      development: "教室门缝下露出一角折叠的旧字条。",
      turn: "她蹲下捡起字条，手电筒照出好朋友留下的道歉话语。",
      ending: "第二天清晨，她把字条夹进笔记本，朝迎面走来的朋友微笑。",
    },
    isTeachingSample: false,
    importNote: "",
  }, NOW)

  let p = must(confirmModule2SourceImportDraft(staged, { snapshotId: "src-1", student: base.student, now: NOW }))
  p = setModule2SampleObservation(markModule2SampleViewed(p, NOW), "四格节奏分明", NOW)
  p = setModule2SceneSentence(p, "opening", "林小雨背着书包走在安静的走廊里。", NOW)
  p = setModule2SceneSentence(p, "development", "教室门缝下露出一角旧字条。", NOW)
  p = setModule2SceneSentence(p, "turn", "她蹲下用手电筒照亮字条上的字迹。", NOW)
  p = setModule2SceneSentence(p, "ending", "清晨阳光里她把字条收进笔记本露出微笑。", NOW)
  p = must(confirmModule2Storyboard(p, NOW))
  p = setModule2VisualWords(p, ["清晰线稿漫画", "温暖校园感"], NOW)
  p = setModule2VisualReason(p, "突出傍晚到清晨的光线转折", NOW)
  p = must(confirmModule2VisualDirection(p, NOW))

  // 完成课时 2
  p = must(initializeModule2Lesson2(p, NOW))
  p = must(setModule2Lesson2CharacterLabel(p, "林小雨"))
  p = must(setModule2Lesson2CharacterTraits(p, ["齐肩黑发", "深蓝校服外套", "帆布书包"]))
  p = must(confirmModule2Lesson2Character(p, NOW))
  p = must(setModule2Lesson2Palette(p, [
    { hex: "#2A4365", label: "走廊冷蓝" },
    { hex: "#F6AD55", label: "手电暖光" },
    { hex: "#FBD38D", label: "清晨柔金" },
  ]))
  p = must(markModule2Lesson2PalettePromptCopied(p, NOW))
  p = must(confirmModule2Lesson2Appearance(p, NOW))

  const l2Ctx = captureModule2Lesson2UploadContext(p)!
  const refV1 = buildModule2Lesson2ImageVersion({
    id: "ref-v1",
    slot: "character-reference",
    sourceSnapshotId: l2Ctx.sourceSnapshotId,
    mainAssetId: REF_ASSET_1,
    originalAssetId: REF_ASSET_1,
    prompt: "角色参考图 v1 提示词",
    referenceAssetIds: [],
    createdAt: NOW,
    toolLabel: "测试绘图工具",
    note: "",
    lesson2Context: l2Ctx,
  })
  p = addModule2ImageVersion({ ...p, assetIds: [REF_ASSET_1, REF_ASSET_2, OPEN_ASSET, DEV_ASSET] }, refV1).portfolio
  const refV2 = buildModule2Lesson2ImageVersion({
    id: "ref-v2",
    slot: "character-reference",
    sourceSnapshotId: l2Ctx.sourceSnapshotId,
    mainAssetId: REF_ASSET_2,
    originalAssetId: REF_ASSET_2,
    prompt: "角色参考图 v2 提示词",
    referenceAssetIds: [],
    createdAt: NOW,
    toolLabel: "测试绘图工具",
    note: "",
    lesson2Context: l2Ctx,
  })
  p = addModule2ImageVersion(p, refV2).portfolio
  p = must(selectModule2Lesson2ReferenceVersion(p, "ref-v1"))
  p = must(confirmModule2Lesson2ReferenceReview(p, {
    featuresVisible: true,
    noObviousConflict: true,
    reusableForLaterFrames: true,
    choiceReason: "人物清楚，可用于后续四格",
  }, NOW))
  p = must(confirmModule2Lesson2SharedSettings(p, NOW))

  // 完成课时 3
  p = must(initializeModule2Lesson3(p, NOW))
  p = must(confirmModule2Lesson3Context(p, NOW))
  p = must(setModule2Lesson3SceneDescription(p, "opening", "林小雨走在傍晚走廊里"))
  p = must(setModule2Lesson3PromptDraft(p, "opening", "起格草稿"))
  p = must(confirmModule2Lesson3PanelDescription(p, "opening", NOW))
  const openCtx = captureModule2Lesson3UploadContext(p, "opening", NOW)!
  const openV1 = buildModule2Lesson3ImageVersion({
    id: "open-v1",
    slot: "opening",
    sourceSnapshotId: p.sourceSnapshot!.id,
    mainAssetId: OPEN_ASSET,
    originalAssetId: OPEN_ASSET,
    prompt: "起格实际提示词",
    promptConfirmedAt: NOW,
    referenceAssetIds: [REF_ASSET_1],
    createdAt: NOW,
    toolLabel: "工具A",
    note: "",
    lesson3Context: openCtx,
  })
  p = addModule2ImageVersion(p, openV1).portfolio
  p = must(selectModule2Lesson3PanelVersion(p, "opening", "open-v1"))
  p = must(confirmModule2Lesson3PanelReview(p, "opening", NOW))

  p = must(setModule2Lesson3SceneDescription(p, "development", "门缝下露出一角旧字条"))
  p = must(setModule2Lesson3PromptDraft(p, "development", "承格草稿"))
  p = must(confirmModule2Lesson3PanelDescription(p, "development", NOW))
  const devCtx = captureModule2Lesson3UploadContext(p, "development", NOW)!
  const devV1 = buildModule2Lesson3ImageVersion({
    id: "dev-v1",
    slot: "development",
    sourceSnapshotId: p.sourceSnapshot!.id,
    mainAssetId: DEV_ASSET,
    originalAssetId: DEV_ASSET,
    prompt: "承格实际提示词",
    promptConfirmedAt: NOW,
    referenceAssetIds: [REF_ASSET_1, OPEN_ASSET],
    createdAt: NOW,
    toolLabel: "工具A",
    note: "",
    lesson3Context: devCtx,
  })
  p = addModule2ImageVersion(p, devV1).portfolio
  p = must(selectModule2Lesson3PanelVersion(p, "development", "dev-v1"))
  p = must(confirmModule2Lesson3PanelReview(p, "development", NOW))
  p = must(confirmModule2Lesson3BothPanels(p, NOW))
  p = must(setModule2Lesson3ConnectionText(p, "前两格走廊光线与校服外套保持一致，旧字条自然引出下一格。"))
  p = must(confirmModule2Lesson3Completion(p, NOW))

  return p
}

function addLesson4Candidate(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  id: string,
  assetId: string,
  prompt: string,
  attachedPointers?: ReturnType<typeof pointerFromRoundSource>[],
): Module2Portfolio {
  const round = portfolio.lesson4!.panels[slot].pendingGenerationRound!
  const pointers = attachedPointers ?? round.availableSources.map(pointerFromRoundSource)
  const frozen = validateAndFreezeModule2Lesson4UploadInput(portfolio, {
    slot,
    prompt,
    promptConfirmedAt: NOW,
    attachedSources: pointers,
    roundDecision: "keep-original-round",
  })
  if (!frozen.ok) throw new Error(frozen.message)
  const withAsset = frozen.portfolio.assetIds.includes(assetId)
    ? frozen.portfolio
    : { ...frozen.portfolio, assetIds: [...frozen.portfolio.assetIds, assetId] }
  const version = buildModule2Lesson4ImageVersion({
    id,
    slot,
    sourceSnapshotId: frozen.value.sourceSnapshotId,
    mainAssetId: assetId,
    originalAssetId: assetId,
    prompt,
    promptConfirmedAt: NOW,
    createdAt: NOW,
    toolLabel: "即梦",
    note: "",
    lesson4Context: frozen.value.lesson4Context,
  })
  return addModule2ImageVersion(withAsset, version).portfolio
}

describe("课时 4 第 1 关：结构化共同设定、转合短句微调与同源参考图切换", () => {
  it("第 1 关挂载结构化 Lesson4SharedSettingsCard（含拾色器、风格预设、固定负面词），弃用纯分行手填配色框", () => {
    const step1 = source("src/modules/module-2-ai-comic/lessons/lesson-4/steps/Step1TurnEndingTask.tsx")
    const settingsCard = source("src/modules/module-2-ai-comic/lessons/lesson-4/components/Lesson4SharedSettingsCard.tsx")
    expect(step1).toContain("Lesson4SharedSettingsCard")
    expect(step1).toContain(LESSON4_CONFIRM_CONTEXT_LABEL)
    expect(step1).toContain("object-contain")
    expect(step1).toContain("本课已微调")
    expect(step1).toContain("恢复原分镜")
    expect(step1).not.toContain("先写 #RRGGBB 再写名称")
    expect(settingsCard).toContain('type="color"')
    expect(settingsCard).toContain("恢复原设定")
    expect(settingsCard).toContain("禁用元素")
  })

  it("微调转合分镜、切换角色参考图与微调结构化共同设定均只写 lesson4，绝不回写课时 1—3", () => {
    const base = buildLesson3CompletedPortfolio()
    const origTurn = base.storyboard.frames.turn.sceneSentence
    const origEnding = base.storyboard.frames.ending.sceneSentence
    const origL2Label = base.lesson2!.characterLabel
    const origL2Ref = base.selectedVersions["character-reference"]

    let p = must(initializeModule2Lesson4(base, NOW))

    // 1. 微调转合短句
    p = must(setModule2Lesson4WorkingNarrative(p, {
      turn: "微调后的转：手电筒照亮字条背面的地图。",
      ending: "微调后的合：两人在晨光里一起走向花园。",
    }))
    expect(getModule2Lesson4NarrativeModification(p).modified).toBe(true)
    expect(getModule2Lesson4EffectiveSentences(p).turn).toContain("手电筒照亮字条背面")
    expect(p.storyboard.frames.turn.sceneSentence).toBe(origTurn)
    expect(p.storyboard.frames.ending.sceneSentence).toBe(origEnding)

    // 恢复原分镜
    p = must(resetModule2Lesson4WorkingNarrative(p))
    expect(getModule2Lesson4NarrativeModification(p).modified).toBe(false)
    expect(getModule2Lesson4EffectiveSentences(p).turn).toBe(origTurn)

    // 2. 切换同源已有角色参考图
    p = must(selectModule2Lesson4ReferenceVersion(p, "ref-v2"))
    expect(isModule2Lesson4ReferenceModified(p)).toBe(true)
    expect(getModule2Lesson4EffectiveReferenceVersion(p)?.id).toBe("ref-v2")
    expect(p.selectedVersions["character-reference"]).toBe(origL2Ref)
    p = must(resetModule2Lesson4ReferenceVersion(p))
    expect(isModule2Lesson4ReferenceModified(p)).toBe(false)
    expect(getModule2Lesson4EffectiveReferenceVersion(p)?.id).toBe("ref-v1")

    // 3. 微调结构化共同设定
    p = must(setModule2Lesson4WorkingSharedSettings(p, {
      characterLabel: "林小雨（冬季围巾版）",
      traits: ["齐肩黑发", "深蓝校服外套", "帆布书包", "米白针织围巾"],
      visualWords: ["清晰线稿漫画", "清晨逆光感"],
      palette: [
        { hex: "#2A4365", label: "走廊冷蓝" },
        { hex: "#F6AD55", label: "手电暖光" },
        { hex: "#68D391", label: "窗外新绿" },
      ],
      supportingNote: "关键道具：半张折叠旧字条与银色小手电筒；背景保持教学楼走廊。",
    }, NOW))
    expect(isModule2Lesson4SettingsModified(p)).toBe(true)
    expect(getModule2Lesson4EffectiveSettings(p)?.characterLabel).toBe("林小雨（冬季围巾版）")
    expect(p.lesson2?.characterLabel).toBe(origL2Label)
    expect(p.lesson3?.workingSharedSettings ?? null).toBeNull()

    p = must(resetModule2Lesson4WorkingSharedSettings(p))
    expect(isModule2Lesson4SettingsModified(p)).toBe(false)
  })
})

describe("课时 4 第 2/3 关：四子步工作台、参考来源上限、互斥附图核对、轮次差异提示（A03）与旧图补核对", () => {
  it("工作台与外层壳 1:1 对齐课时 3 视觉与按钮结构，保持四子步停留记忆、单张下载、附图互斥、A03 轮次漂移双按钮且上传不自动选定", () => {
    const routesSrc = source("src/modules/module-2-ai-comic/lessons/lesson-4/routes.tsx")
    expect(routesSrc).toContain("--module2-lesson-chrome-height")
    expect(routesSrc).toContain("syncModule2Lesson4Flags")

    const workshop = source("src/modules/module-2-ai-comic/lessons/lesson-4/components/Lesson4PanelWorkshop.tsx")
    expect(workshop).toContain("border-2 border-primary/40 bg-primary/10")
    expect(workshop).toContain("ExternalStepSketch")
    expect(workshop).toContain("确认画面与提示词，下一步")
    expect(workshop).toContain("下一步：添加图片")
    expect(workshop).toContain("返回上一步")
    expect(workshop).toContain("确认记录并保存这张")
    expect(workshop).toContain("去选定本格画面")
    expect(workshop).toContain('prevLabel="上一关"')
    expect(workshop).toContain('drift.status === "drifted"')
    expect(workshop).toContain("drift.message")
    expect(workshop).toContain("LESSON4_KEEP_ROUND_LABEL")
    expect(workshop).toContain("LESSON4_NEW_ROUND_LABEL")
    expect(LESSON4_KEEP_ROUND_LABEL).toBe("按原轮次保存候选")
    expect(LESSON4_NEW_ROUND_LABEL).toBe("按当前最新选图开始新一轮")
    expect(workshop).toContain("本次未附参考图")
    expect(workshop).toContain("上传不会自动选定")
    expect(workshop).toContain("下载这张")

    const stay = normalizeLesson4PanelSubstepStay({ current: 1, reached: 4 })
    expect(stay).toEqual({ current: 1, reached: 4 })
    expect(
      isLesson4PanelSubstepUnlocked(3, {
        stay,
        descriptionConfirmed: true,
        savedVersionCount: 0,
        isTeacherMode: false,
      }),
    ).toBe(true)
    expect(
      resolveEffectiveLesson4PanelSubstep({
        stay: { current: 4, reached: 4 },
        descriptionConfirmed: true,
        savedVersionCount: 0,
        isTeacherMode: false,
      }),
    ).toBe(3)
  })

  it("转最多 3 项参考来源、合最多 4 项参考来源；重进子步 2 不覆盖未核对轮次；转改选后合精准触发轮次漂移提示", () => {
    let p = must(initializeModule2Lesson4(buildLesson3CompletedPortfolio(), NOW))
    p = must(confirmModule2Lesson4Context(p, NOW))

    // 第 2 关「转」可用参考来源最多 3 项：character-reference / opening / development
    const turnSources = listModule2Lesson4AvailableSources(p, "turn")
    expect(turnSources.map(s => s.role)).toEqual(["character-reference", "opening", "development"])

    p = must(setModule2Lesson4SceneDescription(p, "turn", "蹲下用手电筒照亮门缝下的半张旧字条"))
    const turnDraft = buildModule2Lesson4PromptDraftFromPortfolio(p, "turn")
    expect(turnDraft).toContain("本格叙事任务（第 3 格·转）：")
    p = must(setModule2Lesson4PromptDraft(p, "turn", turnDraft, { rebuildBasis: true }))
    expect(isModule2Lesson4PromptDraftStale(p, "turn")).toBe(false)
    p = must(confirmModule2Lesson4PanelDescription(p, "turn", NOW))
    p = must(rememberModule2Lesson4GenerationRound(p, "turn", NOW))

    const firstRoundId = p.lesson4!.panels.turn.pendingGenerationRound!.roundId
    // 重进子步 2 不得覆盖未核对完的 pendingGenerationRound
    p = must(rememberModule2Lesson4GenerationRound(p, "turn", LATER))
    expect(p.lesson4!.panels.turn.pendingGenerationRound!.roundId).toBe(firstRoundId)

    // 添加两版「转」候选图（上传本身不自动选定）
    p = addLesson4Candidate(p, "turn", "turn-v1", TURN_ASSET_A, "转格实际提示词 v1")
    expect(p.selectedVersions.turn).toBeUndefined()

    // 第二版候选再开一轮后上传
    p = must(rememberModule2Lesson4GenerationRound(p, "turn", NOW))
    p = addLesson4Candidate(p, "turn", "turn-v2", TURN_ASSET_B, "转格实际提示词 v2", [])
    expect(resolveLesson4AttachedBadgeText(p.imageVersions.find(v => v.id === "turn-v2")!)).toBe("未附参考图")

    // 先选定 turn-v1 完成第 2 关
    p = must(selectModule2Lesson4PanelVersion(p, "turn", "turn-v1"))
    p = must(confirmModule2Lesson4PanelReview(p, "turn", NOW))
    expect(computeModule2Lesson4Gates(p).step2).toBe(true)

    // 第 3 关「合」可用参考来源最多 4 项：character-reference / opening / development / turn
    const endingSources = listModule2Lesson4AvailableSources(p, "ending")
    expect(endingSources.map(s => s.role)).toEqual([
      "character-reference",
      "opening",
      "development",
      "turn",
    ])

    p = must(setModule2Lesson4SceneDescription(p, "ending", "清晨阳光里把字条夹进笔记本微笑"))
    p = must(setModule2Lesson4PromptDraft(p, "ending", "合格提示词草稿", { rebuildBasis: true }))
    p = must(confirmModule2Lesson4PanelDescription(p, "ending", NOW))
    p = must(rememberModule2Lesson4GenerationRound(p, "ending", NOW))
    expect(describeModule2Lesson4RoundDrift(p, "ending").status).toBe("aligned")

    // 学生拿着 turn-v1 去生图，回来前改选成了 turn-v2 -> 触发轮次差异提示（A03）
    p = must(selectModule2Lesson4PanelVersion(p, "turn", "turn-v2"))
    p = must(confirmModule2Lesson4PanelReview(p, "turn", LATER))
    const drift = describeModule2Lesson4RoundDrift(p, "ending")
    expect(drift.status).toBe("drifted")
    expect(drift.message).toContain("这一张作画时用的是转")
    expect(drift.message).toContain("现在选的是转")

    // 改 ending 的画面描述绝不使 turn 的 G2 门禁失效
    p = must(setModule2Lesson4SceneDescription(p, "ending", "清晨阳光里把字条收进书包微笑"))
    expect(computeModule2Lesson4Gates(p).step2).toBe(true)
  })

  it("支持 legacy-v1 历史图三态提示词补核对（unknown 阻塞过关，supplemented 补录后放行且不改原版本）", () => {
    let p = must(initializeModule2Lesson4(buildLesson3CompletedPortfolio(), NOW))
    p = must(confirmModule2Lesson4Context(p, NOW))
    p = must(setModule2Lesson4SceneDescription(p, "turn", "蹲下捡起字条"))
    p = must(confirmModule2Lesson4PanelDescription(p, "turn", NOW))

    const legacyTurn: ImageVersion = {
      id: "legacy-turn-1",
      slot: "turn",
      sourceSnapshotId: p.sourceSnapshot!.id,
      mainAssetId: LEGACY_ASSET,
      originalAssetId: LEGACY_ASSET,
      prompt: "",
      referenceAssetIds: [],
      createdAt: NOW,
      toolLabel: "",
      note: "",
      recordOrigin: "legacy-v1",
      lesson2Context: null,
      lesson3Context: null,
      promptConfirmedAt: null,
      lesson4Context: null,
      lesson5Context: null,
    }
    p = addModule2ImageVersion({ ...p, assetIds: [...p.assetIds, LEGACY_ASSET] }, legacyTurn).portfolio
    p = must(selectModule2Lesson4PanelVersion(p, "turn", "legacy-turn-1"))

    // 尚未补核对时不可确认选图复核
    expect(confirmModule2Lesson4PanelReview(p, "turn", NOW).ok).toBe(false)

    // 标为 unknown 可保存记录但仍不能作为完成选定图
    p = must(reviewModule2Lesson4LegacyVersionPrompt(p, {
      versionId: "legacy-turn-1",
      status: "unknown",
      note: "外部历史已清空",
    }, NOW))
    expect(confirmModule2Lesson4PanelReview(p, "turn", NOW).ok).toBe(false)

    // 标为 supplemented 补录后可通过复核，且原版本 prompt 仍保持为空不被篡改
    p = must(reviewModule2Lesson4LegacyVersionPrompt(p, {
      versionId: "legacy-turn-1",
      status: "supplemented",
      actualPromptText: "从生图历史找回的转格实际提示词",
      note: "已核对",
    }, LATER))
    p = must(confirmModule2Lesson4PanelReview(p, "turn", LATER))
    expect(computeModule2Lesson4Gates(p).step2).toBe(true)
    expect(p.imageVersions.find(v => v.id === "legacy-turn-1")?.prompt).toBe("")
  })
})

describe("课时 4 第 4 关：四格同屏、短句先藏后显、单版/多版对比、Check 1 与损坏图拦截", () => {
  it("四格同屏使用窄屏单列、稍宽双列、宽屏一行，短句开关不进入完成保存，且列出 4 条观察线索", () => {
    expect(LESSON4_FOUR_GRID_CLASS).toContain("grid-cols-1")
    expect(LESSON4_FOUR_GRID_CLASS).toContain("min-[480px]:grid-cols-2")
    expect(LESSON4_FOUR_GRID_CLASS).toContain("xl:grid-cols-4")
    expect(LESSON4_CHECK1_OBSERVATION_CLUES).toHaveLength(4)

    const step4 = source("src/modules/module-2-ai-comic/lessons/lesson-4/steps/Step4ReadThrough.tsx")
    expect(step4).toContain("LESSON4_FOUR_GRID_CLASS")
    expect(step4).toContain("object-contain")
    expect(step4).toContain("展开四句分镜")
    expect(step4).toContain("收起四句分镜")
    expect(step4).toContain("grid-cols-3")
    expect(step4).toContain("下一项 →")
    expect(step4).toContain("填好了，看下一项 →")
    expect(step4).toContain("返回第 3 关")
    expect(step4).toContain("查看本课小结")
    expect(step4).toContain("LESSON4_SENTENCE_TOGGLE_NOTE")
    expect(step4).toContain("LESSON4_CHECK1_OBSERVATION_CLUES")
    expect(step4).toContain(LESSON4_SAVE_LABEL)
    expect(LESSON4_SENTENCE_TOGGLE_NOTE).toContain("不影响完成判定")

    const saveStart = step4.indexOf("const save")
    const save = step4.slice(saveStart, step4.indexOf("return (", saveStart))
    expect(save).toContain("probeLesson4CriticalAssetsOnce")
    expect(save).toContain("verifyLesson4CriticalAssetsOnce")
    expect(save).toContain("confirmModule2Lesson4Check1")
    expect(save).toContain("commitWhenSaved")
    expect(save).not.toContain("showSentences")
  })

  it("一版免对比，多版必须对比（含共用同一 mainAssetId 的两版；损坏图不计入且不可选），Check 1 支持有依据的暂未发现明显问题", () => {
    const step4 = source("src/modules/module-2-ai-comic/lessons/lesson-4/steps/Step4ReadThrough.tsx")
    expect(step4).toContain("LESSON4_SINGLE_VERSION_NOTE")
    expect(step4).toContain("LESSON4_MULTI_VERSION_NOTE")
    expect(LESSON4_SINGLE_VERSION_NOTE).toContain("不用对比")
    expect(LESSON4_MULTI_VERSION_NOTE).toContain("两版或更多")
    expect(step4).toContain("不计入需要对比的版本")
    expect(LESSON4_CHECK1_HINT).toContain("暂未发现明显问题")
    expect(step4).toContain("暂未发现明显问题")
    expect(step4).not.toContain("进入课时 5")
    expect(step4).toContain("Lesson4StageSnapshotButton")

    // 构造完整四格：turn 共用同一可读 mainAssetId 存了 2 个不同 versionId + 1 个损坏图；ending 仅 1 版可读图
    let p = must(initializeModule2Lesson4(buildLesson3CompletedPortfolio(), NOW))
    p = must(confirmModule2Lesson4Context(p, NOW))

    p = must(setModule2Lesson4SceneDescription(p, "turn", "蹲下捡起字条"))
    p = must(confirmModule2Lesson4PanelDescription(p, "turn", NOW))
    p = must(rememberModule2Lesson4GenerationRound(p, "turn", NOW))
    p = addLesson4Candidate(p, "turn", "turn-same-a", TURN_ASSET_A, "转格提示词 A")
    p = must(rememberModule2Lesson4GenerationRound(p, "turn", NOW))
    p = addLesson4Candidate(p, "turn", "turn-same-b", TURN_ASSET_A, "转格提示词 B（同图二传）")
    p = must(rememberModule2Lesson4GenerationRound(p, "turn", NOW))
    p = addLesson4Candidate(p, "turn", "turn-broken", TURN_ASSET_B, "转格损坏图")
    p = must(selectModule2Lesson4PanelVersion(p, "turn", "turn-same-b"))
    p = must(confirmModule2Lesson4PanelReview(p, "turn", NOW))

    p = must(setModule2Lesson4SceneDescription(p, "ending", "清晨微笑收好字条"))
    p = must(confirmModule2Lesson4PanelDescription(p, "ending", NOW))
    p = must(rememberModule2Lesson4GenerationRound(p, "ending", NOW))
    p = addLesson4Candidate(p, "ending", "end-only-1", END_ASSET_A, "合格唯一版本")
    p = must(selectModule2Lesson4PanelVersion(p, "ending", "end-only-1"))
    p = must(confirmModule2Lesson4PanelReview(p, "ending", NOW))

    const readableOpts = {
      readabilityVerified: true,
      readableAssetIds: new Set([REF_ASSET_1, REF_ASSET_2, OPEN_ASSET, DEV_ASSET, TURN_ASSET_A, END_ASSET_A]),
    }

    // turn 有 2 个可读 versionId（即使共用 TURN_ASSET_A）+ 1 个损坏图 -> 可读数为 2，必须对比，且不能选损坏图
    expect(countModule2Lesson4ReadablePanelVersions(p, "turn", readableOpts)).toBe(2)
    expect(lesson4ChoiceReviewRequired(p, "turn", readableOpts)).toBe(true)
    expect(lesson4SlotVersionGroups(p, "turn", readableOpts).damaged.map(v => v.id)).toEqual(["turn-broken"])
    expect(resolveInitialLesson4CheckTab(p, readableOpts)).toBe("turn")

    // ending 仅 1 个可读版本 -> 免对比
    expect(lesson4ChoiceReviewRequired(p, "ending", readableOpts)).toBe(false)

    // 误拿损坏图当对比图必须被拒绝
    expect(
      confirmModule2Lesson4Check1(p, {
        text: "暂未发现明显问题，第 3 格捡起字条到第 4 格收进笔记本动作连贯。",
        turnChoice: {
          comparisonVersionId: "turn-broken",
          adjustmentSummary: "调整了光线词",
          choiceReason: "这版更清楚",
        },
      }, LATER, readableOpts).ok,
    ).toBe(false)

    // 实时写入多版本对比与 Check 1 文本（有依据的“暂未发现明显问题”），重验关键资产通过后完成本课
    p = must(updateModule2Lesson4VersionChoiceReview(p, "turn", {
      comparisonVersionId: "turn-same-a",
      adjustmentSummary: "核对了附图条件与蹲下动作词",
      choiceReason: "turn-same-b 记录完整且手电光束对准字条",
    }, LATER, readableOpts))
    p = must(setModule2Lesson4Check1Text(
      p,
      "暂未发现明显问题：四格里林小雨的深蓝外套和帆布书包一致，从走廊发现字条到清晨微笑收好字条因果清楚。",
    ))
    expect(verifyLesson4CriticalAssetsOnce(p, readableOpts).ok).toBe(true)

    p = must(confirmModule2Lesson4Check1(p, {
      text: p.lesson4!.check1.text,
      turnChoice: p.lesson4!.check1.versionChoiceReviews.turn,
      endingChoice: null,
    }, LATER, readableOpts))
    expect(computeModule2Lesson4Gates(p, readableOpts).completed).toBe(true)

    // 若四格中任一已选主图损坏不可读，verifyLesson4CriticalAssetsOnce 立即拦截且 completed 降为 false
    const brokenEndingOpts = {
      readabilityVerified: true,
      readableAssetIds: new Set([REF_ASSET_1, REF_ASSET_2, OPEN_ASSET, DEV_ASSET, TURN_ASSET_A]),
    }
    const brokenReport = verifyLesson4CriticalAssetsOnce(p, brokenEndingOpts)
    expect(brokenReport.ok).toBe(false)
    expect(computeModule2Lesson4Gates(p, brokenEndingOpts).completed).toBe(false)
  })
})

describe("模块入口、顶栏进度、首页续学与学习包导入预览衔接", () => {
  it("课时 4—6 入口已开放，漫画页仅限学生，首页与完成弹窗挂阶段快照，学习包预览自然展示课时 4 状态", () => {
    expect(MODULE2_LESSON_REGISTRY.find(lesson => lesson.id === 4)?.available).toBe(true)
    expect(MODULE2_LESSON_REGISTRY.find(lesson => lesson.id === 5)?.available).toBe(true)
    expect(MODULE2_LESSON_REGISTRY.find(lesson => lesson.id === 6)?.available).toBe(true)

    const routes = source("src/modules/module-2-ai-comic/routes.tsx")
    expect(routes).toContain('path="lesson/4/*"')
    expect(routes).toContain('path="lesson/5/*"')
    expect(routes).toContain('path="*"')
    expect(routes).toContain('const Lesson6StudentPreview = lazy(() => import("./lessons/lesson-6/Lesson6StudentPreview"))')
    expect(routes).toMatch(/!isTeacherMode && [^]*?path="comic" element=\{<Lesson6StudentPreview/)

    const home = source("src/modules/module-2-ai-comic/pages/Module2HomePage.tsx")
    expect(home).toContain("确认第四课初版、四格图片齐全后，可以先进入课时 6")
    expect(home).not.toContain("课时 6 还没开放")
    expect(home).toContain("课时 6 定稿后")
    expect(home).toContain("Lesson6Downloads")
    expect(home).not.toContain("课时 5—6 还没开放")
    expect(home).toContain("Lesson4StageSnapshotButton")
    expect(home).toContain("getModule2Lesson4CardSnapshotButton")

    const panel = source("src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3CompletePanel.tsx")
    expect(panel).toContain("进入课时 4")
    expect(panel).toContain('navigate("/module/2/lesson/4")')

    const complete = source("src/modules/module-2-ai-comic/lessons/lesson-4/components/Lesson4CompletePanel.tsx")
    expect(complete).toContain("保存学习包")
    expect(complete).toContain("回到首页")
    expect(complete).toContain("进入课时 5")
    expect(complete).toContain('navigate("/module/2/lesson/5/step/1")')
    expect(complete).not.toContain("课时 5 还没开放")
    expect(complete).toContain("snapshotSlot")

    // 验证课时 3 完成 -> 首页提示「开始课时 4」；进入课时 4 -> 提示「继续学习」；学生课时 5、6 因前课未完成而锁定，教师可进入讲解
    const l3Done = buildLesson3CompletedPortfolio()
    expect(canAccessModule2Lesson(l3Done, 4, false)).toBe(true)
    expect(canAccessModule2Lesson(l3Done, 5, false)).toBe(false)
    expect(canAccessModule2Lesson(l3Done, 5, true)).toBe(true)
    expect(canAccessModule2Lesson(l3Done, 6, false)).toBe(false)
    expect(canAccessModule2Lesson(l3Done, 6, true)).toBe(true)
    expect(resolveModule2HomeContinue(l3Done)).toEqual({
      label: "开始课时 4",
      path: "/module/2/lesson/4",
      hint: null,
    })
    expect(describeLearningPackage(l3Done).lesson4Label).toBe("未开始")

    let l4InProgress = must(initializeModule2Lesson4(l3Done, NOW))
    l4InProgress = must(confirmModule2Lesson4Context(l4InProgress, NOW))
    expect(resolveModule2HomeContinue(l4InProgress)).toEqual({
      label: "继续学习",
      path: "/module/2/lesson/4/step/2",
      hint: "当前在课时 4 第 2 关",
    })

    const topItems = buildModule2TopProgressItems(l4InProgress, 4, false)
    expect(topItems.find(i => i.id === 4)?.status).toBe("current")
    expect(topItems.find(i => i.id === 5)?.status).toBe("locked")
    expect(topItems.find(i => i.id === 6)?.status).toBe("locked")

    const preview = describeLearningPackage(l4InProgress)
    expect(preview.lesson4Started).toBe(true)
    expect(preview.lesson4Completed).toBe(false)
    expect(preview.lesson4Label).toBe("进行中（第 2 关）")
    expect(preview.lesson4SelectionSummary).toBe("转：未选图 · 合：未选图")
  })
})
