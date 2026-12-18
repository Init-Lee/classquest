/**
 * 文件说明：模块 2 档案运行时校验器回归测试。
 * 职责：锁定合法空草稿与空字段候选可通过、v2 迁到当前版本、历史 v3 全量字段白名单无损保留、浏览器 IndexedDB 结构化克隆 undefined 键兼容、早期 v4 开发态残留草稿无损归一化与隔离回退、坏引用 / 重复 ID / 类型错误被拒、未知未来版本（>6）被拒并说明原因、危险键被安全忽略且不污染原型。
 * 更新触发：validate.ts 的字段、长度、引用、课时 3/4 状态或版本规则变化时，需要同步更新本文件。
 */

import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { readCqpackArchive } from "@/modules/module-2-ai-comic/features/learning-package/package-read"
import { readModule2Portfolio } from "./lesson2-update"
import { validateModule2Portfolio, validateModule2PortfolioV2, validateModule2PortfolioV3 } from "./validate"
import {
  createNewModule2Portfolio,
  MODULE2_SCHEMA_VERSION_V3,
  type ImageVersion,
  type ImageVersionV3,
  type Module2Portfolio,
  type Module2PortfolioV3,
} from "./types"

function toImageVersionV3(image: ImageVersion): ImageVersionV3 {
  const { lesson4Context, lesson5Context, recordOrigin, ...rest } = image
  void lesson4Context
  void lesson5Context
  if (recordOrigin === "lesson4-upload" || recordOrigin === "lesson5-upload") {
    throw new Error("历史 v3 夹具不能包含课时 4 或课时 5 上传图片")
  }
  return { ...rest, recordOrigin }
}

function toPortfolioV3(portfolio: Module2Portfolio): Module2PortfolioV3 {
  const { lesson4, lesson5, lesson6, ...rest } = portfolio
  void lesson4
  void lesson5
  void lesson6
  return {
    ...rest,
    schemaVersion: MODULE2_SCHEMA_VERSION_V3,
    imageVersions: portfolio.imageVersions.map(toImageVersionV3),
  }
}

const NOW = "2026-10-25T10:00:00.000Z"
const LATER = "2026-10-25T10:30:00.000Z"
const ASSET_A = `sha256:${"a".repeat(64)}`
const ASSET_B = `sha256:${"b".repeat(64)}`
const ASSET_REF = `sha256:${"c".repeat(64)}`

function withSource(): Module2Portfolio {
  return {
    ...createNewModule2Portfolio(undefined, NOW),
    sourceSnapshot: {
      id: "src-1",
      origin: "classquest-html-v1",
      filename: "小说.html",
      sourceFileSha256: "c".repeat(64),
      importedAt: NOW,
      studentConfirmedAt: NOW,
      sourceConfirmedAt: null,
      student: { clazz: "", studentName: "", classSeatCode: "" },
      storyTitle: "题目",
      parts: { opening: "起", development: "承", turn: "转", ending: "合" },
      isTeachingSample: false,
      importNote: "",
    },
  }
}

function version(id: string, overrides: Partial<ImageVersion> = {}): ImageVersion {
  return {
    id,
    slot: "opening",
    sourceSnapshotId: "src-1",
    mainAssetId: ASSET_A,
    originalAssetId: ASSET_A,
    prompt: "",
    referenceAssetIds: [],
    createdAt: NOW,
    toolLabel: "",
    note: "",
    recordOrigin: "lesson2-upload",
    lesson2Context: {
      sourceSnapshotId: "src-1",
      storyboardSnapshot: { opening: "", development: "", turn: "", ending: "" },
      settingsSnapshot: {
        characterLabel: "",
        traits: [],
        visualWords: [],
        paletteHexes: [],
        referenceStyleId: null,
        supportingNote: "",
      },
    },
    lesson3Context: null,
    promptConfirmedAt: null,
    lesson4Context: null,
    lesson5Context: null,
    ...overrides,
  }
}

function withImages(): Module2Portfolio {
  return {
    ...withSource(),
    assetIds: [ASSET_A, ASSET_B],
    imageVersions: [version("v1"), version("v2", { mainAssetId: ASSET_B })],
    selectedVersions: { opening: "v2" },
    iterations: [{
      id: "it-1", problem: "", evidence: "", changedConditions: "", judgment: "",
      beforeVersionId: "v1", afterVersionId: "v2", selectedVersionId: "v2", createdAt: NOW,
    }],
  }
}

function roundTrip(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value))
}

describe("validateModule2Portfolio：合法输入与白名单保留", () => {
  it("身份全空的首次 v6 草稿合法，lesson2 至 lesson6 初始均为 null", () => {
    const result = validateModule2Portfolio(roundTrip(createNewModule2Portfolio(undefined, NOW)))
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.schemaVersion).toBe(6)
      expect(result.value.lesson2).toBeNull()
      expect(result.value.lesson3).toBeNull()
      expect(result.value.lesson4).toBeNull()
      expect(result.value.lesson5).toBeNull()
      expect(result.value.lesson6).toBeNull()
    }
  })

  it("空字段候选草稿合法（结构合法与课堂完成分开）", () => {
    const p = createNewModule2Portfolio(undefined, NOW)
    p.sourceImportDraft = {
      origin: "manual", filename: null, sourceFileSha256: null, importedAt: NOW, sourceConfirmedAt: null,
      student: { clazz: "", studentName: "", classSeatCode: "" }, storyTitle: "",
      parts: { opening: "", development: "", turn: "", ending: "" }, isTeachingSample: false, importNote: "",
    }
    expect(validateModule2Portfolio(roundTrip(p)).ok).toBe(true)
  })

  it("带图片版本、选中版本与修改记录的完整引用合法，并输出新对象", () => {
    const input = roundTrip(withImages())
    const result = validateModule2Portfolio(input)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value).not.toBe(input)
      expect(result.value.imageVersions).toHaveLength(2)
    }
  })

  it("合法 v2 档案经统一解码无损迁入 v6（补 lesson3:null 与图片空课时 3 字段）", () => {
    const v2Raw = {
      ...(roundTrip(withImages()) as Record<string, unknown>),
      schemaVersion: 2,
    }
    delete v2Raw.lesson3
    delete v2Raw.lesson4
    delete v2Raw.lesson5
    delete v2Raw.lesson6
    for (const img of v2Raw.imageVersions as Record<string, unknown>[]) {
      delete img.lesson3Context
      delete img.lesson4Context
      delete img.lesson5Context
      delete img.promptConfirmedAt
    }
    expect(validateModule2PortfolioV2(v2Raw).ok).toBe(true)
    const decoded = validateModule2Portfolio(v2Raw)
    expect(decoded.ok).toBe(true)
    if (!decoded.ok) return
    expect(decoded.value.schemaVersion).toBe(6)
    expect(decoded.value.lesson3).toBeNull()
    expect(decoded.value.lesson4).toBeNull()
    expect(decoded.value.lesson5).toBeNull()
    expect(decoded.value.lesson6).toBeNull()
    expect(decoded.value.imageVersions[0]).toMatchObject({
      recordOrigin: "lesson2-upload",
      lesson3Context: null,
      promptConfirmedAt: null,
      lesson4Context: null,
      lesson5Context: null,
    })
  })

  it("v3 白名单完整保留 lesson3、lesson3-upload、lesson3Context、promptConfirmedAt、versionPromptReviews 等全部新字段", () => {
    const settings = {
      characterLabel: "林禾",
      traits: ["黑短发", "深蓝外套", "浅色圆领衫"],
      visualWords: ["清冷", "干净线条"],
      paletteHexes: ["#1E293B", "#F8FAFC", "#64748B"],
      referenceStyleId: "clean-line",
      supportingNote: "陈叔叔戴眼镜",
    }
    const refVersion = version("ref-1", {
      slot: "character-reference",
      mainAssetId: ASSET_REF,
      originalAssetId: ASSET_REF,
      prompt: "角色参考图实际提示词",
    })
    const legacyOpening = version("legacy-open-1", {
      slot: "opening",
      mainAssetId: ASSET_A,
      originalAssetId: ASSET_A,
      prompt: "旧起格提示词",
      recordOrigin: "legacy-v1",
      lesson2Context: null,
      lesson3Context: null,
      promptConfirmedAt: null,
      lesson4Context: null,
    })
    const l3Dev = version("l3-dev-1", {
      slot: "development",
      mainAssetId: ASSET_B,
      originalAssetId: ASSET_B,
      prompt: "下午楼门口，陈叔叔扶车指台阶，林禾停下手机，单格漫画无文字",
      referenceAssetIds: [ASSET_REF],
      toolLabel: "豆包",
      note: "附了角色参考图",
      recordOrigin: "lesson3-upload",
      lesson2Context: null,
      lesson3Context: {
        sourceSnapshotId: "src-1",
        slot: "development",
        sentencesSnapshot: { opening: "起句", development: "承句" },
        settingsSnapshot: settings,
        sceneDescriptionSnapshot: "下午楼门口陈叔叔指台阶",
        availableReference: { versionId: "ref-1", mainAssetId: ASSET_REF },
        confirmedAt: NOW,
      },
      promptConfirmedAt: LATER,
    })

    const fullV3 = toPortfolioV3({
      ...withSource(),
      assetIds: [ASSET_A, ASSET_B, ASSET_REF],
      imageVersions: [refVersion, legacyOpening, l3Dev],
      selectedVersions: {
        "character-reference": "ref-1",
        opening: "legacy-open-1",
        development: "l3-dev-1",
      },
      lesson3: {
        contentVersion: 1,
        startedAt: NOW,
        step: 4,
        completed: true,
        completedAt: LATER,
        workingNarrative: null,
        workingSharedSettings: null,
        workingReferenceVersionId: null,
        contextConfirmation: {
          sourceSnapshotId: "src-1",
          storyTitle: "题目",
          sentences: { opening: "起句", development: "承句" },
          settingsSnapshot: settings,
          referenceSnapshot: { versionId: "ref-1", mainAssetId: ASSET_REF },
          confirmedAt: NOW,
        },
        panels: {
          opening: {
            sceneDescription: "夜间卧室拉窗帘，白光落在枕头",
            promptDraft: "起格提示词草稿",
            promptDraftBasis: {
              sceneSentence: "起句",
              sceneDescription: "夜间卧室拉窗帘，白光落在枕头",
              settingsSnapshot: settings,
            },
            descriptionConfirmedAt: NOW,
            descriptionConfirmedValue: "夜间卧室拉窗帘，白光落在枕头",
          },
          development: {
            sceneDescription: "下午楼门口陈叔叔指台阶",
            promptDraft: "承格提示词草稿",
            promptDraftBasis: null,
            descriptionConfirmedAt: NOW,
            descriptionConfirmedValue: "下午楼门口陈叔叔指台阶",
          },
        },
        panelReviews: {
          opening: {
            versionId: "legacy-open-1",
            semanticSnapshot: {
              sourceSnapshotId: "src-1",
              sceneSentence: "起句",
              sceneDescription: "夜间卧室拉窗帘，白光落在枕头",
              settingsSnapshot: settings,
              referenceSnapshot: { versionId: "ref-1", mainAssetId: ASSET_REF },
            },
            reviewedAt: LATER,
          },
          development: {
            versionId: "l3-dev-1",
            semanticSnapshot: {
              sourceSnapshotId: "src-1",
              sceneSentence: "承句",
              sceneDescription: "下午楼门口陈叔叔指台阶",
              settingsSnapshot: settings,
              referenceSnapshot: { versionId: "ref-1", mainAssetId: ASSET_REF },
            },
            reviewedAt: LATER,
          },
        },
        connectionReview: {
          text: "两格角色衣服一致，第二格新增了陈叔叔指出照明需求的情况。",
          confirmedAt: LATER,
          selectedPair: { openingVersionId: "legacy-open-1", developmentVersionId: "l3-dev-1" },
          descriptionSnapshot: {
            opening: "夜间卧室拉窗帘，白光落在枕头",
            development: "下午楼门口陈叔叔指台阶",
          },
          contextSnapshot: {
            sourceSnapshotId: "src-1",
            storyTitle: "题目",
            sentences: { opening: "起句", development: "承句" },
            settingsSnapshot: settings,
            referenceSnapshot: { versionId: "ref-1", mainAssetId: ASSET_REF },
          },
          versionChoiceReviews: {
            opening: null,
            development: null,
          },
        },
        versionPromptReviews: {
          "legacy-open-1": {
            status: "confirmed-existing",
            originalPromptSnapshot: "旧起格提示词",
            actualPromptText: "旧起格提示词",
            reviewedAt: LATER,
            note: "核对过生成记录",
          },
        },
        reviewNeeded: {
          source: false,
          storyboard: false,
          sharedSettings: false,
          openingPanel: false,
          developmentPanel: false,
          connection: false,
        },
      },
    })

    const parsed = validateModule2PortfolioV3(roundTrip(fullV3))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.value).toEqual(fullV3)

    // 平滑兼容旧结构 v3 lesson3（缺省 workingNarrative / workingSharedSettings / workingReferenceVersionId / versionChoiceReviews，或带旧 optionalIteration）
    const legacyV3Raw = roundTrip(fullV3) as Record<string, unknown>
    const rawL3 = legacyV3Raw.lesson3 as Record<string, unknown>
    const rawConn = rawL3.connectionReview as Record<string, unknown>
    delete rawL3.workingNarrative
    delete rawL3.workingSharedSettings
    delete rawL3.workingReferenceVersionId
    delete rawConn.versionChoiceReviews
    rawConn.optionalIteration = {
      slot: "opening",
      beforeVersionId: "legacy-open-1",
      afterVersionId: "legacy-open-1",
      problem: "旧字段",
      changedConditions: "旧条件",
      judgment: "旧判断",
    }
    const legacyParsed = validateModule2PortfolioV3(legacyV3Raw)
    expect(legacyParsed.ok).toBe(true)
    if (legacyParsed.ok) {
      expect(legacyParsed.value.lesson3?.workingNarrative).toBeNull()
      expect(legacyParsed.value.lesson3?.workingSharedSettings).toBeNull()
      expect(legacyParsed.value.lesson3?.workingReferenceVersionId).toBeNull()
      expect(legacyParsed.value.lesson3?.connectionReview.versionChoiceReviews).toEqual({
        opening: null,
        development: null,
      })
      expect("optionalIteration" in (legacyParsed.value.lesson3?.connectionReview ?? {})).toBe(false)
    }

    // 校验非空 versionChoiceReviews 白名单保留与跨槽位/不存在引用拦截
    const l3DevV2 = toImageVersionV3({ ...l3Dev, id: "l3-dev-2" })
    const withChoiceReview: Module2PortfolioV3 = {
      ...fullV3,
      imageVersions: [...fullV3.imageVersions, l3DevV2],
      selectedVersions: { ...fullV3.selectedVersions, development: "l3-dev-2" },
      lesson3: {
        ...fullV3.lesson3!,
        connectionReview: {
          ...fullV3.lesson3!.connectionReview,
          selectedPair: { openingVersionId: "legacy-open-1", developmentVersionId: "l3-dev-2" },
          versionChoiceReviews: {
            opening: null,
            development: {
              comparisonVersionId: "l3-dev-1",
              selectedVersionId: "l3-dev-2",
              adjustmentSummary: "补充写清陈叔叔手指台阶的动作",
              choiceReason: "v2 比 v1 清楚画出了楼道台阶与人物眼神互动",
              updatedAt: LATER,
            },
          },
        },
      },
    }
    const parsedChoice = validateModule2PortfolioV3(roundTrip(withChoiceReview))
    expect(parsedChoice.ok).toBe(true)
    if (parsedChoice.ok) {
      expect(parsedChoice.value.lesson3?.connectionReview.versionChoiceReviews.development).toEqual({
        comparisonVersionId: "l3-dev-1",
        selectedVersionId: "l3-dev-2",
        adjustmentSummary: "补充写清陈叔叔手指台阶的动作",
        choiceReason: "v2 比 v1 清楚画出了楼道台阶与人物眼神互动",
        updatedAt: LATER,
      })
    }

    // 对比版本跨槽位（把 opening 的图填进 development）或引用不存在版本时拒绝
    const wrongSlotChoice = roundTrip(withChoiceReview) as Record<string, unknown>
    ;(((wrongSlotChoice.lesson3 as Record<string, unknown>).connectionReview as Record<string, unknown>)
      .versionChoiceReviews as Record<string, Record<string, unknown>>).development.comparisonVersionId = "legacy-open-1"
    expect(validateModule2PortfolioV3(wrongSlotChoice).ok).toBe(false)
  })
})

describe("validateModule2Portfolio：拒绝", () => {
  it("已确认来源的题目或四段为空时拒绝", () => {
    const p = withSource()
    p.sourceSnapshot!.parts.turn = "  "
    const result = validateModule2Portfolio(roundTrip(p))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.join("\n")).toContain("sourceSnapshot.parts.turn")
  })

  it("版本引用的资产不在库存中时拒绝", () => {
    const p = withImages()
    p.assetIds = [ASSET_A]
    const result = validateModule2Portfolio(roundTrip(p))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.join("\n")).toContain("不在 assetIds 中")
  })

  it("选中版本或修改记录引用不存在的版本时拒绝", () => {
    const selected = withImages()
    selected.selectedVersions = { ending: "v-missing" }
    expect(validateModule2Portfolio(roundTrip(selected)).ok).toBe(false)
    const iteration = withImages()
    iteration.iterations[0].afterVersionId = "v-missing"
    expect(validateModule2Portfolio(roundTrip(iteration)).ok).toBe(false)
    const notChoice = withImages()
    notChoice.iterations[0].selectedVersionId = "v1"
    notChoice.iterations[0].beforeVersionId = "v2"
    notChoice.iterations[0].afterVersionId = "v2"
    expect(validateModule2Portfolio(roundTrip(notChoice)).ok).toBe(false)
  })

  it("版本或选景引用不存在的来源时拒绝", () => {
    const p = withImages()
    p.imageVersions[0].sourceSnapshotId = "src-missing"
    expect(validateModule2Portfolio(roundTrip(p)).ok).toBe(false)
    const sb = withSource()
    sb.storyboard.sourceSnapshotId = "src-missing"
    expect(validateModule2Portfolio(roundTrip(sb)).ok).toBe(false)
  })

  it("lesson3-upload 缺上下文、缺核对时间、空提示词或非法槽位一律拒绝", () => {
    const base = withSource()
    base.assetIds = [ASSET_A]
    const validL3 = version("l3-1", {
      slot: "opening",
      prompt: "实际使用的提示词",
      recordOrigin: "lesson3-upload",
      lesson2Context: null,
      lesson3Context: {
        sourceSnapshotId: "src-1",
        slot: "opening",
        sentencesSnapshot: { opening: "起", development: "承" },
        settingsSnapshot: {
          characterLabel: "林禾",
          traits: ["短发", "外套", "黑裤"],
          visualWords: ["清冷", "线条"],
          paletteHexes: ["#112233", "#445566", "#778899"],
          referenceStyleId: null,
          supportingNote: "",
        },
        sceneDescriptionSnapshot: "描述",
        availableReference: null,
        confirmedAt: NOW,
      },
      promptConfirmedAt: NOW,
    })
    expect(validateModule2Portfolio(roundTrip({ ...base, imageVersions: [validL3] })).ok).toBe(true)

    expect(validateModule2Portfolio(roundTrip({
      ...base,
      imageVersions: [{ ...validL3, promptConfirmedAt: null }],
      lesson4Context: null,
    })).ok).toBe(false)

    expect(validateModule2Portfolio(roundTrip({
      ...base,
      imageVersions: [{ ...validL3, prompt: "   " }],
    })).ok).toBe(false)

    expect(validateModule2Portfolio(roundTrip({
      ...base,
      imageVersions: [{ ...validL3, lesson3Context: null }],
    })).ok).toBe(false)

    expect(validateModule2Portfolio(roundTrip({
      ...base,
      imageVersions: [{ ...validL3, slot: "turn" }],
    })).ok).toBe(false)
  })

  it("重复 ID 拒绝", () => {
    const assets = withImages()
    assets.assetIds = [ASSET_A, ASSET_B, ASSET_A]
    expect(validateModule2Portfolio(roundTrip(assets)).ok).toBe(false)
    const versions = withImages()
    versions.imageVersions[1].id = "v1"
    expect(validateModule2Portfolio(roundTrip(versions)).ok).toBe(false)
  })

  it("类型、枚举、长度与资产 ID 格式错误拒绝", () => {
    const bad = (mutate: (p: Record<string, unknown>) => void) => {
      const p = roundTrip(withImages()) as Record<string, unknown>
      mutate(p)
      return validateModule2Portfolio(p).ok
    }
    expect(bad(p => { p.revision = -1 })).toBe(false)
    expect(bad(p => { p.moduleId = "module-1-ai-story" })).toBe(false)
    expect(bad(p => { (p.student as Record<string, unknown>).studentName = 123 })).toBe(false)
    expect(bad(p => { (p.student as Record<string, unknown>).studentName = "名".repeat(65) })).toBe(false)
    expect(bad(p => { (p.imageVersions as Record<string, unknown>[])[0].slot = "cover" })).toBe(false)
    expect(bad(p => { p.assetIds = ["sha256:XYZ", ASSET_B] })).toBe(false)
    expect(bad(p => { p.createdAt = "昨天" })).toBe(false)
    expect(bad(p => { p.selectedVersions = { cover: "v1" } })).toBe(false)
    expect(bad(p => { delete p.sourceImportDraft })).toBe(false)
    expect(bad(p => { delete p.lesson3 })).toBe(false)
    expect(validateModule2Portfolio(null).ok).toBe(false)
    expect(validateModule2Portfolio([]).ok).toBe(false)
  })

  it("未来 schemaVersion（如 7）拒绝并说明原因，非 1—6 的版本也拒绝", () => {
    const future = { ...(roundTrip(createNewModule2Portfolio()) as object), schemaVersion: 7, futureField: { x: 1 } }
    const result = validateModule2Portfolio(future)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.reason).toBe("future-version")
      expect(result.message).toContain("更新版本")
      expect(result.message).toContain("7")
    }
    const zero = validateModule2Portfolio({ ...(roundTrip(createNewModule2Portfolio()) as object), schemaVersion: 0 })
    expect(!zero.ok && zero.reason).toBe("invalid")
  })

  it("坏 v1 与坏 v2 输入直接拒绝，不用默认值硬修补", () => {
    const brokenV1 = {
      schemaVersion: 1,
      id: "m2p-bad-v1",
      moduleId: "module-2-ai-comic",
    }
    expect(validateModule2Portfolio(brokenV1).ok).toBe(false)

    const v2MissingLesson2 = {
      ...(roundTrip(withImages()) as Record<string, unknown>),
      schemaVersion: 2,
    }
    delete v2MissingLesson2.lesson2
    delete v2MissingLesson2.lesson3
    expect(validateModule2Portfolio(v2MissingLesson2).ok).toBe(false)
  })
})

describe("validateModule2Portfolio：危险键", () => {
  it("__proto__、constructor 等键被安全忽略，不污染原型、不出现在输出中", () => {
    const base = JSON.stringify(withImages())
    const hostile = JSON.parse(base.replace(
      "{",
      '{"__proto__":{"polluted":true,"id":"hijack"},"constructor":{"prototype":{"polluted":true}},',
    ).replace(
      '"selectedVersions":{',
      '"selectedVersions":{"__proto__":{"polluted":true},"constructor":"v1",',
    ))
    const result = validateModule2Portfolio(hostile)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(Object.prototype.hasOwnProperty.call(result.value, "__proto__")).toBe(false)
    expect(Object.prototype.hasOwnProperty.call(result.value, "constructor")).toBe(false)
    expect(Object.keys(result.value.selectedVersions)).toEqual(["opening"])
    expect(result.value.id).not.toBe("hijack")
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it("只读自有属性：原型链上的字段不能冒充档案字段", () => {
    const inherited = Object.create(roundTrip(createNewModule2Portfolio()) as object)
    expect(validateModule2Portfolio(inherited).ok).toBe(false)
  })
})

const LESSON3_V3_FIXTURE = "/Users/percyli/PycharmProjects/AI-Class/build_Plan/module-2/Module2-Lesson4/.cursor/skills/build-classquest-module2-lesson4/assets/fixtures/lesson3-complete-v3.cqpack"

/** readCqpackArchive 已返回当前版本，模拟旧记录时须还原旧版本号和字段。 */
function legacyRecord(portfolio: Module2Portfolio, schemaVersion: 4 | 5): Record<string, unknown> {
  const raw = JSON.parse(JSON.stringify(portfolio)) as Record<string, unknown>
  raw.schemaVersion = schemaVersion
  delete raw.lesson6
  if (schemaVersion === 4) {
    delete raw.lesson5
    for (const image of raw.imageVersions as Record<string, unknown>[]) delete image.lesson5Context
  }
  return raw
}

describe("IndexedDB 存量 v3 与早期 v4 开发态草稿兼容（防本机记录读取红字报错）", () => {
  it("场景 A：浏览器 IndexedDB 结构化克隆的 v3 完成档案（含 undefined 可选键与未选槽位键）平滑升级到 v6", async () => {
    const unpacked = await readCqpackArchive(readFileSync(LESSON3_V3_FIXTURE), NOW)
    const baseV3 = toPortfolioV3(unpacked.portfolio) as unknown as Record<string, unknown>

    // 模拟浏览器 IndexedDB Structured Clone（不经 JSON.stringify，保留值为 undefined 的自有属性）
    const idbV3: Record<string, unknown> = {
      ...baseV3,
      selectedVersions: {
        ...(baseV3.selectedVersions as Record<string, unknown>),
        turn: undefined,
        ending: null,
      },
      lesson2: {
        ...(baseV3.lesson2 as Record<string, unknown>),
        palettePromptCopiedAt: undefined,
      },
      imageVersions: (baseV3.imageVersions as Record<string, unknown>[]).map(img => {
        if (img.recordOrigin === "lesson2-upload") {
          return { ...img, lesson3Context: undefined, promptConfirmedAt: undefined }
        }
        return { ...img, lesson2Context: undefined }
      }),
    }

    const result = readModule2Portfolio(idbV3)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.schemaVersion).toBe(6)
    expect(result.value.lesson1.completed).toBe(true)
    expect(result.value.lesson2?.completed).toBe(true)
    expect(result.value.lesson3?.completed).toBe(true)
    expect(result.value.lesson4).toBeNull()
    expect(result.value.lesson5).toBeNull()
    expect(result.value.selectedVersions).toEqual({
      "character-reference": "ref-bird-v1",
      opening: "open-1",
      development: "dev-1",
    })
    expect(result.value.imageVersions.every(v => v.lesson4Context === null)).toBe(true)
  })

  it.each([4, 5] as const)("v%i 存量记录场景 B-1：v4 存量记录中旧图片缺 lesson4Context（undefined）或根级缺 lesson4 时安全补 null", async schemaVersion => {
    const unpacked = await readCqpackArchive(readFileSync(LESSON3_V3_FIXTURE), NOW)
    const rawV4 = legacyRecord(unpacked.portfolio, schemaVersion)
    delete rawV4.lesson4
    for (const img of rawV4.imageVersions as Record<string, unknown>[]) {
      delete img.lesson4Context
    }
    rawV4.selectedVersions = {
      ...(rawV4.selectedVersions as Record<string, unknown>),
      turn: undefined,
    }

    const result = readModule2Portfolio(rawV4)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.schemaVersion).toBe(6)
    expect(result.value.lesson3?.completed).toBe(true)
    expect(result.value.lesson4).toBeNull()
    expect(result.value.lesson5).toBeNull()
    expect(result.value.imageVersions.every(v => v.lesson4Context === null)).toBe(true)
  })

  it.each([4, 5] as const)("v%i 存量记录场景 B-2：早期 v4 开发态落盘的课时 4 草稿（缺 boundSourceSnapshotId / versionPromptReviews、旧 contextConfirmation / panelReviews / selectedQuad）无损兼容读取", async schemaVersion => {
    const unpacked = await readCqpackArchive(readFileSync(LESSON3_V3_FIXTURE), NOW)
    const base = legacyRecord(unpacked.portfolio, schemaVersion)
    const sourceId = unpacked.portfolio.sourceSnapshot!.id
    const refAssetId = unpacked.portfolio.imageVersions.find(v => v.id === "ref-bird-v1")!.mainAssetId
    const turnAssetId = `sha256:${"77".repeat(32)}`
    const endingAssetId = `sha256:${"88".repeat(32)}`

    const settingsSnapshot = unpacked.portfolio.lesson3!.contextConfirmation!.settingsSnapshot

    base.assetIds = [...unpacked.portfolio.assetIds, turnAssetId, endingAssetId]
    ;(base.imageVersions as Record<string, unknown>[]).push(
      {
        id: "turn-dev-1",
        slot: "turn",
        sourceSnapshotId: sourceId,
        mainAssetId: turnAssetId,
        originalAssetId: turnAssetId,
        prompt: "早期开发态上传的转格提示词",
        referenceAssetIds: [refAssetId],
        createdAt: LATER,
        toolLabel: "豆包",
        note: "",
        recordOrigin: "lesson4-upload",
        lesson2Context: undefined,
        lesson3Context: undefined,
        promptConfirmedAt: LATER,
        lesson4Context: {
          sourceSnapshotId: sourceId,
          slot: "turn",
          sceneSentence: "转句草稿",
          sceneDescription: "发条鸟在月光下突然振翅，齿轮发出微光",
          settingsSnapshot,
          availableSources: [
            { role: "character-reference", slot: "character-reference", versionId: "ref-bird-v1", assetId: refAssetId },
          ],
          attachedSources: [
            { role: "character-reference", slot: "character-reference", versionId: "ref-bird-v1", assetId: refAssetId },
          ],
          roundId: "round-legacy-turn",
          confirmedAt: LATER,
        },
      },
      {
        id: "ending-dev-1",
        slot: "ending",
        sourceSnapshotId: sourceId,
        mainAssetId: endingAssetId,
        originalAssetId: endingAssetId,
        prompt: "早期开发态上传的合格提示词",
        referenceAssetIds: [turnAssetId],
        createdAt: LATER,
        toolLabel: "豆包",
        note: "",
        recordOrigin: "lesson4-upload",
        lesson2Context: null,
        lesson3Context: null,
        promptConfirmedAt: LATER,
        lesson4Context: {
          sourceSnapshotId: sourceId,
          slot: "ending",
          sceneSentence: "合句草稿",
          sceneDescription: "清晨窗台发条鸟安静停驻",
          settingsSnapshot,
          availableSources: [
            { role: "turn", slot: "turn", versionId: "turn-dev-1", assetId: turnAssetId },
          ],
          attachedSources: [
            { role: "turn", slot: "turn", versionId: "turn-dev-1", assetId: turnAssetId },
          ],
          roundId: "round-legacy-ending",
          confirmedAt: LATER,
        },
      },
    )
    base.selectedVersions = {
      ...(base.selectedVersions as Record<string, unknown>),
      turn: "turn-dev-1",
      ending: "ending-dev-1",
    }

    // 精确模拟早期开发态写入 IndexedDB 的 lesson4 结构（无 boundSourceSnapshotId、无 versionPromptReviews、旧快照键）
    base.lesson4 = {
      contentVersion: 1,
      startedAt: NOW,
      step: 4,
      completed: false,
      completedAt: null,
      workingNarrative: { turn: "转句草稿", ending: "合句草稿" },
      workingSharedSettings: null,
      workingReferenceVersionId: null,
      contextConfirmation: {
        sourceSnapshotId: sourceId,
        storyTitle: unpacked.portfolio.sourceSnapshot!.storyTitle,
        sentences: { turn: "转句草稿", ending: "合句草稿" },
        openingVersionId: "open-1",
        developmentVersionId: "dev-1",
        settingsSnapshot,
        referenceSnapshot: { versionId: "ref-bird-v1", mainAssetId: refAssetId },
        confirmedAt: NOW,
      },
      panels: {
        turn: {
          sceneDescription: "发条鸟在月光下突然振翅，齿轮发出微光",
          promptDraft: "转格草稿",
          promptDraftBasis: null,
          descriptionConfirmedAt: NOW,
          descriptionConfirmedValue: "发条鸟在月光下突然振翅，齿轮发出微光",
          pendingGenerationRound: undefined,
        },
        ending: {
          sceneDescription: "清晨窗台发条鸟安静停驻",
          promptDraft: "合格草稿",
          promptDraftBasis: null,
          descriptionConfirmedAt: NOW,
          descriptionConfirmedValue: "清晨窗台发条鸟安静停驻",
          pendingGenerationRound: null,
        },
      },
      panelReviews: {
        turn: {
          versionId: "turn-dev-1",
          semanticSnapshot: {
            sourceSnapshotId: sourceId,
            sceneSentence: "转句草稿",
            sceneDescription: "发条鸟在月光下突然振翅，齿轮发出微光",
            settingsSnapshot,
            referenceSnapshot: { versionId: "ref-bird-v1", mainAssetId: refAssetId },
            openingVersionId: "open-1",
            developmentVersionId: "dev-1",
            priorTurnVersionId: null,
          },
          reviewedAt: LATER,
        },
        ending: {
          versionId: "ending-dev-1",
          semanticSnapshot: {
            sourceSnapshotId: sourceId,
            sceneSentence: "合句草稿",
            sceneDescription: "清晨窗台发条鸟安静停驻",
            settingsSnapshot,
            referenceSnapshot: { versionId: "ref-bird-v1", mainAssetId: refAssetId },
            openingVersionId: "open-1",
            developmentVersionId: "dev-1",
            priorTurnVersionId: "turn-dev-1",
          },
          reviewedAt: LATER,
        },
      },
      check1: {
        text: "四格角色外观一致，转折和收束顺畅。",
        confirmedAt: LATER,
        selectedQuad: {
          openingVersionId: "open-1",
          developmentVersionId: "dev-1",
          turnVersionId: "turn-dev-1",
          endingVersionId: "ending-dev-1",
        },
        descriptionSnapshot: { turn: "发条鸟在月光下突然振翅，齿轮发出微光", ending: "清晨窗台发条鸟安静停驻" },
      },
      reviewNeeded: {
        source: false,
        priorPanels: false,
        storyboard: false,
        sharedSettings: false,
        turnPanel: false,
        endingPanel: false,
        check1: false,
      },
    }

    const result = readModule2Portfolio(base)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.lesson1.completed).toBe(true)
    expect(result.value.lesson2?.completed).toBe(true)
    expect(result.value.lesson3?.completed).toBe(true)
    expect(result.value.lesson4).not.toBeNull()
    expect(result.value.lesson4?.boundSourceSnapshotId).toBe(sourceId)
    expect(result.value.lesson4?.versionPromptReviews).toEqual({})
    expect(result.value.lesson4?.panels.turn.sceneDescription).toBe("发条鸟在月光下突然振翅，齿轮发出微光")
    expect(result.value.lesson4?.contextConfirmation?.priorPanels).toEqual({
      openingVersionId: "open-1",
      developmentVersionId: "dev-1",
    })
    expect(result.value.lesson4?.panelReviews.ending?.semanticSnapshot.turnVersionId).toBe("turn-dev-1")
    expect(result.value.lesson4?.check1.selectedPanels?.turnVersionId).toBe("turn-dev-1")
  })

  it.each([4, 5] as const)("v%i 存量记录场景 B-3：若旧开发态 lesson4 子树本身残缺不兼容但课时 1—3 合法，安全重置 lesson4:null 保住前三课；正式版坏数据或二进制注入仍严格拒绝", async schemaVersion => {
    const unpacked = await readCqpackArchive(readFileSync(LESSON3_V3_FIXTURE), NOW)
    const brokenDevDraft = legacyRecord(unpacked.portfolio, schemaVersion)
    brokenDevDraft.selectedVersions = {
      ...(brokenDevDraft.selectedVersions as Record<string, unknown>),
      turn: "dangling-dev-turn",
    }
    brokenDevDraft.lesson4 = {
      // 无 boundSourceSnapshotId，且结构为残缺旧实验草稿
      contentVersion: 0,
      step: 99,
      panels: null,
    }

    const recovered = readModule2Portfolio(brokenDevDraft)
    expect(recovered.ok).toBe(true)
    if (!recovered.ok) return
    expect(recovered.value.lesson1.completed).toBe(true)
    expect(recovered.value.lesson2?.completed).toBe(true)
    expect(recovered.value.lesson3?.completed).toBe(true)
    expect(recovered.value.lesson4).toBeNull()
    expect(recovered.value.selectedVersions.turn).toBeUndefined()
    expect(recovered.value.selectedVersions.opening).toBe("open-1")

    // 安全底线 1：含嵌入式 data: URI 的旧草稿绝不静默回退吞错
    const injectedDraft = JSON.parse(JSON.stringify(brokenDevDraft)) as Record<string, unknown>
    injectedDraft.lesson4 = {
      contentVersion: 0,
      evilPayload: "data:image/png;base64,iVBORw0KGgo=",
    }
    expect(readModule2Portfolio(injectedDraft).ok).toBe(false)

    // 安全底线 2：正式版 v4（带 boundSourceSnapshotId）若 lesson4 坏引用或非法字段仍严格拒绝
    const brokenFormalV4 = legacyRecord(unpacked.portfolio, schemaVersion)
    brokenFormalV4.lesson4 = {
      boundSourceSnapshotId: unpacked.portfolio.sourceSnapshot!.id,
      contentVersion: 99,
    }
    expect(readModule2Portfolio(brokenFormalV4).ok).toBe(false)

    // 安全底线 3：lesson4-upload 图片缺 lesson4Context 仍严格拒绝
    const missingUploadCtx = legacyRecord(unpacked.portfolio, schemaVersion)
    const badAsset = `sha256:${"99".repeat(32)}`
    missingUploadCtx.assetIds = [...unpacked.portfolio.assetIds, badAsset]
    ;(missingUploadCtx.imageVersions as Record<string, unknown>[]).push({
      id: "bad-l4-img",
      slot: "turn",
      sourceSnapshotId: unpacked.portfolio.sourceSnapshot!.id,
      mainAssetId: badAsset,
      originalAssetId: badAsset,
      prompt: "提示词",
      referenceAssetIds: [],
      createdAt: LATER,
      toolLabel: "",
      note: "",
      recordOrigin: "lesson4-upload",
      lesson2Context: null,
      lesson3Context: null,
      promptConfirmedAt: LATER,
      lesson4Context: null,
    })
    expect(readModule2Portfolio(missingUploadCtx).ok).toBe(false)
  })
})
