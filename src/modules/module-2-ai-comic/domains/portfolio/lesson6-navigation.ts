/**
 * 文件说明：课时 6 的学生关卡、续学和定稿状态。
 * 职责：根据学生现有作品计算可达任务。首页、课卡、进度条、导入和直达共用结果。
 * 更新触发：增减任务、调整试读或定稿的依据、调整作品路径。
 */
import {
  computeModule2Lesson6Entry,
  selectLesson6MainAssets,
  type Lesson6AssetState,
  type Module2Lesson6Entry,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson6-selectors"
import {
  lesson6Byline, sameLesson6Check, sameLesson6Composition, sameLesson6Panels, signedLesson6Draft,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson6-composition"
import { lesson6DialogueIssue } from "./lesson6-dialogue"
import { MODULE2_FOUR_PARTS } from "./types"
import type {
  FourPart,
  Lesson6Composition,
  Lesson6ReaderCheck,
  Lesson6VisibleDraft,
  Module2Lesson6StepId,
  Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

export const LESSON6_STEPS = [
  { id: 1, title: "看示范", task: "同一组画面看三遍，找出哪句话帮你读懂了故事。", action: "给我的漫画配字" },
  { id: 2, title: "排版配字", task: "为作品取名，选一格配上旁白或对白。画面能说清楚的地方可以留白。", action: "请同桌来读" },
  { id: 3, title: "试读与改稿", task: "听同桌讲一遍故事，决定改哪句或为什么保留，再写下作品说明。", action: "看定稿" },
  { id: 4, title: "确认定稿", task: "检查读者会看到的画面和文字，确认定稿后再分享。", action: "查看我的漫画" },
] as const

type EntryLabel = "开始课时 6" | "继续课时 6" | "我的漫画"

export interface Lesson6Navigation extends Module2Lesson6Entry {
  step: Module2Lesson6StepId
  furthest: Module2Lesson6StepId
  path: string
  started: boolean
  completed: boolean
  label: EntryLabel
  previewLabel: string
  review: string
  repairLabel: string
}

function stepPath(step: Module2Lesson6StepId) {
  return "/module/2/lesson/6/step/" + step
}

/** 选图只取根级真实版本。调用方需要跨操作保留本次排版时，须用 lesson6Work 复制。 */
function currentWork(p: Module2Portfolio, draft: Lesson6VisibleDraft): Lesson6Composition | null {
  const sourceId = p.sourceSnapshot?.id
  if (!sourceId) return null
  const selection = selectLesson6MainAssets(p)
  if (selection.status !== "selected") return null
  const panel = (slot: FourPart) => ({
    versionId: p.selectedVersions[slot]!,
    mainAssetId: selection.mainAssetIds[slot],
  })
  return {
    sourceId, draft, layoutVersion: 1,
    panels: { opening: panel("opening"), development: panel("development"), turn: panel("turn"), ending: panel("ending") },
  }
}

/** 草稿中允许半句。交给读者、确认及复查旧版时才要求每句有说话人和台词。 */
export function lesson6DraftDialogueIssue(draft: Lesson6VisibleDraft): string {
  for (const [index, slot] of MODULE2_FOUR_PARTS.entries()) {
    const issue = lesson6DialogueIssue(draft.captions[slot], index)
    if (issue) return issue
  }
  return ""
}

function checkDialogueIssue(check: Lesson6ReaderCheck): string {
  return lesson6DraftDialogueIssue(check.read.draft) || lesson6DraftDialogueIssue(check.accepted.draft)
}

/** 同一组证据用于续学、试读确认和定稿。是否能进入还需另查前课和实际验图结果。 */
export function resolveLesson6Evidence(p: Module2Portfolio | null) {
  const state = p?.lesson6
  const foreign = !!state && state.basedOnSourceId !== p?.sourceSnapshot?.id
  const draft = p && state && !foreign ? signedLesson6Draft(p.student, state.draft) : null
  const check = state?.check2
  const final = state?.final
  const dialogueIssue = draft ? lesson6DraftDialogueIssue(draft) : ""
  const readyToRead = Boolean(draft?.title.trim() && draft.byline && !dialogueIssue)
  const work = p && draft ? currentWork(p, draft) : null
  const oldByline = check && draft && (check.read.draft.byline !== draft.byline || check.accepted.draft.byline !== draft.byline)
  const oldDialogue = check && checkDialogueIssue(check)
  const currentRead = Boolean(work && check && readyToRead && !oldByline && !oldDialogue
    && sameLesson6Panels(work, check.read) && sameLesson6Composition(work, check.accepted))
  const currentReflection = Boolean(currentRead && check && check.reflection.trim() && check.reflection === state?.reflectionDraft)
  const readyToConfirm = Boolean(currentReflection && state?.statement.trim())
  const finalMatches = Boolean(readyToConfirm && work && check && final
    && !lesson6DraftDialogueIssue(final.work.draft) && !checkDialogueIssue(final.check2)
    && final.statement === state?.statement && sameLesson6Composition(work, final.work)
    && sameLesson6Check(final.check2, check))
  const review = foreign ? "原作已更换。旧作文字保留在学习包中，不会带入新故事。"
    : dialogueIssue ? dialogueIssue
    : oldByline ? "署名已更新为档案中的姓名和四位学号，请重新试读。"
    : oldDialogue ? "旧版试读中的对话不完整，请让同学重新试读当前版本。"
    : check && !currentRead ? "当前四格或文字已改变，请重新试读。"
    : check && !currentReflection ? "读者看过的版本仍有效，请确认修改后的反馈。"
    : check && !readyToConfirm ? "试读已确认，请补充作品说明。"
    : final && !finalMatches ? "作品有改动，请重新确认定稿。" : ""
  return { work, draft, readyToRead, dialogueIssue, currentRead, currentReflection, readyToConfirm, finalMatches, review }
}

export function resolveLesson6Navigation(p: Module2Portfolio | null, assets: Lesson6AssetState): Lesson6Navigation {
  const entry = computeModule2Lesson6Entry(p, assets)
  const state = p?.lesson6
  const check = state?.check2
  const { draft, readyToRead, readyToConfirm, finalMatches, review } = resolveLesson6Evidence(p)
  const reason = p && !lesson6Byline(p.student) ? "请先回课时 1 核对姓名和四位学号。" : entry.reason
  const completed = entry.canEnter && finalMatches
  const [example, layout, reader, publish] = LESSON6_STEPS
  const furthest = !draft ? example : !readyToRead ? layout : readyToConfirm ? publish : reader
  // step 仅用于记住有没有走到试读，绝不单凭一个关号放行定稿。
  const resume = furthest === reader && !check && !state?.reflectionDraft.trim()
    && (state?.step ?? 1) < reader.id ? layout : furthest
  const label = completed ? "我的漫画" : draft ? "继续课时 6" : "开始课时 6"
  const previewLabel = entry.loading ? "正在核对四格图片…"
    : !entry.canEnter ? reason
    : completed ? "已定稿 · 我的漫画"
    : review || ((draft ? "继续" : "可进入") + "第 " + resume.id + " 关 · " + resume.title)
  return {
    ...entry, reason, started: Boolean(draft), completed, label, previewLabel, review,
    repairLabel: entry.repairPath ? "去核对课时 " + entry.repairPath.split("/")[4] : "",
    step: resume.id, furthest: furthest.id,
    path: completed ? "/module/2/comic" : stepPath(resume.id),
  }
}

export function resolveLesson6Target(nav: Lesson6Navigation, requested?: string): string {
  if (!nav.canEnter) return nav.repairPath ?? "/module/2"
  const task = LESSON6_STEPS.find(item => String(item.id) === requested)
  return task && task.id <= nav.furthest ? stepPath(task.id) : nav.path
}
