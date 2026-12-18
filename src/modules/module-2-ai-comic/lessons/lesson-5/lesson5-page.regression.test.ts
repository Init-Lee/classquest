/**
 * 文件说明：模块 2 课时 5 学生五关页面与入口回归测试。
 * 职责：锁住单版起步不打开历史就能进第 2 关、同格三版只出现一张核对卡、两轮核实直达第 5 关、旧四关草稿映射不丢图和文字、换图后课时 4 Check 1 仍指向初版。
 * 更新触发：课时 5 五关文案、上传入口、历史入口、旧草稿映射、直通连读或课时 5 开放范围变化时，需要同步更新本文件。
 */

import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { readCqpackArchive } from "@/modules/module-2-ai-comic/features/learning-package/package-read"
import { MODULE2_LESSON_REGISTRY } from "@/modules/module-2-ai-comic/app/lesson-registry"
import {
  addModule2ImageVersion,
  buildModule2Lesson4ImageVersion,
  buildModule2Lesson5ImageVersion,
  validateAndFreezeModule2Lesson4UploadInput,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import { pointerFromRoundSource } from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  confirmModule2Lesson4Check1,
  confirmModule2Lesson4Context,
  confirmModule2Lesson4PanelDescription,
  confirmModule2Lesson4PanelReview,
  initializeModule2Lesson4,
  rememberModule2Lesson4GenerationRound,
  selectModule2Lesson4PanelVersion,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import {
  applyLesson5FiveStepMigration,
  canEnterModule2Lesson5ReadThrough,
  getModule2Lesson5FurthestStep,
  listCountedLesson5Rounds,
  mapLegacyLesson5FourStep,
  scanModule2Lesson5HistoricalCandidates,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import {
  commitModule2Lesson5Attempt,
  confirmModule2Lesson5ReadThrough,
  initializeModule2Lesson5,
  setModule2Lesson5ActiveDraft,
  setModule2Lesson5ReadThroughText,
  verifyModule2Lesson5HistoricalRound,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-update"
import {
  createModule2Id,
  type Lesson5PanelSlot,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { resolveLesson4Step4HistoryView } from "@/modules/module-2-ai-comic/lessons/lesson-4/guards"
import {
  describeLesson5PageStatus,
  getModule2Lesson5OpenBlockDetail,
  getModule2Lesson5ResumeStep,
  getModule2Lesson5RouteRedirect,
} from "@/modules/module-2-ai-comic/lessons/lesson-5/guards"
import {
  lesson5ShowsHistoryEntry,
  resolveLesson5HistoryCard,
} from "@/modules/module-2-ai-comic/lessons/lesson-5/lesson5-history-flow"
import { resolveModule2HomeContinue } from "@/modules/module-2-ai-comic/pages/module2-home-continue"

const NOW = "2026-12-10T02:00:00.000Z"
const LATER = "2026-12-10T02:40:00.000Z"
const FIXTURE = "/Users/percyli/PycharmProjects/AI-Class/build_Plan/module-2/Module2-Lesson4/.cursor/skills/build-classquest-module2-lesson4/assets/fixtures/lesson3-complete-v3.cqpack"

const ROUND = {
  problem: "这一格的光线让读者看不出灯已经关了",
  changedConditions: "只把窗边的光收窄，人物位置不动",
  evidence: "新画面里枕头旁边的灯是暗的",
  choiceReason: "这样才看得出夜里已经安静下来",
}

function source(path: string): string {
  return readFileSync(path, "utf8")
}

function must(result: { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }): Module2Portfolio {
  if (!result.ok) throw new Error(result.reason)
  return result.portfolio
}

function asset(tag: string): string {
  return `sha256:${tag.repeat(32)}`
}

async function completedLesson4(): Promise<Module2Portfolio> {
  const unpacked = await readCqpackArchive(readFileSync(FIXTURE), NOW)
  let portfolio = must(initializeModule2Lesson4(unpacked.portfolio, NOW))
  portfolio = must(confirmModule2Lesson4PanelDescription(portfolio, "turn", NOW))
  portfolio = must(confirmModule2Lesson4PanelDescription(portfolio, "ending", NOW))
  portfolio = must(confirmModule2Lesson4Context(portfolio, NOW))
  portfolio = must(rememberModule2Lesson4GenerationRound(portfolio, "turn", NOW))
  portfolio = addLesson4Version(portfolio, "turn", "转的提示词", asset("11"))
  portfolio = must(selectModule2Lesson4PanelVersion(portfolio, "turn", portfolio.imageVersions.at(-1)!.id))
  portfolio = must(confirmModule2Lesson4PanelReview(portfolio, "turn", NOW))
  portfolio = must(rememberModule2Lesson4GenerationRound(portfolio, "ending", NOW))
  portfolio = addLesson4Version(portfolio, "ending", "合的提示词", asset("22"))
  portfolio = addLesson4Version(portfolio, "ending", "合的第二版提示词", asset("33"))
  const endingIds = portfolio.imageVersions.filter(version => version.slot === "ending").map(version => version.id)
  portfolio = must(selectModule2Lesson4PanelVersion(portfolio, "ending", endingIds[0]!))
  portfolio = must(confirmModule2Lesson4PanelReview(portfolio, "ending", NOW))
  portfolio = must(confirmModule2Lesson4Check1(portfolio, {
    text: "四格能连起来，合的两版里我选了第一张。",
    endingChoice: {
      comparisonVersionId: endingIds[1]!,
      adjustmentSummary: "第二版收得太满",
      choiceReason: "第一版还能看见前面的发现",
    },
  }, NOW))
  return portfolio
}

function addLesson4Version(
  portfolio: Module2Portfolio,
  slot: "turn" | "ending",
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
    id: createModule2Id("m2v"),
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

describe("课时 5 页面沿用课时 3、4 的按钮结构，并复用已有选图", () => {
  it("五关上传、直通连读和学习包文案都落在现有入口上", () => {
    const step1 = source("src/modules/module-2-ai-comic/lessons/lesson-5/steps/Step1SelectProblem.tsx")
    const step2 = source("src/modules/module-2-ai-comic/lessons/lesson-5/steps/Step2AdjustConditions.tsx")
    const step3 = source("src/modules/module-2-ai-comic/lessons/lesson-5/steps/Step3BringImage.tsx")
    const step4 = source("src/modules/module-2-ai-comic/lessons/lesson-5/steps/Step4CompareVersions.tsx")
    const step5 = source("src/modules/module-2-ai-comic/lessons/lesson-5/steps/Step5ReadThrough.tsx")
    const lesson4Step4 = source("src/modules/module-2-ai-comic/lessons/lesson-4/steps/Step4ReadThrough.tsx")
    const routes = source("src/modules/module-2-ai-comic/routes.tsx")
    const pages = [step1, step2, step3, step4, step5].join("\n")

    const copy = source("src/modules/module-2-ai-comic/lessons/lesson-5/copy.ts")
    const strip = source("src/modules/module-2-ai-comic/lessons/lesson-5/components/Lesson5FourStrip.tsx")
    const actions = source("src/modules/module-2-ai-comic/features/global-actions/Module2GlobalActions.tsx")
    expect(step1).toContain("LESSON5_GO_PLAN_LABEL")
    expect(strip).toContain("选这一格")
    expect(step1).toContain("LESSON5_DIRECT_READ_LABEL")
    expect(step1).toContain("resolveLesson5HistoryCard")
    expect(step1).not.toContain("从我的四格开始")
    expect(step1).not.toContain("已核实")
    expect(copy).toContain("去想怎么改")
    expect(copy).toContain("直接去第 5 关连读")
    expect(step1).toContain("verifyModule2Lesson5HistoricalRound")
    expect(step2).not.toContain("uploadModule2Lesson5PanelImage")
    expect(step3).toContain("uploadModule2Lesson5PanelImage")
    expect(step3).toContain("activate: false")
    expect(step3).toContain("border-dashed")
    expect(step4).toContain("commitModule2Lesson5Attempt")
    const complete = source("src/modules/module-2-ai-comic/lessons/lesson-5/components/Lesson5CompletePanel.tsx")
    expect(step5).toContain("setModule2Lesson5ReadThroughText")
    expect(step5).toContain("Lesson5CompletePanel")
    expect(complete).toContain("保存学习包")
    expect(actions).toContain("导入学习包")
    expect(actions).toContain("保存学习包")
    expect(complete).toContain("Lesson5StageSnapshotButton")
    expect(complete).toContain("浏览课时 6")
    expect(complete).toContain("lesson6Nav?.canEnter")
    expect(complete).toMatch(/await flushPortfolio\(\)[\s\S]*navigate\(lesson6Nav\.path\)/)
    expect(complete).not.toMatch(/import\.meta\.env\.DEV|课时 6 还没开放/)
    expect(pages).not.toContain("lesson5-comparisons")
    expect(pages).not.toContain("Lesson5StageSnapshot")
    expect(pages).not.toContain("已通过")
    expect(pages).not.toContain("得分")
    expect(step1).toContain("Lesson5SampleFold")
    expect(step2).toContain("Lesson5SampleFold")
    expect(step3).toContain("Lesson5SampleFold")
    expect(step4).not.toContain("Lesson5SampleFold")
    expect(step5).not.toContain("Lesson5SampleFold")
    const deck = source("src/modules/module-2-ai-comic/lessons/lesson-5/components/Lesson5ComparisonCaseDeck.tsx")
    const lessonRoutes = source("src/modules/module-2-ai-comic/lessons/lesson-5/routes.tsx")
    expect(deck).toContain("看一组示例")
    expect(deck).toContain("{open && sample.bundle && (")
    expect(lessonRoutes).toContain("Lesson5TeacherDemoBanner")
    expect(lessonRoutes).toContain("shouldShowModule2Lesson5TeacherSnapshot")
    expect(lessonRoutes).toContain("下载当前课阶段快照")
    expect(lessonRoutes).not.toContain("这一批还没放进来")

    expect(lesson4Step4).toContain("resolveLesson4Step4HistoryView")
    expect(lesson4Step4).toContain("historyView.notice")
    expect(lesson4Step4).not.toContain("projectPortfolioAtLesson4Baseline")
    expect(lesson4Step4).not.toContain("进入课时 5")

    expect(routes).toContain('path="lesson/5/*"')
    expect(routes).toContain('const Lesson6StudentPreview = lazy(() => import("./lessons/lesson-6/Lesson6StudentPreview"))')
    expect(routes).toContain('const Lesson6 = isTeacherMode ? Lesson6TeacherPreview : Lesson6StudentPreview')
    expect(routes).toContain('path="lesson/6/step/:step" element={<Lesson6 />}')
    expect(routes).toContain('!isTeacherMode && <Route path="comic"')
    expect(MODULE2_LESSON_REGISTRY.find(lesson => lesson.id === 5)?.available).toBe(true)
    expect(MODULE2_LESSON_REGISTRY.find(lesson => lesson.id === 6)?.available).toBe(true)
  })
})

describe("换图后回到课时 4，Check 1 仍指向初版", () => {
  it("采用新图只改当前格，第 4 关回看的版本 ID 仍是当时交上的四格", async () => {
    let portfolio = must(initializeModule2Lesson5(await completedLesson4(), NOW))
    const originalTurn = portfolio.selectedVersions.turn
    const originalPanels = portfolio.lesson4?.check1.selectedPanels
    if (!originalTurn || !originalPanels) throw new Error("缺少转或 Check 1")
    const before = JSON.stringify(portfolio.selectedVersions)
    portfolio = addLesson5Version(portfolio, "turn", "turn-new", asset("t2"), originalTurn)
    portfolio = must(setModule2Lesson5ActiveDraft(portfolio, { slot: "turn" }, NOW))
    portfolio = must(commitModule2Lesson5Attempt(portfolio, {
      afterVersionId: "turn-new",
      choice: "adopt-attempt",
      ...ROUND,
    }, NOW))

    const history = resolveLesson4Step4HistoryView(portfolio)
    expect(history.check1ReadOnly).toBe(true)
    expect(history.panelVersionIds.turn).toBe(originalTurn)
    expect(history.panelVersionIds).toEqual({
      opening: originalPanels.openingVersionId,
      development: originalPanels.developmentVersionId,
      turn: originalPanels.turnVersionId,
      ending: originalPanels.endingVersionId,
    })
    expect(history.notice).toContain("第 3 格")
    expect(portfolio.selectedVersions.turn).toBe("turn-new")
    expect(portfolio.lesson4?.check1.selectedPanels).toEqual(originalPanels)
    expect(JSON.stringify(portfolio.selectedVersions)).not.toBe(before)
    const again = resolveLesson4Step4HistoryView(portfolio)
    expect(portfolio.selectedVersions.turn).toBe("turn-new")
    expect(again.panelVersionIds.turn).toBe(originalTurn)
  })
})

describe("已有两轮核实后，零上传进入连读", () => {
  it("课时 3 和课时 4 各一轮核实后是 2/2；对调不加轮，同一张图不计", async () => {
    let portfolio = await completedLesson4()
    const opening = portfolio.imageVersions.find(version => version.id === "open-1")
    if (!opening || !portfolio.lesson3) throw new Error("夹具缺少起图")
    const alternate = addModule2ImageVersion(portfolio, {
      ...opening,
      id: "open-alt",
      mainAssetId: asset("aa"),
      originalAssetId: asset("aa"),
      prompt: "起的另一张实际提示词",
      promptConfirmedAt: NOW,
      createdAt: LATER,
      lesson5Context: null,
    }).portfolio
    portfolio = {
      ...alternate,
      lesson3: {
        ...alternate.lesson3!,
        connectionReview: {
          ...alternate.lesson3!.connectionReview,
          versionChoiceReviews: {
            ...alternate.lesson3!.connectionReview.versionChoiceReviews,
            opening: {
              comparisonVersionId: "open-alt",
              selectedVersionId: "open-1",
              adjustmentSummary: "把窗边的光收窄了一点",
              choiceReason: "这样才看得出灯已经关了",
              updatedAt: NOW,
            },
          },
        },
      },
    }
    portfolio = must(initializeModule2Lesson5(portfolio, NOW))
    const openingRound = verifyModule2Lesson5HistoricalRound(portfolio, {
      reclaimSourceKey: "lesson3:opening",
      beforeVersionId: "open-alt",
      afterVersionId: "open-1",
      ...ROUND,
      selectedVersionId: "open-1",
    }, NOW)
    expect(openingRound.ok && openingRound.outcome).toBe("verified")
    if (!openingRound.ok) return
    const swapped = verifyModule2Lesson5HistoricalRound(openingRound.portfolio, {
      reclaimSourceKey: "lesson3:opening",
      beforeVersionId: "open-1",
      afterVersionId: "open-alt",
      ...ROUND,
      selectedVersionId: "open-alt",
    }, LATER)
    expect(swapped.ok && swapped.outcome).toBe("duplicate")
    expect(listCountedLesson5Rounds(openingRound.portfolio)).toHaveLength(1)

    const endingReview = portfolio.lesson4?.check1.versionChoiceReviews.ending
    if (!endingReview) throw new Error("缺少合的选版记录")
    const endingRound = verifyModule2Lesson5HistoricalRound(openingRound.portfolio, {
      reclaimSourceKey: "lesson4:ending",
      beforeVersionId: endingReview.comparisonVersionId,
      afterVersionId: endingReview.selectedVersionId,
      problem: "合收得太满，前面的发现被挡住了",
      changedConditions: endingReview.adjustmentSummary,
      evidence: "第一张还能看见前面留下的线索",
      choiceReason: endingReview.choiceReason,
      selectedVersionId: endingReview.selectedVersionId,
    }, LATER)
    expect(endingRound.ok && endingRound.outcome).toBe("verified")
    if (!endingRound.ok) return
    expect(listCountedLesson5Rounds(endingRound.portfolio)).toHaveLength(2)
    expect(endingRound.portfolio.imageVersions.some(version => version.recordOrigin === "lesson5-upload")).toBe(false)
    expect(canEnterModule2Lesson5ReadThrough(endingRound.portfolio)).toBe(true)
    expect(getModule2Lesson5FurthestStep(endingRound.portfolio)).toBe(5)
    expect(getModule2Lesson5RouteRedirect(endingRound.portfolio, 5)).toBeNull()
    const legacyRead = {
      ...endingRound.portfolio,
      lesson5: endingRound.portfolio.lesson5
        ? { ...endingRound.portfolio.lesson5, contentVersion: 1 as const, step: 4 as const }
        : null,
    }
    const migratedRead = applyLesson5FiveStepMigration(legacyRead)
    expect(migratedRead.lesson5?.step).toBe(5)
    expect(migratedRead.lesson5?.contentVersion).toBe(2)
    expect(migratedRead.selectedVersions).toEqual(endingRound.portfolio.selectedVersions)
    expect(getModule2Lesson5ResumeStep(migratedRead)).toBe(5)
    expect(endingRound.portfolio.selectedVersions.ending).toBe(openingRound.portfolio.selectedVersions.ending)
    const noted = must(setModule2Lesson5ReadThroughText(
      endingRound.portfolio,
      "遮住字以后，四格还能从关灯读到发现线索。",
    ))
    expect(describeLesson5PageStatus(noted).map(item => item.level)).toEqual(["材料齐全", "需教师判断"])
    const finished = must(confirmModule2Lesson5ReadThrough(noted, LATER))
    expect(resolveModule2HomeContinue(finished)).toEqual({
      label: "查看课时 5",
      path: "/module/2/lesson/5/step/5",
      hint: null,
    })

    const samePortfolio = addLesson5Version(
      endingRound.portfolio,
      "development",
      "dev-same-1",
      asset("d1"),
      endingRound.portfolio.selectedVersions.development ?? "",
    )
    const withTwin = addLesson5Version(
      samePortfolio,
      "development",
      "dev-same-2",
      asset("d1"),
      endingRound.portfolio.selectedVersions.development ?? "",
    )
    const key = scanModule2Lesson5HistoricalCandidates(withTwin).candidates.find(item => {
      const pair = new Set([item.leftVersionId, item.rightVersionId])
      return pair.has("dev-same-1") && pair.has("dev-same-2")
    })?.reclaimSourceKey ?? ""
    const same = verifyModule2Lesson5HistoricalRound(withTwin, {
      reclaimSourceKey: key,
      beforeVersionId: "dev-same-1",
      afterVersionId: "dev-same-2",
      ...ROUND,
      selectedVersionId: "dev-same-1",
    }, NOW)
    expect(same.ok && same.outcome).toBe("same-image")
    expect(listCountedLesson5Rounds(withTwin)).toHaveLength(2)
  })
})

describe("首页续学和页面状态", () => {
  it("课时 4 完成后开始课时 5；伪造完成标记不能当成已看完", async () => {
    const done = await completedLesson4()
    expect(resolveModule2HomeContinue(done)).toEqual({
      label: "开始课时 5",
      path: "/module/2/lesson/5/step/1",
      hint: null,
    })
    const started = must(initializeModule2Lesson5(done, NOW))
    expect(resolveModule2HomeContinue(started)).toEqual({
      label: "继续学习",
      path: "/module/2/lesson/5/step/1",
      hint: "当前在课时 5 第 1 关",
    })
    const forged = {
      ...started,
      lesson5: started.lesson5 ? { ...started.lesson5, completed: true } : null,
    }
    expect(resolveModule2HomeContinue(forged).label).not.toBe("查看课时 5")

    const noted = must(setModule2Lesson5ReadThroughText(started, "遮住字以后，四格还能从关灯读到发现线索。"))
    expect(describeLesson5PageStatus(noted).map(item => item.level)).toEqual(["待补充", "需教师判断"])
    expect(describeLesson5PageStatus(null).every(item => item.level === "待补充" || item.level === "材料齐全" || item.level === "需教师判断")).toBe(true)

    expect(getModule2Lesson5OpenBlockDetail(null).backPath).toBe("/module/2/lesson/1")
    expect(getModule2Lesson5RouteRedirect(null, 1)).toBe("/module/2")
  })
})

describe("五关课堂流程", () => {
  it("单版起步写下观察后能进第 2 关，这一步不加轮", async () => {
    let portfolio = must(initializeModule2Lesson5(await completedLesson4(), NOW))
    const openingCount = portfolio.imageVersions.filter(item =>
      item.slot === "opening" && item.sourceSnapshotId === portfolio.sourceSnapshot?.id,
    ).length
    portfolio = must(setModule2Lesson5ActiveDraft(portfolio, {
      slot: "opening",
      problem: "我想让人看出灯已经关了，可窗边还很亮，容易让人以为灯还亮着",
    }, NOW))
    expect(listCountedLesson5Rounds(portfolio)).toHaveLength(0)
    expect(getModule2Lesson5FurthestStep(portfolio)).toBe(2)
    expect(getModule2Lesson5RouteRedirect(portfolio, 2)).toBeNull()
    expect(lesson5ShowsHistoryEntry(openingCount, 0)).toBe(openingCount >= 2)
    expect(getModule2Lesson5ResumeStep(portfolio)).toBe(1)
  })

  it("同格三版在自己指定一对之前没有核对卡，指定后只有这一对", async () => {
    let portfolio = must(initializeModule2Lesson5(await completedLesson4(), NOW))
    const turn = portfolio.selectedVersions.turn
    if (!turn) throw new Error("缺少转")
    portfolio = addLesson5Version(portfolio, "turn", "turn-a", asset("a1"), turn)
    portfolio = addLesson5Version(portfolio, "turn", "turn-b", asset("b2"), turn)
    portfolio = addLesson5Version(portfolio, "turn", "turn-c", asset("c3"), turn)
    const scan = scanModule2Lesson5HistoricalCandidates(portfolio)
    const bare = scan.candidates.filter(item => item.slot === "turn" && item.reclaimSourceKey.startsWith("pair:"))
    expect(bare.length).toBeGreaterThanOrEqual(3)
    expect(resolveLesson5HistoryCard(scan.candidates, "turn", {
      recordKey: null,
      leftId: null,
      rightId: null,
    })).toBeNull()
    const one = resolveLesson5HistoryCard(scan.candidates, "turn", {
      recordKey: null,
      leftId: "turn-a",
      rightId: "turn-b",
    })
    expect(one).not.toBeNull()
    expect(new Set([one?.leftVersionId, one?.rightVersionId])).toEqual(new Set(["turn-a", "turn-b"]))
    const others = scan.candidates.filter(item =>
      item.slot === "turn"
      && item.reclaimSourceKey !== one?.reclaimSourceKey
      && new Set([item.leftVersionId, item.rightVersionId]).has("turn-c"),
    )
    expect(others.length).toBeGreaterThan(0)
    expect(one?.leftVersionId === "turn-c" || one?.rightVersionId === "turn-c").toBe(false)
  })

  it("旧四关草稿按已做的事映射到五关，图片、文字和当前选图都还在", async () => {
    let portfolio = must(initializeModule2Lesson5(await completedLesson4(), NOW))
    const selected = { ...portfolio.selectedVersions }
    const turn = selected.turn
    if (!turn || !portfolio.lesson5) throw new Error("缺少草稿")
    const check1Turn = portfolio.lesson4?.check1.selectedPanels?.turnVersionId
    portfolio = addLesson5Version(portfolio, "turn", "turn-kept", asset("k1"), turn)
    portfolio = must(setModule2Lesson5ActiveDraft(portfolio, {
      slot: "turn",
      problem: "窗边太亮，容易看成灯还亮着",
      changedConditions: "只把窗边的光收窄",
      promptDraft: "保留人物，只改灯光",
    }, NOW))
    const lesson5 = portfolio.lesson5
    if (!lesson5?.activeDraft) throw new Error("缺少进行中的草稿")
    const legacy = {
      ...portfolio,
      lesson5: { ...lesson5, contentVersion: 1 as const, step: 4 as const },
    }
    expect(mapLegacyLesson5FourStep(legacy.lesson5)).toBe(5)
    const migrated = applyLesson5FiveStepMigration(legacy)
    expect(migrated.lesson5?.contentVersion).toBe(2)
    expect(migrated.lesson5?.step).toBe(getModule2Lesson5FurthestStep(migrated))
    expect(migrated.lesson5?.activeDraft?.problem).toBe("窗边太亮，容易看成灯还亮着")
    expect(migrated.lesson5?.activeDraft?.promptDraft).toBe("保留人物，只改灯光")
    expect(migrated.imageVersions.some(item => item.id === "turn-kept")).toBe(true)
    expect(migrated.selectedVersions).toEqual(selected)
    expect(migrated.lesson4?.check1.selectedPanels?.turnVersionId).toBe(check1Turn)
    expect(mapLegacyLesson5FourStep({ ...lesson5, contentVersion: 1, step: 2 })).toBe(2)
    expect(mapLegacyLesson5FourStep({ ...lesson5, contentVersion: 1, step: 3 })).toBe(4)
    expect(mapLegacyLesson5FourStep({
      ...lesson5,
      contentVersion: 1,
      step: 2,
      pendingGenerationRound: {
        roundId: "legacy-round",
        operationId: lesson5.activeDraft?.operationId ?? "legacy-op",
        createdAt: NOW,
        sourceSnapshotId: lesson5.boundSourceSnapshotId,
        slot: "turn",
        beforeVersionId: turn,
        roundBasisVersionId: turn,
        beforeMainAssetId: asset("d4"),
        problem: "窗边太亮，容易看成灯还亮着",
        changedConditions: "只把窗边的光收窄",
        keepNote: "保留人物",
        promptDraft: "保留人物，只改灯光",
      },
    })).toBe(3)
    expect(mapLegacyLesson5FourStep({ ...lesson5, contentVersion: 2, step: 4 })).toBe(4)
  })
})
