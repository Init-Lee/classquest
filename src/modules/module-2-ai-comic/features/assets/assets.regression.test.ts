/**
 * 文件说明：模块 2 图片资产纯逻辑与上传服务回归测试。
 * 职责：锁定 SHA-256 纯 JS 兜底的标准测试向量（并与 crypto.subtle 交叉核对）、按魔数识别 PNG/JPEG/WebP 与拒绝改后缀的非图片、解码前读取文件头尺寸、EXIF 方向与显示尺寸的对应、限额判断、主图 / 缩略图尺寸规划、串行队列、版本库存去重，以及课时 3 面板上传的前置校验冻结、深拷贝防突变与 prepareModule2Image 复用。
 * 更新触发：sha256.ts、image-sniff.ts、image-plan.ts、serial-queue.ts、image-versions.ts、upload-panel-image.ts、准备图片的尺寸规则或 RESOURCE_LIMITS / IMAGE_PRESETS 变化时，需要同步更新本文件；真实画布编码仍在浏览器里核对。
 */

import { afterEach, describe, expect, it, vi } from "vitest"
import { sha256Hex, sha256HexFallback } from "./sha256"
import { checkImageLimits, readImageHeader, readJpegExifOrientation, reconcileRecordedImageSize, sniffImageMime } from "./image-sniff"
import { Module2ImageError, prepareModule2Image } from "./asset-service"
import { captureModule2Lesson3PanelUpload, uploadModule2Lesson3PanelImage } from "./upload-panel-image"
import { computeScaledSize, planMainImage, planThumbnail } from "./image-plan"
import { createLimitedRunner } from "./serial-queue"
import {
  addModule2ImageVersion,
  buildModule2Lesson2ImageVersion,
  buildModule2Lesson3ImageVersion,
  captureModule2Lesson3UploadContext,
  validateAndFreezeModule2Lesson3UploadInput,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import { decodeModule2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/validate"
import {
  createNewModule2Portfolio,
  type ImageSlot,
  type Lesson3PanelSlot,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { RESOURCE_LIMITS } from "@/modules/module-2-ai-comic/constants/resource-limits"

const text = (value: string) => new TextEncoder().encode(value)

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("SHA-256", () => {
  // FIPS 180-2 / NIST 标准测试向量
  const vectors: Array<[string, Uint8Array, string]> = [
    ["空输入", new Uint8Array(0), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"],
    ["abc", text("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"],
    ["448 位", text("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"), "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"],
    ["896 位", text("abcdefghbcdefghicdefghijdefghijkefghijklfghijklmghijklmnhijklmnoijklmnopjklmnopqklmnopqrlmnopqrsmnopqrstnopqrstu"), "cf5b16a778af8380036ce59e7b0492370b249b11e8f07a51afac45037afee9d1"],
    ["一百万个 a", new Uint8Array(1_000_000).fill(0x61), "cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0"],
  ]

  for (const [name, input, expected] of vectors) {
    it(`纯 JS 兜底：${name}`, () => {
      expect(sha256HexFallback(input)).toBe(expected)
    })
  }

  it("分块边界长度（55/56/63/64/65/119/120 字节）与 crypto.subtle 一致", async () => {
    for (const length of [1, 55, 56, 63, 64, 65, 119, 120, 1000]) {
      const data = Uint8Array.from({ length }, (_, index) => (index * 31 + 7) & 0xff)
      expect(sha256HexFallback(data)).toBe(await sha256Hex(data))
    }
  })

  it("crypto.subtle 不可用时自动使用兜底实现", async () => {
    vi.stubGlobal("crypto", undefined)
    expect(await sha256Hex(text("abc"))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
  })
})

function pngHeader(width: number, height: number, colorType: number, extraChunk?: string): Uint8Array {
  const bytes: number[] = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  const u32 = (value: number) => [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]
  const chunk = (type: string, data: number[]) => {
    bytes.push(...u32(data.length), ...Array.from(text(type)), ...data, 0, 0, 0, 0)
  }
  chunk("IHDR", [...u32(width), ...u32(height), 8, colorType, 0, 0, 0])
  if (extraChunk) chunk(extraChunk, [0, 0])
  chunk("IDAT", [0])
  return Uint8Array.from(bytes)
}

function jpegHeader(width: number, height: number): Uint8Array {
  return Uint8Array.from([
    0xff, 0xd8,
    0xff, 0xe0, 0x00, 0x10, ...Array.from(text("JFIF")), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0,
    0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1,
  ])
}

function webpVp8xHeader(width: number, height: number, alpha: boolean): Uint8Array {
  const bytes = new Uint8Array(30)
  bytes.set(text("RIFF"), 0)
  bytes.set(text("WEBP"), 8)
  bytes.set(text("VP8X"), 12)
  bytes[16] = 10
  bytes[20] = alpha ? 0x10 : 0
  const w = width - 1
  const h = height - 1
  bytes.set([w & 0xff, (w >> 8) & 0xff, (w >> 16) & 0xff], 24)
  bytes.set([h & 0xff, (h >> 8) & 0xff, (h >> 16) & 0xff], 27)
  return bytes
}

describe("按魔数识别 MIME", () => {
  it("识别 PNG、JPEG、WebP，不看后缀", () => {
    expect(sniffImageMime(pngHeader(10, 10, 2))).toEqual({ ok: true, mime: "image/png" })
    expect(sniffImageMime(jpegHeader(10, 10))).toEqual({ ok: true, mime: "image/jpeg" })
    expect(sniffImageMime(webpVp8xHeader(10, 10, false))).toEqual({ ok: true, mime: "image/webp" })
  })

  it("改了后缀的文本文件、GIF、PDF、空文件明确提示不支持", () => {
    const fake = sniffImageMime(text("这其实是一份文本，只是改名成了 .png"))
    expect(fake.ok).toBe(false)
    if (!fake.ok) expect(fake.message).toContain("PNG、JPEG、WebP")
    const gif = sniffImageMime(text("GIF89a......"))
    expect(!gif.ok && gif.message).toContain("GIF")
    const pdf = sniffImageMime(text("%PDF-1.7"))
    expect(!pdf.ok && pdf.message).toContain("PDF")
    expect(sniffImageMime(new Uint8Array(0)).ok).toBe(false)
  })
})

describe("解码前读取文件头尺寸", () => {
  it("PNG：宽高与透明通道（颜色类型 6 / tRNS）", () => {
    expect(readImageHeader(pngHeader(1024, 768, 2), "image/png")).toEqual({ width: 1024, height: 768, mayHaveAlpha: false })
    expect(readImageHeader(pngHeader(64, 32, 6), "image/png")?.mayHaveAlpha).toBe(true)
    expect(readImageHeader(pngHeader(64, 32, 3, "tRNS"), "image/png")?.mayHaveAlpha).toBe(true)
  })

  it("JPEG：从 SOF 段读取宽高", () => {
    expect(readImageHeader(jpegHeader(4000, 3000), "image/jpeg")).toEqual({ width: 4000, height: 3000, mayHaveAlpha: false })
  })

  it("WebP VP8X：宽高与透明标记", () => {
    expect(readImageHeader(webpVp8xHeader(2000, 1000, true), "image/webp")).toEqual({ width: 2000, height: 1000, mayHaveAlpha: true })
  })

  it("截断文件读不出尺寸", () => {
    expect(readImageHeader(pngHeader(10, 10, 2).subarray(0, 20), "image/png")).toBeNull()
    expect(readImageHeader(Uint8Array.from([0xff, 0xd8, 0xff]), "image/jpeg")).toBeNull()
  })
})

describe("限额判断", () => {
  it("字节数、单边与总像素超限都拒绝，未超限返回 null", () => {
    expect(checkImageLimits(1024, 1536, 1024)).toBeNull()
    expect(checkImageLimits(RESOURCE_LIMITS.imageMaxBytes + 1, 10, 10)).toContain("太大")
    expect(checkImageLimits(1024, RESOURCE_LIMITS.imageMaxSide + 1, 10)).toContain("尺寸")
    // 单边不超限但总像素超限（巨像素小文件）
    expect(checkImageLimits(1024, 8000, 8000)).toContain("像素")
  })
})

describe("主图与缩略图规划", () => {
  it("长边 1536，小图不放大不裁切；缩小时按透明选择输出格式", () => {
    expect(computeScaledSize(1024, 1024, 1536)).toEqual({ width: 1024, height: 1024, scaled: false })
    expect(planMainImage(1024, 1024, false)).toEqual({ keepOriginal: true, width: 1024, height: 1024 })
    expect(planMainImage(3000, 2000, false)).toEqual({ keepOriginal: false, width: 1536, height: 1024, mime: "image/jpeg", quality: 0.88 })
    expect(planMainImage(2000, 4000, true)).toEqual({ keepOriginal: false, width: 768, height: 1536, mime: "image/png", quality: undefined })
  })

  it("缩略图长边 384，小图不放大", () => {
    expect(planThumbnail(3000, 2000, false)).toEqual({ width: 384, height: 256, mime: "image/jpeg", quality: 0.88 })
    expect(planThumbnail(100, 50, true)).toEqual({ width: 100, height: 50, mime: "image/png", quality: undefined })
  })
})

describe("图片处理串行队列", () => {
  it("并发 1 时按顺序逐个执行，单个失败不阻断后续", async () => {
    const run = createLimitedRunner(1)
    const order: string[] = []
    let active = 0
    let maxActive = 0
    const task = (name: string, fail = false) => run(async () => {
      active += 1
      maxActive = Math.max(maxActive, active)
      order.push(`start:${name}`)
      await new Promise(resolve => setTimeout(resolve, 5))
      order.push(`end:${name}`)
      active -= 1
      if (fail) throw new Error(name)
      return name
    })
    const results = await Promise.allSettled([task("a"), task("b", true), task("c")])
    expect(maxActive).toBe(1)
    expect(order).toEqual(["start:a", "end:a", "start:b", "end:b", "start:c", "end:c"])
    expect(results.map(item => item.status)).toEqual(["fulfilled", "rejected", "fulfilled"])
    expect(() => createLimitedRunner(0)).toThrow()
  })
})

describe("图片版本入库存", () => {
  it("原图与主图相同只登记一次，已在库存中的资产不重复登记", () => {
    const asset = `sha256:${"a".repeat(64)}`
    const base = createNewModule2Portfolio()
    const v1 = {
      id: "v1", slot: "other" as const, sourceSnapshotId: "s", mainAssetId: asset, originalAssetId: asset,
      prompt: "", referenceAssetIds: [asset], createdAt: base.createdAt, toolLabel: "", note: "",
      recordOrigin: "lesson2-upload" as const,
    lesson2Context: {
      sourceSnapshotId: "s",
      storyboardSnapshot: { opening: "", development: "", turn: "", ending: "" },
      settingsSnapshot: {
        characterLabel: "", traits: [], visualWords: [], paletteHexes: [], referenceStyleId: null, supportingNote: "",
      },
    },
    lesson3Context: null,
    promptConfirmedAt: null,
    lesson4Context: null,
    lesson5Context: null,
  }
    const first = addModule2ImageVersion(base, v1)
    expect(first.portfolio.assetIds).toEqual([asset])
    const second = addModule2ImageVersion(first.portfolio, { ...v1, id: "v2" })
    expect(second.addedAssetIds).toEqual([])
    expect(second.portfolio.assetIds).toEqual([asset])
    expect(() => addModule2ImageVersion(second.portfolio, v1)).toThrow()
  })
})

function jpegWithOrientation(width: number, height: number, orientation: number): Uint8Array {
  const exif = [
    0xff, 0xe1, 0x00, 0x1e,
    ...Array.from(text("Exif")), 0, 0,
    0x49, 0x49, 0x2a, 0x00,
    0x08, 0x00, 0x00, 0x00,
    0x01, 0x00,
    0x12, 0x01,
    0x03, 0x00,
    0x01, 0x00, 0x00, 0x00,
    orientation, 0x00, 0x00, 0x00,
  ]
  return Uint8Array.from([
    0xff, 0xd8,
    ...exif,
    0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1,
  ])
}

describe("EXIF 方向与文件头尺寸", () => {
  it("方向 6 时文件头仍是编码宽高，显示尺寸取解码结果，原图字节不重编码", async () => {
    const bytes = jpegWithOrientation(4, 2, 6)
    expect(readJpegExifOrientation(bytes)).toBe(6)
    expect(readImageHeader(bytes, "image/jpeg")).toEqual({ width: 4, height: 2, mayHaveAlpha: false })
    let rendered = 0
    const prepared = await prepareModule2Image(new Blob([bytes], { type: "image/jpeg" }), "2026-11-08T00:00:00.000Z", {
      decode: async () => ({ width: 2, height: 4, close() {} }),
      hasAlpha: () => false,
      render: async () => {
        rendered += 1
        return new Blob([Uint8Array.from([1, 2, 3])], { type: "image/jpeg" })
      },
    })
    expect(prepared.original.width).toBe(4)
    expect(prepared.original.height).toBe(2)
    expect(prepared.displayWidth).toBe(2)
    expect(prepared.displayHeight).toBe(4)
    expect(prepared.mainIsOriginal).toBe(true)
    expect(new Uint8Array(await prepared.original.blob.arrayBuffer())).toEqual(bytes)
    expect(rendered).toBe(1)
  })

  it("文件头超限在解码前拒绝；解码尺寸超限也拒绝", async () => {
    let decoded = 0
    const huge = jpegWithOrientation(9000, 10, 1)
    await expect(prepareModule2Image(new Blob([huge]), "2026-11-08T00:00:00.000Z", {
      decode: async () => { decoded += 1; return { width: 1, height: 1, close() {} } },
    })).rejects.toBeInstanceOf(Module2ImageError)
    expect(decoded).toBe(0)

    const small = jpegWithOrientation(100, 80, 1)
    await expect(prepareModule2Image(new Blob([small]), "2026-11-08T00:00:00.000Z", {
      decode: async () => ({ width: 9000, height: 9000, close() {} }),
      hasAlpha: () => false,
      render: async () => new Blob([Uint8Array.from([1])], { type: "image/jpeg" }),
    })).rejects.toThrow(/尺寸太大/)
  })

  it("只有 JPEG 方向 5–8 且解码一致时，才接受对调过的旧记录", () => {
    expect(readJpegExifOrientation(jpegHeader(4, 2))).toBeNull()
    expect(reconcileRecordedImageSize({
      headerWidth: 4, headerHeight: 2, recordedWidth: 2, recordedHeight: 4, orientation: null, decodedWidth: 2, decodedHeight: 4,
    }).ok).toBe(false)
    const swapped = reconcileRecordedImageSize({
      headerWidth: 4, headerHeight: 2, recordedWidth: 2, recordedHeight: 4, orientation: 6, decodedWidth: 2, decodedHeight: 4,
    })
    expect(swapped).toEqual({ ok: true, encodedWidth: 4, encodedHeight: 2, normalized: true })
    expect(reconcileRecordedImageSize({
      headerWidth: 4, headerHeight: 2, recordedWidth: 4, recordedHeight: 2, orientation: 6, decodedWidth: 2, decodedHeight: 4,
    })).toEqual({ ok: true, encodedWidth: 4, encodedHeight: 2, normalized: false })
    expect(reconcileRecordedImageSize({
      headerWidth: 4, headerHeight: 2, recordedWidth: 2, recordedHeight: 4, orientation: 6, decodedWidth: 4, decodedHeight: 2,
    }).ok).toBe(false)
  })
})

describe("课时 3 面板上传前置校验、深拷贝冻结与 prepareModule2Image 复用", () => {
  const FIXED_NOW = "2026-11-18T08:00:00.000Z"
  const REF_ASSET = `sha256:${"b".repeat(64)}`
  const MAIN_ASSET = `sha256:${"c".repeat(64)}`

  function makeLesson3ReadyPortfolio(): Module2Portfolio {
    const base = createNewModule2Portfolio({ clazz: "初一（1）班", studentName: "甲", classSeatCode: "0101" }, FIXED_NOW)
    const withSource: Module2Portfolio = {
      ...base,
      sourceSnapshot: {
        id: "src-1",
        origin: "manual",
        filename: null,
        sourceFileSha256: null,
        importedAt: FIXED_NOW,
        studentConfirmedAt: FIXED_NOW,
        sourceConfirmedAt: null,
        student: { ...base.student },
        storyTitle: "关灯这件事",
        parts: { opening: "起段", development: "承段", turn: "转段", ending: "合段" },
        isTeachingSample: false,
        importNote: "",
      },
      storyboard: {
        sourceSnapshotId: "src-1",
        frames: {
          opening: { sceneSentence: "夜里卧室拉窗帘" },
          development: { sceneSentence: "下午楼门口说话" },
          turn: { sceneSentence: "转句" },
          ending: { sceneSentence: "合句" },
        },
        confirmedAt: FIXED_NOW,
      },
      lesson2: {
        contentVersion: 1,
        startedAt: FIXED_NOW,
        step: 4,
        completed: true,
        completedAt: FIXED_NOW,
        initialVisualDirection: { words: ["清晰线条", "冷暖对比"], reason: "理由", referenceStyleId: null, confirmedAt: FIXED_NOW },
        context: {
          sourceSnapshotId: "src-1",
          storyboardSnapshot: { opening: "夜里卧室拉窗帘", development: "下午楼门口说话", turn: "转句", ending: "合句" },
        },
        character: { label: "林禾", traits: ["短黑发", "深蓝外套", "浅色内搭"], supportingNote: "陈叔叔", confirmedAt: FIXED_NOW },
        appearance: {
          words: ["清晰线条", "冷暖对比"],
          palette: [
            { hex: "#1E293B", label: "夜蓝" },
            { hex: "#F8FAFC", label: "亮白" },
            { hex: "#64748B", label: "灰影" },
          ],
          reason: "对比清楚",
          referenceStyleId: "clear",
          confirmedAt: FIXED_NOW,
        },
        palettePromptCopiedAt: FIXED_NOW,
        promptDraft: "课时 2 参考图草稿",
        referenceReview: null,
        sharedConfirmation: null,
        reviewNeeded: { source: false, storyboard: false, reference: false },
      },
      lesson3: {
        contentVersion: 1,
        startedAt: FIXED_NOW,
        step: 3,
        completed: false,
        completedAt: null,
        contextConfirmation: null,
        panels: {
          opening: {
            sceneDescription: "夜晚十点半，林禾站在窗边拉紧窗帘，枕头上有路灯白光。",
            promptDraft: "起格草稿",
            promptDraftBasis: null,
            descriptionConfirmedAt: FIXED_NOW,
            descriptionConfirmedValue: "夜晚十点半，林禾站在窗边拉紧窗帘，枕头上有路灯白光。",
          },
          development: {
            sceneDescription: "第二天下午楼门口，陈叔叔扶着自行车指向台阶。",
            promptDraft: "承格草稿",
            promptDraftBasis: null,
            descriptionConfirmedAt: FIXED_NOW,
            descriptionConfirmedValue: "第二天下午楼门口，陈叔叔扶着自行车指向台阶。",
          },
        },
        panelReviews: { opening: null, development: null },
        connectionReview: {
          text: "",
          confirmedAt: null,
          selectedPair: null,
          descriptionSnapshot: null,
          contextSnapshot: null,
          versionChoiceReviews: { opening: null, development: null },
        },
        versionPromptReviews: {},
        reviewNeeded: { source: false, storyboard: false, sharedSettings: false, openingPanel: true, developmentPanel: true, connection: false },
      },
    }

    const refVersion = buildModule2Lesson2ImageVersion({
      id: "ref-v1",
      slot: "character-reference",
      sourceSnapshotId: "src-1",
      mainAssetId: REF_ASSET,
      originalAssetId: REF_ASSET,
      prompt: "课时 2 参考图提示词",
      referenceAssetIds: [],
      createdAt: FIXED_NOW,
      toolLabel: "豆包",
      note: "",
      lesson2Context: {
        sourceSnapshotId: "src-1",
        storyboardSnapshot: { opening: "夜里卧室拉窗帘", development: "下午楼门口说话", turn: "转句", ending: "合句" },
        settingsSnapshot: {
          characterLabel: "林禾",
          traits: ["短黑发", "深蓝外套", "浅色内搭"],
          visualWords: ["清晰线条", "冷暖对比"],
          paletteHexes: ["#1E293B", "#F8FAFC", "#64748B"],
          referenceStyleId: "clear",
          supportingNote: "陈叔叔",
        },
      },
    })
    const added = addModule2ImageVersion(withSource, refVersion).portfolio
    return {
      ...added,
      selectedVersions: { "character-reference": "ref-v1" },
    }
  }

  it("非法 slot、空白 prompt、缺失/非法确认时间、不在库存的参考图一律在前置阶段拒绝，且不启动图片解码", async () => {
    const portfolio = makeLesson3ReadyPortfolio()

    // 1. 严禁借用 character-reference 或 turn/ending
    expect(validateAndFreezeModule2Lesson3UploadInput(portfolio, {
      slot: "character-reference" as unknown as Lesson3PanelSlot,
      prompt: "实际提示词",
      promptConfirmedAt: FIXED_NOW,
    }).ok).toBe(false)
    expect(validateAndFreezeModule2Lesson3UploadInput(portfolio, {
      slot: "turn" as unknown as Lesson3PanelSlot,
      prompt: "实际提示词",
      promptConfirmedAt: FIXED_NOW,
    }).ok).toBe(false)

    // 2. 空白实际提示词拒绝
    expect(validateAndFreezeModule2Lesson3UploadInput(portfolio, {
      slot: "opening",
      prompt: "   \n\t ",
      promptConfirmedAt: FIXED_NOW,
    }).ok).toBe(false)

    // 3. 空或非 ISO 确认时间拒绝
    expect(validateAndFreezeModule2Lesson3UploadInput(portfolio, {
      slot: "opening",
      prompt: "实际提示词",
      promptConfirmedAt: "",
    }).ok).toBe(false)
    expect(validateAndFreezeModule2Lesson3UploadInput(portfolio, {
      slot: "opening",
      prompt: "实际提示词",
      promptConfirmedAt: "not-a-date",
    }).ok).toBe(false)

    // 4. 伪造不在档案库存中的参考图资产编号拒绝
    expect(validateAndFreezeModule2Lesson3UploadInput(portfolio, {
      slot: "opening",
      prompt: "实际提示词",
      promptConfirmedAt: FIXED_NOW,
      referenceAssetIds: [`sha256:${"f".repeat(64)}`],
    }).ok).toBe(false)

    // 5. uploadModule2Lesson3PanelImage 在前置校验不通过时绝不调用 prepareModule2Image 解码
    let decodeCalled = 0
    const rejected = await uploadModule2Lesson3PanelImage({
      file: new Blob([pngHeader(4, 4, 2)], { type: "image/png" }),
      input: { slot: "opening", prompt: "  ", promptConfirmedAt: FIXED_NOW },
      captureUpload: input => captureModule2Lesson3PanelUpload({
        getCurrent: () => portfolio,
        createImageCapture: payload => ({
          ...payload,
          operationId: "op-1",
          portfolioId: portfolio.id,
          generation: 1,
          imageEpoch: 1,
          session: "student",
        }),
      }, input),
      submit: async () => { throw new Error("不应进入 submit") },
      prepareDeps: {
        decode: async () => { decodeCalled += 1; return { width: 4, height: 4, close() {} } },
      },
    })
    expect(rejected.status).toBe("failed")
    expect(decodeCalled).toBe(0)
  })

  it("构造的 lesson3-upload 版本通过 v3 白名单校验，深拷贝冻结隔绝外部突变，且默认绝不自动填入参考图", () => {
    const portfolio = makeLesson3ReadyPortfolio()
    const ctx = captureModule2Lesson3UploadContext(portfolio, "opening", FIXED_NOW)
    expect(ctx).not.toBeNull()
    if (!ctx) return
    expect(ctx.availableReference).toEqual({ versionId: "ref-v1", mainAssetId: REF_ASSET })

    // 未勾选附图：referenceAssetIds 必须严格为空数组 []
    const frozenNoRef = validateAndFreezeModule2Lesson3UploadInput(portfolio, {
      slot: "opening",
      prompt: "核对后的起格实际提示词",
      promptConfirmedAt: FIXED_NOW,
      toolName: "  即梦 AI  ",
    })
    expect(frozenNoRef.ok).toBe(true)
    if (!frozenNoRef.ok) return
    expect(frozenNoRef.value.referenceAssetIds).toEqual([])
    expect(frozenNoRef.value.toolLabel).toBe("即梦 AI")

    // 外部篡改原档案对象数组，不影响已冻结的 lesson3Context
    portfolio.lesson2!.character.traits.push("被外部追加的特征")
    expect(frozenNoRef.value.lesson3Context.settingsSnapshot.traits).toEqual(["短黑发", "深蓝外套", "浅色内搭"])

    const version = buildModule2Lesson3ImageVersion({
      id: "l3-open-v1",
      slot: frozenNoRef.value.slot,
      sourceSnapshotId: frozenNoRef.value.sourceSnapshotId,
      mainAssetId: MAIN_ASSET,
      originalAssetId: MAIN_ASSET,
      prompt: frozenNoRef.value.prompt,
      promptConfirmedAt: frozenNoRef.value.promptConfirmedAt,
      referenceAssetIds: frozenNoRef.value.referenceAssetIds,
      createdAt: FIXED_NOW,
      toolLabel: frozenNoRef.value.toolLabel,
      note: "",
      lesson3Context: frozenNoRef.value.lesson3Context,
    })
    expect(version.recordOrigin).toBe("lesson3-upload")
    expect(version.lesson2Context).toBeNull()
    expect(version.promptConfirmedAt).toBe(FIXED_NOW)
    expect(version.referenceAssetIds).toEqual([])

    const nextPortfolio = addModule2ImageVersion(portfolio, version).portfolio
    const decoded = decodeModule2Portfolio(JSON.parse(JSON.stringify(nextPortfolio)))
    expect(decoded.ok).toBe(true)

    // 工厂函数防御性拦截非法 slot
    expect(() => buildModule2Lesson3ImageVersion({
      ...version,
      id: "bad-slot",
      slot: "other" as ImageSlot as Lesson3PanelSlot,
    })).toThrow()
  })
})

