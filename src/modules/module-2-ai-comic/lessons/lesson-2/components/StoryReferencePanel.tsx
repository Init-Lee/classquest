/**
 * 文件说明：课时 2 原作与四句分镜的只读参照。
 * 职责：折叠展示已保存的小说四段和四个画面句子。不提供编辑，也不把空内容编成正文。
 * 更新触发：参照字段、默认折叠或宽屏位置变化时，需要同步更新本文件。
 */

import { LESSON2_PARTS } from "@/modules/module-2-ai-comic/lessons/lesson-2/copy"
import type { Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"

export function StoryReferencePanel({ portfolio }: { portfolio: Module2Portfolio }) {
  const source = portfolio.sourceSnapshot
  return (
    <details className="min-w-0 rounded-lg border bg-muted/20 p-4">
      <summary className="cursor-pointer text-sm font-semibold">打开原作和四句分镜</summary>
      <div className="mt-3 max-h-[70vh] space-y-4 overflow-y-auto pr-1">
        <p className="text-sm text-muted-foreground">只读。要改小说或四个画面，请回课时 1。</p>
        {!source && <p className="text-sm">还没有小说。</p>}
        {source && (
          <>
            <p className="break-words text-sm"><span className="font-medium">题目：</span>{source.storyTitle}</p>
            {LESSON2_PARTS.map(part => (
              <article key={part.id}>
                <h3 className="text-sm font-medium">{part.label} · 原作</h3>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">{source.parts[part.id]}</p>
                <h3 className="mt-2 text-sm font-medium">{part.label} · 画面</h3>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">
                  {portfolio.storyboard.frames[part.id].sceneSentence || "还没有这一句。"}
                </p>
              </article>
            ))}
          </>
        )}
      </div>
    </details>
  )
}
