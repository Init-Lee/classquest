/**
 * 文件说明：模块 2 课时 3「画出“起”和“承”」四关页面、单格闭环工作台、第 4 关三页签文件夹与多版本选择依据、提示词组装、门禁守卫与交互契约回归测试。
 * 职责：覆盖验收场景 A02（未完成前课拦截、教师模式放行、课时 4—6 锁定）、A03（只初始化一次，刷新/导入/回看不覆盖）、A04（按格全流程闭环 G2「起」/ G3「承」、改「承」描述不使 G2 失效、改「起」描述联动待复核但保留「承」草稿与图片、仅改待生成草稿不失效旧成果）、A11（上传不自动选定、错槽或不可读资产不放行）、A13（设定更新后旧图经明确复核可沿用且历史上下文不变）、A14（“未发现明显问题”配画面依据可完成）、A25（旧漫画图提示词补核对三态）、4 子步骤会话导航与第 4 关三页签文件夹/多版本对比依据规则，并锁定所有图片 object-contain、第 3 关左侧「起」已选图参照、默认不预勾核对/附图及完成窗契约。
 * 更新触发：当课时 3 四关配置、单格闭环门禁、第 4 关三页签或多版本依据门禁、4 子步骤导航、提示词草稿顺序、旧图补核对面板或页面源码契约变化时，需要同步更新本文件。
 */

import { existsSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  addModule2ImageVersion,
  buildModule2Lesson2ImageVersion,
  buildModule2Lesson3ImageVersion,
  captureModule2Lesson3UploadContext,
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
  readModule2Portfolio,
  selectModule2Lesson2ReferenceVersion,
  setModule2Lesson2CharacterLabel,
  setModule2Lesson2CharacterTraits,
  setModule2Lesson2Palette,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import {
  computeModule2Lesson3Gates,
  computeModule2Lesson3PanelGate,
  getModule2Lesson3FurthestStep,
  isModule2Lesson3PromptDraftStale,
  isModule2Lesson3SettingsModified,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  confirmModule2Lesson3BothPanels,
  confirmModule2Lesson3Completion,
  confirmModule2Lesson3Context,
  confirmModule2Lesson3PanelDescription,
  confirmModule2Lesson3PanelReview,
  initializeModule2Lesson3,
  reviewModule2LegacyVersionPrompt,
  selectModule2Lesson3PanelVersion,
  setModule2Lesson3ConnectionText,
  setModule2Lesson3PromptDraft,
  setModule2Lesson3SceneDescription,
  setModule2Lesson3WorkingNarrative,
  setModule2Lesson3WorkingSharedSettings,
  updateModule2Lesson3VersionChoiceReview,
  verifyModule2Lesson3PanelStepReady,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import {
  createNewModule2Portfolio,
  type ImageVersion,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import {
  MODULE2_LESSON3_CONFIG,
  MODULE2_LESSON3_PANEL_META,
  MODULE2_LESSON3_STEPS,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/config"
import {
  LESSON3_IMAGE_LOADING_TEXT,
  LESSON3_IMAGE_MISSING_TEXT,
  LESSON3_LEGACY_PROMPT_UNVERIFIED_WARNING,
  LESSON3_PANEL_SUBSTEP_LABELS,
  LESSON3_PROMPT_MANUAL_TWEAK_NOTICE,
  LESSON3_PROMPT_STALE_NOTICE,
  LESSON3_STEP3_COMPARE_OPENING_HINT,
  LESSON3_STEP3_DUAL_REF_DOWNLOAD_HINT,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/copy"
import {
  buildLesson3UpstreamChangedLabels,
  canEnterModule2Lesson3Step,
  canOpenModule2Lesson3,
  getModule2Lesson3GuardReason,
  getModule2Lesson3OpenBlockDetail,
  getModule2Lesson3RouteRedirect,
  lesson3Step1BlockReason,
  lesson3Step2BlockReason,
  lesson3Step3BlockReason,
  lesson3Step3MissingItems,
  lesson3Step4BlockReason,
  resolveInitialStep4Tab,
  resolveLesson3ReferenceBadgeText,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/guards"
import {
  isPanelSubstepUnlocked,
  normalizePanelSubstepStay,
  resolveEffectivePanelSubstep,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/panel-substep"
import {
  buildModule2Lesson3PromptDraft,
  buildModule2Lesson3PromptDraftFromPortfolio,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/prompt-draft"

const NOW = "2026-11-18T08:00:00.000Z"
const LATER = "2026-11-18T08:15:00.000Z"
const REF_ASSET = `sha256:${"aa".repeat(32)}`
const OPEN_ASSET = `sha256:${"bb".repeat(32)}`
const DEV_ASSET = `sha256:${"cc".repeat(32)}`
const LEGACY_ASSET = `sha256:${"dd".repeat(32)}`

function must<T extends { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }>(res: T): Module2Portfolio {
  if (!res.ok) throw new Error(res.reason)
  return res.portfolio
}

function buildPrerequisitesReadyPortfolio(): Module2Portfolio {
  const base = createNewModule2Portfolio(
    { clazz: "初一（4）班", studentName: "苏桐", classSeatCode: "0418" },
    NOW,
  )
  const staged = saveModule2SourceImportDraft(base, {
    origin: "classquest-html-v1",
    filename: "齿轮小鸟.html",
    sourceFileSha256: "f".repeat(64),
    importedAt: NOW,
    sourceConfirmedAt: null,
    student: { ...base.student },
    storyTitle: "阁楼里的发条鸟",
    parts: {
      opening: "阁楼窗边的发条小鸟卡住了齿轮。",
      development: "小猫推来一滴润滑油。",
      turn: "发条重新转动起来。",
      ending: "发条小鸟飞向清晨的屋檐。",
    },
    isTeachingSample: false,
    importNote: "",
  })
  let p = must(confirmModule2SourceImportDraft(staged, {
    snapshotId: "src-bird",
    student: base.student,
    now: NOW,
  }))
  p = markModule2SampleViewed(p, NOW)
  p = setModule2SampleObservation(p, "一格只画一个关键动作瞬间。", NOW)
  p = setModule2SceneSentence(p, "opening", "黄铜发条鸟停在窗台，翅膀齿轮卡住了一片落叶", NOW)
  p = setModule2SceneSentence(p, "development", "灰白小猫用爪子把小油瓶推到发条鸟脚边", NOW)
  p = setModule2SceneSentence(p, "turn", "油滴落在齿轮上，翅膀微微展开", NOW)
  p = setModule2SceneSentence(p, "ending", "晨光里发条鸟振翅飞出阁楼木窗", NOW)
  p = must(confirmModule2Storyboard(p, NOW))
  p = setModule2VisualWords(p, ["温暖手绘", "细腻线稿"], NOW)
  p = setModule2VisualReason(p, "突出黄铜齿轮与木窗的质感", NOW)
  p = must(confirmModule2VisualDirection(p, NOW))

  p = must(initializeModule2Lesson2(p, NOW))
  p = must(setModule2Lesson2CharacterLabel(p, "发条小鸟"))
  p = must(setModule2Lesson2CharacterTraits(p, ["黄铜色圆肚子", "背部外露银色发条钥匙", "透明薄片翅膀"]))
  p = must(confirmModule2Lesson2Character(p, NOW))
  p = must(setModule2Lesson2Palette(p, [
    { hex: "#C89B3C", label: "黄铜金" },
    { hex: "#5C4033", label: "胡桃木" },
    { hex: "#E8F1F5", label: "晨雾白" },
  ]))
  p = must(markModule2Lesson2PalettePromptCopied(p, NOW))
  p = must(confirmModule2Lesson2Appearance(p, NOW))

  const refVer = buildModule2Lesson2ImageVersion({
    id: "ref-bird-v1",
    slot: "character-reference",
    sourceSnapshotId: "src-bird",
    mainAssetId: REF_ASSET,
    originalAssetId: REF_ASSET,
    prompt: "发条小鸟角色参考图提示词",
    referenceAssetIds: [],
    createdAt: NOW,
    toolLabel: "",
    note: "",
    lesson2Context: {
      sourceSnapshotId: "src-bird",
      storyboardSnapshot: {
        opening: "黄铜发条鸟停在窗台，翅膀齿轮卡住了一片落叶",
        development: "灰白小猫用爪子把小油瓶推到发条鸟脚边",
        turn: "油滴落在齿轮上，翅膀微微展开",
        ending: "晨光里发条鸟振翅飞出阁楼木窗",
      },
      settingsSnapshot: {
        characterLabel: "发条小鸟",
        traits: ["黄铜色圆肚子", "背部外露银色发条钥匙", "透明薄片翅膀"],
        visualWords: ["温暖手绘", "细腻线稿"],
        paletteHexes: ["#C89B3C", "#5C4033", "#E8F1F5"],
        referenceStyleId: null,
        supportingNote: "",
      },
    },
  })
  p = addModule2ImageVersion(p, refVer).portfolio
  p = must(selectModule2Lesson2ReferenceVersion(p, "ref-bird-v1"))
  p = must(confirmModule2Lesson2ReferenceReview(p, {
    featuresVisible: true,
    noObviousConflict: true,
    reusableForLaterFrames: true,
    choiceReason: "发条钥匙和黄铜圆肚子很清楚",
  }, NOW))
  return must(confirmModule2Lesson2SharedSettings(p, NOW))
}

describe("课时 3 四关配置与单格 4 子步骤会话导航", () => {
  it("四关标题与时间分配为 5 + 14 + 14 + 7 = 40 分钟，按格子全流程闭环切分", () => {
    expect(MODULE2_LESSON3_CONFIG.totalMinutes).toBe(40)
    expect(MODULE2_LESSON3_STEPS.map(s => ({ id: s.id, title: s.title, minutes: s.minutes }))).toEqual([
      { id: 1, title: "明确两格叙事任务", minutes: 5 },
      { id: 2, title: "画出第 1 格“起”", minutes: 14 },
      { id: 3, title: "画出第 2 格“承”", minutes: 14 },
      { id: 4, title: "检查前后衔接", minutes: 7 },
    ])
    expect(MODULE2_LESSON3_STEPS.reduce((sum, s) => sum + s.minutes, 0)).toBe(40)
    expect(MODULE2_LESSON3_PANEL_META.opening.continueLabel).toBe("“起”已选定，进入下一关画“承”")
    expect(MODULE2_LESSON3_PANEL_META.development.continueLabel).toBe("“承”已选定，进入下一关检查衔接")
  })

  it("4 子步骤规则：初次未确认描述时禁用 2/3/4；描述确认且已有版本或旧图时 1/2/3/4 直接开放可点", () => {
    expect(LESSON3_PANEL_SUBSTEP_LABELS.map(s => s.label)).toEqual([
      "1. 画面与提示词",
      "2. 外部工具生成",
      "3. 添加图片并核对",
      "4. 选定本格画面",
    ])
    expect(normalizePanelSubstepStay({ current: 4, reached: 2 })).toEqual({ current: 2, reached: 2 })

    // 1) 初次尚未确认本格画面描述：子步骤 2/3/4 禁用，停在 1
    const unconfirmedInput = {
      stay: { current: 3 as const, reached: 3 as const },
      descriptionConfirmed: false,
      savedVersionCount: 0,
    }
    expect(resolveEffectivePanelSubstep(unconfirmedInput)).toBe(1)
    expect(([1, 2, 3, 4] as const).filter(step => isPanelSubstepUnlocked(step, unconfirmedInput))).toEqual([1])

    // 2) 描述已确认但尚无已保存图片：开放 1/2，点过下一步（reached >= 3）后开放 3，4 在保存图片前锁定
    const confirmedNoImg = {
      stay: { current: 2 as const, reached: 2 as const },
      descriptionConfirmed: true,
      savedVersionCount: 0,
    }
    expect(resolveEffectivePanelSubstep(confirmedNoImg)).toBe(2)
    expect(([1, 2, 3, 4] as const).filter(step => isPanelSubstepUnlocked(step, confirmedNoImg))).toEqual([1, 2])

    // 3) 描述已确认且已有已存版本或旧图：子步骤 1/2/3/4 全部直接可点，不强迫重走上传即可点进 4 选旧图复核
    const withExistingImg = {
      stay: { current: 4 as const, reached: 4 as const },
      descriptionConfirmed: true,
      savedVersionCount: 1,
    }
    expect(resolveEffectivePanelSubstep(withExistingImg)).toBe(4)
    expect(([1, 2, 3, 4] as const).filter(step => isPanelSubstepUnlocked(step, withExistingImg))).toEqual([1, 2, 3, 4])
  })
})

describe("课时 3 提示词草稿组装（prompt-draft.ts）", () => {
  it("严格遵循六段顺序，非人类主角沿用本人原设定，零硬编码林禾/男生/校园/夜间/下午/1:1", () => {
    const ready = buildPrerequisitesReadyPortfolio()
    const started = must(initializeModule2Lesson3(ready, NOW))
    const draft = buildModule2Lesson3PromptDraftFromPortfolio(started, "opening")

    const idxTask = draft.indexOf("本格叙事任务")
    const idxMoment = draft.indexOf("单一瞬间画面描述")
    const idxChar = draft.indexOf("角色稳定外观特征")
    const idxStyle = draft.indexOf("画风与整体配色方向")
    const idxLight = draft.indexOf("本格时间与光线提示")
    const idxConstraint = draft.indexOf("画面约束")

    expect(idxTask).toBeGreaterThanOrEqual(0)
    expect(idxMoment).toBeGreaterThan(idxTask)
    expect(idxChar).toBeGreaterThan(idxMoment)
    expect(idxStyle).toBeGreaterThan(idxChar)
    expect(idxLight).toBeGreaterThan(idxStyle)
    expect(idxConstraint).toBeGreaterThan(idxLight)

    expect(draft).toContain("发条小鸟")
    expect(draft).toContain("黄铜色圆肚子；背部外露银色发条钥匙；透明薄片翅膀")
    expect(draft).toContain("温暖手绘、细腻线稿")
    expect(draft).toContain("黄铜金（#C89B3C）")
    expect(draft).toContain("单格漫画画面")
    expect(draft).toContain("不要在画面中直接生成中文对白文字")

    for (const forbidden of ["林禾", "男生", "初中生", "校园", "夜间", "下午", "1:1"]) {
      expect(draft).not.toContain(forbidden)
    }

    const devDraft = buildModule2Lesson3PromptDraft({
      slot: "development",
      sceneSentence: "小猫推来小油瓶",
      sceneDescription: "阁楼木地板上，灰白小猫前爪抵住透明小油瓶推向发条小鸟脚边",
      characterLabel: "发条小鸟",
      traits: ["黄铜色圆肚子"],
      supportingNote: "灰白小猫体型比发条小鸟大一圈",
      visualWords: ["温暖手绘"],
      palette: [{ hex: "#C89B3C", label: "" }],
    })
    expect(devDraft).toContain("第 2 格·承")
    expect(devDraft).toContain("同场其他角色区分：灰白小猫体型比发条小鸟大一圈")
    expect(devDraft).toContain("#C89B3C")

    // 在第 1 关就地微调分镜句与共同设定后，第 2/3 关提示词组装立即采用课时 3 新设定，而课时 1/2 原设定不变
    let tweaked = must(setModule2Lesson3WorkingNarrative(started, {
      opening: "本课微调后：发条小鸟卡在阁楼铁栏边",
      development: "灰白小猫推来润滑油瓶",
    }))
    tweaked = must(setModule2Lesson3WorkingSharedSettings(tweaked, {
      characterLabel: "铜翼发条鸟",
      traits: ["黄铜圆腹", "银色发条钥匙", "齿轮关节爪"],
      visualWords: ["黑白线描", "强明暗"],
      palette: [
        { hex: "#222222", label: "墨黑" },
        { hex: "#D4AF37", label: "旧铜" },
        { hex: "#F5F5F5", label: "纸白" },
      ],
    }, LATER))
    expect(isModule2Lesson3SettingsModified(tweaked)).toBe(true)
    expect(tweaked.lesson2?.character.label).toBe("发条小鸟")
    expect(tweaked.storyboard.frames.opening.sceneSentence).toBe("黄铜发条鸟停在窗台，翅膀齿轮卡住了一片落叶")

    const updatedDraft = buildModule2Lesson3PromptDraftFromPortfolio(tweaked, "opening")
    expect(updatedDraft).toContain("本课微调后：发条小鸟卡在阁楼铁栏边")
    expect(updatedDraft).toContain("铜翼发条鸟")
    expect(updatedDraft).toContain("黄铜圆腹；银色发条钥匙；齿轮关节爪")
    expect(updatedDraft).toContain("黑白线描、强明暗")
    expect(updatedDraft).toContain("墨黑（#222222）")
  })
})

describe("课时 3 路由守卫与按格闭环门禁（A02 / A03 / A04 / A11 / A13 / A14 / A25）", () => {
  it("A02：缺来源或未完成前课的学生被正确引导回对应前课；教师模式四关放行；无效关卡拒绝", () => {
    expect(canOpenModule2Lesson3(null, false)).toBe(false)
    expect(getModule2Lesson3OpenBlockDetail(null).backPath).toBe("/module/2/lesson/1")

    const ready = buildPrerequisitesReadyPortfolio()
    const unfinishedL2: Module2Portfolio = {
      ...ready,
      lesson2: { ...ready.lesson2!, sharedConfirmation: null, completed: false },
    }
    expect(canOpenModule2Lesson3(unfinishedL2, false)).toBe(false)
    expect(getModule2Lesson3OpenBlockDetail(unfinishedL2).backPath).toBe("/module/2/lesson/2")

    // 参考图资产不可读时无法首次开始，明确报缺图文案
    const unreadableRefOpts = { readabilityVerified: true, readableAssetIds: new Set<string>() }
    expect(getModule2Lesson3OpenBlockDetail(ready, unreadableRefOpts).message).toContain(LESSON3_IMAGE_MISSING_TEXT)

    // 教师模式空档案也能浏览 1—4 关，第 5 关拒绝
    for (const stepId of [1, 2, 3, 4]) {
      expect(canEnterModule2Lesson3Step(null, stepId, true)).toBe(true)
      expect(getModule2Lesson3RouteRedirect(null, stepId, true)).toBeNull()
    }
    expect(canEnterModule2Lesson3Step(null, 5, true)).toBe(false)
    expect(getModule2Lesson3GuardReason(3)).toContain("第 1 格“起”")
    expect(getModule2Lesson3GuardReason(4)).toContain("第 2 格“承”")
  })

  it("A03 & A04：G2 仅需「起」闭环（此时「承」为空也过 G2）；改「承」不失效 G2；改「起」使 G2/G3/G4 待复核但保留「承」；仅改 promptDraft 不失效已完成状态", () => {
    const readable = new Set([REF_ASSET, OPEN_ASSET, DEV_ASSET])
    const opts = { readabilityVerified: true, readableAssetIds: readable }

    let p = must(initializeModule2Lesson3(buildPrerequisitesReadyPortfolio(), NOW, opts))
    p = must(confirmModule2Lesson3Context(p, NOW, opts))

    // 把「承」描述清空，验证第 2 关专注把「起」走完闭环即可通过 G2 并解锁第 3 关！
    p = must(setModule2Lesson3SceneDescription(p, "development", "", opts))
    p = must(setModule2Lesson3SceneDescription(p, "opening", "阁楼木窗边，发条小鸟右翅齿轮卡着枯叶无法合拢", opts))
    p = must(setModule2Lesson3PromptDraft(p, "opening", "学生手动微调过的起格草稿", { rebuildBasis: true }))
    p = must(confirmModule2Lesson3PanelDescription(p, "opening", NOW, opts))

    // 再次调用 initializeModule2Lesson3（模拟刷新/回看/重进）绝不覆盖
    const reinit = initializeModule2Lesson3(p, LATER, opts)
    expect(reinit.ok && reinit.outcome).toBe("already-started")
    if (reinit.ok) {
      expect(reinit.portfolio.lesson3?.panels.opening.promptDraft).toBe("学生手动微调过的起格草稿")
    }

    // 经 readModule2Portfolio 读回（模拟刷新/导入）仍完整保留
    const reloaded = readModule2Portfolio(JSON.parse(JSON.stringify(p)))
    expect(reloaded.ok).toBe(true)
    if (!reloaded.ok) return
    expect(reloaded.value.lesson3?.panels.opening.sceneDescription).toContain("卡着枯叶")

    // 上传「起」格图：只上传未选定时，G2 仍未通过，lesson3Step2BlockReason 提示选用图片
    const openCtx = captureModule2Lesson3UploadContext(p, "opening", NOW)!
    p = addModule2ImageVersion(p, buildModule2Lesson3ImageVersion({
      id: "open-1",
      slot: "opening",
      sourceSnapshotId: "src-bird",
      mainAssetId: OPEN_ASSET,
      originalAssetId: OPEN_ASSET,
      prompt: "起格实际提示词 v1",
      promptConfirmedAt: NOW,
      referenceAssetIds: [REF_ASSET],
      createdAt: NOW,
      toolLabel: "即梦",
      note: "",
      lesson3Context: openCtx,
    })).portfolio
    expect(computeModule2Lesson3Gates(p, opts).step2).toBe(false)
    expect(lesson3Step2BlockReason(p, opts)).toContain("选用一张已保存的图片")
    expect(verifyModule2Lesson3PanelStepReady(p, "opening", opts).ok).toBe(false)

    // 选定「起」格图：即使此时「承」描述仍为空，G2 已通过，最远可访问第 3 关！
    p = must(selectModule2Lesson3PanelVersion(p, "opening", "open-1", NOW, opts))
    expect(computeModule2Lesson3PanelGate(p, "opening", opts)).toBe(true)
    expect(verifyModule2Lesson3PanelStepReady(p, "opening", opts).ok).toBe(true)
    expect(computeModule2Lesson3Gates(p, opts)).toEqual({
      step1: true,
      step2: true,
      step3: false,
      step4: false,
      completed: false,
    })
    expect(lesson3Step2BlockReason(p, opts)).toBe("")
    expect(getModule2Lesson3FurthestStep(p, opts)).toBe(3)
    expect(lesson3Step3BlockReason(p, opts)).toContain("「承」格")

    // 第 3 关：填写并确认「承」描述，上传并选定「承」图 -> G3 通过，解锁第 4 关
    p = must(setModule2Lesson3SceneDescription(p, "development", "灰白小猫把透明小油瓶推到发条小鸟跟前", opts))
    p = must(confirmModule2Lesson3PanelDescription(p, "development", NOW, opts))
    const devCtx = captureModule2Lesson3UploadContext(p, "development", NOW)!
    p = addModule2ImageVersion(p, buildModule2Lesson3ImageVersion({
      id: "dev-1",
      slot: "development",
      sourceSnapshotId: "src-bird",
      mainAssetId: DEV_ASSET,
      originalAssetId: DEV_ASSET,
      prompt: "承格实际提示词 v1",
      promptConfirmedAt: NOW,
      referenceAssetIds: [],
      createdAt: NOW,
      toolLabel: "",
      note: "",
      lesson3Context: devCtx,
    })).portfolio
    expect(computeModule2Lesson3Gates(p, opts).step3).toBe(false)
    expect(lesson3Step3BlockReason(p, opts)).toContain("选用一张已保存的图片")

    p = must(selectModule2Lesson3PanelVersion(p, "development", "dev-1", NOW, opts))
    p = must(confirmModule2Lesson3BothPanels(p, NOW, opts))
    expect(verifyModule2Lesson3PanelStepReady(p, "development", opts).ok).toBe(true)
    expect(computeModule2Lesson3Gates(p, opts).step3).toBe(true)
    expect(lesson3Step3BlockReason(p, opts)).toBe("")

    // A14：反思写“未发现明显问题”并说明画面依据，正常完成 G4
    p = must(setModule2Lesson3ConnectionText(
      p,
      "未发现明显问题：两格里发条小鸟的黄铜圆肚子与背部钥匙一致，第二格清楚增加了小猫推来油瓶的新情况。",
      opts,
    ))
    p = must(confirmModule2Lesson3Completion(p, NOW, opts))
    expect(computeModule2Lesson3Gates(p, opts).completed).toBe(true)
    expect(lesson3Step4BlockReason(p, opts)).toBe("")

    // 读取核实尚未结束（readabilityVerified: false）时，不误放行门禁，提示正在核对
    expect(computeModule2Lesson3Gates(p, { readabilityVerified: false }).completed).toBe(false)
    expect(lesson3Step1BlockReason(p, { readabilityVerified: false })).toContain("正在核对")

    // A04：只改待生成 promptDraft，不重写旧图历史 prompt，也不清掉已完成状态
    const afterDraftOnly = must(setModule2Lesson3PromptDraft(p, "opening", "准备下一张试试别的构图"))
    expect(computeModule2Lesson3Gates(afterDraftOnly, opts).completed).toBe(true)
    expect(afterDraftOnly.imageVersions.find(v => v.id === "open-1")?.prompt).toBe("起格实际提示词 v1")

    // 改「承」格描述：不会让已通过的 G2（「起」）失效，仅使 G3、G4 待复核！
    const afterDevDescChange = must(
      setModule2Lesson3SceneDescription(
        afterDraftOnly,
        "development",
        "灰白小猫前爪把透明小油瓶推到发条小鸟跟前，发条小鸟低头注视",
        opts,
      ),
    )
    expect(computeModule2Lesson3Gates(afterDevDescChange, opts)).toEqual({
      step1: true,
      step2: true,
      step3: false,
      step4: false,
      completed: false,
    })

    // A04 + A13：修改「起」格画面描述后，promptDraft 不被自动覆盖但标记为 stale；G2/G3/G4 联动失效，但「承」格已确认描述、选图与复核完好保留
    const afterDescChange = must(
      setModule2Lesson3SceneDescription(
        afterDraftOnly,
        "opening",
        "阁楼木窗边特写，发条小鸟右翅齿轮卡着枯叶，发条钥匙停住不动",
        opts,
      ),
    )
    expect(afterDescChange.lesson3?.panels.opening.promptDraft).toBe("准备下一张试试别的构图")
    expect(isModule2Lesson3PromptDraftStale(afterDescChange, "opening")).toBe(true)
    expect(computeModule2Lesson3Gates(afterDescChange, opts).step2).toBe(false)
    expect(computeModule2Lesson3Gates(afterDescChange, opts).completed).toBe(false)
    expect(afterDescChange.lesson3?.panels.development.descriptionConfirmedAt).toBe(NOW)
    expect(afterDescChange.lesson3?.panelReviews.development?.versionId).toBe("dev-1")

    // 重新确认「起」格描述后，第 2 关要求对旧选图明确点击复核按钮，复核「起」后由于「承」未动，G2 和 G3 一并恢复有效，历史 lesson3Context 不变
    const reconfirmedOpenDesc = must(confirmModule2Lesson3PanelDescription(afterDescChange, "opening", LATER, opts))
    expect(lesson3Step2BlockReason(reconfirmedOpenDesc, opts)).toContain("设定已更新，点此复核继续选用这张")

    const reconfirmedReview = must(confirmModule2Lesson3PanelReview(reconfirmedOpenDesc, "opening", LATER, opts))
    expect(computeModule2Lesson3Gates(reconfirmedReview, opts).step2).toBe(true)
    expect(computeModule2Lesson3Gates(reconfirmedReview, opts).step3).toBe(true)
    const preservedOpenVer = reconfirmedReview.imageVersions.find(v => v.id === "open-1")!
    expect(preservedOpenVer.lesson3Context?.sceneDescriptionSnapshot).toBe(
      "阁楼木窗边，发条小鸟右翅齿轮卡着枯叶无法合拢",
    )
  })

  it("前课分镜改动时 Lesson3UpstreamDiffBanner 能精确列出具体变化项", () => {
    const opts = { readabilityVerified: true, readableAssetIds: new Set([REF_ASSET]) }
    let p = must(initializeModule2Lesson3(buildPrerequisitesReadyPortfolio(), NOW, opts))
    p = must(confirmModule2Lesson3Context(p, NOW, opts))
    expect(buildLesson3UpstreamChangedLabels(p, opts)).toEqual([])

    const modifiedUpstream = setModule2SceneSentence(p, "opening", "改过的新起格分镜句", LATER)
    const labels = buildLesson3UpstreamChangedLabels(modifiedUpstream, opts)
    expect(labels.some(item => item.includes("「起」格分镜句已修改"))).toBe(true)
  })

  it("A25：旧漫画图提示词补核对三态（confirmed-existing / supplemented / unknown），unknown 不过单格门禁且给出准确提示", () => {
    const readable = new Set([REF_ASSET, LEGACY_ASSET, DEV_ASSET])
    const opts = { readabilityVerified: true, readableAssetIds: readable }

    let p = buildPrerequisitesReadyPortfolio()
    const legacyOpen: ImageVersion = {
      id: "legacy-open-1",
      slot: "opening",
      sourceSnapshotId: "src-bird",
      mainAssetId: LEGACY_ASSET,
      originalAssetId: LEGACY_ASSET,
      prompt: "旧版留存的起格提示词",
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
    p = addModule2ImageVersion(p, legacyOpen).portfolio
    p = must(initializeModule2Lesson3(p, NOW, opts))
    p = must(confirmModule2Lesson3Context(p, NOW, opts))
    p = must(confirmModule2Lesson3PanelDescription(p, "opening", NOW, opts))
    p = must(confirmModule2Lesson3PanelDescription(p, "development", NOW, opts))

    const devCtx = captureModule2Lesson3UploadContext(p, "development", NOW)!
    p = addModule2ImageVersion(p, buildModule2Lesson3ImageVersion({
      id: "dev-new-1",
      slot: "development",
      sourceSnapshotId: "src-bird",
      mainAssetId: DEV_ASSET,
      originalAssetId: DEV_ASSET,
      prompt: "新上传承格实际提示词",
      promptConfirmedAt: NOW,
      referenceAssetIds: [],
      createdAt: NOW,
      toolLabel: "",
      note: "",
      lesson3Context: devCtx,
    })).portfolio

    p = must(selectModule2Lesson3PanelVersion(p, "opening", "legacy-open-1", NOW, opts))
    p = must(selectModule2Lesson3PanelVersion(p, "development", "dev-new-1", NOW, opts))

    // 尚未补核对时不能过 G2 / G3，提示缺可核对提示词
    expect(computeModule2Lesson3Gates(p, opts).step2).toBe(false)
    expect(lesson3Step2BlockReason(p, opts)).toContain(LESSON3_LEGACY_PROMPT_UNVERIFIED_WARNING)
    expect(lesson3Step3MissingItems(p, opts).join(" ")).toContain(LESSON3_LEGACY_PROMPT_UNVERIFIED_WARNING)

    // 选 unknown：可保存草稿，但仍不能过 G2 / G3，原版本字段不变
    const asUnknown = must(reviewModule2LegacyVersionPrompt(p, {
      versionId: "legacy-open-1",
      status: "unknown",
      note: "换电脑找不到当时记录了",
    }, LATER, opts))
    expect(computeModule2Lesson3Gates(asUnknown, opts).step2).toBe(false)
    expect(lesson3Step2BlockReason(asUnknown, opts)).toContain(LESSON3_LEGACY_PROMPT_UNVERIFIED_WARNING)
    expect(asUnknown.imageVersions.find(v => v.id === "legacy-open-1")?.promptConfirmedAt).toBeNull()

    // 改为 supplemented 并复核选图：可通过 G2（及已就绪的承格 G3），且原 ImageVersion.prompt 仍保持历史值不改写
    let asSupplemented = must(reviewModule2LegacyVersionPrompt(asUnknown, {
      versionId: "legacy-open-1",
      status: "supplemented",
      actualPromptText: "从绘图工具历史记录找回的实际提示词",
      note: "已核实",
    }, LATER, opts))
    asSupplemented = must(confirmModule2Lesson3PanelReview(asSupplemented, "opening", LATER, opts))
    expect(computeModule2Lesson3Gates(asSupplemented, opts).step2).toBe(true)
    expect(computeModule2Lesson3Gates(asSupplemented, opts).step3).toBe(true)
    expect(asSupplemented.imageVersions.find(v => v.id === "legacy-open-1")?.prompt).toBe("旧版留存的起格提示词")

    // 改为 confirmed-existing 并复核：同样可通过 G2 / G3
    let asConfirmedExisting = must(reviewModule2LegacyVersionPrompt(asSupplemented, {
      versionId: "legacy-open-1",
      status: "confirmed-existing",
    }, LATER, opts))
    asConfirmedExisting = must(confirmModule2Lesson3PanelReview(asConfirmedExisting, "opening", LATER, opts))
    expect(computeModule2Lesson3Gates(asConfirmedExisting, opts).step3).toBe(true)
  })
})

describe("课时 3 页面源码视觉与交互硬性契约", () => {
  it("所有图片统一 object-contain 零 object-cover，单格 4 子步骤工作台、第 3 关对照「起」成图、逐张核对默认未勾与完成窗契约齐全", () => {
    // 旧工序式切换页签与旧页面已彻底清理，无死代码残留
    expect(existsSync("src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3SlotTabs.tsx")).toBe(false)
    expect(existsSync("src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step2SceneDescription.tsx")).toBe(false)
    expect(existsSync("src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step3GenerateAndSelect.tsx")).toBe(false)

    const files = [
      "src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage.tsx",
      "src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3VersionList.tsx",
      "src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3PanelWorkshop.tsx",
      "src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step1NarrativeTask.tsx",
      "src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step2OpeningPanel.tsx",
      "src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step3DevelopmentPanel.tsx",
      "src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step4CheckConnection.tsx",
      "src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3CompletePanel.tsx",
    ]
    for (const file of files) {
      const code = readFileSync(file, "utf8")
      expect(code).not.toContain("object-cover")
    }

    const zoomCode = readFileSync(
      "src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage.tsx",
      "utf8",
    )
    expect(zoomCode).toContain("object-contain")
    expect(zoomCode).toContain("onCloseAutoFocus")
    expect(zoomCode).toContain("triggerRef.current?.focus()")
    expect(LESSON3_IMAGE_LOADING_TEXT).toBe("正在读取图片……")
    expect(LESSON3_IMAGE_MISSING_TEXT).toBe("暂时读不到这张图片，请导入之前保存的学习包或重新添加")

    const step1Code = readFileSync(
      "src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step1NarrativeTask.tsx",
      "utf8",
    )
    const sharedCardCode = readFileSync(
      "src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3SharedSettingsCard.tsx",
      "utf8",
    )
    const diffBannerCode = readFileSync(
      "src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3UpstreamDiffBanner.tsx",
      "utf8",
    )
    expect(step1Code).not.toContain("回课时 1 修改分镜")
    expect(step1Code).not.toContain("回课时 2 修改共同设定")
    expect(step1Code).not.toContain("/module/2/lesson/1")
    expect(step1Code).not.toContain("/module/2/lesson/2")
    expect(diffBannerCode).not.toContain("/module/2/lesson/1")
    expect(diffBannerCode).not.toContain("/module/2/lesson/2")
    expect(sharedCardCode).not.toContain("只读 · 来自课时 2")
    expect(step1Code).toContain("我的小说原文")
    expect(step1Code).toContain("本课已微调")
    expect(step1Code).toContain("更换参考图")
    expect(step1Code).toContain("上传新参考图")

    // 第 2 关专注「起」，第 3 关专注「承」
    const step2Code = readFileSync(
      "src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step2OpeningPanel.tsx",
      "utf8",
    )
    const step3Code = readFileSync(
      "src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step3DevelopmentPanel.tsx",
      "utf8",
    )
    expect(step2Code).toContain('slot="opening"')
    expect(step3Code).toContain('slot="development"')

    // Lesson3SharedSettingsCard 在 compact 紧凑速览模式下同样保持桌面端双列 md:grid-cols-2
    expect(sharedCardCode).toContain('className="grid grid-cols-1 gap-3 md:grid-cols-2"')
    expect(sharedCardCode).not.toContain('compact ? "space-y-3"')

    // 单格工作台 4 子步骤微调契约核验
    const workshopCode = readFileSync(
      "src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3PanelWorkshop.tsx",
      "utf8",
    )
    expect(workshopCode).toContain("这一格要画出的画面")
    expect(workshopCode).toContain("用于生成的提示词")
    // 1) 子步骤 1 仅保留唯一一个「按当前设定重新整理」入口，删除常驻重复按钮
    expect((workshopCode.match(/按当前设定重新整理/g) ?? []).length).toBe(1)
    expect(workshopCode).toContain("buildModule2Lesson3PromptDraftFromPortfolio(portfolio, slot).trim()")
    expect(workshopCode).toContain("LESSON3_PROMPT_STALE_NOTICE")
    expect(workshopCode).toContain("LESSON3_PROMPT_MANUAL_TWEAK_NOTICE")
    expect(LESSON3_PROMPT_STALE_NOTICE).toBe("画面描述或共同设定已更新，当前提示词草稿可能过时")
    expect(LESSON3_PROMPT_MANUAL_TWEAK_NOTICE).toBe("你已手动微调提示词，如需恢复可重新整理")
    expect(workshopCode).toContain("确认画面与提示词，下一步")

    // 2) 第 3 关子步骤 1 左栏：分镜便签 -> 紧凑共同设定 -> 默认收起折叠的 <details> 上一关“起”对照
    const idxCompactSettings = workshopCode.indexOf("<Lesson3SharedSettingsCard portfolio={portfolio} compact />")
    const idxFoldedOpening = workshopCode.indexOf('aria-label="第 1 格起成图对照"')
    expect(idxCompactSettings).toBeGreaterThan(0)
    expect(idxFoldedOpening).toBeGreaterThan(idxCompactSettings)
    expect(workshopCode).toMatch(/<details[\s\S]{0,160}aria-label="第 1 格起成图对照"(?![^>]*\bopen\b)/)
    expect(workshopCode).toContain("查看上一关已选定：第 1 格“起”")
    expect(workshopCode).toContain("LESSON3_STEP3_COMPARE_OPENING_HINT")
    expect(LESSON3_STEP3_COMPARE_OPENING_HINT).toContain("对照左边已经画好的‘起’")

    // 3) 子步骤 2：第 2 关单图下载 + 第 3 关角色参考图与第 1 格“起”双图左右并排独立下载
    expect(workshopCode).toContain("示意图")
    expect(workshopCode).toContain("LESSON3_STEP3_DUAL_REF_DOWNLOAD_HINT")
    expect(LESSON3_STEP3_DUAL_REF_DOWNLOAD_HINT).toBe(
      "生成第 2 格时，可按外部工具能力把角色参考图或上一格画面一并下载喂给 AI，帮助稳住人物和连贯感。",
    )
    expect(workshopCode).toContain("grid-cols-1 gap-3 sm:grid-cols-2")
    expect(workshopCode).toContain("下载图片")
    expect(workshopCode).toContain("下载角色参考图")
    expect(workshopCode).toContain("下载“起”画面")
    expect(workshopCode).toContain("第1格-起-参考画面.")
    expect(workshopCode).toContain("复制提示词")
    expect(workshopCode).toContain("下一步：添加图片")

    // 4) 子步骤 3：左栏「本格已添加的图片」只读缩略图区 + 右下角三态动态主按钮 + 第 3 关双参考图互斥勾选
    expect(workshopCode).not.toContain("跳过添加，直接去选图")
    expect(workshopCode).toContain("本格已添加的图片（共")
    expect(workshopCode).toContain("已添加的图片都在这里，点右侧主按钮即可去选定最终画面；也可继续在上方添加新图对比。")
    expect(workshopCode).toContain("当前选用")
    expect(workshopCode).toContain("待选定")
    expect(workshopCode).toContain("更换待传文件")
    expect(workshopCode).toContain("取消本次选择")
    expect(workshopCode).toContain("attachedCharacterRef: false")
    expect(workshopCode).toContain("attachedOpeningPanel: false")
    expect(workshopCode).toContain("attachedNone: false")
    expect(workshopCode).toContain("promptChecked: false")
    expect(workshopCode).toContain("我已核对：上面填写的就是生成这张图时实际使用的提示词")
    expect(workshopCode).toContain("附了本课的角色参考图")
    expect(workshopCode).toContain("附了本课角色参考图")
    expect(workshopCode).toContain("附了第 1 格“起”已选画面")
    expect(workshopCode).toContain("本次未附参考图")
    expect(workshopCode).toContain("确认记录并保存这张")
    expect(workshopCode).toContain("去选定本格画面（已添加")
    expect(workshopCode).toContain("想多传一版对比可在左侧继续选图；若已传好，请点右侧按钮去选定本格画面。")
    expect(workshopCode).toContain("请先在左侧点击选择一张本地生成的图片文件。")
    expect(workshopCode).toContain("已保存为 v")

    const step4Code = readFileSync(
      "src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step4CheckConnection.tsx",
      "utf8",
    )
    // 第 4 关：左栏纯净双图对看 + 右栏三页签文件夹结构，无旧下拉框与独立“保存这条修改记录”按钮
    expect(step4Code).toContain('role="tablist"')
    expect(step4Code).toContain("第 1 格 · 起")
    expect(step4Code).toContain("第 2 格 · 承")
    expect(step4Code).toContain("前后衔接总检")
    expect(step4Code).toContain("免对比")
    expect(step4Code).toContain("必填对比")
    expect(step4Code).toContain("已填好")
    expect(step4Code).toContain("待填写")
    expect(step4Code).toContain("调整了什么提示词或附图条件？")
    expect(step4Code).toContain("查看本格画面描述与实际提示词（备查）")
    expect(step4Code).toContain("前后衔接检查说明")
    expect(step4Code).not.toContain("<select")
    expect(step4Code).not.toContain("保存这条修改记录")
    expect(step4Code).not.toContain("记录一次真实修改（选填")
    expect(step4Code).toContain("commitWhenSaved")
    expect(step4Code).toContain("保存并完成本课")
    expect(step4Code).toContain("演示完成")
    expect(step4Code).toContain("讲解样例已就绪")

    const completeCode = readFileSync(
      "src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3CompletePanel.tsx",
      "utf8",
    )
    expect(completeCode).toContain("保存学习包")
    expect(completeCode).toContain("返回模块首页")
    expect(completeCode).toContain("进入课时 4")
    expect(completeCode).toContain('navigate("/module/2/lesson/4")')
    expect(completeCode).not.toContain("待开放")
  })

  it("第 3 关双参考图写入 referenceAssetIds 与 Lesson3VersionList 精准附图徽章联动", () => {
    const EXTRA_HIST_ASSET = `sha256:${"ee".repeat(32)}`
    const readable = new Set([REF_ASSET, OPEN_ASSET, DEV_ASSET, EXTRA_HIST_ASSET])
    const opts = { readabilityVerified: true, readableAssetIds: readable }

    let p = must(initializeModule2Lesson3(buildPrerequisitesReadyPortfolio(), NOW, opts))
    p = must(confirmModule2Lesson3Context(p, NOW, opts))
    p = must(setModule2Lesson3SceneDescription(p, "opening", "发条小鸟停在窗台，翅膀齿轮卡住落叶", opts))
    p = must(confirmModule2Lesson3PanelDescription(p, "opening", NOW, opts))

    const openCtx = captureModule2Lesson3UploadContext(p, "opening", NOW)!
    const openVer = buildModule2Lesson3ImageVersion({
      id: "open-ref-1",
      slot: "opening",
      sourceSnapshotId: "src-bird",
      mainAssetId: OPEN_ASSET,
      originalAssetId: OPEN_ASSET,
      prompt: "起格提示词",
      promptConfirmedAt: NOW,
      referenceAssetIds: [REF_ASSET],
      createdAt: NOW,
      toolLabel: "",
      note: "",
      lesson3Context: openCtx,
    })
    p = addModule2ImageVersion(p, openVer).portfolio
    p = must(selectModule2Lesson3PanelVersion(p, "opening", "open-ref-1", NOW, opts))

    p = must(setModule2Lesson3SceneDescription(p, "development", "灰白小猫把小油瓶推到发条小鸟脚边", opts))
    p = must(confirmModule2Lesson3PanelDescription(p, "development", NOW, opts))
    const devCtx = captureModule2Lesson3UploadContext(p, "development", LATER)!

    // 1) 同时勾选角色参考图 + 第 1 格“起”已选画面（且去重）
    const devBoth = buildModule2Lesson3ImageVersion({
      id: "dev-both",
      slot: "development",
      sourceSnapshotId: "src-bird",
      mainAssetId: DEV_ASSET,
      originalAssetId: DEV_ASSET,
      prompt: "承格提示词（双参考图）",
      promptConfirmedAt: LATER,
      referenceAssetIds: [REF_ASSET, OPEN_ASSET, REF_ASSET],
      createdAt: LATER,
      toolLabel: "即梦",
      note: "",
      lesson3Context: devCtx,
    })
    // 2) 仅附角色参考图
    const devCharOnly = buildModule2Lesson3ImageVersion({
      id: "dev-char",
      slot: "development",
      sourceSnapshotId: "src-bird",
      mainAssetId: DEV_ASSET,
      originalAssetId: DEV_ASSET,
      prompt: "承格提示词（仅角色图）",
      promptConfirmedAt: LATER,
      referenceAssetIds: [REF_ASSET],
      createdAt: LATER,
      toolLabel: "",
      note: "",
      lesson3Context: devCtx,
    })
    // 3) 仅附第 1 格“起”画面
    const devOpenOnly = buildModule2Lesson3ImageVersion({
      id: "dev-open",
      slot: "development",
      sourceSnapshotId: "src-bird",
      mainAssetId: DEV_ASSET,
      originalAssetId: DEV_ASSET,
      prompt: "承格提示词（仅起画面）",
      promptConfirmedAt: LATER,
      referenceAssetIds: [OPEN_ASSET],
      createdAt: LATER,
      toolLabel: "",
      note: "",
      lesson3Context: devCtx,
    })
    // 4) 未附参考图
    const devNone = buildModule2Lesson3ImageVersion({
      id: "dev-none",
      slot: "development",
      sourceSnapshotId: "src-bird",
      mainAssetId: DEV_ASSET,
      originalAssetId: DEV_ASSET,
      prompt: "承格提示词（未附图）",
      promptConfirmedAt: LATER,
      referenceAssetIds: [],
      createdAt: LATER,
      toolLabel: "",
      note: "",
      lesson3Context: devCtx,
    })
    // 5) 历史其他参考资产兜底
    const devFallback = buildModule2Lesson3ImageVersion({
      id: "dev-fallback",
      slot: "development",
      sourceSnapshotId: "src-bird",
      mainAssetId: DEV_ASSET,
      originalAssetId: DEV_ASSET,
      prompt: "承格提示词（历史其他参考图）",
      promptConfirmedAt: LATER,
      referenceAssetIds: [EXTRA_HIST_ASSET],
      createdAt: LATER,
      toolLabel: "",
      note: "",
      lesson3Context: devCtx,
    })

    for (const ver of [devBoth, devCharOnly, devOpenOnly, devNone, devFallback]) {
      p = addModule2ImageVersion(p, ver).portfolio
    }

    expect(devBoth.referenceAssetIds).toEqual([REF_ASSET, OPEN_ASSET])
    expect(resolveLesson3ReferenceBadgeText(openVer, p)).toBe("已附角色参考图")
    expect(resolveLesson3ReferenceBadgeText(devBoth, p)).toBe("已附角色图+“起”画面")
    expect(resolveLesson3ReferenceBadgeText(devCharOnly, p)).toBe("已附角色参考图")
    expect(resolveLesson3ReferenceBadgeText(devOpenOnly, p)).toBe("已附“起”画面")
    expect(resolveLesson3ReferenceBadgeText(devNone, p)).toBe("未附参考图")
    expect(resolveLesson3ReferenceBadgeText(devFallback, p)).toBe("已附参考图")

    // 经 readModule2Portfolio 完整 v3 白名单解码不报错，双参考图无损往返
    const roundtrip = readModule2Portfolio(JSON.parse(JSON.stringify(p)))
    expect(roundtrip.ok).toBe(true)
    if (roundtrip.ok) {
      const savedBoth = roundtrip.value.imageVersions.find(v => v.id === "dev-both")!
      expect(savedBoth.referenceAssetIds).toEqual([REF_ASSET, OPEN_ASSET])
      expect(resolveLesson3ReferenceBadgeText(savedBoth, roundtrip.value)).toBe("已附角色图+“起”画面")
    }
  })

  it("第 4 关智能初始页签 resolveInitialStep4Tab 与多版本缺项诊断 lesson3Step4BlockReason 精准联动", () => {
    const readable = new Set([REF_ASSET, OPEN_ASSET, DEV_ASSET])
    const opts = { readabilityVerified: true, readableAssetIds: readable }

    let p = must(initializeModule2Lesson3(buildPrerequisitesReadyPortfolio(), NOW, opts))
    p = must(confirmModule2Lesson3Context(p, NOW, opts))
    p = must(setModule2Lesson3SceneDescription(p, "opening", "发条小鸟停在窗台，翅膀齿轮卡住落叶", opts))
    p = must(confirmModule2Lesson3PanelDescription(p, "opening", NOW, opts))
    p = must(setModule2Lesson3SceneDescription(p, "development", "灰白小猫把小油瓶推到发条小鸟脚边", opts))
    p = must(confirmModule2Lesson3PanelDescription(p, "development", NOW, opts))

    const openCtx = captureModule2Lesson3UploadContext(p, "opening", NOW)!
    const devCtx = captureModule2Lesson3UploadContext(p, "development", NOW)!
    p = addModule2ImageVersion(p, buildModule2Lesson3ImageVersion({
      id: "open-v1",
      slot: "opening",
      sourceSnapshotId: "src-bird",
      mainAssetId: OPEN_ASSET,
      originalAssetId: OPEN_ASSET,
      prompt: "起格提示词 v1",
      promptConfirmedAt: NOW,
      referenceAssetIds: [REF_ASSET],
      createdAt: NOW,
      toolLabel: "",
      note: "",
      lesson3Context: openCtx,
    })).portfolio
    p = addModule2ImageVersion(p, buildModule2Lesson3ImageVersion({
      id: "dev-v1",
      slot: "development",
      sourceSnapshotId: "src-bird",
      mainAssetId: DEV_ASSET,
      originalAssetId: DEV_ASSET,
      prompt: "承格提示词 v1",
      promptConfirmedAt: NOW,
      referenceAssetIds: [],
      createdAt: NOW,
      toolLabel: "",
      note: "",
      lesson3Context: devCtx,
    })).portfolio
    p = must(selectModule2Lesson3PanelVersion(p, "opening", "open-v1", NOW, opts))
    p = must(selectModule2Lesson3PanelVersion(p, "development", "dev-v1", NOW, opts))

    // 1) 两格均为单版本时：默认直接选中页签 3「前后衔接总检」
    expect(resolveInitialStep4Tab(p)).toBe("connection")

    // 2) 给「承」格新增 v2 并选定：因「起」免对比、「承」缺对比，智能初始页签默认跳到页签 2「development」
    p = addModule2ImageVersion(p, buildModule2Lesson3ImageVersion({
      id: "dev-v2",
      slot: "development",
      sourceSnapshotId: "src-bird",
      mainAssetId: DEV_ASSET,
      originalAssetId: DEV_ASSET,
      prompt: "承格提示词 v2",
      promptConfirmedAt: LATER,
      referenceAssetIds: [REF_ASSET],
      createdAt: LATER,
      toolLabel: "",
      note: "",
      lesson3Context: devCtx,
    })).portfolio
    p = must(selectModule2Lesson3PanelVersion(p, "development", "dev-v2", LATER, opts))
    p = must(setModule2Lesson3ConnectionText(p, "两格衔接自然。", opts))
    expect(resolveInitialStep4Tab(p)).toBe("development")
    expect(lesson3Step4BlockReason(p, opts)).toContain("第 2 格·承")

    // 3) 再给「起」格新增 v2 并选定：优先定位到页签 1「opening」
    p = addModule2ImageVersion(p, buildModule2Lesson3ImageVersion({
      id: "open-v2",
      slot: "opening",
      sourceSnapshotId: "src-bird",
      mainAssetId: OPEN_ASSET,
      originalAssetId: OPEN_ASSET,
      prompt: "起格提示词 v2",
      promptConfirmedAt: LATER,
      referenceAssetIds: [REF_ASSET],
      createdAt: LATER,
      toolLabel: "",
      note: "",
      lesson3Context: openCtx,
    })).portfolio
    p = must(selectModule2Lesson3PanelVersion(p, "opening", "open-v2", LATER, opts))
    expect(resolveInitialStep4Tab(p)).toBe("opening")
    expect(lesson3Step4BlockReason(p, opts)).toContain("第 1 格·起")

    // 4) 依次填好「起」和「承」的选择依据后：初始页签回到「connection」，门禁阻塞原因为空
    p = must(updateModule2Lesson3VersionChoiceReview(p, "opening", {
      comparisonVersionId: "open-v1",
      adjustmentSummary: "写清翅膀齿轮卡住落叶细节",
      choiceReason: "v2 齿轮与落叶位置比 v1 更清楚",
    }, LATER, opts))
    expect(resolveInitialStep4Tab(p)).toBe("development")

    p = must(updateModule2Lesson3VersionChoiceReview(p, "development", {
      comparisonVersionId: "dev-v1",
      adjustmentSummary: "附上了角色参考图",
      choiceReason: "v2 发条小鸟外观与第一格完全一致",
    }, LATER, opts))
    expect(resolveInitialStep4Tab(p)).toBe("connection")
    expect(lesson3Step4BlockReason(p, opts)).toBe("")
  })

  it("第 4 批四关页面与路由均已挂载教师样例上下文与 C1—C4 课堂对照组件", () => {
    const routesSrc = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-3/routes.tsx", "utf8")
    const step1Src = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step1NarrativeTask.tsx", "utf8")
    const workshopSrc = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3PanelWorkshop.tsx", "utf8")
    const step4Src = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step4CheckConnection.tsx", "utf8")

    expect(routesSrc).toContain("Lesson3TeacherSampleProvider")
    expect(step1Src).toContain("Lesson3ComparisonDeck")
    expect(workshopSrc).toContain("Lesson3ComparisonDeck")
    expect(step4Src).toContain("Lesson3ComparisonDeck")
  })
})
