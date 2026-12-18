/**
 * 文件说明：模块 2 课时 5 数据契约回归测试。
 * 职责：锁定 v4 完成档逐级迁到 v6、历史 v5 和当前 v6 的版本边界、入场必须重算前课门禁、历史两轮核实后不用新上传也能连读，以及课时 5 换图后课时 4 的 Check 1 仍指向当时四格。不覆盖学生页面。
 * 更新触发：schema v5、迁移链、课时 5 计轮、只读投影或上传轮次规则变化时，需要同步更新本文件。
 */

import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { readCqpackArchive } from "@/modules/module-2-ai-comic/features/learning-package/package-read"
import {
  addModule2ImageVersion,
  buildModule2Lesson4ImageVersion,
  buildModule2Lesson5ImageVersion,
  validateAndFreezeModule2Lesson4UploadInput,
  validateAndFreezeModule2Lesson5UploadInput,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import { countModule2Lesson3PanelVersions } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  computeModule2Lesson4Gates,
  countModule2Lesson4ReadablePanelVersions,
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
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import {
  canEnterModule2Lesson5ReadThrough,
  describeLesson5VersionPrompt,
  listCountedLesson5Rounds,
  scanModule2Lesson5HistoricalCandidates,
  syncModule2Lesson5Flags,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import { projectPortfolioAtLesson4Baseline } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-projection"
import {
  commitModule2Lesson5Attempt,
  initializeModule2Lesson5,
  inspectModule2Lesson5RoundDrift,
  rememberModule2Lesson5GenerationRound,
  setModule2Lesson5ActiveDraft,
  setModule2Lesson5ReadThroughText,
  confirmModule2Lesson5ReadThrough,
  verifyModule2Lesson5HistoricalRound,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-update"
import { migrateModule2PortfolioV4ToV5 } from "../migrate"
import { decodeModule2Portfolio, validateModule2PortfolioV4, validateModule2PortfolioV5 } from "@/modules/module-2-ai-comic/domains/portfolio/validate"
import {
  createModule2Id,
  type Lesson5PanelSlot,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

const NOW = "2026-12-10T02:00:00.000Z"
const LATER = "2026-12-10T02:40:00.000Z"
const FIXTURE = "/Users/percyli/PycharmProjects/AI-Class/build_Plan/module-2/Module2-Lesson4/.cursor/skills/build-classquest-module2-lesson4/assets/fixtures/lesson3-complete-v3.cqpack"

const ROUND = {
  problem: "这一格的光线让读者看不出灯已经关了",
  changedConditions: "只把窗边的光收窄，人物位置不动",
  evidence: "新画面里枕头旁边的灯是暗的",
  choiceReason: "这样才看得出夜里已经安静下来",
}

function mustPortfolio(result: { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }): Module2Portfolio {
  if (!result.ok) throw new Error(result.reason)
  return result.portfolio
}

function asset(tag: string): string {
  return `sha256:${tag.repeat(32)}`
}

async function loadFixture(): Promise<Module2Portfolio> {
  const unpacked = await readCqpackArchive(readFileSync(FIXTURE), NOW)
  return unpacked.portfolio
}

async function completedLesson4(): Promise<Module2Portfolio> {
  let portfolio = mustPortfolio(initializeModule2Lesson4(await loadFixture(), NOW))
  portfolio = mustPortfolio(confirmModule2Lesson4PanelDescription(portfolio, "turn", NOW))
  portfolio = mustPortfolio(confirmModule2Lesson4PanelDescription(portfolio, "ending", NOW))
  portfolio = mustPortfolio(confirmModule2Lesson4Context(portfolio, NOW))
  portfolio = mustPortfolio(rememberModule2Lesson4GenerationRound(portfolio, "turn", NOW))
  portfolio = addLesson4Version(portfolio, "turn", "转的提示词", asset("11"))
  portfolio = mustPortfolio(selectModule2Lesson4PanelVersion(portfolio, "turn", portfolio.imageVersions.at(-1)!.id))
  portfolio = mustPortfolio(confirmModule2Lesson4PanelReview(portfolio, "turn", NOW))
  portfolio = mustPortfolio(rememberModule2Lesson4GenerationRound(portfolio, "ending", NOW))
  portfolio = addLesson4Version(portfolio, "ending", "合的提示词", asset("22"))
  portfolio = addLesson4Version(portfolio, "ending", "合的第二版提示词", asset("33"))
  const endingIds = portfolio.imageVersions.filter(version => version.slot === "ending").map(version => version.id)
  portfolio = mustPortfolio(selectModule2Lesson4PanelVersion(portfolio, "ending", endingIds[0]!))
  portfolio = mustPortfolio(confirmModule2Lesson4PanelReview(portfolio, "ending", NOW))
  portfolio = mustPortfolio(confirmModule2Lesson4Check1(portfolio, {
    text: "四格能连起来，合的两版里我选了第一张。",
    endingChoice: {
      comparisonVersionId: endingIds[1]!,
      adjustmentSummary: "第二版收得太满",
      choiceReason: "第一版还能看见前面的发现",
    },
  }, NOW))
  expect(computeModule2Lesson4Gates(portfolio).completed).toBe(true)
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

async function startedLesson5(): Promise<Module2Portfolio> {
  return mustPortfolio(initializeModule2Lesson5(await completedLesson4(), NOW))
}

describe("v4 完成档逐级迁到 v6，旧 v5 和当前 v6 校验器各自拒绝更高版本", () => {
  it("逐级补空课时，旧图和 Check 1 不变，未来版本拒绝且不改输入", async () => {
    const done = await completedLesson4()
    const check1 = JSON.stringify(done.lesson4?.check1)
    const images = done.imageVersions.map(version => [version.id, version.recordOrigin, version.lesson4Context])
    const stored = {
      ...done,
      schemaVersion: 4,
      imageVersions: done.imageVersions.map(version => {
        const { lesson5Context, ...legacy } = version
        void lesson5Context
        return legacy
      }),
    }
    delete (stored as { lesson5?: unknown }).lesson5
    delete (stored as { lesson6?: unknown }).lesson6
    const before = JSON.stringify(stored)
    const v4 = validateModule2PortfolioV4(stored)
    if (!v4.ok) throw new Error(v4.message)
    const v5 = migrateModule2PortfolioV4ToV5(v4.value)
    expect(v5.schemaVersion).toBe(5)
    expect(v5.lesson5).toBeNull()
    expect(v5).not.toHaveProperty("lesson6")
    expect(validateModule2PortfolioV5(v5)).toEqual({ ok: true, value: v5 })
    const decoded = decodeModule2Portfolio(stored)
    expect(JSON.stringify(stored)).toBe(before)
    expect(decoded.ok).toBe(true)
    if (!decoded.ok) return
    expect(decoded.value.schemaVersion).toBe(6)
    expect(decoded.value.lesson5).toBeNull()
    expect(decoded.value.lesson6).toBeNull()
    expect(validateModule2PortfolioV5(decoded.value)).toMatchObject({ ok: false, reason: "future-version" })
    expect(JSON.stringify(decoded.value.lesson4?.check1)).toBe(check1)
    expect(decoded.value.imageVersions.map(version => [version.id, version.recordOrigin, version.lesson4Context])).toEqual(images)
    expect(decoded.value.imageVersions.every(version => version.lesson5Context === null)).toBe(true)

    const future = { ...decoded.value, schemaVersion: 7 }
    const futureBefore = JSON.stringify(future)
    const rejected = decodeModule2Portfolio(future)
    expect(rejected.ok).toBe(false)
    if (!rejected.ok) expect(rejected.reason).toBe("future-version")
    expect(JSON.stringify(future)).toBe(futureBefore)
  })
})

describe("入场必须重算前课，不能只看完成标记", () => {
  it("课时 4 还没真正完成时，即使把完成改成 true 也不能开始", async () => {
    const fixture = await loadFixture()
    expect(initializeModule2Lesson5(fixture, NOW).ok).toBe(false)
    const done = await completedLesson4()
    const forged = {
      ...done,
      lesson4: done.lesson4
        ? { ...done.lesson4, completed: true, check1: { ...done.lesson4.check1, confirmedAt: null } }
        : null,
    }
    const refused = initializeModule2Lesson5(forged, NOW)
    expect(refused.ok).toBe(false)
    if (!refused.ok) expect(refused.reason).toContain("完成标记")
  })
})

describe("第三课和第四课已有的两轮，核实后不用再上传", () => {
  it("起格一轮、合格一轮核实后是 2/2，对调不重复，默认不改当前四格", async () => {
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
    expect(computeModule2Lesson4Gates(portfolio).completed).toBe(true)
    portfolio = mustPortfolio(initializeModule2Lesson5(portfolio, NOW))
    const scan = scanModule2Lesson5HistoricalCandidates(portfolio)
    expect(scan.candidates.some(item => item.reclaimSourceKey === "lesson3:opening")).toBe(true)
    expect(scan.candidates.some(item => item.reclaimSourceKey === "lesson4:ending")).toBe(true)
    expect(scan.excluded.some(item => item.reason.includes("角色参考"))).toBe(true)

    const vague = verifyModule2Lesson5HistoricalRound(portfolio, {
      reclaimSourceKey: "lesson3:opening",
      beforeVersionId: "open-alt",
      afterVersionId: "open-1",
      problem: "好看",
      changedConditions: "更好看",
      evidence: "很好看",
      choiceReason: "好看一点",
      selectedVersionId: "open-1",
    }, NOW)
    expect(vague.ok).toBe(false)
    expect(listCountedLesson5Rounds(portfolio)).toHaveLength(0)

    const blank = describeLesson5VersionPrompt(portfolio, {
      ...opening,
      id: "blank-prompt",
      prompt: "",
      promptConfirmedAt: null,
    })
    expect(blank).toEqual({ status: "unknown", text: null })
    expect(portfolio.imageVersions.find(version => version.id === "open-1")?.prompt).toBe(opening.prompt)

    const openingRound = verifyModule2Lesson5HistoricalRound(portfolio, {
      reclaimSourceKey: "lesson3:opening",
      beforeVersionId: "open-alt",
      afterVersionId: "open-1",
      ...ROUND,
      selectedVersionId: "open-1",
    }, NOW)
    expect(openingRound.ok && openingRound.outcome).toBe("verified")
    if (!openingRound.ok) return
    expect(openingRound.portfolio.selectedVersions.opening).toBe("open-1")
    expect(listCountedLesson5Rounds(openingRound.portfolio)).toHaveLength(1)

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
    const originalEnding = portfolio.selectedVersions.ending
    const endingRound = verifyModule2Lesson5HistoricalRound(openingRound.portfolio, {
      reclaimSourceKey: "lesson4:ending",
      beforeVersionId: endingReview.comparisonVersionId,
      afterVersionId: endingReview.selectedVersionId,
      problem: "合收得太满，前面的发现被挡住了",
      changedConditions: endingReview.adjustmentSummary,
      evidence: "第一张还能看见前面留下的线索",
      choiceReason: endingReview.choiceReason,
      selectedVersionId: endingReview.comparisonVersionId,
      replaceCurrent: true,
    }, LATER)
    expect(endingRound.ok && endingRound.outcome).toBe("verified")
    if (!endingRound.ok) return
    expect(listCountedLesson5Rounds(endingRound.portfolio)).toHaveLength(2)
    expect(endingRound.portfolio.selectedVersions.ending).toBe(endingReview.comparisonVersionId)
    expect(endingRound.portfolio.selectedVersions.ending).not.toBe(originalEnding)
    expect(endingRound.portfolio.lesson4?.check1.selectedPanels?.endingVersionId).toBe(originalEnding)
    expect(computeModule2Lesson4Gates(endingRound.portfolio).completed).toBe(true)
    expect(endingRound.portfolio.imageVersions.some(version => version.recordOrigin === "lesson5-upload")).toBe(false)
    expect(canEnterModule2Lesson5ReadThrough(endingRound.portfolio)).toBe(true)

    const noted = mustPortfolio(setModule2Lesson5ReadThroughText(
      endingRound.portfolio,
      "遮住字以后，四格还能从关灯读到发现线索。",
    ))
    const finished = mustPortfolio(confirmModule2Lesson5ReadThrough(noted, LATER))
    expect(finished.lesson5?.completed).toBe(true)
    expect(finished.lesson5?.completionSnapshot?.initialPanels.openingVersionId).toBe("open-1")
    const roundTrip = decodeModule2Portfolio(JSON.parse(JSON.stringify(finished)))
    expect(roundTrip.ok).toBe(true)
    if (!roundTrip.ok) return
    expect(roundTrip.value.lesson5?.completed).toBe(true)
    expect(roundTrip.value.lesson4?.check1.text).toBe(finished.lesson4?.check1.text)
  })
})

describe("课时 5 换图后，第四课 Check 1 仍在", () => {
  it("换掉转以后，用初版重算第四课仍然完成，新上传不迫使单版格重做对比", async () => {
    let portfolio = await startedLesson5()
    const originalTurn = portfolio.selectedVersions.turn
    const originalCheck1 = portfolio.lesson4?.check1.selectedPanels
    if (!originalTurn || !originalCheck1) throw new Error("缺少转或 Check 1")
    portfolio = addLesson5Version(portfolio, "turn", "turn-new", asset("t2"), originalTurn)
    portfolio = mustPortfolio(setModule2Lesson5ActiveDraft(portfolio, { slot: "turn" }, NOW))
    portfolio = mustPortfolio(commitModule2Lesson5Attempt(portfolio, {
      afterVersionId: "turn-new",
      choice: "adopt-attempt",
      ...ROUND,
    }, NOW))
    expect(portfolio.selectedVersions.turn).toBe("turn-new")
    expect(portfolio.lesson4?.check1.selectedPanels).toEqual(originalCheck1)
    expect(computeModule2Lesson4Gates(portfolio).completed).toBe(true)
    expect(countModule2Lesson4ReadablePanelVersions(portfolio, "turn")).toBe(1)
    const projected = projectPortfolioAtLesson4Baseline(portfolio)
    expect(projected.selectedVersions.turn).toBe(originalTurn)
    expect(portfolio.selectedVersions.turn).toBe("turn-new")
    expect(portfolio.lesson5?.reviewNeeded).toEqual({
      source: false,
      lesson3Confirmation: false,
      check1: false,
      baselineImages: false,
    })
  })

  it("A 到 B 再 B 到 C，第二轮选回 B 仍计 2 轮；同主图的两个版本不计", async () => {
    let portfolio = await startedLesson5()
    const openingA = portfolio.selectedVersions.opening
    if (!openingA) throw new Error("缺少起图")
    portfolio = addLesson5Version(portfolio, "opening", "open-b", asset("b1"), openingA)
    portfolio = addLesson5Version(portfolio, "opening", "open-c", asset("c1"), "open-b")
    portfolio = addLesson5Version(portfolio, "development", "dev-same-1", asset("d1"), portfolio.selectedVersions.development ?? "")
    portfolio = addLesson5Version(portfolio, "development", "dev-same-2", asset("d1"), portfolio.selectedVersions.development ?? "")
    const same = verifyModule2Lesson5HistoricalRound(portfolio, {
      reclaimSourceKey: scanModule2Lesson5HistoricalCandidates(portfolio).candidates.find(item =>
        item.leftVersionId === "dev-same-1" && item.rightVersionId === "dev-same-2"
        || item.leftVersionId === "dev-same-2" && item.rightVersionId === "dev-same-1",
      )?.reclaimSourceKey ?? "",
      beforeVersionId: "dev-same-1",
      afterVersionId: "dev-same-2",
      ...ROUND,
      selectedVersionId: "dev-same-1",
    }, NOW)
    expect(same.ok && same.outcome).toBe("same-image")
    expect(countModule2Lesson3PanelVersions(portfolio, "opening")).toBe(1)

    portfolio = mustPortfolio(setModule2Lesson5ActiveDraft(portfolio, { slot: "opening" }, NOW))
    portfolio = mustPortfolio(commitModule2Lesson5Attempt(portfolio, {
      afterVersionId: "open-b",
      choice: "adopt-attempt",
      ...ROUND,
    }, NOW))
    portfolio = mustPortfolio(setModule2Lesson5ActiveDraft(portfolio, { slot: "opening" }, LATER))
    portfolio = mustPortfolio(commitModule2Lesson5Attempt(portfolio, {
      afterVersionId: "open-c",
      choice: "keep-before",
      problem: "第二次把窗外的树枝收小后，人物反而更清楚",
      changedConditions: "只改树枝的大小，不改已经收窄的窗光",
      evidence: "人物轮廓没有被树枝挡住",
      choiceReason: "所以保留上一张已经改好光线的画面",
    }, LATER))
    expect(portfolio.selectedVersions.opening).toBe("open-b")
    expect(listCountedLesson5Rounds(portfolio)).toHaveLength(2)
    expect(computeModule2Lesson4Gates(portfolio).completed).toBe(true)
    expect(portfolio.lesson4?.check1.selectedPanels?.openingVersionId).toBe(openingA)
    expect(canEnterModule2Lesson5ReadThrough(portfolio)).toBe(true)
  })
})

describe("上游真的变了才要求复核，课时 5 自己的换图不算", () => {
  it("换了小说来源后保留草稿，不把课时 5 已换的图当成来源失效", async () => {
    let portfolio = await startedLesson5()
    portfolio = addLesson5Version(portfolio, "opening", "open-kept", asset("k1"), portfolio.selectedVersions.opening ?? "")
    portfolio = mustPortfolio(setModule2Lesson5ActiveDraft(portfolio, {
      slot: "opening",
      problem: "窗边太亮",
    }, NOW))
    portfolio = mustPortfolio(commitModule2Lesson5Attempt(portfolio, {
      afterVersionId: "open-kept",
      choice: "adopt-attempt",
      ...ROUND,
    }, NOW))
    expect(syncModule2Lesson5Flags(portfolio).lesson5?.reviewNeeded.source).toBe(false)

    const drafted = mustPortfolio(setModule2Lesson5ActiveDraft(portfolio, {
      slot: "turn",
      problem: "转的动作看不清",
    }, LATER))
    const changed = syncModule2Lesson5Flags({
      ...drafted,
      sourceSnapshot: drafted.sourceSnapshot ? { ...drafted.sourceSnapshot, id: "src-another-story" } : null,
    })
    expect(changed.lesson5?.reviewNeeded.source).toBe(true)
    expect(changed.lesson5?.activeDraft?.problem).toBe("转的动作看不清")
    expect(changed.iterations.map(item => item.id)).toEqual(drafted.iterations.map(item => item.id))
    expect(changed.lesson5?.roundBindings).toHaveLength(drafted.lesson5?.roundBindings.length)
  })
})

describe("出图轮次不会被重进覆盖，依据变了必须明确选择", () => {
  it("重复记下同一轮会保留原依据；当前选图变了却不说明，就不能上传", async () => {
    const started = await startedLesson5()
    const first = rememberModule2Lesson5GenerationRound(started, "opening", NOW)
    expect(first.ok && first.outcome).toBe("recorded")
    if (!first.ok) return
    const roundId = first.portfolio.lesson5?.pendingGenerationRound?.roundId
    const again = rememberModule2Lesson5GenerationRound(first.portfolio, "turn", LATER)
    expect(again.ok && again.outcome).toBe("kept")
    if (!again.ok) return
    expect(again.portfolio.lesson5?.pendingGenerationRound?.roundId).toBe(roundId)
    expect(again.portfolio.lesson5?.pendingGenerationRound?.slot).toBe("opening")

    const other = addLesson5Version(first.portfolio, "opening", "open-now", asset("n1"), "open-1")
    const drifted = {
      ...other,
      selectedVersions: { ...other.selectedVersions, opening: "open-now" },
    }
    expect(inspectModule2Lesson5RoundDrift(drifted).status).toBe("drifted")
    const missingDecision = validateAndFreezeModule2Lesson5UploadInput(drifted, {
      slot: "opening",
      prompt: "按哪一轮保存还没说",
      promptConfirmedAt: LATER,
      attachedAssetIds: [],
      noReferenceAttached: true,
    })
    expect(missingDecision.ok).toBe(false)
    const kept = validateAndFreezeModule2Lesson5UploadInput(drifted, {
      slot: "opening",
      prompt: "按当时的起图保存",
      promptConfirmedAt: LATER,
      attachedAssetIds: [],
      noReferenceAttached: true,
      roundDecision: "keep-original-round",
    })
    expect(kept.ok).toBe(true)
    if (!kept.ok) return
    expect(kept.value.lesson5Context.beforeVersionId).toBe("open-1")
    expect(kept.value.origin).toBe("lesson5-upload")
    const restarted = validateAndFreezeModule2Lesson5UploadInput(drifted, {
      slot: "opening",
      prompt: "改用现在这张起图重新准备",
      promptConfirmedAt: LATER,
      attachedAssetIds: [],
      noReferenceAttached: true,
      roundDecision: "start-new-round",
    })
    expect(restarted.ok).toBe(true)
    if (!restarted.ok) return
    expect(restarted.value.lesson5Context.beforeVersionId).toBe("open-now")
  })
})
