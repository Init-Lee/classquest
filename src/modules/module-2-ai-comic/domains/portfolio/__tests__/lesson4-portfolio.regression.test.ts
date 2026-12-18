/**
 * 文件说明：模块 2 课时 4 数据契约回归测试。
 * 职责：锁定 v3 夹具迁到 v4、转/合来源白名单、同图多来源可追溯、出图轮次保留、上游失效不删图，以及不可读主图不计入多版对比。不覆盖学生页面。
 * 更新触发：schema v4、迁移链、课时 4 选择器或上传轮次规则变化时，需要同步更新本文件。
 */

import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { readCqpackArchive } from "@/modules/module-2-ai-comic/features/learning-package/package-read"
import {
  addModule2ImageVersion,
  buildModule2Lesson4ImageVersion,
  validateAndFreezeModule2Lesson4UploadInput,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import {
  computeModule2Lesson4Gates,
  countModule2Lesson4ReadablePanelVersions,
  getModule2Lesson4CandidateVersions,
  pointerFromRoundSource,
  verifyLesson4CriticalAssetsOnce,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  confirmModule2Lesson4Check1,
  confirmModule2Lesson4Context,
  confirmModule2Lesson4PanelDescription,
  confirmModule2Lesson4PanelReview,
  describeModule2Lesson4RoundDrift,
  initializeModule2Lesson4,
  rememberModule2Lesson4GenerationRound,
  resolveModule2Lesson4UploadBasis,
  selectModule2Lesson4PanelVersion,
  syncModule2Lesson4Flags,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import { decodeModule2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/validate"
import {
  createModule2Id,
  type Lesson4GenerationRoundBasis,
  type Lesson4PanelSlot,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

const NOW = "2026-11-26T02:00:00.000Z"
const LATER = "2026-11-26T02:30:00.000Z"
const FIXTURE = "/Users/percyli/PycharmProjects/AI-Class/build_Plan/module-2/Module2-Lesson4/.cursor/skills/build-classquest-module2-lesson4/assets/fixtures/lesson3-complete-v3.cqpack"

function mustPortfolio(result: { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }): Module2Portfolio {
  if (!result.ok) throw new Error(result.reason)
  return result.portfolio
}

async function loadFixture(): Promise<Module2Portfolio> {
  const bytes = readFileSync(FIXTURE)
  const unpacked = await readCqpackArchive(bytes, NOW)
  return unpacked.portfolio
}

function roundOf(portfolio: Module2Portfolio, slot: Lesson4PanelSlot): Lesson4GenerationRoundBasis {
  const round = portfolio.lesson4?.panels[slot].pendingGenerationRound
  if (!round) throw new Error(`缺少 ${slot} 的出图轮次`)
  return round
}

function addPanelVersion(
  portfolio: Module2Portfolio,
  slot: Lesson4PanelSlot,
  prompt: string,
  mainAssetId: string,
): Module2Portfolio {
  const frozen = validateAndFreezeModule2Lesson4UploadInput(portfolio, {
    slot,
    prompt,
    promptConfirmedAt: NOW,
    attachedSources: roundOf(portfolio, slot).availableSources.map(pointerFromRoundSource),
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

describe("A01 课时 3 完成夹具迁入 v6", () => {
  it("导入后前三课、选图和旧来源保持原样，课时 4 为空", async () => {
    const portfolio = await loadFixture()
    expect(portfolio.schemaVersion).toBe(6)
    expect(portfolio.lesson5).toBeNull()
    expect(portfolio.lesson6).toBeNull()
    expect(portfolio.lesson1.completed).toBe(true)
    expect(portfolio.lesson2?.completed).toBe(true)
    expect(portfolio.lesson3?.completed).toBe(true)
    expect(portfolio.lesson4).toBeNull()
    expect(portfolio.sourceSnapshot?.storyTitle).toBe("阁楼里的发条鸟")
    expect(portfolio.student).toEqual({
      studentName: "测试样例",
      clazz: "初一（4）班",
      classSeatCode: "0418",
    })
    expect(portfolio.selectedVersions).toMatchObject({
      "character-reference": "ref-bird-v1",
      opening: "open-1",
      development: "dev-1",
    })
    expect(portfolio.selectedVersions.turn).toBeUndefined()
    expect(portfolio.selectedVersions.ending).toBeUndefined()
    expect(portfolio.imageVersions.map(version => [version.id, version.recordOrigin, version.lesson4Context])).toEqual([
      ["ref-bird-v1", "lesson2-upload", null],
      ["open-1", "lesson3-upload", null],
      ["dev-1", "lesson3-upload", null],
    ])
  })

  it("高于 v6 的档案被拒绝，且不改输入对象", async () => {
    const portfolio = await loadFixture()
    const future = { ...portfolio, schemaVersion: 7, extra: { keep: true } }
    const before = JSON.stringify(future)
    const result = decodeModule2Portfolio(future)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toBe("future-version")
    expect(JSON.stringify(future)).toBe(before)
  })
})

describe("A02 / A03 来源、轮次和选图", () => {
  it("转只有三种来源，合可以带上转；同二进制仍能分清槽位；选图只写在根上", async () => {
    let portfolio = mustPortfolio(initializeModule2Lesson4(await loadFixture(), NOW))
    portfolio = mustPortfolio(confirmModule2Lesson4PanelDescription(portfolio, "turn", NOW))
    portfolio = mustPortfolio(confirmModule2Lesson4PanelDescription(portfolio, "ending", NOW))
    portfolio = mustPortfolio(confirmModule2Lesson4Context(portfolio, NOW))
    portfolio = mustPortfolio(rememberModule2Lesson4GenerationRound(portfolio, "turn", NOW))
    const turnRoles = roundOf(portfolio, "turn").availableSources.map(source => source.role)
    expect(turnRoles).toEqual(["character-reference", "opening", "development"])

    const reference = portfolio.imageVersions.find(version => version.id === "ref-bird-v1")
    const opening = portfolio.imageVersions.find(version => version.id === "open-1")
    if (!reference || !opening) throw new Error("夹具缺少参考图或起图")
    const shared = {
      ...portfolio,
      imageVersions: portfolio.imageVersions.map(version =>
        version.id === "open-1" ? { ...version, mainAssetId: reference.mainAssetId } : version,
      ),
    }
    const retargeted = mustPortfolio(resolveModule2Lesson4UploadBasis(shared, "turn", "start-new-round", LATER))
    const sources = roundOf(retargeted, "turn").availableSources
    const character = sources.find(source => source.role === "character-reference")
    const openingSource = sources.find(source => source.role === "opening")
    expect(character?.mainAssetId).toBe(openingSource?.mainAssetId)
    const frozen = validateAndFreezeModule2Lesson4UploadInput(retargeted, {
      slot: "turn",
      prompt: "按角色和起图一起画的转",
      promptConfirmedAt: LATER,
      attachedSources: [character, openingSource].filter(item => item !== undefined).map(pointerFromRoundSource),
      roundDecision: "keep-original-round",
    })
    expect(frozen.ok).toBe(true)
    if (!frozen.ok) return
    expect(frozen.value.referenceAssetIds).toEqual([reference.mainAssetId])
    expect(frozen.value.lesson4Context.attachedSources.map(source => source.role)).toEqual([
      "character-reference",
      "opening",
    ])
    const saved = addModule2ImageVersion(frozen.portfolio, buildModule2Lesson4ImageVersion({
      id: "turn-shared",
      slot: "turn",
      sourceSnapshotId: frozen.value.sourceSnapshotId,
      mainAssetId: `sha256:${"ab".repeat(32)}`,
      originalAssetId: `sha256:${"ab".repeat(32)}`,
      prompt: frozen.value.prompt,
      promptConfirmedAt: LATER,
      createdAt: LATER,
      toolLabel: "",
      note: "",
      lesson4Context: frozen.value.lesson4Context,
    })).portfolio
    const selected = mustPortfolio(selectModule2Lesson4PanelVersion(saved, "turn", "turn-shared"))
    expect(selected.selectedVersions.turn).toBe("turn-shared")
    expect(selected.lesson4?.panelReviews.turn).toBeNull()
    const decoded = decodeModule2Portfolio(JSON.parse(JSON.stringify(selected)))
    expect(decoded.ok).toBe(true)

    const self = validateAndFreezeModule2Lesson4UploadInput(selected, {
      slot: "turn",
      prompt: "不该带上自己",
      promptConfirmedAt: LATER,
      attachedSources: [{ role: "turn", slot: "turn", versionId: "turn-shared", assetId: `sha256:${"ab".repeat(32)}` }],
      roundDecision: "keep-original-round",
    })
    expect(self.ok).toBe(false)
  })

  it("重新进入生成不覆盖未核对轮次；改选转之后可以按旧轮保存，也可以明确另开一轮", async () => {
    let portfolio = mustPortfolio(initializeModule2Lesson4(await loadFixture(), NOW))
    portfolio = mustPortfolio(confirmModule2Lesson4PanelDescription(portfolio, "turn", NOW))
    portfolio = mustPortfolio(confirmModule2Lesson4PanelDescription(portfolio, "ending", NOW))
    portfolio = mustPortfolio(confirmModule2Lesson4Context(portfolio, NOW))
    portfolio = mustPortfolio(rememberModule2Lesson4GenerationRound(portfolio, "turn", NOW))
    const turnAsset = `sha256:${"cd".repeat(32)}`
    portfolio = addPanelVersion(portfolio, "turn", "转 A 的提示词", turnAsset)
    portfolio = mustPortfolio(selectModule2Lesson4PanelVersion(portfolio, "turn", portfolio.imageVersions.at(-1)!.id))
    portfolio = mustPortfolio(confirmModule2Lesson4PanelReview(portfolio, "turn", NOW))
    portfolio = mustPortfolio(rememberModule2Lesson4GenerationRound(portfolio, "ending", NOW))
    const endingRoundId = roundOf(portfolio, "ending").roundId
    const turnA = portfolio.selectedVersions.turn
    const kept = mustPortfolio(rememberModule2Lesson4GenerationRound(portfolio, "ending", LATER))
    expect(roundOf(kept, "ending").roundId).toBe(endingRoundId)

    const turnBAsset = `sha256:${"ef".repeat(32)}`
    const withTurnB = addPanelVersion(portfolio, "turn", "转 B 的提示词", turnBAsset)
    const turnB = withTurnB.imageVersions.at(-1)!.id
    const switched = mustPortfolio(selectModule2Lesson4PanelVersion(withTurnB, "turn", turnB))
    const drift = describeModule2Lesson4RoundDrift(switched, "ending")
    expect(drift.status).toBe("drifted")
    expect(drift.message).toContain(String(turnA))
    expect(drift.message).toContain(turnB)
    const silent = validateAndFreezeModule2Lesson4UploadInput(switched, {
      slot: "ending",
      prompt: "不能静默改成新的转",
      promptConfirmedAt: LATER,
      attachedSources: [],
    })
    expect(silent.ok).toBe(false)
    const original = validateAndFreezeModule2Lesson4UploadInput(switched, {
      slot: "ending",
      prompt: "按转 A 保存的合",
      promptConfirmedAt: LATER,
      attachedSources: roundOf(switched, "ending").availableSources
        .filter(source => source.role === "turn")
        .map(pointerFromRoundSource),
      roundDecision: "keep-original-round",
    })
    expect(original.ok).toBe(true)
    if (!original.ok) return
    expect(original.value.lesson4Context.attachedSources[0]?.versionId).toBe(turnA)
    expect(original.portfolio.lesson4?.panels.ending.pendingGenerationRound?.roundId).toBe(endingRoundId)
    const restarted = mustPortfolio(resolveModule2Lesson4UploadBasis(switched, "ending", "start-new-round", LATER))
    expect(roundOf(restarted, "ending").roundId).not.toBe(endingRoundId)
    expect(roundOf(restarted, "ending").availableSources.find(source => source.role === "turn")?.versionId).toBe(turnB)
  })
})

describe("A06 失效只撤回完成，不删已上传的图", () => {
  async function completedDraft(): Promise<Module2Portfolio> {
    let portfolio = mustPortfolio(initializeModule2Lesson4(await loadFixture(), NOW))
    portfolio = mustPortfolio(confirmModule2Lesson4PanelDescription(portfolio, "turn", NOW))
    portfolio = mustPortfolio(confirmModule2Lesson4PanelDescription(portfolio, "ending", NOW))
    portfolio = mustPortfolio(confirmModule2Lesson4Context(portfolio, NOW))
    portfolio = mustPortfolio(rememberModule2Lesson4GenerationRound(portfolio, "turn", NOW))
    portfolio = addPanelVersion(portfolio, "turn", "转的提示词", `sha256:${"11".repeat(32)}`)
    portfolio = mustPortfolio(selectModule2Lesson4PanelVersion(portfolio, "turn", portfolio.imageVersions.at(-1)!.id))
    portfolio = mustPortfolio(confirmModule2Lesson4PanelReview(portfolio, "turn", NOW))
    portfolio = mustPortfolio(rememberModule2Lesson4GenerationRound(portfolio, "ending", NOW))
    portfolio = addPanelVersion(portfolio, "ending", "合的提示词", `sha256:${"22".repeat(32)}`)
    portfolio = addPanelVersion(portfolio, "ending", "合的第二版提示词", `sha256:${"33".repeat(32)}`)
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

  it("换故事保留历史图和文字，但清掉越源的转合选图", async () => {
    const done = await completedDraft()
    const imageIds = done.imageVersions.map(version => version.id)
    const narrative = done.lesson4?.panels.ending.sceneDescription
    const switched = syncModule2Lesson4Flags({
      ...done,
      sourceSnapshot: done.sourceSnapshot
        ? { ...done.sourceSnapshot, id: "src-another-story" }
        : null,
    })
    expect(switched.lesson4?.completed).toBe(false)
    expect(switched.lesson4?.reviewNeeded.source).toBe(true)
    expect(switched.lesson4?.panels.ending.sceneDescription).toBe(narrative)
    expect(switched.imageVersions.map(version => version.id)).toEqual(imageIds)
    expect(switched.selectedVersions.turn).toBeUndefined()
    expect(switched.selectedVersions.ending).toBeUndefined()
    expect(switched.selectedVersions.opening).toBe("open-1")
  })

  it("上游改起图只撤回完成并标前格待复核，不删转合图片", async () => {
    const done = await completedDraft()
    const changed = syncModule2Lesson4Flags({
      ...done,
      selectedVersions: { ...done.selectedVersions, opening: "missing-open" },
    })
    expect(changed.lesson4?.completed).toBe(false)
    expect(changed.lesson4?.reviewNeeded.priorPanels).toBe(true)
    expect(changed.imageVersions.filter(version => version.slot === "turn" || version.slot === "ending")).toHaveLength(3)
  })

  it("只改选转时保留合的候选，并让合与 Check 1 待复核；只改合不撤销转", async () => {
    const done = await completedDraft()
    const endingIds = done.imageVersions.filter(version => version.slot === "ending").map(version => version.id)
    const turnAsset = `sha256:${"44".repeat(32)}`
    const withNewTurn = addPanelVersion(
      mustPortfolio(rememberModule2Lesson4GenerationRound(done, "turn", LATER)),
      "turn",
      "另一张转",
      turnAsset,
    )
    const newTurnId = withNewTurn.imageVersions.at(-1)!.id
    const turnChanged = mustPortfolio(selectModule2Lesson4PanelVersion(withNewTurn, "turn", newTurnId))
    expect(turnChanged.selectedVersions.ending).toBe(endingIds[0])
    expect(turnChanged.imageVersions.filter(version => version.slot === "ending").map(version => version.id)).toEqual(endingIds)
    expect(turnChanged.lesson4?.reviewNeeded.endingPanel).toBe(true)
    expect(turnChanged.lesson4?.reviewNeeded.check1).toBe(true)
    expect(computeModule2Lesson4Gates(turnChanged).step2).toBe(false)

    const endingChanged = mustPortfolio(selectModule2Lesson4PanelVersion(done, "ending", endingIds[1]!))
    expect(endingChanged.selectedVersions.turn).toBe(done.selectedVersions.turn)
    expect(computeModule2Lesson4Gates(endingChanged).step2).toBe(true)
    expect(computeModule2Lesson4Gates(endingChanged).step3).toBe(false)
    expect(endingChanged.lesson4?.panelReviews.turn?.versionId).toBe(done.selectedVersions.turn)
  })
})

describe("A11 数据层不把坏图算进有效对比", () => {
  it("同一主图的两个版本仍算两版；不可读主图不计数，完成前重验会指出缺图", async () => {
    let portfolio = mustPortfolio(initializeModule2Lesson4(await loadFixture(), NOW))
    portfolio = mustPortfolio(confirmModule2Lesson4PanelDescription(portfolio, "turn", NOW))
    portfolio = mustPortfolio(confirmModule2Lesson4Context(portfolio, NOW))
    portfolio = mustPortfolio(rememberModule2Lesson4GenerationRound(portfolio, "turn", NOW))
    const sharedAsset = `sha256:${"55".repeat(32)}`
    portfolio = addPanelVersion(portfolio, "turn", "第一版", sharedAsset)
    portfolio = addPanelVersion(portfolio, "turn", "第二版同图", sharedAsset)
    const ids = portfolio.imageVersions.filter(version => version.slot === "turn").map(version => version.id)
    expect(new Set(portfolio.imageVersions.filter(version => version.slot === "turn").map(version => version.mainAssetId)).size).toBe(1)
    expect(countModule2Lesson4ReadablePanelVersions(portfolio, "turn")).toBe(2)
    const readable = new Set(portfolio.assetIds)
    readable.delete(sharedAsset)
    expect(getModule2Lesson4CandidateVersions(portfolio, "turn", { readableAssetIds: readable })).toHaveLength(0)
    portfolio = mustPortfolio(selectModule2Lesson4PanelVersion(portfolio, "turn", ids[0]!))
    const report = verifyLesson4CriticalAssetsOnce(portfolio, { readableAssetIds: readable })
    expect(report.ok).toBe(false)
    expect(report.issues.some(issue => issue.code === "turn")).toBe(true)
    const oldSourceVersion = {
      ...portfolio.imageVersions.find(version => version.slot === "turn")!,
      id: "turn-old-story",
      sourceSnapshotId: "src-old",
    }
    const withOld = { ...portfolio, imageVersions: [...portfolio.imageVersions, oldSourceVersion] }
    expect(countModule2Lesson4ReadablePanelVersions(withOld, "turn")).toBe(2)
    expect(ids).toHaveLength(2)
  })
})
