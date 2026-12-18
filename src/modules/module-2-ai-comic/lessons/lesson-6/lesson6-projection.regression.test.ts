/**
 * 文件说明：第 1 关教师示范和投影层的入口与版本回归。
 * 更新触发：示范状态、教师操作或学生旧稿保护提示变化时同步核对。
 */

import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { Lesson6Example } from "./Lesson6Example"
import { Lesson6Projection } from "./Lesson6Projection"
import type { Lesson6Sample } from "./teacher-sample"

function makeSample(): Lesson6Sample {
  return {
    title: "关灯这件事",
    panels: ["开头", "对话", "灯还亮着。也许该改的是它照向哪里。", "结尾"].map((caption, i) => ({
      image: { width: 768, height: 768, close: vi.fn() },
      original: "原文第 " + (i + 1) + " 段",
      alt: "示范图 " + (i + 1),
      caption,
    })),
  }
}

const entry = { foreign: false, started: false, start: vi.fn(), busy: false }

describe("课时 6 第 1 关与教师投影", () => {
  it("学生首次、续作和更换原作均不出现教师工具，保留另存旧稿提示", () => {
    const first = renderToStaticMarkup(createElement(Lesson6Example, entry))
    const resume = renderToStaticMarkup(createElement(Lesson6Example, { ...entry, started: true }))
    const changed = renderToStaticMarkup(createElement(Lesson6Example, { ...entry, foreign: true }))
    expect(first).toContain("开始排我的漫画")
    expect(resume).toContain("回到我的漫画")
    expect(changed).toContain("我已另存旧稿")
    for (const page of [first, resume, changed]) {
      expect(page).not.toMatch(/投影演示|示范排版配字|下载 JPG/)
    }
  })

  it("教师跨关返回时读取已选版本和缩句，投影等待主动打开", () => {
    const page = renderToStaticMarkup(createElement(Lesson6Example, {
      ...entry, teacherSample: makeSample(), teacherView: { version: 2, shortened: true },
      onTeacherViewChange: vi.fn(),
    }))
    expect(page).toContain("投影演示")
    expect(page).toContain("示范排版配字")
    expect(page).toContain("恢复第三格后半句")
    expect(page).not.toMatch(/正在准备|我的漫画|<dialog|下载 JPG/)
  })

  it("投影原文版和只看图版可放大与追问，不出现短句编辑器和下载", () => {
    for (const version of ["A", "B"] as const) {
      const page = renderToStaticMarkup(createElement(Lesson6Projection, {
        sample: makeSample(), version, shortened: false, close: vi.fn(),
      }))
      expect(page).toContain(version === "B" ? "展开第 1 格原文" : "查看第 1 格细节")
      expect(page).toContain("追问")
      expect(page).toContain("全屏试读")
      expect(page).not.toMatch(/<textarea|下载 JPG/)
    }
  })

  it("投影按当前短句版独立初始化，保留示例原句与位图", () => {
    const sample = makeSample()
    const page = renderToStaticMarkup(createElement(Lesson6Projection, {
      sample, version: "C", shortened: true, close: vi.fn(),
    }))
    expect(page).toContain("灯还亮着。</textarea>")
    expect(page).toContain("恢复原句")
    expect(page).toContain("重置示例")
    expect(page).toContain("关闭投影")
    expect(page).toContain("下载 JPG")
    expect(sample.panels[2].caption).toContain("也许该改的是它照向哪里")
    for (const panel of sample.panels) expect(panel.image.close).not.toHaveBeenCalled()
  })
})
