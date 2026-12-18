/**
 * 文件说明：课时 6 学生预览在入口验图后按需重读四张主图。
 * 职责：用真实示例字节覆盖二次读取串图、提前离开、位图持有和释放。
 * 更新触发：预览取图、校验或卸载顺序改变时同步调整。
 */
import { readFileSync } from "node:fs"
import { act, createElement, StrictMode, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"
import { loadLesson6Source, makeLesson6Portfolio } from "../../domains/portfolio/__tests__/lesson6-fixtures"
import type { Module2Portfolio, Module2StoredAsset } from "../../domains/portfolio/types"
import { probeLesson6Assets } from "../../features/assets/lesson6-asset-check"
import { readImageHeader } from "../../features/assets/image-sniff"
import { sha256Hex } from "../../features/assets/sha256"
import { useLesson6Images } from "./useLesson6Session"

const read = vi.fn<(id: string) => Promise<Module2StoredAsset | null>>()
vi.mock("../../app/providers/Module2Provider", () => ({ useModule2State: () => ({ readReferenceAsset: read }) }))

afterEach(() => {
  read.mockReset()
  vi.unstubAllGlobals()
})

async function sample(slot: "turn" | "ending"): Promise<Module2StoredAsset> {
  const bytes = readFileSync(`public/module-2/samples/lesson5-comparisons/web/lamp-${slot}.webp`)
  const sha256 = await sha256Hex(bytes)
  const mime = "image/webp"
  const { width, height } = readImageHeader(bytes, mime)!
  return {
    assetId: "sha256:" + sha256, sha256, width, height, mime, byteLength: bytes.length,
    blob: new Blob([new Uint8Array(bytes)], { type: mime }), createdAt: "2026-12-18T00:00:00.000Z",
  }
}

async function fixture() {
  const { assets } = await loadLesson6Source()
  const [turn, ending] = await Promise.all([sample("turn"), sample("ending")])
  const portfolio = await makeLesson6Portfolio("unstarted", {
    turn: turn.assetId, ending: ending.assetId, turnB: "", turnC: "",
  })
  const all = [...assets, turn, ending]
  read.mockImplementation(async id => all.find(asset => asset.assetId === id) ?? null)
  const close = vi.fn()
  const decode = vi.fn(async (blob: Blob) => {
    const asset = all.find(item => item.blob === blob)!
    return { width: asset.width, height: asset.height, close }
  })
  vi.stubGlobal("createImageBitmap", decode)
  expect(await probeLesson6Assets(portfolio, read)).toEqual({ status: "ready" })
  read.mockClear()
  close.mockClear()
  decode.mockClear()
  return { portfolio, turn, ending, decode, close }
}

/** 只挂载持有位图的组件。解码后的状态与卸载走真实 React effect。 */
function preview(portfolio: Module2Portfolio) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  vi.stubGlobal("window", { HTMLIFrameElement: class {} })
  vi.stubGlobal("document", { fonts: { ready: Promise.resolve() } })
  vi.stubGlobal("crypto", undefined)
  const host = Object.assign(new EventTarget(), { nodeType: 1, tagName: "DIV", ownerDocument: new EventTarget() })
  const root = createRoot(host as unknown as Element)
  const frames: ReturnType<typeof useLesson6Images>[] = []
  function View() {
    const frame = useLesson6Images(portfolio)
    useEffect(() => { frames.push(frame) }, [frame])
    return null
  }
  return {
    async show() {
      await act(async () => root.render(createElement(StrictMode, null, createElement(View))))
      return frames.at(-1)!
    },
    unmount: () => act(async () => root.unmount()),
  }
}

describe("课时 6 实际预览图片", () => {
  it("入口验图后，第 3 格被换成能解码的第 4 格时，指出格位并关闭先前位图", async () => {
    const { portfolio, turn, ending, decode, close } = await fixture()
    Object.assign(turn, { blob: ending.blob, byteLength: ending.byteLength, width: ending.width, height: ending.height })
    const view = preview(portfolio)
    try {
      const result = await view.show()
      expect(result.failure).toContain("第 3 格")
      expect(result.images).toBeUndefined()
      expect(read).toHaveBeenCalledTimes(3)
      expect(decode).toHaveBeenCalledTimes(2)
      expect(close).toHaveBeenCalledTimes(2)
    } finally {
      await view.unmount()
    }
    expect(close).toHaveBeenCalledTimes(2)
  })

  it("完整预览只读取四次，离开再释放四张已验证图片", async () => {
    const { portfolio, close } = await fixture()
    const view = preview(portfolio)
    try {
      expect((await view.show()).images).toHaveLength(4)
      expect((await view.show()).failure).toBe("")
      expect(read).toHaveBeenCalledTimes(4)
      expect(close).not.toHaveBeenCalled()
    } finally {
      await view.unmount()
    }
    expect(close).toHaveBeenCalledTimes(4)
  })

  it("离开时第三张还在解码，已加载的两张立即释放，迟到的位图也只释放一次", async () => {
    const { portfolio, turn, decode, close } = await fixture()
    let resume!: () => void
    const original = decode.getMockImplementation()!
    decode.mockImplementation(async blob => {
      if (blob === turn.blob) await new Promise<void>(resolve => { resume = resolve })
      return original(blob)
    })
    const view = preview(portfolio)
    expect((await view.show()).images).toBeUndefined()
    await view.unmount()
    expect(close).toHaveBeenCalledTimes(2)
    await act(async () => resume())
    expect(close).toHaveBeenCalledTimes(3)
    expect(read).toHaveBeenCalledTimes(3)
  })
})
