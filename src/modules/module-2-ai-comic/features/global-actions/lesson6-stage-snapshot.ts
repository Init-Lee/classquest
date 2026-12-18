/**
 * 文件说明：课时 6 学生阶段快照与教师示例快照。
 * 职责：核实当前定稿，嵌入同版展示图，保留可引用的图文、试读记录和作品说明，教师记录留空。
 * 更新触发：定稿有效性、对照字段、前课进度或三项目标调整时，同步检查离线阅读与打印。
 */

import { listCountedLesson5Rounds } from "../../domains/portfolio/lesson5-selectors"
import { resolveLesson6Navigation } from "../../domains/portfolio/lesson6-navigation"
import {
  MODULE2_FOUR_PARTS,
  type Lesson6Caption,
  type Lesson6Final,
  type Lesson6VisibleDraft,
  type Module2Portfolio,
} from "../../domains/portfolio/types"
import { validateModule2PortfolioV6 } from "../../domains/portfolio/validate"
import { readImageHeader, sniffImageMime } from "../assets/image-sniff"
import { lesson6FilenameAuthor } from "../comic-export/comic-canvas"
import { previewModule2Lesson6SystemLook } from "./lesson6-system-preview"
import type { Lesson6TeachingRecord } from "./lesson6-teacher-export"

const TITLE = "模块二 · 课时 6 阶段快照 · 完成我的漫画"
const PARTS = { opening: "起", development: "承", turn: "转", ending: "合" }
const POSITIONS = { below: "格下", top: "上沿", bottom: "下沿" }

function escapeHtml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#039;")
}

function value(text: string): string {
  return `<p class="value">${escapeHtml(text.trim() ? text : "未填写")}</p>`
}

/** 调用方已验过四张主图并解码核对整页 JPG。这里保留原字节，不重新缩放或压缩。 */
function comicDataUrl(bytes: Uint8Array, type: string): string {
  const format = sniffImageMime(bytes)
  if (type !== "image/jpeg" || !format.ok || format.mime !== "image/jpeg"
    || !readImageHeader(bytes, format.mime) || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) {
    throw new Error("展示图不完整，请重新下载阶段快照。")
  }
  let binary = ""
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return `data:image/jpeg;base64,${btoa(binary)}`
}

function card(label: string, text: string | null): string {
  const body = text === null ? '<p class="value"></p>' : value(text)
  return `<div class="card"><span class="label">${label}</span>${body}</div>`
}

function timeCard(label: string, iso: string): string {
  const clock = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai", dateStyle: "medium", timeStyle: "medium", hourCycle: "h23",
  })
  return `<div class="card"><span class="label">${label}（北京时间）</span>
        <p class="value"><time datetime="${escapeHtml(iso)}">${clock.format(new Date(iso))}</time></p></div>`
}

function identity(portfolio: Module2Portfolio, final: Lesson6Final, exportedAt: string, lesson5Hint: string): string {
  const { clazz, studentName, classSeatCode } = portfolio.student
  const rounds = listCountedLesson5Rounds(portfolio).length
  const lesson5 = !portfolio.lesson5 ? "未开始，待补充。"
    : lesson5Hint ? `待补充，已核实 ${rounds} 轮。${lesson5Hint}` : `已完成，已核实 ${rounds} 轮并确认四格连读。`
  // 只有前四课的实时核对全部完成，resolveLesson6Navigation 才会放行本页。
  return `<section>
      <h2>身份与作品</h2>
      <div class="grid person">${card("班级", clazz)}${card("姓名", studentName)}${card("四位班学号", classSeatCode)}</div>
      <div class="grid">
        ${card("原小说名", portfolio.sourceSnapshot?.storyTitle ?? "")}
        ${card("当前作品名", final.work.draft.title)}
        ${timeCard("定稿时间", final.confirmedAt)}
        ${timeCard("导出时间", exportedAt)}
      </div>
      <p class="note"><strong>前课进度</strong> 课时 1–4 已完成。课时 5 ${escapeHtml(lesson5)}</p>
    </section>`
}

function caption(item: Lesson6Caption): string {
  if (!item.text.trim()) return value("留白")
  const kind = item.kind === "speech" ? "对话" : "旁白"
  const scale = item.scale === "large" ? "大字" : "常规"
  return `<p class="label">${kind} · ${POSITIONS[item.position]} · ${scale}</p>${value(item.text)}`
}

function change(before: Lesson6Caption, after: Lesson6Caption): string {
  if (!before.text.trim()) return after.text.trim() ? "补写配文" : "保持原样"
  if (!after.text.trim()) return "删去配文，改为留白"
  const changed = []
  if (before.text !== after.text) changed.push("文字")
  if (before.kind !== after.kind) changed.push("配文类型")
  if (before.position !== after.position) changed.push("位置")
  if (before.scale !== after.scale) changed.push("字号")
  return changed.length ? "修改" + changed.join("、") : "保持原样"
}

function comparison(before: Lesson6VisibleDraft, after: Lesson6VisibleDraft, confirmed: boolean): string {
  const version = confirmed ? "作者确认版" : "当前版（待确认）"
  const compare = (label: string, status: string, read: string, accepted: string) => `<article class="card">
        <h3>${label} · ${status}</h3>
        <div class="grid">
          <div><strong>试读版</strong>${read}</div>
          <div><strong>${version}</strong>${accepted}</div>
        </div>
      </article>`
  const panels = MODULE2_FOUR_PARTS.map((slot, i) => {
    const a = before.captions[slot]
    const b = after.captions[slot]
    return compare(`第 ${i + 1} 格 · ${PARTS[slot]}`, change(a, b), caption(a), caption(b))
  })
  return `<p class="note">试读版和${version}使用同一组四张图。以下按格对照当时的文字与排版。</p>
      ${compare("标题", before.title === after.title ? "保持原样" : "修改标题", value(before.title), value(after.title))}
      ${panels.join("\n")}`
}

function readerSection(
  before: Lesson6VisibleDraft | null, after: Lesson6VisibleDraft, feedback: string, mode: "student" | "confirmed" | "pending",
): string {
  const content = before ? comparison(before, after, mode !== "pending") : "<p>尚无试读版，试读前后对照待补充。</p>"
  return `<section>
      <h2>试读与改稿（Check 2）</h2>
      ${content}
      <h3>试读反馈与取舍理由（${mode === "student" ? "学生原文" : "教学示例"}）</h3>
      ${value(feedback)}
    </section>`
}

type SystemLook = ReturnType<typeof previewModule2Lesson6SystemLook>

function teacherSection(look: SystemLook, teaching: boolean): string {
  const rows = [
    {
      goal: "T1　图文表达",
      observe: "对照「我的四格漫画」，起承转合能否连读？哪处配文补充了画面没有交代的信息，或哪处留白得到试读反馈支持？",
      system: look.expression,
    },
    {
      goal: "T2　试读与取舍",
      observe: "对照「试读与改稿」，读者读出了什么？作者据此改、删或保留了哪一处，理由是否与画面和前后版本相符？",
      system: look.choice,
    },
    {
      goal: "T3　创作说明与发布",
      observe: "对照「作品说明」和定稿，能否说清 AI 帮了什么、作者自己做了什么选择？展示图是否只呈现应展示的内容？",
      system: look.statement,
    },
  ].map(({ goal, observe, system }) => `<tr>
            <td>${goal}</td>
            <td>${observe}</td>
            <td class="system-look"><p class="level">${system.level}</p><p class="fact">${system.fact}</p></td>
            <td class="teacher-record"><div class="handwrite"></div></td>
          </tr>`).join("\n")
  return `<section class="assessment">
      <h2>三项目标</h2>
      <p>系统初看只核对材料。${teaching ? "课堂示例供讲解三个观察点，教师记录留空。" : "请老师对照上面的作品和学生原话判断目标是否达成。"}</p>
      <p class="note">教师记录由老师填写。√ 表示目前证据支持达成，× 表示尚需改进，未核对时请留空。</p>
      <div class="table-wrap" tabindex="0" role="region" aria-label="三项目标评价表">
        <table>
          <thead><tr><th>目标</th><th>观察点</th><th>系统初看</th><th>教师记录（√ / ×）</th></tr></thead>
          <tbody>
          ${rows}
          </tbody>
        </table>
      </div>
    </section>`
}

const STYLES = `
    * { box-sizing: border-box; }
    body { margin: 0; background: #f8fbff; color: #172033; font: 17px/1.7 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; overflow-wrap: anywhere; }
    main { max-width: 980px; margin: auto; padding: 36px 24px 48px; }
    h1, h2, h3, p { margin: 0; }
    h1 { font-size: 1.65em; }
    h2 { font-size: 1.35em; margin-bottom: .55em; }
    h3 { font-size: 1.05em; margin-bottom: .3em; color: #1e40af; }
    header { border-radius: 24px; background: #1d4ed8; color: white; padding: 24px; }
    section, footer { margin-top: 20px; padding: 22px; background: white; border: 1px solid #d8e2f0; border-radius: 20px; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .person { grid-template-columns: repeat(3, minmax(0, 1fr)); margin-bottom: 12px; }
    .card { border: 1px solid #d8e2f0; padding: 12px 16px; border-radius: 12px; }
    article { margin: 12px 0; }
    .value { white-space: pre-wrap; }
    .note, .label { font-size: .93em; color: #475569; }
    .note { margin-top: 10px; }
    img { display: block; width: 100%; height: auto; margin: 0 auto 14px; }
    .table-wrap { overflow-x: auto; margin-top: 14px; }
    table { width: 100%; min-width: 670px; border-collapse: collapse; table-layout: fixed; }
    th, td { border: 1px solid #bccbde; padding: 12px; text-align: left; vertical-align: top; }
    th { background: #eff6ff; }
    th:first-child { width: 21%; }
    th:nth-child(2) { width: 34%; }
    th:last-child { width: 20%; }
    .level { color: #1e40af; font-weight: 700; }
    .handwrite { min-height: 64px; }
    footer { background: #fffbeb; color: #78350f; border-color: #fde68a; }
    @media screen and (max-width: 640px) {
      main { padding: 12px; }
      header, section, footer { padding: 14px; border-radius: 14px; }
      h1 { font-size: 1.3em; }
      .grid { grid-template-columns: minmax(0, 1fr); gap: 8px; }
    }
    @media print {
      @page { size: A4; margin: 12mm; }
      body { background: white; font-size: 11pt; line-height: 1.5; }
      main, section, header, footer { margin: 0; padding: 0; color: black; background: white; border: none; }
      section, footer { margin-top: 4mm; }
      h1, h2, h3 { break-after: avoid; }
      .grid { gap: 2mm; }
      .person, article, .note { margin: 2mm 0; }
      .card, th, td { padding: 1.5mm 2mm; }
      img { width: auto; max-width: 100%; max-height: 165mm; }
      .table-wrap { overflow: visible; }
      table { min-width: 0; }
      .card, tr, img, .assessment, footer { break-inside: avoid; }
    }`

/** 入口负责保存、核对展示图与档案同版，并在实际下载前再次检查是否换档。 */
export async function buildLesson6StageSnapshot(
  portfolio: Module2Portfolio,
  comic: Blob,
  now = new Date(),
): Promise<{ html: string; filename: string }> {
  const checked = validateModule2PortfolioV6(portfolio)
  if (!checked.ok) throw new Error("学习档案不完整，请重新打开学习包后再试。")
  const current = checked.value
  const nav = resolveLesson6Navigation(current, { status: "ready" })
  const final = current.lesson6?.final
  if (!nav.completed || !final) throw new Error(nav.reason || nav.review || "请先确认当前漫画的定稿。")

  const exportedAt = now.toISOString()
  const author = lesson6FilenameAuthor(final.work.draft.byline)
  const filename = `ClassQuest-模块2课时6阶段快照-${author}-${exportedAt.slice(0, 10)}.html`
  const image = comicDataUrl(new Uint8Array(await comic.arrayBuffer()), comic.type)
  const { read, accepted, reflection } = final.check2
  const html = snapshotHtml({
    teaching: false, image, draft: final.work.draft, statement: final.statement,
    info: identity(current, final, exportedAt, nav.lesson5Hint),
    reader: readerSection(read.draft, accepted.draft, reflection, "student"),
    look: previewModule2Lesson6SystemLook(final, true),
  })
  return { html, filename }
}

/** 当前示范没有学生身份、档案或前课进度。只呈现本次操作实际留下的内容。 */
export function buildLesson6TeachingSnapshotHtml(record: Lesson6TeachingRecord, jpeg: Uint8Array, now: Date): string {
  const { draft, before, confirmed, finalized, feedback, statement } = record
  const count = MODULE2_FOUR_PARTS.filter(slot => draft.captions[slot].text.trim()).length
  const info = `<section>
      <h2>身份与作品</h2>
      <div class="grid person">${card("班级", null)}${card("姓名", null)}${card("四位班学号", null)}</div>
      <div class="grid">
        ${card("当前作品名", draft.title)}
        ${timeCard("导出时间", now.toISOString())}
        ${card("试读与调整", confirmed ? "已确认调整" : before ? "尚未确认调整" : "尚未试读，尚未确认调整")}
        ${card("当前版本", finalized ? "已定稿" : "尚未定稿")}
      </div>
    </section>`
  const look: SystemLook = {
    expression: { level: "材料齐全", fact: `示例包含标题和四张图，${count} 格有配文，${4 - count} 格留白。` },
    choice: confirmed
      ? { level: "需教师判断", fact: "示例已附试读版、作者确认版和示例反馈。" }
      : { level: "待补充", fact: "当前示例尚未确认试读后的调整。" },
    statement: finalized
      ? { level: "需教师判断", fact: "示例已定稿并附有作品说明。" }
      : { level: "待补充", fact: statement.trim() ? "示例已有作品说明，尚未定稿。" : "示例尚未填写作品说明。" },
  }
  return snapshotHtml({
    teaching: true, image: comicDataUrl(jpeg, "image/jpeg"), draft, statement, info, look,
    reader: readerSection(before, draft, feedback, confirmed ? "confirmed" : "pending"),
  })
}

function snapshotHtml(page: {
  teaching: boolean; image: string; draft: Lesson6VisibleDraft; statement: string; info: string; reader: string; look: SystemLook
}): string {
  const { teaching, image, draft, statement, info, reader, look } = page
  const title = teaching ? "教学演示 · " + TITLE : TITLE
  const banner = teaching ? "教学演示 · 未计入学生成绩。试读反馈为教学示例，身份栏留空。" : "学生作业 · 定稿与试读记录"
  const captions = MODULE2_FOUR_PARTS.map((slot, i) => `<div class="card">
        <h3>第 ${i + 1} 格 · ${PARTS[slot]}</h3>
        ${caption(draft.captions[slot])}
      </div>`).join("\n")

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'" />
  <title>${title}</title>
  <style>${STYLES}</style>
</head>
<body>
  <main>
    <header><h1>${title}</h1><p>${banner}</p></header>
    ${info}
    <section>
      <h2>我的四格漫画</h2>
      <img src="${image}" alt="${teaching ? "当前教学示例" : "四格漫画定稿"}，下方按起、承、转、合列出各格文字" />
      <div class="grid">${captions}</div>
    </section>
    ${reader}
    <section>
      <h2>作品说明</h2>
      ${value(statement)}
    </section>
    ${teacherSection(look, teaching)}
    <footer>
      ${teaching ? `<p>本页仅供教学演示，不能恢复学习进度。示例反馈用于课堂讲解，系统不打分。</p>
      <p>学生在 Moodle 作业提交本人的 HTML，在班级展示墙只发本人的 JPG，学习包留作备份。</p>`
        : `<p>阶段快照不能恢复学习进度。交作业请提交本页，班级展示墙只发 JPG，换设备继续学习请用 .cqpack 学习包。</p>
      <p>本页未经教师评阅，系统不打分。展示墙发布与同伴互动情况请在 Moodle 核实。</p>`}
    </footer>
  </main>
</body>
</html>`
}
