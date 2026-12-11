/**
 * 文件说明：模块 2 课时 5 的图片可读性探针与预览地址。
 * 职责：核实四格和角色参考图是否打得开，给页面提供预览 URL 和 gateOptions。作品还在用的 blob 地址要等新画面画上之后再释放；签名变空时清掉缓存。
 * 更新触发：课时 5 需要预览的槽位、完成前重验范围或预览地址释放时机变化时，需要同步更新本文件。
 */
/* eslint-disable react-refresh/only-export-components */

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import type { Lesson5GateOptions } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import { listCountedLesson5Rounds } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import { lesson5PanelVersionId } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-projection"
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

export interface Lesson5AssetsState {
  checking: boolean
  gateOptions: Lesson5GateOptions
  versionPreviews: Readonly<Record<string, Lesson3VersionPreviewEntry>>
}

const EMPTY: Lesson5AssetsState = {
  checking: false,
  gateOptions: { readabilityVerified: true, readableAssetIds: new Set() },
  versionPreviews: {},
}

const Lesson5AssetsContext = createContext<Lesson5AssetsState>(EMPTY)

export function collectLesson5RelevantVersions(portfolio: Module2Portfolio | null): ImageVersion[] {
  if (!portfolio) return []
  const slots = new Set(["character-reference", "opening", "development", "turn", "ending"])
  return portfolio.imageVersions.filter(version => slots.has(version.slot))
}

/** 完成前再读一次入场四格、当前四格和已计入轮次的前后图。 */
export async function probeLesson5CriticalAssetsOnce(
  portfolio: Module2Portfolio,
  readAsset: (assetId: AssetId) => Promise<Module2StoredAsset | null>,
): Promise<Lesson5GateOptions> {
  const targetIds = new Set<string>()
  const lesson5 = portfolio.lesson5
  if (lesson5) {
    for (const slot of ["opening", "development", "turn", "ending"] as const) {
      targetIds.add(lesson5PanelVersionId(lesson5.entryBaseline.initialPanels, slot))
      const current = portfolio.selectedVersions[slot]
      if (current) targetIds.add(current)
    }
  }
  for (const round of listCountedLesson5Rounds(portfolio).slice(0, 2)) {
    targetIds.add(round.iteration.beforeVersionId)
    targetIds.add(round.iteration.afterVersionId)
  }
  const readable = new Set<AssetId>()
  for (const version of portfolio.imageVersions) {
    if (!targetIds.has(version.id)) continue
    const mainStored = await readAsset(version.mainAssetId)
    const mainProbe = await probeStoredImageAsset(mainStored, false)
    const originalOk = version.originalAssetId === version.mainAssetId
      ? mainProbe.ok
      : (await probeStoredImageAsset(await readAsset(version.originalAssetId), false)).ok
    if (mainProbe.ok && originalOk) {
      readable.add(version.mainAssetId)
      readable.add(version.originalAssetId)
    }
  }
  return { readabilityVerified: true, readableAssetIds: readable }
}

interface ResolvedProbeResult {
  signature: string
  gateOptions: Lesson5GateOptions
  versionPreviews: Readonly<Record<string, Lesson3VersionPreviewEntry>>
}

/** 只释放下一帧不再显示的地址。仍在预览里的地址留着。 */
export function previewUrlsToRelease(
  previous: readonly (string | null | undefined)[],
  next: readonly (string | null | undefined)[],
): string[] {
  const keep = new Set(next.filter((url): url is string => typeof url === "string" && url !== ""))
  return previous.filter((url): url is string => {
    if (typeof url !== "string" || url === "") return false
    return !keep.has(url)
  })
}

export function Lesson5AssetsProvider({ children }: { children: React.ReactNode }) {
  const { portfolio, readReferenceAsset } = useModule2State()
  const relevant = useMemo(() => collectLesson5RelevantVersions(portfolio), [portfolio])
  const signature = useMemo(
    () => relevant.map(version => `${version.id}:${version.mainAssetId}:${version.originalAssetId}`).join("|"),
    [relevant],
  )
  const [resolved, setResolved] = useState<ResolvedProbeResult>({
    signature: "",
    gateOptions: EMPTY.gateOptions,
    versionPreviews: EMPTY.versionPreviews,
  })
  const publishedUrlsRef = useRef<string[]>([])

  useEffect(() => {
    const live = Object.values(resolved.versionPreviews).map(item => item.url)
    const stale = previewUrlsToRelease(publishedUrlsRef.current, live)
    for (const url of stale) URL.revokeObjectURL(url)
    publishedUrlsRef.current = live.filter((url): url is string => Boolean(url))
  }, [resolved])

  useEffect(() => {
    return () => {
      for (const url of publishedUrlsRef.current) URL.revokeObjectURL(url)
      publishedUrlsRef.current = []
    }
  }, [])

  useEffect(() => {
    if (signature === "") {
      setResolved({
        signature: "",
        gateOptions: EMPTY.gateOptions,
        versionPreviews: {},
      })
      return
    }
    let cancelled = false
    let committed = false
    const created: string[] = []
    const releaseUncommitted = () => {
      if (committed) return
      for (const url of created) URL.revokeObjectURL(url)
      created.length = 0
    }
    const run = async () => {
      const readable = new Set<AssetId>()
      const previews: Record<string, Lesson3VersionPreviewEntry> = {}
      for (const version of relevant) {
        const stored = await readReferenceAsset(version.mainAssetId)
        const probed = await probeStoredImageAsset(stored, true)
        const originalOk = version.originalAssetId === version.mainAssetId
          ? probed.ok
          : (await probeStoredImageAsset(await readReferenceAsset(version.originalAssetId), false)).ok
        if (cancelled) {
          releaseUncommitted()
          return
        }
        if (probed.ok && originalOk && stored) {
          readable.add(version.mainAssetId)
          readable.add(version.originalAssetId)
          const url = URL.createObjectURL(stored.blob)
          created.push(url)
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
      if (cancelled) {
        releaseUncommitted()
        return
      }
      committed = true
      setResolved({
        signature,
        gateOptions: { readabilityVerified: true, readableAssetIds: readable },
        versionPreviews: previews,
      })
    }
    void run()
    return () => {
      cancelled = true
    }
    // signature 已覆盖相关版本与资产标识；readReferenceAsset 随师生会话切换重建。
    // 清理函数不释放已经画在页面上的地址，避免作品一变就把还在看的图提前 revoke。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, readReferenceAsset])

  const value = useMemo<Lesson5AssetsState>(() => {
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

  return <Lesson5AssetsContext.Provider value={value}>{children}</Lesson5AssetsContext.Provider>
}

export function useLesson5Assets(): Lesson5AssetsState {
  return useContext(Lesson5AssetsContext)
}
