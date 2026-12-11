/**
 * 文件说明：课时 5 的四格并排画布。
 * 职责：按起承转合展示指定的四张图。宽屏一行，中屏两列，窄屏单列；图片用 object-contain，不裁掉边缘。调用方传入要看的版本 ID，本组件不改选图。
 * 更新触发：四格网格、分镜下的短句呈现、选格按钮文案、遮字方式或高亮换过的格子的样式变化时，需要同步更新本文件。
 */

import { Lesson3ZoomableImage } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ZoomableImage"
import type { Lesson3VersionPreviewEntry } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-asset-check"
import { LESSON5_FOUR_GRID_CLASS, LESSON5_PANEL_META } from "@/modules/module-2-ai-comic/lessons/lesson-5/config"
import type { FourPart, Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import { cn } from "@/shared/utils/cn"

const PANELS: readonly FourPart[] = ["opening", "development", "turn", "ending"]

function previewFor(
  versionPreviews: Readonly<Record<string, Lesson3VersionPreviewEntry>>,
  versionId: string | null,
): Lesson3VersionPreviewEntry {
  if (!versionId) {
    return { versionId: "", status: "missing", url: null, width: null, height: null }
  }
  return versionPreviews[versionId] ?? {
    versionId,
    status: "loading",
    url: null,
    width: null,
    height: null,
  }
}

export function Lesson5FourStrip({
  portfolio,
  versionPreviews,
  panelIds,
  showSentences,
  sentences,
  highlighted,
  activeSlot,
  onChoose,
}: {
  portfolio: Module2Portfolio
  versionPreviews: Readonly<Record<string, Lesson3VersionPreviewEntry>>
  panelIds: Record<FourPart, string | null>
  showSentences: boolean
  sentences: Record<FourPart, string>
  highlighted?: ReadonlySet<FourPart>
  activeSlot?: FourPart | null
  onChoose?: (slot: FourPart) => void
}) {
  return (
    <div className={LESSON5_FOUR_GRID_CLASS} data-lesson5-four-grid="">
      {PANELS.map((slot) => {
        const meta = LESSON5_PANEL_META[slot]
        const versionId = panelIds[slot]
        const version = versionId ? portfolio.imageVersions.find(item => item.id === versionId) ?? null : null
        const preview = previewFor(versionPreviews, version?.id ?? null)
        const changed = highlighted?.has(slot) === true
        const active = activeSlot === slot
        return (
          <article
            key={slot}
            className={cn(
              "flex min-w-0 flex-col rounded-xl border bg-card p-2",
              active && "border-primary ring-2 ring-primary/40",
              changed && "border-amber-400",
            )}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
              <h3 className="text-sm font-bold">{meta.label}</h3>
              {changed && (
                <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                  课时 5 换过
                </span>
              )}
            </div>
            <Lesson3ZoomableImage
              status={preview.status}
              url={preview.url}
              alt={`${meta.label}画面`}
              title={meta.label}
              caption={showSentences ? sentences[slot] : undefined}
              width={preview.width}
              height={preview.height}
              frameClassName="h-56 min-h-56 bg-muted/20 object-contain sm:h-60"
              imgClassName="max-h-48 object-contain sm:max-h-52"
            />
            {showSentences && (
              <p className="mt-2.5 whitespace-pre-wrap break-words text-xs font-medium leading-relaxed text-foreground sm:text-sm">
                {sentences[slot].trim() || "（这一格还没有分镜短句）"}
              </p>
            )}
            {onChoose && (
              <button
                type="button"
                className={cn(
                  "mt-2 rounded-md border px-2 py-1.5 text-left text-xs font-medium",
                  active ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted/50",
                )}
                onClick={() => onChoose(slot)}
              >
                {active ? "已选这一格" : "选这一格"}
              </button>
            )}
          </article>
        )
      })}
    </div>
  )
}
