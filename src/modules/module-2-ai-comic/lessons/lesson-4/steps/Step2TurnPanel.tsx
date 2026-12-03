/**
 * 文件说明：模块 2 课时 4 第 2 关「画出第 3 格“转”」页面入口组件（5—18 分钟）。
 * 职责：承载第 3 格「转」的四子步折叠工作台 Lesson4PanelWorkshop（画面与提示词 -> 外部工具生成 -> 添加图片并核对 -> 选定本格画面）。
 * 更新触发：当第 2 关挂载参数或外层版式变化时，需要同步更新本文件。
 */

import { Lesson4PanelWorkshop } from "@/modules/module-2-ai-comic/lessons/lesson-4/components/Lesson4PanelWorkshop"

export default function Step2TurnPanel() {
  return <Lesson4PanelWorkshop slot="turn" />
}
