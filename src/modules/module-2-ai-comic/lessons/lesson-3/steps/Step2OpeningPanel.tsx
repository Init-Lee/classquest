/**
 * 文件说明：模块 2 课时 3 第 2 关「画出第 1 格“起”」页面组件（预计 14 分钟）。
 * 职责：挂载单格全流程工作台 Lesson3PanelWorkshop（slot="opening"），引导学生一次专注走完第 1 格“起”的 4 个子步骤（1. 画面与提示词 → 2. 外部工具生成 → 3. 添加图片并核对 → 4. 选定本格画面），满足 G2 门禁并落盘后进入第 3 关画“承”。
 * 更新触发：当第 2 关「起」的独立关卡外壳、挂载参数或额外教学引导变化时，需要同步更新本文件。
 */

import { Lesson3PanelWorkshop } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3PanelWorkshop"

export default function Step2OpeningPanel() {
  return <Lesson3PanelWorkshop slot="opening" />
}
