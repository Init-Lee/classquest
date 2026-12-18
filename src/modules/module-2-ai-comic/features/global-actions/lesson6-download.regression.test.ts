/**
 * 文件说明：第六课学生导出与切档回归。
 * 职责：覆盖导入后的首个下载、同名换档、异步生成期间跨页变更和释放已解码图片。
 * 更新触发：下载前后版本核对、保存会话或图片释放时机变化。
 */
import { afterEach, describe, expect, it, vi } from "vitest"
import { makeLesson6Portfolio } from "../../domains/portfolio/__tests__/lesson6-fixtures"
import { startLesson6, lesson6Work, editLesson6, confirmLesson6Check, confirmLesson6Final } from "../../domains/portfolio/lesson6-update"
import type { Module2StoredAsset } from "../../domains/portfolio/types"
import { downloadLesson6Final } from "./lesson6-download"

const fake = vi.hoisted(() => ({
  active: vi.fn(), bitmap: vi.fn(), render: vi.fn(), close: vi.fn(), click: vi.fn(),
}))
vi.mock("../../infra/persistence/module2-persistence", () => ({ module2PortfolioRepository: { getActivePortfolio: fake.active } }))
vi.mock("../assets/lesson6-asset-check", () => ({ decodeLesson6MainImage: fake.bitmap }))
vi.mock("../comic-export/lesson6-jpeg", () => ({ renderLesson6Jpeg: fake.render }))
vi.mock("./lesson6-stage-snapshot", () => ({
  buildLesson6StageSnapshot: async () => ({ html: "<html></html>", filename: "快照.html" }),
}))

async function setup() {
  const stamp = "2026-12-18T02:00:00.000Z"
  const started = startLesson6(await makeLesson6Portfolio("complete"))
  const edited = editLesson6(started, { reflectionDraft: "能看懂，保留留白。", statement: "我选了飞走的结局。" })
  const checked = confirmLesson6Check(edited, lesson6Work(started), stamp)
  const saved = confirmLesson6Final(checked, checked.lesson6!, stamp)
  const session = {
    flushPortfolio: async () => saved,
    readLivePortfolio: () => saved,
    readReferenceAsset: async (id: string) => ({ assetId: id }) as Module2StoredAsset,
  }
  const task = new AbortController()
  fake.active.mockResolvedValue(structuredClone(saved))
  fake.bitmap.mockResolvedValue({ close: fake.close })
  fake.render.mockResolvedValue({ blob: new Blob(["jpg"]), filename: "漫画.jpg" })
  const anchor = { click: fake.click, remove: vi.fn(), href: "", download: "" }
  vi.stubGlobal("document", { createElement: () => anchor, body: { appendChild: vi.fn() } })
  vi.stubGlobal("window", { setTimeout: (cb: () => void) => cb() })
  return { saved, session, task, anchor }
}

afterEach(() => { vi.unstubAllGlobals(); vi.resetAllMocks() })

describe("学生完成页与课卡共用同一份定稿", () => {
  it.each(["jpg", "html"] as const)("刚导入的等值页面副本可以一次下载 %s", async kind => {
    const { saved, session, task, anchor } = await setup()
    await downloadLesson6Final(kind, structuredClone(saved), session, task.signal)
    expect(fake.click).toHaveBeenCalledTimes(1)
    expect(fake.close).toHaveBeenCalledTimes(4)
    expect(anchor.download).toBe(kind === "jpg" ? "漫画.jpg" : "快照.html")
    expect(anchor.remove).toHaveBeenCalledOnce()
  })
  it("同一修订号下的不同定稿不能冒充屏幕上已确认的版本", async () => {
    const { saved, session, task } = await setup()
    const other = structuredClone(saved)
    other.lesson6!.final!.work.draft.title = "另一作品"
    await expect(downloadLesson6Final("jpg", other, session, task.signal)).rejects.toThrow("已变动")
    expect(fake.bitmap).not.toHaveBeenCalled()
    expect(fake.click).not.toHaveBeenCalled()
  })
  it("第二张图片失效时，释放第一张位图，不生成文件", async () => {
    const { saved, session, task } = await setup()
    fake.bitmap.mockResolvedValueOnce({ close: fake.close }).mockResolvedValueOnce(null)
    await expect(downloadLesson6Final("html", saved, session, task.signal)).rejects.toThrow("第 2 格")
    expect(fake.close).toHaveBeenCalledTimes(1)
    expect(fake.click).not.toHaveBeenCalled()
  })
  it("生成期间其他窗口更新，丢弃旧文件", async () => {
    const { saved, session, task } = await setup()
    fake.active.mockResolvedValue({ ...saved, revision: saved.revision + 1 })
    await expect(downloadLesson6Final("jpg", saved, session, task.signal)).rejects.toThrow("其他窗口")
    expect(fake.close).toHaveBeenCalledTimes(4)
    expect(fake.click).not.toHaveBeenCalled()
  })
  it("生成期间离开课时，不触发下载", async () => {
    const { saved, session, task } = await setup()
    fake.render.mockImplementationOnce(async () => { task.abort(); return { blob: new Blob(), filename: "旧图.jpg" } })
    await expect(downloadLesson6Final("html", saved, session, task.signal)).rejects.toMatchObject({ name: "AbortError" })
    expect(fake.close).toHaveBeenCalledTimes(4)
    expect(fake.click).not.toHaveBeenCalled()
  })
})
