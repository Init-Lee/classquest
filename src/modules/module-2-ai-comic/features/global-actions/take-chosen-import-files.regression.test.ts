/**
 * 文件说明：模块 2 导入学习包点击选文件的回归测试。
 * 职责：锁定点击选中的文件在清空选择框之后仍然留下来，并交给和拖拽相同的读取。
 * 更新触发：点击选文件、清空 input，或预览读取的入口变化时，需要同步更新本文件。
 */

import { describe, expect, it } from "vitest"
import { takeChosenImportFiles } from "@/modules/module-2-ai-comic/features/global-actions/take-chosen-import-files"

function liveFileInput(files: File[]) {
  const bag = [...files]
  return {
    get files(): FileList {
      return {
        length: bag.length,
        item: (index: number) => bag[index] ?? null,
        *[Symbol.iterator]() {
          yield* bag
        },
      } as FileList
    },
    get value() {
      return bag.length > 0 ? bag[0].name : ""
    },
    set value(next: string) {
      if (next === "") bag.length = 0
    },
  }
}

describe("导入学习包点击选文件", () => {
  it("清空选择框后仍保留刚选中的文件，供同一套读取进入预览", () => {
    const file = new File([Uint8Array.from([0x50, 0x4b])], "模块2_学习包.cqpack")
    const input = liveFileInput([file])
    const chosen = takeChosenImportFiles(input)
    expect(chosen).toEqual([file])
    expect(chosen[0].name).toBe("模块2_学习包.cqpack")
    expect(input.files.length).toBe(0)
  })

  it("点击处理把抄下来的文件交给 readImportFile，拖拽仍直接读取", () => {
    const sources = import.meta.glob("./Module2GlobalActions.tsx", { query: "?raw", import: "default", eager: true }) as Record<string, string>
    const code = sources["./Module2GlobalActions.tsx"]
    const handleFile = code.slice(code.indexOf("const handleFile"), code.indexOf("const handleDragOver"))
    const handleDrop = code.slice(code.indexOf("const handleDrop"), code.indexOf("const confirmImport"))
    expect(handleFile).toContain("takeChosenImportFiles(event.target)")
    expect(handleFile).toContain("readImportFile(selected[0])")
    expect(handleFile).not.toContain("event.target.value")
    expect(handleDrop).toContain("readImportFile(files[0])")
    expect(handleDrop).not.toContain("takeChosenImportFiles")
  })
})
