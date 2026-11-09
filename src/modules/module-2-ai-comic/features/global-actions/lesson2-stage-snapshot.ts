/**
 * 文件说明：模块 2 课时 2 阶段快照。
 * 职责：把当前档案里的身份、课题、角色特征、本课视觉词和色卡、选定参考图的压缩预览、该版本实际提示词、选图核对、四句分镜和共同设定确认渲染成一份转义过的独立 HTML。评价表的「系统初看」只展示纯函数返回的档位和事实说明；教师记录留空。学生版只在课时 2 真实完成且所选图可读时生成。教师演示可以展示缺项，并标明演示、未完成。快照只用于交作业，不能恢复学习进度，也不写回学生档案或资产库。
 * 更新触发：课时 2 快照字段、离线预览尺寸、系统初看的展示方式、转义或颜色规则、文件名、课卡或教师课时页入口变化时，需要同步更新本文件与回归测试。档位规则本身改 lesson2-system-preview.ts。
 */

import { computeScaledSize, type RenderPlan } from "@/modules/module-2-ai-comic/features/assets/image-plan"
import { decodeImageBitmap, hasTransparentPixels, renderBitmap } from "@/modules/module-2-ai-comic/features/assets/image-canvas"
import {
  canonicalizeModule2Hex,
  computeModule2Lesson2Gates,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import type { Lesson2PaletteColor, Module2Portfolio, Module2StoredAsset } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { safeModule2SnapshotFilenamePart } from "@/modules/module-2-ai-comic/features/global-actions/lesson1-stage-snapshot"
import {
  previewModule2Lesson2SystemLook,
  type Module2Lesson2SystemLook,
} from "@/modules/module-2-ai-comic/features/global-actions/lesson2-system-preview"
import { LESSON2_GOALS, LESSON2_KEEP, LESSON2_VARY } from "@/modules/module-2-ai-comic/lessons/lesson-2/copy"

export const MODULE2_LESSON2_SNAPSHOT_LONG_EDGE = 1024
export const MODULE2_LESSON2_SNAPSHOT_JPEG_QUALITY = 0.85

const SAFE_PREVIEW_URL = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/

export interface Module2Lesson2SnapshotImage {
  dataUrl: string
  mime: "image/jpeg" | "image/png"
}

export type Module2Lesson2SnapshotMode = "student" | "teacher"

export interface Module2Lesson2SnapshotSession {
  flush: () => Promise<Module2Portfolio>
  readCurrent: () => Module2Portfolio | null
  readAsset: (assetId: string) => Promise<Module2StoredAsset | null>
  /** 测试可替换。默认用浏览器画布做长边 1024 的预览，不写回档案。 */
  encodePreview?: (blob: Blob) => Promise<Module2Lesson2SnapshotImage>
}

export type Module2Lesson2SnapshotResult =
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
const NOT_COMPLETE = "课时 2 还没有完成，不能下载阶段快照。"
const IMAGE_MISSING = "选定参考图读不到，不能生成快照。"
const IMAGE_UNREADABLE = "选定参考图无法打开，不能生成快照。"
const SAVE_FAILED = "保存还没有完成，这次快照已取消。"

/**
 * 教案三项目标与证据要点。
 * 系统初看另由纯函数给出；这一份不预填 √、×、分数或星级。
 */
const TEACHER_QUICK_CHECK = [
  {
    goal: LESSON2_GOALS[0],
    observe: "对照本页的角色特征和选定参考图。要有 3—5 个看得见的特征、该版本的实际提示词、一张打得开的参考图和选图理由。这些只说明材料在不在，不能单独证明特征写得合适。",
  },
  {
    goal: LESSON2_GOALS[1],
    observe: "对照本页的共同设定。确认勾选只说明看过汇总，而且汇总要和当前角色、配色、参考图、四句一致。不能根据勾选判断已经分清哪些要保持、哪些可以变。",
  },
  {
    goal: LESSON2_GOALS[2],
    observe: "对照本页的视觉词、色卡和理由。要有 2—3 个视觉词、3—5 个规范颜色和一句理由。颜色和视觉词是否适合这个故事，这里不判断。",
  },
] as const

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;")
}

function snapshotText(value: string): string {
  const trimmed = value.trim()
  return escapeHtml(trimmed || "未填写")
}

/** 只接受 JPEG 或 PNG 的 base64 data URL。SVG 和其他写法一律拒绝。 */
export function acceptModule2Lesson2PreviewDataUrl(value: string): "image/jpeg" | "image/png" | null {
  const match = SAFE_PREVIEW_URL.exec(value)
  if (!match) return null
  return match[1] === "jpeg" ? "image/jpeg" : "image/png"
}

/** 长边不超过 1024，小图不放大。不透明用 JPEG 0.85，透明用 PNG。 */
export function planModule2Lesson2SnapshotPreview(width: number, height: number, hasAlpha: boolean): RenderPlan {
  const size = computeScaledSize(width, height, MODULE2_LESSON2_SNAPSHOT_LONG_EDGE)
  if (hasAlpha) return { width: size.width, height: size.height, mime: "image/png", quality: undefined }
  return {
    width: size.width,
    height: size.height,
    mime: "image/jpeg",
    quality: MODULE2_LESSON2_SNAPSHOT_JPEG_QUALITY,
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ""
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
  }
  return btoa(binary)
}

/** 把选定主图压成预览。结果只返回给 HTML，不写档案，也不改资产库。 */
export async function encodeModule2Lesson2SnapshotPreview(blob: Blob): Promise<Module2Lesson2SnapshotImage> {
  const bitmap = await decodeImageBitmap(blob)
  try {
    if (bitmap.width < 1 || bitmap.height < 1) throw new Error("图片尺寸无效")
    const plan = planModule2Lesson2SnapshotPreview(bitmap.width, bitmap.height, hasTransparentPixels(bitmap))
    const rendered = await renderBitmap(bitmap, plan)
    const bytes = new Uint8Array(await rendered.arrayBuffer())
    if (bytes.byteLength === 0) throw new Error("预览是空的")
    const dataUrl = `data:${plan.mime};base64,${bytesToBase64(bytes)}`
    if (acceptModule2Lesson2PreviewDataUrl(dataUrl) !== plan.mime) throw new Error("预览格式不对")
    return { dataUrl, mime: plan.mime }
  } finally {
    bitmap.close()
  }
}

export function buildModule2Lesson2StageSnapshotFilename(
  mode: Module2Lesson2SnapshotMode,
  studentName: string,
  now = new Date(),
): string {
  const day = now.toISOString().slice(0, 10)
  const who = mode === "teacher" ? "教师演示" : safeModule2SnapshotFilenamePart(studentName)
  return `模块2_${who}_课时2_阶段快照_${day}.html`
}

/** 学生顶栏不放阶段快照。 */
export function shouldShowModule2Lesson2StudentTopBarSnapshot(): boolean {
  return false
}

/** 教师讲解模式只在课时 2 页面提供当前演示快照。 */
export function shouldShowModule2Lesson2TeacherSnapshot(pathname: string, isTeacherMode: boolean): boolean {
  return isTeacherMode && /\/module\/2\/lesson\/2(?:\/|$)/.test(pathname)
}

/**
 * 首页课卡：只有课时 2 显示。未完成时按钮不可点，并旁注「完成本课后可下载」。
 * 课时 1 仍由课时 1 的函数负责。课时 3—6 不提供。
 */
export function getModule2Lesson2CardSnapshotButton(
  lessonId: number,
  options: { available: boolean; completed: boolean },
): Module2LessonCardSnapshotButton {
  if (lessonId !== 2 || !options.available) return HIDDEN_CARD_SNAPSHOT
  if (!options.completed) {
    return { visible: true, enabled: false, hint: "完成本课后可下载" }
  }
  return { visible: true, enabled: true, hint: "" }
}

function sealPortfolio(portfolio: Module2Portfolio): string {
  return JSON.stringify({
    id: portfolio.id,
    revision: portfolio.revision,
    selected: portfolio.selectedVersions["character-reference"] ?? null,
    updatedAt: portfolio.updatedAt,
    student: portfolio.student,
    title: portfolio.sourceSnapshot?.storyTitle ?? null,
    teachingSample: portfolio.sourceSnapshot?.isTeachingSample ?? false,
    frames: {
      opening: portfolio.storyboard.frames.opening.sceneSentence,
      development: portfolio.storyboard.frames.development.sceneSentence,
      turn: portfolio.storyboard.frames.turn.sceneSentence,
      ending: portfolio.storyboard.frames.ending.sceneSentence,
    },
    lesson2: portfolio.lesson2,
    prompts: portfolio.imageVersions.map(version => [version.id, version.prompt, version.mainAssetId]),
  })
}

function selectedVersion(portfolio: Module2Portfolio) {
  const selectedId = portfolio.selectedVersions["character-reference"]
  if (!selectedId) return null
  return portfolio.imageVersions.find(version => version.id === selectedId) ?? null
}

function sameWork(left: Module2Portfolio | null, seal: string): left is Module2Portfolio {
  return left !== null && sealPortfolio(left) === seal
}

async function readSelectedPreview(
  portfolio: Module2Portfolio,
  session: Module2Lesson2SnapshotSession,
  seal: string,
): Promise<
  | { ok: true; preview: Module2Lesson2SnapshotImage | null; gap: "missing" | "unreadable" | null }
  | { ok: false; message: string }
> {
  const version = selectedVersion(portfolio)
  if (!version) return { ok: true, preview: null, gap: "missing" }
  const asset = await session.readAsset(version.mainAssetId)
  if (!sameWork(session.readCurrent(), seal)) return { ok: false, message: CANCELLED }
  if (!asset?.blob) return { ok: true, preview: null, gap: "missing" }
  try {
    const encode = session.encodePreview ?? encodeModule2Lesson2SnapshotPreview
    const preview = await encode(asset.blob)
    if (!sameWork(session.readCurrent(), seal)) return { ok: false, message: CANCELLED }
    if (acceptModule2Lesson2PreviewDataUrl(preview.dataUrl) !== preview.mime) {
      return { ok: true, preview: null, gap: "unreadable" }
    }
    return { ok: true, preview, gap: null }
  } catch {
    if (!sameWork(session.readCurrent(), seal)) return { ok: false, message: CANCELLED }
    return { ok: true, preview: null, gap: "unreadable" }
  }
}

function colorCard(color: Lesson2PaletteColor): string {
  const hex = canonicalizeModule2Hex(color.hex)
  const name = snapshotText(color.label)
  if (!hex) {
    return `<div class="info-card"><span class="label">颜色</span><span class="value">${snapshotText(color.hex)} ${name}（颜色值不规范，未着色）</span></div>`
  }
  return `<div class="info-card"><span class="label">颜色</span><span class="swatch" style="background:${hex}"></span><span class="value">${escapeHtml(hex)} ${name}</span></div>`
}

function checkLine(label: string, checked: boolean | null): string {
  const state = checked === null ? "未填写" : checked ? "已勾选" : "未勾选"
  return `<div class="info-card"><span class="label">${escapeHtml(label)}</span><span class="value">${state}</span></div>`
}

function imageSection(preview: Module2Lesson2SnapshotImage | null, exampleImage: boolean): string {
  if (!preview) {
    return `<section>
      <h2>选定参考图</h2>
      <p class="note">选定参考图还没有，或打不开。不能把它说成已经达标。</p>
    </section>`
  }
  const note = exampleImage
    ? "这是教师演示里当前的图片，标为示例。它不是学生画的角色参考图，也不表示已经达标。"
    : "这是选定主图的压缩预览，只放在这份快照里，不会写回学习档案。"
  const alt = exampleImage ? "教师演示示例图" : "选定角色参考图"
  return `<section>
      <h2>选定参考图</h2>
      <p class="note">${note}</p>
      ${exampleImage ? `<p class="value">示例</p>` : ""}
      <img class="preview" alt="${alt}" src="${preview.dataUrl}" />
    </section>`
}

function systemLookCell(look: Module2Lesson2SystemLook): string {
  return `<td class="system-look"><p class="level">${escapeHtml(look.level)}</p><p class="fact">${escapeHtml(look.fact)}</p></td>`
}

function teacherSection(portfolio: Module2Portfolio, referenceImageReadable: boolean): string {
  const preview = previewModule2Lesson2SystemLook(portfolio, { referenceImageReadable })
  const rows = [
    { item: TEACHER_QUICK_CHECK[0], look: preview.features },
    { item: TEACHER_QUICK_CHECK[1], look: preview.shared },
    { item: TEACHER_QUICK_CHECK[2], look: preview.expression },
  ].map(({ item, look }) => `<tr>
          <td>${escapeHtml(item.goal)}</td>
          <td>${escapeHtml(item.observe)}</td>
          ${systemLookCell(look)}
          <td class="teacher-record"><div class="handwrite"></div></td>
        </tr>`).join("\n        ")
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
  mode: Module2Lesson2SnapshotMode,
  preview: Module2Lesson2SnapshotImage | null,
  now: Date,
): string {
  const lesson2 = portfolio.lesson2
  const version = selectedVersion(portfolio)
  const review = lesson2?.referenceReview && version && lesson2.referenceReview.versionId === version.id
    ? lesson2.referenceReview
    : null
  const traits = (lesson2?.character.traits ?? []).map(trait => snapshotText(trait)).filter(text => text !== "未填写")
  const traitText = traits.length === 0 ? "未填写" : traits.join("、")
  const words = (lesson2?.appearance.words ?? []).map(word => word.trim()).filter(Boolean)
  const initial = lesson2?.initialVisualDirection
  const initialWords = (initial?.words ?? []).map(word => word.trim()).filter(Boolean)
  const frames = [
    ["起", portfolio.storyboard.frames.opening.sceneSentence],
    ["承", portfolio.storyboard.frames.development.sceneSentence],
    ["转", portfolio.storyboard.frames.turn.sceneSentence],
    ["合", portfolio.storyboard.frames.ending.sceneSentence],
  ].map(([label, sentence]) => `<div class="info-card"><span class="label">${label}</span><span class="value">${snapshotText(sentence)}</span></div>`).join("\n        ")
  const colors = lesson2?.appearance.palette ?? []
  const colorCards = colors.length === 0
    ? `<p class="value">未填写</p>`
    : `<div class="info-grid">${colors.map(colorCard).join("\n")}</div>`
  const shared = lesson2?.sharedConfirmation
  const sharedText = shared
    ? `已保存一次确认（${snapshotText(shared.confirmedAt)}）。确认只表示看过汇总，不是已经理解。`
    : "还没有确认。"
  const heroExtra = mode === "teacher"
    ? `<p class="banner">教师演示 · 未完成</p>
      <p>这是教师讲解时的当前材料，不是学生交的作业。空着的身份没有补造。未完成。</p>`
    : ""
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>模块二课时2阶段快照</title>
  <style>
    :root { color-scheme: light; --ink: #172033; --muted: #667085; --line: #d8e2f0; --primary: #2563eb; --soft: #eff6ff; --warm: #fff7ed; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans SC", sans-serif;
      line-height: 1.7;
      color: var(--ink);
      background:
        radial-gradient(circle at top left, rgba(37, 99, 235, 0.18), transparent 30%),
        linear-gradient(135deg, #f8fbff 0%, #f3f7ff 45%, #fff7ed 100%);
    }
    main { max-width: 980px; margin: 0 auto; padding: 36px 24px 48px; }
    h1, h2, p { margin-top: 0; }
    .hero {
      border: 1px solid rgba(37, 99, 235, 0.18);
      border-radius: 28px;
      padding: 28px;
      color: white;
      background: linear-gradient(135deg, #1d4ed8 0%, #2563eb 55%, #f97316 130%);
      box-shadow: 0 20px 50px rgba(37, 99, 235, 0.22);
    }
    .hero h1 { font-size: 30px; margin-bottom: 8px; letter-spacing: 0.04em; }
    .hero .muted { color: rgba(255, 255, 255, 0.78); }
    .banner {
      display: inline-block;
      margin: 0 0 12px;
      padding: 4px 12px;
      border: 2px solid #fff;
      border-radius: 999px;
      font-weight: 700;
      letter-spacing: 0.06em;
    }
    section {
      border: 1px solid var(--line);
      border-radius: 22px;
      padding: 20px;
      margin-top: 18px;
      background: rgba(255, 255, 255, 0.88);
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);
    }
    section h2 { font-size: 20px; margin-bottom: 12px; color: #1d4ed8; }
    .muted { color: var(--muted); }
    .info-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .info-card { border: 1px solid var(--line); border-radius: 16px; padding: 14px 16px; background: #ffffff; }
    .label { display: block; color: var(--muted); font-size: 13px; margin-bottom: 4px; }
    .value, .fact, td { overflow-wrap: anywhere; }
    .value { font-weight: 700; white-space: pre-wrap; }
    .level { font-weight: 700; margin: 0 0 4px; }
    .fact { margin: 0; font-weight: 400; }
    .note { border-left: 4px solid #f97316; padding: 10px 12px; border-radius: 12px; background: var(--warm); }
    .swatch { display: inline-block; width: 1.25rem; height: 1.25rem; border: 1px solid #d8e2f0; border-radius: 4px; vertical-align: middle; margin-right: 6px; }
    img.preview { display: block; max-width: 100%; height: auto; margin-top: 12px; border-radius: 16px; }
    table { border-collapse: separate; border-spacing: 0; width: 100%; margin-top: 10px; overflow: hidden; border: 1px solid var(--line); border-radius: 14px; font-size: 14px; background: white; }
    th, td { border-bottom: 1px solid var(--line); padding: 9px 10px; text-align: left; vertical-align: top; }
    tr:last-child td { border-bottom: 0; }
    th { background: #eef4ff; color: #1e3a8a; }
    .handwrite { min-height: 3.2em; border: 1px solid #e5e7eb; border-radius: 4px; background: #f9fafb; }
    footer { margin-top: 18px; }
    @media (max-width: 640px) {
      main { padding: 16px 12px 32px; }
      .info-grid { grid-template-columns: 1fr; }
      .hero h1 { font-size: 24px; }
    }
    @media print {
      body { background: white; }
      main { padding: 0; }
      section, .hero { box-shadow: none; }
    }
  </style>
</head>
<body>
  <main>
    <div class="hero">
      <h1>ClassQuest 模块二：AI 四格漫画</h1>
      <p class="muted">课时 2：让角色与风格稳定下来 · 阶段快照</p>
      ${heroExtra}
      <p>本文件只用于交作业，不能恢复学习进度。换设备继续学习请使用「保存学习包」。</p>
    </div>
    <section>
      <h2>身份</h2>
      <div class="info-grid">
        <div class="info-card"><span class="label">班级</span><span class="value">${snapshotText(portfolio.student.clazz)}</span></div>
        <div class="info-card"><span class="label">姓名</span><span class="value">${snapshotText(portfolio.student.studentName)}</span></div>
        <div class="info-card"><span class="label">班学号</span><span class="value">${snapshotText(portfolio.student.classSeatCode)}</span></div>
        <div class="info-card"><span class="label">生成时间</span><span class="value">${escapeHtml(now.toLocaleString("zh-CN"))}</span></div>
      </div>
    </section>
    <section>
      <h2>课题和小说题目</h2>
      <div class="info-grid">
        <div class="info-card"><span class="label">课题</span><span class="value">课时 2：让角色与风格稳定下来</span></div>
        <div class="info-card"><span class="label">小说题目</span><span class="value">${snapshotText(portfolio.sourceSnapshot?.storyTitle ?? "")}</span></div>
      </div>
    </section>
    <section>
      <h2>主要角色与特征</h2>
      <div class="info-grid">
        <div class="info-card"><span class="label">主要角色</span><span class="value">${snapshotText(lesson2?.character.label ?? "")}</span></div>
        <div class="info-card"><span class="label">外观特征</span><span class="value">${traitText}</span></div>
        <div class="info-card"><span class="label">配角说明</span><span class="value">${snapshotText(lesson2?.character.supportingNote ?? "")}</span></div>
      </div>
    </section>
    <section>
      <h2>本课视觉词和理由</h2>
      <div class="info-grid">
        <div class="info-card"><span class="label">视觉词</span><span class="value">${snapshotText(words.join("、"))}</span></div>
        <div class="info-card"><span class="label">理由</span><span class="value">${snapshotText(lesson2?.appearance.reason ?? "")}</span></div>
      </div>
      <details>
        <summary>课时 1 的初步视觉方向</summary>
        <p>这是进入课时 2 时复制的起点，只作对照。不必写和现在有什么不同。</p>
        <p class="value">视觉词：${snapshotText(initialWords.join("、"))}</p>
        <p class="value">理由：${snapshotText(initial?.reason ?? "")}</p>
      </details>
    </section>
    <section>
      <h2>色卡</h2>
      ${colorCards}
    </section>
    ${imageSection(preview, mode === "teacher" && preview !== null)}
    <section>
      <h2>实际提示词</h2>
      <p class="muted">这是选定版本保存下来的实际提示词，不是后来改过的草稿。</p>
      <p class="value">${snapshotText(version?.prompt ?? "")}</p>
    </section>
    <section>
      <h2>选图理由和三项自查</h2>
      <p class="value">${snapshotText(review?.choiceReason ?? "")}</p>
      <div class="info-grid">
        ${checkLine("关键特征看得清", review ? review.featuresVisible : null)}
        ${checkLine("与原作没有明显冲突", review ? review.noObviousConflict : null)}
        ${checkLine("后面的画面可以参考它", review ? review.reusableForLaterFrames : null)}
      </div>
    </section>
    <section>
      <h2>四句分镜</h2>
      <div class="info-grid">
        ${frames}
      </div>
    </section>
    <section>
      <h2>共同设定确认</h2>
      <p>后面四格要一起保持：${escapeHtml(LESSON2_KEEP.join("、"))}。</p>
      <p>可以变化：${escapeHtml(LESSON2_VARY.join("、"))}。</p>
      <p class="value">${sharedText}</p>
    </section>
    ${teacherSection(portfolio, preview !== null)}
    <footer>
      <p class="note">本页未经教师评阅，没有成绩，也不给出分数或星级。阶段快照不能恢复学习进度。</p>
    </footer>
  </main>
</body>
</html>`
}

/**
 * 学生版在未完成、图不可读或预览不是 JPEG/PNG 时返回 null，不拼出一张看起来完整的空图页。
 * 教师版始终返回页面；缺图时写明不能当成已经达标，不补造学生身份。
 */
export function buildModule2Lesson2StageSnapshotHtml(
  portfolio: Module2Portfolio,
  mode: Module2Lesson2SnapshotMode,
  preview: Module2Lesson2SnapshotImage | null,
  now = new Date(),
): string | null {
  const safePreview = preview && acceptModule2Lesson2PreviewDataUrl(preview.dataUrl) === preview.mime ? preview : null
  if (mode === "student") {
    if (!computeModule2Lesson2Gates(portfolio).completed) return null
    if (portfolio.sourceSnapshot?.isTeachingSample) return null
    if (!safePreview) return null
  }
  return buildBody(portfolio, mode, safePreview, now)
}

/** 先等保存队列，抓住同一份档案和所选图。中途换了作品就取消，不返回 HTML。 */
export async function prepareModule2Lesson2StageSnapshot(
  mode: Module2Lesson2SnapshotMode,
  session: Module2Lesson2SnapshotSession,
  now = new Date(),
): Promise<Module2Lesson2SnapshotResult> {
  let flushed: Module2Portfolio
  try {
    flushed = await session.flush()
  } catch {
    return { ok: false, message: SAVE_FAILED }
  }
  const seal = sealPortfolio(flushed)
  if (!sameWork(session.readCurrent(), seal)) return { ok: false, message: CANCELLED }
  if (mode === "student" && !computeModule2Lesson2Gates(flushed).completed) {
    return { ok: false, message: NOT_COMPLETE }
  }
  if (mode === "student" && flushed.sourceSnapshot?.isTeachingSample) {
    return { ok: false, message: NOT_COMPLETE }
  }
  const read = await readSelectedPreview(flushed, session, seal)
  if (!read.ok) return read
  if (!sameWork(session.readCurrent(), seal)) return { ok: false, message: CANCELLED }
  if (mode === "student" && !read.preview) {
    return { ok: false, message: read.gap === "unreadable" ? IMAGE_UNREADABLE : IMAGE_MISSING }
  }
  const html = buildModule2Lesson2StageSnapshotHtml(flushed, mode, read.preview, now)
  if (!html) return { ok: false, message: mode === "student" ? IMAGE_UNREADABLE : SAVE_FAILED }
  return {
    ok: true,
    html,
    filename: buildModule2Lesson2StageSnapshotFilename(mode, flushed.student.studentName, now),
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

/** 生成成功后才交给浏览器下载。失败时不下载，也不写学生库。 */
export async function downloadModule2Lesson2StageSnapshot(
  mode: Module2Lesson2SnapshotMode,
  session: Module2Lesson2SnapshotSession,
  now = new Date(),
): Promise<Module2Lesson2SnapshotResult> {
  const prepared = await prepareModule2Lesson2StageSnapshot(mode, session, now)
  if (!prepared.ok) return prepared
  triggerHtmlDownload(prepared.html, prepared.filename)
  return prepared
}
