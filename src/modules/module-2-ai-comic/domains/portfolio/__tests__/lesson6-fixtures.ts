/**
 * 文件说明：课时 6 虚构学生档案夹具，共用课时 4 的 v3 学习包。
 * 职责：用真实上传、选定、核对和连读操作逐步构建档案。默认资产编号只供纯判断，打包时传入实际图片散列。
 * 更新触发：前课的上传、计轮、草稿和初版核对规则变化时同步调整。
 */

/// <reference types="node" />

import { readFileSync } from "node:fs"
import { readCqpackArchive } from "../../../features/learning-package/package-read"
import {
  addModule2ImageVersion,
  buildModule2Lesson4ImageVersion,
  buildModule2Lesson5ImageVersion,
  validateAndFreezeModule2Lesson4UploadInput,
  validateAndFreezeModule2Lesson5UploadInput,
} from "../image-versions"
import { pointerFromRoundSource } from "../lesson4-selectors"
import {
  confirmModule2Lesson4Check1,
  confirmModule2Lesson4Context,
  confirmModule2Lesson4PanelDescription,
  confirmModule2Lesson4PanelReview,
  initializeModule2Lesson4,
  rememberModule2Lesson4GenerationRound,
  selectModule2Lesson4PanelVersion,
} from "../lesson4-update"
import {
  commitModule2Lesson5Attempt,
  confirmModule2Lesson5ReadThrough,
  initializeModule2Lesson5,
  rememberModule2Lesson5GenerationRound,
  setModule2Lesson5ActiveDraft,
  setModule2Lesson5ReadThroughText,
} from "../lesson5-update"
import type { AssetId, Lesson4PanelSlot, Module2Portfolio } from "../types"

const NOW = "2026-12-17T02:00:00.000Z"
const V3 = "../build_Plan/module-2/Module2-Lesson4/.cursor/skills/build-classquest-module2-lesson4/assets/fixtures/lesson3-complete-v3.cqpack"
const DEFAULT_IDS = {
  turn: "sha256:" + "11".repeat(32),
  ending: "sha256:" + "22".repeat(32),
  turnB: "sha256:" + "33".repeat(32),
  turnC: "sha256:" + "44".repeat(32),
}

export function loadLesson6Source() {
  return readCqpackArchive(readFileSync(V3), NOW)
}

function updated(result: { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }) {
  if (!result.ok) throw new Error(result.reason)
  return result.portfolio
}

function addInitialPanel(input: Module2Portfolio, slot: Lesson4PanelSlot, asset: AssetId) {
  const portfolio = updated(rememberModule2Lesson4GenerationRound(input, slot, NOW))
  const round = portfolio.lesson4?.panels[slot].pendingGenerationRound
  if (!round) throw new Error("缺少初版出图轮次")
  const prompt = slot === "turn" ? "发条鸟展开翅膀" : "发条鸟飞向阁楼的窗外"
  const frozen = validateAndFreezeModule2Lesson4UploadInput(portfolio, {
    slot, prompt, promptConfirmedAt: NOW,
    attachedSources: round.availableSources.map(pointerFromRoundSource),
    roundDecision: "keep-original-round",
  })
  if (!frozen.ok) throw new Error(frozen.message)
  const version = buildModule2Lesson4ImageVersion({
    id: "fixture-" + slot, slot,
    sourceSnapshotId: frozen.value.sourceSnapshotId,
    mainAssetId: asset, originalAssetId: asset,
    prompt, promptConfirmedAt: NOW, createdAt: NOW, toolLabel: "测试工具", note: "",
    lesson4Context: frozen.value.lesson4Context,
  })
  const added = addModule2ImageVersion(frozen.portfolio, version).portfolio
  const selected = updated(selectModule2Lesson4PanelVersion(added, slot, version.id))
  return updated(confirmModule2Lesson4PanelReview(selected, slot, NOW))
}

function reviseTurn(input: Module2Portfolio, asset: AssetId, adopt: boolean) {
  const slot = "turn"
  const now = adopt ? "2026-12-17T02:10:00.000Z" : "2026-12-17T02:20:00.000Z"
  const round = adopt ? {
    problem: "发条鸟的翅膀被木箱挡住了",
    changedConditions: "把木箱挪到发条鸟身后",
    evidence: "现在能看清两侧展开的翅膀",
    choiceReason: "读者能看出发条鸟要飞起来了",
  } : {
    problem: "阁楼的窗户和翅膀靠得太近",
    changedConditions: "将窗户向画面右边移一点",
    evidence: "移动后右侧只剩下半扇窗户",
    choiceReason: "前一张的完整窗户能指明飞行方向",
  }
  const draft = updated(setModule2Lesson5ActiveDraft(input, { slot, ...round }, now))
  const prepared = updated(rememberModule2Lesson5GenerationRound(draft, slot, now))
  const prompt = round.changedConditions
  const frozen = validateAndFreezeModule2Lesson5UploadInput(prepared, {
    slot, prompt, promptConfirmedAt: now, attachedAssetIds: [], noReferenceAttached: true,
  })
  if (!frozen.ok) throw new Error(frozen.message)
  const version = buildModule2Lesson5ImageVersion({
    id: adopt ? "fixture-turn-b" : "fixture-turn-c", slot,
    sourceSnapshotId: frozen.value.sourceSnapshotId,
    mainAssetId: asset, originalAssetId: asset,
    prompt, promptConfirmedAt: now, createdAt: now, toolLabel: "测试工具", note: "",
    lesson5Context: frozen.value.lesson5Context,
  })
  const added = addModule2ImageVersion(frozen.portfolio, version).portfolio
  return updated(commitModule2Lesson5Attempt(added, {
    afterVersionId: version.id, choice: adopt ? "adopt-attempt" : "keep-before", ...round,
  }, now))
}

export type Lesson6FixtureStage = "unstarted" | "zero" | "one" | "two" | "complete"

export async function makeLesson6Portfolio(
  stage: Lesson6FixtureStage = "unstarted",
  ids: typeof DEFAULT_IDS = DEFAULT_IDS,
): Promise<Module2Portfolio> {
  const source = await loadLesson6Source()
  let portfolio = updated(initializeModule2Lesson4(source.portfolio, NOW))
  portfolio = updated(confirmModule2Lesson4PanelDescription(portfolio, "turn", NOW))
  portfolio = updated(confirmModule2Lesson4PanelDescription(portfolio, "ending", NOW))
  portfolio = updated(confirmModule2Lesson4Context(portfolio, NOW))
  portfolio = addInitialPanel(portfolio, "turn", ids.turn)
  portfolio = addInitialPanel(portfolio, "ending", ids.ending)
  portfolio = updated(confirmModule2Lesson4Check1(portfolio, {
    text: "能从翅膀展开读到发条鸟飞出窗户。",
  }, NOW))
  if (stage === "unstarted") return portfolio
  portfolio = updated(initializeModule2Lesson5(portfolio, NOW))
  if (stage === "zero") return portfolio
  portfolio = reviseTurn(portfolio, ids.turnB, true)
  if (stage === "one") return portfolio
  portfolio = reviseTurn(portfolio, ids.turnC, false)
  if (stage === "two") return portfolio
  portfolio = updated(setModule2Lesson5ReadThroughText(portfolio, "修改后，发条鸟的飞行方向更清楚了。"))
  return updated(confirmModule2Lesson5ReadThrough(portfolio, "2026-12-17T02:30:00.000Z"))
}
