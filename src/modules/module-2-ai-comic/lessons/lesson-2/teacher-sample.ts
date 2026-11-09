/**
 * 文件说明：课时 2 教师讲解样例的读取。
 * 职责：读取现有《关灯这件事》静态样例，交给领域函数写入教师内存。读到正文后，补上小说里能看出的角色、场景色卡，用现有组装函数生成提示词，并确认角色和配色。另把一张已有的课时 1 故事画面读成内存图片，挂成已保存且已选用的角色参考图版本；实际提示词用刚组装的 promptDraft。挂上这张图之后，只在这份教师内存里写上三项自查和一句选图理由，让第 4 小步打开就能看到。不写学生仓库，不把本课标成完成。读不到或正文不完整时失败，不编造小说、分镜、视觉词或外貌。
 * 更新触发：讲解样例使用的清单字段、讲解示例的角色色卡提示词、确认范围、讲解用的故事画面、选图自查，或失败时给老师看的短句变化时，需要同步更新本文件。
 */

import {
  applyModule2Lesson2TeachingDemo,
  confirmModule2Lesson2Appearance,
  confirmModule2Lesson2Character,
  confirmModule2Lesson2ReferenceReview,
  markModule2Lesson2PalettePromptCopied,
  selectModule2Lesson2ReferenceVersion,
  setModule2Lesson2CharacterLabel,
  setModule2Lesson2CharacterTraits,
  setModule2Lesson2Palette,
  setModule2Lesson2PromptDraft,
  setModule2Lesson2SupportingNote,
  setModule2Lesson2VisualReason,
  type Module2Lesson2UpdateResult,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import { computeModule2Lesson2Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import { addModule2ImageVersion, buildModule2Lesson2ImageVersion, captureModule2Lesson2UploadContext } from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import { createModule2Id, type AssetId, type Module2Portfolio, type Module2StoredAsset, MODULE2_FOUR_PARTS, type FourPart, type Lesson2PaletteColor } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { readImageHeader, sniffImageMime } from "@/modules/module-2-ai-comic/features/assets/image-sniff"
import { sha256Hex } from "@/modules/module-2-ai-comic/features/assets/sha256"
import { guanDengAssetUrl, loadGuanDengSample } from "@/modules/module-2-ai-comic/lessons/lesson-1/sample/load-guan-deng-sample"
import { buildModule2Lesson2PromptDraft } from "@/modules/module-2-ai-comic/lessons/lesson-2/prompt-draft"

const INCOMPLETE = "讲解样例没有读全，不能补写正文。表单先空着。"

/**
 * 白天楼门口，主人公站着，脸和全身都看得清。
 * 第三格是夜里蹲下，脸在阴影里，不用。风格图和修改对照也不用。
 */
export const GUAN_DENG_TEACHING_REFERENCE_FILE = "comic-panel-02.png"

/** 只出现在这张讲解图旁边。不是提示词，也不写进学生作品说明。 */
export const GUAN_DENG_TEACHING_REFERENCE_NOTE =
  "讲解示例，用的是课时 1 的故事画面，用来演示上传之后的样子，不是学生画的角色参考图。"

/**
 * 只写这张白天楼门口画面能对上小说的地方：人站得清，和下楼、自行车的场面不冲突，后面四格可以按这个人来认。
 * 不写头发、衣服、长相，也不写成绩或已通过。
 */
export const GUAN_DENG_TEACHING_CHOICE_REASON =
  "楼门口能看清主人公，和下楼、自行车的场面没有明显冲突，后面的四格可以按这个人物来认。"

const ASSET_ID = /^sha256:[0-9a-f]{64}$/

/**
 * 小说以「我」讲述，四段里没有姓名。课堂和样例分镜称主人公。
 * 计划稿里的「林禾」和画面上的短发、蓝外套都不是原文外貌，这里不用。
 */
const EXAMPLE_LABEL = "主人公"

/**
 * 只写原文能看见的点和动作：拿出手机、窗前拉窗帘、蹲下来看台阶。
 * 头发、衣服和长相没有着落，不按画面补。
 */
const EXAMPLE_TRAITS = [
  "会拿出手机",
  "在窗前把窗帘往墙边拉紧",
  "蹲下来看台阶边沿",
]

/** 陈叔叔只写出扶车把。衣服和长相是后来画上去的，不能写成示例。 */
const EXAMPLE_SUPPORTING = "陈叔叔在楼门口扶着自行车的车把。原文没有写他的衣服和长相。"

/** 夜色、漏进卧室的白光、自行车影子里的台阶。不是旧的起步三色。 */
const EXAMPLE_PALETTE: Lesson2PaletteColor[] = [
  { hex: "#152238", label: "夜色" },
  { hex: "#F4F7FB", label: "白光" },
  { hex: "#5A6570", label: "台阶阴影" },
]

const EXAMPLE_REASON = "清晰线条和冷暖对比，用来辨认拉窗帘、蹲下看台阶这些动作，以及自行车影子里的台阶。夜色、白光和台阶阴影来自小说里的夜里、漏进卧室的白光，还有自行车影子挡住的最下一级台阶。"

function textOf(items: readonly { id?: string; sourcePart?: string; text?: string; sentence?: string }[], part: FourPart, field: "text" | "sentence"): string {
  const found = items.find(item => (field === "text" ? item.id : item.sourcePart) === part)
  return found?.[field] ?? ""
}

function applyNext(
  current: Module2Lesson2UpdateResult,
  apply: (portfolio: Module2Portfolio) => Module2Lesson2UpdateResult,
): Module2Lesson2UpdateResult {
  if (!current.ok) return current
  return apply(current.portfolio)
}

/**
 * 补讲解示例的角色、色卡、理由和提示词，并确认角色与配色。
 * 不写入图片版本，也不做参考图核对或本课完成。调用前必须已经是这次讲解样例。
 */
export function fillGuanDengLesson2TeachingExample(portfolio: Module2Portfolio, now: string): Module2Lesson2UpdateResult {
  if (!portfolio.lesson2 || portfolio.sourceSnapshot?.isTeachingSample !== true) {
    return { ok: false, reason: INCOMPLETE }
  }
  let result: Module2Lesson2UpdateResult = { ok: true, portfolio }
  result = applyNext(result, current => setModule2Lesson2CharacterLabel(current, EXAMPLE_LABEL))
  result = applyNext(result, current => setModule2Lesson2CharacterTraits(current, [...EXAMPLE_TRAITS]))
  result = applyNext(result, current => setModule2Lesson2SupportingNote(current, EXAMPLE_SUPPORTING))
  result = applyNext(result, current => setModule2Lesson2Palette(current, EXAMPLE_PALETTE.map(color => ({ ...color }))))
  result = applyNext(result, current => setModule2Lesson2VisualReason(current, EXAMPLE_REASON))
  result = applyNext(result, current => markModule2Lesson2PalettePromptCopied(current, now))
  result = applyNext(result, current => confirmModule2Lesson2Character(current, now))
  result = applyNext(result, current => confirmModule2Lesson2Appearance(current, now))
  if (!result.ok) return result
  const lesson2 = result.portfolio.lesson2
  if (!lesson2) return { ok: false, reason: INCOMPLETE }
  const draft = buildModule2Lesson2PromptDraft({
    label: lesson2.character.label,
    traits: lesson2.character.traits,
    words: lesson2.appearance.words,
    palette: lesson2.appearance.palette,
  })
  const drafted = setModule2Lesson2PromptDraft(result.portfolio, draft)
  if (!drafted.ok) return drafted
  const published = drafted.portfolio
  const filled = published.lesson2
  if (!filled) return { ok: false, reason: INCOMPLETE }
  if (filled.character.confirmedAt !== now || filled.appearance.confirmedAt !== now) {
    return { ok: false, reason: INCOMPLETE }
  }
  if (filled.referenceReview !== null || filled.sharedConfirmation !== null) {
    return { ok: false, reason: INCOMPLETE }
  }
  if (published.imageVersions.length > 0 || published.selectedVersions["character-reference"]) {
    return { ok: false, reason: INCOMPLETE }
  }
  const gates = computeModule2Lesson2Gates(published)
  if (!gates.step1 || !gates.step2 || gates.step3 || gates.completed) {
    return { ok: false, reason: INCOMPLETE }
  }
  if (published.lesson1.completed || published.student.studentName !== "") {
    return { ok: false, reason: INCOMPLETE }
  }
  return { ok: true, outcome: "initialized", portfolio: published }
}

/** 已有课时 2 时领域函数会保持原样。失败时档案应保持调用前的空表单。 */
export async function loadLesson2TeachingDemo(portfolio: Module2Portfolio, now: string): Promise<Module2Lesson2UpdateResult> {
  const loaded = await loadGuanDengSample()
  if (!loaded.ok) return { ok: false, reason: INCOMPLETE }
  const style = loaded.sample.manifest.styles.find(item => item.words.length >= 2 && item.words.length <= 3 && item.observe.trim() !== "")
  if (!style) return { ok: false, reason: INCOMPLETE }
  const novelParts = {} as Record<FourPart, string>
  const sceneSentences = {} as Record<FourPart, string>
  for (const part of MODULE2_FOUR_PARTS) {
    novelParts[part] = textOf(loaded.sample.novelParts, part, "text")
    sceneSentences[part] = textOf(loaded.sample.manifest.panels, part, "sentence")
  }
  const applied = applyModule2Lesson2TeachingDemo(portfolio, {
    storyTitle: loaded.sample.novelTitle,
    novelParts,
    sceneSentences,
    words: style.words,
    reason: style.observe,
    referenceStyleId: style.id,
  }, now)
  if (!applied.ok || applied.outcome === "already-started") return applied
  return fillGuanDengLesson2TeachingExample(applied.portfolio, now)
}

/** 把静态 PNG 字节收成内存资产。不写任何仓库。文件头对不上就返回 null。 */
export async function storedAssetFromTeachingPng(bytes: Uint8Array, now: string): Promise<Module2StoredAsset | null> {
  const sniff = sniffImageMime(bytes)
  if (!sniff.ok || sniff.mime !== "image/png") return null
  const header = readImageHeader(bytes, sniff.mime)
  if (!header || header.width < 1 || header.height < 1) return null
  const sha256 = await sha256Hex(bytes)
  const assetId: AssetId = `sha256:${sha256}`
  if (!ASSET_ID.test(assetId)) return null
  return {
    assetId,
    blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "image/png" }),
    mime: "image/png",
    byteLength: bytes.byteLength,
    width: header.width,
    height: header.height,
    sha256,
    createdAt: now,
  }
}

/** 只读站点里已有的故事画面。失败时返回 null，调用方仍可留下文字讲解。 */
export async function readGuanDengTeachingReferenceAsset(now: string): Promise<Module2StoredAsset | null> {
  try {
    const response = await fetch(guanDengAssetUrl(GUAN_DENG_TEACHING_REFERENCE_FILE))
    if (!response.ok) return null
    const bytes = new Uint8Array(await response.arrayBuffer())
    return storedAssetFromTeachingPng(bytes, now)
  } catch {
    return null
  }
}

/**
 * 在已经填好的讲解样例上挂一张参考图：已保存、已选用，实际提示词等于 promptDraft。
 * 再用现有核对函数写上三项自查和一句选图理由。不写本课完成，不写学生仓库。
 * 调用前必须已经是这次讲解样例，且还没有图片版本。
 */
export function attachGuanDengTeachingReference(
  portfolio: Module2Portfolio,
  assetId: AssetId,
  now: string,
): Module2Lesson2UpdateResult {
  if (!portfolio.lesson2 || portfolio.sourceSnapshot?.isTeachingSample !== true) {
    return { ok: false, reason: INCOMPLETE }
  }
  if (!ASSET_ID.test(assetId)) return { ok: false, reason: INCOMPLETE }
  if (portfolio.imageVersions.length > 0 || portfolio.selectedVersions["character-reference"]) {
    return { ok: false, reason: INCOMPLETE }
  }
  const draft = portfolio.lesson2.promptDraft
  if (draft.trim() === "") return { ok: false, reason: INCOMPLETE }
  const context = captureModule2Lesson2UploadContext(portfolio)
  if (!context) return { ok: false, reason: INCOMPLETE }
  const version = buildModule2Lesson2ImageVersion({
    id: createModule2Id("m2v"),
    slot: "character-reference",
    sourceSnapshotId: context.sourceSnapshotId,
    mainAssetId: assetId,
    originalAssetId: assetId,
    prompt: draft,
    referenceAssetIds: [],
    createdAt: now,
    toolLabel: "",
    note: GUAN_DENG_TEACHING_REFERENCE_NOTE,
    lesson2Context: context,
  })
  const added = addModule2ImageVersion(portfolio, version)
  const selected = selectModule2Lesson2ReferenceVersion(added.portfolio, version.id)
  if (!selected.ok || !selected.portfolio.lesson2) return { ok: false, reason: INCOMPLETE }
  const before = selected.portfolio.lesson2
  if (before.referenceReview !== null || before.sharedConfirmation !== null || before.completed) {
    return { ok: false, reason: INCOMPLETE }
  }
  const beforeGates = computeModule2Lesson2Gates(selected.portfolio)
  if (!beforeGates.step1 || !beforeGates.step2 || beforeGates.step3 || beforeGates.completed) {
    return { ok: false, reason: INCOMPLETE }
  }
  if (selected.portfolio.lesson1.completed || selected.portfolio.student.studentName !== "") {
    return { ok: false, reason: INCOMPLETE }
  }
  if (selected.portfolio.selectedVersions["character-reference"] !== version.id) {
    return { ok: false, reason: INCOMPLETE }
  }
  const stored = selected.portfolio.imageVersions.find(item => item.id === version.id)
  if (!stored || stored.prompt !== draft || stored.note !== GUAN_DENG_TEACHING_REFERENCE_NOTE) {
    return { ok: false, reason: INCOMPLETE }
  }
  const reviewed = confirmModule2Lesson2ReferenceReview(selected.portfolio, {
    featuresVisible: true,
    noObviousConflict: true,
    reusableForLaterFrames: true,
    choiceReason: GUAN_DENG_TEACHING_CHOICE_REASON,
  }, now)
  if (!reviewed.ok || !reviewed.portfolio.lesson2) return { ok: false, reason: INCOMPLETE }
  const review = reviewed.portfolio.lesson2.referenceReview
  if (
    !review
    || review.featuresVisible !== true
    || review.noObviousConflict !== true
    || review.reusableForLaterFrames !== true
    || review.choiceReason !== GUAN_DENG_TEACHING_CHOICE_REASON
    || reviewed.portfolio.lesson2.sharedConfirmation !== null
    || reviewed.portfolio.lesson2.completed
  ) {
    return { ok: false, reason: INCOMPLETE }
  }
  const gates = computeModule2Lesson2Gates(reviewed.portfolio)
  if (!gates.step1 || !gates.step2 || !gates.step3 || gates.step4 || gates.completed) {
    return { ok: false, reason: INCOMPLETE }
  }
  if (reviewed.portfolio.lesson1.completed || reviewed.portfolio.student.studentName !== "") {
    return { ok: false, reason: INCOMPLETE }
  }
  if (reviewed.portfolio.selectedVersions["character-reference"] !== version.id) {
    return { ok: false, reason: INCOMPLETE }
  }
  return { ok: true, outcome: "initialized", portfolio: reviewed.portfolio }
}
