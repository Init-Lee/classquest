/**
 * 文件说明：模块 2 课时 5 阶段快照。
 * 职责：把选出的问题、每一轮怎么改、比较后留下的版本、放回四格后的连读，以及课时 4 当时的 Check 1，渲染成一份转义过的独立 HTML。图片压成 data URL 嵌进这一页，断网也能看。没有的材料写「待补充」，不编造。系统初看只展示纯函数返回的档位。教师记录留空。学生版只在课时 5 真实完成且要用到的图都能解码时生成。教师演示可以展示缺项，页首标明教学演示，身份栏留空。快照只用于交作业，不能恢复学习进度，也不写回学生档案或资产库。
 * 更新触发：课时 5 五关快照字段、离线预览、系统初看展示、三个下载入口或转义规则变化时，需要同步更新本文件与回归测试。档位规则本身改 lesson5-system-preview.ts。
 */

import { lesson5PanelVersionId } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-projection"
import {
  computeModule2Lesson5Completed,
  listCountedLesson5Rounds,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import {
  MODULE2_FOUR_PARTS,
  type FourPart,
  type ImageVersion,
  type Iteration,
  type Module2Portfolio,
  type Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { safeModule2SnapshotFilenamePart } from "@/modules/module-2-ai-comic/features/global-actions/lesson1-stage-snapshot"
import {
  acceptModule2Lesson4PreviewDataUrl,
  encodeModule2Lesson4SnapshotPreview,
  type Module2Lesson4SnapshotImage,
} from "@/modules/module-2-ai-comic/features/global-actions/lesson4-stage-snapshot"
import {
  previewModule2Lesson5SystemLook,
  type Module2Lesson5SystemLook,
} from "@/modules/module-2-ai-comic/features/global-actions/lesson5-system-preview"
import { LESSON5_GOALS } from "@/modules/module-2-ai-comic/lessons/lesson-5/copy"
import { LESSON5_PANEL_META } from "@/modules/module-2-ai-comic/lessons/lesson-5/config"

export {
  acceptModule2Lesson4PreviewDataUrl as acceptModule2Lesson5PreviewDataUrl,
  encodeModule2Lesson4SnapshotPreview as encodeModule2Lesson5SnapshotPreview,
  MODULE2_LESSON4_SNAPSHOT_JPEG_QUALITY as MODULE2_LESSON5_SNAPSHOT_JPEG_QUALITY,
  MODULE2_LESSON4_SNAPSHOT_LONG_EDGE as MODULE2_LESSON5_SNAPSHOT_LONG_EDGE,
  planModule2Lesson4SnapshotPreview as planModule2Lesson5SnapshotPreview,
} from "@/modules/module-2-ai-comic/features/global-actions/lesson4-stage-snapshot"

export type Module2Lesson5SnapshotImage = Module2Lesson4SnapshotImage
export type Module2Lesson5SnapshotMode = "student" | "teacher"

export interface Module2Lesson5SnapshotRoundFrames {
  before: Module2Lesson5SnapshotImage | null
  after: Module2Lesson5SnapshotImage | null
}

export interface Module2Lesson5SnapshotFrames {
  initial: Record<FourPart, Module2Lesson5SnapshotImage | null>
  current: Record<FourPart, Module2Lesson5SnapshotImage | null>
  rounds: Module2Lesson5SnapshotRoundFrames[]
}

export interface Module2Lesson5SnapshotSession {
  flush: () => Promise<Module2Portfolio>
  readCurrent: () => Module2Portfolio | null
  readAsset: (assetId: string) => Promise<Module2StoredAsset | null>
  /** 测试可替换。默认用浏览器画布做长边 1024 的预览，不写回档案。 */
  encodePreview?: (blob: Blob) => Promise<Module2Lesson5SnapshotImage>
}

export type Module2Lesson5SnapshotResult =
  | { ok: true; html: string; filename: string }
  | { ok: false; message: string }

export interface Module2LessonCardSnapshotButton {
  visible: boolean
  enabled: boolean
  hint: string
}

const HIDDEN_CARD_SNAPSHOT: Module2LessonCardSnapshotButton = {
  visible: false,
  enabled: false,
  hint: "",
}

const CANCELLED = "作品已经换过，这次快照已取消。"
const NOT_COMPLETE = "课时 5 还没有完成，不能下载阶段快照。"
const SAVE_FAILED = "保存还没有完成，这次快照已取消。"

const TEACHER_QUICK_CHECK = [
  {
    goal: LESSON5_GOALS[0],
    observe: "对照本页选出的问题。空着就是还没写。写了字也只说明有一段话，不能据此判断已经说清读者为什么会看错。这里不打分。",
  },
  {
    goal: LESSON5_GOALS[1],
    observe: "对照本页每一轮的修改前、这次尝试和实际调整。两轮都要能打开不同的图，并写下改了哪一处。同一张图不算一轮。不按上传次数打分。",
  },
  {
    goal: LESSON5_GOALS[2],
    observe: "对照本页比较后留下的版本，以及放回四格后的连读。连读说明空着就是还没写。写了字也只说明有一段话，需要教师判断，不能打分。",
  },
] as const

type PreviewGap = "missing" | "unreadable" | null

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;")
}

/** 没有写下的材料标成待补充，不补一句看起来像学生写的话。 */
function material(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return `<span class="gap">待补充</span>`
  return escapeHtml(trimmed)
}

function snapshotText(value: string): string {
  const trimmed = value.trim()
  return escapeHtml(trimmed || "未填写")
}

export function buildModule2Lesson5StageSnapshotFilename(
  mode: Module2Lesson5SnapshotMode,
  studentName: string,
  now = new Date(),
): string {
  const day = now.toISOString().slice(0, 10)
  if (mode === "teacher") return `ClassQuest-模块2课时5教师演示快照-${day}.html`
  return `ClassQuest-模块2课时5阶段快照-${safeModule2SnapshotFilenamePart(studentName)}-${day}.html`
}

/** 学生顶栏不放阶段快照。继续学习仍用「保存学习包」。 */
export function shouldShowModule2Lesson5StudentTopBarSnapshot(): boolean {
  return false
}

/** 教师讲解模式只在课时 5 页面提供当前演示快照。 */
export function shouldShowModule2Lesson5TeacherSnapshot(pathname: string, isTeacherMode: boolean): boolean {
  return isTeacherMode && /\/module\/2\/lesson\/5(?:\/|$)/.test(pathname)
}

/**
 * 首页课卡：只有课时 5 显示，并且只在课时 5 完成后出现。
 * 不在第 1—4 关中间提供下载。
 */
export function getModule2Lesson5CardSnapshotButton(
  lessonId: number,
  options: { available: boolean; completed: boolean },
): Module2LessonCardSnapshotButton {
  if (lessonId !== 5 || !options.available || !options.completed) return HIDDEN_CARD_SNAPSHOT
  return { visible: true, enabled: true, hint: "" }
}

function sealPortfolio(portfolio: Module2Portfolio): string {
  return JSON.stringify({
    id: portfolio.id,
    revision: portfolio.revision,
    updatedAt: portfolio.updatedAt,
    student: portfolio.student,
    title: portfolio.sourceSnapshot?.storyTitle ?? null,
    selected: portfolio.selectedVersions,
    lesson5: portfolio.lesson5,
    iterations: portfolio.iterations,
  })
}

function sameWork(left: Module2Portfolio | null, seal: string): left is Module2Portfolio {
  return left !== null && sealPortfolio(left) === seal
}

function versionById(portfolio: Module2Portfolio, versionId: string | null | undefined): ImageVersion | null {
  if (!versionId) return null
  return portfolio.imageVersions.find(item => item.id === versionId) ?? null
}

function panelVersion(portfolio: Module2Portfolio, slot: FourPart, source: "initial" | "current"): ImageVersion | null {
  if (source === "initial") {
    const panels = portfolio.lesson5?.entryBaseline.initialPanels
    if (!panels) return null
    return versionById(portfolio, lesson5PanelVersionId(panels, slot))
  }
  return versionById(portfolio, portfolio.selectedVersions[slot])
}

function sanitizePreview(preview: Module2Lesson5SnapshotImage | null): Module2Lesson5SnapshotImage | null {
  if (!preview) return null
  return acceptModule2Lesson4PreviewDataUrl(preview.dataUrl) === preview.mime ? preview : null
}

async function readOnePreview(
  assetId: string | null,
  session: Module2Lesson5SnapshotSession,
  seal: string,
): Promise<
  | { ok: true; preview: Module2Lesson5SnapshotImage | null; gap: PreviewGap }
  | { ok: false; message: string }
> {
  if (!assetId) return { ok: true, preview: null, gap: "missing" }
  const asset = await session.readAsset(assetId)
  if (!sameWork(session.readCurrent(), seal)) return { ok: false, message: CANCELLED }
  if (!asset?.blob) return { ok: true, preview: null, gap: "missing" }
  try {
    const encode = session.encodePreview ?? encodeModule2Lesson4SnapshotPreview
    const preview = await encode(asset.blob)
    if (!sameWork(session.readCurrent(), seal)) return { ok: false, message: CANCELLED }
    if (acceptModule2Lesson4PreviewDataUrl(preview.dataUrl) !== preview.mime) {
      return { ok: true, preview: null, gap: "unreadable" }
    }
    return { ok: true, preview, gap: null }
  } catch {
    if (!sameWork(session.readCurrent(), seal)) return { ok: false, message: CANCELLED }
    return { ok: true, preview: null, gap: "unreadable" }
  }
}

function imageTag(preview: Module2Lesson5SnapshotImage | null, alt: string): string {
  if (!preview) return `<p class="gap">待补充</p>`
  return `<img class="preview" alt="${escapeHtml(alt)}" src="${preview.dataUrl}" />`
}

function chosenLabel(iteration: Iteration): string {
  if (iteration.selectedVersionId === iteration.afterVersionId) return "这次尝试"
  if (iteration.selectedVersionId === iteration.beforeVersionId) return "修改前"
  return "待补充"
}

function systemLookCell(look: Module2Lesson5SystemLook): string {
  return `<td class="system-look"><p class="level">${escapeHtml(look.level)}</p><p class="fact">${escapeHtml(look.fact)}</p></td>`
}

function panelArticle(
  portfolio: Module2Portfolio,
  slot: FourPart,
  source: "initial" | "current",
  preview: Module2Lesson5SnapshotImage | null,
): string {
  const label = LESSON5_PANEL_META[slot].label
  const initialId = portfolio.lesson5
    ? lesson5PanelVersionId(portfolio.lesson5.entryBaseline.initialPanels, slot)
    : null
  const currentId = portfolio.selectedVersions[slot] ?? null
  const changed = source === "current" && initialId && currentId && initialId !== currentId
  return `<article class="panel-card">
      <h3>${label}</h3>
      ${changed ? `<p class="note">这一格在课时 5 换过。</p>` : ""}
      ${imageTag(preview, label)}
    </article>`
}

function roundArticle(
  portfolio: Module2Portfolio,
  index: number,
  frames: Module2Lesson5SnapshotRoundFrames | null,
): string {
  const counted = listCountedLesson5Rounds(portfolio)
  const round = counted[index]
  const title = `第 ${index + 1} 轮`
  if (!round || !frames) {
    return `<article class="panel-card"><h3>${title}</h3><p class="gap">待补充</p></article>`
  }
  const slotLabel = LESSON5_PANEL_META[round.binding.slot].label
  return `<article class="panel-card">
      <h3>${title} · ${slotLabel}</h3>
      <p><span class="label">选出的问题</span><span class="value">${material(round.iteration.problem)}</span></p>
      <p><span class="label">这一轮怎么改</span><span class="value">${material(round.iteration.changedConditions)}</span></p>
      <p><span class="label">画面上看出的变化</span><span class="value">${material(round.iteration.evidence)}</span></p>
      <p><span class="label">比较后选了哪一版</span><span class="value">${escapeHtml(chosenLabel(round.iteration))}</span></p>
      <p><span class="label">选择理由</span><span class="value">${material(round.iteration.judgment)}</span></p>
      <div class="quad">
        <div>
          <p class="label">修改前</p>
          ${imageTag(frames.before, `${title}修改前`)}
        </div>
        <div>
          <p class="label">这次尝试</p>
          ${imageTag(frames.after, `${title}这次尝试`)}
        </div>
      </div>
    </article>`
}

function problemSection(portfolio: Module2Portfolio): string {
  const counted = listCountedLesson5Rounds(portfolio)
  if (counted.length === 0) {
    const draft = portfolio.lesson5?.activeDraft
    return `<section>
      <h2>选出的问题</h2>
      <p class="value">${material(draft?.problem ?? "")}</p>
      ${draft ? `<p class="note">这一轮还在草稿里，还没有记成核实过的修改。</p>` : `<p class="gap">待补充</p>`}
    </section>`
  }
  const items = counted.map((round, index) => {
    const slot = LESSON5_PANEL_META[round.binding.slot].label
    return `<div class="info-card"><span class="label">第 ${index + 1} 轮 · ${slot}</span><span class="value">${material(round.iteration.problem)}</span></div>`
  }).join("\n")
  return `<section><h2>选出的问题</h2>${items}</section>`
}

function stripSection(
  portfolio: Module2Portfolio,
  title: string,
  source: "initial" | "current",
  frames: Record<FourPart, Module2Lesson5SnapshotImage | null>,
): string {
  const cards = MODULE2_FOUR_PARTS.map(slot => panelArticle(portfolio, slot, source, frames[slot])).join("\n")
  return `<section><h2>${title}</h2><div class="quad">${cards}</div></section>`
}

function teacherSection(
  portfolio: Module2Portfolio,
  frames: Module2Lesson5SnapshotFrames,
): string {
  const roundsReady = frames.rounds.length >= 2 && frames.rounds.every(round => round.before && round.after)
  const preview = previewModule2Lesson5SystemLook(portfolio, {
    roundImagesReadable: roundsReady,
  })
  const rows = [
    { item: TEACHER_QUICK_CHECK[0], look: preview.problem },
    { item: TEACHER_QUICK_CHECK[1], look: preview.practice },
    { item: TEACHER_QUICK_CHECK[2], look: preview.judgment },
  ].map(({ item, look }) => `<tr>
          <td>${escapeHtml(item.goal)}</td>
          <td>${escapeHtml(item.observe)}</td>
          ${systemLookCell(look)}
          <td class="teacher-record"><div class="handwrite"></div></td>
        </tr>`).join("\n")
  return `<section>
      <h2>三项目标</h2>
      <p class="note">系统初看：这是字段与规则检查，不是教师评价，不代表目标已经达成，也不是成绩。</p>
      <p>教师记录由老师手写。√ 表示目前证据支持达成，× 表示尚需改进，没看到证据就留空。这里不打分，也不自动勾选。</p>
      <table>
        <thead>
          <tr><th>目标</th><th>观察点</th><th>系统初看</th><th>教师记录（√ / ×）</th></tr>
        </thead>
        <tbody>
        ${rows}
        </tbody>
      </table>
    </section>`
}

function buildBody(
  portfolio: Module2Portfolio,
  mode: Module2Lesson5SnapshotMode,
  frames: Module2Lesson5SnapshotFrames,
  now: Date,
): string {
  const identity = (value: string) => mode === "teacher" ? "" : snapshotText(value)
  const heroExtra = mode === "teacher"
    ? `<p class="banner">教学演示 · 未计入学生成绩</p>
      <p>这是教师讲解时的当前材料，不是学生交的作业。身份栏留空，没有补造姓名或学号。还没有的材料写明待补充。</p>`
    : ""
  const counted = listCountedLesson5Rounds(portfolio)
  const roundCount = Math.max(counted.length, 2)
  const rounds = Array.from({ length: roundCount }, (_, index) => roundArticle(
    portfolio,
    index,
    frames.rounds[index] ?? null,
  )).join("\n")
  const check1 = previewModule2Lesson5SystemLook(portfolio).check1
  const check1Text = portfolio.lesson5?.entryBaseline.check1TextSnapshot ?? portfolio.lesson4?.check1.text ?? ""
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>模块二 · 课时 5 阶段快照：让漫画更清楚</title>
  <style>
    :root { color-scheme: light; --ink: #172033; --muted: #667085; --line: #d8e2f0; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans SC", sans-serif;
      line-height: 1.7;
      color: var(--ink);
      background: #f8fbff;
    }
    main { max-width: 980px; margin: 0 auto; padding: 36px 24px 48px; }
    h1, h2, h3, p { margin-top: 0; }
    .hero { border: 1px solid #bfdbfe; border-radius: 28px; padding: 28px; color: #ffffff; background: #1d4ed8; }
    .hero h1 { font-size: 30px; margin-bottom: 8px; }
    .hero .muted { color: #dbeafe; }
    .banner { display: inline-block; margin: 0 0 12px; padding: 4px 12px; border: 2px solid #ffffff; border-radius: 999px; font-weight: 700; }
    section, .panel-card { border: 1px solid var(--line); border-radius: 22px; padding: 20px; background: #ffffff; }
    section { margin-top: 18px; }
    section h2, .panel-card h3 { font-size: 20px; margin-bottom: 12px; color: #1d4ed8; }
    .quad, .info-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .info-card, .panel-card { margin-top: 12px; }
    .label { display: block; color: var(--muted); font-size: 13px; margin-bottom: 4px; }
    .value { font-weight: 700; white-space: pre-wrap; overflow-wrap: anywhere; }
    .note { border-left: 4px solid #f97316; padding: 10px 12px; border-radius: 12px; background: #fff7ed; }
    .gap { display: inline-block; padding: 2px 8px; border-radius: 999px; background: #ffedd5; color: #9a3412; font-weight: 700; }
    img.preview { display: block; width: 100%; max-height: 420px; height: auto; object-fit: contain; margin-top: 12px; background: #f8fafc; }
    table { border-collapse: separate; border-spacing: 0; width: 100%; margin-top: 10px; border: 1px solid var(--line); border-radius: 14px; font-size: 14px; }
    th, td { border-bottom: 1px solid var(--line); padding: 9px 10px; text-align: left; vertical-align: top; }
    tr:last-child td { border-bottom: 0; }
    .handwrite { min-height: 2.5rem; }
    .level { font-weight: 700; margin: 0 0 4px; }
    .fact { margin: 0; font-weight: 400; }
    footer { margin-top: 18px; }
    @media (max-width: 640px) {
      main { padding: 16px 12px 32px; }
      .quad { grid-template-columns: 1fr; }
      .hero h1 { font-size: 24px; }
    }
    @media print {
      body { background: #ffffff; }
      main { padding: 0; }
      section, .panel-card, .hero { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <main>
    <div class="hero">
      <h1>模块二 · 课时 5 阶段快照：让漫画更清楚</h1>
      <p class="muted">交作业用离线快照。阶段快照不能恢复学习进度。继续学习请用 .cqpack 学习包。</p>
      ${heroExtra}
    </div>
    <section>
      <h2>身份与小说</h2>
      <div class="info-grid">
        <div class="info-card"><span class="label">班级</span><span class="value">${identity(portfolio.student.clazz)}</span></div>
        <div class="info-card"><span class="label">姓名</span><span class="value">${identity(portfolio.student.studentName)}</span></div>
        <div class="info-card"><span class="label">班学号</span><span class="value">${identity(portfolio.student.classSeatCode)}</span></div>
        <div class="info-card"><span class="label">小说名</span><span class="value">${snapshotText(portfolio.sourceSnapshot?.storyTitle ?? "")}</span></div>
        <div class="info-card"><span class="label">导出时间</span><span class="value">${escapeHtml(now.toISOString())}</span></div>
      </div>
    </section>
    ${problemSection(portfolio)}
    <section>
      <h2>这一轮怎么改，比较后选了哪一版</h2>
      ${rounds}
    </section>
    ${stripSection(portfolio, "放回四格前：课时四初版", "initial", frames.initial)}
    ${stripSection(portfolio, "放回四格后：现在的四格", "current", frames.current)}
    <section>
      <h2>放回四格后的连读</h2>
      <p class="value">${material(portfolio.lesson5?.readThrough.text ?? "")}</p>
    </section>
    <section>
      <h2>课时 4 的 Check 1</h2>
      <p class="level">${escapeHtml(check1.level)}</p>
      <p class="fact">${escapeHtml(check1.fact)}</p>
      <p class="value">${material(check1Text)}</p>
    </section>
    ${teacherSection(portfolio, frames)}
    <footer>
      <p class="note">阶段快照不能恢复学习进度。交作业用这一页，换设备继续学习请用 .cqpack 学习包。本页未经教师评阅，没有成绩，也不给出分数或星级。</p>
    </footer>
  </main>
</body>
</html>`
}

function emptyFrames(): Module2Lesson5SnapshotFrames {
  const blank = { opening: null, development: null, turn: null, ending: null }
  return { initial: { ...blank }, current: { ...blank }, rounds: [] }
}

function framesReadyForStudent(frames: Module2Lesson5SnapshotFrames, roundCount: number): boolean {
  if (roundCount < 2 || frames.rounds.length < roundCount) return false
  for (const slot of MODULE2_FOUR_PARTS) {
    if (!frames.initial[slot] || !frames.current[slot]) return false
  }
  return frames.rounds.slice(0, roundCount).every(round => round.before && round.after)
}

/**
 * 学生版在未完成或要用到的图打不开时返回 null，不拼出残缺页。
 * 教师版始终返回页面；缺项写待补充，不补造学生身份。
 */
export function buildModule2Lesson5StageSnapshotHtml(
  portfolio: Module2Portfolio,
  mode: Module2Lesson5SnapshotMode,
  frames: Module2Lesson5SnapshotFrames,
  now = new Date(),
): string | null {
  const safe: Module2Lesson5SnapshotFrames = {
    initial: {
      opening: sanitizePreview(frames.initial.opening),
      development: sanitizePreview(frames.initial.development),
      turn: sanitizePreview(frames.initial.turn),
      ending: sanitizePreview(frames.initial.ending),
    },
    current: {
      opening: sanitizePreview(frames.current.opening),
      development: sanitizePreview(frames.current.development),
      turn: sanitizePreview(frames.current.turn),
      ending: sanitizePreview(frames.current.ending),
    },
    rounds: frames.rounds.map(round => ({
      before: sanitizePreview(round.before),
      after: sanitizePreview(round.after),
    })),
  }
  if (mode === "student") {
    const roundCount = listCountedLesson5Rounds(portfolio).length
    if (!computeModule2Lesson5Completed(portfolio)) return null
    if (!framesReadyForStudent(safe, roundCount)) return null
  }
  return buildBody(portfolio, mode, safe, now)
}

interface NeededImage {
  assetId: string | null
  missing: string
  unreadable: string
  apply: (preview: Module2Lesson5SnapshotImage | null) => void
}

/** 先等保存队列，再按同一份档案取图。中途换了作品就取消，不返回 HTML，也不改 selectedVersions。 */
export async function prepareModule2Lesson5StageSnapshot(
  mode: Module2Lesson5SnapshotMode,
  session: Module2Lesson5SnapshotSession,
  now = new Date(),
): Promise<Module2Lesson5SnapshotResult> {
  let flushed: Module2Portfolio
  try {
    flushed = await session.flush()
  } catch {
    return { ok: false, message: SAVE_FAILED }
  }
  const seal = sealPortfolio(flushed)
  if (!sameWork(session.readCurrent(), seal)) return { ok: false, message: CANCELLED }
  if (mode === "student" && !computeModule2Lesson5Completed(flushed)) {
    return { ok: false, message: NOT_COMPLETE }
  }
  const frames = emptyFrames()
  const counted = listCountedLesson5Rounds(flushed)
  const needed: NeededImage[] = []
  for (const slot of MODULE2_FOUR_PARTS) {
    const label = LESSON5_PANEL_META[slot].label
    needed.push({
      assetId: panelVersion(flushed, slot, "initial")?.mainAssetId ?? null,
      missing: `课时四初版的${label}读不到，不能生成快照。`,
      unreadable: `课时四初版的${label}无法打开，不能生成快照。`,
      apply: preview => { frames.initial[slot] = preview },
    })
    needed.push({
      assetId: panelVersion(flushed, slot, "current")?.mainAssetId ?? null,
      missing: `现在四格的${label}读不到，不能生成快照。`,
      unreadable: `现在四格的${label}无法打开，不能生成快照。`,
      apply: preview => { frames.current[slot] = preview },
    })
  }
  counted.forEach((round, index) => {
    const before = versionById(flushed, round.iteration.beforeVersionId)
    const after = versionById(flushed, round.iteration.afterVersionId)
    const slot = frames.rounds[index] ?? { before: null, after: null }
    frames.rounds[index] = slot
    needed.push({
      assetId: before?.mainAssetId ?? null,
      missing: `第 ${index + 1} 轮修改前的图读不到，不能生成快照。`,
      unreadable: `第 ${index + 1} 轮修改前的图无法打开，不能生成快照。`,
      apply: preview => { slot.before = preview },
    })
    needed.push({
      assetId: after?.mainAssetId ?? null,
      missing: `第 ${index + 1} 轮这次尝试的图读不到，不能生成快照。`,
      unreadable: `第 ${index + 1} 轮这次尝试的图无法打开，不能生成快照。`,
      apply: preview => { slot.after = preview },
    })
  })
  for (const item of needed) {
    const read = await readOnePreview(item.assetId, session, seal)
    if (!read.ok) return read
    item.apply(read.preview)
    if (mode === "student" && read.gap === "missing") return { ok: false, message: item.missing }
    if (mode === "student" && read.gap === "unreadable") return { ok: false, message: item.unreadable }
  }
  if (!sameWork(session.readCurrent(), seal)) return { ok: false, message: CANCELLED }
  const html = buildModule2Lesson5StageSnapshotHtml(flushed, mode, frames, now)
  if (!html) return { ok: false, message: mode === "student" ? NOT_COMPLETE : SAVE_FAILED }
  return {
    ok: true,
    html,
    filename: buildModule2Lesson5StageSnapshotFilename(mode, flushed.student.studentName, now),
  }
}

function triggerHtmlDownload(html: string, filename: string): void {
  const blob = new Blob([html], { type: "text/html;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/** 生成成功后才交给浏览器下载。失败时不下载，也不写学生库。教师模式沿用调用方传入的内存会话。 */
export async function downloadModule2Lesson5StageSnapshot(
  mode: Module2Lesson5SnapshotMode,
  session: Module2Lesson5SnapshotSession,
  now = new Date(),
): Promise<Module2Lesson5SnapshotResult> {
  const prepared = await prepareModule2Lesson5StageSnapshot(mode, session, now)
  if (!prepared.ok) return prepared
  triggerHtmlDownload(prepared.html, prepared.filename)
  return prepared
}
