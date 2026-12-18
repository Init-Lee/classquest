/**
 * 文件说明：课时 6 学生阶段快照与系统初看回归。
 * 职责：用虚构档案核对真实定稿、离线原文、试读对照、教师留白及拒绝旧稿。
 * 更新触发：学生证据、阶段快照版式或前课进度口径变化时同步检查。
 */

import { readFileSync } from "node:fs"
import { beforeAll, describe, expect, it } from "vitest"
import { makeLesson6Portfolio } from "../../domains/portfolio/__tests__/lesson6-fixtures"
import {
  confirmLesson6Check, confirmLesson6Final, editLesson6, lesson6Work, startLesson6,
} from "../../domains/portfolio/lesson6-update"
import type { Module2Portfolio } from "../../domains/portfolio/types"
import { buildLesson6StageSnapshot } from "./lesson6-stage-snapshot"
import { MODULE2_LESSON6_SYSTEM_LEVELS, previewModule2Lesson6SystemLook } from "./lesson6-system-preview"

const FINAL_AT = "2026-12-18T02:45:00.000Z"
const NOW = new Date("2026-12-18T02:58:00.000Z")
const DIALOGUE = "小阳：翅膀修好啦！\n小丽：再试一次？"
const FEEDBACK = "同桌以为鸟不敢飞。\n我把第一格改为等待风来，最后一格保留画面。"
const STATEMENT = "AI 帮我画翅膀，我决定删去重复的动作。"
const KEEP = "同学读出了发条鸟从阁楼飞走，画面已经讲清楚，所以我保留四格留白。"
// 用仓库内公开教学图核对大块 JPG 字节是否原样嵌入。整页合成与解码由画布和下载入口另测。
const jpeg = readFileSync("public/module-2/samples/guan-deng-lesson3/linhe-reference.jpg")
const comic = new Blob([new Uint8Array(jpeg)], { type: "image/jpeg" })

function finish(base: Module2Portfolio, revise = false, feedback = revise ? FEEDBACK : KEEP, statement = STATEMENT) {
  let p = startLesson6(base)
  const before = lesson6Work(p).draft
  if (revise) {
    before.title = "阁楼里的旧翅膀"
    before.captions.opening.text = "它不敢飞。"
    before.captions.development.text = "小阳：翅膀修好啦！"
    before.captions.turn.text = "它拍了一下翅膀。"
    p = editLesson6(p, { draft: before })
  }
  const read = lesson6Work(p)
  const draft = structuredClone(read.draft)
  if (revise) {
    draft.title = "等一阵风"
    draft.captions.opening.text = "它在等一阵风。"
    draft.captions.development = { text: DIALOGUE, kind: "speech", position: "top", scale: "large" }
    draft.captions.turn.text = ""
    draft.captions.ending.text = "窗外，风来了。"
  } else {
    draft.captions.ending.position = "top"
  }
  p = editLesson6(p, { draft, reflectionDraft: feedback, statement })
  p = confirmLesson6Check(p, read, "2026-12-18T02:40:00.000Z")
  return confirmLesson6Final(p, p.lesson6!, FINAL_AT)
}

const snapshot = (p: Module2Portfolio) => buildLesson6StageSnapshot(p, comic, NOW)
let complete: Module2Portfolio
let revised: Module2Portfolio

beforeAll(async () => {
  complete = await makeLesson6Portfolio("complete")
  revised = finish(complete, true)
})

describe("课时 6 学生阶段快照", () => {
  it("独立 HTML 保留同版 JPG、前导零、时间、可复制原文和前后变化，不导出档案或外部资源", async () => {
    const saved = structuredClone(revised)
    const { html, filename } = await snapshot(revised)
    expect(revised).toEqual(saved)
    expect(filename).toBe("ClassQuest-模块2课时6阶段快照-0418-测试样例-2026-12-18.html")
    expect(html.match(/<img /g)).toHaveLength(1)
    expect(html).toContain(`src="data:image/jpeg;base64,${jpeg.toString("base64")}"`)
    expect(html).not.toMatch(/<script|<iframe|<form|blob:|https?:\/\/|sha256:|assetIds|selectedVersions|\.cursor\/|build_Plan\//i)
    expect(html).toContain("@media print")
    expect(html).toContain('name="viewport"')
    expect(html).toContain(`<time datetime="${FINAL_AT}">`)
    expect(html).toContain(`<time datetime="${NOW.toISOString()}">`)
    const body = html.slice(html.indexOf("<body>")).replace(/<[^>]+>/g, " ")
    for (const text of [
      complete.student.clazz, "测试样例", "0418", complete.sourceSnapshot!.storyTitle, "等一阵风",
      "定稿时间（北京时间）", "导出时间（北京时间）", "2026年12月18日 10:45:00", "2026年12月18日 10:58:00", "课时 1–4 已完成", "课时 5 已完成，已核实 2 轮并确认四格连读",
      "试读版", "作者确认版", "阁楼里的旧翅膀", "标题 · 修改标题", "它不敢飞。", "它在等一阵风。",
      "第 1 格 · 起 · 修改文字", "第 2 格 · 承 · 修改文字、配文类型、位置、字号", DIALOGUE,
      "第 3 格 · 转 · 删去配文，改为留白", "它拍了一下翅膀。", "第 4 格 · 合 · 补写配文",
      "窗外，风来了。", FEEDBACK, STATEMENT, "阶段快照不能恢复学习进度", ".cqpack 学习包",
    ]) expect(body).toContain(text)
    expect(body).not.toMatch(/读者姓名|教学演示|已上墙|已通过|得分|★/)
  })

  it("正文先列证据再列三项目标，每行恰有一档一句事实，三个教师记录不预填", async () => {
    const { html } = await snapshot(revised)
    expect(Array.from(html.matchAll(/<h2>(.*?)<\/h2>/g), match => match[1])).toEqual([
      "身份与作品", "我的四格漫画", "试读与改稿（Check 2）", "作品说明", "三项目标",
    ])
    expect(html).toContain("<tr><th>目标</th><th>观察点</th><th>系统初看</th><th>教师记录（√ / ×）</th></tr>")
    expect(html.match(/<table>/g)).toHaveLength(1)
    expect(html.indexOf("</table>")).toBeLessThan(html.indexOf("<footer>"))
    const rows = html.split("<tbody>")[1]!.split("</tbody>")[0]!.match(/<tr>[\s\S]*?<\/tr>/g)!
    expect(rows).toHaveLength(3)
    const goals = ["T1　图文表达", "T2　试读与取舍", "T3　创作说明与发布"]
    const evidence = ["对照「我的四格漫画」", "对照「试读与改稿」", "对照「作品说明」和定稿"]
    rows.forEach((row, i) => {
      expect(row.match(/<td[ >]/g)).toHaveLength(4)
      expect(row).toContain(goals[i])
      expect(row).toContain(evidence[i])
      expect(row).toMatch(/<td class="system-look"><p class="level">(材料齐全|待补充|需教师判断)<\/p><p class="fact">[^。<]+。<\/p><\/td>/)
      expect(row).toContain('<td class="teacher-record"><div class="handwrite"></div></td>')
      expect(row).not.toMatch(/[√×★]/)
    })
    expect(rows[0]).toContain("3 格有配文，1 格留白")
    expect(rows[2]).toContain("上墙和同伴互动另在 Moodle 核实")
  })

  it("第五课未开始、零轮、一轮和两轮未连读时分别标明待补内容，四格留白仍保留原话与选择", async () => {
    for (const [stage, hint] of [
      ["unstarted", "未开始，待补充"], ["zero", "还需核实 2 轮比较"],
      ["one", "还需核实 1 轮比较"], ["two", "还需确认四格连读"],
    ] as const) {
      const { html } = await snapshot(finish(await makeLesson6Portfolio(stage)))
      expect(html).toContain(hint)
      expect(html).not.toContain("课时 5 已完成")
      expect(html).toContain(KEEP)
      expect(html).toContain("四格均留白")
      expect(html.match(/保持原样/g)).toHaveLength(5)
      expect(html.match(/>留白<\/p>/g)).toHaveLength(12)
      expect(html).toContain("材料齐全")
    }
  })

  it("姓名、标题、配文、反馈和说明只作为文字，文件名使用与展示图一致的学号和清洗后姓名", async () => {
    const p = structuredClone(complete)
    p.student.studentName = "演示/甲"
    const special = `<script>alert("别执行")</script>&'`
    const start = startLesson6(p)
    const draft = lesson6Work(start).draft
    draft.title = special
    draft.captions.opening.text = special
    const { html, filename } = await snapshot(finish(editLesson6(start, { draft }), false, special, special))
    expect(filename).toContain("-0418-演示-甲-")
    expect(html).not.toContain("<script")
    expect(html).not.toContain(special)
    expect(html.match(/&lt;script&gt;alert\(&quot;别执行&quot;\)&lt;\/script&gt;&amp;&#039;/g)).toHaveLength(8)
  })

  it("未定稿、改说明、换署名、换图、改反馈和损坏证据均不沿用历史定稿", async () => {
    const changed = structuredClone(revised)
    changed.selectedVersions.turn = changed.lesson4!.check1.selectedPanels!.turnVersionId
    expect(changed.selectedVersions.turn).not.toBe(revised.selectedVersions.turn)
    const corrupted = structuredClone(revised)
    corrupted.lesson6!.final!.check2.reflection = ""
    for (const p of [
      complete, startLesson6(complete), editLesson6(revised, { statement: "说明已改" }),
      editLesson6(revised, { draft: { ...revised.lesson6!.draft, title: "重新取名" } }),
      { ...revised, student: { ...revised.student, studentName: "另一同学" } },
      changed, editLesson6(revised, { reflectionDraft: "取舍已变" }), corrupted,
    ]) await expect(snapshot(p)).rejects.toThrow()
  })

  it("不接受空文件、错误 MIME、伪装或被截断的展示图", async () => {
    for (const damaged of [new Blob(), comic.slice(0, comic.size, "image/png"),
      new Blob(["<script>"], { type: "image/jpeg" }), comic.slice(0, -1, "image/jpeg")]) {
      await expect(buildLesson6StageSnapshot(revised, damaged)).rejects.toThrow("展示图不完整")
    }
  })

  it("系统初看仅核对材料，缺图、缺定稿如实标注，不按字数与是否改动判断取舍", () => {
    expect(MODULE2_LESSON6_SYSTEM_LEVELS).toEqual(["材料齐全", "待补充", "需教师判断"])
    const preview = (p: Module2Portfolio) => previewModule2Lesson6SystemLook(p.lesson6!.final, true)
    const short = preview(finish(complete, false, "留。", "我选。"))
    expect(short.expression.level).toBe("材料齐全")
    expect(short.choice.level).toBe("需教师判断")
    expect(short.statement.level).toBe("需教师判断")
    expect(short.choice).toEqual(preview(revised).choice)
    expect(short.statement).toEqual(preview(revised).statement)
    expect(previewModule2Lesson6SystemLook(revised.lesson6!.final, false).expression.level).toBe("待补充")
    for (const item of Object.values(previewModule2Lesson6SystemLook(null, false))) expect(item.level).toBe("待补充")
  })
})
