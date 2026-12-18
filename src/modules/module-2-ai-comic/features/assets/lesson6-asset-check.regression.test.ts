/**
 * 文件说明：课时 6 主图验图与异步切换回归。
 * 职责：真实夹具字节与散列走完整检查，在 Node 中替代浏览器解码器，挂载 React 核对并发与失效行为。
 * 更新触发：验图、共享读取、档案切换或重新导入规则变化时同步更新。
 */

import { readFileSync } from "node:fs"
import { act, createElement, StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"
import { loadLesson6Source, makeLesson6Portfolio } from "../../domains/portfolio/__tests__/lesson6-fixtures"
import { selectLesson6MainAssets, type Lesson6AssetState } from "../../domains/portfolio/lesson6-selectors"
import type { Module2Portfolio, Module2StoredAsset } from "../../domains/portfolio/types"
import { readImageHeader } from "./image-sniff"
import { probeLesson6Assets, useLesson6Assets } from "./lesson6-asset-check"
import { sha256Hex } from "./sha256"

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

async function sample(name: string): Promise<Module2StoredAsset> {
  const bytes = readFileSync(`public/module-2/samples/lesson5-comparisons/web/lamp-${name}.webp`)
  const sha256 = await sha256Hex(bytes)
  const mime = "image/webp"
  const { width, height } = readImageHeader(bytes, mime)!
  return {
    assetId: `sha256:${sha256}`, sha256, mime, width, height, byteLength: bytes.length,
    blob: new Blob([bytes], { type: mime }), createdAt: "2026-12-17T02:00:00.000Z",
  }
}

async function fixture() {
  const { assets } = await loadLesson6Source()
  const [turn, ending, turnB, turnC] = await Promise.all(["opening", "ending", "turn", "turn-bright"].map(sample))
  const portfolio = await makeLesson6Portfolio("complete", {
    turn: turn.assetId, ending: ending.assetId, turnB: turnB.assetId, turnC: turnC.assetId,
  })
  const selected = selectLesson6MainAssets(portfolio)
  if (selected.status !== "selected") throw new Error("四格夹具缺图")
  const all = [...assets, turn, ending, turnB, turnC]
  const read = vi.fn(async (id: string) => all.find(asset => asset.assetId === id) ?? null)
  const close = vi.fn()
  const decode = vi.fn(async (blob: Blob) => {
    const asset = all.find(item => item.blob === blob)
    if (!asset) throw new Error("像素数据不完整")
    return { width: asset.width, height: asset.height, close }
  })
  vi.stubGlobal("createImageBitmap", decode)
  return { portfolio, ids: selected.mainAssetIds, read, decode, close, all, turn, turnB }
}

describe("课时 6 学习包预览和本机主图共用验图", () => {
  it("只核实当前四图，换图后不用初版，成功也要关闭全部位图", async () => {
    const { portfolio, read, ids, close, turnB, turn } = await fixture()
    expect(await probeLesson6Assets(portfolio, read)).toEqual({ status: "ready" })
    expect(read.mock.calls.map(([id]) => id)).toEqual([ids.opening, ids.development, turnB.assetId, ids.ending])
    expect(read).not.toHaveBeenCalledWith(turn.assetId)
    expect(close).toHaveBeenCalledTimes(4)
  })

  it("丢失当前转格就停下，不用课时 4 初版补图", async () => {
    const { portfolio, read, all, ids, close } = await fixture()
    all.splice(all.findIndex(asset => asset.assetId === ids.turn), 1)
    expect(await probeLesson6Assets(portfolio, read)).toEqual({ status: "missing", slot: "turn" })
    expect(read).toHaveBeenCalledTimes(3)
    expect(close).toHaveBeenCalledTimes(2)
  })

  it("文件头和散列都匹配，但只剩 PNG 文件头，解码失败仍要拦截", async () => {
    const { portfolio, ids, all, read, decode } = await fixture()
    const source = all.find(asset => asset.assetId === ids.opening)!
    const blob = source.blob.slice(0, 33, source.mime)
    const bytes = new Uint8Array(await blob.arrayBuffer())
    const sha256 = await sha256Hex(bytes)
    const assetId = `sha256:${sha256}`
    expect(readImageHeader(bytes, source.mime)).toMatchObject({ width: source.width, height: source.height })
    portfolio.imageVersions.find(item => item.id === portfolio.selectedVersions.opening)!.mainAssetId = assetId
    portfolio.assetIds.push(assetId)
    read.mockResolvedValueOnce({ ...source, blob, byteLength: blob.size, sha256, assetId })
    expect(await probeLesson6Assets(portfolio, read)).toEqual({ status: "failed", slot: "opening" })
    expect(decode).toHaveBeenCalledWith(blob, { imageOrientation: "from-image" })
  })

  it("错配的主图、同长度改写的像素、大小或格式错误，在解码前拦下", async () => {
    const { portfolio, ids, all, read, decode, turn } = await fixture()
    const asset = all.find(item => item.assetId === ids.opening)!
    const bytes = new Uint8Array(await asset.blob.arrayBuffer())
    bytes[bytes.length - 1] ^= 1
    for (const damaged of [
      turn,
      { ...asset, blob: new Blob([bytes], { type: asset.mime }) },
      { ...asset, byteLength: asset.byteLength - 1 },
      { ...asset, mime: "image/jpeg" as const },
    ]) {
      read.mockResolvedValueOnce(damaged)
      expect(await probeLesson6Assets(portfolio, read)).toEqual({ status: "failed", slot: "opening" })
    }
    expect(decode).not.toHaveBeenCalled()
  })

  it("尺寸与记录或解码不一致时释放位图，读取异常或缺少解码器不能放行", async () => {
    const { portfolio, ids, all, read, decode, close } = await fixture()
    const asset = all.find(item => item.assetId === ids.opening)!
    const failed = { status: "failed", slot: "opening" }
    read.mockResolvedValueOnce({ ...asset, width: asset.width + 1 })
    expect(await probeLesson6Assets(portfolio, read)).toEqual(failed)
    decode.mockResolvedValueOnce({ width: 1, height: 1, close })
    expect(await probeLesson6Assets(portfolio, read)).toEqual(failed)
    expect(close).toHaveBeenCalledTimes(2)
    read.mockRejectedValueOnce(new Error("无法读取"))
    expect(await probeLesson6Assets(portfolio, read)).toEqual(failed)
    vi.stubGlobal("createImageBitmap", undefined)
    expect(await probeLesson6Assets(portfolio, read)).toEqual(failed)
  })

  it("取消时关闭刚解出的位图，不继续读取后续主图", async () => {
    const { portfolio, read, decode, close } = await fixture()
    const controller = new AbortController()
    decode.mockImplementationOnce(async () => {
      controller.abort()
      return { width: 96, height: 96, close }
    })
    await expect(probeLesson6Assets(portfolio, read, controller.signal)).rejects.toMatchObject({ name: "AbortError" })
    expect(close).toHaveBeenCalledOnce()
    expect(read).toHaveBeenCalledOnce()
  })
})

// 组件不渲染元素，给 React 根节点提供事件宿主即可。读取和切换都使用真实 effect。
function mountProbe(read: (id: string) => Promise<Module2StoredAsset | null>) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  vi.stubGlobal("window", { HTMLIFrameElement: class {} })
  vi.stubGlobal("crypto", undefined)
  const host = Object.assign(new EventTarget(), { nodeType: 1, tagName: "DIV", ownerDocument: new EventTarget() })
  const root = createRoot(host as unknown as Element)
  const frames: Lesson6AssetState[] = []
  function Probe({ portfolio, enabled, session }: { portfolio: Module2Portfolio; enabled: boolean; session: number }) {
    frames.push(useLesson6Assets(portfolio, read, enabled, session))
    return null
  }
  return {
    frames,
    async render(portfolio: Module2Portfolio, enabled = true, session = 0) {
      frames.length = 0
      await act(async () => root.render(createElement(StrictMode, null, createElement(Probe, { portfolio, enabled, session }))))
      return frames.map(frame => frame.status)
    },
    unmount: () => act(async () => root.unmount()),
  }
}

describe("课时 6 共享验图切换", () => {
  it.each([false, true])("DEV=%s 时学生只读一次，打字不重读，教师和教学样例均不读取", async dev => {
    vi.stubEnv("DEV", dev)
    const { portfolio, read } = await fixture()
    const view = mountProbe(read)
    try {
      await view.render(portfolio, false)
      await view.render({ ...portfolio, sourceSnapshot: { ...portfolio.sourceSnapshot!, isTeachingSample: true } })
      expect(read).not.toHaveBeenCalled()
      expect((await view.render(portfolio)).at(-1)).toBe("ready")
      expect(await view.render({ ...portfolio, revision: portfolio.revision + 1 })).not.toContain("loading")
      expect(read).toHaveBeenCalledTimes(4)
      expect(await view.render(portfolio, false)).not.toContain("ready")
      expect((await view.render(portfolio))[0]).toBe("loading")
      expect((await view.render(portfolio, true, 1))[0]).toBe("loading")
      expect(read).toHaveBeenCalledTimes(12)
    } finally {
      await view.unmount()
    }
  })

  it("换档、切换当前版本立刻撤销旧结果，延迟返回的缺图不能覆盖新档", async () => {
    const { portfolio, read } = await fixture()
    const view = mountProbe(read)
    let finish!: (asset: null) => void
    read.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    try {
      expect(await view.render(portfolio)).not.toContain("ready")
      const next = { ...portfolio, id: "second-portfolio" }
      expect((await view.render(next)).at(-1)).toBe("ready")
      await act(async () => finish(null))
      expect(view.frames.at(-1)).toEqual({ status: "ready" })
      const original = { ...next, selectedVersions: { ...next.selectedVersions, turn: "fixture-turn" } }
      const frames = await view.render(original)
      expect(frames[0]).toBe("loading")
      expect(frames.at(-1)).toBe("ready")
      expect(read).toHaveBeenCalledTimes(9)
    } finally {
      await view.unmount()
    }
  })
})
