/**
 * 文件说明：第 1 关教师专用投影层。
 * 职责：沿用第一关已解码的四图，在独立副本中切版、改字和试读。关闭后回到原处。
 * 更新触发：投影入口、演示重置或弹层返回方式变化时同步核对。
 */

import { useLayoutEffect, useRef, useState } from "react"
import { Projector, RotateCcw, X } from "lucide-react"
import { Button } from "@/shared/ui/button"
import type { Lesson6Sample } from "./teacher-sample"
import type { Version } from "./Lesson6Controls"
import { Lesson6Demo } from "./Lesson6Demo"

export function Lesson6Projection({ sample, version, shortened, close }: {
  sample: Lesson6Sample
  version: Version
  shortened: boolean
  close: () => void
}) {
  const stage = useRef<HTMLDialogElement>(null)
  const [edition, setEdition] = useState(0)

  useLayoutEffect(() => {
    const dialog = stage.current!
    const previous = document.body.style.overflow
    const { scrollX, scrollY } = window
    document.body.style.overflow = "hidden"
    dialog.showModal()
    return () => {
      dialog.close()
      document.body.style.overflow = previous
      window.scrollTo(scrollX, scrollY)
    }
  }, [])

  return (
    <dialog aria-labelledby="lesson6-projection-title" ref={stage}
      onCancel={event => {
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        close()
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none flex-col overflow-y-auto overscroll-contain bg-white text-slate-900 open:flex">
      <header className="flex shrink-0 items-center gap-2 border-b px-3 py-3 sm:gap-4 sm:px-6">
        <h2 id="lesson6-projection-title" className="flex items-center gap-2 text-base font-bold sm:text-xl">
          <Projector className="size-5 text-primary" />投影演示
        </h2>
        <span className="hidden border-l pl-4 text-sm font-medium text-slate-600 sm:block">课时 6 · 第 1 关</span>
        <div className="ml-auto flex items-center gap-1 sm:gap-3">
          <Button type="button" variant="ghost" aria-label="重置示例" onClick={() => setEdition(n => n + 1)}
            className="px-2 text-slate-600 sm:px-3">
            <RotateCcw className="size-4" /><span className="hidden sm:inline">重置示例</span>
          </Button>
          <Button type="button" variant="outline" onClick={close} className="px-2 sm:px-4">
            <X className="size-4" />关闭投影
          </Button>
        </div>
      </header>
      <Lesson6Demo key={edition} sample={sample} initialVersion={edition ? "A" : version} shortened={!edition && shortened} />
    </dialog>
  )
}
