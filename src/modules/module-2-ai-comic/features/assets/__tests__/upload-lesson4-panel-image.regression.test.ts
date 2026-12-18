/**
 * 文件说明：模块 2 课时 4 转/合图片上传回归测试。
 * 职责：锁定按原轮次上传会留下可追溯的来源，不自动改选图，并在保存成功后清掉这一格还没核对完的轮次。
 * 更新触发：课时 4 上传捕获、协调器 lesson4-upload 分支或轮次清理规则变化时，需要同步更新本文件。
 */

import { readFileSync } from "node:fs"
import { IDBFactory } from "fake-indexeddb"
import { describe, expect, it } from "vitest"
import { Module2SaveCoordinator } from "@/modules/module-2-ai-comic/app/providers/module2-save-coordinator"
import { pointerFromRoundSource } from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  confirmModule2Lesson4Context,
  confirmModule2Lesson4PanelDescription,
  initializeModule2Lesson4,
  rememberModule2Lesson4GenerationRound,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import type { Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import type { PrepareModule2ImageDeps } from "@/modules/module-2-ai-comic/features/assets/asset-service"
import {
  captureModule2Lesson4PanelUpload,
  uploadModule2Lesson4PanelImage,
} from "@/modules/module-2-ai-comic/features/assets/upload-lesson4-panel-image"
import { readCqpackArchive } from "@/modules/module-2-ai-comic/features/learning-package/package-read"
import { createModule2DbProvider } from "@/modules/module-2-ai-comic/infra/persistence/indexeddb/connection"
import { Module2AssetRepository } from "@/modules/module-2-ai-comic/infra/persistence/repositories/asset.repository"
import { Module2PortfolioRepository } from "@/modules/module-2-ai-comic/infra/persistence/repositories/portfolio.repository"

const NOW = "2026-11-26T03:00:00.000Z"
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

describe("课时 4 上传协调", () => {
  it("未附图时参考列表为空；勾选来源后能追溯槽位，并且不自动选定", async () => {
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
    const started = must(initializeModule2Lesson4(coordinator.getCurrent()!, NOW))
    const described = must(confirmModule2Lesson4PanelDescription(started, "turn", NOW))
    const confirmed = must(confirmModule2Lesson4Context(described, NOW))
    const ready = must(rememberModule2Lesson4GenerationRound(confirmed, "turn", NOW))
    coordinator.update(() => ready)

    const opening = ready.lesson4?.panels.turn.pendingGenerationRound?.availableSources.find(source => source.role === "opening")
    if (!opening) throw new Error("缺少起图来源")
    const file = new Blob([PNG], { type: "image/png" })
    const empty = await uploadModule2Lesson4PanelImage({
      file,
      input: {
        slot: "turn",
        prompt: "这一轮没有附参考图",
        promptConfirmedAt: NOW,
        attachedSources: [],
        roundDecision: "keep-original-round",
      },
      captureUpload: input => captureModule2Lesson4PanelUpload(coordinator, input),
      submit: (prepared, capture) => coordinator.submitPreparedImage(prepared, capture),
      trackWork: work => coordinator.trackImageWork(work),
      prepareDeps: prepareDeps(),
    })
    expect(empty.status).toBe("saved")
    const emptyVersion = empty.portfolio?.imageVersions.find(version => version.prompt === "这一轮没有附参考图")
    expect(emptyVersion?.recordOrigin).toBe("lesson4-upload")
    expect(emptyVersion?.lesson4Context?.attachedSources).toEqual([])
    expect(emptyVersion?.referenceAssetIds).toEqual([])
    expect(empty.portfolio?.selectedVersions.turn).toBeUndefined()
    expect(empty.portfolio?.lesson4?.panels.turn.pendingGenerationRound).toBeNull()

    const again = must(rememberModule2Lesson4GenerationRound(coordinator.getCurrent()!, "turn", NOW))
    coordinator.update(() => again)
    const attached = await uploadModule2Lesson4PanelImage({
      file,
      input: {
        slot: "turn",
        prompt: "这一轮附了起图",
        promptConfirmedAt: NOW,
        attachedSources: [pointerFromRoundSource(opening)],
        roundDecision: "keep-original-round",
      },
      captureUpload: input => captureModule2Lesson4PanelUpload(coordinator, input),
      submit: (prepared, capture) => coordinator.submitPreparedImage(prepared, capture),
      trackWork: work => coordinator.trackImageWork(work),
      prepareDeps: prepareDeps(),
    })
    expect(attached.status).toBe("saved")
    const attachedVersion = attached.portfolio?.imageVersions.find(version => version.prompt === "这一轮附了起图")
    expect(attachedVersion?.lesson4Context?.attachedSources).toEqual([
      expect.objectContaining({ role: "opening", slot: "opening", versionId: opening.versionId, assetId: opening.mainAssetId }),
    ])
    expect(attachedVersion?.referenceAssetIds).toEqual([opening.mainAssetId])
    expect(attached.portfolio?.imageVersions.filter(version => version.slot === "turn")).toHaveLength(2)
    expect(attached.portfolio?.selectedVersions.turn).toBeUndefined()
  })
})
