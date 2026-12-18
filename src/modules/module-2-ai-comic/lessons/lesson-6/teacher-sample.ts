/**
 * 文件说明：课时 6《关灯这件事》三版共用的教学素材。
 * 职责：按起承转合读取课时 3 原文与课时 5 的四张正式图。只在内存中解码，切换版本时复用。
 * 更新触发：教学短句、素材来源或位图释放规则变化时同步更新回归测试。
 */

import { MODULE2_FOUR_PARTS } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { decodeImageBitmap } from "@/modules/module-2-ai-comic/features/assets/image-canvas"
import { guanDengLesson3AssetUrl } from "../lesson-3/teacher-sample"
import {
  lesson5LampStripIds,
  loadLesson5TeachingCatalog,
  readLesson5PublicBase,
  sanitizeLesson5TeachingBase,
  verifyLesson5TeachingBytes,
} from "../lesson-5/teacher-catalog"

export type Lesson6Sample = {
  title: string
  panels: readonly { image: ImageBitmap; caption: string; original: string; alt: string }[]
}

const CAPTIONS = {
  opening: "我想，过了十点，能把路灯关了吗？",
  development: "陈叔叔说：“以前这里暗，我下楼得停一下。”",
  turn: "灯还亮着。也许该改的是它照向哪里。",
  ending: "调过灯后，枕边的光淡了，台阶也看清了。",
}

async function loadOriginal(base: string, signal: AbortSignal) {
  const url = base.replace(/\/+$/, "") + guanDengLesson3AssetUrl("source-novel.json")
  let novel: { title?: unknown; parts?: { id?: unknown; text?: unknown }[] }
  try {
    const response = await fetch(url, { signal })
    if (!response.ok) throw new Error()
    novel = await response.json()
  } catch {
    signal.throwIfAborted()
    throw new Error("暂时读不到《关灯这件事》的原文，请重试。")
  }
  if (novel?.title !== "关灯这件事" || !Array.isArray(novel.parts)) {
    throw new Error("《关灯这件事》的原文不完整，请重试。")
  }
  const parts = novel.parts
  const originals = MODULE2_FOUR_PARTS.map((slot, index) => {
    const matches = parts.filter(part => part?.id === slot)
    const text = matches[0]?.text
    if (matches.length !== 1 || typeof text !== "string" || !text.trim()) {
      throw new Error(`第 ${index + 1} 格的原文不完整，请重试。`)
    }
    return text
  })
  return { title: novel.title, originals }
}

/** 成功后由演示页在退出时关闭四张位图。失败或取消时由这里统一释放，包括稍后才解码完的图片。 */
export async function loadLesson6Sample(signal: AbortSignal): Promise<Lesson6Sample> {
  signal.throwIfAborted()
  const base = sanitizeLesson5TeachingBase(readLesson5PublicBase())
  if (!base || base.startsWith("//")) throw new Error("教学素材地址不可用，请联系老师。")
  const [catalog, { title, originals }] = await Promise.all([
    loadLesson5TeachingCatalog({ baseUrl: base, fetchImpl: (url, init) => fetch(url, { ...init, signal }) }),
    loadOriginal(base, signal),
  ])
  signal.throwIfAborted()
  if (!catalog.ok) throw new Error("暂时读不到《关灯这件事》的图片清单，请重试。")

  const results = await Promise.allSettled(lesson5LampStripIds("lamp-turn").map(async (id, index) => {
    const { web, alt } = catalog.bundle.imagesById[id]
    const response = await fetch(web.url, { signal })
    if (!response.ok) throw new Error("图片加载失败")
    const data = await response.arrayBuffer()
    const checked = await verifyLesson5TeachingBytes(new Uint8Array(data), web)
    if (!checked.ok) throw new Error(checked.reason)
    signal.throwIfAborted()
    const image = await decodeImageBitmap(new Blob([data], { type: "image/webp" }))
    if (image.width !== web.width || image.height !== web.height) {
      image.close()
      throw new Error("图片尺寸不符")
    }
    return { image, alt, original: originals[index], caption: CAPTIONS[MODULE2_FOUR_PARTS[index]] }
  }))

  const panels = results.flatMap(result => result.status === "fulfilled" ? [result.value] : [])
  const failed = results.findIndex(result => result.status === "rejected")
  if (signal.aborted || failed !== -1) {
    for (const { image } of panels) image.close()
    signal.throwIfAborted()
    throw new Error(`第 ${failed + 1} 格的示例图暂时打不开，请重试。`)
  }
  return { title, panels }
}
