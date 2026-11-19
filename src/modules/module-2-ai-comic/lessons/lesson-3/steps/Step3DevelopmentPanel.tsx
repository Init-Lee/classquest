/**
 * 文件说明：模块 2 课时 3 第 3 关「画出第 2 格“承”」页面组件（预计 14 分钟）。
 * 职责：挂载单格全流程工作台 Lesson3PanelWorkshop（slot="development"），在子步骤 1 左栏共同设定下方提供默认折叠的第 1 格“起”成图对照、子步骤 2 提供角色参考图与第 1 格“起”双图并排下载、子步骤 3 支持双参考图核对勾选，引导学生走完第 2 格“承”的 4 个子步骤，满足 G3 门禁并落盘后进入第 4 关检查前后衔接。
 * 更新触发：当第 3 关「承」的独立关卡外壳、挂载参数或额外教学引导变化时，需要同步更新本文件。
 */

import { Lesson3PanelWorkshop } from "@/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3PanelWorkshop"

export default function Step3DevelopmentPanel() {
  return <Lesson3PanelWorkshop slot="development" />
}
