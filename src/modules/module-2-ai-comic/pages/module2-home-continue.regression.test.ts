/**
 * 文件说明：模块 2 首页续学按钮与课时 2 完成窗衔接回归测试。
 * 职责：锁定还没开始、课时 1 进行中、课时 1 完成后开始课时 2、课时 2 进行中、课时 2 完成后开始课时 3、课时 3 进行中与课时 3 完成后查看课时 3（进入 step/4）的主按钮行为；验证伪造完成标记不会误判完成，以及课时 2 完成弹窗提供「进入课时 3」按钮。
 * 更新触发：首页主按钮文案、续学关卡、课时 2 完成窗衔接或课时完成口径变化时，需要同步更新本文件。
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
  selectModule2Lesson2ReferenceVersion,
  setModule2Lesson2CharacterLabel,
  setModule2Lesson2CharacterTraits,
  setModule2Lesson2Palette,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import {
  confirmModule2Lesson3Completion,
  confirmModule2Lesson3Context,
  confirmModule2Lesson3PanelDescription,
  initializeModule2Lesson3,
  selectModule2Lesson3PanelVersion,
  setModule2Lesson3ConnectionText,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import {
  createNewModule2Portfolio,
  MODULE2_FOUR_PARTS,
  type Module2Portfolio,
  type SourceImportDraft,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { resolveModule2HomeContinue } from "@/modules/module-2-ai-comic/pages/module2-home-continue"

const NOW = "2026-10-25T10:00:00.000Z"
const STUDENT = { clazz: "初一（3）班", studentName: "李明", classSeatCode: "0312" }
const REF_ASSET = `sha256:${"11".repeat(32)}`
const OPEN_ASSET = `sha256:${"22".repeat(32)}`
const DEV_ASSET = `sha256:${"33".repeat(32)}`

function draft(): SourceImportDraft {
  return {
    origin: "classquest-html-v1",
    filename: "我的小说.html",
    sourceFileSha256: "a".repeat(64),
    importedAt: NOW,
    sourceConfirmedAt: null,
    student: { ...STUDENT },
    storyTitle: "楼道关灯",
    parts: { opening: "起段", development: "承段", turn: "转段", ending: "合段" },
    isTeachingSample: false,
    importNote: "",
  }
}

function unwrap(result: { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }): Module2Portfolio {
  if (!result.ok) throw new Error(result.reason)
  return result.portfolio
}

function throughStoryboard(): Module2Portfolio {
  const confirmed = confirmModule2SourceImportDraft(saveModule2SourceImportDraft(createNewModule2Portfolio(undefined, NOW), draft()), {
    snapshotId: "src-1",
    student: STUDENT,
    now: NOW,
  })
  let portfolio = unwrap(confirmed)
  portfolio = markModule2SampleViewed(portfolio, NOW)
  portfolio = setModule2SampleObservation(portfolio, "作者删掉了旁枝情节。", NOW)
  for (const part of MODULE2_FOUR_PARTS) portfolio = setModule2SceneSentence(portfolio, part, `${part}：主角在楼道里关灯`, NOW)
  return unwrap(confirmModule2Storyboard(portfolio, NOW))
}

function completedLesson1(): Module2Portfolio {
  let portfolio = throughStoryboard()
  portfolio = setModule2VisualWords(portfolio, ["冷暖对比", "清晰线条"], NOW)
  portfolio = setModule2VisualReason(portfolio, "我想让读者看清灯光的变化。", NOW)
  return unwrap(confirmModule2VisualDirection(portfolio, NOW))
}

function completedLesson2(): Module2Portfolio {
  let portfolio = unwrap(initializeModule2Lesson2(completedLesson1(), NOW))
  portfolio = unwrap(setModule2Lesson2CharacterLabel(portfolio, "阿明"))
  portfolio = unwrap(setModule2Lesson2CharacterTraits(portfolio, ["短黑发", "深蓝外套", "白球鞋"]))
  portfolio = unwrap(confirmModule2Lesson2Character(portfolio, NOW))
  portfolio = unwrap(setModule2Lesson2Palette(portfolio, [
    { hex: "#152238", label: "夜色" },
    { hex: "#F4F7FB", label: "灯光" },
    { hex: "#5A6570", label: "阴影" },
  ]))
  portfolio = unwrap(markModule2Lesson2PalettePromptCopied(portfolio, NOW))
  portfolio = unwrap(confirmModule2Lesson2Appearance(portfolio, NOW))

  const refVer = buildModule2Lesson2ImageVersion({
    id: "ref-v1",
    slot: "character-reference",
    sourceSnapshotId: "src-1",
    mainAssetId: REF_ASSET,
    originalAssetId: REF_ASSET,
    prompt: "角色参考提示词",
    referenceAssetIds: [],
    createdAt: NOW,
    toolLabel: "",
    note: "",
    lesson2Context: {
      sourceSnapshotId: "src-1",
      storyboardSnapshot: {
        opening: "opening：主角在楼道里关灯",
        development: "development：主角在楼道里关灯",
        turn: "turn：主角在楼道里关灯",
        ending: "ending：主角在楼道里关灯",
      },
      settingsSnapshot: {
        characterLabel: "阿明",
        traits: ["短黑发", "深蓝外套", "白球鞋"],
        visualWords: ["冷暖对比", "清晰线条"],
        paletteHexes: ["#152238", "#F4F7FB", "#5A6570"],
        referenceStyleId: null,
        supportingNote: "",
      },
    },
  })
  portfolio = addModule2ImageVersion(portfolio, refVer).portfolio
  portfolio = unwrap(selectModule2Lesson2ReferenceVersion(portfolio, "ref-v1"))
  portfolio = unwrap(confirmModule2Lesson2ReferenceReview(portfolio, {
    featuresVisible: true,
    noObviousConflict: true,
    reusableForLaterFrames: true,
    choiceReason: "清晰",
  }, NOW))
  return unwrap(confirmModule2Lesson2SharedSettings(portfolio, NOW))
}

describe("模块 2 首页续学", () => {
  it("没有档案或第 1 关还没开始时，主按钮是开始课时 1", () => {
    expect(resolveModule2HomeContinue(null)).toEqual({
      label: "开始课时 1",
      path: "/module/2/lesson/1/step/1",
      hint: null,
    })
    expect(resolveModule2HomeContinue(createNewModule2Portfolio(undefined, NOW)).label).toBe("开始课时 1")
  })

  it("只有候选草稿时继续学习，进入第 1 关", () => {
    const portfolio = saveModule2SourceImportDraft(createNewModule2Portfolio(undefined, NOW), draft())
    expect(resolveModule2HomeContinue(portfolio)).toEqual({
      label: "继续学习",
      path: "/module/2/lesson/1/step/1",
      hint: "当前在课时 1 第 1 关",
    })
  })

  it("第 3 关已确认、本课未完成时，继续学习进入第 4 关", () => {
    const entry = resolveModule2HomeContinue(throughStoryboard())
    expect(entry).toEqual({
      label: "继续学习",
      path: "/module/2/lesson/1/step/4",
      hint: "当前在课时 1 第 4 关",
    })
    expect(entry.path).not.toContain("/lesson/2")
  })

  it("课时 1 已完成时开始课时 2，伪造的完成标记仍然是开始课时 1", () => {
    const portfolio = completedLesson1()
    expect(resolveModule2HomeContinue(portfolio)).toEqual({
      label: "开始课时 2",
      path: "/module/2/lesson/2",
      hint: null,
    })

    const forged = createNewModule2Portfolio(undefined, NOW)
    forged.lesson1 = { ...forged.lesson1, step: 4, completed: true, step4Completed: true, completedAt: NOW }
    expect(resolveModule2HomeContinue(forged).label).toBe("开始课时 1")
    expect(resolveModule2HomeContinue(forged).path).toBe("/module/2/lesson/1/step/1")
  })

  it("课时 2 刚开始时继续学习进入第 1 关", () => {
    const started = unwrap(initializeModule2Lesson2(completedLesson1(), NOW))
    expect(resolveModule2HomeContinue(started)).toEqual({
      label: "继续学习",
      path: "/module/2/lesson/2/step/1",
      hint: "当前在课时 2 第 1 关",
    })
  })

  it("课时 2 完成后显示开始课时 3；课时 3 进行中显示继续学习；课时 3 完成后显示查看课时 3（进入第 4 关）", () => {
    const l2Done = completedLesson2()
    expect(resolveModule2HomeContinue(l2Done)).toEqual({
      label: "开始课时 3",
      path: "/module/2/lesson/3",
      hint: null,
    })

    let l3 = unwrap(initializeModule2Lesson3(l2Done, NOW))
    expect(resolveModule2HomeContinue(l3)).toEqual({
      label: "继续学习",
      path: "/module/2/lesson/3/step/1",
      hint: "当前在课时 3 第 1 关",
    })

    l3 = unwrap(confirmModule2Lesson3Context(l3, NOW))
    expect(resolveModule2HomeContinue(l3)).toEqual({
      label: "继续学习",
      path: "/module/2/lesson/3/step/2",
      hint: "当前在课时 3 第 2 关",
    })

    // 仅确认「起」格画面描述但尚未选定「起」图时，仍停留在第 2 关「画出第 1 格“起”」
    l3 = unwrap(confirmModule2Lesson3PanelDescription(l3, "opening", NOW))
    expect(resolveModule2HomeContinue(l3)).toEqual({
      label: "继续学习",
      path: "/module/2/lesson/3/step/2",
      hint: "当前在课时 3 第 2 关",
    })

    const openCtx = captureModule2Lesson3UploadContext(l3, "opening", NOW)!
    const openVer = buildModule2Lesson3ImageVersion({
      id: "open-v1",
      slot: "opening",
      sourceSnapshotId: "src-1",
      mainAssetId: OPEN_ASSET,
      originalAssetId: OPEN_ASSET,
      prompt: "起格实际提示词",
      promptConfirmedAt: NOW,
      referenceAssetIds: [REF_ASSET],
      createdAt: NOW,
      toolLabel: "",
      note: "",
      lesson3Context: openCtx,
    })
    l3 = addModule2ImageVersion(l3, openVer).portfolio
    l3 = unwrap(selectModule2Lesson3PanelVersion(l3, "opening", "open-v1", NOW))
    // 第 2 关「起」单格闭环完成后，首页续学推进到第 3 关「画出第 2 格“承”」
    expect(resolveModule2HomeContinue(l3)).toEqual({
      label: "继续学习",
      path: "/module/2/lesson/3/step/3",
      hint: "当前在课时 3 第 3 关",
    })

    l3 = unwrap(confirmModule2Lesson3PanelDescription(l3, "development", NOW))
    const devCtx = captureModule2Lesson3UploadContext(l3, "development", NOW)!
    const devVer = buildModule2Lesson3ImageVersion({
      id: "dev-v1",
      slot: "development",
      sourceSnapshotId: "src-1",
      mainAssetId: DEV_ASSET,
      originalAssetId: DEV_ASSET,
      prompt: "承格实际提示词",
      promptConfirmedAt: NOW,
      referenceAssetIds: [],
      createdAt: NOW,
      toolLabel: "",
      note: "",
      lesson3Context: devCtx,
    })
    l3 = addModule2ImageVersion(l3, devVer).portfolio
    l3 = unwrap(selectModule2Lesson3PanelVersion(l3, "development", "dev-v1", NOW))
    expect(resolveModule2HomeContinue(l3)).toEqual({
      label: "继续学习",
      path: "/module/2/lesson/3/step/4",
      hint: "当前在课时 3 第 4 关",
    })

    l3 = unwrap(setModule2Lesson3ConnectionText(l3, "未发现明显问题，两格里阿明的深蓝外套连贯，第二格清楚接上了楼道新情况。"))
    // 伪造 completed: true 不能提前当成查看课时 3
    const forgedL3: Module2Portfolio = {
      ...l3,
      lesson3: { ...l3.lesson3!, completed: true, completedAt: NOW },
    }
    expect(resolveModule2HomeContinue(forgedL3).label).toBe("继续学习")

    l3 = unwrap(confirmModule2Lesson3Completion(l3, NOW))
    expect(resolveModule2HomeContinue(l3)).toEqual({
      label: "查看课时 3",
      path: "/module/2/lesson/3/step/4",
      hint: null,
    })
  })

  it("课时 2 完成弹窗提供进入课时 3 衔接按钮", () => {
    const code = readFileSync(
      "src/modules/module-2-ai-comic/lessons/lesson-2/components/Lesson2CompletePanel.tsx",
      "utf8",
    )
    expect(code).toContain("进入课时 3")
    expect(code).toContain('navigate("/module/2/lesson/3")')
    expect(code).not.toContain("下一课待开放")
  })
})
