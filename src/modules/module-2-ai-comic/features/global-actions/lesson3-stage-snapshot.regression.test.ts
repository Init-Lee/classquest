/**
 * 文件说明：课时 3 阶段快照回归测试。
 * 职责：锁定系统初看三档（前后衔接说明即使写了也是需教师判断）、教师记录留空、script 与样式注入被转义、页面没有 blob 或外链、未过 G4 或缺图拒绝学生导出、多版本对比与旧图当前补核对标注、教师演示空白身份、长边 1024 规划，以及完成弹窗、首页课卡、教师顶栏三处入口。
 * 更新触发：快照字段、离线预览、系统初看档位、教师记录展示、转义或三个下载入口变化时，需要同步更新本文件。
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
import { computeModule2Lesson3Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  confirmModule2Lesson3Completion,
  confirmModule2Lesson3Context,
  confirmModule2Lesson3PanelDescription,
  confirmModule2Lesson3PanelReview,
  initializeModule2Lesson3,
  reviewModule2LegacyVersionPrompt,
  selectModule2Lesson3PanelVersion,
  setModule2Lesson3ConnectionText,
  setModule2Lesson3SceneDescription,
  setModule2Lesson3WorkingNarrative,
  updateModule2Lesson3VersionChoiceReview,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import {
  createNewModule2Portfolio,
  type ImageVersion,
  type Module2Portfolio,
  type Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { previewModule2Lesson3SystemLook } from "@/modules/module-2-ai-comic/features/global-actions/lesson3-system-preview"
import {
  acceptModule2Lesson3PreviewDataUrl,
  buildModule2Lesson3StageSnapshotFilename,
  buildModule2Lesson3StageSnapshotHtml,
  getModule2Lesson3CardSnapshotButton,
  planModule2Lesson3SnapshotPreview,
  prepareModule2Lesson3StageSnapshot,
  shouldShowModule2Lesson3StudentTopBarSnapshot,
  shouldShowModule2Lesson3TeacherSnapshot,
  type Module2Lesson3SnapshotFrames,
  type Module2Lesson3SnapshotImage,
  type Module2Lesson3SnapshotSession,
} from "@/modules/module-2-ai-comic/features/global-actions/lesson3-stage-snapshot"

const NOW = "2026-11-18T08:00:00.000Z"
const LATER = "2026-11-18T08:15:00.000Z"
const REF_ASSET = `sha256:${"aa".repeat(32)}`
const OPEN_ASSET = `sha256:${"bb".repeat(32)}`
const DEV_ASSET = `sha256:${"cc".repeat(32)}`
const LEGACY_ASSET = `sha256:${"dd".repeat(32)}`
const JPEG: Module2Lesson3SnapshotImage = { dataUrl: "data:image/jpeg;base64,QQ==", mime: "image/jpeg" }
const FRAMES: Module2Lesson3SnapshotFrames = { reference: JPEG, opening: JPEG, development: JPEG }
const READABLE = { referenceImageReadable: true, openingImageReadable: true, developmentImageReadable: true }
const OPENING_DESC = "阁楼木窗边，发条小鸟右翅齿轮卡着枯叶无法合拢"
const DEVELOPMENT_DESC = "灰白小猫把透明小油瓶推到发条小鸟跟前"
const CONNECTION = "未发现明显问题：两格里发条小鸟的黄铜圆肚子一致，第二格清楚增加了小猫推来油瓶。"

function must(result: { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }): Module2Portfolio {
  if (!result.ok) throw new Error(result.reason)
  return result.portfolio
}

function gateOptions(ids: string[]) {
  return { readabilityVerified: true as const, readableAssetIds: new Set(ids) }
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
  let portfolio = must(confirmModule2SourceImportDraft(staged, {
    snapshotId: "src-bird",
    student: base.student,
    now: NOW,
  }))
  portfolio = markModule2SampleViewed(portfolio, NOW)
  portfolio = setModule2SampleObservation(portfolio, "一格只画一个关键动作瞬间。", NOW)
  portfolio = setModule2SceneSentence(portfolio, "opening", "黄铜发条鸟停在窗台，翅膀齿轮卡住了一片落叶", NOW)
  portfolio = setModule2SceneSentence(portfolio, "development", "灰白小猫用爪子把小油瓶推到发条鸟脚边", NOW)
  portfolio = setModule2SceneSentence(portfolio, "turn", "油滴落在齿轮上，翅膀微微展开", NOW)
  portfolio = setModule2SceneSentence(portfolio, "ending", "晨光里发条鸟振翅飞出阁楼木窗", NOW)
  portfolio = must(confirmModule2Storyboard(portfolio, NOW))
  portfolio = setModule2VisualWords(portfolio, ["温暖手绘", "细腻线稿"], NOW)
  portfolio = setModule2VisualReason(portfolio, "突出黄铜齿轮与木窗的质感", NOW)
  portfolio = must(confirmModule2VisualDirection(portfolio, NOW))
  portfolio = must(initializeModule2Lesson2(portfolio, NOW))
  portfolio = must(setModule2Lesson2CharacterLabel(portfolio, "发条小鸟"))
  portfolio = must(setModule2Lesson2CharacterTraits(portfolio, ["黄铜色圆肚子", "背部外露银色发条钥匙", "透明薄片翅膀"]))
  portfolio = must(confirmModule2Lesson2Character(portfolio, NOW))
  portfolio = must(setModule2Lesson2Palette(portfolio, [
    { hex: "#C89B3C", label: "黄铜金" },
    { hex: "#5C4033", label: "胡桃木" },
    { hex: "#E8F1F5", label: "晨雾白" },
  ]))
  portfolio = must(markModule2Lesson2PalettePromptCopied(portfolio, NOW))
  portfolio = must(confirmModule2Lesson2Appearance(portfolio, NOW))
  const reference = buildModule2Lesson2ImageVersion({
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
  portfolio = addModule2ImageVersion(portfolio, reference).portfolio
  portfolio = must(selectModule2Lesson2ReferenceVersion(portfolio, "ref-bird-v1"))
  portfolio = must(confirmModule2Lesson2ReferenceReview(portfolio, {
    featuresVisible: true,
    noObviousConflict: true,
    reusableForLaterFrames: true,
    choiceReason: "发条钥匙和黄铜圆肚子很清楚",
  }, NOW))
  return must(confirmModule2Lesson2SharedSettings(portfolio, NOW))
}

function uploadPanel(
  portfolio: Module2Portfolio,
  input: {
    id: string
    slot: "opening" | "development"
    assetId: string
    prompt: string
    referenceAssetIds: string[]
  },
): Module2Portfolio {
  const context = captureModule2Lesson3UploadContext(portfolio, input.slot, NOW)
  if (!context) throw new Error("还不能冻结上传上下文")
  return addModule2ImageVersion(portfolio, buildModule2Lesson3ImageVersion({
    id: input.id,
    slot: input.slot,
    sourceSnapshotId: "src-bird",
    mainAssetId: input.assetId,
    originalAssetId: input.assetId,
    prompt: input.prompt,
    promptConfirmedAt: NOW,
    referenceAssetIds: input.referenceAssetIds,
    createdAt: NOW,
    toolLabel: "",
    note: "",
    lesson3Context: context,
  })).portfolio
}

function completedLesson3(): Module2Portfolio {
  const options = gateOptions([REF_ASSET, OPEN_ASSET, DEV_ASSET])
  let portfolio = must(initializeModule2Lesson3(buildPrerequisitesReadyPortfolio(), NOW, options))
  portfolio = must(confirmModule2Lesson3Context(portfolio, NOW, options))
  portfolio = must(setModule2Lesson3SceneDescription(portfolio, "opening", OPENING_DESC, options))
  portfolio = must(setModule2Lesson3SceneDescription(portfolio, "development", DEVELOPMENT_DESC, options))
  portfolio = must(confirmModule2Lesson3PanelDescription(portfolio, "opening", NOW, options))
  portfolio = must(confirmModule2Lesson3PanelDescription(portfolio, "development", NOW, options))
  portfolio = uploadPanel(portfolio, {
    id: "open-1",
    slot: "opening",
    assetId: OPEN_ASSET,
    prompt: "起格实际提示词",
    referenceAssetIds: [REF_ASSET],
  })
  portfolio = uploadPanel(portfolio, {
    id: "dev-1",
    slot: "development",
    assetId: DEV_ASSET,
    prompt: "承格实际提示词",
    referenceAssetIds: [],
  })
  portfolio = must(selectModule2Lesson3PanelVersion(portfolio, "opening", "open-1", NOW, options))
  portfolio = must(selectModule2Lesson3PanelVersion(portfolio, "development", "dev-1", NOW, options))
  portfolio = must(setModule2Lesson3ConnectionText(portfolio, CONNECTION, options))
  portfolio = must(confirmModule2Lesson3Completion(portfolio, NOW, options))
  if (!computeModule2Lesson3Gates(portfolio).completed) throw new Error("课时 3 没有真正完成")
  return portfolio
}

function completedWithSupplementAndComparison(): Module2Portfolio {
  const options = gateOptions([REF_ASSET, LEGACY_ASSET, OPEN_ASSET, DEV_ASSET])
  let portfolio = buildPrerequisitesReadyPortfolio()
  const legacy: ImageVersion = {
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
  portfolio = addModule2ImageVersion(portfolio, legacy).portfolio
  portfolio = must(initializeModule2Lesson3(portfolio, NOW, options))
  portfolio = must(confirmModule2Lesson3Context(portfolio, NOW, options))
  portfolio = must(setModule2Lesson3SceneDescription(portfolio, "opening", OPENING_DESC, options))
  portfolio = must(setModule2Lesson3SceneDescription(portfolio, "development", DEVELOPMENT_DESC, options))
  portfolio = must(confirmModule2Lesson3PanelDescription(portfolio, "opening", NOW, options))
  portfolio = must(confirmModule2Lesson3PanelDescription(portfolio, "development", NOW, options))
  portfolio = uploadPanel(portfolio, {
    id: "dev-1",
    slot: "development",
    assetId: DEV_ASSET,
    prompt: "承格实际提示词",
    referenceAssetIds: [REF_ASSET],
  })
  portfolio = must(selectModule2Lesson3PanelVersion(portfolio, "opening", "legacy-open-1", NOW, options))
  portfolio = must(selectModule2Lesson3PanelVersion(portfolio, "development", "dev-1", NOW, options))
  portfolio = must(reviewModule2LegacyVersionPrompt(portfolio, {
    versionId: "legacy-open-1",
    status: "supplemented",
    actualPromptText: "从绘图工具历史找回<script>alert(1)</script>&\"",
    note: "已核实",
  }, LATER, options))
  portfolio = must(confirmModule2Lesson3PanelReview(portfolio, "opening", LATER, options))
  portfolio = uploadPanel(portfolio, {
    id: "open-2",
    slot: "opening",
    assetId: OPEN_ASSET,
    prompt: "起格第二版提示词",
    referenceAssetIds: [],
  })
  portfolio = must(updateModule2Lesson3VersionChoiceReview(portfolio, "opening", {
    comparisonVersionId: "open-2",
    selectedVersionId: "legacy-open-1",
    adjustmentSummary: "第二版把枯叶画丢了",
    choiceReason: "第一版枯叶还在，更贴分镜",
  }, LATER, options))
  portfolio = must(setModule2Lesson3ConnectionText(portfolio, CONNECTION, options))
  portfolio = must(confirmModule2Lesson3Completion(portfolio, LATER, options))
  if (!computeModule2Lesson3Gates(portfolio).completed) throw new Error("补核对样例没有真正完成")
  return portfolio
}

function storedAsset(assetId: string): Module2StoredAsset {
  const bytes = Uint8Array.from([assetId.length])
  return {
    assetId,
    blob: new Blob([bytes], { type: "image/png" }),
    mime: "image/png",
    byteLength: bytes.byteLength,
    width: 1,
    height: 1,
    sha256: assetId.slice("sha256:".length),
    createdAt: NOW,
  }
}

function sessionFor(
  portfolio: Module2Portfolio,
  options: {
    missing?: string[]
    encode?: Module2Lesson3SnapshotSession["encodePreview"]
  } = {},
): Module2Lesson3SnapshotSession {
  const missing = new Set(options.missing ?? [])
  return {
    flush: async () => portfolio,
    readCurrent: () => portfolio,
    readAsset: async assetId => (missing.has(assetId) ? null : storedAsset(assetId)),
    encodePreview: options.encode ?? (async () => JPEG),
  }
}

describe("课时 3 系统初看", () => {
  it("材料齐全时，描述和选图是材料齐全；衔接说明即使写了依据仍是需教师判断", () => {
    const portfolio = completedLesson3()
    const look = previewModule2Lesson3SystemLook(portfolio, READABLE)
    expect(look.descriptions).toEqual({
      level: "材料齐全",
      fact: "起、承两段画面描述都已填写，并与各自已确认的描述一致。",
    })
    expect(look.practice).toEqual({
      level: "材料齐全",
      fact: "生效角色参考图可以打开，起、承选定图片可以打开，提示词核对已就绪，两格选图复核与当前选定一致，需要对比的格子已写下选择依据。",
    })
    expect(look.connection.level).toBe("需教师判断")
    expect(look.connection.fact).toContain("需要教师看过画面再判断")
    expect(look.connection.fact).not.toContain("材料齐全")
    expect(look.connection.level).not.toBe("材料齐全")
  })

  it("只写一句很短的衔接说明，也不能标成材料齐全", () => {
    const portfolio = completedLesson3()
    if (!portfolio.lesson3) throw new Error("没有课时 3")
    portfolio.lesson3 = {
      ...portfolio.lesson3,
      connectionReview: { ...portfolio.lesson3.connectionReview, text: "我觉得还行" },
    }
    const look = previewModule2Lesson3SystemLook(portfolio, READABLE)
    expect(look.connection).toEqual({
      level: "需教师判断",
      fact: "已经写下前后衔接说明。这段话是否说清接得上的地方和目前要处理的地方，需要教师看过画面再判断。",
    })
  })

  it("衔接说明为空、参考图打不开或描述被清空时，对应项是待补充", () => {
    const emptyText = completedLesson3()
    if (!emptyText.lesson3) throw new Error("没有课时 3")
    emptyText.lesson3 = {
      ...emptyText.lesson3,
      connectionReview: { ...emptyText.lesson3.connectionReview, text: "  " },
    }
    expect(previewModule2Lesson3SystemLook(emptyText, READABLE).connection).toEqual({
      level: "待补充",
      fact: "前后衔接说明还没写。",
    })

    const unreadable = previewModule2Lesson3SystemLook(completedLesson3(), {
      ...READABLE,
      referenceImageReadable: false,
    })
    expect(unreadable.practice.level).toBe("待补充")
    expect(unreadable.practice.fact).toContain("生效角色参考图打不开")

    const cleared = completedLesson3()
    if (!cleared.lesson3) throw new Error("没有课时 3")
    cleared.lesson3 = {
      ...cleared.lesson3,
      panels: {
        ...cleared.lesson3.panels,
        opening: { ...cleared.lesson3.panels.opening, sceneDescription: "" },
      },
    }
    const descriptions = previewModule2Lesson3SystemLook(cleared, READABLE).descriptions
    expect(descriptions.level).toBe("待补充")
    expect(descriptions.fact).toContain("第 1 格起的画面描述还是空的")
  })
})

describe("课时 3 阶段快照 HTML", () => {
  it("学生未完成不能生成快照", async () => {
    const portfolio = createNewModule2Portfolio(undefined, NOW)
    const before = JSON.stringify(portfolio)
    const prepared = await prepareModule2Lesson3StageSnapshot("student", sessionFor(portfolio), new Date(NOW))
    expect(prepared.ok).toBe(false)
    if (!prepared.ok) {
      expect(prepared.message).toBe("课时 3 还没有完成，不能下载阶段快照。")
      expect(prepared.message).not.toContain("已完成")
    }
    expect(prepared).not.toHaveProperty("html")
    expect(buildModule2Lesson3StageSnapshotHtml(portfolio, "student", FRAMES, new Date(NOW))).toBeNull()
    expect(JSON.stringify(portfolio)).toBe(before)
  })

  it("完成后嵌入三张图，转义注入，教师记录留空，旧图标当前补核对", async () => {
    const portfolio = completedWithSupplementAndComparison()
    if (!portfolio.lesson2 || !portfolio.lesson3) throw new Error("档案不完整")
    portfolio.lesson2 = {
      ...portfolio.lesson2,
      appearance: {
        ...portfolio.lesson2.appearance,
        palette: [
          ...portfolio.lesson2.appearance.palette,
          { hex: `red;}</style><script>`, label: "危险<色>" },
        ],
      },
    }
    portfolio.lesson3 = {
      ...portfolio.lesson3,
      connectionReview: {
        ...portfolio.lesson3.connectionReview,
        text: `${CONNECTION}<img src=x onerror=alert(1)>`,
      },
    }
    const before = JSON.stringify(portfolio)
    const prepared = await prepareModule2Lesson3StageSnapshot("student", sessionFor(portfolio), new Date(NOW))
    expect(prepared.ok).toBe(true)
    if (!prepared.ok) return
    const html = prepared.html
    expect(html).toContain("模块二 · 课时 3 阶段快照：画出起和承")
    expect(html).toContain("交作业用离线快照，恢复进度请用 .cqpack 学习包")
    expect(html).toContain("苏桐")
    expect(html).toContain("阁楼里的发条鸟")
    expect(html).toContain(NOW)
    expect(html).toContain("发条小鸟")
    expect(html).toContain("黄铜色圆肚子")
    expect(html).toContain("style=\"background:#C89B3C\"")
    expect(html).toContain("style=\"background:#5C4033\"")
    expect(html).toContain("style=\"background:#E8F1F5\"")
    expect(html.split(`<img class="preview"`).length - 1).toBe(3)
    expect(html).toContain(`src="${JPEG.dataUrl}"`)
    expect(html).toContain("object-fit: contain")
    expect(html).toContain("break-inside: avoid")
    expect(html).toContain("当前补核对")
    expect(html).toContain(LATER)
    expect(html).toContain("不是这张图当初的生成时间")
    expect(html).toContain("从绘图工具历史找回&lt;script&gt;alert(1)&lt;/script&gt;&amp;&quot;")
    expect(html).toContain("对比版本 v2，选定版本 v1")
    expect(html).toContain("第二版把枯叶画丢了")
    expect(html).toContain("第一版枯叶还在，更贴分镜")
    expect(html).toContain("一次生成选定")
    expect(html).toContain("旧版本·附图未知")
    expect(html).toContain("已附角色参考图")
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;")
    expect(html).toContain("危险&lt;色&gt;")
    expect(html).toContain("red;}&lt;/style&gt;&lt;script&gt;")
    expect(html).not.toContain("<script>")
    expect(html).not.toContain("</style><script>")
    expect(html).not.toContain("<img src=x")
    expect(html).not.toContain("blob:")
    expect(html).not.toContain("http://")
    expect(html).not.toContain("https://")
    expect(html).not.toContain("已完成")
    expect(html).not.toContain("已通过")
    expect(html).not.toContain("合格")
    const styles = [...html.matchAll(/style="([^"]*)"/g)].map(match => match[1])
    expect(styles.length).toBeGreaterThan(0)
    for (const style of styles) expect(style).toMatch(/^background:#[0-9A-F]{6}$/)
    const styleBlock = html.slice(html.indexOf("<style>"), html.indexOf("</style>"))
    expect(styleBlock).not.toMatch(/rgba?\(/)
    expect(styleBlock).not.toMatch(/hsla?\(/)
    expect(styleBlock).not.toContain("transparent")
    const levels = [...html.matchAll(/<p class="level">([^<]*)<\/p>/g)].map(match => match[1])
    expect(levels).toEqual(["材料齐全", "材料齐全", "需教师判断"])
    const teacherCells = [...html.matchAll(/<td class="teacher-record">([\s\S]*?)<\/td>/g)].map(match => match[1])
    expect(teacherCells).toEqual([
      '<div class="handwrite"></div>',
      '<div class="handwrite"></div>',
      '<div class="handwrite"></div>',
    ])
    expect(html.split("√").length - 1).toBe(2)
    expect(html.split("×").length - 1).toBe(2)
    expect(prepared.filename).toBe("ClassQuest-模块2课时3阶段快照-苏桐-2026-11-18.html")
    expect(JSON.stringify(portfolio)).toBe(before)
    expect(before).not.toContain("data:image")
  })

  it("单版两格都标一次生成选定；第 1 关微调后标本课已微调", () => {
    const html = buildModule2Lesson3StageSnapshotHtml(completedLesson3(), "student", FRAMES, new Date(NOW))
    expect(html).toContain("一次生成选定")
    expect(html?.split("一次生成选定").length).toBe(3)
    const tweaked = must(setModule2Lesson3WorkingNarrative(completedLesson3(), {
      opening: "本课微调：发条小鸟停在铁栏边",
      development: "灰白小猫用爪子把小油瓶推到发条鸟脚边",
    }))
    const teacherHtml = buildModule2Lesson3StageSnapshotHtml(tweaked, "teacher", FRAMES, new Date(NOW))
    expect(teacherHtml).toContain("本课已微调")
    expect(teacherHtml).toContain("本课微调：发条小鸟停在铁栏边")
  })

  it("教师样例没有留下提示词时标制作提示词未留存", () => {
    const portfolio = completedLesson3()
    const opening = portfolio.imageVersions.find(item => item.id === "open-1")
    if (!opening) throw new Error("没有起格")
    opening.prompt = ""
    opening.promptConfirmedAt = null
    const html = buildModule2Lesson3StageSnapshotHtml(portfolio, "teacher", FRAMES, new Date(NOW))
    expect(html).toContain("制作提示词未留存")
  })

  it("缺图或解码失败时不返回学生 HTML", async () => {
    const portfolio = completedLesson3()
    const missing = await prepareModule2Lesson3StageSnapshot(
      "student",
      sessionFor(portfolio, { missing: [OPEN_ASSET] }),
      new Date(NOW),
    )
    expect(missing).toEqual({ ok: false, message: "选定的第 1 格起读不到，不能生成快照。" })
    const broken = await prepareModule2Lesson3StageSnapshot("student", sessionFor(portfolio, {
      encode: async () => { throw new Error("解码失败") },
    }), new Date(NOW))
    expect(broken).toEqual({ ok: false, message: "生效角色参考图无法打开，不能生成快照。" })
    const svg = await prepareModule2Lesson3StageSnapshot("student", sessionFor(portfolio, {
      encode: async () => ({ dataUrl: "data:image/svg+xml;base64,PHN2Zy8+", mime: "image/png" }),
    }), new Date(NOW))
    expect(svg.ok).toBe(false)
    expect(svg).not.toHaveProperty("html")
    expect(acceptModule2Lesson3PreviewDataUrl("data:image/svg+xml;base64,PHN2Zy8+")).toBeNull()
    expect(buildModule2Lesson3StageSnapshotHtml(portfolio, "student", {
      reference: JPEG,
      opening: null,
      development: JPEG,
    }, new Date(NOW))).toBeNull()
  })

  it("生成途中换了作品就取消", async () => {
    let current = completedLesson3()
    const switchedOnRead = await prepareModule2Lesson3StageSnapshot("student", {
      flush: async () => current,
      readCurrent: () => current,
      readAsset: async () => {
        current = { ...current, id: "switched" }
        return storedAsset(REF_ASSET)
      },
      encodePreview: async () => { throw new Error("不应编码") },
    }, new Date(NOW))
    expect(switchedOnRead).toEqual({ ok: false, message: "作品已经换过，这次快照已取消。" })

    current = completedLesson3()
    const switchedOnEncode = await prepareModule2Lesson3StageSnapshot("student", {
      flush: async () => current,
      readCurrent: () => current,
      readAsset: async assetId => storedAsset(assetId),
      encodePreview: async () => {
        current = { ...current, revision: current.revision + 1 }
        return JPEG
      },
    }, new Date(NOW))
    expect(switchedOnEncode).toEqual({ ok: false, message: "作品已经换过，这次快照已取消。" })
  })

  it("教师演示标明未计入学生成绩，身份留空，缺图写未选图", async () => {
    const named = createNewModule2Portfolio({
      clazz: "不该出现的班",
      studentName: "不该出现的学生",
      classSeatCode: "0000",
    }, NOW)
    const missing = await prepareModule2Lesson3StageSnapshot("teacher", sessionFor(named, {
      missing: [REF_ASSET, OPEN_ASSET, DEV_ASSET],
    }), new Date(NOW))
    expect(missing.ok).toBe(true)
    if (!missing.ok) return
    expect(missing.html).toContain("教师演示 · 未计入学生成绩")
    expect(missing.html).toContain("未选图")
    expect(missing.html).not.toContain("<img")
    expect(missing.html).not.toContain("不该出现的学生")
    expect(missing.html).not.toContain("不该出现的班")
    expect(missing.html).not.toContain("0000")
    expect(missing.html).not.toContain("合格")
    expect(missing.html).not.toContain("已完成")
    expect(missing.filename).toBe("ClassQuest-模块2课时3教师演示快照-2026-11-18.html")
    const levels = [...missing.html.matchAll(/<p class="level">([^<]*)<\/p>/g)].map(match => match[1])
    expect(levels).not.toContain("材料齐全")

    const demo = await prepareModule2Lesson3StageSnapshot("teacher", sessionFor(completedLesson3()), new Date(NOW))
    expect(demo.ok).toBe(true)
    if (!demo.ok) return
    expect(demo.html).toContain("教师演示 · 未计入学生成绩")
    expect(demo.html).not.toContain("苏桐")
    expect(demo.html).not.toContain("0418")
    expect(demo.html).toContain("阁楼里的发条鸟")
    expect(demo.html.split(`<img class="preview"`).length - 1).toBe(3)
    expect(demo.filename).toBe("ClassQuest-模块2课时3教师演示快照-2026-11-18.html")
  })

  it("预览长边 1024，小图不放大，透明图用 PNG", () => {
    expect(planModule2Lesson3SnapshotPreview(2000, 1000, false)).toEqual({
      width: 1024,
      height: 512,
      mime: "image/jpeg",
      quality: 0.85,
    })
    expect(planModule2Lesson3SnapshotPreview(100, 50, false)).toEqual({
      width: 100,
      height: 50,
      mime: "image/jpeg",
      quality: 0.85,
    })
    expect(planModule2Lesson3SnapshotPreview(100, 50, true)).toEqual({
      width: 100,
      height: 50,
      mime: "image/png",
      quality: undefined,
    })
  })

  it("文件名清洗非法字符，教师演示不借用学生姓名", () => {
    expect(buildModule2Lesson3StageSnapshotFilename("student", "王/芳", new Date(NOW))).toBe(
      "ClassQuest-模块2课时3阶段快照-王-芳-2026-11-18.html",
    )
    expect(buildModule2Lesson3StageSnapshotFilename("teacher", "王芳", new Date(NOW))).toBe(
      "ClassQuest-模块2课时3教师演示快照-2026-11-18.html",
    )
  })
})

describe("课时 3 阶段快照入口", () => {
  it("课卡只在课时 3 出现；未完成不可点，学生顶栏不出现", () => {
    expect(getModule2Lesson3CardSnapshotButton(3, { available: true, completed: false })).toEqual({
      visible: true,
      enabled: false,
      hint: "完成本课后可下载",
    })
    expect(getModule2Lesson3CardSnapshotButton(3, { available: true, completed: true })).toEqual({
      visible: true,
      enabled: true,
      hint: "",
    })
    expect(getModule2Lesson3CardSnapshotButton(2, { available: true, completed: true }).visible).toBe(false)
    expect(getModule2Lesson3CardSnapshotButton(3, { available: false, completed: true }).visible).toBe(false)
    expect(shouldShowModule2Lesson3StudentTopBarSnapshot()).toBe(false)
  })

  it("教师只在课时 3 页面看到当前课快照", () => {
    expect(shouldShowModule2Lesson3TeacherSnapshot("/module/2/lesson/3/step/4", true)).toBe(true)
    expect(shouldShowModule2Lesson3TeacherSnapshot("/module/2/lesson/3/step/1", true)).toBe(true)
    expect(shouldShowModule2Lesson3TeacherSnapshot("/module/2/lesson/3/step/4", false)).toBe(false)
    expect(shouldShowModule2Lesson3TeacherSnapshot("/module/2", true)).toBe(false)
    expect(shouldShowModule2Lesson3TeacherSnapshot("/module/2/lesson/2/step/4", true)).toBe(false)
  })

  it("三处入口挂上按钮，学生顶栏源码不放课时 3 阶段快照", () => {
    const step4 = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-3/steps/Step4CheckConnection.tsx", "utf8")
    expect(step4).toContain("Lesson3StageSnapshotButton")
    expect(step4).toContain("snapshotSlot")
    expect(step4).toContain('mode={isTeacherMode ? "teacher" : "student"}')
    expect(step4).toContain("gates.completed")

    const home = readFileSync("src/modules/module-2-ai-comic/pages/Module2HomePage.tsx", "utf8")
    expect(home).toContain("lesson.id === 3")
    expect(home).toContain("Lesson3StageSnapshotButton")
    expect(home).toContain("getModule2Lesson3CardSnapshotButton")

    const routes = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-3/routes.tsx", "utf8")
    expect(routes).toContain("shouldShowModule2Lesson3TeacherSnapshot")
    expect(routes).toContain('mode="teacher"')
    expect(routes).toContain("下载当前课阶段快照")

    const topBar = readFileSync("src/modules/module-2-ai-comic/features/global-actions/Module2GlobalActions.tsx", "utf8")
    expect(topBar).not.toContain("Lesson3StageSnapshotButton")

    const button = readFileSync("src/modules/module-2-ai-comic/features/global-actions/Lesson3StageSnapshotButton.tsx", "utf8")
    expect(button).toContain("下载本课阶段快照（交作业用）")
    expect(button).toContain("交作业用。阶段快照不能恢复进度。")
    expect(button).toContain("完成本课后可下载")
    expect(button).toContain("border-green-600")
    expect(button).toContain("flushPortfolio")
    expect(button).toContain("readLivePortfolio")
    expect(button).toContain("readReferenceAsset")
  })
})
