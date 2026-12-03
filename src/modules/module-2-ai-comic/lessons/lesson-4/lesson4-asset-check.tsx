/**
 * 文件说明：模块 2 课时 4 的图片资产异步可读性探针与完成前一次性重验辅助。
 * 职责：为本课涉及的角色参考图、起、承、转、合全部图片版本探测真实二进制可读性与尺寸，向页面提供预览 URL 与 gateOptions；并在第 4 关点击「保存并完成本课」前提供 probeLesson4CriticalAssetsOnce 实时重读关键图片字节，供 verifyLesson4CriticalAssetsOnce 做落盘前重验。
 * 更新触发：当课时 4 需要预览或重验的图片槽位、对比版本范围、可读性判断规则，或教师清空后二次载入的预览地址释放时机变化时，需要同步更新本文件。
 */
/* eslint-disable react-refresh/only-export-components */

import React, { createContext, useContext, useEffect, useMemo, useState } from "react"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  getModule2Lesson4EffectiveReferenceVersionId,
  type Module2Lesson4GateOptions,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import type {
  AssetId,
  ImageVersion,
  Module2Portfolio,
  Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import {
  probeStoredImageAsset,
  type Lesson3VersionPreviewEntry,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-asset-check"

export interface Lesson4AssetsState {
  checking: boolean
  gateOptions: Module2Lesson4GateOptions
  versionPreviews: Readonly<Record<string, Lesson3VersionPreviewEntry>>
}

const EMPTY: Lesson4AssetsState = {
  checking: false,
  gateOptions: { readabilityVerified: true, readableAssetIds: new Set() },
  versionPreviews: {},
}

const Lesson4AssetsContext = createContext<Lesson4AssetsState>(EMPTY)

export function collectLesson4RelevantVersions(portfolio: Module2Portfolio | null): ImageVersion[] {
  if (!portfolio) return []
  const slots = new Set(["character-reference", "opening", "development", "turn", "ending"])
  return portfolio.imageVersions.filter(version => slots.has(version.slot))
}

/**
 * 提交完成前实时重读当前档案的关键图片资产（有效角色参考图、四格已选主图/原图、转/合全部同源候选及对比版本），
 * 返回最新 gateOptions 交给 verifyLesson4CriticalAssetsOnce 做严密校验。
 */
export async function probeLesson4CriticalAssetsOnce(
  portfolio: Module2Portfolio,
  readAsset: (assetId: AssetId) => Promise<Module2StoredAsset | null>,
): Promise<Module2Lesson4GateOptions> {
  const sourceId = portfolio.sourceSnapshot?.id
  const targetVersionIds = new Set<string>()
  const refId = getModule2Lesson4EffectiveReferenceVersionId(portfolio)
  if (refId) targetVersionIds.add(refId)
  for (const slot of ["opening", "development", "turn", "ending"] as const) {
    const selectedId = portfolio.selectedVersions[slot]
    if (selectedId) targetVersionIds.add(selectedId)
  }
  for (const slot of ["turn", "ending"] as const) {
    const compId = portfolio.lesson4?.check1.versionChoiceReviews[slot]?.comparisonVersionId
    if (compId) targetVersionIds.add(compId)
    for (const ver of portfolio.imageVersions) {
      if (ver.slot === slot && sourceId && ver.sourceSnapshotId === sourceId) {
        targetVersionIds.add(ver.id)
      }
    }
  }

  const readable = new Set<AssetId>()
  for (const ver of portfolio.imageVersions) {
    if (!targetVersionIds.has(ver.id)) continue
    const mainStored = await readAsset(ver.mainAssetId)
    const mainProbe = await probeStoredImageAsset(mainStored, false)
    const origOk = ver.originalAssetId === ver.mainAssetId
      ? mainProbe.ok
      : (await probeStoredImageAsset(await readAsset(ver.originalAssetId), false)).ok
    if (mainProbe.ok && origOk) {
      readable.add(ver.mainAssetId)
      readable.add(ver.originalAssetId)
    }
  }

  return {
    readabilityVerified: true,
    readableAssetIds: readable,
  }
}

interface ResolvedProbeResult {
  signature: string
  gateOptions: Module2Lesson4GateOptions
  versionPreviews: Readonly<Record<string, Lesson3VersionPreviewEntry>>
}

export function Lesson4AssetsProvider({ children }: { children: React.ReactNode }) {
  const { portfolio, readReferenceAsset } = useModule2State()
  const relevant = useMemo(() => collectLesson4RelevantVersions(portfolio), [portfolio])
  const signature = useMemo(
    () => relevant.map(version => `${version.id}:${version.mainAssetId}:${version.originalAssetId}`).join("|"),
    [relevant],
  )
  const [resolved, setResolved] = useState<ResolvedProbeResult>({
    signature: "",
    gateOptions: EMPTY.gateOptions,
    versionPreviews: EMPTY.versionPreviews,
  })

  useEffect(() => {
    if (signature === "") {
      setResolved({
        signature: "",
        gateOptions: EMPTY.gateOptions,
        versionPreviews: EMPTY.versionPreviews,
      })
      return
    }
    let cancelled = false
    const urls: string[] = []
    const run = async () => {
      const readable = new Set<AssetId>()
      const previews: Record<string, Lesson3VersionPreviewEntry> = {}
      for (const version of relevant) {
        const stored = await readReferenceAsset(version.mainAssetId)
        const probed = await probeStoredImageAsset(stored, true)
        const originalOk = version.originalAssetId === version.mainAssetId
          ? probed.ok
          : (await probeStoredImageAsset(await readReferenceAsset(version.originalAssetId), false)).ok
        if (cancelled) return
        if (probed.ok && originalOk && stored) {
          readable.add(version.mainAssetId)
          readable.add(version.originalAssetId)
          const url = URL.createObjectURL(stored.blob)
          urls.push(url)
          previews[version.id] = {
            versionId: version.id,
            status: "ready",
            url,
            width: probed.width,
            height: probed.height,
          }
        } else {
          previews[version.id] = { versionId: version.id, status: "missing", url: null, width: null, height: null }
        }
      }
      if (!cancelled) {
        setResolved({
          signature,
          gateOptions: { readabilityVerified: true, readableAssetIds: readable },
          versionPreviews: previews,
        })
      }
    }
    void run()
    return () => {
      cancelled = true
      for (const url of urls) URL.revokeObjectURL(url)
    }
    // signature 已覆盖相关版本与资产标识；readReferenceAsset 随师生会话切换重建。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, readReferenceAsset])

  const value = useMemo<Lesson4AssetsState>(() => {
    if (signature === "") return EMPTY
    if (resolved.signature !== signature) {
      return {
        checking: true,
        gateOptions: { readabilityVerified: false },
        versionPreviews: resolved.versionPreviews,
      }
    }
    return {
      checking: false,
      gateOptions: resolved.gateOptions,
      versionPreviews: resolved.versionPreviews,
    }
  }, [resolved, signature])

  return <Lesson4AssetsContext.Provider value={value}>{children}</Lesson4AssetsContext.Provider>
}

export function useLesson4Assets(): Lesson4AssetsState {
  return useContext(Lesson4AssetsContext)
}
