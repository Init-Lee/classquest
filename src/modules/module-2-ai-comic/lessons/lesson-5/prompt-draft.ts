/**
 * 文件说明：课时 5 这一轮准备交给外部工具的提示词草稿，以及可以下载的参考图清单。
 * 职责：把学生写下的「保留什么」和「本轮改什么」整理成可复制的草稿；列出当前故事里还能打开的参考图。草稿不是已经投喂的提示词，也不补写旧图上未知的历史提示词。
 * 更新触发：草稿要带上的句子、「保留 / 修改」分段，或参考图来源变化时，需要同步更新本文件。
 */

import { getModule2Lesson4EffectiveReferenceVersion } from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import type { AssetId, Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { LESSON5_PANEL_META } from "@/modules/module-2-ai-comic/lessons/lesson-5/config"

/** 角色参考图和当前四格，学生可以按需下载。清单不代表这次一定附了参考图。 */
export function lesson5ReferenceChoices(portfolio: Module2Portfolio): { assetId: AssetId; label: string }[] {
  const found: { assetId: AssetId; label: string }[] = []
  const seen = new Set<string>()
  const push = (assetId: string | null | undefined, label: string) => {
    if (!assetId || seen.has(assetId) || !portfolio.assetIds.includes(assetId as AssetId)) return
    seen.add(assetId)
    found.push({ assetId: assetId as AssetId, label })
  }
  const reference = getModule2Lesson4EffectiveReferenceVersion(portfolio)
  push(reference?.mainAssetId, "角色参考图")
  for (const slot of ["opening", "development", "turn", "ending"] as const) {
    const versionId = portfolio.selectedVersions[slot]
    const version = portfolio.imageVersions.find(item => item.id === versionId)
    push(version?.mainAssetId, LESSON5_PANEL_META[slot].label)
  }
  return found
}

export function buildLesson5PromptDraft(input: {
  sentence: string
  keepNote: string
  changedConditions: string
}): string {
  const lines = [
    input.sentence.trim() ? `这一格要表现：${input.sentence.trim()}` : "",
    input.keepNote.trim() ? `保留：${input.keepNote.trim()}` : "",
    input.changedConditions.trim() ? `这一轮只改：${input.changedConditions.trim()}` : "",
  ].filter(Boolean)
  return lines.join("\n")
}
