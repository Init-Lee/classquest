/**
 * 文件说明：课时 2 页面用到的提示词、门禁和讲解样例回归。
 * 职责：锁定中性提示词模板、整理提示词只有一个框和重置、教师可浏览但学生不能越级，讲解样例不把课时 1 写成已完成，讲解示例补原文能看出的角色和故事色卡并确认角色与配色，文字填充本身不嵌图，载入后再挂一张课时 1 故事画面并写上三项自查和选图理由、仍不把本课标成完成，普通空档案的三项和理由仍空，以及第 3 关按步显示、一点添加图片且仍写入已保存提示词、卡片不展示提示词全文、第 4 小步左右、第 4 关成对排版和四格浅底。
 * 更新触发：提示词模板、整理提示词的编辑方式、配色提示词、四关门禁、讲解样例、讲解示例文字、讲解参考图、第 3 关分步、上传核对、第 4 小步排版或第 4 关排版与底色变化时，需要同步更新本文件。
 */

import { readFileSync } from "node:fs"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  applyModule2Lesson2TeachingDemo,
  confirmModule2Lesson2Appearance,
  confirmModule2Lesson2Character,
  markModule2Lesson2PalettePromptCopied,
  setModule2Lesson2CharacterLabel,
  setModule2Lesson2CharacterTraits,
  setModule2Lesson2Palette,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import { computeModule2Lesson2Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { createNewModule2Portfolio, type FourPart, type Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import {
  canEnterModule2Lesson2Step,
  lesson2AppearanceBlockReason,
  lesson2CharacterBlockReason,
  lesson2ReferenceBlockReason,
  lesson2StyleContinueBlockReason,
} from "@/modules/module-2-ai-comic/lessons/lesson-2/guards"
import { buildModule2Lesson2PalettePrompt } from "@/modules/module-2-ai-comic/lessons/lesson-2/palette-prompt"
import { buildModule2Lesson2PromptDraft } from "@/modules/module-2-ai-comic/lessons/lesson-2/prompt-draft"
import {
  attachGuanDengTeachingReference,
  fillGuanDengLesson2TeachingExample,
  GUAN_DENG_TEACHING_CHOICE_REASON,
  GUAN_DENG_TEACHING_REFERENCE_FILE,
  GUAN_DENG_TEACHING_REFERENCE_NOTE,
  storedAssetFromTeachingPng,
} from "@/modules/module-2-ai-comic/lessons/lesson-2/teacher-sample"
import {
  readReferenceSubstepStay,
  writeReferenceSubstepStay,
} from "@/modules/module-2-ai-comic/lessons/lesson-2/reference-substep"

const NOW = "2026-11-08T09:00:00.000Z"

function seed() {
  return {
    storyTitle: "关灯这件事",
    novelParts: { opening: "起段", development: "承段", turn: "转段", ending: "合段" },
    sceneSentences: { opening: "画面起", development: "画面承", turn: "画面转", ending: "画面合" },
    words: ["清晰线条", "冷暖对比"],
    reason: "人物动作和台阶阴影是否容易辨认",
    referenceStyleId: "clear",
  }
}

describe("课时 2 提示词", () => {
  it("人类和非人类都用中性模板，重复特征只留一次", () => {
    const text = buildModule2Lesson2PromptDraft({
      label: "路灯",
      traits: [" 暖黄色灯罩 ", "细长灯杆", "暖黄色灯罩"],
      words: ["清晰线条", "冷暖对比"],
      palette: [{ hex: "#f2e8d5", label: "米白" }, { hex: "#34495E", label: "" }],
    })
    expect(text).toContain("角色：路灯。")
    expect(text).toContain("要清楚表现的外观特征：暖黄色灯罩；细长灯杆。")
    expect(text).toContain("视觉风格：请用清晰线条、冷暖对比来画这张参考图。请把这些画法用在整张图上，并保持统一，让角色清楚、好认，方便后面的画面继续参考。")
    expect(text).toContain("主要配色方向：米白（#F2E8D5），#34495E。这是整体配色方向，不要求每幅画都用上全部颜色。")
    expect(text).not.toContain("（#34495E）")
    expect(text).not.toContain("#D8A66A")
    expect(text).not.toContain("#FFFFFF")
    expect(text).toContain("画面要求：简单背景，角色清楚可见，主要特征不被遮挡，便于后续画面参考。")
    expect(text).toContain("请先画一个清楚的角色形象，不制作四格剧情，也不添加文字、标题或对话框。")
    expect(text).toContain("建议画幅1:1，约1024×1024；请同时在工具的尺寸设置中选择合适大小。")
    expect(text).not.toContain("站立")
    expect(text).not.toContain("正面")
  })

  it("整理提示词只有一个框，这一步不复制，重置直接回到当前设定", () => {
    const code = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-2/components/PromptDraftEditor.tsx", "utf8")
    expect(code).toContain(">提示词</label>")
    expect(code).toContain("已按前面填写的角色、风格和颜色整理好，可以直接改。")
    expect(code).not.toContain("复制提示词")
    expect(code).toContain("重置提示词")
    expect(code).not.toContain("重置为当前设定")
    expect(code).toContain("前面的设定变了，需要的话点重置。")
    expect(code.match(/<Textarea/g)).toHaveLength(1)
    expect(code).not.toContain("提示词草稿")
    expect(code).not.toContain("按当前设定重新整理")
    expect(code).not.toContain("覆盖草稿")
    expect(code).not.toContain("先不覆盖")
  })
})

describe("课时 2 关卡与讲解样例", () => {
  it("教师可以浏览四关，空档案的学生不能进入", () => {
    for (const stepId of [1, 2, 3, 4]) {
      expect(canEnterModule2Lesson2Step(null, stepId, true)).toBe(true)
      expect(canEnterModule2Lesson2Step(null, stepId, false)).toBe(false)
    }
    expect(canEnterModule2Lesson2Step(null, 5, true)).toBe(false)
  })

  it("称呼或特征不够时说明缺什么", () => {
    const portfolio = createNewModule2Portfolio(undefined, NOW)
    const loaded = applyModule2Lesson2TeachingDemo(portfolio, seed(), NOW)
    if (!loaded.ok || !loaded.portfolio.lesson2) throw new Error("样例没有载入")
    expect(lesson2CharacterBlockReason(loaded.portfolio.lesson2)).toContain("角色称呼")
    expect(loaded.portfolio.lesson1.completed).toBe(false)
    expect(loaded.portfolio.student.studentName).toBe("")
    expect(loaded.portfolio.student.clazz).toBe("")
    expect(loaded.portfolio.sourceSnapshot?.isTeachingSample).toBe(true)
    expect(loaded.portfolio.lesson2.appearance.words).toEqual(["清晰线条", "冷暖对比"])
    expect(loaded.portfolio.lesson2.appearance.palette).toEqual([])
    expect(loaded.portfolio.lesson2.palettePromptCopiedAt).toBeNull()
    expect(loaded.portfolio.lesson2.appearance.confirmedAt).toBeNull()
    const again = applyModule2Lesson2TeachingDemo(loaded.portfolio, seed(), NOW)
    expect(again.ok && again.outcome).toBe("already-started")
    expect(again.ok && again.portfolio).toBe(loaded.portfolio)
  })

  it("讲解样例正文不完整时不写入", () => {
    const empty = seed()
    empty.novelParts.turn = "  "
    const result = applyModule2Lesson2TeachingDemo(createNewModule2Portfolio(undefined, NOW), empty, NOW)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.reason).toContain("不能补写")
  })

  it("已有学生小说时拒绝改成讲解样例", () => {
    const portfolio: Module2Portfolio = createNewModule2Portfolio(undefined, NOW)
    portfolio.sourceSnapshot = {
      id: "src-student",
      origin: "manual",
      filename: null,
      sourceFileSha256: null,
      importedAt: NOW,
      studentConfirmedAt: NOW,
      sourceConfirmedAt: null,
      student: { clazz: "", studentName: "", classSeatCode: "" },
      storyTitle: "我的故事",
      parts: { opening: "起", development: "承", turn: "转", ending: "合" },
      isTeachingSample: false,
      importNote: "",
    }
    const result = applyModule2Lesson2TeachingDemo(portfolio, seed(), NOW)
    expect(result.ok).toBe(false)
    expect(portfolio.lesson2).toBeNull()
  })
})

describe("课时 2 配色提示词", () => {
  const fixedSentences = [
    "我要把自己的小说改编成四格漫画，请帮助我确定适合故事的整体配色。",
    "请推荐一套由三种主要颜色组成的配色方案。结合故事中的场景、情绪和叙事重点，说明为什么适合，不要只给通用的颜色寓意。",
    "每种颜色按下面的格式单独一行输出：",
    "颜色名称｜HEX颜色代码｜建议用在哪里｜与故事的联系",
    "最后用一句话说明这套配色希望带给读者什么感受。",
    "请尊重原作已经明确写出的颜色；未写明的部分可以提出建议。三种颜色是整体方向，不要求每幅画都出现全部颜色，也不限制其他必要颜色。只输出文字，不生成色卡图片。",
  ]

  it("讲解样例填入小说、四句和视觉词，角色未写则尚未填写", () => {
    const novel = JSON.parse(readFileSync("public/module-2/samples/guan-deng/source-novel.json", "utf8")) as {
      parts: { id: FourPart; text: string }[]
    }
    const manifest = JSON.parse(readFileSync("public/module-2/samples/guan-deng/sample-manifest.json", "utf8")) as {
      panels: { sourcePart: FourPart; sentence: string }[]
      styles: { words: string[]; observe: string }[]
    }
    const novelParts = {} as Record<FourPart, string>
    const sceneSentences = {} as Record<FourPart, string>
    for (const part of novel.parts) novelParts[part.id] = part.text
    for (const panel of manifest.panels) sceneSentences[panel.sourcePart] = panel.sentence
    const style = manifest.styles[0]
    if (!style) throw new Error("样例没有视觉词")
    const loaded = applyModule2Lesson2TeachingDemo(createNewModule2Portfolio(undefined, NOW), {
      storyTitle: "关灯这件事",
      novelParts,
      sceneSentences,
      words: style.words,
      reason: style.observe,
      referenceStyleId: "clear",
    }, NOW)
    if (!loaded.ok) throw new Error(loaded.reason)
    const text = buildModule2Lesson2PalettePrompt(loaded.portfolio)
    for (const sentence of fixedSentences) expect(text).toContain(sentence)
    expect(text).toContain(`我的小说：\n起：${novelParts.opening}`)
    expect(text).toContain(`承：${novelParts.development}`)
    expect(text).toContain(`转：${novelParts.turn}`)
    expect(text).toContain(`合：${novelParts.ending}`)
    expect(text).toContain(`四个画面的描述：\n起：${sceneSentences.opening}`)
    expect(text).toContain(`承：${sceneSentences.development}`)
    expect(text).toContain(`转：${sceneSentences.turn}`)
    expect(text).toContain(`合：${sceneSentences.ending}`)
    expect(text).toContain("主要角色及外观：\n尚未填写")
    expect(text).toContain("我目前选择的视觉词：\n清晰线条、冷暖对比")
    expect(text).not.toMatch(/\{[^{}\n]+\}/)
    expect(text).not.toContain("#34495E")
    expect(text).not.toContain("#F2E8D5")
    expect(text).not.toContain("#D8A66A")
  })

  it("写了称呼、特征和配角就放进去，视觉词一个都没有则尚未填写", () => {
    const loaded = applyModule2Lesson2TeachingDemo(createNewModule2Portfolio(undefined, NOW), seed(), NOW)
    if (!loaded.ok || !loaded.portfolio.lesson2) throw new Error("样例没有载入")
    loaded.portfolio.lesson2.character = {
      label: "小川",
      traits: ["深色短发", " "],
      supportingNote: "陈叔叔扶着自行车",
      confirmedAt: null,
    }
    loaded.portfolio.lesson2.appearance = { ...loaded.portfolio.lesson2.appearance, words: [] }
    const text = buildModule2Lesson2PalettePrompt(loaded.portfolio)
    expect(text).toContain("称呼：小川\n外观特征：深色短发\n配角说明：陈叔叔扶着自行车")
    expect(text).toContain("我目前选择的视觉词：\n尚未填写")
    expect(text).not.toContain("{")
  })

  it("讲解示例补上原文能看出的角色和故事色卡，确认角色与配色，文字填充本身不嵌图", () => {
    const novel = readFileSync("public/module-2/samples/guan-deng/source-novel.md", "utf8")
    expect(novel).toContain("打开手机")
    expect(novel).toContain("把窗帘往墙边拉紧")
    expect(novel).toContain("我蹲下来")
    expect(novel).toContain("白光")
    expect(novel).toContain("自行车的影子")
    expect(novel).toContain("扶着车把")
    expect(novel).not.toContain("林禾")
    expect(novel).not.toContain("短发")
    const loaded = applyModule2Lesson2TeachingDemo(createNewModule2Portfolio(undefined, NOW), seed(), NOW)
    if (!loaded.ok) throw new Error("样例没有载入")
    const filled = fillGuanDengLesson2TeachingExample(loaded.portfolio, NOW)
    if (!filled.ok || !filled.portfolio.lesson2) throw new Error("讲解示例没有写入")
    const lesson2 = filled.portfolio.lesson2
    expect(lesson2.character.label).toBe("主人公")
    expect(lesson2.character.traits).toEqual([
      "会拿出手机",
      "在窗前把窗帘往墙边拉紧",
      "蹲下来看台阶边沿",
    ])
    expect(lesson2.character.supportingNote).toContain("陈叔叔")
    expect(lesson2.character.supportingNote).toContain("车把")
    expect(lesson2.character.confirmedAt).toBe(NOW)
    expect(lesson2.appearance.words).toEqual(["清晰线条", "冷暖对比"])
    expect(lesson2.appearance.palette).toEqual([
      { hex: "#152238", label: "夜色" },
      { hex: "#F4F7FB", label: "白光" },
      { hex: "#5A6570", label: "台阶阴影" },
    ])
    expect(lesson2.appearance.reason).toContain("白光")
    expect(lesson2.appearance.reason).toContain("台阶")
    expect(lesson2.appearance.confirmedAt).toBe(NOW)
    expect(lesson2.palettePromptCopiedAt).toBe(NOW)
    expect(lesson2.referenceReview).toBeNull()
    expect(lesson2.sharedConfirmation).toBeNull()
    expect(lesson2.completed).toBe(false)
    expect(lesson2.promptDraft).toBe(buildModule2Lesson2PromptDraft({
      label: lesson2.character.label,
      traits: lesson2.character.traits,
      words: lesson2.appearance.words,
      palette: lesson2.appearance.palette,
    }))
    expect(lesson2.promptDraft).toContain("角色：主人公。")
    expect(lesson2.promptDraft).toContain("会拿出手机")
    expect(lesson2.promptDraft).toContain("在窗前把窗帘往墙边拉紧")
    expect(lesson2.promptDraft).toContain("蹲下来看台阶边沿")
    expect(lesson2.promptDraft).toContain("夜色（#152238）")
    expect(lesson2.promptDraft).toContain("白光（#F4F7FB）")
    expect(lesson2.promptDraft).toContain("台阶阴影（#5A6570）")
    expect(lesson2.promptDraft).not.toContain("林禾")
    expect(lesson2.promptDraft).not.toContain("短发")
    expect(lesson2.promptDraft).not.toContain("蓝外套")
    expect(lesson2.promptDraft).not.toContain("#34495E")
    expect(lesson2.promptDraft).not.toContain("#F2E8D5")
    expect(lesson2.promptDraft).not.toContain("#D8A66A")
    expect(filled.portfolio.imageVersions).toEqual([])
    expect(filled.portfolio.selectedVersions["character-reference"]).toBeUndefined()
    expect(filled.portfolio.lesson1.completed).toBe(false)
    expect(filled.portfolio.student.studentName).toBe("")
    expect(lesson2CharacterBlockReason(lesson2)).toBe("")
    expect(lesson2AppearanceBlockReason(lesson2)).toBe("")
    expect(lesson2StyleContinueBlockReason(lesson2)).toBe("")
    const gates = computeModule2Lesson2Gates(filled.portfolio)
    expect(gates.step1).toBe(true)
    expect(gates.step2).toBe(true)
    expect(gates.step3).toBe(false)
    expect(gates.completed).toBe(false)
    const routes = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-2/routes.tsx", "utf8")
    expect(routes).toContain("这是讲解示例，只在这次教师演示里，不会写入学生档案。")
    expect(routes).toContain("writeReferenceSubstepStay(next.id, { current: 1, reached: 4 })")
    expect(routes).toContain("stageTeacherMemoryAsset")
    expect(routes).not.toContain("module2AssetRepository")
    expect(routes).not.toContain("module2PortfolioRepository")
  })

  it("讲解载入后挂上一张故事画面，第 4 小步三项自查和理由已填，本课仍未完成", async () => {
    const loaded = applyModule2Lesson2TeachingDemo(createNewModule2Portfolio(undefined, NOW), seed(), NOW)
    if (!loaded.ok) throw new Error("样例没有载入")
    const filled = fillGuanDengLesson2TeachingExample(loaded.portfolio, NOW)
    if (!filled.ok) throw new Error("讲解示例没有写入")
    const png = Uint8Array.from(Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    ))
    const asset = await storedAssetFromTeachingPng(png, NOW)
    if (!asset) throw new Error("讲解图没有读成内存资产")
    expect(asset.mime).toBe("image/png")
    expect(asset.blob.size).toBe(png.byteLength)
    expect(asset.width).toBe(1)
    expect(asset.height).toBe(1)
    const attached = attachGuanDengTeachingReference(filled.portfolio, asset.assetId, NOW)
    if (!attached.ok || !attached.portfolio.lesson2) throw new Error("讲解图没有挂上")
    const version = attached.portfolio.imageVersions[0]
    expect(attached.portfolio.imageVersions).toHaveLength(1)
    expect(version?.slot).toBe("character-reference")
    expect(version?.prompt).toBe(filled.portfolio.lesson2?.promptDraft)
    expect(version?.prompt).not.toBe("")
    expect(version?.note).toBe(GUAN_DENG_TEACHING_REFERENCE_NOTE)
    expect(attached.portfolio.selectedVersions["character-reference"]).toBe(version?.id)
    const review = attached.portfolio.lesson2.referenceReview
    expect(review?.featuresVisible).toBe(true)
    expect(review?.noObviousConflict).toBe(true)
    expect(review?.reusableForLaterFrames).toBe(true)
    expect(review?.choiceReason).toBe(GUAN_DENG_TEACHING_CHOICE_REASON)
    expect(review?.choiceReason).not.toBe("")
    expect(attached.portfolio.lesson2.sharedConfirmation).toBeNull()
    expect(attached.portfolio.lesson2.completed).toBe(false)
    expect(attached.portfolio.lesson1.completed).toBe(false)
    expect(attached.portfolio.student.studentName).toBe("")
    const gates = computeModule2Lesson2Gates(attached.portfolio)
    expect(gates.step3).toBe(true)
    expect(gates.step4).toBe(false)
    expect(gates.completed).toBe(false)
    expect(lesson2ReferenceBlockReason(attached.portfolio, {
      featuresVisible: true,
      noObviousConflict: true,
      reusableForLaterFrames: true,
      choiceReason: review?.choiceReason ?? "",
    })).toBe("")
    const sample = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-2/teacher-sample.ts", "utf8")
    expect(GUAN_DENG_TEACHING_REFERENCE_FILE).toBe("comic-panel-02.png")
    expect(sample).toContain('GUAN_DENG_TEACHING_REFERENCE_FILE = "comic-panel-02.png"')
    expect(sample).not.toContain("style-watercolor")
    expect(sample).not.toContain("style-ink")
    expect(sample).not.toContain("revision-before")
    expect(sample).not.toContain("module2AssetRepository")
    expect(sample).not.toContain("module2PortfolioRepository")
    const versions = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-2/components/ReferenceVersionList.tsx", "utf8")
    expect(versions).toContain("version.note")
    expect(versions).not.toContain("version.prompt")
    const summary = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-2/components/CommonSettingsSummary.tsx", "utf8")
    expect(summary).toContain("当前选用")
    expect(summary).toContain("isTeachingSample !== true")
  })

  it("讲解样例三项为真、理由非空，普通空档案不是这样", async () => {
    const loaded = applyModule2Lesson2TeachingDemo(createNewModule2Portfolio(undefined, NOW), seed(), NOW)
    if (!loaded.ok) throw new Error("样例没有载入")
    const filled = fillGuanDengLesson2TeachingExample(loaded.portfolio, NOW)
    if (!filled.ok) throw new Error("讲解示例没有写入")
    const png = Uint8Array.from(Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    ))
    const asset = await storedAssetFromTeachingPng(png, NOW)
    if (!asset) throw new Error("讲解图没有读成内存资产")
    const attached = attachGuanDengTeachingReference(filled.portfolio, asset.assetId, NOW)
    if (!attached.ok || !attached.portfolio.lesson2?.referenceReview) throw new Error("讲解图没有挂上")
    const review = attached.portfolio.lesson2.referenceReview
    expect(review.featuresVisible && review.noObviousConflict && review.reusableForLaterFrames).toBe(true)
    expect(review.choiceReason).not.toBe("")
    const empty = createNewModule2Portfolio(undefined, NOW)
    const emptyReview = empty.lesson2?.referenceReview
    const emptyFilled = Boolean(
      emptyReview
      && emptyReview.featuresVisible
      && emptyReview.noObviousConflict
      && emptyReview.reusableForLaterFrames
      && emptyReview.choiceReason.trim() !== "",
    )
    expect(emptyFilled).toBe(false)
    expect(empty.lesson2).toBeNull()
  })
})

describe("课时 2 第 2 关过关", () => {
  function must<T extends { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }>(result: T): Module2Portfolio {
    if (!result.ok) throw new Error(result.reason)
    return result.portfolio
  }

  it("颜色没选满或没点复制提示词时不能进入下一关，第 3 关缺项不提复制", () => {
    const loaded = applyModule2Lesson2TeachingDemo(createNewModule2Portfolio(undefined, NOW), seed(), NOW)
    if (!loaded.ok) throw new Error("样例没有载入")
    let portfolio = must(setModule2Lesson2CharacterLabel(loaded.portfolio, "小川"))
    portfolio = must(setModule2Lesson2CharacterTraits(portfolio, ["深色短发", "蓝色外套", "浅色内搭"]))
    portfolio = must(confirmModule2Lesson2Character(portfolio, NOW))
    expect(lesson2StyleContinueBlockReason(portfolio.lesson2)).toBe("请选择 3—5 个不同的颜色。")
    portfolio = must(setModule2Lesson2Palette(portfolio, [
      { hex: "#112233", label: "深蓝" },
      { hex: "#AABBCC", label: "" },
      { hex: "#DDEEFF", label: "" },
    ]))
    expect(lesson2StyleContinueBlockReason(portfolio.lesson2)).toBe("请先复制提示词。")
    expect(lesson2AppearanceBlockReason(portfolio.lesson2)).toBe("")
    const blocked = confirmModule2Lesson2Appearance(portfolio, NOW)
    expect(blocked.ok).toBe(false)
    if (!blocked.ok) expect(blocked.reason).toBe("请先复制提示词。")
    expect(portfolio.visualDirection.words).toEqual(["清晰线条", "冷暖对比"])
    portfolio = must(markModule2Lesson2PalettePromptCopied(portfolio, NOW))
    expect(lesson2StyleContinueBlockReason(portfolio.lesson2)).toBe("")
    expect(confirmModule2Lesson2Appearance(portfolio, NOW).ok).toBe(true)
  })
})

function between(source: string, start: string, end: string): string {
  const from = source.split(start)[1] ?? ""
  return from.split(end)[0] ?? ""
}

describe("课时 2 第 3 关按步显示", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("没有会话记录时停在第 1 步，刷新回到上次停留，当前步不超过已走到的步", () => {
    const saved = new Map<string, string>()
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => { saved.set(key, value) },
    })
    expect(readReferenceSubstepStay("甲")).toEqual({ current: 1, reached: 1 })
    expect(readReferenceSubstepStay("")).toEqual({ current: 1, reached: 1 })
    writeReferenceSubstepStay("甲", { current: 3, reached: 3 })
    expect(readReferenceSubstepStay("甲")).toEqual({ current: 3, reached: 3 })
    expect(readReferenceSubstepStay("乙")).toEqual({ current: 1, reached: 1 })
    writeReferenceSubstepStay("甲", { current: 4, reached: 2 })
    expect(readReferenceSubstepStay("甲")).toEqual({ current: 2, reached: 2 })
    writeReferenceSubstepStay("", { current: 4, reached: 4 })
    expect(readReferenceSubstepStay("甲")).toEqual({ current: 2, reached: 2 })
  })

  it("四块按步出现，进入下一关只在第 4 小步", () => {
    const code = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-2/steps/Step3Reference.tsx", "utf8")
    expect(code).not.toContain("referenceGuideStep")
    expect(code).not.toContain("lesson2.step")
    expect(code).not.toContain("lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]")
    const step1 = between(code, "hidden={substep !== 1}", "hidden={substep !== 2}")
    const step2 = between(code, "hidden={substep !== 2}", "hidden={substep !== 3}")
    const step3 = between(code, "hidden={substep !== 3}", "hidden={substep !== 4}")
    const step4 = code.split("hidden={substep !== 4}")[1] ?? ""
    expect(step1).toContain("PromptDraftEditor")
    expect(step1).toContain('label="确认提示词下一步"')
    expect(step1).not.toContain("复制提示词")
    expect(step1).not.toContain("window.confirm")
    expect(step1).not.toContain("ReferenceVersionList")
    expect(step2).toContain("先复制上面的提示词")
    expect(step2).toContain("用你平时的绘图工具生成。本站不接模型。建议 1:1，不是正方形也可以上传。")
    expect(step2).toContain("生成后先下载，再回到本页上传。复制不等于已经发给工具。")
    expect(step2).toContain("lg:grid-cols-3")
    expect(step2.indexOf("aria-readonly=\"true\"")).toBeLessThan(step2.indexOf("先复制上面的提示词"))
    expect(step2.indexOf("复制提示词")).toBeLessThan(step2.indexOf("先复制上面的提示词"))
    expect(step2).toContain("当前提示词")
    expect(step2).toContain('aria-readonly="true"')
    expect(step2).toContain("lesson2?.promptDraft")
    expect(step2).toContain("复制提示词")
    expect(step2).toContain("<SubstepNext onNext={goNext} />")
    expect(step2).not.toContain("请先复制提示词")
    expect(step2).not.toContain("setModule2Lesson2PromptDraft")
    expect(step2).not.toContain("Textarea")
    expect(step2).not.toContain("PromptDraftEditor")
    expect(step2).not.toContain("确认提示词下一步")
    expect(step1.match(/确认提示词下一步/g)).toEqual(["确认提示词下一步"])
    expect(step3).toContain("添加图片")
    expect(step3).toContain("可以上传好几个版本，下一步再挑选。")
    expect(step3).toContain("图片正在处理，请稍候。")
    expect(step3).toContain("multiple")
    expect(step3).toContain("uploadFiles")
    expect(step3).toContain("lg:grid-cols-2")
    expect(step3).toContain("savedPrompt")
    expect(code).toContain("prompt: savedPrompt")
    expect(code).toContain('toolLabel: ""')
    expect(step3).toContain("请先回到「整理提示词」。")
    expect(step3).toContain("latestFirst")
    expect(step3.indexOf("添加图片")).toBeLessThan(step3.indexOf("ReferenceVersionList"))
    expect(step3).toContain("selectable={false}")
    expect(step3).toContain("还要上传一张参考图。")
    expect(step3).toContain("SubstepNext")
    expect(step3).not.toContain("上传这张参考图")
    expect(step3).not.toContain("选择文件")
    expect(step3).not.toContain("选择图片")
    expect(step3).not.toContain("请选择一张图片。")
    expect(step3).not.toContain("这里是我实际使用的提示词")
    expect(step3).not.toContain("实际使用的提示词")
    expect(step3).not.toContain("外部工具名称")
    expect(step3).not.toContain("m2-l2-actual-prompt")
    expect(step3).not.toContain("Textarea")
    expect(step3).not.toContain('label="进入下一关"')
    const versions = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-2/components/ReferenceVersionList.tsx", "utf8")
    expect(versions).not.toContain("实际使用的提示词")
    expect(versions).not.toContain("version.prompt")
    expect(versions).not.toContain("课堂建议约 1:1")
    expect(versions).toContain("不是正方形，仍可留下。")
    expect(versions).toContain("当前选用")
    expect(step4).toContain("lg:grid-cols-2")
    expect(step4).toContain("ReferenceVersionList")
    expect(step4).not.toContain("selectable={false}")
    expect(step4).not.toContain("md:grid-cols-2")
    expect(step4.indexOf("ReferenceVersionList")).toBeLessThan(step4.indexOf("关键特征看得清"))
    expect(step4.indexOf("关键特征看得清")).toBeLessThan(step4.indexOf("选图理由"))
    expect(step4.indexOf("选图理由")).toBeLessThan(step4.indexOf('label="进入下一关"'))
    expect(step4).toContain("hintBeside")
    expect(step4).toContain("选图理由")
    expect(step4).toContain("没选好可以先保存，但不算完成。")
    expect(step4).toContain("讲解模式不保存。未选图也不算完成。")
    expect(step4).not.toContain("实际使用的提示词")
    expect(step4).not.toContain("还没选好也可以用右上角")
    expect(step4).toContain('label="进入下一关"')
    expect(step4).not.toContain("SubstepNext")
    expect(step4).toContain("overflow-x-clip")
    expect(step4).toContain("grid-cols-1")
    expect(code.match(/label="进入下一关"/g)).toEqual(['label="进入下一关"'])
  })

  it("第 4 关宽屏成对，确认和完成本课靠右", () => {
    const summary = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-2/components/CommonSettingsSummary.tsx", "utf8")
    const finish = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-2/steps/Step4Shared.tsx", "utf8")
    expect(summary.match(/md:grid-cols-2/g)).toHaveLength(3)
    const paneBefore = (heading: string) => {
      const at = summary.indexOf(`>${heading}</h2>`)
      return summary.slice(Math.max(0, at - 240), at)
    }
    expect(paneBefore("角色和特征")).toContain("bg-sky-100")
    expect(paneBefore("本课视觉词、色卡和理由")).toContain("bg-amber-100")
    expect(paneBefore("选定参考图")).toContain("bg-emerald-100")
    expect(paneBefore("四句分镜")).toContain("bg-violet-100")
    expect(summary).toContain("max-h-[280px]")
    expect(summary).toContain("放大选定参考图")
    expect(summary).toContain("故事需要换装时，可以按叙事处理。上面这些不用再抄一遍。")
    const keep = summary.split("共同保持")[1] ?? ""
    expect(keep.split("允许变化")[0]).not.toContain("故事需要换装时")
    const keepSection = summary.split("共同保持：")[1] ?? ""
    expect(keepSection).toContain("bg-muted/20")
    expect(keepSection).not.toContain("bg-sky-100")
    expect(keepSection).not.toContain("bg-amber-100")
    expect(keepSection).not.toContain("bg-emerald-100")
    expect(keepSection).not.toContain("bg-violet-100")
    expect(finish).toContain("items-end")
    expect(finish).toContain("完成本课")
    expect(finish).toContain("请先确认上面的共同设定。")
  })
})
