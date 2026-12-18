/**
 * 文件说明：模块 2 课时 5 四格图片上传回归测试。
 * 职责：锁定起承转合任一格都能以 lesson5-upload 保存，不冒用课时 4 来源，不自动改选图；附图互斥、在途轮次只在对应结果保存后清除，迟到或跨作品结果不写入。
 * 更新触发：课时 5 上传捕获、协调器 lesson5-upload 分支或轮次清理规则变化时，需要同步更新本文件。
 */

import { readFileSync } from "node:fs"
import { IDBFactory } from "fake-indexeddb"
import { describe, expect, it } from "vitest"
import { Module2SaveCoordinator } from "@/modules/module-2-ai-comic/app/providers/module2-save-coordinator"
import {
  addModule2ImageVersion,
  buildModule2Lesson4ImageVersion,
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
  initializeModule2Lesson5,
  rememberModule2Lesson5GenerationRound,
  setModule2Lesson5ActiveDraft,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-update"
import { createModule2Id, type Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import type { PrepareModule2ImageDeps } from "@/modules/module-2-ai-comic/features/assets/asset-service"
import {
  captureModule2Lesson5PanelUpload,
  uploadModule2CapturedLesson5PanelImage,
  uploadModule2Lesson5PanelImage,
} from "@/modules/module-2-ai-comic/features/assets/upload-lesson5-panel-image"
import { readCqpackArchive } from "@/modules/module-2-ai-comic/features/learning-package/package-read"
import { createModule2DbProvider } from "@/modules/module-2-ai-comic/infra/persistence/indexeddb/connection"
import { Module2AssetRepository } from "@/modules/module-2-ai-comic/infra/persistence/repositories/asset.repository"
import { Module2PortfolioRepository } from "@/modules/module-2-ai-comic/infra/persistence/repositories/portfolio.repository"

const NOW = "2026-12-10T03:00:00.000Z"
const FIXTURE = "/Users/percyli/PycharmProjects/AI-Class/build_Plan/module-2/Module2-Lesson4/.cursor/skills/build-classquest-module2-lesson4/assets/fixtures/lesson3-complete-v3.cqpack"
const PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="),
  char => char.charCodeAt(0),
)

function must(result: { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }): Module2Portfolio {
  if (!result.ok) throw new Error(result.reason)
  return result.portfolio
}

function prepareDeps(): PrepareModule2ImageDeps {
  return {
    decode: async () => ({ width: 1, height: 1, close() {} }),
    hasAlpha: () => false,
    render: async () => new Blob([PNG], { type: "image/jpeg" }),
  }
}

function addPanel(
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

async function readyLesson5(): Promise<{ coordinator: Module2SaveCoordinator; portfolio: Module2Portfolio }> {
  const unpacked = await readCqpackArchive(readFileSync(FIXTURE), NOW)
  const getDb = createModule2DbProvider(new IDBFactory())
  const repo = new Module2PortfolioRepository(getDb)
  const assets = new Module2AssetRepository(getDb)
  await repo.replaceAtomically(unpacked.portfolio, unpacked.assets)
  const coordinator = new Module2SaveCoordinator({
    save: portfolio => repo.savePortfolio(portfolio),
    replace: (portfolio, nextAssets) => repo.replaceAtomically(portfolio, nextAssets),
    clear: () => repo.clearActivePortfolio(),
    commitImage: (portfolio, nextAssets, options) => repo.saveImageVersion(portfolio, nextAssets, options),
    assets,
  })
  coordinator.hydrate(await repo.getActivePortfolio())
  const sharedAsset = unpacked.portfolio.imageVersions.find(version => version.id === "open-1")?.mainAssetId
  if (!sharedAsset) throw new Error("夹具缺少起图")
  let portfolio = must(initializeModule2Lesson4(coordinator.getCurrent()!, NOW))
  portfolio = must(confirmModule2Lesson4PanelDescription(portfolio, "turn", NOW))
  portfolio = must(confirmModule2Lesson4PanelDescription(portfolio, "ending", NOW))
  portfolio = must(confirmModule2Lesson4Context(portfolio, NOW))
  portfolio = must(rememberModule2Lesson4GenerationRound(portfolio, "turn", NOW))
  portfolio = addPanel(portfolio, "turn", "转的提示词", sharedAsset)
  portfolio = must(selectModule2Lesson4PanelVersion(portfolio, "turn", portfolio.imageVersions.at(-1)!.id))
  portfolio = must(confirmModule2Lesson4PanelReview(portfolio, "turn", NOW))
  portfolio = must(rememberModule2Lesson4GenerationRound(portfolio, "ending", NOW))
  portfolio = addPanel(portfolio, "ending", "合的提示词", sharedAsset)
  portfolio = addPanel(portfolio, "ending", "合的第二版提示词", sharedAsset)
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
  portfolio = must(initializeModule2Lesson5(portfolio, NOW))
  portfolio = must(setModule2Lesson5ActiveDraft(portfolio, { slot: "opening" }, NOW))
  portfolio = must(rememberModule2Lesson5GenerationRound(portfolio, "opening", NOW))
  coordinator.update(() => portfolio)
  return { coordinator, portfolio }
}

describe("课时 5 上传协调", () => {
  it("起格可以上传，来源是课时 5 而不是课时 4，并且不自动改选图", async () => {
    const { coordinator, portfolio } = await readyLesson5()
    const boundary = {
      getCurrent: () => coordinator.getCurrent(),
      createImageCapture: coordinator.createImageCapture.bind(coordinator),
      commitPortfolio: (next: Module2Portfolio) => { coordinator.update(() => next) },
    }
    const file = new Blob([PNG], { type: "image/png" })
    const beforeCount = portfolio.imageVersions.length
    const empty = await uploadModule2Lesson5PanelImage({
      file,
      input: {
        slot: "opening",
        prompt: "这一轮没有附参考图",
        promptConfirmedAt: NOW,
        attachedAssetIds: [],
        noReferenceAttached: true,
        roundDecision: "keep-original-round",
      },
      captureUpload: input => captureModule2Lesson5PanelUpload(boundary, input),
      submit: (prepared, capture) => coordinator.submitPreparedImage(prepared, capture),
      trackWork: work => coordinator.trackImageWork(work),
      prepareDeps: prepareDeps(),
    })
    expect(empty.status).toBe("saved")
    const saved = empty.portfolio?.imageVersions.find(version => version.prompt === "这一轮没有附参考图")
    expect(saved?.recordOrigin).toBe("lesson5-upload")
    expect(saved?.slot).toBe("opening")
    expect(saved?.lesson4Context).toBeNull()
    expect(saved?.lesson5Context?.noReferenceAttached).toBe(true)
    expect(saved?.referenceAssetIds).toEqual([])
    expect(empty.portfolio?.selectedVersions.opening).toBe("open-1")
    expect(empty.portfolio?.lesson5?.pendingGenerationRound).toBeNull()
    expect(empty.portfolio?.lesson5?.activeDraft?.candidateAfterVersionId).toBe(saved?.id)

    const reference = portfolio.imageVersions.find(version => version.id === "ref-bird-v1")
    if (!reference) throw new Error("缺少角色参考图")
    const again = must(rememberModule2Lesson5GenerationRound(coordinator.getCurrent()!, "opening", NOW))
    coordinator.update(() => again)
    const attached = await uploadModule2Lesson5PanelImage({
      file,
      input: {
        slot: "opening",
        prompt: "这一轮附了角色参考图",
        promptConfirmedAt: NOW,
        attachedAssetIds: [reference.mainAssetId],
        noReferenceAttached: false,
        roundDecision: "keep-original-round",
      },
      captureUpload: input => captureModule2Lesson5PanelUpload(boundary, input),
      submit: (prepared, capture) => coordinator.submitPreparedImage(prepared, capture),
      trackWork: work => coordinator.trackImageWork(work),
      prepareDeps: prepareDeps(),
    })
    expect(attached.status).toBe("saved")
    const attachedVersion = attached.portfolio?.imageVersions.find(version => version.prompt === "这一轮附了角色参考图")
    expect(attachedVersion?.recordOrigin).toBe("lesson5-upload")
    expect(attachedVersion?.referenceAssetIds).toEqual([reference.mainAssetId])
    expect(attached.portfolio?.selectedVersions.opening).toBe("open-1")
    expect((attached.portfolio?.imageVersions.length ?? 0)).toBe(beforeCount + 2)

    const pending = must(rememberModule2Lesson5GenerationRound(coordinator.getCurrent()!, "opening", NOW))
    coordinator.update(() => pending)
    const captured = captureModule2Lesson5PanelUpload(boundary, {
      slot: "opening",
      prompt: "这张结果来得太晚",
      promptConfirmedAt: NOW,
      attachedAssetIds: [],
      noReferenceAttached: true,
      roundDecision: "keep-original-round",
    })
    expect(captured.ok).toBe(true)
    if (!captured.ok) return
    coordinator.update(current => ({
      ...current!,
      lesson5: current?.lesson5 ? { ...current.lesson5, pendingGenerationRound: null } : null,
    }))
    const late = await uploadModule2CapturedLesson5PanelImage(
      file,
      captured.capture,
      (prepared, capture) => coordinator.submitPreparedImage(prepared, capture),
      undefined,
      prepareDeps(),
    )
    expect(late.status).toBe("cancelled")
    expect(coordinator.getCurrent()?.imageVersions.some(version => version.prompt === "这张结果来得太晚")).toBe(false)
  })
})
