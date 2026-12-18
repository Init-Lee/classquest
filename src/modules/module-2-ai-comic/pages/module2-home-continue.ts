/**
 * 文件说明：模块 2 首页中间主按钮的续学状态计算纯函数。
 * 职责：按六课的实际进度决定首页主按钮文案、跳转路径与当前关卡提示。课时 5 仍待补时保留原有入口，课时 6 可从旁边独立进入。
 * 更新触发：当首页主按钮文案、续学关卡定位规则、课时完成口径或后续课时开放范围变化时，需要同步更新本文件与 module2-home-continue.regression.test.ts。
 */

import type { Lesson6Navigation } from "@/modules/module-2-ai-comic/domains/portfolio/lesson6-navigation"
import {
  computeModule2Lesson1Gates,
  getModule2Lesson1FurthestStep,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
import {
  computeModule2Lesson2Gates,
  getModule2Lesson2FurthestStep,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  computeModule2Lesson3Gates,
  getModule2Lesson3FurthestStep,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  computeModule2Lesson4Gates,
  getModule2Lesson4FurthestStep,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import { computeModule2Lesson5Completed } from "@/modules/module-2-ai-comic/domains/portfolio/lesson5-selectors"
import { getModule2Lesson5ResumeStep } from "@/modules/module-2-ai-comic/lessons/lesson-5/guards"
import {
  MODULE2_FOUR_PARTS,
  type Module2Portfolio,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"

export interface Module2HomeContinue {
  label:
    | "开始课时 1"
    | "继续学习"
    | "查看课时 1"
    | "开始课时 2"
    | "查看课时 2"
    | "开始课时 3"
    | "查看课时 3"
    | "开始课时 4"
    | "开始课时 5"
    | "查看课时 5"
    | "继续课时 5"
    | Lesson6Navigation["label"]
  path: string
  /** 进行中时说明当前关；还没开始或本课已完成时为空。 */
  hint: string | null
}

function lesson1StepPath(step: number): string {
  return `/module/2/lesson/1/step/${step}`
}

/** 第 1 关有没有留下真实内容。空草稿和只改过完成标记都不算开始。 */
function hasModule2Lesson1Started(portfolio: Module2Portfolio): boolean {
  if (getModule2Lesson1FurthestStep(portfolio) > 1) return true
  if (portfolio.sourceSnapshot || portfolio.sourceImportDraft || portfolio.sourceHistory.length > 0) return true
  if (portfolio.lesson1.sampleViewed || portfolio.lesson1.sampleObservation.trim() !== "") return true
  const { student, storyboard, visualDirection } = portfolio
  if (student.clazz.trim() !== "" || student.studentName.trim() !== "" || student.classSeatCode.trim() !== "") return true
  if (MODULE2_FOUR_PARTS.some(part => storyboard.frames[part].sceneSentence.trim() !== "")) return true
  if (visualDirection.reason.trim() !== "" || visualDirection.words.some(word => word.trim() !== "")) return true
  if (portfolio.assetIds.length > 0 || portfolio.imageVersions.length > 0) return true
  return false
}

/** 首页中间主按钮。第五课完成且四图核验通过时续到课时 6 或我的漫画。 */
export function resolveModule2HomeContinue(portfolio: Module2Portfolio | null, lesson6Nav?: Lesson6Navigation): Module2HomeContinue {
  if (lesson6Nav?.canEnter) {
    if (lesson6Nav.lesson5Completed) return { label: lesson6Nav.label, path: lesson6Nav.path, hint: lesson6Nav.previewLabel }
    const step = portfolio?.lesson5 ? getModule2Lesson5ResumeStep(portfolio) : 1
    return {
      label: portfolio?.lesson5 ? "继续课时 5" : "开始课时 5",
      path: "/module/2/lesson/5/step/" + step, hint: lesson6Nav.lesson5Hint,
    }
  }
  if (computeModule2Lesson5Completed(portfolio)) {
    return { label: "查看课时 5", path: "/module/2/lesson/5/step/5", hint: null }
  }
  if (portfolio?.lesson5) {
    const step = getModule2Lesson5ResumeStep(portfolio)
    return {
      label: "继续学习",
      path: `/module/2/lesson/5/step/${step}`,
      hint: `当前在课时 5 第 ${step} 关`,
    }
  }
  if (computeModule2Lesson4Gates(portfolio).completed) {
    return { label: "开始课时 5", path: "/module/2/lesson/5/step/1", hint: null }
  }
  if (portfolio?.lesson4) {
    const step = getModule2Lesson4FurthestStep(portfolio)
    return {
      label: "继续学习",
      path: `/module/2/lesson/4/step/${step}`,
      hint: `当前在课时 4 第 ${step} 关`,
    }
  }
  if (computeModule2Lesson3Gates(portfolio).completed) {
    return { label: "开始课时 4", path: "/module/2/lesson/4", hint: null }
  }
  if (portfolio?.lesson3) {
    const step = getModule2Lesson3FurthestStep(portfolio)
    return {
      label: "继续学习",
      path: `/module/2/lesson/3/step/${step}`,
      hint: `当前在课时 3 第 ${step} 关`,
    }
  }
  if (computeModule2Lesson2Gates(portfolio).completed) {
    return { label: "开始课时 3", path: "/module/2/lesson/3", hint: null }
  }
  if (portfolio?.lesson2) {
    const step = getModule2Lesson2FurthestStep(portfolio)
    return {
      label: "继续学习",
      path: `/module/2/lesson/2/step/${step}`,
      hint: `当前在课时 2 第 ${step} 关`,
    }
  }
  if (computeModule2Lesson1Gates(portfolio).completed) {
    return { label: "开始课时 2", path: "/module/2/lesson/2", hint: null }
  }
  if (!portfolio || !hasModule2Lesson1Started(portfolio)) {
    return { label: "开始课时 1", path: lesson1StepPath(1), hint: null }
  }
  const step = getModule2Lesson1FurthestStep(portfolio)
  return {
    label: "继续学习",
    path: lesson1StepPath(step),
    hint: `当前在课时 1 第 ${step} 关`,
  }
}
