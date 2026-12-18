/**
 * 文件说明：课时 6 教师示例读取回归测试。
 * 职责：从项目公开目录读真实清单、原文及 WebP，替代网络和浏览器位图接口，检查四格对应与释放行为。
 * 更新触发：教学素材、短句或取消处理变化时同步更新。
 */

import { readFileSync } from "node:fs"
import { afterEach, describe, expect, it, vi } from "vitest"
import { loadLesson6Sample } from "./teacher-sample"

const sampleRoot = "/module-2/samples/"
const original = JSON.parse(readFileSync(`public${sampleRoot}guan-deng-lesson3/source-novel.json`, "utf8"))
const imageRoot = `${sampleRoot}lesson5-comparisons/web/`

function mockBrowser(change?: (path: string, bytes: Uint8Array<ArrayBuffer>) => Response | undefined) {
  const urls: string[] = []
  const closes: ReturnType<typeof vi.fn>[] = []
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    init.signal?.throwIfAborted()
    urls.push(url)
    const path = url.split("?")[0]
    if (!path.startsWith(sampleRoot)) throw new Error("只允许读取项目公开样例")
    const bytes = new Uint8Array(readFileSync(`public${path}`))
    return change?.(path, bytes) ?? new Response(bytes)
  })
  const decode = vi.fn(async () => {
    const close = vi.fn()
    closes.push(close)
    return { width: 768, height: 768, close }
  })
  vi.stubGlobal("createImageBitmap", decode)
  return { urls, closes, decode }
}

afterEach(() => vi.unstubAllGlobals())

describe("课时 6《关灯这件事》教学示例", () => {
  it("只取四幅正式图，按起承转合配原文和短句，位图交给演示页", async () => {
    const { urls, closes } = mockBrowser()
    const sample = await loadLesson6Sample(new AbortController().signal)
    expect(sample.title).toBe("关灯这件事")
    expect(sample.panels.map(panel => panel.original)).toEqual(original.parts.map((part: { text: string }) => part.text))
    expect(sample.panels.map(panel => panel.caption)).toEqual([
      "我想，过了十点，能把路灯关了吗？",
      "陈叔叔说：“以前这里暗，我下楼得停一下。”",
      "灯还亮着。也许该改的是它照向哪里。",
      "调过灯后，枕边的光淡了，台阶也看清了。",
    ])
    expect(sample.panels[2].alt).toContain("自行车的影子")
    const pictures = urls.filter(url => url.includes(".webp"))
    expect(pictures.map(url => url.split("?")[0])).toEqual(
      ["opening", "development", "turn", "ending"].map(part => `${imageRoot}lamp-${part}.webp`),
    )
    expect(pictures.every(url => /\?v=[0-9a-f]{12}$/.test(url))).toBe(true)
    expect(closes).toHaveLength(4)
    for (const close of closes) expect(close).not.toHaveBeenCalled()
    for (const { image } of sample.panels) image.close()
    for (const close of closes) expect(close).toHaveBeenCalledOnce()
  })

  it("第三格原文缺失时指出对应格，不拿其他段落补位", async () => {
    const { urls } = mockBrowser(path => {
      if (path.endsWith("/source-novel.json")) {
        return Response.json({ ...original, parts: original.parts.filter((part: { id: string }) => part.id !== "turn") })
      }
    })
    await expect(loadLesson6Sample(new AbortController().signal)).rejects.toThrow("第 3 格的原文")
    expect(urls.some(url => url.includes(".webp"))).toBe(false)
  })

  it("第三格图片字节数不变但摘要不符时拒绝该图，释放其余三张", async () => {
    const { closes } = mockBrowser((path, bytes) => {
      if (path.endsWith("/lamp-turn.webp")) bytes[bytes.length - 1] ^= 1
      return new Response(bytes)
    })
    await expect(loadLesson6Sample(new AbortController().signal)).rejects.toThrow("第 3 格的示例图")
    expect(closes).toHaveLength(3)
    for (const close of closes) expect(close).toHaveBeenCalledOnce()
  })

  it("位图解码异常时不返回残缺作品", async () => {
    const { closes, decode } = mockBrowser()
    decode.mockRejectedValueOnce(new Error("decode"))
    await expect(loadLesson6Sample(new AbortController().signal)).rejects.toThrow(/第 [1-4] 格的示例图/)
    expect(closes).toHaveLength(3)
    for (const close of closes) expect(close).toHaveBeenCalledOnce()
  })

  it("解码途中离开时关闭迟到的位图，保留取消信号", async () => {
    const controller = new AbortController()
    const { closes, decode } = mockBrowser()
    const lateClose = vi.fn()
    decode.mockImplementationOnce(async () => {
      controller.abort()
      return { width: 768, height: 768, close: lateClose }
    })
    await expect(loadLesson6Sample(controller.signal)).rejects.toMatchObject({ name: "AbortError" })
    expect(lateClose).toHaveBeenCalledOnce()
    for (const close of closes) expect(close).toHaveBeenCalledOnce()
  })

  it("已取消的演示不发请求", async () => {
    const { urls } = mockBrowser()
    const controller = new AbortController()
    controller.abort()
    await expect(loadLesson6Sample(controller.signal)).rejects.toMatchObject({ name: "AbortError" })
    expect(urls).toEqual([])
  })
})
