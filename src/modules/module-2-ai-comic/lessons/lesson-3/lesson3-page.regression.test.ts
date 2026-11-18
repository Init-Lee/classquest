/**
 * 文件说明：模块 2 课时 3「画出“起”和“承”」四关页面、提示词组装、门禁守卫与交互契约回归测试。
 * 职责：覆盖验收场景 A02（未完成前课拦截、教师模式放行、课时 4—6 锁定）、A03（只初始化一次，刷新/导入/回看不覆盖）、A04（改描述触发复核、仅改待生成草稿不失效旧成果、手动点击重新整理才替换）、A11（上传不自动选定、错槽或不可读资产不放行）、A13（设定更新后旧图经明确复核可沿用且历史上下文不变）、A14（“未发现明显问题”配画面依据可完成）与 A25（旧漫画图提示词补核对三态），并锁定所有图片 object-contain、读取中/缺图文案、默认不预勾附图与完成窗契约。
 * 更新触发：当课时 3 提示词草稿顺序、关卡门禁诊断、资产可读性选项、旧图补核对面板或四关页面源码契约变化时，需要同步更新本文件。
 */

import { readFileSync } from "node:fs"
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
  isModule2Lesson3PromptDraftStale,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  confirmModule2Lesson3BothPanels,
  confirmModule2Lesson3Completion,
  confirmModule2Lesson3Context,
  confirmModule2Lesson3Descriptions,
  confirmModule2Lesson3PanelReview,
  initializeModule2Lesson3,
  reviewModule2LegacyVersionPrompt,
  selectModule2Lesson3PanelVersion,
  setModule2Lesson3ConnectionText,
  setModule2Lesson3PromptDraft,
  setModule2Lesson3SceneDescription,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import {
  createNewModule2Portfolio,
  type ImageVersion,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import {
  LESSON3_IMAGE_LOADING_TEXT,
  LESSON3_IMAGE_MISSING_TEXT,
  LESSON3_LEGACY_PROMPT_UNVERIFIED_WARNING,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/copy"
import {
  buildLesson3UpstreamChangedLabels,
  canEnterModule2Lesson3Step,
  canOpenModule2Lesson3,
  getModule2Lesson3OpenBlockDetail,
  getModule2Lesson3RouteRedirect,
  lesson3Step1BlockReason,
  lesson3Step2BlockReason,
  lesson3Step3MissingItems,
  lesson3Step4BlockReason,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/guards"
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
  })
})

describe("课时 3 路由守卫与资产可读性门禁（A02 / A03 / A04 / A11 / A13 / A14 / A25）", () => {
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
  })

  it("A03 & A04：初始化仅一次；改描述触发复核但保留图片；仅改 promptDraft 不失效已完成状态", () => {
    const readable = new Set([REF_ASSET, OPEN_ASSET, DEV_ASSET])
    const opts = { readabilityVerified: true, readableAssetIds: readable }

    let p = must(initializeModule2Lesson3(buildPrerequisitesReadyPortfolio(), NOW, opts))
    p = must(confirmModule2Lesson3Context(p, NOW, opts))
    p = must(setModule2Lesson3SceneDescription(p, "opening", "阁楼木窗边，发条小鸟右翅齿轮卡着枯叶无法合拢", opts))
    p = must(setModule2Lesson3SceneDescription(p, "development", "灰白小猫把透明小油瓶推到发条小鸟跟前", opts))
    p = must(setModule2Lesson3PromptDraft(p, "opening", "学生手动微调过的起格草稿", { rebuildBasis: true }))
    p = must(confirmModule2Lesson3Descriptions(p, NOW, opts))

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

    // 上传并选定两张图，完成第 4 关（A14：写“未发现明显问题”并给依据可通过）
    const openCtx = captureModule2Lesson3UploadContext(p, "opening", NOW)!
    const devCtx = captureModule2Lesson3UploadContext(p, "development", NOW)!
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

    // A11：只上传未选定时，第 3 关不能过，且给出中文缺项
    expect(computeModule2Lesson3Gates(p, opts).step3).toBe(false)
    expect(lesson3Step3MissingItems(p, opts)).toHaveLength(2)

    p = must(selectModule2Lesson3PanelVersion(p, "opening", "open-1", NOW, opts))
    p = must(selectModule2Lesson3PanelVersion(p, "development", "dev-1", NOW, opts))
    p = must(confirmModule2Lesson3BothPanels(p, NOW, opts))
    expect(computeModule2Lesson3Gates(p, opts).step3).toBe(true)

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

    // A04 + A13：修改起格画面描述后，promptDraft 不被自动覆盖但标记为 stale；起格描述确认、选图复核与最终完成失效，图片全保留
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
    expect(lesson3Step2BlockReason(afterDescChange, opts)).toBe("")

    // 重新确认第 2 关描述后，第 3 关要求对旧选图明确点击复核按钮（lesson3Step3MissingItems 明确提示需点复核），复核后历史 lesson3Context 不变
    const reconfirmedDesc = must(confirmModule2Lesson3Descriptions(afterDescChange, LATER, opts))
    const step3Issues = lesson3Step3MissingItems(reconfirmedDesc, opts)
    expect(step3Issues.some(msg => msg.includes("设定已更新，点此复核继续选用这张"))).toBe(true)

    const reconfirmedReview = must(confirmModule2Lesson3PanelReview(reconfirmedDesc, "opening", LATER, opts))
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

  it("A25：旧漫画图提示词补核对三态（confirmed-existing / supplemented / unknown），unknown 不过 G3 且给出准确提示", () => {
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
    }
    p = addModule2ImageVersion(p, legacyOpen).portfolio
    p = must(initializeModule2Lesson3(p, NOW, opts))
    p = must(confirmModule2Lesson3Context(p, NOW, opts))
    p = must(confirmModule2Lesson3Descriptions(p, NOW, opts))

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

    // 尚未补核对时不能过 G3，提示缺可核对提示词
    expect(computeModule2Lesson3Gates(p, opts).step3).toBe(false)
    expect(lesson3Step3MissingItems(p, opts).join(" ")).toContain(LESSON3_LEGACY_PROMPT_UNVERIFIED_WARNING)

    // 选 unknown：可保存草稿，但仍不能过 G3，原版本字段不变
    const asUnknown = must(reviewModule2LegacyVersionPrompt(p, {
      versionId: "legacy-open-1",
      status: "unknown",
      note: "换电脑找不到当时记录了",
    }, LATER, opts))
    expect(computeModule2Lesson3Gates(asUnknown, opts).step3).toBe(false)
    expect(lesson3Step3MissingItems(asUnknown, opts).join(" ")).toContain(LESSON3_LEGACY_PROMPT_UNVERIFIED_WARNING)
    expect(asUnknown.imageVersions.find(v => v.id === "legacy-open-1")?.promptConfirmedAt).toBeNull()

    // 改为 supplemented 并复核选图：可通过 G3，且原 ImageVersion.prompt 仍保持历史值不改写
    let asSupplemented = must(reviewModule2LegacyVersionPrompt(asUnknown, {
      versionId: "legacy-open-1",
      status: "supplemented",
      actualPromptText: "从绘图工具历史记录找回的实际提示词",
      note: "已核实",
    }, LATER, opts))
    asSupplemented = must(confirmModule2Lesson3PanelReview(asSupplemented, "opening", LATER, opts))
    expect(computeModule2Lesson3Gates(asSupplemented, opts).step3).toBe(true)
    expect(asSupplemented.imageVersions.find(v => v.id === "legacy-open-1")?.prompt).toBe("旧版留存的起格提示词")

    // 改为 confirmed-existing 并复核：同样可通过 G3
    let asConfirmedExisting = must(reviewModule2LegacyVersionPrompt(asSupplemented, {
      versionId: "legacy-open-1",
      status: "confirmed-existing",
    }, LATER, opts))
    asConfirmedExisting = must(confirmModule2Lesson3PanelReview(asConfirmedExisting, "opening", LATER, opts))
    expect(computeModule2Lesson3Gates(asConfirmedExisting, opts).step3).toBe(true)
  })
})

describe("课时 3 页面源码视觉与交互硬性契约", () => {
  it("所有图片统一 object-contain 零 object-cover，灯箱回焦与读取/缺图文案符合规范", () => {
    const files = [
      "src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage.tsx",
      "src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3VersionList.tsx",
      "src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step1NarrativeTask.tsx",
      "src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step2SceneDescription.tsx",
      "src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step3GenerateAndSelect.tsx",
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

    const step2Code = readFileSync(
      "src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step2SceneDescription.tsx",
      "utf8",
    )
    expect(step2Code).toContain("这一格要画出的画面")
    expect(step2Code).toContain("用于生成的提示词（可展开检查或微调）")
    expect(step2Code).toContain("按当前设定重新整理")
    expect(step2Code).toContain("两格描述已准备好，进入下一关")

    const step3Code = readFileSync(
      "src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step3GenerateAndSelect.tsx",
      "utf8",
    )
    expect(step3Code).toContain('refChoice: ""')
    expect(step3Code).toContain("promptChecked: false")
    expect(step3Code).toContain("我已核对：上面填写的就是生成这张图时实际使用的提示词")
    expect(step3Code).toContain("附了课时 2 的角色参考图")
    expect(step3Code).toContain("本次未附参考图")
    expect(step3Code).toContain("确认记录并保存这张")
    expect(step3Code).toContain("两格已选定，检查衔接")

    const step4Code = readFileSync(
      "src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step4CheckConnection.tsx",
      "utf8",
    )
    expect(step4Code).toContain("前后衔接检查说明")
    expect(step4Code).toContain("记录一次真实修改（选填，不填也可完成本课）")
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
    expect(completeCode).toContain("待开放")
  })
})
