/**
 * 课时 6 教师演示记录。读者看到的版本与作者改后的版本分开保留，不创建或读取学生档案。
 */
import type { FourPart, Lesson6Caption, Lesson6VisibleDraft } from "../../domains/portfolio/types"
import { sameLesson6Draft } from "../../domains/portfolio/lesson6-composition"
import type { Lesson6TeachingRecord } from "../../features/global-actions/lesson6-teacher-export"
import type { Lesson6Sample } from "./teacher-sample"

export interface TeachingSession {
  record: Lesson6TeachingRecord
  trial: "needed" | "returned" | "reviewed"
  slot: FourPart
  example: { version: number; shortened: boolean }
}

export function createTeachingSession(sample: Lesson6Sample): TeachingSession {
  const caption = (i: number): Lesson6Caption => ({
    text: sample.panels[i].caption, position: "below", kind: "narration", scale: "regular",
  })
  const draft: Lesson6VisibleDraft = {
    title: sample.title, layout: "grid2x2", byline: "",
    captions: {
      opening: caption(0),
      development: { ...caption(1), kind: "speech", text: "林禾：您也想把灯调暗吗？\n陈叔叔：以前这里暗，下楼得停一下。" },
      turn: caption(2), ending: caption(3),
    },
  }
  // 先备好一份有前后对照的样例，老师可以从任意一关开始讲。
  const before = { ...draft, captions: { ...draft.captions, turn: { ...draft.captions.turn, text: "灯还亮着。" } } }
  return {
    slot: "opening", example: { version: 0, shortened: false }, trial: "reviewed",
    record: {
      draft, before, confirmed: true, finalized: false,
      feedback: "同桌没看出林禾为什么蹲在台阶旁。我给第三格补了后半句，点明他想改变灯照的方向。",
      statement: "我把写给小川的那封长信改成四格漫画。AI 帮我画出卧室和台阶，我选了能看清台阶边缘的一张。第二格用对话说出陈叔叔的顾虑。试读后，我在第三格加上林禾的新想法。最后一格写到枕边和台阶，读者就知道两边都照顾到了。",
    },
  }
}

export type TeachingAction =
  | { type: "draft"; draft: Lesson6VisibleDraft; adjusting: boolean }
  | { type: "feedback" | "statement"; value: string }
  | { type: "returned" | "confirm" | "finalize" }

export function updateTeachingSession(state: TeachingSession, action: TeachingAction): TeachingSession {
  const { record, trial } = state
  switch (action.type) {
    case "draft": {
      if (sameLesson6Draft(record.draft, action.draft)) return state
      // 仅在读者交还后于第 3 关改稿，才可保留这次试读作为依据。
      const editing = action.adjusting && trial === "returned"
      return {
        ...state, trial: editing ? trial : "needed",
        record: { ...record, draft: action.draft, before: editing ? record.before : null, confirmed: false, finalized: false },
      }
    }
    case "returned":
      return { ...state, trial: "returned", record: { ...record, before: record.draft, confirmed: false, finalized: false } }
    case "feedback":
      return { ...state, record: { ...record, feedback: action.value, confirmed: false, finalized: false } }
    case "statement":
      return { ...state, record: { ...record, statement: action.value, finalized: false } }
    case "confirm":
      if (!record.before || !record.feedback.trim()) return state
      return { ...state, trial: "reviewed", record: { ...record, confirmed: true, finalized: false } }
    case "finalize":
      if (!record.confirmed || !record.statement.trim()) return state
      return { ...state, record: { ...record, finalized: true } }
  }
}
