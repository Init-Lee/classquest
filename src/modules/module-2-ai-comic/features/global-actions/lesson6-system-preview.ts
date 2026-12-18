/**
 * 文件说明：课时 6 学生阶段快照的系统初看。
 * 职责：只核对定稿里留存的证据和调用方实际验图的结果，解释作品与反馈的任务留给教师。
 * 更新触发：三项目标、试读证据或留白规则变化时，同步更新快照和回归测试。
 */

import { MODULE2_FOUR_PARTS, type Lesson6Final } from "../../domains/portfolio/types"

export const MODULE2_LESSON6_SYSTEM_LEVELS = ["材料齐全", "待补充", "需教师判断"] as const

interface SystemLook {
  level: (typeof MODULE2_LESSON6_SYSTEM_LEVELS)[number]
  fact: string
}

export function previewModule2Lesson6SystemLook(
  final: Lesson6Final | null,
  imagesReadable: boolean,
): { expression: SystemLook; choice: SystemLook; statement: SystemLook } {
  const work = final?.work
  const check = final?.check2
  const complete = work?.draft.title.trim() && imagesReadable && MODULE2_FOUR_PARTS.every(slot =>
    work.panels[slot]?.mainAssetId && work.draft.captions[slot],
  )
  const count = MODULE2_FOUR_PARTS.filter(slot => work?.draft.captions[slot]?.text.trim()).length
  const captionFact = count === 0 ? "四格均留白" : count === 4 ? "四格均有配文" : `${count} 格有配文，${4 - count} 格留白`

  return {
    expression: complete
      ? { level: "材料齐全", fact: `标题和四张图均可读，${captionFact}。` }
      : { level: "待补充", fact: "尚未核对完整的标题、四张图和各格配文或留白。" },
    choice: check?.read && check.accepted && check.reflection.trim()
      ? { level: "需教师判断", fact: "已保存试读版、作者确认版和学生写下的试读反馈。" }
      : { level: "待补充", fact: "试读版、作者确认版或试读反馈尚不齐全。" },
    statement: final?.statement.trim()
      ? { level: "需教师判断", fact: "定稿附有作品说明，上墙和同伴互动另在 Moodle 核实。" }
      : { level: "待补充", fact: "定稿尚未附上作品说明。" },
  }
}
