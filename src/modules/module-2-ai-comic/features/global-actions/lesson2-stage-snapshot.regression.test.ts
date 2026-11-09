/**
 * 文件说明：课时 2 阶段快照回归测试。
 * 职责：锁定系统初看三档、学生未完成不能下载、完成后 HTML 含角色色卡转义提示词和嵌图、共同项确认后仍是需教师判断、教师记录留空，以及课卡和教师课时页入口。
 * 更新触发：快照字段、离线预览、系统初看档位、教师记录展示、转义或三个下载入口变化时，需要同步更新本文件。
 */

import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { addModule2ImageVersion, buildModule2Lesson2ImageVersion } from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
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
import { computeModule2Lesson2Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  createNewModule2Portfolio,
  type Module2Portfolio,
  type Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { previewModule2Lesson2SystemLook } from "@/modules/module-2-ai-comic/features/global-actions/lesson2-system-preview"
import {
  acceptModule2Lesson2PreviewDataUrl,
  buildModule2Lesson2StageSnapshotFilename,
  buildModule2Lesson2StageSnapshotHtml,
  getModule2Lesson2CardSnapshotButton,
  planModule2Lesson2SnapshotPreview,
  prepareModule2Lesson2StageSnapshot,
  shouldShowModule2Lesson2StudentTopBarSnapshot,
  shouldShowModule2Lesson2TeacherSnapshot,
  type Module2Lesson2SnapshotImage,
  type Module2Lesson2SnapshotSession,
} from "@/modules/module-2-ai-comic/features/global-actions/lesson2-stage-snapshot"

const NOW = "2026-10-27T08:00:00.000Z"
const LEGACY_PATH = ".cursor/skills/build-classquest-module2-lesson2/assets/legacy-v1-completed.json"
const ASSET_ID = `sha256:${"ab".repeat(32)}`
const JPEG: Module2Lesson2SnapshotImage = { dataUrl: "data:image/jpeg;base64,QQ==", mime: "image/jpeg" }
const PROMPT = `角色<script>alert(1)</script>&"`

function mustPortfolio(result: { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }): Module2Portfolio {
  if (!result.ok) throw new Error(result.reason)
  return result.portfolio
}

function startedLesson2(): Module2Portfolio {
  const raw = JSON.parse(readFileSync(LEGACY_PATH, "utf8")) as unknown
  const read = readModule2Portfolio(raw)
  if (!read.ok) throw new Error(read.errors.join("\n"))
  return mustPortfolio(initializeModule2Lesson2(read.value, NOW))
}

function readyAppearance(portfolio: Module2Portfolio): Module2Portfolio {
  const labeled = mustPortfolio(setModule2Lesson2CharacterLabel(portfolio, "小禾"))
  const traits = mustPortfolio(setModule2Lesson2CharacterTraits(labeled, ["深色短发", "蓝色外套", "浅色内搭"]))
  const character = mustPortfolio(confirmModule2Lesson2Character(traits, NOW))
  const colored = mustPortfolio(setModule2Lesson2Palette(character, [
    { hex: "#34495E", label: "深蓝灰" },
    { hex: "#F2E8D5", label: "米白" },
    { hex: "#D8A66A", label: "暖橙" },
  ]))
  const copied = mustPortfolio(markModule2Lesson2PalettePromptCopied(colored, NOW))
  return mustPortfolio(confirmModule2Lesson2Appearance(copied, NOW))
}

function completedLesson2(): Module2Portfolio {
  const portfolio = readyAppearance(startedLesson2())
  const lesson2 = portfolio.lesson2
  const sourceId = portfolio.sourceSnapshot?.id
  if (!lesson2 || !sourceId) throw new Error("还不能挂参考图")
  const version = buildModule2Lesson2ImageVersion({
    id: "ref-1",
    slot: "character-reference",
    sourceSnapshotId: sourceId,
    mainAssetId: ASSET_ID,
    originalAssetId: ASSET_ID,
    prompt: PROMPT,
    referenceAssetIds: [],
    createdAt: NOW,
    toolLabel: "",
    note: "",
    lesson2Context: {
      sourceSnapshotId: lesson2.context.sourceSnapshotId,
      storyboardSnapshot: { ...lesson2.context.storyboardSnapshot },
      settingsSnapshot: {
        characterLabel: "小禾",
        traits: ["深色短发", "蓝色外套", "浅色内搭"],
        visualWords: ["温暖", "简洁"],
        paletteHexes: ["#34495E", "#F2E8D5", "#D8A66A"],
        referenceStyleId: null,
        supportingNote: "",
      },
    },
  })
  const added = addModule2ImageVersion(portfolio, version).portfolio
  const selected = mustPortfolio(selectModule2Lesson2ReferenceVersion(added, version.id))
  const reviewed = mustPortfolio(confirmModule2Lesson2ReferenceReview(selected, {
    featuresVisible: true,
    noObviousConflict: true,
    reusableForLaterFrames: true,
    choiceReason: "特征清楚，后面四格可以接着用。",
  }, NOW))
  return mustPortfolio(confirmModule2Lesson2SharedSettings(reviewed, NOW))
}

function storedAsset(): Module2StoredAsset {
  const bytes = Uint8Array.from([1, 2, 3])
  return {
    assetId: ASSET_ID,
    blob: new Blob([bytes], { type: "image/png" }),
    mime: "image/png",
    byteLength: bytes.byteLength,
    width: 1,
    height: 1,
    sha256: "ab".repeat(32),
    createdAt: NOW,
  }
}

function sessionFor(
  portfolio: Module2Portfolio,
  options: {
    asset?: Module2StoredAsset | null
    encode?: Module2Lesson2SnapshotSession["encodePreview"]
  } = {},
): Module2Lesson2SnapshotSession {
  return {
    flush: async () => portfolio,
    readCurrent: () => portfolio,
    readAsset: async () => (options.asset === undefined ? storedAsset() : options.asset),
    encodePreview: async (blob) => options.encode ? options.encode(blob) : JPEG,
  }
}

describe("课时 2 系统初看", () => {
  it("材料齐全时，特征与配色是材料齐全，共同项即使确认仍是需教师判断", () => {
    const portfolio = completedLesson2()
    expect(computeModule2Lesson2Gates(portfolio).completed).toBe(true)
    const look = previewModule2Lesson2SystemLook(portfolio, { referenceImageReadable: true })
    expect(look.features).toEqual({
      level: "材料齐全",
      fact: "已有 3–5 个外观特征，实际提示词已保存，参考图可以打开，选图理由已填写。",
    })
    expect(look.shared.level).toBe("需教师判断")
    expect(look.shared.fact).toContain("已经确认不能说明已经分清哪些要保持、哪些可以变")
    expect(look.shared.fact).not.toContain("已经理解")
    expect(look.expression).toEqual({
      level: "材料齐全",
      fact: "已有 2–3 个视觉词、3–5 个规范颜色，选择理由已填写。",
    })
    expect(look.expression.fact).not.toContain("适合")
  })

  it("参考图打不开时，特征项是待补充", () => {
    const look = previewModule2Lesson2SystemLook(completedLesson2(), { referenceImageReadable: false })
    expect(look.features.level).toBe("待补充")
    expect(look.features.fact).toContain("参考图打不开")
  })

  it("撤掉确认后，共同项是待补充", () => {
    const portfolio = completedLesson2()
    portfolio.lesson2 = portfolio.lesson2
      ? { ...portfolio.lesson2, sharedConfirmation: null }
      : null
    const look = previewModule2Lesson2SystemLook(portfolio, { referenceImageReadable: true })
    expect(look.shared).toEqual({ level: "待补充", fact: "共同设定还没有确认。" })
  })

  it("理由清空后，配色项是待补充，不升成需教师判断", () => {
    const portfolio = completedLesson2()
    if (!portfolio.lesson2) throw new Error("没有课时 2")
    portfolio.lesson2 = {
      ...portfolio.lesson2,
      appearance: { ...portfolio.lesson2.appearance, reason: "  " },
    }
    const look = previewModule2Lesson2SystemLook(portfolio, { referenceImageReadable: true })
    expect(look.expression.level).toBe("待补充")
    expect(look.expression.fact).toContain("选择理由还没写")
  })
})

describe("课时 2 阶段快照 HTML", () => {
  it("学生未完成不能生成写着已完成的快照", async () => {
    const portfolio = createNewModule2Portfolio(undefined, NOW)
    const before = JSON.stringify(portfolio)
    const prepared = await prepareModule2Lesson2StageSnapshot("student", sessionFor(portfolio), new Date(NOW))
    expect(prepared.ok).toBe(false)
    if (!prepared.ok) {
      expect(prepared.message).toBe("课时 2 还没有完成，不能下载阶段快照。")
      expect(prepared.message).not.toContain("已完成")
    }
    expect(prepared).not.toHaveProperty("html")
    expect(JSON.stringify(prepared)).not.toContain("已完成")
    expect(buildModule2Lesson2StageSnapshotHtml(portfolio, "student", JPEG, new Date(NOW))).toBeNull()
    expect(JSON.stringify(portfolio)).toBe(before)
  })

  it("完成后含角色、色卡、转义后的提示词和嵌图，教师记录为空", async () => {
    const portfolio = completedLesson2()
    if (!portfolio.lesson2) throw new Error("没有课时 2")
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
    const before = JSON.stringify(portfolio)
    const prepared = await prepareModule2Lesson2StageSnapshot("student", sessionFor(portfolio), new Date(NOW))
    expect(prepared.ok).toBe(true)
    if (!prepared.ok) return
    const html = prepared.html
    expect(html).toContain("小禾")
    expect(html).toContain("深色短发")
    expect(html).toContain("style=\"background:#34495E\"")
    expect(html).toContain("style=\"background:#F2E8D5\"")
    expect(html).toContain("style=\"background:#D8A66A\"")
    expect(html).toContain("角色&lt;script&gt;alert(1)&lt;/script&gt;&amp;&quot;")
    expect(html).not.toContain("<script>alert(1)</script>")
    expect(html).toContain("data:image/jpeg;base64,QQ==")
    expect(html).toContain(`<img class="preview" alt="选定角色参考图" src="${JPEG.dataUrl}" />`)
    expect(html).not.toContain("已完成")
    expect(html).not.toContain("已通过")
    expect(html).not.toContain("★")
    expect(html).not.toContain("<svg")
    expect(html).not.toContain("http://")
    expect(html).not.toContain("https://")
    expect(html).not.toContain(".png")
    expect(html).not.toContain("guan-deng")
    expect(html).toContain("危险&lt;色&gt;")
    expect(html).toContain("red;}&lt;/style&gt;&lt;script&gt;")
    expect(html).not.toContain("</style><script>")
    const styles = [...html.matchAll(/style="([^"]*)"/g)].map(match => match[1])
    expect(styles.length).toBeGreaterThan(0)
    for (const style of styles) expect(style).toMatch(/^background:#[0-9A-F]{6}$/)
    const levels = [...html.matchAll(/<p class="level">([^<]*)<\/p>/g)].map(match => match[1])
    expect(levels).toEqual(["材料齐全", "需教师判断", "材料齐全"])
    const teacherCells = [...html.matchAll(/<td class="teacher-record">([\s\S]*?)<\/td>/g)].map(match => match[1])
    expect(teacherCells).toEqual([
      '<div class="handwrite"></div>',
      '<div class="handwrite"></div>',
      '<div class="handwrite"></div>',
    ])
    expect(html.split("√").length - 1).toBe(2)
    expect(html.split("×").length - 1).toBe(2)
    const footer = html.slice(html.lastIndexOf("<footer>"))
    expect(footer).toContain("本页未经教师评阅，没有成绩，也不给出分数或星级。")
    expect(footer).toContain("不能恢复")
    expect(JSON.stringify(portfolio)).toBe(before)
    expect(before).not.toContain("data:image")
    expect(prepared.filename).toBe("模块2_测试学生甲（虚构）_课时2_阶段快照_2026-10-27.html")
  })

  it("图缺失或解码失败时不返回 HTML", async () => {
    const portfolio = completedLesson2()
    const missing = await prepareModule2Lesson2StageSnapshot("student", sessionFor(portfolio, { asset: null }), new Date(NOW))
    expect(missing).toEqual({ ok: false, message: "选定参考图读不到，不能生成快照。" })
    const broken = await prepareModule2Lesson2StageSnapshot("student", sessionFor(portfolio, {
      encode: async () => { throw new Error("解码失败") },
    }), new Date(NOW))
    expect(broken).toEqual({ ok: false, message: "选定参考图无法打开，不能生成快照。" })
    const svg = await prepareModule2Lesson2StageSnapshot("student", sessionFor(portfolio, {
      encode: async () => ({ dataUrl: "data:image/svg+xml;base64,PHN2Zy8+", mime: "image/png" }),
    }), new Date(NOW))
    expect(svg.ok).toBe(false)
    expect(svg).not.toHaveProperty("html")
    expect(acceptModule2Lesson2PreviewDataUrl("data:image/svg+xml;base64,PHN2Zy8+")).toBeNull()
  })

  it("生成途中换了作品就取消", async () => {
    const portfolio = completedLesson2()
    let current = portfolio
    const switchedOnRead = await prepareModule2Lesson2StageSnapshot("student", {
      flush: async () => current,
      readCurrent: () => current,
      readAsset: async () => {
        current = { ...current, id: "switched" }
        return storedAsset()
      },
      encodePreview: async () => { throw new Error("不应编码") },
    }, new Date(NOW))
    expect(switchedOnRead).toEqual({ ok: false, message: "作品已经换过，这次快照已取消。" })

    current = completedLesson2()
    const switchedOnEncode = await prepareModule2Lesson2StageSnapshot("student", {
      flush: async () => current,
      readCurrent: () => current,
      readAsset: async () => storedAsset(),
      encodePreview: async () => {
        current = { ...current, revision: current.revision + 1 }
        return JPEG
      },
    }, new Date(NOW))
    expect(switchedOnEncode).toEqual({ ok: false, message: "作品已经换过，这次快照已取消。" })
  })

  it("教师演示标明未完成，缺图不说成达标，有图则标示例", async () => {
    const empty = createNewModule2Portfolio({ clazz: "", studentName: "", classSeatCode: "" }, NOW)
    const missing = await prepareModule2Lesson2StageSnapshot("teacher", sessionFor(empty, { asset: null }), new Date(NOW))
    expect(missing.ok).toBe(true)
    if (!missing.ok) return
    expect(missing.html).toContain("教师演示 · 未完成")
    expect(missing.html).toContain("未完成")
    expect(missing.html).toContain("未填写")
    expect(missing.html).toContain("不能把它说成已经达标")
    expect(missing.html).not.toContain("<img")
    expect(missing.html).not.toContain("已完成")
    expect(missing.html).not.toContain("测试学生")
    expect(missing.filename).toBe("模块2_教师演示_课时2_阶段快照_2026-10-27.html")
    const levels = [...missing.html.matchAll(/<p class="level">([^<]*)<\/p>/g)].map(match => match[1])
    expect(levels).not.toContain("材料齐全")

    const demo = await prepareModule2Lesson2StageSnapshot("teacher", sessionFor(completedLesson2()), new Date(NOW))
    expect(demo.ok).toBe(true)
    if (!demo.ok) return
    expect(demo.html).toContain("教师演示 · 未完成")
    expect(demo.html).toContain("示例")
    expect(demo.html).toContain(JPEG.dataUrl)
    expect(demo.html).toContain("需教师判断")
    expect(demo.filename).toContain("教师演示")
  })

  it("预览长边 1024，小图不放大，透明图用 PNG", () => {
    expect(planModule2Lesson2SnapshotPreview(2000, 1000, false)).toEqual({
      width: 1024,
      height: 512,
      mime: "image/jpeg",
      quality: 0.85,
    })
    expect(planModule2Lesson2SnapshotPreview(100, 50, false)).toEqual({
      width: 100,
      height: 50,
      mime: "image/jpeg",
      quality: 0.85,
    })
    expect(planModule2Lesson2SnapshotPreview(100, 50, true)).toEqual({
      width: 100,
      height: 50,
      mime: "image/png",
      quality: undefined,
    })
  })

  it("文件名在教师演示时不借用学生姓名", () => {
    expect(buildModule2Lesson2StageSnapshotFilename("student", "王/芳", new Date(NOW))).toBe(
      "模块2_王-芳_课时2_阶段快照_2026-10-27.html",
    )
    expect(buildModule2Lesson2StageSnapshotFilename("teacher", "王芳", new Date(NOW))).toBe(
      "模块2_教师演示_课时2_阶段快照_2026-10-27.html",
    )
  })
})

describe("课时 2 阶段快照入口", () => {
  it("课卡在课时 2 出现；未完成不可点，学生顶栏不出现", () => {
    expect(getModule2Lesson2CardSnapshotButton(2, { available: true, completed: false })).toEqual({
      visible: true,
      enabled: false,
      hint: "完成本课后可下载",
    })
    expect(getModule2Lesson2CardSnapshotButton(2, { available: true, completed: true })).toEqual({
      visible: true,
      enabled: true,
      hint: "",
    })
    expect(getModule2Lesson2CardSnapshotButton(1, { available: true, completed: true }).visible).toBe(false)
    expect(getModule2Lesson2CardSnapshotButton(2, { available: false, completed: true }).visible).toBe(false)
    expect(shouldShowModule2Lesson2StudentTopBarSnapshot()).toBe(false)
  })

  it("教师只在课时 2 页面看到当前课快照", () => {
    expect(shouldShowModule2Lesson2TeacherSnapshot("/module/2/lesson/2/step/4", true)).toBe(true)
    expect(shouldShowModule2Lesson2TeacherSnapshot("/module/2/lesson/2/step/1", true)).toBe(true)
    expect(shouldShowModule2Lesson2TeacherSnapshot("/module/2/lesson/2/step/4", false)).toBe(false)
    expect(shouldShowModule2Lesson2TeacherSnapshot("/module/2", true)).toBe(false)
    expect(shouldShowModule2Lesson2TeacherSnapshot("/module/2/lesson/1/step/4", true)).toBe(false)
  })

  it("学生顶栏源码不放课时 2 阶段快照按钮", () => {
    const sources = import.meta.glob("./Module2GlobalActions.tsx", { query: "?raw", import: "default", eager: true }) as Record<string, string>
    expect(sources["./Module2GlobalActions.tsx"]).not.toContain("Lesson2StageSnapshotButton")
    expect(sources["./Module2GlobalActions.tsx"]).not.toContain("阶段快照")
  })

  it("课卡按钮文案标明交作业，并说明不能恢复进度", () => {
    const sources = import.meta.glob("./Lesson2StageSnapshotButton.tsx", { query: "?raw", import: "default", eager: true }) as Record<string, string>
    const code = sources["./Lesson2StageSnapshotButton.tsx"]
    expect(code).toContain("下载本课阶段快照（交作业用）")
    expect(code).toContain("交作业用。阶段快照不能恢复进度。")
    expect(code).toContain("完成本课后可下载")
    expect(code).toContain("border-green-600")
  })
})
