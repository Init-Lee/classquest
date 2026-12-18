/**
 * 文件说明：课时 3 已核对的画面仍关联旧版小说时，在首次开始课时 4 前让学生决定是否沿用。
 * 职责：只处理本人实际选用的角色参考图、起、承。保留历史小说、生成上下文、选图 ID 和图片。
 * 更新触发：前课确认、学生身份、图片来源或课时 4 初始化条件变化时同步复测。
 */
import { computeModule2Lesson3Gates, getModule2Lesson3EffectiveReferenceVersionId } from "./lesson3-selectors"
import type { Module2Lesson4GateOptions } from "./lesson4-selectors"
import { canStartModule2Lesson4, initializeModule2Lesson4 } from "./lesson4-update"
import type { ImageVersion, Module2Portfolio, SourceSnapshot, StudentIdentity } from "./types"

const slots = ["character-reference", "opening", "development"] as const
type PriorSlot = typeof slots[number]

interface ReviewItem {
  slot: PriorSlot
  version: ImageVersion
  previous: SourceSnapshot
}

export interface Lesson4SourceReview {
  kind: "review"
  key: string
  source: SourceSnapshot
  items: ReviewItem[]
}

type ReviewStatus = Lesson4SourceReview | { kind: "blocked"; reason: string } | null

function sameStudent(student: StudentIdentity, source: SourceSnapshot) {
  return !source.isTeachingSample && (["studentName", "clazz", "classSeatCode"] as const)
    .every(field => student[field].trim() !== "" && student[field].trim() === source.student[field].trim())
}

// 图片当前用于哪版小说与当时按哪版小说生成是两件事。后者保存在 lesson2Context / lesson3Context。
function withSelectedSources(p: Module2Portfolio, sourceId: string, items: ReviewItem[]): Module2Portfolio {
  const selected = new Set(items.map(item => item.version.id))
  return {
    ...p,
    imageVersions: p.imageVersions.map(version => selected.has(version.id)
      ? { ...version, sourceSnapshotId: sourceId }
      : version),
  }
}

export function getLesson4SourceReview(p: Module2Portfolio, options: Module2Lesson4GateOptions): ReviewStatus {
  const source = p.sourceSnapshot
  if (!source || source.isTeachingSample || p.lesson4 || p.lesson5 || p.lesson6) return null
  if (!options.readabilityVerified || !options.readableAssetIds || !computeModule2Lesson3Gates(p, options).completed) return null

  const items: ReviewItem[] = []
  for (const slot of slots) {
    const id = slot === "character-reference" ? getModule2Lesson3EffectiveReferenceVersionId(p) : p.selectedVersions[slot]
    const version = p.imageVersions.find(v => v.id === id && v.slot === slot)
    if (!version) return null
    if (version.sourceSnapshotId === source.id) continue
    const previous = p.sourceHistory.find(s => s.id === version.sourceSnapshotId)
    const original = version.lesson2Context ?? version.lesson3Context
    if (!previous || !original || !sameStudent(p.student, source) || !sameStudent(p.student, previous)
      || ![source, ...p.sourceHistory].some(s => s.id === original.sourceSnapshotId && sameStudent(p.student, s))) {
      return { kind: "blocked", reason: "有些画面来自其他版本，无法核实是你本人的作品。请保留原学习包，找老师核对小说和选图。" }
    }
    items.push({ slot, version, previous })
  }
  if (!items.length || !canStartModule2Lesson4(withSelectedSources(p, source.id, items), options)) return null
  const key = JSON.stringify([p.id, source.id, p.revision, items.map(({ version: v }) =>
    [v.slot, v.id, v.sourceSnapshotId, v.mainAssetId, v.originalAssetId])])
  return { kind: "review", key, source, items }
}

/** 在保存事务中根据最新档案重新核对，不复用页面预览时生成的档案。 */
export function startLesson4WithReviewedImages(
  p: Module2Portfolio,
  reviewKey: string,
  confirmedIds: ReadonlySet<string>,
  options: Module2Lesson4GateOptions,
  now: string,
): Module2Portfolio {
  const review = getLesson4SourceReview(p, options)
  if (review?.kind !== "review" || review.key !== reviewKey) {
    throw new Error("作品或图片状态有变化，请返回模块首页后重新核对。")
  }
  if (confirmedIds.size !== review.items.length || review.items.some(({ version }) => !confirmedIds.has(version.id))) {
    throw new Error("请逐张确认要沿用的画面。")
  }
  const updated = withSelectedSources(p, review.source.id, review.items)
  const started = initializeModule2Lesson4(updated, now, options)
  if (!started.ok) throw new Error(started.reason)
  return started.portfolio
}
