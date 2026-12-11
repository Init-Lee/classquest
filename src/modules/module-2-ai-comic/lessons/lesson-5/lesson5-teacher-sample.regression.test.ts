/**
 * 文件说明：模块 2 课时 5 教师三组对照与学生折叠示例的回归测试。
 * 职责：核对公开目录里 9 张缩略图和 9 张主图的尺寸与 SHA-256；确认放回四格、保留旧版和同一张再传都不写学生轮次；确认未打开的示例不会把主图写进页面。
 * 更新触发：对照清单、放回四格、保留旧版、跨关沿用案例、折叠示例或预览地址释放规则变化时，需要同步更新本文件。
 */

import { existsSync, readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { previewUrlsToRelease } from "@/modules/module-2-ai-comic/lessons/lesson-5/lesson5-asset-check"
import { Lesson5ComparisonCaseView } from "@/modules/module-2-ai-comic/lessons/lesson-5/components/Lesson5ComparisonCaseDeck"
import {
  LESSON5_TEACHER_DEMO_INITIAL,
  describeLesson5TeacherDemo,
  lesson5LampStripIds,
  lesson5PairImageIds,
  lesson5TeacherDemoRoundCount,
  lesson5TeachingJsonUrl,
  loadLesson5TeachingCatalog,
  parseLesson5TeachingCatalog,
  reduceLesson5TeacherDemo,
  verifyLesson5TeachingBytes,
  type Lesson5TeachingBundle,
} from "@/modules/module-2-ai-comic/lessons/lesson-5/teacher-catalog"

const PUBLIC_DIR = path.resolve(
  process.cwd(),
  "public/module-2/samples/lesson5-comparisons",
)
const LEVELS = ["材料齐全", "待补充", "需教师判断"] as const

function readJson(name: string): unknown {
  return JSON.parse(readFileSync(path.join(PUBLIC_DIR, name), "utf8"))
}

function bundle(): Lesson5TeachingBundle {
  const parsed = parseLesson5TeachingCatalog(
    readJson("catalog.json"),
    readJson("generation-prompts.json"),
    readJson("teacher-production.json"),
    "/",
  )
  if (!parsed) throw new Error("课时 5 对照清单没有通过解析")
  return parsed
}

describe("课时 5 教学对照素材", () => {
  it("公开目录有 9 张 256 缩略图和 9 张 768 主图，哈希与清单一致", async () => {
    const parsed = bundle()
    const names = readdirSync(PUBLIC_DIR)
    expect(names).toEqual(expect.arrayContaining(["catalog.json", "generation-prompts.json", "teacher-production.json"]))
    expect(names.filter(name => name.endsWith(".jpg"))).toEqual([])
    expect(existsSync(path.resolve(process.cwd(), "public/module-2/samples/guan-deng"))).toBe(true)

    for (const image of Object.values(parsed.imagesById)) {
      for (const variant of [image.thumb, image.web]) {
        const bytes = new Uint8Array(readFileSync(path.join(PUBLIC_DIR, variant.path)))
        const checked = await verifyLesson5TeachingBytes(bytes, variant)
        expect(checked).toEqual({ ok: true })
        expect(variant.url.startsWith("/module-2/samples/lesson5-comparisons/")).toBe(true)
        expect(variant.url.includes(".cursor") || variant.url.includes("build_Plan")).toBe(false)
      }
      expect(image.thumb.width).toBe(256)
      expect(image.web.width).toBe(768)
    }
    expect(Object.keys(parsed.imagesById)).toHaveLength(9)
    expect(parsed.cases.map(item => item.id)).toEqual(["lamp", "shore", "letter"])
    expect(parsed.casesById.lamp.preferred).toBe("lamp-turn")
  })

  it("清单地址不能指到技能目录或计划目录", () => {
    expect(lesson5TeachingJsonUrl("catalog.json", "/")).toBe("/module-2/samples/lesson5-comparisons/catalog.json")
    expect(lesson5TeachingJsonUrl("../catalog.json")).toBeNull()
    expect(lesson5TeachingJsonUrl("catalog.json", "/.cursor/skills")).toBeNull()
    expect(lesson5TeachingJsonUrl("catalog.json", "/build_Plan/module-2")).toBeNull()
  })

  it("读取清单时只请求三份 JSON，不请求图片", async () => {
    const calls: string[] = []
    const files = ["catalog.json", "generation-prompts.json", "teacher-production.json"] as const
    const result = await loadLesson5TeachingCatalog({
      baseUrl: "/",
      fetchImpl: (async (input: RequestInfo | URL) => {
        const url = String(input)
        calls.push(url)
        const name = files.find(file => url.endsWith(file))
        if (!name) return new Response("missing", { status: 404 })
        return new Response(readFileSync(path.join(PUBLIC_DIR, name), "utf8"), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      }) as typeof fetch,
    })
    expect(result.ok).toBe(true)
    expect(calls).toHaveLength(3)
    expect(calls.every(url => url.endsWith(".json"))).toBe(true)
  })
})

describe("课时 5 教师演示只留在内存", () => {
  it("灯组可以放回四格，也可以试改后保留正式的转；同一张再传不计轮", () => {
    const bright = reduceLesson5TeacherDemo(LESSON5_TEACHER_DEMO_INITIAL, { type: "place-turn", imageId: "lamp-turn-bright" })
    expect(lesson5LampStripIds(bright.placedTurnId)[2]).toBe("lamp-turn-bright")
    expect(bright.keptOld).toBe(false)
    expect(lesson5TeacherDemoRoundCount()).toBe(0)

    const kept = reduceLesson5TeacherDemo(bright, { type: "keep-old" })
    expect(kept.placedTurnId).toBe("lamp-turn")
    expect(kept.keptOld).toBe(true)
    expect(kept.stripVisible).toBe(true)
    expect(lesson5TeacherDemoRoundCount()).toBe(0)

    const same = reduceLesson5TeacherDemo(LESSON5_TEACHER_DEMO_INITIAL, { type: "same-image" })
    const shore = bundle().casesById.shore
    expect(lesson5PairImageIds(shore, same.sameImageDrill)).toEqual(["shore-down", "shore-down"])
    expect(lesson5TeacherDemoRoundCount()).toBe(0)

    const formal = reduceLesson5TeacherDemo(bright, { type: "place-turn", imageId: "lamp-turn" })
    expect(formal.placedTurnId).toBe("lamp-turn")
    expect(formal.keptOld).toBe(false)

    const reset = reduceLesson5TeacherDemo(kept, { type: "reset-case" })
    expect(reset.stripVisible).toBe(false)
    expect(reset.placedTurnId).toBe("lamp-turn")
    expect(reset.caseHeld).toBe(false)
    expect(lesson5TeacherDemoRoundCount()).toBe(0)
  })

  it("首次进入按关卡默认选案例，之后跳关沿用当前案例，放回的 B 版还在", () => {
    const entered = reduceLesson5TeacherDemo(LESSON5_TEACHER_DEMO_INITIAL, { type: "follow-step", stepId: 1 })
    expect(entered.caseId).toBe("lamp")
    expect(entered.caseHeld).toBe(true)

    const placed = reduceLesson5TeacherDemo(entered, { type: "place-turn", imageId: "lamp-turn" })
    const step4 = reduceLesson5TeacherDemo(placed, { type: "follow-step", stepId: 4 })
    const step5 = reduceLesson5TeacherDemo(step4, { type: "follow-step", stepId: 5 })
    expect(step4.caseId).toBe("lamp")
    expect(step5.caseId).toBe("lamp")
    expect(lesson5LampStripIds(step5.placedTurnId)[2]).toBe("lamp-turn")
    expect(step5.stripVisible).toBe(true)

    const shore = reduceLesson5TeacherDemo(step5, { type: "switch-case", caseId: "shore" })
    const back = reduceLesson5TeacherDemo(shore, { type: "follow-step", stepId: 2 })
    expect(back.caseId).toBe("shore")
    expect(back.caseHeld).toBe(true)

    const freshStep4 = reduceLesson5TeacherDemo(LESSON5_TEACHER_DEMO_INITIAL, { type: "follow-step", stepId: 4 })
    expect(freshStep4.caseId).toBe("letter")
    expect(freshStep4.caseHeld).toBe(true)
    const stillLetter = reduceLesson5TeacherDemo(freshStep4, { type: "follow-step", stepId: 1 })
    expect(stillLetter.caseId).toBe("letter")

    const resetGroup = reduceLesson5TeacherDemo(back, { type: "reset-case" })
    expect(resetGroup.caseId).toBe("shore")
    expect(resetGroup.caseHeld).toBe(true)
  })

  it("系统状态只用材料齐全、待补充、需教师判断", () => {
    const lines = [
      ...describeLesson5TeacherDemo(LESSON5_TEACHER_DEMO_INITIAL, false),
      ...describeLesson5TeacherDemo(LESSON5_TEACHER_DEMO_INITIAL, true),
      ...describeLesson5TeacherDemo(
        reduceLesson5TeacherDemo(LESSON5_TEACHER_DEMO_INITIAL, { type: "keep-old" }),
        true,
      ),
      ...describeLesson5TeacherDemo(
        reduceLesson5TeacherDemo(LESSON5_TEACHER_DEMO_INITIAL, { type: "same-image" }),
        true,
      ),
    ]
    for (const line of lines) {
      expect(LEVELS).toContain(line.level)
    }
    expect(lines.some(line => line.level === "需教师判断" && line.fact.includes("正式的转"))).toBe(true)
    expect(lines.some(line => line.fact.includes("不计成一轮"))).toBe(true)
  })

  it("教师加载对照的代码不写学生档案，也不因为记关卡再写一轮", () => {
    const context = readFileSync(
      path.resolve(process.cwd(), "src/modules/module-2-ai-comic/lessons/lesson-5/lesson5-teacher-context.tsx"),
      "utf8",
    )
    const deck = readFileSync(
      path.resolve(process.cwd(), "src/modules/module-2-ai-comic/lessons/lesson-5/components/Lesson5ComparisonCaseDeck.tsx"),
      "utf8",
    )
    expect(context).not.toContain("updatePortfolio")
    expect(context).not.toContain("indexedDB")
    expect(deck).not.toContain("updatePortfolio")
    expect(deck).not.toContain("setModule2Lesson5ActiveDraft")
  })

  it("还在显示的预览地址不释放，空的下一帧会清掉旧地址", () => {
    expect(previewUrlsToRelease(["blob:keep", "blob:old"], ["blob:keep"])).toEqual(["blob:old"])
    expect(previewUrlsToRelease(["blob:a", "blob:b"], [])).toEqual(["blob:a", "blob:b"])
  })
})

describe("课时 5 对照牌按需出图", () => {
  it("默认只给问题和缩略图，讲解依据和高清主图先不出现", () => {
    const parsed = bundle()
    const html = renderToStaticMarkup(
      React.createElement(Lesson5ComparisonCaseView, {
        bundle: parsed,
        demo: LESSON5_TEACHER_DEMO_INITIAL,
        audience: "student",
        onAction: () => undefined,
      }),
    )
    expect(html).toContain(parsed.casesById.lamp.question)
    expect(html).not.toContain(parsed.casesById.lamp.decision)
    expect(html).not.toContain(parsed.imagesById["lamp-turn"].alt)
    expect(html).toContain("/thumb/lamp-turn-bright.webp")
    expect(html).toContain("/thumb/lamp-turn.webp")
    expect(html).not.toContain("/web/")
    expect(html).not.toContain("lamp-opening")
    expect(html).not.toContain("用 A 放回四格")
    expect(html).toContain("alt=\"教学对照 A\"")
  })

  it("投影高清才改要主图；放回四格后才出现起承合", () => {
    const parsed = bundle()
    const sharp = renderToStaticMarkup(
      React.createElement(Lesson5ComparisonCaseView, {
        bundle: parsed,
        demo: { ...LESSON5_TEACHER_DEMO_INITIAL, highQuality: true },
        audience: "teacher",
        onAction: () => undefined,
      }),
    )
    expect(sharp).toContain("/web/lamp-turn.webp")
    expect(sharp).not.toContain("/thumb/")
    expect(sharp).toContain("用 A 放回四格")
    expect(sharp).toContain("试改后保留旧版")

    const placed = reduceLesson5TeacherDemo(LESSON5_TEACHER_DEMO_INITIAL, { type: "keep-old" })
    const strip = renderToStaticMarkup(
      React.createElement(Lesson5ComparisonCaseView, {
        bundle: parsed,
        demo: placed,
        audience: "teacher",
        onAction: () => undefined,
      }),
    )
    expect(strip).toContain("lamp-opening")
    expect(strip).toContain("lamp-ending")
    expect(strip).toContain("试改后保留了正式的转")
    expect(strip).toContain("需教师判断")
  })
})
