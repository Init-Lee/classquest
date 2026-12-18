/**
 * 文件说明：第六课当前四格与历史排版共用的图片归属和可见内容比较。
 * 职责：按本人档案生成署名，比较快照和版本自身，不查询当前选图、修订号或二进制内容。
 * 更新触发：新增图片来源、排版或可见样式时同步修改这里及快照校验测试。
 */

import { validateModule2ClassSeatCode } from "../../constants/class-options"
import {
  MODULE2_FOUR_PARTS,
  type FourPart,
  type ImageVersion,
  type Lesson6Composition,
  type Lesson6ReaderCheck,
  type Lesson6VisibleDraft,
  type StudentIdentity,
} from "./types"

/** 学号按字符串保留前导零。身份待核对时不沿用旧笔名或显示部分身份。 */
export function lesson6Byline(student: StudentIdentity): string {
  const name = student.studentName.trim()
  if (!name || validateModule2ClassSeatCode(student.clazz, student.classSeatCode)) return ""
  return name + "　" + student.classSeatCode.trim()
}

/** 只覆盖正在使用的草稿，历史试读与定稿保留原样。 */
export function signedLesson6Draft(student: StudentIdentity, draft: Lesson6VisibleDraft): Lesson6VisibleDraft {
  const byline = lesson6Byline(student)
  return draft.byline === byline ? draft : { ...draft, byline }
}

export function isLesson6PanelVersion(version: ImageVersion, slot: FourPart, sourceId: string): boolean {
  if (version.slot !== slot || version.sourceSnapshotId !== sourceId) return false
  switch (version.recordOrigin) {
    case "legacy-v1":
      return true
    case "lesson3-upload":
      return (slot === "opening" || slot === "development")
        && version.lesson3Context?.sourceSnapshotId === sourceId && version.lesson3Context.slot === slot
    case "lesson4-upload":
      return (slot === "turn" || slot === "ending")
        && version.lesson4Context?.sourceSnapshotId === sourceId && version.lesson4Context.slot === slot
    case "lesson5-upload":
      return version.lesson5Context?.sourceSnapshotId === sourceId && version.lesson5Context.slot === slot
    default:
      return false
  }
}

export function sameLesson6Panels(left: Lesson6Composition, right: Lesson6Composition): boolean {
  return left.sourceId === right.sourceId && MODULE2_FOUR_PARTS.every(slot =>
    left.panels[slot].versionId === right.panels[slot].versionId
    && left.panels[slot].mainAssetId === right.panels[slot].mainAssetId,
  )
}

/** 留白格的隐藏样式不影响阅读，其他可见内容按原样比较。 */
export function sameLesson6Draft(left: Lesson6VisibleDraft, right: Lesson6VisibleDraft): boolean {
  return left.layout === right.layout
    && left.title === right.title
    && left.byline === right.byline
    && MODULE2_FOUR_PARTS.every(slot => {
      const a = left.captions[slot]
      const b = right.captions[slot]
      if (!a.text.trim() && !b.text.trim()) return true
      return a.text === b.text && a.kind === b.kind && a.position === b.position && a.scale === b.scale
    })
}

export function sameLesson6Composition(left: Lesson6Composition, right: Lesson6Composition): boolean {
  return sameLesson6Panels(left, right)
    && left.layoutVersion === right.layoutVersion
    && sameLesson6Draft(left.draft, right.draft)
}

export function sameLesson6Check(left: Lesson6ReaderCheck, right: Lesson6ReaderCheck): boolean {
  return left.confirmedAt === right.confirmedAt
    && left.reflection === right.reflection
    && sameLesson6Composition(left.read, right.read)
    && sameLesson6Composition(left.accepted, right.accepted)
}
