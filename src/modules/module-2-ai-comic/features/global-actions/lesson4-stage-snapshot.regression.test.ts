/**
 * 文件说明：课时 4 阶段快照与 v4 学习包往返回归测试。
 * 职责：锁定系统初看三档（Check 1 写了字也是需教师判断）、五张离线 data URL、教师记录留空、转义、无外链、单版免对比、转合附图来源、未完成或缺图拒绝学生导出，以及完成弹窗、首页课卡、教师顶栏三处入口。另用正式打包和读入函数验证完成态课时 4 导出后清空再导入，能恢复四格选图、轮次上下文、多版对比和 Check 1。
 * 更新触发：快照字段、离线预览、系统初看档位、教师记录展示、三个下载入口或 v4 学习包往返字段变化时，需要同步更新本文件。
 */

import { readFileSync } from "node:fs"
import { IDBFactory } from "fake-indexeddb"
import { describe, expect, it } from "vitest"
import {
  addModule2ImageVersion,
  buildModule2Lesson4ImageVersion,
  validateAndFreezeModule2Lesson4UploadInput,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import {
  computeModule2Lesson4Gates,
  getModule2Lesson4EffectiveSentences,
  pointerFromRoundSource,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  confirmModule2Lesson4Check1,
  confirmModule2Lesson4Context,
  confirmModule2Lesson4PanelDescription,
  confirmModule2Lesson4PanelReview,
  initializeModule2Lesson4,
  rememberModule2Lesson4GenerationRound,
  selectModule2Lesson4PanelVersion,
  setModule2Lesson4Check1Text,
  setModule2Lesson4SceneDescription,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import { getModule2Lesson3EffectiveNarrative } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  createNewModule2Portfolio,
  type Lesson4PanelSlot,
  type Module2Portfolio,
  type Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { CQPACK_VERSION } from "@/modules/module-2-ai-comic/features/learning-package/package-contract"
import { readCqpackArchive } from "@/modules/module-2-ai-comic/features/learning-package/package-read"
import { unzipCqpack } from "@/modules/module-2-ai-comic/features/learning-package/package-zip"
import { prepareModule2LearningPackage } from "@/modules/module-2-ai-comic/features/learning-package/prepare-learning-package"
import {
  MODULE2_LESSON4_SYSTEM_LEVELS,
  previewModule2Lesson4SystemLook,
} from "@/modules/module-2-ai-comic/features/global-actions/lesson4-system-preview"
import {
  acceptModule2Lesson4PreviewDataUrl,
  buildModule2Lesson4StageSnapshotFilename,
  buildModule2Lesson4StageSnapshotHtml,
  getModule2Lesson4CardSnapshotButton,
  planModule2Lesson4SnapshotPreview,
  prepareModule2Lesson4StageSnapshot,
  shouldShowModule2Lesson4StudentTopBarSnapshot,
  shouldShowModule2Lesson4TeacherSnapshot,
  type Module2Lesson4SnapshotFrames,
  type Module2Lesson4SnapshotImage,
  type Module2Lesson4SnapshotSession,
} from "@/modules/module-2-ai-comic/features/global-actions/lesson4-stage-snapshot"
import { createModule2DbProvider } from "@/modules/module-2-ai-comic/infra/persistence/indexeddb/connection"
import { Module2PortfolioRepository } from "@/modules/module-2-ai-comic/infra/persistence/repositories/portfolio.repository"

const NOW = "2026-12-03T08:00:00.000Z"
const FIXTURE = "/Users/percyli/PycharmProjects/AI-Class/build_Plan/module-2/Module2-Lesson4/.cursor/skills/build-classquest-module2-lesson4/assets/fixtures/lesson3-complete-v3.cqpack"
const JPEG: Module2Lesson4SnapshotImage = { dataUrl: "data:image/jpeg;base64,QQ==", mime: "image/jpeg" }
const FRAMES: Module2Lesson4SnapshotFrames = {
  reference: JPEG,
  opening: JPEG,
  development: JPEG,
  turn: JPEG,
  ending: JPEG,
}
const READABLE = {
  referenceImageReadable: true,
  openingImageReadable: true,
  developmentImageReadable: true,
  turnImageReadable: true,
  endingImageReadable: true,
}
const TURN_DESC = "油滴落进齿轮后，发条小鸟把右翅从枯叶里抽出来"
const ENDING_DESC = "清晨木窗打开，发条小鸟振翅飞向屋檐"
const CHECK1 = "四格里黄铜圆肚子一直在。转格抽出枯叶，合的一格飞出木窗，暂未发现角色对不上的地方。"

function must(result: { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }): Module2Portfolio {
  if (!result.ok) throw new Error(result.reason)
  return result.portfolio
}

async function loadFixture(): Promise<{ portfolio: Module2Portfolio; assets: Module2StoredAsset[] }> {
  const unpacked = await readCqpackArchive(readFileSync(FIXTURE), NOW)
  return { portfolio: unpacked.portfolio, assets: unpacked.assets }
}

function addPanel(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  id: string,
  prompt: string,
  mainAssetId: string,
): Module2Portfolio {
  const round = portfolio.lesson4?.panels[slot].pendingGenerationRound
  if (!round) throw new Error(`缺少 ${slot} 的出图轮次`)
  const frozen = validateAndFreezeModule2Lesson4UploadInput(portfolio, {
    slot,
    prompt,
    promptConfirmedAt: NOW,
    attachedSources: round.availableSources.map(pointerFromRoundSource),
    roundDecision: "keep-original-round",
  })
  if (!frozen.ok) throw new Error(frozen.message)
  const version = buildModule2Lesson4ImageVersion({
    id,
    slot,
    sourceSnapshotId: frozen.value.sourceSnapshotId,
    mainAssetId,
    originalAssetId: mainAssetId,
    prompt,
    promptConfirmedAt: NOW,
    createdAt: NOW,
    toolLabel: "测试工具",
    note: "",
    lesson4Context: frozen.value.lesson4Context,
  })
  return addModule2ImageVersion(frozen.portfolio, version).portfolio
}

async function completedLesson4(): Promise<{ portfolio: Module2Portfolio; assets: Module2StoredAsset[] }> {
  const loaded = await loadFixture()
  let portfolio = must(initializeModule2Lesson4(loaded.portfolio, NOW))
  portfolio = must(setModule2Lesson4SceneDescription(portfolio, "turn", TURN_DESC))
  portfolio = must(setModule2Lesson4SceneDescription(portfolio, "ending", ENDING_DESC))
  portfolio = must(confirmModule2Lesson4PanelDescription(portfolio, "turn", NOW))
  portfolio = must(confirmModule2Lesson4PanelDescription(portfolio, "ending", NOW))
  portfolio = must(confirmModule2Lesson4Context(portfolio, NOW))
  const openingAsset = portfolio.imageVersions.find(version => version.id === "open-1")?.mainAssetId
  const developmentAsset = portfolio.imageVersions.find(version => version.id === "dev-1")?.mainAssetId
  const referenceAsset = portfolio.imageVersions.find(version => version.id === "ref-bird-v1")?.mainAssetId
  if (!openingAsset || !developmentAsset || !referenceAsset) throw new Error("夹具缺少前三张图")
  portfolio = must(rememberModule2Lesson4GenerationRound(portfolio, "turn", NOW))
  portfolio = addPanel(portfolio, "turn", "turn-v1", "转的第一版提示词", openingAsset)
  portfolio = addPanel(portfolio, "turn", "turn-v2", "转的第二版提示词", developmentAsset)
  portfolio = must(selectModule2Lesson4PanelVersion(portfolio, "turn", "turn-v1"))
  portfolio = must(confirmModule2Lesson4PanelReview(portfolio, "turn", NOW))
  portfolio = must(rememberModule2Lesson4GenerationRound(portfolio, "ending", NOW))
  portfolio = addPanel(portfolio, "ending", "ending-v1", "合的唯一提示词", referenceAsset)
  portfolio = must(selectModule2Lesson4PanelVersion(portfolio, "ending", "ending-v1"))
  portfolio = must(confirmModule2Lesson4PanelReview(portfolio, "ending", NOW))
  portfolio = must(confirmModule2Lesson4Check1(portfolio, {
    text: CHECK1,
    turnChoice: {
      comparisonVersionId: "turn-v2",
      adjustmentSummary: "第二版把枯叶画丢了",
      choiceReason: "第一版枯叶还在，更贴分镜",
    },
  }, NOW))
  if (!computeModule2Lesson4Gates(portfolio).completed) throw new Error("课时 4 没有完成")
  return { portfolio, assets: loaded.assets }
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
    encode?: Module2Lesson4SnapshotSession["encodePreview"]
  } = {},
): Module2Lesson4SnapshotSession {
  const current: Module2Portfolio | null = portfolio
  return {
    flush: async () => current ?? portfolio,
    readCurrent: () => current,
    readAsset: async assetId => {
      if (options.missing?.includes(assetId)) return null
      return storedAsset(assetId)
    },
    encodePreview: options.encode ?? (async () => JPEG),
  }
}

describe("课时 4 系统初看", () => {
  it("没开始、描述没确认、Check 1 空白都是待补充；写了 Check 1 也只能是需教师判断", async () => {
    const empty = createNewModule2Portfolio(undefined, NOW)
    const blank = previewModule2Lesson4SystemLook(empty, READABLE)
    expect(blank.descriptions.level).toBe("待补充")
    expect(blank.practice.level).toBe("待补充")
    expect(blank.check1).toEqual({ level: "待补充", fact: "Check 1 综合说明还没写。" })

    const loaded = await loadFixture()
    const started = must(initializeModule2Lesson4(loaded.portfolio, NOW))
    const unconfirmed = previewModule2Lesson4SystemLook(started, READABLE)
    expect(unconfirmed.descriptions.level).toBe("待补充")
    expect(unconfirmed.descriptions.fact).toContain("还没确认")
    expect(unconfirmed.check1.level).toBe("待补充")

    const drafted = must(setModule2Lesson4Check1Text(started, "只写了一句还没保存完成。"))
    const look = previewModule2Lesson4SystemLook(drafted, READABLE)
    expect(look.check1.level).toBe("需教师判断")
    expect(look.check1.level).not.toBe("材料齐全")
    expect(look.descriptions.level).toBe("待补充")
    expect(MODULE2_LESSON4_SYSTEM_LEVELS).toEqual(["材料齐全", "待补充", "需教师判断"])
  })

  it("完成后前两项材料齐全，Check 1 仍是需教师判断", async () => {
    const { portfolio } = await completedLesson4()
    const look = previewModule2Lesson4SystemLook(portfolio, READABLE)
    expect(look.descriptions.level).toBe("材料齐全")
    expect(look.practice.level).toBe("材料齐全")
    expect(look.check1.level).toBe("需教师判断")
    expect(look.check1.fact).toContain("需要教师看过四格再判断")
  })
})

describe("课时 4 阶段快照 HTML", () => {
  it("学生未完成不能生成快照", async () => {
    const portfolio = createNewModule2Portfolio(undefined, NOW)
    const before = JSON.stringify(portfolio)
    const prepared = await prepareModule2Lesson4StageSnapshot("student", sessionFor(portfolio), new Date(NOW))
    expect(prepared.ok).toBe(false)
    if (!prepared.ok) expect(prepared.message).toBe("课时 4 还没有完成，不能下载阶段快照。")
    expect(prepared).not.toHaveProperty("html")
    expect(buildModule2Lesson4StageSnapshotHtml(portfolio, "student", FRAMES, new Date(NOW))).toBeNull()
    expect(JSON.stringify(portfolio)).toBe(before)
  })

  it("完成后嵌入五张图，转义注入，教师记录留空，合免对比，转写对比", async () => {
    const { portfolio } = await completedLesson4()
    const choice = portfolio.lesson4?.check1.versionChoiceReviews.turn
    if (!portfolio.lesson4 || !choice) throw new Error("档案不完整")
    portfolio.lesson4 = {
      ...portfolio.lesson4,
      check1: {
        ...portfolio.lesson4.check1,
        text: `${CHECK1}<img src=x onerror=alert(1)>`,
        versionChoiceReviews: {
          ...portfolio.lesson4.check1.versionChoiceReviews,
          turn: {
            ...choice,
            adjustmentSummary: `第二版<script>alert(1)</script>`,
          },
        },
      },
    }
    const before = JSON.stringify(portfolio)
    const prepared = await prepareModule2Lesson4StageSnapshot("student", sessionFor(portfolio), new Date(NOW))
    expect(prepared.ok).toBe(true)
    if (!prepared.ok) return
    const html = prepared.html
    expect(html).toContain("模块二 · 课时 4 阶段快照：画出转和合")
    expect(html).toContain("阶段快照不能恢复学习进度")
    expect(html).toContain("测试样例")
    expect(html).toContain("阁楼里的发条鸟")
    expect(html).toContain(TURN_DESC)
    expect(html).toContain(ENDING_DESC)
    expect(html).toContain(getModule2Lesson3EffectiveNarrative(portfolio).opening)
    expect(html).toContain(getModule2Lesson3EffectiveNarrative(portfolio).development)
    expect(html).toContain(getModule2Lesson4EffectiveSentences(portfolio).turn)
    expect(html).toContain(getModule2Lesson4EffectiveSentences(portfolio).ending)
    expect(html).toContain("转的第一版提示词")
    expect(html).toContain("合的唯一提示词")
    expect(html).toContain("实际附图：")
    expect(html).toContain("上传时已核对")
    expect(html).toContain("对比版本 v2，选定版本 v1")
    expect(html).toContain("第一版枯叶还在，更贴分镜")
    expect(html).toContain("这一格只有 1 版，免对比。")
    expect(html).not.toContain("附图未完整留存")
    expect(html).not.toContain("合图制作附图未完整留存")
    const images = [...html.matchAll(/<img class="preview"[^>]*src="([^"]*)"/g)].map(match => match[1])
    expect(images).toHaveLength(5)
    expect(images.every(src => src === JPEG.dataUrl)).toBe(true)
    expect(html).toContain("object-fit: contain")
    expect(html).toContain("break-inside: avoid")
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;")
    expect(html).toContain("第二版&lt;script&gt;alert(1)&lt;/script&gt;")
    expect(html).not.toContain("<script>")
    expect(html).not.toContain("<img src=x")
    expect(html).not.toContain("blob:")
    expect(html).not.toContain("http://")
    expect(html).not.toContain("https://")
    expect(html).not.toContain("已完成")
    expect(html).not.toContain("已通过")
    expect(html).not.toContain("合格")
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
    expect(prepared.filename).toBe("ClassQuest-模块2课时4阶段快照-测试样例-2026-12-03.html")
    expect(JSON.stringify(portfolio)).toBe(before)
    expect(before).not.toContain("data:image")
  })

  it("教师预置合图按已留存的制作备注说明附图，不写未完整留存", async () => {
    const { portfolio } = await completedLesson4()
    const ending = portfolio.imageVersions.find(version => version.id === "ending-v1")
    if (!ending || !portfolio.lesson4) throw new Error("没有合图")
    ending.lesson4Context = null
    ending.note = "2026-12-03 新画第4格合。制作附图已经留存：起 opening-clear.webp 和林禾参考 linhe-reference.webp。"
    portfolio.lesson4.versionPromptReviews[ending.id] = {
      status: "confirmed-existing",
      originalPromptSnapshot: ending.prompt,
      actualPromptText: ending.prompt,
      reviewedAt: NOW,
      note: "教师样例真实制作记录（制作输入：opening-clear.webp、linhe-reference.webp）",
    }
    const html = buildModule2Lesson4StageSnapshotHtml(portfolio, "teacher", FRAMES, new Date(NOW))
    expect(html).toContain("制作附图已经留存")
    expect(html).toContain("制作输入：opening-clear.webp、linhe-reference.webp")
    expect(html).not.toContain("附图未完整留存")
    expect(html).not.toContain("合图制作附图未完整留存")
  })

  it("缺图或解码失败时不返回学生 HTML", async () => {
    const { portfolio } = await completedLesson4()
    const developmentAsset = portfolio.imageVersions.find(version => version.id === "dev-1")?.mainAssetId
    if (!developmentAsset) throw new Error("没有承图资产")
    const missing = await prepareModule2Lesson4StageSnapshot(
      "student",
      sessionFor(portfolio, { missing: [developmentAsset] }),
      new Date(NOW),
    )
    expect(missing).toEqual({ ok: false, message: "选定的第 2 格承读不到，不能生成快照。" })
    const broken = await prepareModule2Lesson4StageSnapshot("student", sessionFor(portfolio, {
      encode: async () => { throw new Error("解码失败") },
    }), new Date(NOW))
    expect(broken).toEqual({ ok: false, message: "生效角色参考图无法打开，不能生成快照。" })
    const svg = await prepareModule2Lesson4StageSnapshot("student", sessionFor(portfolio, {
      encode: async () => ({ dataUrl: "data:image/svg+xml;base64,PHN2Zy8+", mime: "image/png" }),
    }), new Date(NOW))
    expect(svg.ok).toBe(false)
    expect(svg).not.toHaveProperty("html")
    expect(acceptModule2Lesson4PreviewDataUrl("data:image/svg+xml;base64,PHN2Zy8+")).toBeNull()
    expect(buildModule2Lesson4StageSnapshotHtml(portfolio, "student", {
      ...FRAMES,
      ending: null,
    }, new Date(NOW))).toBeNull()
  })

  it("生成途中换了作品就取消", async () => {
    let current = (await completedLesson4()).portfolio
    const switchedOnRead = await prepareModule2Lesson4StageSnapshot("student", {
      flush: async () => current,
      readCurrent: () => current,
      readAsset: async () => {
        current = { ...current, id: "switched" }
        return storedAsset("sha256:aa")
      },
      encodePreview: async () => { throw new Error("不应编码") },
    }, new Date(NOW))
    expect(switchedOnRead).toEqual({ ok: false, message: "作品已经换过，这次快照已取消。" })

    current = (await completedLesson4()).portfolio
    const switchedOnEncode = await prepareModule2Lesson4StageSnapshot("student", {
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
    const missing = await prepareModule2Lesson4StageSnapshot("teacher", sessionFor(named), new Date(NOW))
    expect(missing.ok).toBe(true)
    if (!missing.ok) return
    expect(missing.html).toContain("教师演示 · 未计入学生成绩")
    expect(missing.html).toContain("未选图")
    expect(missing.html).toContain("阶段快照不能恢复学习进度")
    expect(missing.html).not.toContain("<img")
    expect(missing.html).not.toContain("不该出现的学生")
    expect(missing.html).not.toContain("不该出现的班")
    expect(missing.html).not.toContain("0000")
    expect(missing.filename).toBe("ClassQuest-模块2课时4教师演示快照-2026-12-03.html")
    const levels = [...missing.html.matchAll(/<p class="level">([^<]*)<\/p>/g)].map(match => match[1])
    expect(levels).not.toContain("材料齐全")

    const { portfolio } = await completedLesson4()
    const demo = await prepareModule2Lesson4StageSnapshot("teacher", sessionFor(portfolio), new Date(NOW))
    expect(demo.ok).toBe(true)
    if (!demo.ok) return
    expect(demo.html).toContain("教师演示 · 未计入学生成绩")
    expect(demo.html).not.toContain("测试样例")
    expect(demo.html).not.toContain("0418")
  })

  it("长边压到 1024，小图不放大，透明用 PNG", () => {
    expect(planModule2Lesson4SnapshotPreview(2000, 1000, false)).toEqual({
      width: 1024,
      height: 512,
      mime: "image/jpeg",
      quality: 0.85,
    })
    expect(planModule2Lesson4SnapshotPreview(100, 50, false)).toEqual({
      width: 100,
      height: 50,
      mime: "image/jpeg",
      quality: 0.85,
    })
    expect(planModule2Lesson4SnapshotPreview(100, 50, true)).toEqual({
      width: 100,
      height: 50,
      mime: "image/png",
      quality: undefined,
    })
  })

  it("文件名清洗非法字符，教师演示不借用学生姓名", () => {
    expect(buildModule2Lesson4StageSnapshotFilename("student", "王/芳", new Date(NOW))).toBe(
      "ClassQuest-模块2课时4阶段快照-王-芳-2026-12-03.html",
    )
    expect(buildModule2Lesson4StageSnapshotFilename("teacher", "王芳", new Date(NOW))).toBe(
      "ClassQuest-模块2课时4教师演示快照-2026-12-03.html",
    )
  })
})

describe("课时 4 阶段快照入口", () => {
  it("首页课卡只在课时 4 完成后出现，学生顶栏不放", () => {
    expect(getModule2Lesson4CardSnapshotButton(4, { available: true, completed: false })).toEqual({
      visible: false,
      enabled: false,
      hint: "",
    })
    expect(getModule2Lesson4CardSnapshotButton(4, { available: true, completed: true })).toEqual({
      visible: true,
      enabled: true,
      hint: "",
    })
    expect(getModule2Lesson4CardSnapshotButton(3, { available: true, completed: true }).visible).toBe(false)
    expect(getModule2Lesson4CardSnapshotButton(4, { available: false, completed: true }).visible).toBe(false)
    expect(shouldShowModule2Lesson4StudentTopBarSnapshot()).toBe(false)
  })

  it("教师顶栏只在课时 4 讲解模式出现", () => {
    expect(shouldShowModule2Lesson4TeacherSnapshot("/module/2/lesson/4/step/4", true)).toBe(true)
    expect(shouldShowModule2Lesson4TeacherSnapshot("/module/2/lesson/4/step/1", true)).toBe(true)
    expect(shouldShowModule2Lesson4TeacherSnapshot("/module/2/lesson/4/step/4", false)).toBe(false)
    expect(shouldShowModule2Lesson4TeacherSnapshot("/module/2", true)).toBe(false)
    expect(shouldShowModule2Lesson4TeacherSnapshot("/module/2/lesson/3/step/4", true)).toBe(false)
  })

  it("三处入口挂上按钮，学生顶栏源码不放课时 4 阶段快照", () => {
    const step4 = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-4/steps/Step4ReadThrough.tsx", "utf8")
    const home = readFileSync("src/modules/module-2-ai-comic/pages/Module2HomePage.tsx", "utf8")
    const routes = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-4/routes.tsx", "utf8")
    const topBar = readFileSync("src/modules/module-2-ai-comic/features/global-actions/Module2GlobalActions.tsx", "utf8")
    const button = readFileSync("src/modules/module-2-ai-comic/features/global-actions/Lesson4StageSnapshotButton.tsx", "utf8")
    const complete = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-4/components/Lesson4CompletePanel.tsx", "utf8")
    expect(step4).toContain("Lesson4StageSnapshotButton")
    expect(complete).toContain("snapshotSlot")
    expect(home).toContain("Lesson4StageSnapshotButton")
    expect(home).toContain("getModule2Lesson4CardSnapshotButton")
    expect(routes).toContain("shouldShowModule2Lesson4TeacherSnapshot")
    expect(routes).toContain("下载当前课阶段快照")
    expect(topBar).not.toContain("Lesson4StageSnapshotButton")
    expect(button).toContain("下载本课阶段快照（交作业用）")
    expect(button).toContain("交作业用。阶段快照不能恢复进度。")
    expect(button).not.toContain("module2PortfolioRepository")
    expect(button).not.toContain("indexedDB")
  })
})

describe("A10 v4 学习包往返", () => {
  it("完成态导出后清空再导入，恢复四格、轮次上下文、多版对比和 Check 1", async () => {
    const { portfolio, assets } = await completedLesson4()
    expect(new Set(portfolio.assetIds)).toEqual(new Set(assets.map(asset => asset.assetId)))
    const factory = new IDBFactory()
    const repo = new Module2PortfolioRepository(createModule2DbProvider(factory))
    await repo.replaceAtomically(portfolio, assets)
    const active = await repo.getActivePortfolio()
    expect(active).not.toBeNull()
    const prepared = await prepareModule2LearningPackage({
      flush: async () => active!,
      readSnapshot: id => repo.readExportSnapshot(id),
      now: new Date(NOW),
    })
    expect(prepared.ok).toBe(true)
    if (!prepared.ok) return

    const manifestFile = unzipCqpack(prepared.bytes).find(file => file.path === "manifest.json")
    if (!manifestFile) throw new Error("学习包没有清单")
    const manifest = JSON.parse(new TextDecoder().decode(manifestFile.bytes)) as { version: number }
    expect(manifest.version).toBe(CQPACK_VERSION)
    expect(manifest.version).toBe(1)

    await repo.clearActivePortfolio()
    expect(await repo.getActivePortfolio()).toBeNull()

    const restored = await readCqpackArchive(prepared.bytes, NOW)
    await repo.replaceAtomically(restored.portfolio, restored.assets)
    const imported = await repo.getActivePortfolio()
    expect(imported).not.toBeNull()
    if (!imported?.lesson4) throw new Error("导入后没有课时 4")
    expect(imported.schemaVersion).toBe(4)
    expect(imported.selectedVersions.opening).toBe("open-1")
    expect(imported.selectedVersions.development).toBe("dev-1")
    expect(imported.selectedVersions.turn).toBe("turn-v1")
    expect(imported.selectedVersions.ending).toBe("ending-v1")
    const turn = imported.imageVersions.find(version => version.id === "turn-v1")
    const ending = imported.imageVersions.find(version => version.id === "ending-v1")
    expect(turn?.lesson4Context?.slot).toBe("turn")
    expect(turn?.lesson4Context?.roundId).toBe(imported.lesson4.panels.turn.pendingGenerationRound?.roundId)
    expect(turn?.lesson4Context?.availableSources.map(source => source.role)).toEqual([
      "character-reference",
      "opening",
      "development",
    ])
    expect(turn?.lesson4Context?.attachedSources.length).toBeGreaterThan(0)
    expect(ending?.lesson4Context?.slot).toBe("ending")
    expect(ending?.lesson4Context?.availableSources.map(source => source.role)).toEqual([
      "character-reference",
      "opening",
      "development",
      "turn",
    ])
    expect(imported.lesson4.check1.text).toBe(CHECK1)
    expect(imported.lesson4.check1.versionChoiceReviews.turn).toMatchObject({
      comparisonVersionId: "turn-v2",
      selectedVersionId: "turn-v1",
      adjustmentSummary: "第二版把枯叶画丢了",
      choiceReason: "第一版枯叶还在，更贴分镜",
    })
    expect(imported.lesson4.check1.versionChoiceReviews.ending).toBeNull()
    expect(imported.lesson4.check1.selectedPanels).toMatchObject({
      openingVersionId: "open-1",
      developmentVersionId: "dev-1",
      turnVersionId: "turn-v1",
      endingVersionId: "ending-v1",
    })
    expect(computeModule2Lesson4Gates(imported).completed).toBe(true)
  })
})
