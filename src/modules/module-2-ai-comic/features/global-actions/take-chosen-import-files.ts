/**
 * 文件说明：模块 2 导入学习包时，从点击的文件框取出选中文件。
 * 职责：先复制选中的 File，再清空 input。点击之后把这份 File 交给和拖拽相同的读取。
 * 更新触发：点击选文件后要清空选择框，或文件列表的读取顺序变化时，需要同步更新本文件。
 */

/** 文件列表是活的。先把 value 清掉，刚选中的文件会一起消失，预览不会出现，也没有提示。 */
export function takeChosenImportFiles(input: { files: FileList | null; value: string }): File[] {
  const chosen = Array.from(input.files ?? [])
  input.value = ""
  return chosen
}
