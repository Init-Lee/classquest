/**
 * 文件说明：课时 6 当前主图的逐格验图和共享读取。
 * 职责：核对资产内容、文件头和真实解码结果，丢弃已经切换档案、选图或模式的读取。
 * 更新触发：主图身份、资源限制、解码策略或学生档案会话规则变动时同步更新。
 */

import { useEffect, useMemo, useState } from "react"
import {
  computeModule2Lesson6Entry,
  selectLesson6MainAssets,
  type Lesson6AssetState,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson6-selectors"
import {
  MODULE2_FOUR_PARTS,
  type AssetId,
  type FourPart,
  type Module2Portfolio,
  type Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { decodeImageBitmap } from "./image-canvas"
import { checkImageLimits, readImageHeader, readJpegExifOrientation, reconcileRecordedImageSize, sniffImageMime } from "./image-sniff"
import { sha256Hex } from "./sha256"

type ReadAsset = (assetId: AssetId) => Promise<Module2StoredAsset | null>
const LOADING = { status: "loading" } as const

/** 调用方负责关闭成功返回的位图。导出使用刚验证过的像素，避免再读取另一版。 */
export async function decodeLesson6MainImage(id: AssetId, asset: Module2StoredAsset, signal?: AbortSignal): Promise<ImageBitmap | null> {
  const { blob, mime, byteLength, width, height, sha256 } = asset
  if (asset.assetId !== id || id !== `sha256:${sha256}` || blob.size !== byteLength) return null
  if ((blob.type && blob.type !== mime) || checkImageLimits(byteLength, width, height)) return null

  const bytes = new Uint8Array(await blob.arrayBuffer())
  signal?.throwIfAborted()
  const sniffed = sniffImageMime(bytes)
  if (!sniffed.ok || sniffed.mime !== mime) return null
  const header = readImageHeader(bytes, mime)
  if (!header || checkImageLimits(bytes.byteLength, header.width, header.height)) return null
  if (await sha256Hex(bytes) !== sha256) return null
  signal?.throwIfAborted()

  const bitmap = await decodeImageBitmap(blob)
  try {
    signal?.throwIfAborted()
    const valid = reconcileRecordedImageSize({
      headerWidth: header.width,
      headerHeight: header.height,
      recordedWidth: width,
      recordedHeight: height,
      orientation: mime === "image/jpeg" ? readJpegExifOrientation(bytes) : null,
      decodedWidth: bitmap.width,
      decodedHeight: bitmap.height,
    }).ok
    if (valid) return bitmap
  } catch (error) {
    bitmap.close()
    throw error
  }
  bitmap.close()
  return null
}

async function probeMainAssets(
  mainAssetIds: Record<FourPart, AssetId>,
  readAsset: ReadAsset,
  signal?: AbortSignal,
): Promise<Lesson6AssetState> {
  const verified = new Set<AssetId>()
  for (const slot of MODULE2_FOUR_PARTS) {
    signal?.throwIfAborted()
    const id = mainAssetIds[slot]
    if (verified.has(id)) continue
    try {
      const asset = await readAsset(id)
      signal?.throwIfAborted()
      if (!asset) return { status: "missing", slot }
      const image = await decodeLesson6MainImage(id, asset, signal)
      if (!image) return { status: "failed", slot }
      image.close()
      verified.add(id)
    } catch {
      signal?.throwIfAborted()
      return { status: "failed", slot }
    }
  }
  return { status: "ready" }
}

/** 可用学习包预览内的资产读取函数，不访问本机档案或写入缓存。 */
export async function probeLesson6Assets(
  portfolio: Module2Portfolio,
  readAsset: ReadAsset,
  signal?: AbortSignal,
): Promise<Lesson6AssetState> {
  signal?.throwIfAborted()
  const selected = selectLesson6MainAssets(portfolio)
  if (selected.status !== "selected") return selected
  return probeMainAssets(selected.mainAssetIds, readAsset, signal)
}

/** 由学生端外壳调用一次。换档或重新导入（即使同 ID）时调用方更新 sessionKey。 */
export function useLesson6Assets(
  portfolio: Module2Portfolio | null,
  readAsset: ReadAsset,
  enabled: boolean,
  sessionKey: string | number = 0,
): Lesson6AssetState {
  const selected = enabled && portfolio && computeModule2Lesson6Entry(portfolio).loading
    ? selectLesson6MainAssets(portfolio)
    : null
  const signature = portfolio && selected?.status === "selected"
    ? JSON.stringify([sessionKey, portfolio.id, portfolio.sourceSnapshot?.id, ...MODULE2_FOUR_PARTS.map(slot => portfolio.selectedVersions[slot])])
    : null
  const { opening, development, turn, ending } = selected?.status === "selected" ? selected.mainAssetIds : {}

  // 普通打字或保存不重新解码。切走再切回同一组图片也会获得新的令牌。
  const request = useMemo(() => {
    if (!signature || !opening || !development || !turn || !ending) return null
    return { token: Symbol(), readAsset, ids: { opening, development, turn, ending } }
  }, [signature, opening, development, turn, ending, readAsset])
  const [result, setResult] = useState<{ token: symbol; state: Lesson6AssetState }>()

  useEffect(() => {
    if (!request) return
    const controller = new AbortController()
    const { signal } = controller
    // 严格模式下首次挂载会立即清理，等本轮挂载完成再打开主图。
    void Promise.resolve()
      .then(() => probeMainAssets(request.ids, request.readAsset, signal))
      .then(state => {
        if (!signal.aborted) setResult({ token: request.token, state })
      })
      .catch(error => {
        if (!signal.aborted) throw error
      })
    return () => controller.abort()
  }, [request])

  return result && request?.token === result.token ? result.state : LOADING
}
