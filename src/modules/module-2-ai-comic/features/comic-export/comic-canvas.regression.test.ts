/**
 * 模块二漫画排版与导出回归。用固定字宽和模拟编码器核对规则，
 * 真实中文字体、像素与下载效果另在浏览器验收。
 */

import { readFileSync } from "node:fs"
import { afterEach, describe, expect, it, vi } from "vitest"
import { lesson6DialogueIssue } from "../../domains/portfolio/lesson6-dialogue"
import type { Lesson6Caption, Lesson6VisibleDraft } from "../../domains/portfolio/types"
import {
  checkLesson6Layout, checkLesson6TeachingLayout, comicJpegFilename, comicPanelRect, drawComicPage,
  drawLesson6Artwork, drawLesson6TeachingArtwork, encodeComicJpeg, type ComicPage,
} from "./comic-canvas"

const segmenter = new Intl.Segmenter("zh", { granularity: "grapheme" })

function page(texts = ["", "", "", ""]): ComicPage {
  return {
    title: "关灯这件事",
    panels: texts.map((text, i) => ({
      image: { width: i === 0 ? 800 : 400, height: i === 1 ? 800 : 400 } as ImageBitmap,
      text,
    })),
  }
}

function fakeJpeg(length = 16): Blob {
  const bytes = new Uint8Array(length)
  bytes.set([0xff, 0xd8, 0xff])
  return new Blob([bytes], { type: "image/jpeg" })
}

function surface() {
  const ctx = {
    font: "",
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    roundRect: vi.fn(),
    fill: vi.fn(),
    measureText(text: string) {
      const size = Number(this.font.match(/(\d+)px/)?.[1])
      return { width: Array.from(segmenter.segment(text)).length * size }
    },
  }
  const toBlob = vi.fn<(done: BlobCallback, mime: string, quality: number) => void>(done => done(fakeJpeg()))
  const canvas = { getContext: () => ctx, toBlob } as unknown as HTMLCanvasElement
  const lines = () => ctx.fillText.mock.calls.slice(1).map(([line]) => line as string)
  return { ctx, canvas, lines, toBlob }
}

afterEach(() => { vi.unstubAllGlobals() })

describe("教师示范与公开四格画布", () => {
  it("A 版白底无字，横图、竖图和方图按原比例完整居中", () => {
    const { canvas, ctx } = surface()
    expect(drawComicPage(canvas, page(), "comic")).toEqual([])
    expect([canvas.width, canvas.height]).toEqual([1680, 2000])
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 1680, 2000)
    expect([0, 1, 2, 3].map(comicPanelRect)).toEqual([
      { x: 60, y: 160, width: 768, height: 888 }, { x: 852, y: 160, width: 768, height: 888 },
      { x: 60, y: 1072, width: 768, height: 888 }, { x: 852, y: 1072, width: 768, height: 888 },
    ])
    expect(() => comicPanelRect(4)).toThrow(RangeError)
    expect(ctx.drawImage.mock.calls.map(args => args.slice(1))).toEqual([
      [60, 352, 768, 384], [1044, 160, 384, 768], [60, 1072, 768, 768], [852, 1072, 768, 768],
    ])
    expect(ctx.fillText.mock.calls).toEqual([["关灯这件事", 840, 80]])
  })

  it("B 版保留四段原文，只作课堂对照", async () => {
    const { canvas, lines, toBlob } = surface()
    const novel = JSON.parse(readFileSync("public/module-2/samples/guan-deng-lesson3/source-novel.json", "utf8"))
    const texts: string[] = novel.parts.map((part: { text: string }) => part.text)
    expect(drawComicPage(canvas, page(texts), "original")).toEqual([])
    expect(lines().join("")).toBe(texts.join(""))
    await expect(encodeComicJpeg(canvas)).rejects.toThrow()
    expect(toBlob).not.toHaveBeenCalled()
  })

  it("C 版在逗号处换行，保留主动换行和留白", () => {
    const { canvas, lines } = surface()
    const source = page(["", "陈叔叔说：“以前这里暗，我下楼得停一下。”", "灯还亮着。\r\n他改变了主意。", ""])
    expect(drawComicPage(canvas, source, "comic")).toEqual([])
    expect(lines()).toEqual(["陈叔叔说：“以前这里暗，", "我下楼得停一下。”", "灯还亮着。", "他改变了主意。"])
  })

  it("自动折行不拆组合字或表情，不让右引号落在下一行行首", () => {
    const { canvas, lines } = surface()
    const captions = ["e\u0301".repeat(32), "👨‍👩‍👦".repeat(25), "a".repeat(32), "光".repeat(19) + "。”" + "暗".repeat(17)]
    expect(drawComicPage(canvas, page(captions), "comic")).toEqual([])
    expect(lines().join("")).toBe(captions.join(""))
    expect(lines()).toHaveLength(8)
    for (const line of lines()) expect(line).not.toMatch(/^(?:。|”|\u0301|\u200d)|\u200d$/u)
    expect(lines().slice(2, 4).every(line => /^(👨‍👩‍👦)+$/u.test(line))).toBe(true)
  })

  it("空标题、标题过长、缺图、超过两行或格数错误均阻止下载，旧画布失效", async () => {
    const { canvas, toBlob } = surface()
    drawComicPage(canvas, page(), "comic")
    const draft = page(["", "甲\n乙\n丙", "光".repeat(41), ""])
    draft.panels[0].image = { width: 0, height: 0 } as ImageBitmap
    const issues = drawComicPage(canvas, { ...draft, title: "灯".repeat(30) }, "comic")
    expect(issues.join("")).toMatch(/标题.*第 1 格.*第 2 格.*第 3 格/)
    await expect(encodeComicJpeg(canvas)).rejects.toThrow()
    expect(drawComicPage(canvas, { ...page(), title: " " }, "comic")[0]).toContain("标题")
    expect(drawComicPage(canvas, page([""]), "comic")[0]).toContain("四格")
    expect(toBlob).not.toHaveBeenCalled()
  })

  it("成品超出建议体积时依次调整质量，再重新解码核对尺寸", async () => {
    const { canvas, toBlob } = surface()
    drawComicPage(canvas, page(), "comic")
    const close = vi.fn()
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 1680, height: 2000, close }))
    toBlob.mockImplementation((done, mime, q) => {
      expect(mime).toBe("image/jpeg")
      done(fakeJpeg(q > 0.8 ? 1_000_001 : 800_000))
    })
    expect((await encodeComicJpeg(canvas)).size).toBe(800_000)
    expect(toBlob.mock.calls.map(call => call[2])).toEqual([0.88, 0.83, 0.78])
    expect(close).toHaveBeenCalledOnce()
  })

  it("拒绝空文件、伪 JPG、解码失败和尺寸异常", async () => {
    const { canvas, toBlob } = surface()
    drawComicPage(canvas, page(), "comic")
    toBlob.mockImplementationOnce(done => done(null))
      .mockImplementationOnce(done => done(new Blob(["bad"], { type: "image/jpeg" })))
    await expect(encodeComicJpeg(canvas)).rejects.toThrow("生成失败")
    await expect(encodeComicJpeg(canvas)).rejects.toThrow("格式")
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue({ width: 1, height: 1, close: vi.fn() }))
    await expect(encodeComicJpeg(canvas)).rejects.toThrow("无法打开")
    await expect(encodeComicJpeg(canvas)).rejects.toThrow("尺寸")
  })

  it("下载期间改稿，丢弃已过期的图", async () => {
    const { canvas } = surface()
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 1680, height: 2000, close: vi.fn() }))
    drawComicPage(canvas, page(), "comic")
    const previous = encodeComicJpeg(canvas)
    drawComicPage(canvas, page(["", "", "灯还亮着。", ""]), "comic")
    await expect(previous).rejects.toThrow("已更新")
  })

  it("学生文件名保留四位学号和姓名，清洗分隔符，长标题不会挤掉署名", () => {
    expect(comicJpegFilename("灯光.jpg", "演示/甲　0418")).toBe("0418-演示-甲-灯光.jpg")
    expect(comicJpegFilename("夜".repeat(100), "阿　明　0007")).toBe("0007-阿-明-" + "夜".repeat(63) + ".jpg")
    expect(() => comicJpegFilename("灯光", "小明　418")).toThrow("四位学号")
  })

  it("教师演示文件名仅取作品名，处理非法字符、保留名和空值", () => {
    expect(comicJpegFilename(" 关灯这件事 ")).toBe("关灯这件事.jpg")
    expect(comicJpegFilename("../夜色:台阶?.JPG")).toBe("夜色-台阶.jpg")
    expect(comicJpegFilename("CON")).toBe("_CON.jpg")
    expect(comicJpegFilename(" /\\:*? ")).toBe("漫画作品.jpg")
  })
})

const SIGNATURE = "测试同学　0418"

function studentDraft(): Lesson6VisibleDraft {
  const blank = (): Lesson6Caption => ({ text: "", kind: "narration", position: "below", scale: "regular" })
  return {
    title: "一起出发", byline: SIGNATURE, layout: "grid2x2",
    captions: { opening: blank(), development: blank(), turn: blank(), ending: blank() },
  }
}

function studentSurface() {
  const result = surface()
  const images = page().panels.map(panel => panel.image)
  vi.stubGlobal("document", { createElement: () => surface().canvas })
  const render = (draft: Lesson6VisibleDraft) => {
    const issues = checkLesson6Layout(draft)
    expect(drawLesson6Artwork(result.canvas, draft, images)).toEqual(issues)
    return issues
  }
  const lines = () => result.ctx.fillText.mock.calls.slice(2).map(([line]) => line as string)
  return { ...result, images, render, lines }
}

describe("学生作品排版与提交前核对", () => {
  it("四格都可留白，横竖方图居中，公开文字只含标题、署名和格内文字", () => {
    const { ctx, render } = studentSurface()
    const draft = { ...studentDraft(), reflectionDraft: "私有反馈", statement: "私有说明" }
    expect(render(draft)).toEqual([])
    expect(ctx.fillText.mock.calls.map(([text]) => text)).toEqual(["一起出发", SIGNATURE])
    expect(ctx.fillText.mock.calls[0][2]).toBeLessThan(ctx.fillText.mock.calls[1][2])
    expect(ctx.drawImage.mock.calls.map(args => args.slice(1))).toEqual([
      [60, 352, 768, 384], [1044, 160, 384, 768], [60, 1072, 768, 768], [852, 1072, 768, 768],
    ])
    expect(ctx.roundRect).not.toHaveBeenCalled()
  })

  it("对白加圆角浅底，图内文字有底色，格下及两种字号按真实位置排版", () => {
    const { ctx, render } = studentSurface()
    const draft = studentDraft()
    const { opening, development, turn, ending } = draft.captions
    Object.assign(opening, { text: "小红：慢一点。", position: "top", kind: "speech" })
    Object.assign(development, { text: "水面静了。", position: "bottom", scale: "large" })
    Object.assign(turn, { text: "小明：到了吗？", kind: "speech", scale: "large" })
    ending.text = "终于到了。"
    const fonts: string[] = []
    ctx.fillText.mockImplementation(() => { fonts.push(ctx.font) })
    expect(render(draft)).toEqual([])
    expect(fonts.map(font => font.match(/\d+px/)?.[0])).toEqual(["72px", "42px", "32px", "38px", "38px", "32px"])
    const [, , first, second, third, fourth] = ctx.fillText.mock.calls
    expect(first[2]).toBeGreaterThan(160)
    expect(first[2]).toBeLessThan(280)
    expect(second[2]).toBeGreaterThan(808)
    expect(second[2]).toBeLessThan(928)
    expect(third[2]).toBe(1900)
    expect(fourth[2]).toBe(1900)
    expect(ctx.roundRect.mock.calls.map(args => args[4])).toEqual([32, 6, 32])
  })

  it("换行不拆组合字和家庭表情，避开段头中文引号，完整保留长英文与手动断行", () => {
    const { render, lines } = studentSurface()
    const draft = studentDraft()
    draft.captions.opening.text = "e\u0301".repeat(28)
    draft.captions.development.text = "👨‍👩‍👦".repeat(27)
    draft.captions.turn.text = "a".repeat(28)
    draft.captions.ending.text = "天" + "黑".repeat(15) + "。”" + "风".repeat(14)
    expect(render(draft)).toEqual([])
    expect(lines()).toHaveLength(8)
    expect(lines().join("")).toBe(Object.values(draft.captions).map(caption => caption.text).join(""))
    expect(lines().slice(0, 2).every(line => /^(e\u0301)+$/u.test(line))).toBe(true)
    expect(lines().slice(2, 4).every(line => /^(👨‍👩‍👦)+$/u.test(line))).toBe(true)
    expect(lines()[7]).not.toMatch(/^[。”]/u)
    const manual = studentDraft()
    manual.captions.turn.text = "上句\r\n下句"
    expect(render(manual)).toEqual([])
    expect(lines().slice(-2)).toEqual(["上句", "下句"])
  })

  it("空标题、超长署名、主动换行过多或宽度超界定位到字段，整段不裁字、不生成残缺版", async () => {
    const { canvas, ctx, render, toBlob } = studentSurface()
    const draft = studentDraft()
    expect(render(draft)).toEqual([])
    ctx.fillText.mockClear()
    draft.title = "   "
    draft.byline = "长".repeat(60) + "　0418"
    draft.captions.development.text = "甲\n乙\n丙"
    draft.captions.turn.text = "山".repeat(42)
    draft.captions.turn.scale = "large"
    draft.captions.ending.text = "这一格能放下。"
    const before = structuredClone(draft)
    expect(render(draft).join("")).toMatch(/标题.*署名.*第 2 格.*第 3 格.*常规字/)
    expect(draft).toEqual(before)
    expect(ctx.fillText.mock.calls.map(([text]) => text)).toEqual(["这一格能放下。"])
    await expect(encodeComicJpeg(canvas)).rejects.toThrow("排版")
    expect(toBlob).not.toHaveBeenCalled()
    draft.title = "灯".repeat(80)
    draft.byline = SIGNATURE
    draft.captions.development.text = ""
    draft.captions.turn.scale = "regular"
    expect(render(draft)).toHaveLength(1)
    draft.title = "一起出发"
    expect(render(draft)).toEqual([])
  })

  it("同一格移至上沿后减少可用宽度，提示换到格下", () => {
    const { render } = studentSurface()
    const draft = studentDraft()
    draft.captions.opening.text = "风".repeat(44)
    draft.captions.opening.position = "top"
    expect(render(draft)[0]).toMatch(/第 1 格.*格下/)
    draft.captions.opening.position = "below"
    expect(render(draft)).toEqual([])
  })

  it("标题可适度缩小，零宽字符不充当标题，标题和署名不能跨行", () => {
    const { render, ctx } = studentSurface()
    const draft = studentDraft()
    draft.title = "光".repeat(24)
    const fonts: string[] = []
    ctx.fillText.mockImplementation(() => { fonts.push(ctx.font) })
    expect(render(draft)).toEqual([])
    expect(fonts[0]).toContain("62px")
    draft.title = "\u200b\u200d"
    expect(render(draft)[0]).toContain("标题")
    draft.title = "一\n二"
    draft.byline = "三\u2028四　0418"
    expect(render(draft).join("")).toMatch(/标题.*署名/)
  })

  it("字宽放得下但组合符号超出行高时也阻止残缺版", () => {
    const { render, canvas, ctx } = studentSurface()
    vi.stubGlobal("document", { createElement: () => canvas })
    const measure = ctx.measureText.bind(ctx)
    const draft = studentDraft()
    draft.captions.ending.text = "e\u0301"
    vi.spyOn(ctx, "measureText").mockImplementation(text => text === draft.captions.ending.text
      ? { width: 32, actualBoundingBoxAscent: 45, actualBoundingBoxDescent: 6 } : measure(text))
    expect(render(draft)[0]).toContain("第 4 格")
    expect(ctx.fillText.mock.calls.map(([line]) => line)).toEqual([draft.title, SIGNATURE])
  })

  it("画布不可用或缺少图片时不登记为完整作品", async () => {
    const { canvas, images } = studentSurface()
    const draft = studentDraft()
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) })
    expect(checkLesson6Layout(draft)[0]).toContain("无法绘制")
    expect(drawLesson6Artwork(canvas, draft, images.slice(1))[0]).toContain("四格")
    expect(drawLesson6Artwork(canvas, draft, [images[0], { width: 0 } as ImageBitmap, ...images.slice(2)])[0]).toContain("第 2 格")
    await expect(encodeComicJpeg(canvas)).rejects.toThrow("排版")
  })
})

describe("学生署名和逐句对白", () => {
  it("姓名带内部空格，四位学号保留前导零。署名在标题和图片之间，同一张画布可编码 JPG", async () => {
    const { ctx, render, canvas, toBlob } = studentSurface()
    const draft = { ...studentDraft(), byline: "测试 同学　甲　0418" }
    expect(render(draft)).toEqual([])
    const [title, signature] = ctx.fillText.mock.calls
    expect(signature[0]).toBe(draft.byline)
    expect(signature[1]).toBe(840)
    expect(signature[2] - 21).toBeGreaterThan(title[2] + 36)
    expect(signature[2] + 21).toBeLessThan(comicPanelRect(0).y)
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 1680, height: 2000, close: vi.fn() }))
    expect((await encodeComicJpeg(canvas)).type).toBe("image/jpeg")
    expect(toBlob).toHaveBeenCalledOnce()
  })

  it("笔名、空姓名、缺位学号、半角分隔或旧稿缺失署名时不打印并提示回第一课", async () => {
    const { ctx, render, canvas, toBlob } = studentSurface()
    for (const byline of ["南风", "", "　0418", "\u200b　0418", "测试同学　418", "测试同学　04180", "测试同学　04a8", "测试同学 0418"]) {
      expect(render(studentDraft())).toEqual([])
      ctx.fillText.mockClear()
      expect(render({ ...studentDraft(), byline }).join("")).toMatch(/署名.*姓名.*四位学号.*课时 1/)
      expect(ctx.fillText.mock.calls.map(([text]) => text)).toEqual(["一起出发"])
      await expect(encodeComicJpeg(canvas)).rejects.toThrow("排版")
    }
    const incomplete = studentDraft()
    Reflect.deleteProperty(incomplete, "byline")
    expect(render(incomplete).join("")).toContain("课时 1")
    expect(toBlob).not.toHaveBeenCalled()
  })

  it("教师原文与示范图仍然只绘制原标题和示例文本，不继承学生署名", () => {
    const { ctx, canvas, render } = studentSurface()
    expect(render(studentDraft())).toEqual([])
    const sample = { ...page(["你好。", "", "", ""]), byline: SIGNATURE }
    for (const mode of ["comic", "original"] as const) {
      ctx.fillText.mockClear()
      expect(drawComicPage(canvas, sample, mode)).toEqual([])
      expect(ctx.fillText.mock.calls[0]).toEqual([sample.title, 840, 80])
      expect(ctx.fillText.mock.calls.map(([text]) => text)).toEqual([sample.title, "你好。"])
    }
  })

  it("一句或两句对白各占一行，含组合字和表情也原样保留", () => {
    const { ctx, render, lines } = studentSurface()
    const draft = studentDraft()
    const first = "小明：早上好！"
    const second = "小红：你好！e\u0301👨‍👩‍👦"
    Object.assign(draft.captions.development, { text: first + "\r\n" + second, kind: "speech" })
    Object.assign(draft.captions.turn, { text: "小明：出发吧。", kind: "speech" })
    expect(render(draft)).toEqual([])
    expect(lines()).toEqual([first, second, "小明：出发吧。"])
    const [, , left, right] = ctx.fillText.mock.calls
    expect(left[1]).toBe(right[1])
    expect(left[2]).toBeLessThan(right[2])
  })

  it("缺说话人、缺台词、只写第二句或多于两句时复用编辑器的同一条提示", async () => {
    const { canvas, ctx, render, toBlob } = studentSurface()
    const draft = studentDraft()
    const panel = draft.captions.ending
    panel.kind = "speech"
    for (const text of ["", "你好。", "小明：", "\n小红：你好", "小明：你好。\n：你好。", "甲：一\n乙：二\n甲：三"]) {
      panel.text = text
      const issue = lesson6DialogueIssue(panel, 3)
      expect(issue).toContain("第 4 格")
      expect(render(draft)).toEqual([issue])
      await expect(encodeComicJpeg(canvas)).rejects.toThrow("排版")
    }
    expect(ctx.roundRect).not.toHaveBeenCalled()
    expect(toBlob).not.toHaveBeenCalled()
  })

  it("一句超过一行也不能借用下一行，按格和句子定位，长旁白照常自动换行", async () => {
    const { canvas, ctx, render, lines, toBlob } = studentSurface()
    const draft = studentDraft()
    const panel = draft.captions.turn
    const fits = "小明：" + "好".repeat(19)
    const long = fits + "啊"
    panel.kind = "speech"
    panel.text = fits
    expect(render(draft)).toEqual([])
    expect(lines()).toEqual([fits])
    for (const [text, sentence] of [[long, "第一句"], ["小红：再见。\n" + long, "第二句"]]) {
      ctx.fillText.mockClear()
      panel.text = text
      const issues = render(draft)
      expect(issues[0]).toMatch(/第 3 格.*一行.*缩短/)
      expect(issues[0]).toContain(sentence)
      expect(lines()).toEqual([])
      await expect(encodeComicJpeg(canvas)).rejects.toThrow("排版")
    }
    expect(toBlob).not.toHaveBeenCalled()
    ctx.fillText.mockClear()
    panel.kind = "narration"
    panel.text = long + "呀"
    expect(render(draft)).toEqual([])
    expect(lines()).toHaveLength(2)
    expect(lines().join("")).toBe(panel.text)
  })
})

describe("教师逐关排版不带署名", () => {
  it("教师忽略传入署名，标题缩小、逐句对白、字号、位置和留白与学生一致", () => {
    const { canvas, ctx, images } = studentSurface()
    const draft = studentDraft()
    draft.title = "风".repeat(24)
    draft.captions.opening = { kind: "speech", text: "小阳：等一下！\n小丽：好的。", position: "top", scale: "regular" }
    draft.captions.turn = { kind: "narration", text: "灯亮了。", position: "bottom", scale: "large" }
    const fonts: string[] = []
    ctx.fillText.mockImplementation(() => { fonts.push(ctx.font) })
    expect(checkLesson6TeachingLayout(draft)).toEqual([])
    expect(drawLesson6TeachingArtwork(canvas, draft, images)).toEqual([])
    expect(ctx.fillText.mock.calls.map(([text]) => text)).toEqual([draft.title, "小阳：等一下！", "小丽：好的。", "灯亮了。"])
    expect(fonts.map(font => font.match(/\d+px/)?.[0])).toEqual(["62px", "32px", "32px", "38px"])
    expect(ctx.fillText.mock.calls[1][2]).toBeGreaterThan(comicPanelRect(0).y)
    expect(ctx.fillText.mock.calls[2][2]).toBeLessThan(comicPanelRect(0).y + 140)
    expect(ctx.fillText.mock.calls[3][2]).toBeGreaterThan(comicPanelRect(2).y + 640)
    expect(ctx.roundRect.mock.calls.map(args => args[4])).toEqual([32, 6])
    expect(draft.byline).toBe(SIGNATURE)
    draft.byline = ""
    expect(checkLesson6TeachingLayout(draft)).toEqual([])
    expect(checkLesson6Layout(draft)[0]).toContain("署名")
  })

  it("空标题、半句对白、超长和缺图阻止示例下载，清空旁白后仍可整页留白", async () => {
    const { canvas, images, ctx } = studentSurface()
    const draft = { ...studentDraft(), byline: "" }
    expect(drawLesson6TeachingArtwork(canvas, draft, images)).toEqual([])
    expect(ctx.fillText.mock.calls).toEqual([[draft.title, 840, 80]])
    draft.title = " "
    draft.captions.opening.kind = "speech"
    draft.captions.development.text = "光".repeat(55)
    draft.captions.ending.kind = "speech"
    draft.captions.ending.text = "小阳："
    const problems = checkLesson6TeachingLayout(draft)
    expect(problems.join("")).toMatch(/标题.*第 1 格.*说话人.*第 2 格.*第 4 格.*台词/)
    expect(drawLesson6TeachingArtwork(canvas, draft, images)).toEqual(problems)
    await expect(encodeComicJpeg(canvas)).rejects.toThrow("排版")
    expect(drawLesson6TeachingArtwork(canvas, draft, images.slice(1))[0]).toContain("四格")
  })
})
