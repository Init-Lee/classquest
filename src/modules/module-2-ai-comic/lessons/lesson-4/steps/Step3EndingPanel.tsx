/**
 * 文件说明：模块 2 课时 4 第 3 关「画出第 4 格“合”」页面入口组件（18—31 分钟）。
 * 职责：在第 2 关「转」达成后，承载第 4 格「合」的四子步折叠工作台 Lesson4PanelWorkshop（初始优先参照第 3 格「转」，最多支持 4 项参考图来源单张下载与互斥核对）。
 * 更新触发：当第 3 关挂载参数或外层版式变化时，需要同步更新本文件。
 */

import { Lesson4PanelWorkshop } from "@/modules/module-2-ai-comic/lessons/lesson-4/components/Lesson4PanelWorkshop"

export default function Step3EndingPanel() {
  return <Lesson4PanelWorkshop slot="ending" />
}
