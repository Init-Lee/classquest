/**
 * 文件说明：课时 6 教师示例导出回归。
 * 职责：模拟浏览器画布与编码，核实身份隔离、各关现状、师生共用表格、取消与位图所有权。
 * 更新触发：教学示例内容、状态和下载合同变化时同步检查。
 */

import { afterEach, describe, expect, it, vi } from "vitest"
import type { Lesson6VisibleDraft } from "../../domains/portfolio/types"
import { buildLesson6TeachingFile, type Lesson6TeachingRecord } from "./lesson6-teacher-export"

function example(): Lesson6TeachingRecord {
  const draft: Lesson6VisibleDraft = {
    title: "关灯/这件事", layout: "grid2x2", byline: "不该出现的署名　0418",
    captions: {
      opening: { text: "已经十点了。", kind: "narration", position: "below", scale: "regular" },
      development: { text: "小阳：关灯吗？\n陈叔叔：我怕摔倒。", kind: "speech", position: "top", scale: "large" },
      turn: { text: "", kind: "narration", position: "bottom", scale: "regular" },
      ending: { text: "台阶看清了。", kind: "narration", position: "below", scale: "large" },
    },
  }
  const before = structuredClone(draft)
  before.title = "试读时的标题"
  before.captions.turn.text = "灯还亮着。"
  return { draft, before, feedback: "同学看懂了，所以删去第三格。", statement: "我选了台阶。", confirmed: true, finalized: true }
}

// 只模拟 JPG 帧头和扫描段。浏览器内的真实像素另验。
function jpg(extra: number[] = []) {
  return new Blob([new Uint8Array([
    0xff, 0xd8, ...extra, 0xff, 0xc0, 0, 11, 8, 7, 208, 6, 144, 1, 1, 17, 0,
    0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0, 1, 2, 3, 0xff, 0xd9,
  ])], { type: "image/jpeg" })
}

function setup(ready = Promise.resolve()) {
  const ctrl = new AbortController()
  const images = Array.from({ length: 4 }, () => ({ width: 768, height: 768, close: vi.fn() }))
  const close = vi.fn()
  const drawImage = vi.fn()
  const fillText = vi.fn()
  const ctx = {
    drawImage, fillText, fillRect: vi.fn(), beginPath: vi.fn(), roundRect: vi.fn(), fill: vi.fn(),
    measureText: (text: string) => ({ width: text.length * 32 }),
  }
  const toBlob = vi.fn<(done: BlobCallback) => void>(done => done(jpg()))
  const canvas = { width: 0, height: 0, getContext: () => ctx, toBlob }
  const createElement = vi.fn(() => canvas)
  vi.stubGlobal("document", { fonts: { ready }, createElement })
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 1680, height: 2000, close })))
  const build = (format: "jpg" | "html", record = example()) => buildLesson6TeachingFile(format, record, images, ctrl.signal)
  return { ctrl, images, close, drawImage, fillText, canvas, toBlob, createElement, build }
}

afterEach(() => { vi.unstubAllGlobals() })

const privateField = { enumerable: true, get() { throw new Error("越界读取") } }

describe("教师课时 6 示例文件", () => {
  it("JPG 只取当前示例标题和配文，不读署名、反馈、说明或试读记录，不关闭输入位图", async () => {
    const { build, images, canvas, close, fillText } = setup()
    const record = example()
    Object.defineProperties(record, { before: privateField, feedback: privateField, statement: privateField, student: privateField })
    Object.defineProperty(record.draft, "byline", privateField)
    const { blob, filename } = await build("jpg", record)
    expect(filename).toBe("教学演示-关灯-这件事.jpg")
    expect(blob.type).toBe("image/jpeg")
    expect(await blob.arrayBuffer()).toEqual(await jpg().arrayBuffer())
    expect(fillText.mock.calls.map(([line]) => line)).toEqual([
      "关灯/这件事", "已经十点了。", "小阳：关灯吗？", "陈叔叔：我怕摔倒。", "台阶看清了。",
    ])
    expect(close).toHaveBeenCalledOnce()
    expect([canvas.width, canvas.height]).toEqual([0, 0])
    for (const image of images) expect(image.close).not.toHaveBeenCalled()
  })

  it("教师 HTML 固定点击时的版本、图序和原文，三栏身份与三处记录留空，转义特殊字符", async () => {
    const { build, images, drawImage } = setup()
    const record = example()
    Object.defineProperties(record, { student: privateField, portfolio: privateField })
    record.feedback = "<script>示例</script>\n我删掉了第三格的字。"
    record.statement = "我选了「光 & 影」。"
    record.before!.title = '<img src="错误">'
    const original = images.slice()
    const task = build("html", record)
    record.draft.title = "稍后改名"
    record.draft.captions.opening.text = "稍后改字"
    record.before!.captions.turn.text = "稍后改试读版"
    record.feedback = "稍后改反馈"
    record.finalized = false
    images.reverse()
    const { blob, filename } = await task
    expect(drawImage.mock.calls.map(([image]) => image)).toEqual(original)
    expect(filename).toMatch(/^ClassQuest-模块2课时6教学演示快照-\d{4}-\d{2}-\d{2}\.html$/)
    expect(blob.type).toBe("text/html;charset=utf-8")
    const html = await blob.text()
    expect(html).toContain('<img src="data:image/jpeg;base64,')
    expect(html.match(/<img /g)).toHaveLength(1)
    for (const text of [
      "教学演示 · 未计入学生成绩", "试读反馈为教学示例", "关灯/这件事", "已经十点了。", "小阳：关灯吗？\n陈叔叔：我怕摔倒。",
      "已确认调整", "已定稿", "第 3 格 · 转 · 删去配文，改为留白", "灯还亮着。", "作者确认版",
      "&lt;script&gt;示例&lt;/script&gt;\n我删掉了第三格的字。", "&lt;img src=&quot;错误&quot;&gt;", "我选了「光 &amp; 影」。",
      "T1　图文表达", "T2　试读与取舍", "T3　创作说明与发布", "阶段快照", "不能恢复学习进度",
    ]) expect(html).toContain(text)
    expect(html).not.toMatch(/署名|0418|稍后改|学生原文|前课进度|<script|https?:\/\/|blob:|sha256:|已上墙/)
    for (const label of ["班级", "姓名", "四位班学号"]) {
      expect(html).toContain(`<span class="label">${label}</span><p class="value"></p>`)
    }
    const rows = html.split("<tbody>")[1].split("</tbody>")[0].match(/<tr>[\s\S]*?<\/tr>/g)!
    expect(rows).toHaveLength(3)
    for (const row of rows) {
      expect(row.match(/<td[ >]/g)).toHaveLength(4)
      expect(row).toContain('<td class="teacher-record"><div class="handwrite"></div></td>')
      expect(row).not.toMatch(/[√×★]/)
    }
  })

  it("直接从前面关卡下载，未试读、反馈和说明待填写、四格留白均如实呈现", async () => {
    const { build } = setup()
    const record = example()
    for (const caption of Object.values(record.draft.captions)) {
      caption.text = ""
      caption.kind = "narration"
    }
    const early = { ...record, before: null, feedback: "", statement: "", confirmed: false, finalized: false }
    const html = await (await build("html", early)).blob.text()
    expect(html).toContain("尚未试读")
    expect(html).toContain("尚未确认调整")
    expect(html).toContain("尚未定稿")
    expect(html).toContain("尚无试读版")
    expect(html.match(/>留白<\/p>/g)).toHaveLength(4)
    expect(html.match(/>未填写<\/p>/g)).toHaveLength(2)
    expect(html).not.toMatch(/已定稿|作者确认版|已确认调整|课时 5 已完成/)
    expect((await build("jpg", early)).blob.type).toBe("image/jpeg")
  })

  it("试读后可对照未确认改动，已确认调整也不代替定稿", async () => {
    const { build } = setup()
    const pending = await (await build("html", { ...example(), confirmed: false, finalized: false })).blob.text()
    expect(pending).toContain("当前版（待确认）")
    expect(pending).toContain("试读时的标题")
    expect(pending).not.toMatch(/已定稿|作者确认版|已确认调整/)
    const confirmed = await (await build("html", { ...example(), finalized: false })).blob.text()
    expect(confirmed).toContain("作者确认版")
    expect(confirmed).toContain("已确认调整")
    expect(confirmed).toContain("尚未定稿")
    expect(confirmed).not.toContain("已定稿")
  })

  it("离开教师模式时可在字体和编码阶段取消，均不交出文件", async () => {
    const waiting = setup(new Promise<void>(() => {}))
    const task = waiting.build("html")
    waiting.ctrl.abort()
    await expect(task).rejects.toMatchObject({ name: "AbortError" })
    expect(waiting.createElement).not.toHaveBeenCalled()
    const rendering = setup()
    rendering.toBlob.mockImplementationOnce(() => rendering.ctrl.abort())
    await expect(rendering.build("jpg")).rejects.toMatchObject({ name: "AbortError" })
    expect([rendering.canvas.width, rendering.canvas.height]).toEqual([0, 0])
    expect(rendering.close).not.toHaveBeenCalled()
  })

  it("缺图或对白不完整时阻止残缺文件，编码异常不带入快照", async () => {
    const { images, build, toBlob } = setup()
    const invalid = example()
    invalid.draft.captions.development.text = "没有说话人"
    await expect(build("jpg", invalid)).rejects.toThrow("第 2 格")
    expect(toBlob).not.toHaveBeenCalled()
    toBlob.mockImplementationOnce(done => done(jpg([0xff, 0xe1, 0, 6, 69, 120, 105, 102])))
    await expect(build("html")).rejects.toThrow("额外信息")
    images.pop()
    await expect(build("html")).rejects.toThrow("四格")
  })
})
