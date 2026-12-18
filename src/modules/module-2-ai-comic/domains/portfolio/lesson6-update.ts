/**
 * 文件说明：课时 6 学生排版、试读核对和定稿的纯函数。
 * 职责：只写本人第六课。可见内容变化保留旧确认，是否仍有效由导航共用的证据判断。
 * 更新触发：草稿初值、试读及定稿依据、原作更换或课时入口条件变化时同步调整。
 */

import { lesson6Byline, sameLesson6Check, sameLesson6Draft, sameLesson6Panels, signedLesson6Draft } from "./lesson6-composition"
import { lesson6DraftDialogueIssue, resolveLesson6Evidence } from "./lesson6-navigation"
import { computeModule2Lesson6Entry } from "./lesson6-selectors"
import {
  createEmptyFourParts,
  type Lesson6Composition,
  type Lesson6VisibleDraft,
  type Module2Lesson6State,
  type Module2Portfolio,
} from "./types"
import { validateModule2PortfolioV6 } from "./validate"

type Lesson6Edit = Partial<Pick<Module2Lesson6State, "step" | "draft" | "reflectionDraft" | "statement">>

/** 页面在验图成功后调用。保存回调中再按当前档案核对前课和四格结构。 */
function requireSource(p: Module2Portfolio) {
  if (!lesson6Byline(p.student)) throw new Error("请先回课时 1 核对姓名和四位学号。")
  const entry = computeModule2Lesson6Entry(p, { status: "ready" })
  if (!entry.canEnter || !p.sourceSnapshot) throw new Error(entry.reason || "请先确认自己的原作。")
  return p.sourceSnapshot
}

function requireDraft(p: Module2Portfolio): Module2Lesson6State {
  const source = requireSource(p)
  if (!p.lesson6) throw new Error("请先给自己的漫画排版。")
  if (p.lesson6.basedOnSourceId !== source.id) throw new Error("原作已更换，请先另存旧作品的学习包，再开始新故事。")
  return p.lesson6
}

/** 缺图时仍能查看本篇原作的文字，不显示旧笔名或其他原作的正文。 */
export function lesson6VisibleDraft(p: Module2Portfolio): Lesson6VisibleDraft {
  if (!p.lesson6 || p.lesson6.basedOnSourceId !== p.sourceSnapshot?.id) {
    throw new Error("当前原作还没有排版草稿。")
  }
  return signedLesson6Draft(p.student, p.lesson6.draft)
}

function withLesson6(p: Module2Portfolio, lesson6: Module2Lesson6State): Module2Portfolio {
  const draft = signedLesson6Draft(p.student, lesson6.draft)
  if (lesson6 === p.lesson6 && draft === lesson6.draft) return p
  const next = { ...p, lesson6: { ...lesson6, draft } }
  if (!validateModule2PortfolioV6(next).ok) {
    throw new Error("这次修改无法保存，请检查输入的文字和长度，或重新打开学习包。")
  }
  return next
}

/** 只有已确认另存旧作，才允许在同一档案中开始另一篇原作的排版。 */
export function startLesson6(p: Module2Portfolio, replaceForeign = false): Module2Portfolio {
  const source = requireSource(p)
  if (p.lesson6?.basedOnSourceId === source.id) return withLesson6(p, p.lesson6)
  if (p.lesson6 && !replaceForeign) throw new Error("原作已更换，请先另存旧作品的学习包，再开始新故事。")
  return withLesson6(p, {
    contentVersion: 1,
    step: 2,
    basedOnSourceId: source.id,
    draft: {
      title: source.storyTitle, byline: lesson6Byline(p.student), layout: "grid2x2",
      captions: createEmptyFourParts(() => ({ text: "", kind: "narration", position: "below", scale: "regular" })),
    },
    reflectionDraft: "",
    statement: "",
    check2: null,
    final: null,
  })
}

/** 编辑与撤销都只更新草稿。隐藏样式也保存，便于再次输入时沿用。 */
export function editLesson6(p: Module2Portfolio, patch: Lesson6Edit): Module2Portfolio {
  const state = requireDraft(p)
  const step = patch.step ?? state.step
  const draft = patch.draft ?? state.draft
  const reflectionDraft = patch.reflectionDraft ?? state.reflectionDraft
  const statement = patch.statement ?? state.statement
  if (step === state.step && draft === state.draft && reflectionDraft === state.reflectionDraft
    && statement === state.statement) return withLesson6(p, state)
  return withLesson6(p, {
    ...state, step, reflectionDraft, statement,
    draft: draft === state.draft ? draft : structuredClone(draft),
  })
}

/** 在开始试读时取独立副本，之后编辑不改变读者看到的版本。 */
export function lesson6Work(p: Module2Portfolio): Lesson6Composition {
  requireDraft(p)
  const { work, dialogueIssue } = resolveLesson6Evidence(p)
  if (dialogueIssue) throw new Error(dialogueIssue)
  if (!work) throw new Error("请先核对当前四格图片。")
  return structuredClone(work)
}

export function hasCurrentLesson6Check(p: Module2Portfolio): boolean {
  return resolveLesson6Evidence(p).currentRead
}

/** 只有图文仍匹配已确认的试读时，才能不重新试读而只更新反馈。 */
export function confirmLesson6Check(p: Module2Portfolio, read: Lesson6Composition | null, now: string): Module2Portfolio {
  const state = requireDraft(p)
  const { work, currentRead, dialogueIssue } = resolveLesson6Evidence(p)
  if (dialogueIssue) throw new Error(dialogueIssue)
  if (!work?.draft.title.trim()) throw new Error("请先给漫画写一个标题。")
  const reflection = state.reflectionDraft
  if (!reflection.trim()) throw new Error("请写下同学读到了什么，以及你决定修改或保留什么。")
  if (read) {
    if (read.draft.byline !== work.draft.byline) throw new Error("署名已更新，请让同学重新试读。")
    const issue = lesson6DraftDialogueIssue(read.draft)
    if (issue) throw new Error("试读时的对话不完整，请修改后重新试读。" + issue)
    if (!read.draft.title.trim() || !sameLesson6Panels(read, work)) {
      throw new Error("试读时的原作或图片已改变，请让同学再读一遍当前四格。")
    }
  } else {
    if (!currentRead || !state.check2) throw new Error("请先让同学试读当前漫画，再确认这次调整。")
    if (reflection === state.check2.reflection) return withLesson6(p, state)
  }
  const check2 = {
    read: structuredClone(read ?? state.check2!.read),
    accepted: structuredClone(read ? work : state.check2!.accepted),
    reflection,
    confirmedAt: now,
  }
  return withLesson6(p, { ...state, step: 3, check2 })
}

/** 页面已核对隐私、排版和图片。确认时比对当时的公开作品、读者证据和私有文字。 */
export function confirmLesson6Final(p: Module2Portfolio, expected: Module2Lesson6State, now: string): Module2Portfolio {
  const state = requireDraft(p)
  const { work, currentRead, currentReflection, readyToConfirm, finalMatches, dialogueIssue } = resolveLesson6Evidence(p)
  if (dialogueIssue) throw new Error(dialogueIssue)
  if (!work?.draft.title.trim()) throw new Error("请先给漫画写一个标题。")
  if (!state.check2 || !currentRead) throw new Error("请先让同学试读当前漫画，再确认这次调整。")
  if (!currentReflection) throw new Error("试读反馈已修改，请先确认这次调整。")
  if (!readyToConfirm) throw new Error("请先补充作品说明。")
  if (expected.basedOnSourceId !== state.basedOnSourceId
    || !sameLesson6Draft(signedLesson6Draft(p.student, expected.draft), work.draft)
    || expected.reflectionDraft !== state.reflectionDraft
    || expected.statement !== state.statement
    || !expected.check2 || !sameLesson6Check(expected.check2, state.check2)) {
    throw new Error("作品或试读记录已经改变，请重新查看后再确认定稿。")
  }
  if (finalMatches) return withLesson6(p, state)
  return withLesson6(p, {
    ...state,
    step: 4,
    final: {
      work: structuredClone(work),
      check2: structuredClone(state.check2),
      statement: state.statement,
      confirmedAt: now,
    },
  })
}
