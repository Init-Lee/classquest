/**
 * 文件说明：模块 2 课时 3 资产可读性核实与图片预览上下文。
 * 职责：在页面/服务边界通过 Module2Provider.readReferenceAsset 与图像文件头/位图解码实际核实课时 2 选定角色参考图及本课“起”“承”全部已存图片版本的二进制资产是否真实可读，产出可传给 computeModule2Lesson3Gates 的 gateOptions（readableAssetIds / readabilityVerified）以及各版本的 objectURL 和显示尺寸；读取尚未完成前标记 checking: true，避免误报门禁失败或放行假完成。
 * 更新触发：当课时 3 需要核实的图片槽位范围、二进制可读性校验方式或对象 URL 释放时机调整时，需要同步更新本文件。
 */

import React, { createContext, useContext, useEffect, useMemo, useState } from "react"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import {
  getModule2Lesson3EffectiveReferenceVersionId,
  type Module2Lesson3GateOptions,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import type {
  AssetId,
  ImageVersion,
  Module2Portfolio,
  Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { decodeImageBitmap } from "@/modules/module-2-ai-comic/features/assets/image-canvas"
import { readImageHeader, sniffImageMime } from "@/modules/module-2-ai-comic/features/assets/image-sniff"

export interface Lesson3VersionPreviewEntry {
  versionId: string
  status: "loading" | "ready" | "missing"
  url: string | null
  width: number | null
  height: number | null
}

export interface Lesson3AssetsVerificationState {
  /** 是否仍在异步读取核实本轮相关图片资产。 */
  checking: boolean
  /** 已经过二进制读取与头部/位图核实可读的资产 ID 集合。 */
  readableAssetIds: ReadonlySet<AssetId>
  /** 可直接传入 computeModule2Lesson3Gates / 领域更新函数的选项。 */
  gateOptions: Module2Lesson3GateOptions
  /** 按 version.id 索引的预览地址、解码尺寸与状态（含角色参考图与全部起/承版本）。 */
  versionPreviews: Readonly<Record<string, Lesson3VersionPreviewEntry>>
}

const DEFAULT_STATE: Lesson3AssetsVerificationState = {
  checking: true,
  readableAssetIds: new Set<AssetId>(),
  gateOptions: { readabilityVerified: false },
  versionPreviews: {},
}

const Lesson3AssetsContext = createContext<Lesson3AssetsVerificationState>(DEFAULT_STATE)

/** 收集课时 3 需要核实可读性与生成预览的相关 ImageVersion（全部角色参考图版本 + 全部 opening/development 版本）。 */
export function collectLesson3RelevantVersions(portfolio: Module2Portfolio | null): ImageVersion[] {
  if (!portfolio) return []
  const result: ImageVersion[] = []
  const seen = new Set<string>()
  const effectiveRefId = getModule2Lesson3EffectiveReferenceVersionId(portfolio)
  if (effectiveRefId) {
    const refVer = portfolio.imageVersions.find(v => v.id === effectiveRefId && v.slot === "character-reference")
    if (refVer) {
      seen.add(refVer.id)
      result.push(refVer)
    }
  }
  for (const version of portfolio.imageVersions) {
    if (
      (version.slot === "character-reference" || version.slot === "opening" || version.slot === "development")
      && !seen.has(version.id)
    ) {
      seen.add(version.id)
      result.push(version)
    }
  }
  return result
}

/** 校验单个存储资产的二进制魔数、文件头尺寸及可选位图解码尺寸（纯异步校验，不抛未捕获异常）。 */
export async function probeStoredImageAsset(
  asset: Module2StoredAsset | null,
  decodeDisplaySize: boolean,
): Promise<{ ok: true; width: number; height: number } | { ok: false }> {
  if (!asset || !asset.blob || asset.blob.size <= 0) return { ok: false }
  try {
    const bytes = new Uint8Array(await asset.blob.arrayBuffer())
    const sniffed = sniffImageMime(bytes)
    if (!sniffed.ok) return { ok: false }
    const header = readImageHeader(bytes, sniffed.mime)
    if (!header || header.width <= 0 || header.height <= 0) return { ok: false }

    if (decodeDisplaySize && typeof createImageBitmap === "function") {
      const bitmap = await decodeImageBitmap(asset.blob)
      try {
        return { ok: true, width: bitmap.width, height: bitmap.height }
      } finally {
        bitmap.close()
      }
    }
    return { ok: true, width: header.width, height: header.height }
  } catch {
    return { ok: false }
  }
}

/** 单次按需即时复核关键资产可读性（供第 4 关点击“保存并完成本课”前二次核实）。 */
export async function verifyLesson3CriticalAssetsOnce(
  portfolio: Module2Portfolio,
  readAsset: (assetId: AssetId) => Promise<Module2StoredAsset | null>,
): Promise<Module2Lesson3GateOptions> {
  const relevant = collectLesson3RelevantVersions(portfolio)
  const effectiveRefId = getModule2Lesson3EffectiveReferenceVersionId(portfolio)
  const assetIds = new Set<AssetId>()
  for (const version of relevant) {
    const isSelected = effectiveRefId === version.id
      || portfolio.selectedVersions.opening === version.id
      || portfolio.selectedVersions.development === version.id
    if (isSelected) {
      assetIds.add(version.mainAssetId)
      assetIds.add(version.originalAssetId)
    }
  }

  const readable = new Set<AssetId>()
  await Promise.all(
    [...assetIds].map(async (assetId) => {
      const asset = await readAsset(assetId)
      const probed = await probeStoredImageAsset(asset, false)
      if (probed.ok) readable.add(assetId)
    }),
  )
  return {
    readabilityVerified: true,
    readableAssetIds: readable,
  }
}

export function Lesson3AssetsProvider({ children }: { children: React.ReactNode }) {
  const { portfolio, readReferenceAsset } = useModule2State()
  const relevantVersions = useMemo(() => collectLesson3RelevantVersions(portfolio), [portfolio])
  const signature = useMemo(
    () => relevantVersions.map(v => `${v.id}:${v.mainAssetId}:${v.originalAssetId}`).join("|"),
    [relevantVersions],
  )

  const [verifiedState, setVerifiedState] = useState<{
    signature: string
    readableAssetIds: ReadonlySet<AssetId>
    versionPreviews: Readonly<Record<string, Lesson3VersionPreviewEntry>>
  } | null>(() => (signature === ""
    ? { signature: "", readableAssetIds: new Set<AssetId>(), versionPreviews: {} }
    : null))

  useEffect(() => {
    if (signature === "") {
      setVerifiedState({
        signature: "",
        readableAssetIds: new Set<AssetId>(),
        versionPreviews: {},
      })
      return
    }

    let cancelled = false
    const createdUrls: string[] = []

    const verifyAll = async () => {
      const readable = new Set<AssetId>()
      const sizeCache = new Map<AssetId, { ok: boolean; width: number | null; height: number | null; blob: Blob | null }>()

      const checkAsset = async (assetId: AssetId, needDisplay: boolean) => {
        const cached = sizeCache.get(assetId)
        if (cached) return cached
        const stored = await readReferenceAsset(assetId)
        const probed = await probeStoredImageAsset(stored, needDisplay)
        const record = probed.ok && stored
          ? { ok: true, width: probed.width, height: probed.height, blob: stored.blob }
          : { ok: false, width: null, height: null, blob: null }
        sizeCache.set(assetId, record)
        if (record.ok) readable.add(assetId)
        return record
      }

      const nextPreviews: Record<string, Lesson3VersionPreviewEntry> = {}
      for (const version of relevantVersions) {
        const mainRes = await checkAsset(version.mainAssetId, true)
        if (cancelled) return
        const origRes = version.originalAssetId === version.mainAssetId
          ? mainRes
          : await checkAsset(version.originalAssetId, false)
        if (cancelled) return

        if (mainRes.ok && origRes.ok && mainRes.blob) {
          const url = URL.createObjectURL(mainRes.blob)
          createdUrls.push(url)
          nextPreviews[version.id] = {
            versionId: version.id,
            status: "ready",
            url,
            width: mainRes.width,
            height: mainRes.height,
          }
        } else {
          nextPreviews[version.id] = {
            versionId: version.id,
            status: "missing",
            url: null,
            width: null,
            height: null,
          }
        }
      }

      if (!cancelled) {
        setVerifiedState({
          signature,
          readableAssetIds: readable,
          versionPreviews: nextPreviews,
        })
      }
    }

    void verifyAll()

    return () => {
      cancelled = true
      for (const url of createdUrls) {
        if (typeof URL.revokeObjectURL === "function") {
          URL.revokeObjectURL(url)
        }
      }
    }
    // signature 完整覆盖相关版本与资产标识；readReferenceAsset 随师生会话切换重建。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, readReferenceAsset])

  const checking = verifiedState === null || verifiedState.signature !== signature

  const contextValue = useMemo<Lesson3AssetsVerificationState>(() => {
    if (checking || !verifiedState) {
      const loadingPreviews: Record<string, Lesson3VersionPreviewEntry> = {}
      for (const v of relevantVersions) {
        loadingPreviews[v.id] = {
          versionId: v.id,
          status: "loading",
          url: null,
          width: null,
          height: null,
        }
      }
      return {
        checking: true,
        readableAssetIds: new Set<AssetId>(),
        gateOptions: { readabilityVerified: false },
        versionPreviews: loadingPreviews,
      }
    }

    return {
      checking: false,
      readableAssetIds: verifiedState.readableAssetIds,
      gateOptions: {
        readabilityVerified: true,
        readableAssetIds: verifiedState.readableAssetIds,
      },
      versionPreviews: verifiedState.versionPreviews,
    }
  }, [checking, relevantVersions, verifiedState])

  return React.createElement(Lesson3AssetsContext.Provider, { value: contextValue }, children)
}

export function useLesson3Assets(): Lesson3AssetsVerificationState {
  return useContext(Lesson3AssetsContext)
}
