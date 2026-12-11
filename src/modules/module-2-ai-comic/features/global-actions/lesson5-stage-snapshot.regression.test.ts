/**
 * 文件说明：课时 5 阶段快照、系统初看和学习包往返回归测试。
 * 职责：锁定系统初看只有三档、Check 1 和连读写了字也是需教师判断、离线 HTML 转义且不编造缺项、三个下载入口、课时 5 换图后课时 3/4 快照仍用初版四格且不写回 selectedVersions，以及真实打包器导出、清空、再导入后进度、图片、文字、选版和轮次都还在。
 * 更新触发：快照字段、系统初看档位、三个下载入口、旧课历史投影或学习包预览字段变化时，需要同步更新本文件。
 */

import { readFileSync } from "node:fs"
import { IDBFactory } from "fake-indexeddb"
import { describe, expect, it } from "vitest"
import {
  addModule2ImageVersion,
  buildModule2Lesson4ImageVersion,
  buildModule2Lesson5ImageVersion,
  validateAndFreezeModule2Lesson4UploadInput,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import { computeModule2Lesson4Gates, pointerFromRoundSource } from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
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
import {
  computeModule2Lesson5Completed,
  listCountedLesson5Rounds,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import {
  commitModule2Lesson5Attempt,
  confirmModule2Lesson5ReadThrough,
  initializeModule2Lesson5,
  rememberModule2Lesson5Step,
  setModule2Lesson5ActiveDraft,
  setModule2Lesson5ReadThroughText,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-update"
import {
  createNewModule2Portfolio,
  type Lesson4PanelSlot,
  type Lesson5PanelSlot,
  type Module2Portfolio,
  type Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { MODULE2_DB_NAME } from "@/modules/module-2-ai-comic/infra/persistence/indexeddb/connection"
import { createModule2DbProvider } from "@/modules/module-2-ai-comic/infra/persistence/indexeddb/connection"
import { Module2PortfolioRepository } from "@/modules/module-2-ai-comic/infra/persistence/repositories/portfolio.repository"
import { CQPACK_VERSION, describeLearningPackage } from "@/modules/module-2-ai-comic/features/learning-package/package-contract"
import { readCqpackArchive } from "@/modules/module-2-ai-comic/features/learning-package/package-read"
import { unzipCqpack } from "@/modules/module-2-ai-comic/features/learning-package/package-zip"
import { prepareModule2LearningPackage } from "@/modules/module-2-ai-comic/features/learning-package/prepare-learning-package"
import { prepareModule2Lesson3StageSnapshot } from "@/modules/module-2-ai-comic/features/global-actions/lesson3-stage-snapshot"
import {
  prepareModule2Lesson4StageSnapshot,
  type Module2Lesson4SnapshotImage,
  type Module2Lesson4SnapshotSession,
} from "@/modules/module-2-ai-comic/features/global-actions/lesson4-stage-snapshot"
import {
  MODULE2_LESSON5_SYSTEM_LEVELS,
  previewModule2Lesson5SystemLook,
} from "@/modules/module-2-ai-comic/features/global-actions/lesson5-system-preview"
import {
  buildModule2Lesson5StageSnapshotFilename,
  getModule2Lesson5CardSnapshotButton,
  prepareModule2Lesson5StageSnapshot,
  shouldShowModule2Lesson5StudentTopBarSnapshot,
  shouldShowModule2Lesson5TeacherSnapshot,
  type Module2Lesson5SnapshotSession,
} from "@/modules/module-2-ai-comic/features/global-actions/lesson5-stage-snapshot"

const NOW = "2026-12-11T08:00:00.000Z"
const LATER = "2026-12-11T08:40:00.000Z"
const FIXTURE = "/Users/percyli/PycharmProjects/AI-Class/build_Plan/module-2/Module2-Lesson4/.cursor/skills/build-classquest-module2-lesson4/assets/fixtures/lesson3-complete-v3.cqpack"
const TURN_DESC = "油滴落进齿轮后，发条小鸟把右翅从枯叶里抽出来"
const ENDING_DESC = "清晨木窗打开，发条小鸟振翅飞向屋檐"
const CHECK1 = "四格里黄铜圆肚子一直在。转格抽出枯叶，合的一格飞出木窗，暂未发现角色对不上的地方。"
const PROBLEM = `窗边的灯看不出已经关了 <script>alert("x")</script>`
const READ_THROUGH = "连起来读，灯暗了才看得出夜里已经安静。"

const ROUND = {
  problem: PROBLEM,
  changedConditions: "只把窗边的光收窄，人物位置不动",
  evidence: "新画面里枕头旁边的灯是暗的",
  choiceReason: "这样才看得出夜里已经安静下来",
}

function must<T extends { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }>(result: T): Module2Portfolio {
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

function addLesson5Version(
  portfolio: Module2Portfolio,
  slot: Lesson5PanelSlot,
  id: string,
  mainAssetId: string,
  beforeVersionId: string,
): Module2Portfolio {
  const sourceId = portfolio.sourceSnapshot?.id
  if (!sourceId) throw new Error("缺少当前故事")
  const version = buildModule2Lesson5ImageVersion({
    id,
    slot,
    sourceSnapshotId: sourceId,
    mainAssetId,
    originalAssetId: mainAssetId,
    prompt: `${id} 的实际提示词`,
    promptConfirmedAt: NOW,
    createdAt: NOW,
    toolLabel: "测试工具",
    note: "",
    lesson5Context: {
      sourceSnapshotId: sourceId,
      slot,
      beforeVersionId,
      roundBasisVersionId: beforeVersionId,
      problem: ROUND.problem,
      changedConditions: ROUND.changedConditions,
      keepNote: "保留人物位置",
      attachedAssetIds: [],
      noReferenceAttached: true,
      roundId: `round-${id}`,
      operationId: `op-${id}`,
      confirmedAt: NOW,
    },
  })
  return addModule2ImageVersion(portfolio, version).portfolio
}

function dataUrl(assetId: string): string {
  return `data:image/jpeg;base64,${btoa(assetId)}`
}

function sessionFor(portfolio: Module2Portfolio, missing: string[] = []): Module2Lesson4SnapshotSession & Module2Lesson5SnapshotSession {
  return {
    flush: async () => portfolio,
    readCurrent: () => portfolio,
    readAsset: async assetId => {
      if (missing.includes(assetId)) return null
      const bytes = new TextEncoder().encode(assetId)
      return {
        assetId,
        blob: new Blob([bytes], { type: "image/png" }),
        mime: "image/png",
        byteLength: bytes.byteLength,
        width: 1,
        height: 1,
        sha256: "a".repeat(64),
        createdAt: NOW,
      }
    },
    encodePreview: async blob => {
      const id = await blob.text()
      const image: Module2Lesson4SnapshotImage = { dataUrl: dataUrl(id), mime: "image/jpeg" }
      return image
    },
  }
}

function sectionAfter(html: string, heading: string): string {
  const start = html.indexOf(heading)
  if (start < 0) throw new Error(`找不到${heading}`)
  const next = html.indexOf("<h2>", start + heading.length)
  return html.slice(start, next < 0 ? html.length : next)
}

async function startedLesson5(): Promise<{
  portfolio: Module2Portfolio
  assets: Module2StoredAsset[]
  openingAsset: string
  developmentAsset: string
  referenceAsset: string
  initialTurn: string
  initialOpening: string
}> {
  const loaded = await completedLesson4()
  const portfolio = must(initializeModule2Lesson5(loaded.portfolio, NOW))
  const openingAsset = portfolio.imageVersions.find(version => version.id === "open-1")?.mainAssetId
  const developmentAsset = portfolio.imageVersions.find(version => version.id === "dev-1")?.mainAssetId
  const referenceAsset = portfolio.imageVersions.find(version => version.id === "ref-bird-v1")?.mainAssetId
  const initialTurn = portfolio.selectedVersions.turn
  const initialOpening = portfolio.selectedVersions.opening
  if (!openingAsset || !developmentAsset || !referenceAsset || !initialTurn || !initialOpening) {
    throw new Error("缺少初版四格")
  }
  return { portfolio, assets: loaded.assets, openingAsset, developmentAsset, referenceAsset, initialTurn, initialOpening }
}

async function oneRoundLesson5() {
  const started = await startedLesson5()
  let portfolio = addLesson5Version(started.portfolio, "turn", "turn-new", started.developmentAsset, started.initialTurn)
  portfolio = must(setModule2Lesson5ActiveDraft(portfolio, { slot: "turn" }, NOW))
  portfolio = must(commitModule2Lesson5Attempt(portfolio, {
    afterVersionId: "turn-new",
    choice: "adopt-attempt",
    ...ROUND,
  }, NOW))
  portfolio = rememberModule2Lesson5Step(portfolio, 4)
  return { ...started, portfolio }
}

async function completedLesson5() {
  const once = await oneRoundLesson5()
  let portfolio = addLesson5Version(once.portfolio, "opening", "open-new", once.referenceAsset, once.initialOpening)
  portfolio = must(setModule2Lesson5ActiveDraft(portfolio, {
    slot: "opening",
    problem: "起格的门口看不出人已经走进来",
    changedConditions: "只把门缝里的光留出一条",
    evidence: "门缝比刚才窄，人已经在门内",
    choiceReason: "这样才接得上后面的转",
  }, NOW))
  portfolio = must(commitModule2Lesson5Attempt(portfolio, {
    afterVersionId: "open-new",
    choice: "adopt-attempt",
    problem: "起格的门口看不出人已经走进来",
    changedConditions: "只把门缝里的光留出一条",
    evidence: "门缝比刚才窄，人已经在门内",
    choiceReason: "这样才接得上后面的转",
  }, NOW))
  portfolio = must(setModule2Lesson5ReadThroughText(portfolio, READ_THROUGH, NOW))
  portfolio = rememberModule2Lesson5Step(portfolio, 5)
  portfolio = must(confirmModule2Lesson5ReadThrough(portfolio, LATER))
  portfolio = must(setModule2Lesson5ActiveDraft(portfolio, {
    slot: "ending",
    actualPromptStatus: "unknown",
    actualPromptText: null,
  }, LATER))
  return { ...once, portfolio }
}

describe("课时 5 系统初看", () => {
  it("档位只有三档；Check 1 和读图问题只要写了字就是需教师判断", async () => {
    expect(MODULE2_LESSON5_SYSTEM_LEVELS).toEqual(["材料齐全", "待补充", "需教师判断"])
    const empty = previewModule2Lesson5SystemLook(createNewModule2Portfolio(undefined, NOW))
    expect(empty.problem.level).toBe("待补充")
    expect(empty.practice.level).toBe("待补充")
    expect(empty.judgment.level).toBe("待补充")
    expect(empty.check1).toEqual({ level: "待补充", fact: "Check 1 综合说明还没写。" })

    const loaded = await loadFixture()
    const drafted = must(setModule2Lesson4Check1Text(must(initializeModule2Lesson4(loaded.portfolio, NOW)), "好"))
    const check = previewModule2Lesson5SystemLook(drafted)
    expect(check.check1.level).toBe("需教师判断")
    expect(check.check1.level).not.toBe("材料齐全")

    const started = await startedLesson5()
    const vague = must(setModule2Lesson5ActiveDraft(started.portfolio, { slot: "turn", problem: "好看" }, NOW))
    const look = previewModule2Lesson5SystemLook(vague)
    expect(look.problem.level).toBe("需教师判断")
    expect(look.problem.level).not.toBe("材料齐全")
    expect(look.practice.level).toBe("待补充")
    expect(look.practice.fact).not.toMatch(/上传了/)
    expect(look.judgment.level).toBe("待补充")
    expect(look.check1.level).toBe("需教师判断")
  })

  it("两轮材料和连读写完后，实践是材料齐全，文字仍交教师判断", async () => {
    const { portfolio } = await completedLesson5()
    const look = previewModule2Lesson5SystemLook(portfolio, { roundImagesReadable: true })
    expect(look.practice.level).toBe("材料齐全")
    expect(look.problem.level).toBe("需教师判断")
    expect(look.judgment.level).toBe("需教师判断")
    expect(look.check1.level).toBe("需教师判断")
    expect(describeLearningPackage(portfolio)).toMatchObject({
      lesson5Started: true,
      lesson5Completed: true,
      lesson5Label: "已完成",
      lesson5VerifiedRounds: "2/2",
    })
  })
})

describe("课时 5 离线阶段快照", () => {
  it("学生没完成、缺图或保存失败时不发出快照", async () => {
    const started = await startedLesson5()
    const before = JSON.stringify(started.portfolio.selectedVersions)
    const blocked = await prepareModule2Lesson5StageSnapshot("student", sessionFor(started.portfolio), new Date(NOW))
    expect(blocked.ok).toBe(false)
    if (blocked.ok) return
    expect(blocked.message).toContain("还没有完成")
    expect(started.portfolio.selectedVersions).toEqual(JSON.parse(before))

    const done = await completedLesson5()
    const turnAsset = done.portfolio.imageVersions.find(version => version.id === "turn-new")?.mainAssetId
    if (!turnAsset) throw new Error("缺少新转")
    const missing = await prepareModule2Lesson5StageSnapshot("student", sessionFor(done.portfolio, [turnAsset]), new Date(NOW))
    expect(missing.ok).toBe(false)
    expect(done.portfolio.selectedVersions.turn).toBe("turn-new")

    const failedSave = await prepareModule2Lesson5StageSnapshot("student", {
      ...sessionFor(done.portfolio),
      flush: async () => { throw new Error("保存失败") },
    }, new Date(NOW))
    expect(failedSave).toEqual({ ok: false, message: "保存还没有完成，这次快照已取消。" })
  })

  it("完成后的快照离线嵌图，转义特殊字符，缺的材料标待补充，不打分", async () => {
    const done = await completedLesson5()
    const prepared = await prepareModule2Lesson5StageSnapshot("student", sessionFor(done.portfolio), new Date(NOW))
    expect(prepared.ok).toBe(true)
    if (!prepared.ok) return
    expect(prepared.filename).toBe("ClassQuest-模块2课时5阶段快照-测试样例-2026-12-11.html")
    const html = prepared.html
    expect(html).toContain("选出的问题")
    expect(html).toContain("这一轮怎么改")
    expect(html).toContain("比较后选了哪一版")
    expect(html).toContain("这次尝试")
    expect(html).toContain("放回四格后的连读")
    expect(html).toContain(READ_THROUGH)
    expect(html).toContain("&lt;script&gt;")
    expect(html).not.toContain("<script")
    expect(html).not.toMatch(/https?:\/\//)
    expect(html).not.toContain("blob:")
    expect(html).not.toContain(".cursor/")
    expect(html).not.toContain("build_Plan/")
    expect(html).not.toContain("lesson5-comparisons")
    expect(html).not.toContain("已通过")
    expect(html).not.toContain("得分")
    expect(html).not.toContain("★")
    expect(html).toContain("教师记录（√ / ×）")
    expect(html).toContain("需教师判断")
    expect(html).toContain("材料齐全")
    expect(html).toContain(CHECK1)
    const initial = sectionAfter(html, "放回四格前：课时四初版")
    const current = sectionAfter(html, "放回四格后：现在的四格")
    expect(initial).toContain(dataUrl(done.openingAsset))
    expect(current).toContain(dataUrl(done.developmentAsset))
    expect(current).toContain("这一格在课时 5 换过")
    expect(done.portfolio.selectedVersions.turn).toBe("turn-new")
    expect(done.portfolio.selectedVersions.opening).toBe("open-new")
  })

  it("教师演示可以带着缺项下载，并标明教学演示", async () => {
    const prepared = await prepareModule2Lesson5StageSnapshot(
      "teacher",
      sessionFor(createNewModule2Portfolio(undefined, NOW)),
      new Date(NOW),
    )
    expect(prepared.ok).toBe(true)
    if (!prepared.ok) return
    expect(prepared.html).toContain("教学演示 · 未计入学生成绩")
    expect(prepared.html).toContain("待补充")
    const partial = await oneRoundLesson5()
    const partialSnapshot = await prepareModule2Lesson5StageSnapshot("teacher", sessionFor(partial.portfolio), new Date(NOW))
    expect(partialSnapshot.ok).toBe(true)
    if (!partialSnapshot.ok) return
    expect(partialSnapshot.html).toContain("第 2 轮")
    expect(partialSnapshot.html).toContain("待补充")
    expect(prepared.filename).toBe("ClassQuest-模块2课时5教师演示快照-2026-12-11.html")
    expect(buildModule2Lesson5StageSnapshotFilename("student", "王/芳", new Date(NOW))).toBe(
      "ClassQuest-模块2课时5阶段快照-王-芳-2026-12-11.html",
    )
  })
})

describe("课时 3、4 的旧快照仍停在初版", () => {
  it("课时 5 换过转和起之后，Check 1 快照仍用初版图，也不写回根上的选图", async () => {
    const done = await completedLesson5()
    const selected = { ...done.portfolio.selectedVersions }
    const lesson4 = await prepareModule2Lesson4StageSnapshot("student", sessionFor(done.portfolio), new Date(NOW))
    expect(lesson4.ok).toBe(true)
    if (!lesson4.ok) return
    const turnCard = lesson4.html.split("<article").find(part => part.includes("第 3 格 · 转"))
    if (!turnCard) throw new Error("课时 4 快照没有转")
    expect(turnCard).toContain(dataUrl(done.openingAsset))
    expect(turnCard).not.toContain(dataUrl(done.developmentAsset))
    expect(turnCard).toContain("转的第一版提示词")
    expect(turnCard).not.toContain("turn-new 的实际提示词")
    expect(lesson4.html).toContain(CHECK1)
    expect(lesson4.html).toContain("需教师判断")

    const lesson3 = await prepareModule2Lesson3StageSnapshot("student", sessionFor(done.portfolio), new Date(NOW))
    expect(lesson3.ok).toBe(true)
    if (!lesson3.ok) return
    const openingCard = lesson3.html.split("<article").find(part => part.includes("第 1 格 · 起"))
    if (!openingCard) throw new Error("课时 3 快照没有起")
    expect(openingCard).toContain(dataUrl(done.openingAsset))
    expect(openingCard).not.toContain(dataUrl(done.referenceAsset))
    expect(openingCard).not.toContain("open-new 的实际提示词")
    expect(done.portfolio.selectedVersions).toEqual(selected)
  })
})

describe("课时 5 快照入口", () => {
  it("只在完成弹窗、完成后的首页课卡和教师顶栏出现", () => {
    expect(getModule2Lesson5CardSnapshotButton(5, { available: true, completed: false })).toEqual({
      visible: false,
      enabled: false,
      hint: "",
    })
    expect(getModule2Lesson5CardSnapshotButton(5, { available: true, completed: true }).visible).toBe(true)
    expect(getModule2Lesson5CardSnapshotButton(4, { available: true, completed: true }).visible).toBe(false)
    expect(shouldShowModule2Lesson5StudentTopBarSnapshot()).toBe(false)
    expect(shouldShowModule2Lesson5TeacherSnapshot("/module/2/lesson/5/step/1", true)).toBe(true)
    expect(shouldShowModule2Lesson5TeacherSnapshot("/module/2/lesson/5/step/5", false)).toBe(false)
    expect(shouldShowModule2Lesson5TeacherSnapshot("/module/2/lesson/4/step/4", true)).toBe(false)

    const home = readFileSync("src/modules/module-2-ai-comic/pages/Module2HomePage.tsx", "utf8")
    const complete = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-5/components/Lesson5CompletePanel.tsx", "utf8")
    const routes = readFileSync("src/modules/module-2-ai-comic/lessons/lesson-5/routes.tsx", "utf8")
    const actions = readFileSync("src/modules/module-2-ai-comic/features/global-actions/Module2GlobalActions.tsx", "utf8")
    const button = readFileSync("src/modules/module-2-ai-comic/features/global-actions/Lesson5StageSnapshotButton.tsx", "utf8")
    for (const step of [1, 2, 3, 4, 5]) {
      const source = readFileSync(`src/modules/module-2-ai-comic/lessons/lesson-5/steps/Step${step === 1 ? "1SelectProblem" : step === 2 ? "2AdjustConditions" : step === 3 ? "3BringImage" : step === 4 ? "4CompareVersions" : "5ReadThrough"}.tsx`, "utf8")
      expect(source).not.toContain("Lesson5StageSnapshot")
    }
    expect(complete).toContain("Lesson5StageSnapshotButton")
    expect(home).toContain("Lesson5StageSnapshotButton")
    expect(home).toContain("getModule2Lesson5CardSnapshotButton")
    expect(routes).toContain("下载当前课阶段快照")
    expect(actions).not.toContain("Lesson5StageSnapshotButton")
    expect(actions).toContain("保存学习包")
    expect(actions).toContain("导入学习包")
    expect(actions).toContain("已核实轮次")
    expect(button).not.toContain("module2PortfolioRepository")
    expect(button).not.toContain("indexedDB")
  })
})

describe("课时 5 学习包往返", () => {
  it("真实打包器导出后清空再导入，进度、图片、文字、选版、未选旧图和未知提示词都还在", async () => {
    const done = await completedLesson5()
    const midway = await oneRoundLesson5()
    expect(describeLearningPackage(midway.portfolio)).toMatchObject({
      lesson5Label: "进行中（第 4 关）",
      lesson5VerifiedRounds: "1/2",
      lesson5Completed: false,
    })

    expect(MODULE2_DB_NAME).toBe("classquest-module2-v1")
    expect(CQPACK_VERSION).toBe(1)
    expect(done.portfolio.schemaVersion).toBe(5)
    const factory = new IDBFactory()
    const repo = new Module2PortfolioRepository(createModule2DbProvider(factory))
    await repo.replaceAtomically(done.portfolio, done.assets)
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
    expect(manifest.version).toBe(1)

    await repo.clearActivePortfolio()
    expect(await repo.getActivePortfolio()).toBeNull()
    const restored = await readCqpackArchive(prepared.bytes, NOW)
    await repo.replaceAtomically(restored.portfolio, restored.assets)
    const imported = await repo.getActivePortfolio()
    expect(imported).not.toBeNull()
    if (!imported?.lesson5) throw new Error("导入后没有课时 5")
    expect(imported.schemaVersion).toBe(5)
    expect(imported.selectedVersions.turn).toBe("turn-new")
    expect(imported.selectedVersions.opening).toBe("open-new")
    expect(imported.selectedVersions.ending).toBe("ending-v1")
    expect(imported.imageVersions.some(version => version.id === "turn-v2")).toBe(true)
    expect(imported.selectedVersions.turn).not.toBe("turn-v2")
    expect(imported.iterations.some(item => item.problem.includes("<script>"))).toBe(true)
    expect(imported.lesson5.readThrough.text).toBe(READ_THROUGH)
    expect(imported.lesson5.step).toBe(5)
    expect(imported.lesson5.activeDraft?.actualPromptStatus).toBe("unknown")
    expect(imported.lesson5.activeDraft?.actualPromptText).toBeNull()
    expect(listCountedLesson5Rounds(imported)).toHaveLength(2)
    expect(computeModule2Lesson5Completed(imported)).toBe(true)
    expect(describeLearningPackage(imported).lesson5VerifiedRounds).toBe("2/2")
    expect(describeLearningPackage(imported).lesson5Label).toBe("已完成")
    const turnNew = imported.imageVersions.find(version => version.id === "turn-new")
    const stored = restored.assets.find(asset => asset.assetId === turnNew?.mainAssetId)
    expect(stored?.sha256).toBe(turnNew?.mainAssetId.slice("sha256:".length))
  })
})
