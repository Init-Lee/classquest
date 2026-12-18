/**
 * 文件说明：学生班级展示 JPG 回归。浏览器真实像素另行核对。
 * 职责：锁定公开字段、字体、尺寸与质量、额外标记拦截、取消和位图所有权。
 * 更新触发：导出字段、命名、压缩或 JPEG 检查策略变化时同步更新。
 */

import { afterEach, describe, expect, it, vi } from "vitest"
import type { Lesson6VisibleDraft } from "../../domains/portfolio/types"
import { drawComicPage, encodeComicJpeg } from "./comic-canvas"
import { renderLesson6Jpeg } from "./lesson6-jpeg"

function work(): Lesson6VisibleDraft {
  return {
    title: "海边/清晨.jpg", byline: "测试同学　0418", layout: "grid2x2",
    captions: {
      opening: { text: "清晨，风停了。", position: "below", kind: "narration", scale: "regular" },
      development: { text: "小明：早上好！\n小红：你好！", position: "top", kind: "speech", scale: "large" },
      turn: { text: "", position: "bottom", kind: "narration", scale: "regular" },
      ending: { text: "到海边了。", position: "below", kind: "narration", scale: "large" },
    },
  }
}

const part = (marker: number, text: string) => [0xff, marker, 0, text.length + 2, ...new TextEncoder().encode(text)]

/** 模拟浏览器标记流，包含色彩描述、压缩图像转义和重启标记，解码由下方测试替身负责。 */
function jpeg(size = 150, before: number[] = [], after: number[] = []): Blob {
  const header = new Uint8Array([
    0xff, 0xd8, ...part(0xe0, "JFIF\0\x01\x01\0\0\x01\0\x01\0\0"),
    ...part(0xe2, "ICC_PROFILE\0\x01\x01sRGB"), ...before,
    0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0, 0xff, 0, 0xff, 0xd0,
  ])
  const trailer = new Uint8Array([...after, 0xff, 0xd9])
  return new Blob([header, new Uint8Array(size - header.length - trailer.length), trailer], { type: "image/jpeg" })
}

function setup(ready: Promise<void> = Promise.resolve()) {
  const images = Array.from({ length: 4 }, () => ({ width: 768, height: 768, close: vi.fn() }))
  const close = vi.fn()
  const decode = vi.fn(async () => ({ width: 1680, height: 2000, close }))
  const drawImage = vi.fn()
  const fillText = vi.fn()
  const fillRect = vi.fn()
  const toBlob = vi.fn<(done: BlobCallback, mime: string, quality: number, width: number, height: number) => void>(
    done => done(jpeg()),
  )
  const createElement = vi.fn(() => {
    const ctx = {
      drawImage, fillText, fillRect, beginPath: vi.fn(), roundRect: vi.fn(), fill: vi.fn(),
      measureText: (text: string) => ({ width: text.length * 32 }),
    }
    return {
      width: 0, height: 0, getContext: () => ctx,
      toBlob(done: BlobCallback, mime: string, quality: number) { toBlob(done, mime, quality, this.width, this.height) },
    }
  })
  vi.stubGlobal("document", { fonts: { ready }, createElement })
  vi.stubGlobal("createImageBitmap", decode)
  return { images, close, decode, drawImage, fillText, fillRect, toBlob, createElement }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("班级展示图只接收已确认的作品", () => {
  it("等待字体时固定作品和图序，保留署名、逐句对白和留白，文件名带四位学号、姓名和清洗后的标题", async () => {
    let loaded!: () => void
    const { images, fillText, fillRect, drawImage, createElement, toBlob, decode, close } = setup(new Promise(resolve => { loaded = resolve }))
    const draft = work()
    const forbidden = { enumerable: true, get() { throw new Error("不应访问私有内容") } }
    Object.defineProperty(draft, "statement", forbidden)
    Object.defineProperty(draft.captions.opening, "prompt", forbidden)
    const before = images.slice()
    const pending = renderLesson6Jpeg(draft, images)
    expect(createElement).not.toHaveBeenCalled()
    draft.title = "改后标题"
    draft.byline = "其他同学　1234"
    draft.captions.development.text = "甲：改后对白"
    images.reverse()
    loaded()
    const { blob, filename } = await pending
    expect(filename).toBe("0418-测试同学-海边-清晨.jpg")
    expect(fillRect).toHaveBeenCalledWith(0, 0, 1680, 2000)
    expect(fillText.mock.calls.map(([text]) => text)).toEqual([
      "海边/清晨.jpg", "测试同学　0418", "清晨，风停了。", "小明：早上好！", "小红：你好！", "到海边了。",
    ])
    expect(drawImage.mock.calls.map(([image]) => image)).toEqual(before)
    expect(toBlob.mock.calls[0].slice(1)).toEqual(["image/jpeg", 0.88, 1680, 2000])
    expect(blob.type).toBe("image/jpeg")
    expect(decode).toHaveBeenCalledWith(blob, { imageOrientation: "from-image" })
    expect(close).toHaveBeenCalledOnce()
    for (const image of images) expect(image.close).not.toHaveBeenCalled()
    expect(createElement.mock.results[0].value).toMatchObject({ width: 0, height: 0 })
  })

  it("无效署名、过长对白或缺图不编码，跨域画布不可读时给出可操作提示", async () => {
    const { images, toBlob } = setup()
    await expect(renderLesson6Jpeg({ ...work(), byline: "" }, images)).rejects.toThrow("课时 1")
    const draft = work()
    draft.captions.development.text = "小明：" + "海".repeat(40)
    await expect(renderLesson6Jpeg(draft, images)).rejects.toThrow(/第 2 格.*第一句/)
    await expect(renderLesson6Jpeg(work(), images.slice(0, 3))).rejects.toThrow("四格图片")
    images[2].width = 0
    await expect(renderLesson6Jpeg(work(), images)).rejects.toThrow("第 3 格")
    expect(toBlob).not.toHaveBeenCalled()
    images[2].width = 768
    toBlob.mockImplementationOnce(() => { throw new DOMException("tainted", "SecurityError") })
    await expect(renderLesson6Jpeg(work(), images)).rejects.toThrow("无法读取画布")
  })

  it("拒绝 EXIF、XMP、其他应用段、注释、内嵌缩略图与追加内容", async () => {
    const { images, toBlob } = setup()
    for (const extra of [
      part(0xe1, "Exif\0\0GPS"), part(0xe1, "XMP"), part(0xed, "IPTC"), part(0xfe, "private"),
      part(0xe0, "JFIF\0\x01\x01\0\0\x01\0\x01\x01\x01"),
    ]) {
      toBlob.mockImplementationOnce(done => done(jpeg(200, extra)))
      await expect(renderLesson6Jpeg(work(), images)).rejects.toThrow("额外信息")
    }
    toBlob.mockImplementationOnce(done => done(jpeg(200, [], part(0xfe, "private"))))
    await expect(renderLesson6Jpeg(work(), images)).rejects.toThrow("额外信息")
    toBlob.mockImplementationOnce(done => done(new Blob([jpeg(), "extra"], { type: "image/jpeg" })))
    await expect(renderLesson6Jpeg(work(), images)).rejects.toThrow("不完整")
  })
})

describe("上传体积建议与图片清晰度", () => {
  it.each([1800, 1600])("三档质量都较大才等比缩至长边 %i，始终从原画布取像素", async height => {
    const { images, toBlob, createElement, decode, drawImage, close } = setup()
    const width = height * 0.84
    decode.mockResolvedValueOnce({ width, height, close })
    toBlob.mockImplementation((done, _mime, _quality, _w, h) => done(jpeg(h === height ? 800_000 : 1_300_000)))
    expect((await renderLesson6Jpeg(work(), images)).blob.size).toBe(800_000)
    expect(toBlob.mock.calls.map(call => call.slice(2))).toEqual([
      [0.88, 1680, 2000], [0.83, 1680, 2000], [0.78, 1680, 2000], [0.78, 1512, 1800],
      ...(height === 1600 ? [[0.78, 1344, 1600]] : []),
    ])
    const original = createElement.mock.results[0].value
    for (const [source] of drawImage.mock.calls.slice(4)) expect(source).toBe(original)
    expect(close).toHaveBeenCalledOnce()
  })

  it("体积建议不是硬限制，教师示范仍保持原尺寸", async () => {
    const { images, createElement, toBlob } = setup()
    toBlob.mockImplementation(done => done(jpeg(1_100_000)))
    expect((await renderLesson6Jpeg(work(), images)).blob.size).toBe(1_100_000)
    const canvas = createElement() as unknown as HTMLCanvasElement
    drawComicPage(canvas, { title: "演示", panels: images.map(image => ({ image, text: "" })) }, "comic")
    toBlob.mockClear()
    await encodeComicJpeg(canvas)
    expect(toBlob.mock.calls.map(call => call[4])).toEqual([2000, 2000, 2000])
  })
})

describe("切换会话不交付旧文件", () => {
  it("字体超时可重试，先取消或等待字体时取消不创建画布", async () => {
    vi.useFakeTimers()
    const { images, createElement } = setup(new Promise(() => {}))
    const timeout = expect(renderLesson6Jpeg(work(), images)).rejects.toThrow("字体")
    await vi.advanceTimersByTimeAsync(8000)
    await timeout
    const controller = new AbortController()
    const pending = renderLesson6Jpeg(work(), images, controller.signal)
    controller.abort()
    await expect(pending).rejects.toMatchObject({ name: "AbortError" })
    await expect(renderLesson6Jpeg(work(), images, controller.signal)).rejects.toMatchObject({ name: "AbortError" })
    expect(createElement).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it("编码时取消立即结束，迟到的编码结果不会启动下一轮", async () => {
    const { images, toBlob, decode } = setup()
    const controller = new AbortController()
    let encoded!: BlobCallback
    toBlob.mockImplementationOnce(done => { encoded = done; controller.abort() })
    await expect(renderLesson6Jpeg(work(), images, controller.signal)).rejects.toMatchObject({ name: "AbortError" })
    encoded(jpeg(1_200_000))
    expect(toBlob).toHaveBeenCalledOnce()
    expect(decode).not.toHaveBeenCalled()
  })

  it("成品解码后取消仍释放检查位图，不关闭调用方图片", async () => {
    const { images, decode, close } = setup()
    const controller = new AbortController()
    decode.mockImplementationOnce(async () => {
      controller.abort()
      return { width: 1680, height: 2000, close }
    })
    await expect(renderLesson6Jpeg(work(), images, controller.signal)).rejects.toMatchObject({ name: "AbortError" })
    expect(close).toHaveBeenCalledOnce()
    for (const image of images) expect(image.close).not.toHaveBeenCalled()
  })
})
