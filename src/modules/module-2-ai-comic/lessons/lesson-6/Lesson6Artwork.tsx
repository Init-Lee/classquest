/**
 * 文件说明：课时 6 学生作品的整页预览、选格和纯作品试读。
 * 职责：只绘制公开文字与已就绪的四张图片，选框与键盘焦点留在画布外。
 * 更新触发：作品比例、格子位置或选格交互变化时同步核对。
 */

import { useLayoutEffect, useRef, type KeyboardEvent } from "react"
import { cn } from "@/shared/utils/cn"
import { MODULE2_FOUR_PARTS, type FourPart, type Lesson6VisibleDraft } from "../../domains/portfolio/types"
import { COMIC_HEIGHT, COMIC_WIDTH, comicPanelRect, drawLesson6Artwork } from "../../features/comic-export/comic-canvas"
import styles from "./Lesson6Artwork.module.css"

type ArtworkProps = {
  draft: Lesson6VisibleDraft
  images: readonly ImageBitmap[]
  selected?: FourPart
  onSelect?: (slot: FourPart) => void
  className?: string
  draw?: typeof drawLesson6Artwork
}

const panelNames = ["起", "承", "转", "合"]

export function Lesson6Artwork({ draft, images, selected, onSelect, className, draw = drawLesson6Artwork }: ArtworkProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  useLayoutEffect(() => {
    if (canvas.current) draw(canvas.current, draft, images)
  }, [draft, images, draw])

  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!onSelect || event.altKey || event.ctrlKey || event.metaKey) return
    const next: Record<string, number> = {
      ArrowLeft: index - 1, ArrowRight: index + 1, ArrowUp: index - 2, ArrowDown: index + 2,
      Home: 0, End: 3,
    }
    const target = next[event.key]
    if (target === undefined) return
    event.preventDefault()
    event.stopPropagation()
    if (!MODULE2_FOUR_PARTS[target]) return
    buttons.current[target]?.focus()
    onSelect(MODULE2_FOUR_PARTS[target])
  }

  const label = [draft.title, draft.byline, ...MODULE2_FOUR_PARTS.map(slot => draft.captions[slot].text)]
    .filter(text => text.trim()).join("　")
  return (
    <div className={cn(styles.paper, className)} style={{ aspectRatio: `${COMIC_WIDTH} / ${COMIC_HEIGHT}` }}>
      <canvas ref={canvas} width={COMIC_WIDTH} height={COMIC_HEIGHT} role="img"
        aria-label={label || "四格漫画"} className={styles.canvas} />
      {onSelect && MODULE2_FOUR_PARTS.map((slot, index) => {
        const { x, y, width, height } = comicPanelRect(index)
        return (
          <button key={slot} type="button" className={styles.panel}
            ref={node => { buttons.current[index] = node }}
            aria-label={`选择第 ${index + 1} 格 ${panelNames[index]}`} aria-pressed={selected === slot}
            onClick={() => onSelect(slot)} onKeyDown={event => move(event, index)}
            style={{
              left: x / COMIC_WIDTH * 100 + "%", top: y / COMIC_HEIGHT * 100 + "%",
              width: width / COMIC_WIDTH * 100 + "%", height: height / COMIC_HEIGHT * 100 + "%",
            }}>
            <span aria-hidden="true" className={styles.badge}>{index + 1}</span>
          </button>
        )
      })}
    </div>
  )
}
