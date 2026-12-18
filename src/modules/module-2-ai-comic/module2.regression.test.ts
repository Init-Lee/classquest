/**
 * 文件说明：模块 2 骨架、六课时注册表与门禁回归测试。
 * 职责：验证六课时注册表的两种访问条件、六课时顶部进度状态、课时 1 关卡门禁（按真实 gate 放行、教师全开）、四关进度状态、教师口令、开发测试页只在开发环境注册、第 1 关不再挂练习页，以及模块不 import 其他模块业务代码。
 * 更新触发：模块 2 课时开放范围、访问规则、关卡门禁、进度状态、教师口令、练习入口或模块边界规则变化时，需要同步更新本文件。
 */

import { describe, expect, it } from "vitest"
import {
  canAccessModule2Lesson,
  isModule2LessonAvailable,
  isModule2PreviousLessonComplete,
  MODULE2_LESSON_REGISTRY,
} from "@/modules/module-2-ai-comic/app/lesson-registry"
import { buildModule2TopProgressItems } from "@/modules/module-2-ai-comic/app/layout/module2-top-progress-state"
import {
  canEnterModule2Lesson1Step,
  getModule2Lesson1RouteRedirect,
  isModule2Lesson1StepComplete,
  isValidModule2Lesson1Step,
} from "@/modules/module-2-ai-comic/lessons/lesson-1/guards"
import { buildModule2InnerStepItems } from "@/modules/module-2-ai-comic/features/progress-ui/inner-step-progress-state"
import { verifyModule2TeacherPassphrase } from "@/modules/module-2-ai-comic/constants/teacher-passphrase"
import { addModule2ImageVersion, buildModule2Lesson2ImageVersion } from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import { setModule2SceneSentence } from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
import {
  confirmModule2Lesson2Appearance,
  confirmModule2Lesson2Character,
  confirmModule2Lesson2ReferenceReview,
  confirmModule2Lesson2SharedSettings,
  initializeModule2Lesson2,
  markModule2Lesson2PalettePromptCopied,
  selectModule2Lesson2ReferenceVersion,
  setModule2Lesson2CharacterLabel,
  setModule2Lesson2CharacterTraits,
  setModule2Lesson2Palette,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import { initializeModule2Lesson3 } from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import { createNewModule2Portfolio, type Module2Portfolio } from "@/modules/module-2-ai-comic/domains/portfolio/types"

const NOW = "2026-10-25T10:00:00.000Z"
const REF_ASSET = `sha256:${"ab".repeat(32)}`

/** 真实确认来源、观察、四句与视觉方向的课时一完成档案（不靠 completed 标记）。 */
function lesson1Done(): Module2Portfolio {
  const base = createNewModule2Portfolio({ clazz: "初一（2）班", studentName: "王芳", classSeatCode: "0205" }, NOW)
  const parts = { opening: "起", development: "承", turn: "转", ending: "合" }
  return {
    ...base,
    sourceSnapshot: {
      id: "src-1", origin: "classquest-html-v1", filename: "小说.html", sourceFileSha256: null, importedAt: NOW,
      studentConfirmedAt: NOW, sourceConfirmedAt: null, student: { ...base.student }, storyTitle: "题目", parts,
      isTeachingSample: false, importNote: "",
    },
    lesson1: { ...base.lesson1, sampleViewed: true, sampleObservation: "观察" },
    storyboard: {
      sourceSnapshotId: "src-1",
      frames: { opening: { sceneSentence: "a" }, development: { sceneSentence: "b" }, turn: { sceneSentence: "c" }, ending: { sceneSentence: "d" } },
      confirmedAt: NOW,
    },
    visualDirection: { words: ["冷暖", "线条"], reason: "理由", referenceStyleId: null, confirmedAt: NOW },
  }
}

function lesson2Done(): Module2Portfolio {
  const init = initializeModule2Lesson2(lesson1Done(), NOW)
  if (!init.ok) throw new Error(init.reason)
  let p = init.portfolio
  const r1 = setModule2Lesson2CharacterLabel(p, "阿禾")
  if (!r1.ok) throw new Error(r1.reason)
  const r2 = setModule2Lesson2CharacterTraits(r1.portfolio, ["短发", "深蓝外套", "运动鞋"])
  if (!r2.ok) throw new Error(r2.reason)
  const r3 = confirmModule2Lesson2Character(r2.portfolio, NOW)
  if (!r3.ok) throw new Error(r3.reason)
  const r4 = setModule2Lesson2Palette(r3.portfolio, [
    { hex: "#152238", label: "夜蓝" },
    { hex: "#F4F7FB", label: "亮白" },
    { hex: "#5A6570", label: "灰影" },
  ])
  if (!r4.ok) throw new Error(r4.reason)
  const r5 = markModule2Lesson2PalettePromptCopied(r4.portfolio, NOW)
  if (!r5.ok) throw new Error(r5.reason)
  const r6 = confirmModule2Lesson2Appearance(r5.portfolio, NOW)
  if (!r6.ok) throw new Error(r6.reason)
  p = r6.portfolio
  const refVer = buildModule2Lesson2ImageVersion({
    id: "ref-v1",
    slot: "character-reference",
    sourceSnapshotId: "src-1",
    mainAssetId: REF_ASSET,
    originalAssetId: REF_ASSET,
    prompt: "角色参考提示词",
    referenceAssetIds: [],
    createdAt: NOW,
    toolLabel: "",
    note: "",
    lesson2Context: {
      sourceSnapshotId: "src-1",
      storyboardSnapshot: { opening: "a", development: "b", turn: "c", ending: "d" },
      settingsSnapshot: {
        characterLabel: "阿禾",
        traits: ["短发", "深蓝外套", "运动鞋"],
        visualWords: ["冷暖", "线条"],
        paletteHexes: ["#152238", "#F4F7FB", "#5A6570"],
        referenceStyleId: null,
        supportingNote: "",
      },
    },
  })
  p = addModule2ImageVersion(p, refVer).portfolio
  const r7 = selectModule2Lesson2ReferenceVersion(p, "ref-v1")
  if (!r7.ok) throw new Error(r7.reason)
  const r8 = confirmModule2Lesson2ReferenceReview(r7.portfolio, {
    featuresVisible: true,
    noObviousConflict: true,
    reusableForLaterFrames: true,
    choiceReason: "清晰可用",
  }, NOW)
  if (!r8.ok) throw new Error(r8.reason)
  const r9 = confirmModule2Lesson2SharedSettings(r8.portfolio, NOW)
  if (!r9.ok) throw new Error(r9.reason)
  return r9.portfolio
}

function lesson1StepOneOnly(): Module2Portfolio {
  const done = lesson1Done()
  return { ...done, lesson1: { ...done.lesson1, sampleViewed: false } }
}

describe("模块 2 六课时注册表", () => {
  it("六课时均已开放，课时 6 默认入口为第 1 关", () => {
    expect(MODULE2_LESSON_REGISTRY.map(lesson => lesson.id)).toEqual([1, 2, 3, 4, 5, 6])
    expect(MODULE2_LESSON_REGISTRY.filter(lesson => lesson.available).map(lesson => lesson.id)).toEqual([1, 2, 3, 4, 5, 6])
    expect(MODULE2_LESSON_REGISTRY[0].title).toBe("小说怎样变成漫画")
    expect(MODULE2_LESSON_REGISTRY[1].path).toBe("/module/2/lesson/2")
    expect(MODULE2_LESSON_REGISTRY[2].path).toBe("/module/2/lesson/3")
    expect(MODULE2_LESSON_REGISTRY[3].path).toBe("/module/2/lesson/4")
    expect(MODULE2_LESSON_REGISTRY[4].available).toBe(true)
    expect(MODULE2_LESSON_REGISTRY[4].path).toBe("/module/2/lesson/5/step/1")
    expect(MODULE2_LESSON_REGISTRY[5].path).toBe("/module/2/lesson/6/step/1")
    expect(MODULE2_LESSON_REGISTRY[5].title).toBe("完成我的漫画")
  })

  it("课时 1 无需档案即可进入（不要求先登记身份）", () => {
    expect(canAccessModule2Lesson(null, 1)).toBe(true)
  })

  it("“已开放”与“前一课已完成”是两个独立条件", () => {
    expect(isModule2LessonAvailable(2)).toBe(true)
    expect(isModule2LessonAvailable(3)).toBe(true)
    expect(isModule2LessonAvailable(4)).toBe(true)
    expect(isModule2LessonAvailable(5)).toBe(true)
    expect(isModule2LessonAvailable(6)).toBe(true)
    expect(canAccessModule2Lesson(null, 6)).toBe(false)
    expect(isModule2PreviousLessonComplete(lesson1Done(), 2)).toBe(true)
    expect(canAccessModule2Lesson(null, 2)).toBe(false)
    expect(canAccessModule2Lesson(lesson1Done(), 2)).toBe(true)
    expect(canAccessModule2Lesson(lesson1Done(), 3)).toBe(false)
    expect(canAccessModule2Lesson(lesson2Done(), 3)).toBe(true)
    expect(canAccessModule2Lesson(lesson2Done(), 4)).toBe(false)
  })

  it("教师模式可进入课时 6，课卡和顶部均指向第 1 关", () => {
    expect(canAccessModule2Lesson(null, 1, true)).toBe(true)
    expect(canAccessModule2Lesson(null, 2, true)).toBe(true)
    expect(canAccessModule2Lesson(null, 3, true)).toBe(true)
    expect(canAccessModule2Lesson(null, 4, true)).toBe(true)
    expect(canAccessModule2Lesson(null, 5, true)).toBe(true)
    expect(canAccessModule2Lesson(null, 6, true)).toBe(true)
    expect(buildModule2TopProgressItems(null, 0, true)[5]).toMatchObject({
      clickable: true, target: "/module/2/lesson/6/step/1", status: "available",
    })
    expect(buildModule2TopProgressItems(null, 6, true)[5].status).toBe("current")
    for (const lessonId of [7, 0]) {
      expect(canAccessModule2Lesson(null, lessonId, true)).toBe(false)
    }
  })
})

describe("模块 2 顶部课时进度", () => {
  it("无档案时课时 1 可进入，课时 2—6 未解锁", () => {
    const items = buildModule2TopProgressItems(null, 0)
    expect(items[0]).toMatchObject({ status: "available", target: "/module/2/lesson/1/step/1", clickable: true })
    expect(items[1]).toMatchObject({ status: "locked", statusLabel: "未解锁", clickable: false, target: null })
    expect(items[2]).toMatchObject({ status: "locked", statusLabel: "未解锁", clickable: false, target: null })
    expect(items[3]).toMatchObject({ status: "locked", statusLabel: "未解锁", clickable: false, target: null })
    expect(items[4]).toMatchObject({ status: "locked", statusLabel: "未解锁", clickable: false, target: null })
    expect(items[5]).toMatchObject({ status: "locked", statusLabel: "未解锁", clickable: false, target: null })
  })

  it("完成课时 1 后课时 2 可进入、课时 3 仍未解锁；完成课时 2 后课时 3 可进入；课时 4—6 未解锁", () => {
    expect(buildModule2TopProgressItems(null, 1)[0].status).toBe("current")
    const afterL1 = buildModule2TopProgressItems(lesson1Done(), 1)
    expect(afterL1[0]).toMatchObject({ status: "completed", clickable: true })
    expect(afterL1[1]).toMatchObject({ status: "available", statusLabel: "可进入", clickable: true, target: "/module/2/lesson/2" })
    expect(afterL1[2]).toMatchObject({ status: "locked", statusLabel: "未解锁", clickable: false, target: null })
    expect(afterL1[3]).toMatchObject({ status: "locked", statusLabel: "未解锁", clickable: false })
    expect(afterL1[4]).toMatchObject({ status: "locked", statusLabel: "未解锁", clickable: false })
    expect(afterL1[5]).toMatchObject({ status: "locked", statusLabel: "未解锁", clickable: false })

    const afterL2 = buildModule2TopProgressItems(lesson2Done(), 2)
    expect(afterL2[1]).toMatchObject({ status: "completed", clickable: true })
    expect(afterL2[2]).toMatchObject({ status: "available", statusLabel: "可进入", clickable: true, target: "/module/2/lesson/3" })
    expect(afterL2[3]).toMatchObject({ status: "locked", statusLabel: "未解锁", clickable: false })
    expect(afterL2[4]).toMatchObject({ status: "locked", statusLabel: "未解锁", clickable: false })
    expect(afterL2[5]).toMatchObject({ status: "locked", statusLabel: "未解锁", clickable: false })
  })

  it("课时 2 / 课时 3 已经开始后，前课改动也不会把已开始课时锁在门外", () => {
    const startedL3 = initializeModule2Lesson3(lesson2Done(), NOW)
    if (!startedL3.ok) throw new Error(startedL3.reason)
    const changed = setModule2SceneSentence(startedL3.portfolio, "turn", "", NOW)
    expect(changed.lesson1.completed).toBe(false)
    expect(canAccessModule2Lesson(changed, 2)).toBe(true)
    expect(canAccessModule2Lesson(changed, 3)).toBe(true)
    expect(buildModule2TopProgressItems(changed, 3)[2].clickable).toBe(true)
    expect(buildModule2TopProgressItems(changed, 3)[3].status).toBe("locked")
    expect(buildModule2TopProgressItems(changed, 3)[4].status).toBe("locked")
    expect(buildModule2TopProgressItems(changed, 3)[5].status).toBe("locked")
  })
})

describe("模块 2 课时 1 关卡门禁", () => {
  it("空档案只能进入第 1 关，越级回到第 1 关", () => {
    for (const portfolio of [null, createNewModule2Portfolio()]) {
      expect(canEnterModule2Lesson1Step(portfolio, 1)).toBe(true)
      for (const stepId of [2, 3, 4]) {
        expect(canEnterModule2Lesson1Step(portfolio, stepId)).toBe(false)
        expect(getModule2Lesson1RouteRedirect(portfolio, stepId)).toBe("/module/2/lesson/1/step/1")
      }
      expect(getModule2Lesson1RouteRedirect(portfolio, 1)).toBeNull()
    }
  })

  it("按真实 gate 逐关放行，越级回到最远可进关", () => {
    const stepOne = lesson1StepOneOnly()
    expect(canEnterModule2Lesson1Step(stepOne, 2)).toBe(true)
    expect(canEnterModule2Lesson1Step(stepOne, 3)).toBe(false)
    expect(getModule2Lesson1RouteRedirect(stepOne, 4)).toBe("/module/2/lesson/1/step/2")
    expect(isModule2Lesson1StepComplete(stepOne, 1)).toBe(true)
    expect(isModule2Lesson1StepComplete(stepOne, 2)).toBe(false)
    const done = lesson1Done()
    expect([1, 2, 3, 4].every(stepId => canEnterModule2Lesson1Step(done, stepId))).toBe(true)
    expect([1, 2, 3, 4].every(stepId => isModule2Lesson1StepComplete(done, stepId))).toBe(true)
  })

  it("伪造 completed:true 不能解锁后续关", () => {
    const forged = createNewModule2Portfolio()
    forged.lesson1 = { ...forged.lesson1, step: 4, step1Completed: true, step2Completed: true, step3Completed: true, step4Completed: true, completed: true }
    expect(canEnterModule2Lesson1Step(forged, 2)).toBe(false)
  })

  it("L08 改写四句后第 4 关重新上锁，不相信仍写着的 completed", () => {
    const next = setModule2SceneSentence(lesson1Done(), "turn", "", NOW)
    expect(next.lesson1.completed).toBe(false)
    expect(canEnterModule2Lesson1Step(next, 4)).toBe(false)
    expect(canEnterModule2Lesson1Step(next, 3)).toBe(true)
    expect(getModule2Lesson1RouteRedirect(next, 4)).toBe("/module/2/lesson/1/step/3")
    expect(isModule2Lesson1StepComplete(next, 3)).toBe(false)
  })

  it("教师模式四关全开，但无效关卡仍拒绝", () => {
    for (const stepId of [1, 2, 3, 4]) {
      expect(canEnterModule2Lesson1Step(null, stepId, true)).toBe(true)
      expect(getModule2Lesson1RouteRedirect(null, stepId, true)).toBeNull()
    }
    expect(isValidModule2Lesson1Step(5)).toBe(false)
    expect(isValidModule2Lesson1Step(Number.NaN)).toBe(false)
    expect(canEnterModule2Lesson1Step(null, 5, true)).toBe(false)
  })
})

describe("模块 2 课时内四关进度", () => {
  it("区分完成、当前、可回看和锁定，并限制点击", () => {
    const steps = [1, 2, 3, 4].map(id => ({ id, label: `第 ${id} 关` }))
    const items = buildModule2InnerStepItems(steps, 2, [1], [1, 2, 3])
    expect(items.map(item => item.status)).toEqual(["completed", "current", "accessible", "locked"])
    expect(items.map(item => item.clickable)).toEqual([true, false, true, false])
  })
})

describe("模块 2 教师口令与模块边界", () => {
  it("口令与模块 1/4 口径一致，且严格比对", () => {
    expect(verifyModule2TeacherPassphrase("xnwy")).toBe(true)
    expect(verifyModule2TeacherPassphrase(" xnwy")).toBe(false)
    expect(verifyModule2TeacherPassphrase("")).toBe(false)
  })

  it("模块 2 源码不 import 其他模块业务代码", () => {
    const sources = import.meta.glob(["./**/*.ts", "./**/*.tsx"], { query: "?raw", import: "default", eager: true }) as Record<string, string>
    const offenders = Object.entries(sources)
      .filter(([path]) => !path.endsWith(".regression.test.ts"))
      .filter(([, code]) => /from\s+["']@\/modules\/(?!module-2-ai-comic\/)/.test(code))
      .map(([path]) => path)
    expect(Object.keys(sources).length).toBeGreaterThan(10)
    expect(offenders).toEqual([])
  })

  it("第 1 关不再挂练习页，样例只留在第 2 关", () => {
    const sources = import.meta.glob(
      ["./lessons/lesson-1/**/*.ts", "./lessons/lesson-1/**/*.tsx"],
      { query: "?raw", import: "default", eager: true },
    ) as Record<string, string>
    const offenders = Object.entries(sources)
      .filter(([, code]) => /\/module\/2\/lesson\/1\/practice|Lesson1PracticePage|练习入口|打开练习|去练习/.test(code))
      .map(([path]) => path)
    expect(Object.keys(sources).length).toBeGreaterThan(5)
    expect(offenders).toEqual([])
    expect(sources["./lessons/lesson-1/components/Lesson1PracticePage.tsx"]).toBeUndefined()
    expect(sources["./lessons/lesson-1/steps/Step2ReadSample.tsx"]).toContain("看懂改编样例")
    expect(sources["./lessons/lesson-1/guards.ts"]).toContain("请先在第 1 关导入并确认你的小说。")
  })

  it("课时 6 正式入口按师生模式选页，黄条和开发地址均不单独提供投影", () => {
    const sources = import.meta.glob(["./routes.tsx", "./app/layout/Module2Shell.tsx"], {
      query: "?raw", import: "default", eager: true,
    }) as Record<string, string>
    const routes = sources["./routes.tsx"]
    expect(routes).toContain('const Lesson6TeacherPreview = lazy(() => import("./lessons/lesson-6/Lesson6TeacherPreview"))')
    expect(routes).toContain('const Lesson6TeacherMemory = lazy(() => import("./lessons/lesson-6/lesson6-teacher-context"))')
    expect(routes).toContain('<Route path="lesson/6" element={<Lesson6 />} />')
    expect(routes).toContain('<Route path="lesson/6/step/:step" element={<Lesson6 />} />')
    expect(routes).toContain("isTeacherMode ? Lesson6TeacherPreview : Lesson6StudentPreview")
    expect(routes).not.toContain("dev/lesson-6")
    expect(sources["./app/layout/Module2Shell.tsx"]).not.toMatch(/dev\/lesson-6|课时 6 漫画演示|投影演示|课时 6 还没开放/)
  })

  it("开发测试页只在 import.meta.env.DEV 下注册", () => {
    const routes = import.meta.glob("./routes.tsx", { query: "?raw", import: "default", eager: true }) as Record<string, string>
    const code = routes["./routes.tsx"]
    expect(code).toMatch(/import\.meta\.env\.DEV \? lazy\(\(\) => import\("\.\/pages\/dev\/Module2AssetsDevPage"\)\) : null/)
    expect(code).toContain('{Module2AssetsDevPage && <Route path="dev/assets"')
  })
})
