/**
 * 文件说明：模块 2 课时 5「系统初看」纯函数。
 * 职责：只根据档案里已经写下的问题、两轮修改和连读说明，以及调用方已经知道的「修改前后图是否打得开」，给问题解析、创新实践、审美与表达判断各返回一个档位。档位只有「材料齐全」「待补充」「需教师判断」。Check 1 和连读说明只要写了字，就固定是「需教师判断」，不按字数或上传次数打分。
 * 更新触发：三项档位口径、Check 1 的非空规则，或两轮计入条件变化时，需要同步更新本文件与课时 5 阶段快照回归测试。
 */

import {
  listCountedLesson5Rounds,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import type { Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"

export const MODULE2_LESSON5_SYSTEM_LEVELS = ["材料齐全", "待补充", "需教师判断"] as const

export type Module2Lesson5SystemLevel = (typeof MODULE2_LESSON5_SYSTEM_LEVELS)[number]

export interface Module2Lesson5SystemLook {
  level: Module2Lesson5SystemLevel
  /** 一句事实说明，纯文本。 */
  fact: string
}

export interface Module2Lesson5SystemPreviewOptions {
  /**
   * 已计入轮次的修改前、这次尝试是否都打得开。
   * 不传时只看档案里的版本是否还在；传 false 表示调用方解码失败。
   */
  roundImagesReadable?: boolean
}

export interface Module2Lesson5SystemPreview {
  /** T1 问题解析。写了字也只能是需教师判断。 */
  problem: Module2Lesson5SystemLook
  /** T2 创新实践。两轮材料齐才是材料齐全，缺了是待补充。 */
  practice: Module2Lesson5SystemLook
  /** T3 连读结论。写了字也只能是需教师判断。 */
  judgment: Module2Lesson5SystemLook
  /** 课时 4 的 Check 1。非空固定是需教师判断，不打分。 */
  check1: Module2Lesson5SystemLook
}

const PROBLEM_NEEDS_TEACHER = "已经写下读图问题。这段话是否说清读者可能看错的地方，需要教师看过画面再判断。系统不打分。"
const PRACTICE_READY = "已经有两轮能打开的修改，每一轮都写下了实际调整。同一张图不算一轮。系统只检查材料在不在，不按上传次数打分。"
const JUDGMENT_NEEDS_TEACHER = "已经写下把四格连起来读之后的判断。这段话是否说清哪一版更清楚，需要教师看过四格再判断。系统不打分。"
const CHECK1_NEEDS_TEACHER = "已经写下 Check 1 综合说明。这段话是否说清当时的读图依据，需要教师看过四格再判断。系统不打分。"

function qualitativeLook(text: string, emptyFact: string, presentFact: string): Module2Lesson5SystemLook {
  if (text.trim() === "") return { level: "待补充", fact: emptyFact }
  return { level: "需教师判断", fact: presentFact }
}

function problemText(portfolio: Module2Portfolio): string {
  const counted = listCountedLesson5Rounds(portfolio)
  if (counted.length > 0) {
    return counted.map(round => round.iteration.problem).join("\n")
  }
  return portfolio.lesson5?.activeDraft?.problem ?? ""
}

function check1Text(portfolio: Module2Portfolio): string {
  if (portfolio.lesson5) return portfolio.lesson5.entryBaseline.check1TextSnapshot
  return portfolio.lesson4?.check1.text ?? ""
}

function previewProblem(portfolio: Module2Portfolio): Module2Lesson5SystemLook {
  if (!portfolio.lesson5) return { level: "待补充", fact: "课时 5 还没有开始。" }
  return qualitativeLook(problemText(portfolio), "还没写下这一格容易看错的地方。", PROBLEM_NEEDS_TEACHER)
}

function previewPractice(
  portfolio: Module2Portfolio,
  options: Module2Lesson5SystemPreviewOptions,
): Module2Lesson5SystemLook {
  if (!portfolio.lesson5) return { level: "待补充", fact: "课时 5 还没有开始。" }
  const counted = listCountedLesson5Rounds(portfolio)
  if (counted.length < 2) {
    return {
      level: "待补充",
      fact: `目前计入 ${counted.length} 轮。还要补齐两轮能打开的修改，并写清问题、调整、画面依据和选择理由。同一张图不算一轮，上传次数也不计分。`,
    }
  }
  if (options.roundImagesReadable === false) {
    return { level: "待补充", fact: "两轮的修改前或这次尝试有图打不开。" }
  }
  return { level: "材料齐全", fact: PRACTICE_READY }
}

function previewJudgment(portfolio: Module2Portfolio): Module2Lesson5SystemLook {
  if (!portfolio.lesson5) return { level: "待补充", fact: "课时 5 还没有开始。" }
  return qualitativeLook(
    portfolio.lesson5.readThrough.text,
    "还没写下把四格连起来读之后的判断。",
    JUDGMENT_NEEDS_TEACHER,
  )
}

function previewCheck1(portfolio: Module2Portfolio): Module2Lesson5SystemLook {
  return qualitativeLook(check1Text(portfolio), "Check 1 综合说明还没写。", CHECK1_NEEDS_TEACHER)
}

/**
 * 按 T1、T2、T3 返回。Check 1 单独给出，方便快照标明课时 4 当时的说明。
 * 写了字的问题、连读和 Check 1 都是「需教师判断」。本函数不读图片字节，也不写档案。
 */
export function previewModule2Lesson5SystemLook(
  portfolio: Module2Portfolio,
  options: Module2Lesson5SystemPreviewOptions = {},
): Module2Lesson5SystemPreview {
  return {
    problem: previewProblem(portfolio),
    practice: previewPractice(portfolio, options),
    judgment: previewJudgment(portfolio),
    check1: previewCheck1(portfolio),
  }
}
