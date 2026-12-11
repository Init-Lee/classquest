/**
 * 文件说明：模块 2 课时 4 阶段快照。
 * 职责：把当前档案里的身份、小说、本课生效设定、生效角色参考图、选定的起承转合、转合画面描述、实际提示词、真实附图来源、多版本对比和 Check 1 综合说明渲染成一份转义过的独立 HTML。五张图压成 data URL 嵌进这一页，断网也能看。课时 5 的入场基线仍有效时，四格用当时的初版投影来呈现，不把这份投影写回根上的 selectedVersions，课时 5 换过的图不会让 Check 1 快照跟着跑。评价表的「系统初看」只展示纯函数返回的档位和事实说明；教师记录留空。学生版只在课时 4 真实完成且五张图都能解码时生成。教师演示可以展示缺项，页首标明教师演示、未计入学生成绩，身份栏留空。快照只用于交作业，不能恢复学习进度，也不写回学生档案或资产库。
 * 更新触发：课时 4 快照字段、离线预览尺寸、系统初看的展示方式、转义或颜色规则、文件名、课卡或教师课时页入口变化时，需要同步更新本文件与回归测试。档位规则本身改 lesson4-system-preview.ts。
 */

import { computeScaledSize, type RenderPlan } from "@/modules/module-2-ai-comic/features/assets/image-plan"
import { decodeImageBitmap, hasTransparentPixels, renderBitmap } from "@/modules/module-2-ai-comic/features/assets/image-canvas"
import { canonicalizeModule2Hex } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { getModule2Lesson3EffectiveNarrative } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  computeModule2Lesson4Gates,
  countModule2Lesson4ReadablePanelVersions,
  getModule2Lesson4EffectiveReferenceVersion,
  getModule2Lesson4EffectiveSentences,
  getModule2Lesson4EffectiveSettings,
  getModule2Lesson4NarrativeModification,
  isLesson4ChoiceReviewValid,
  isModule2Lesson4ReferenceModified,
  isModule2Lesson4SettingsModified,
  lesson4ChoiceReviewRequired,
  verifyModule2Lesson4VersionPrompt,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import type {
  ImageVersion,
  Lesson2PaletteColor,
  Lesson4PanelSlot,
  Lesson4SourceRole,
  Module2Portfolio,
  Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { safeModule2SnapshotFilenamePart } from "@/modules/module-2-ai-comic/features/global-actions/lesson1-stage-snapshot"
import { projectPortfolioAtLesson4Baseline } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-projection"
import {
  previewModule2Lesson4SystemLook,
  type Module2Lesson4SystemLook,
} from "@/modules/module-2-ai-comic/features/global-actions/lesson4-system-preview"
import { LESSON4_GOALS } from "@/modules/module-2-ai-comic/lessons/lesson-4/copy"

export const MODULE2_LESSON4_SNAPSHOT_LONG_EDGE = 1024
export const MODULE2_LESSON4_SNAPSHOT_JPEG_QUALITY = 0.85

const SAFE_PREVIEW_URL = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/
const PRODUCTION_PROMPT_MISSING = "制作提示词未留存"

export interface Module2Lesson4SnapshotImage {
  dataUrl: string
  mime: "image/jpeg" | "image/png"
}

export type Module2Lesson4SnapshotMode = "student" | "teacher"

export interface Module2Lesson4SnapshotFrames {
  reference: Module2Lesson4SnapshotImage | null
  opening: Module2Lesson4SnapshotImage | null
  development: Module2Lesson4SnapshotImage | null
  turn: Module2Lesson4SnapshotImage | null
  ending: Module2Lesson4SnapshotImage | null
}

export interface Module2Lesson4SnapshotSession {
  flush: () => Promise<Module2Portfolio>
  readCurrent: () => Module2Portfolio | null
  readAsset: (assetId: string) => Promise<Module2StoredAsset | null>
  /** 测试可替换。默认用浏览器画布做长边 1024 的预览，不写回档案。 */
  encodePreview?: (blob: Blob) => Promise<Module2Lesson4SnapshotImage>
}

export type Module2Lesson4SnapshotResult =
  | { ok: true; html: string; filename: string }
  | { ok: false; message: string }

export interface Module2LessonCardSnapshotButton {
  visible: boolean
  enabled: boolean
  hint: string
}

type FourSlot = "opening" | "development" | "turn" | "ending"

const HIDDEN_CARD_SNAPSHOT: Module2LessonCardSnapshotButton = {
  visible: false,
  enabled: false,
  hint: "",
}

const CANCELLED = "作品已经换过，这次快照已取消。"
const NOT_COMPLETE = "课时 4 还没有完成，不能下载阶段快照。"
const SAVE_FAILED = "保存还没有完成，这次快照已取消。"
const REF_MISSING = "生效角色参考图读不到，不能生成快照。"
const REF_UNREADABLE = "生效角色参考图无法打开，不能生成快照。"
const OPEN_MISSING = "选定的第 1 格起读不到，不能生成快照。"
const OPEN_UNREADABLE = "选定的第 1 格起无法打开，不能生成快照。"
const DEV_MISSING = "选定的第 2 格承读不到，不能生成快照。"
const DEV_UNREADABLE = "选定的第 2 格承无法打开，不能生成快照。"
const TURN_MISSING = "选定的第 3 格转读不到，不能生成快照。"
const TURN_UNREADABLE = "选定的第 3 格转无法打开，不能生成快照。"
const END_MISSING = "选定的第 4 格合读不到，不能生成快照。"
const END_UNREADABLE = "选定的第 4 格合无法打开，不能生成快照。"

const PANEL_TITLE: Record<FourSlot, string> = {
  opening: "第 1 格 · 起",
  development: "第 2 格 · 承",
  turn: "第 3 格 · 转",
  ending: "第 4 格 · 合",
}

const SOURCE_LABEL: Record<Lesson4SourceRole, string> = {
  "character-reference": "角色参考图",
  opening: "第 1 格起",
  development: "第 2 格承",
  turn: "第 3 格转",
}

type PreviewGap = "missing" | "unreadable" | null

/**
 * 教案三项目标与证据要点。
 * 系统初看另由纯函数给出；这一份不预填 √、×、分数或星级。
 */
const TEACHER_QUICK_CHECK = [
  {
    goal: LESSON4_GOALS[0],
    observe: "对照本页“转”“合”两段画面描述。两段都要写了，并且和各自已确认的描述一致。这里只说明材料在不在，不判断描述写得好不好。",
  },
  {
    goal: LESSON4_GOALS[1],
    observe: "对照本页的角色参考图、四格选图、转合实际提示词、附图情况和多版本记录。图要打得开，提示词核对和选图复核要对上当前选定；同一格可读版本不少于 2 时要有对比结论。这些只说明记录在不在。",
  },
  {
    goal: LESSON4_GOALS[2],
    observe: "对照本页的 Check 1 综合说明。空着就是还没写。写了字也只说明有一段话，不能据此判断已经说清转折、结局和还要处理的地方。",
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
export function acceptModule2Lesson4PreviewDataUrl(value: string): "image/jpeg" | "image/png" | null {
  const match = SAFE_PREVIEW_URL.exec(value)
  if (!match) return null
  return match[1] === "jpeg" ? "image/jpeg" : "image/png"
}

/** 长边不超过 1024，小图不放大。不透明用 JPEG 0.85，透明用 PNG。 */
export function planModule2Lesson4SnapshotPreview(width: number, height: number, hasAlpha: boolean): RenderPlan {
  const size = computeScaledSize(width, height, MODULE2_LESSON4_SNAPSHOT_LONG_EDGE)
  if (hasAlpha) return { width: size.width, height: size.height, mime: "image/png", quality: undefined }
  return {
    width: size.width,
    height: size.height,
    mime: "image/jpeg",
    quality: MODULE2_LESSON4_SNAPSHOT_JPEG_QUALITY,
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

/** 把一张主图压成预览。结果只返回给 HTML，不写档案，也不改资产库。 */
export async function encodeModule2Lesson4SnapshotPreview(blob: Blob): Promise<Module2Lesson4SnapshotImage> {
  const bitmap = await decodeImageBitmap(blob)
  try {
    if (bitmap.width < 1 || bitmap.height < 1) throw new Error("图片尺寸无效")
    const plan = planModule2Lesson4SnapshotPreview(bitmap.width, bitmap.height, hasTransparentPixels(bitmap))
    const rendered = await renderBitmap(bitmap, plan)
    const bytes = new Uint8Array(await rendered.arrayBuffer())
    if (bytes.byteLength === 0) throw new Error("预览是空的")
    const dataUrl = `data:${plan.mime};base64,${bytesToBase64(bytes)}`
    if (acceptModule2Lesson4PreviewDataUrl(dataUrl) !== plan.mime) throw new Error("预览格式不对")
    return { dataUrl, mime: plan.mime }
  } finally {
    bitmap.close()
  }
}

export function buildModule2Lesson4StageSnapshotFilename(
  mode: Module2Lesson4SnapshotMode,
  studentName: string,
  now = new Date(),
): string {
  const day = now.toISOString().slice(0, 10)
  if (mode === "teacher") return `ClassQuest-模块2课时4教师演示快照-${day}.html`
  return `ClassQuest-模块2课时4阶段快照-${safeModule2SnapshotFilenamePart(studentName)}-${day}.html`
}

/** 学生顶栏不放阶段快照。继续学习仍用「保存学习包」。 */
export function shouldShowModule2Lesson4StudentTopBarSnapshot(): boolean {
  return false
}

/** 教师讲解模式只在课时 4 页面提供当前演示快照。 */
export function shouldShowModule2Lesson4TeacherSnapshot(pathname: string, isTeacherMode: boolean): boolean {
  return isTeacherMode && /\/module\/2\/lesson\/4(?:\/|$)/.test(pathname)
}

/**
 * 首页课卡：只有课时 4 显示，并且只在课时 4 完成后出现。
 * 课时 1—3 仍由各自的函数负责。
 */
export function getModule2Lesson4CardSnapshotButton(
  lessonId: number,
  options: { available: boolean; completed: boolean },
): Module2LessonCardSnapshotButton {
  if (lessonId !== 4 || !options.available || !options.completed) return HIDDEN_CARD_SNAPSHOT
  return { visible: true, enabled: true, hint: "" }
}

function sealPortfolio(portfolio: Module2Portfolio): string {
  return JSON.stringify({
    id: portfolio.id,
    revision: portfolio.revision,
    updatedAt: portfolio.updatedAt,
    student: portfolio.student,
    title: portfolio.sourceSnapshot?.storyTitle ?? null,
    teachingSample: portfolio.sourceSnapshot?.isTeachingSample ?? false,
    selected: {
      reference: portfolio.lesson4?.workingReferenceVersionId ?? portfolio.selectedVersions["character-reference"] ?? null,
      opening: portfolio.selectedVersions.opening ?? null,
      development: portfolio.selectedVersions.development ?? null,
      turn: portfolio.selectedVersions.turn ?? null,
      ending: portfolio.selectedVersions.ending ?? null,
    },
    lesson4: portfolio.lesson4,
    prompts: portfolio.imageVersions.map(version => [
      version.id,
      version.slot,
      version.prompt,
      version.mainAssetId,
      version.promptConfirmedAt,
      version.referenceAssetIds,
      version.note,
      version.lesson4Context,
    ]),
  })
}

function sameWork(left: Module2Portfolio | null, seal: string): left is Module2Portfolio {
  return left !== null && sealPortfolio(left) === seal
}

function selectedPanelVersion(portfolio: Module2Portfolio, slot: FourSlot): ImageVersion | null {
  const selectedId = portfolio.selectedVersions[slot]
  if (!selectedId) return null
  return portfolio.imageVersions.find(item => item.id === selectedId && item.slot === slot) ?? null
}

function indexedSlotVersions(portfolio: Module2Portfolio, slot: Lesson4PanelSlot): Array<{ version: ImageVersion; number: number }> {
  const sourceId = portfolio.sourceSnapshot?.id
  return portfolio.imageVersions
    .filter(version => version.slot === slot && Boolean(sourceId) && version.sourceSnapshotId === sourceId)
    .map((version, index) => ({ version, number: index + 1 }))
}

function lesson4ActuallyComplete(portfolio: Module2Portfolio): boolean {
  return computeModule2Lesson4Gates(portfolio).completed
}

function sanitizePreview(preview: Module2Lesson4SnapshotImage | null): Module2Lesson4SnapshotImage | null {
  if (!preview) return null
  return acceptModule2Lesson4PreviewDataUrl(preview.dataUrl) === preview.mime ? preview : null
}

async function readOnePreview(
  assetId: string | null,
  session: Module2Lesson4SnapshotSession,
  seal: string,
): Promise<
  | { ok: true; preview: Module2Lesson4SnapshotImage | null; gap: PreviewGap }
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

function studentGapMessage(gap: PreviewGap, missing: string, unreadable: string): string | null {
  if (gap === "missing") return missing
  if (gap === "unreadable") return unreadable
  return null
}

function colorCard(color: Lesson2PaletteColor): string {
  const hex = canonicalizeModule2Hex(color.hex)
  const name = snapshotText(color.label)
  if (!hex) {
    return `<div class="info-card"><span class="label">颜色</span><span class="value">${snapshotText(color.hex)} ${name}（颜色值不规范，未着色）</span></div>`
  }
  return `<div class="info-card"><span class="label">颜色</span><span class="swatch" style="background:${hex}"></span><span class="value">${escapeHtml(hex)} ${name}</span></div>`
}

function imageTag(preview: Module2Lesson4SnapshotImage | null, alt: string): string {
  if (!preview) return `<p class="note">未选图。</p>`
  return `<img class="preview" alt="${escapeHtml(alt)}" src="${preview.dataUrl}" />`
}

/**
 * 转、合的真实附图来源。
 * 学生上传以 lesson4Context.attachedSources 为准。
 * 教师预置图没有课时 4 上下文时，用档案里已经写下的制作备注，不另造「附图未完整留存」。
 */
function attachmentText(portfolio: Module2Portfolio, version: ImageVersion): string {
  const context = version.lesson4Context
  if (context && context.slot === version.slot) {
    if (context.attachedSources.length === 0) return "本次未附参考图"
    const names = context.attachedSources.map(item => SOURCE_LABEL[item.role] ?? item.role)
    return `实际附图：${names.join("、")}`
  }
  const reviewNote = portfolio.lesson4?.versionPromptReviews[version.id]?.note.trim() ?? ""
  const versionNote = version.note.trim()
  const retained = [reviewNote, versionNote].filter(Boolean)
  if (retained.length > 0) return retained.join("。")
  if (version.referenceAssetIds.length === 0) {
    return version.recordOrigin === "lesson4-upload" ? "本次未附参考图" : "旧版本·附图情况未知"
  }
  return `已附参考图 ${version.referenceAssetIds.length} 张`
}

function promptBlock(version: ImageVersion | null, portfolio: Module2Portfolio): string {
  if (!version) return `<p class="value">未填写</p>`
  const lesson4 = portfolio.lesson4
  if (lesson4 && (version.slot === "turn" || version.slot === "ending")) {
    const check = verifyModule2Lesson4VersionPrompt(version, lesson4)
    if (check.verified && check.kind !== "lesson4-upload") {
      const kindLabel = check.kind === "supplemented" ? "外部记录补录" : "确认原提示词"
      return `<p class="note">当前补核对 · ${kindLabel}（${escapeHtml(check.reviewedAt)}）。这是现在补核对的时间，不是这张图当初的生成时间。</p>
      <p class="value">${escapeHtml(check.actualPrompt)}</p>`
    }
    if (check.verified && check.kind === "lesson4-upload") {
      return `<p class="muted">上传时已核对（${escapeHtml(check.confirmedAt)}）。</p>
      <p class="value">${escapeHtml(check.actualPrompt)}</p>`
    }
  }
  if (version.prompt.trim() === "") return `<p class="value">${PRODUCTION_PROMPT_MISSING}</p>`
  return `<p class="value">${escapeHtml(version.prompt)}</p>`
}

function sceneSentence(portfolio: Module2Portfolio, slot: FourSlot): string {
  if (slot === "opening" || slot === "development") {
    return getModule2Lesson3EffectiveNarrative(portfolio)[slot]
  }
  return getModule2Lesson4EffectiveSentences(portfolio)[slot]
}

function sceneDescription(portfolio: Module2Portfolio, slot: FourSlot): string {
  if (slot === "opening" || slot === "development") {
    return portfolio.lesson3?.panels[slot].sceneDescription ?? ""
  }
  return portfolio.lesson4?.panels[slot].sceneDescription ?? ""
}

function panelCard(
  portfolio: Module2Portfolio,
  slot: FourSlot,
  preview: Module2Lesson4SnapshotImage | null,
): string {
  const label = PANEL_TITLE[slot]
  const version = selectedPanelVersion(portfolio, slot)
  const later = slot === "turn" || slot === "ending"
  const attachment = later
    ? (version ? attachmentText(portfolio, version) : "未选图")
    : ""
  return `<article class="panel-card">
      <h2>${label}</h2>
      ${imageTag(preview, label)}
      <div class="info-card"><span class="label">分镜句</span><span class="value">${snapshotText(sceneSentence(portfolio, slot))}</span></div>
      <div class="info-card"><span class="label">画面描述</span><span class="value">${snapshotText(sceneDescription(portfolio, slot))}</span></div>
      ${later ? `<div class="info-card"><span class="label">实际提示词</span>${promptBlock(version, portfolio)}</div>
      <div class="info-card"><span class="label">实际附图情况</span><span class="value">${escapeHtml(attachment)}</span></div>` : ""}
    </article>`
}

function versionChoiceCard(portfolio: Module2Portfolio, slot: Lesson4PanelSlot): string {
  const label = slot === "turn" ? "第 3 格转" : "第 4 格合"
  const readableCount = countModule2Lesson4ReadablePanelVersions(portfolio, slot)
  if (!lesson4ChoiceReviewRequired(portfolio, slot)) {
    const detail = readableCount <= 1
      ? `这一格只有 ${readableCount} 版，免对比。`
      : "免对比。"
    return `<div class="info-card"><span class="label">${label}</span><span class="value">${detail}</span></div>`
  }
  const review = portfolio.lesson4?.check1.versionChoiceReviews[slot] ?? null
  if (!review || !isLesson4ChoiceReviewValid(portfolio, slot, review)) {
    return `<div class="info-card"><span class="label">${label}</span><span class="value">这一格有 ${readableCount} 个可读版本，对比记录还不完整。</span></div>`
  }
  const indexed = indexedSlotVersions(portfolio, slot)
  const selectedNo = indexed.find(item => item.version.id === review.selectedVersionId)?.number
  const compareNo = indexed.find(item => item.version.id === review.comparisonVersionId)?.number
  return `<div class="info-card">
      <span class="label">${label}</span>
      <span class="value">对比版本 v${compareNo ?? "?"}，选定版本 v${selectedNo ?? "?"}</span>
      <p class="value">调整说明：${snapshotText(review.adjustmentSummary)}</p>
      <p class="value">选择理由：${snapshotText(review.choiceReason)}</p>
    </div>`
}

function systemLookCell(look: Module2Lesson4SystemLook): string {
  return `<td class="system-look"><p class="level">${escapeHtml(look.level)}</p><p class="fact">${escapeHtml(look.fact)}</p></td>`
}

function teacherSection(portfolio: Module2Portfolio, frames: Module2Lesson4SnapshotFrames): string {
  const preview = previewModule2Lesson4SystemLook(portfolio, {
    referenceImageReadable: frames.reference !== null,
    openingImageReadable: frames.opening !== null,
    developmentImageReadable: frames.development !== null,
    turnImageReadable: frames.turn !== null,
    endingImageReadable: frames.ending !== null,
  })
  const rows = [
    { item: TEACHER_QUICK_CHECK[0], look: preview.descriptions },
    { item: TEACHER_QUICK_CHECK[1], look: preview.practice },
    { item: TEACHER_QUICK_CHECK[2], look: preview.check1 },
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

function settingsSection(portfolio: Module2Portfolio): string {
  const settings = getModule2Lesson4EffectiveSettings(portfolio)
  const tweaked = getModule2Lesson4NarrativeModification(portfolio).modified
    || isModule2Lesson4SettingsModified(portfolio)
    || isModule2Lesson4ReferenceModified(portfolio)
  const traits = (settings?.traits ?? []).map(item => item.trim()).filter(Boolean)
  const words = (settings?.visualWords ?? []).map(item => item.trim()).filter(Boolean)
  const colors = settings?.palette ?? []
  const colorCards = colors.length === 0
    ? `<p class="value">未填写</p>`
    : `<div class="info-grid">${colors.map(colorCard).join("\n")}</div>`
  return `<section>
      <h2>本课生效设定</h2>
      ${tweaked ? `<p class="note">本课已微调</p>` : ""}
      <div class="info-grid">
        <div class="info-card"><span class="label">主要角色</span><span class="value">${snapshotText(settings?.characterLabel ?? "")}</span></div>
        <div class="info-card"><span class="label">外观特征</span><span class="value">${snapshotText(traits.join("、"))}</span></div>
        <div class="info-card"><span class="label">视觉词</span><span class="value">${snapshotText(words.join("、"))}</span></div>
        <div class="info-card"><span class="label">配角说明</span><span class="value">${snapshotText(settings?.supportingNote ?? "")}</span></div>
      </div>
      ${colorCards}
    </section>`
}

function buildBody(
  portfolio: Module2Portfolio,
  mode: Module2Lesson4SnapshotMode,
  frames: Module2Lesson4SnapshotFrames,
  now: Date,
): string {
  const reference = getModule2Lesson4EffectiveReferenceVersion(portfolio)
  const identity = (value: string) => mode === "teacher" ? "" : snapshotText(value)
  const heroExtra = mode === "teacher"
    ? `<p class="banner">教师演示 · 未计入学生成绩</p>
      <p>这是教师讲解时的当前材料，不是学生交的作业。身份栏留空，没有补造姓名或学号。未载入的图写明未选图。</p>`
    : ""
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>模块二 · 课时 4 阶段快照：画出转和合</title>
  <style>
    :root { color-scheme: light; --ink: #172033; --muted: #667085; --line: #d8e2f0; --soft: #eff6ff; --warm: #fff7ed; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans SC", sans-serif;
      line-height: 1.7;
      color: var(--ink);
      background: #f8fbff;
    }
    main { max-width: 980px; margin: 0 auto; padding: 36px 24px 48px; }
    h1, h2, p { margin-top: 0; }
    .hero {
      border: 1px solid #bfdbfe;
      border-radius: 28px;
      padding: 28px;
      color: #ffffff;
      background: #1d4ed8;
      break-inside: avoid;
    }
    .hero h1 { font-size: 30px; margin-bottom: 8px; }
    .hero .muted { color: #dbeafe; }
    .banner {
      display: inline-block;
      margin: 0 0 12px;
      padding: 4px 12px;
      border: 2px solid #ffffff;
      border-radius: 999px;
      font-weight: 700;
    }
    section, .panel-card {
      border: 1px solid var(--line);
      border-radius: 22px;
      padding: 20px;
      background: #ffffff;
      break-inside: avoid;
    }
    section { margin-top: 18px; }
    section h2, .panel-card h2 { font-size: 20px; margin-bottom: 12px; color: #1d4ed8; }
    .muted { color: var(--muted); }
    .quad, .info-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .info-card { border: 1px solid var(--line); border-radius: 16px; padding: 14px 16px; margin-top: 12px; background: #ffffff; break-inside: avoid; }
    .label { display: block; color: var(--muted); font-size: 13px; margin-bottom: 4px; }
    .value, .fact, td { overflow-wrap: anywhere; }
    .value { font-weight: 700; white-space: pre-wrap; }
    .level { font-weight: 700; margin: 0 0 4px; }
    .fact { margin: 0; font-weight: 400; }
    .note { border-left: 4px solid #f97316; padding: 10px 12px; border-radius: 12px; background: #fff7ed; }
    .swatch { display: inline-block; width: 1.25rem; height: 1.25rem; border: 1px solid #d8e2f0; border-radius: 4px; vertical-align: middle; margin-right: 6px; }
    img.preview { display: block; width: 100%; max-height: 420px; height: auto; object-fit: contain; margin-top: 12px; background: #f8fafc; }
    table { border-collapse: separate; border-spacing: 0; width: 100%; margin-top: 10px; border: 1px solid var(--line); border-radius: 14px; font-size: 14px; background: #ffffff; }
    th, td { border-bottom: 1px solid var(--line); padding: 9px 10px; text-align: left; vertical-align: top; }
    tr:last-child td { border-bottom: 0; }
    th { background: #eef4ff; color: #1e3a8a; }
    .handwrite { min-height: 3.2em; border: 1px solid #e5e7eb; border-radius: 4px; background: #f9fafb; }
    footer { margin-top: 18px; }
    @media (max-width: 640px) {
      main { padding: 16px 12px 32px; }
      .info-grid, .quad { grid-template-columns: 1fr; }
      .hero h1 { font-size: 24px; }
    }
    @media print {
      body { background: #ffffff; }
      main { padding: 0; }
      section, .panel-card, .hero, .info-card { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <main>
    <div class="hero">
      <h1>模块二 · 课时 4 阶段快照：画出转和合</h1>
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
    ${settingsSection(portfolio)}
    <section>
      <h2>生效角色参考图</h2>
      ${imageTag(frames.reference, "生效角色参考图")}
      <div class="info-card"><span class="label">参考图提示词</span>${promptBlock(reference, portfolio)}</div>
    </section>
    <section>
      <h2>四格并排</h2>
      <div class="quad">
        ${panelCard(portfolio, "opening", frames.opening)}
        ${panelCard(portfolio, "development", frames.development)}
        ${panelCard(portfolio, "turn", frames.turn)}
        ${panelCard(portfolio, "ending", frames.ending)}
      </div>
    </section>
    <section>
      <h2>多版本对比记录</h2>
      <p class="note">当前快照下，同一格可读版本不少于 2 才写对比；只有 1 版就写免对比。</p>
      <div class="info-grid">
        ${versionChoiceCard(portfolio, "turn")}
        ${versionChoiceCard(portfolio, "ending")}
      </div>
    </section>
    <section>
      <h2>Check 1 综合说明</h2>
      <p class="value">${snapshotText(portfolio.lesson4?.check1.text ?? "")}</p>
    </section>
    ${teacherSection(portfolio, frames)}
    <footer>
      <p class="note">阶段快照不能恢复学习进度。交作业用这一页，换设备继续学习请用 .cqpack 学习包。本页未经教师评阅，没有成绩，也不给出分数或星级。</p>
    </footer>
  </main>
</body>
</html>`
}

/**
 * 学生版在未完成或五张图任一不可用时返回 null，不拼出残缺页。
 * 教师版始终返回页面；缺图写明未选图，不补造学生身份。
 */
export function buildModule2Lesson4StageSnapshotHtml(
  portfolio: Module2Portfolio,
  mode: Module2Lesson4SnapshotMode,
  frames: Module2Lesson4SnapshotFrames,
  now = new Date(),
): string | null {
  // 只改本次渲染用的局部变量。投影不写回调用方档案根上的 selectedVersions。
  portfolio = projectPortfolioAtLesson4Baseline(portfolio)
  const safe: Module2Lesson4SnapshotFrames = {
    reference: sanitizePreview(frames.reference),
    opening: sanitizePreview(frames.opening),
    development: sanitizePreview(frames.development),
    turn: sanitizePreview(frames.turn),
    ending: sanitizePreview(frames.ending),
  }
  if (mode === "student") {
    if (!lesson4ActuallyComplete(portfolio)) return null
    if (!safe.reference || !safe.opening || !safe.development || !safe.turn || !safe.ending) return null
  }
  return buildBody(portfolio, mode, safe, now)
}

/** 先等保存队列，抓住同一份档案和五张图。中途换了作品就取消，不返回 HTML。 */
export async function prepareModule2Lesson4StageSnapshot(
  mode: Module2Lesson4SnapshotMode,
  session: Module2Lesson4SnapshotSession,
  now = new Date(),
): Promise<Module2Lesson4SnapshotResult> {
  let flushed: Module2Portfolio
  try {
    flushed = await session.flush()
  } catch {
    return { ok: false, message: SAVE_FAILED }
  }
  const seal = sealPortfolio(flushed)
  if (!sameWork(session.readCurrent(), seal)) return { ok: false, message: CANCELLED }
  if (mode === "student" && !lesson4ActuallyComplete(flushed)) {
    return { ok: false, message: NOT_COMPLETE }
  }
  const view = projectPortfolioAtLesson4Baseline(flushed)
  const referenceId = getModule2Lesson4EffectiveReferenceVersion(view)?.mainAssetId ?? null
  const referenceRead = await readOnePreview(referenceId, session, seal)
  if (!referenceRead.ok) return referenceRead
  const openingRead = await readOnePreview(selectedPanelVersion(view, "opening")?.mainAssetId ?? null, session, seal)
  if (!openingRead.ok) return openingRead
  const developmentRead = await readOnePreview(selectedPanelVersion(view, "development")?.mainAssetId ?? null, session, seal)
  if (!developmentRead.ok) return developmentRead
  const turnRead = await readOnePreview(selectedPanelVersion(view, "turn")?.mainAssetId ?? null, session, seal)
  if (!turnRead.ok) return turnRead
  const endingRead = await readOnePreview(selectedPanelVersion(view, "ending")?.mainAssetId ?? null, session, seal)
  if (!endingRead.ok) return endingRead
  if (!sameWork(session.readCurrent(), seal)) return { ok: false, message: CANCELLED }
  if (mode === "student") {
    const blocked = studentGapMessage(referenceRead.gap, REF_MISSING, REF_UNREADABLE)
      ?? studentGapMessage(openingRead.gap, OPEN_MISSING, OPEN_UNREADABLE)
      ?? studentGapMessage(developmentRead.gap, DEV_MISSING, DEV_UNREADABLE)
      ?? studentGapMessage(turnRead.gap, TURN_MISSING, TURN_UNREADABLE)
      ?? studentGapMessage(endingRead.gap, END_MISSING, END_UNREADABLE)
    if (blocked) return { ok: false, message: blocked }
  }
  const html = buildModule2Lesson4StageSnapshotHtml(flushed, mode, {
    reference: referenceRead.preview,
    opening: openingRead.preview,
    development: developmentRead.preview,
    turn: turnRead.preview,
    ending: endingRead.preview,
  }, now)
  if (!html) return { ok: false, message: mode === "student" ? TURN_UNREADABLE : SAVE_FAILED }
  return {
    ok: true,
    html,
    filename: buildModule2Lesson4StageSnapshotFilename(mode, flushed.student.studentName, now),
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
export async function downloadModule2Lesson4StageSnapshot(
  mode: Module2Lesson4SnapshotMode,
  session: Module2Lesson4SnapshotSession,
  now = new Date(),
): Promise<Module2Lesson4SnapshotResult> {
  const prepared = await prepareModule2Lesson4StageSnapshot(mode, session, now)
  if (!prepared.ok) return prepared
  triggerHtmlDownload(prepared.html, prepared.filename)
  return prepared
}
