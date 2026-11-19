/**
 * 文件说明：模块 2 档案运行时校验器回归测试。
 * 职责：锁定合法空草稿与空字段候选可通过、v2 迁 v3 与 v3 全量新字段（lesson3、lesson3-upload、lesson3Context、promptConfirmedAt、versionPromptReviews、versionChoiceReviews）白名单无损保留、旧结构 v3（无 versionChoiceReviews 或带旧 optionalIteration）平滑兼容归一化、坏引用 / 重复 ID / 类型错误被拒、未知未来版本（>3）被拒并说明原因、危险键被安全忽略且不污染原型。
 * 更新触发：validate.ts 的字段、长度、引用、课时 3 状态或版本规则变化时，需要同步更新本文件。
 */

import { describe, expect, it } from "vitest"
import { validateModule2Portfolio, validateModule2PortfolioV2, validateModule2PortfolioV3 } from "./validate"
import { createNewModule2Portfolio, type ImageVersion, type Module2Portfolio } from "./types"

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
  it("身份全空的首次 v3 草稿合法，lesson2 与 lesson3 初始均为 null", () => {
    const result = validateModule2Portfolio(roundTrip(createNewModule2Portfolio(undefined, NOW)))
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.schemaVersion).toBe(3)
      expect(result.value.lesson2).toBeNull()
      expect(result.value.lesson3).toBeNull()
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

  it("合法 v2 档案经统一解码无损迁入 v3（补 lesson3:null 与图片空课时 3 字段）", () => {
    const v2Raw = {
      ...(roundTrip(withImages()) as Record<string, unknown>),
      schemaVersion: 2,
    }
    delete v2Raw.lesson3
    for (const img of v2Raw.imageVersions as Record<string, unknown>[]) {
      delete img.lesson3Context
      delete img.promptConfirmedAt
    }
    expect(validateModule2PortfolioV2(v2Raw).ok).toBe(true)
    const decoded = validateModule2Portfolio(v2Raw)
    expect(decoded.ok).toBe(true)
    if (!decoded.ok) return
    expect(decoded.value.schemaVersion).toBe(3)
    expect(decoded.value.lesson3).toBeNull()
    expect(decoded.value.imageVersions[0]).toMatchObject({
      recordOrigin: "lesson2-upload",
      lesson3Context: null,
      promptConfirmedAt: null,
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

    const fullV3: Module2Portfolio = {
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
    }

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
    const l3DevV2 = { ...l3Dev, id: "l3-dev-2" }
    const withChoiceReview: Module2Portfolio = {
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

  it("未知未来 schemaVersion（如 4）拒绝并说明原因；缺失或非 1、2、3 版本也拒绝", () => {
    const future = { ...(roundTrip(createNewModule2Portfolio()) as object), schemaVersion: 4, futureField: { x: 1 } }
    const result = validateModule2Portfolio(future)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.reason).toBe("future-version")
      expect(result.message).toContain("更新版本")
      expect(result.message).toContain("4")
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
