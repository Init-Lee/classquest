/**
 * 文件说明：模块 2 课时 3 第 4 批教师完整样例、6 张核心图与 C1—C4 四组对照、演示上传及缺图容错回归测试。
 * 职责：实测覆盖验收标准 A18（教师载入完整样例后内存档案具备角色参考图、正式起承、描述与衔接说明，且 6 张核心图与 C1—C4 四组对照全部命中 `sample-manifest.json` 与 `teacher-demo.json`）、A19（C3 序列 A 与序列 B 真实生成 2 + 2 = 4 个独立图位绝不因同 ID 去重；C4 明确次日下午为正式承、夜景仅作时间误置反例并披露细节差异；中文课堂示范模板与 `generation-log.json` 实际制作记录严格区分，未留存显示“制作提示词未留存”，正式承历史参考如实指向 `provenance/upstream-panel03.png`）、A20（在已有学生 IndexedDB 档案与 revision 存在时进入教师模式、载入课时 3 样例、执行真实演示上传与演示完成、再退出教师模式，学生档案图文、完成状态与 revision 100% 不变且释放教师内存）、A21（模拟样例 PNG 404、PNG 字节损坏或清单读取失败时返回清晰缺失素材名并支持重试恢复，绝不静默换图或虚报完整就绪，且不阻断学生编辑）与 A22（`object-contain`、清单标准 `alt`、灯箱回焦与响应式代码契约）。
 * 更新触发：当 `lessons/lesson-3/teacher-sample.ts`、`Lesson3ComparisonDeck.tsx`、`Lesson3TeacherDemoBanner.tsx` 或演示上传流程变化时，需要同步更新本文件。
 */

import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { IDBFactory } from "fake-indexeddb"
import { describe, expect, it, vi } from "vitest"
import { Module2SaveCoordinator } from "@/modules/module-2-ai-comic/app/providers/module2-save-coordinator"
import {
  createModule2MemoryPersistence,
  runModule2StudentArchiveMutation,
} from "@/modules/module-2-ai-comic/app/providers/module2-teacher-mode"
import {
  addModule2ImageVersion,
  buildModule2Lesson2ImageVersion,
  captureModule2Lesson2UploadContext,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import { computeModule2Lesson1Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
import { computeModule2Lesson2Gates } from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-selectors"
import {
  confirmModule2Lesson2Appearance,
  confirmModule2Lesson2Character,
  confirmModule2Lesson2ReferenceReview,
  confirmModule2Lesson2SharedSettings,
  initializeModule2Lesson2,
  markModule2Lesson2PalettePromptCopied,
  readModule2Portfolio,
  selectModule2Lesson2ReferenceVersion,
  setModule2Lesson2CharacterLabel,
  setModule2Lesson2CharacterTraits,
  setModule2Lesson2Palette,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson2-update"
import {
  canStartModule2Lesson3,
  computeModule2Lesson3Gates,
  getModule2Lesson3EffectiveReferenceVersion,
  getModule2Lesson3EffectiveSettings,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-selectors"
import {
  confirmModule2Lesson3Completion,
  confirmModule2Lesson3Context,
  confirmModule2Lesson3PanelDescription,
  initializeModule2Lesson3,
  selectModule2Lesson3PanelVersion,
  setModule2Lesson3SceneDescription,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import { createNewModule2Portfolio, type Module2Portfolio, type Module2StoredAsset } from "@/modules/module-2-ai-comic/domains/portfolio/types"
import type { PrepareModule2ImageDeps } from "@/modules/module-2-ai-comic/features/assets/asset-service"
import { readImageHeader, sniffImageMime } from "@/modules/module-2-ai-comic/features/assets/image-sniff"
import { sha256Hex } from "@/modules/module-2-ai-comic/features/assets/sha256"
import {
  captureModule2Lesson3PanelUpload,
  uploadModule2Lesson3PanelImage,
} from "@/modules/module-2-ai-comic/features/assets/upload-panel-image"
import { createModule2DbProvider, MODULE2_STORES } from "@/modules/module-2-ai-comic/infra/persistence/indexeddb/connection"
import { Module2AssetRepository } from "@/modules/module-2-ai-comic/infra/persistence/repositories/asset.repository"
import { Module2PortfolioRepository } from "@/modules/module-2-ai-comic/infra/persistence/repositories/portfolio.repository"
import { probeStoredImageAsset } from "@/modules/module-2-ai-comic/lessons/lesson-3/lesson3-asset-check"
import {
  getLesson3ComparisonsForStep,
  getLesson3TeacherSampleVersionDisclosure,
  GUAN_DENG_LESSON3_CORE_IMAGE_IDS,
  GUAN_DENG_LESSON3_PUBLIC_BASE,
  isLesson3TeacherSamplePreloadedVersion,
  LESSON3_C4_METHODOLOGY_NOTE,
  LESSON3_PRODUCTION_PROMPT_MISSING_LABEL,
  LESSON3_TEACHER_SAMPLE_VERSION_IDS,
  loadGuanDengLesson3SampleBundle,
  loadLesson3CompleteTeacherSample,
  prepareLesson3TeacherUploadDemoPayload,
  sanitizeLesson3SampleRelativePath,
} from "@/modules/module-2-ai-comic/lessons/lesson-3/teacher-sample"

const PUBLIC_SAMPLE_DIR = path.resolve(process.cwd(), "public/module-2/samples/guan-deng-lesson3")
const LEGACY_V1_COMPLETED_PATH = path.resolve(
  process.cwd(),
  ".cursor/skills/build-classquest-module2-lesson2/assets/legacy-v1-completed.json",
)

const NOW = "2026-11-19T08:00:00.000Z"
const LATER = "2026-11-19T08:20:00.000Z"

const TINY_STUDENT_PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="),
  ch => ch.charCodeAt(0),
)

function must<T extends { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }>(res: T): Module2Portfolio {
  if (!res.ok) throw new Error(res.reason)
  return res.portfolio
}

/**
 * 基于本地 public/module-2/samples/guan-deng-lesson3 真实静态文件构造 fetch，
 * 支持按文件路径精准注入 HTTP 404 或自定义字节（用于模拟损坏图片或网络恢复）。
 */
function createDiskSampleFetch(overrides?: {
  statusByRelativeFile?: Record<string, number>
  bodyByRelativeFile?: Record<string, Uint8Array | string>
}): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const rawUrl = typeof input === "string"
      ? input
      : input instanceof URL
        ? input.pathname
        : input.url
    const pathname = rawUrl.split("?")[0]!
    const prefix = `${GUAN_DENG_LESSON3_PUBLIC_BASE}/`
    if (!pathname.startsWith(prefix)) {
      return new Response("Not Found", { status: 404 })
    }
    const relEncoded = pathname.slice(prefix.length)
    const relFile = relEncoded
      .split("/")
      .map(seg => decodeURIComponent(seg))
      .join("/")

    const forcedStatus = overrides?.statusByRelativeFile?.[relFile]
    if (forcedStatus && forcedStatus !== 200) {
      return new Response("Simulated Failure", { status: forcedStatus })
    }

    const customBody = overrides?.bodyByRelativeFile?.[relFile]
    if (customBody !== undefined) {
      if (typeof customBody === "string") {
        return new Response(customBody, {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      }
      return new Response(customBody as Uint8Array<ArrayBuffer>, {
        status: 200,
        headers: { "content-type": "image/png" },
      })
    }

    const absPath = path.resolve(PUBLIC_SAMPLE_DIR, relFile)
    if (!absPath.startsWith(PUBLIC_SAMPLE_DIR) || !existsSync(absPath)) {
      return new Response("File Not Found", { status: 404 })
    }

    const buf = readFileSync(absPath)
    const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
    const isJson = relFile.endsWith(".json")
    const isJpeg = relFile.endsWith(".jpg") || relFile.endsWith(".jpeg")
    return new Response(bytes as Uint8Array<ArrayBuffer>, {
      status: 200,
      headers: { "content-type": isJson ? "application/json" : isJpeg ? "image/jpeg" : "image/png" },
    })
  }) as typeof fetch
}

function createNodePrepareDeps(): PrepareModule2ImageDeps {
  return {
    decode: async (blob: Blob) => {
      const bytes = new Uint8Array(await blob.arrayBuffer())
      const sniffed = sniffImageMime(bytes)
      const header = sniffed.ok ? readImageHeader(bytes, sniffed.mime) : null
      return {
        width: header?.width ?? 1254,
        height: header?.height ?? 1254,
        close() {},
      }
    },
    hasAlpha: () => false,
    render: async () => new Blob([TINY_STUDENT_PNG], { type: "image/jpeg" }),
  }
}

async function buildStudentArchiveFixture(): Promise<{
  portfolio: Module2Portfolio
  studentRefAsset: Module2StoredAsset
}> {
  const rawLegacy = JSON.parse(readFileSync(LEGACY_V1_COMPLETED_PATH, "utf8")) as unknown
  const decoded = readModule2Portfolio(rawLegacy)
  if (!decoded.ok) throw new Error(decoded.message)

  const digest = await sha256Hex(TINY_STUDENT_PNG)
  const studentRefAsset: Module2StoredAsset = {
    assetId: `sha256:${digest}`,
    blob: new Blob([TINY_STUDENT_PNG], { type: "image/png" }),
    mime: "image/png",
    byteLength: TINY_STUDENT_PNG.byteLength,
    width: 1,
    height: 1,
    sha256: digest,
    createdAt: NOW,
  }

  let p = must(initializeModule2Lesson2(decoded.value, NOW))
  p = must(setModule2Lesson2CharacterLabel(p, "小禾同学"))
  p = must(setModule2Lesson2CharacterTraits(p, ["圆框眼镜", "绿色校服外套", "白色球鞋"]))
  p = must(confirmModule2Lesson2Character(p, NOW))
  p = must(setModule2Lesson2Palette(p, [
    { hex: "#1E293B", label: "深蓝" },
    { hex: "#F8FAFC", label: "素白" },
    { hex: "#F59E0B", label: "暖黄" },
  ]))
  p = must(markModule2Lesson2PalettePromptCopied(p, NOW))
  p = must(confirmModule2Lesson2Appearance(p, NOW))

  const l2Ctx = captureModule2Lesson2UploadContext(p)!
  const refVer = buildModule2Lesson2ImageVersion({
    id: "student-ref-v1",
    slot: "character-reference",
    sourceSnapshotId: l2Ctx.sourceSnapshotId,
    mainAssetId: studentRefAsset.assetId,
    originalAssetId: studentRefAsset.assetId,
    prompt: "学生自己核对过的角色参考图提示词",
    referenceAssetIds: [],
    createdAt: NOW,
    toolLabel: "",
    note: "",
    lesson2Context: l2Ctx,
  })
  p = addModule2ImageVersion(p, refVer).portfolio
  p = must(selectModule2Lesson2ReferenceVersion(p, refVer.id))
  p = must(confirmModule2Lesson2ReferenceReview(p, {
    featuresVisible: true,
    noObviousConflict: true,
    reusableForLaterFrames: true,
    choiceReason: "人物清楚，可用于后续四格",
  }, NOW))
  p = must(confirmModule2Lesson2SharedSettings(p, NOW))
  p = must(initializeModule2Lesson3(p, NOW))
  p = must(confirmModule2Lesson3Context(p, NOW))
  p = must(setModule2Lesson3SceneDescription(p, "opening", "学生在自己电脑上写的第 1 格草稿描述"))
  p = must(confirmModule2Lesson3PanelDescription(p, "opening", NOW))

  return { portfolio: p, studentRefAsset }
}

function setupIndexedDb() {
  const factory = new IDBFactory()
  const getDb = createModule2DbProvider(factory)
  return {
    getDb,
    repo: new Module2PortfolioRepository(getDb),
    assets: new Module2AssetRepository(getDb),
  }
}

async function countDbAssets(getDb: () => Promise<IDBDatabase>): Promise<number> {
  const db = await getDb()
  return new Promise((resolve, reject) => {
    const req = db.transaction(MODULE2_STORES.assets).objectStore(MODULE2_STORES.assets).count()
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

describe("课时 3 第 4 批：教师完整样例、6 图 4 对照、演示上传与缺图处理回归测试", () => {
  it("A18：载入完整教师样例后，内存档案具备参考图、正式起承、描述与衔接说明，且 6 张核心图与 C1—C4 全部命中清单", async () => {
    const rawManifest = JSON.parse(readFileSync(path.join(PUBLIC_SAMPLE_DIR, "sample-manifest.json"), "utf8")) as {
      images: { id: string; file: string; alt: string; primary: boolean; sha256: string }[]
    }
    const rawDemo = JSON.parse(readFileSync(path.join(PUBLIC_SAMPLE_DIR, "teacher-demo.json"), "utf8")) as {
      connectionReviewExample: string
      panels: { slot: string; sceneDescription: string; promptTemplate: string }[]
      comparisons: { id: string; a: string[]; b: string[] }[]
    }

    const memoryPersistence = createModule2MemoryPersistence()
    const teacherCoordinator = new Module2SaveCoordinator(memoryPersistence, () => undefined, {
      session: "teacher",
    })
    const blankDemo = createNewModule2Portfolio(undefined, NOW)
    teacherCoordinator.hydrate(blankDemo)

    const loaded = await loadLesson3CompleteTeacherSample({
      isTeacherMode: true,
      portfolioId: blankDemo.id,
      now: NOW,
      stageTeacherMemoryAsset: asset => teacherCoordinator.holdMemoryAsset(asset),
      applyTeacherPortfolio: assembled => {
        teacherCoordinator.update(() => assembled)
      },
      loaderOptions: {
        fetchImpl: createDiskSampleFetch(),
      },
    })

    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return

    // 1. 核对 6 张核心图全部命中 sample-manifest.json（含标准 alt 与 SHA-256）
    expect(GUAN_DENG_LESSON3_CORE_IMAGE_IDS).toHaveLength(6)
    for (const coreId of GUAN_DENG_LESSON3_CORE_IMAGE_IDS) {
      const expected = rawManifest.images.find(item => item.id === coreId && item.primary)
      expect(expected).toBeDefined()
      const actual = loaded.bundle.imagesById[coreId]
      expect(actual).toBeDefined()
      expect(actual?.file).toBe(expected?.file)
      expect(actual?.alt).toBe(expected?.alt)
      expect(actual?.sha256).toBe(expected?.sha256)
    }

    // 2. 核对四关对照映射命中 teacher-demo.json
    expect(loaded.bundle.comparisons.map(c => c.id)).toEqual(["C1", "C2", "C3", "C4"])
    expect(getLesson3ComparisonsForStep(loaded.bundle.comparisons, 1).map(c => c.id)).toEqual(["C3"])
    expect(getLesson3ComparisonsForStep(loaded.bundle.comparisons, 2).map(c => c.id)).toEqual(["C1"])
    expect(getLesson3ComparisonsForStep(loaded.bundle.comparisons, 3).map(c => c.id)).toEqual(["C2", "C4"])
    expect(getLesson3ComparisonsForStep(loaded.bundle.comparisons, 4).map(c => c.id)).toEqual(["C3"])

    // 3. 核对教师内存档案四关内容完整非空，且二进制图片资产在教师内存中真实可读
    const teacherPortfolio = teacherCoordinator.getCurrent()!
    expect(teacherPortfolio.sourceSnapshot?.storyTitle).toBe("关灯这件事")
    expect(teacherPortfolio.sourceSnapshot?.isTeachingSample).toBe(true)
    // 不伪造学生身份
    expect(teacherPortfolio.student).toEqual({ clazz: "", studentName: "", classSeatCode: "" })

    const settings = getModule2Lesson3EffectiveSettings(teacherPortfolio)
    expect(settings?.characterLabel).toBe("林禾")
    expect(settings?.traits).toEqual(["短黑发", "深蓝拉链外套", "浅色圆领上衣", "黑色长裤"])
    expect(settings?.visualWords).toEqual(["清晰线条", "明暗对比"])
    expect(settings?.palette.map(p => p.label)).toEqual(["夜蓝", "亮白", "阴影灰"])

    // 仅挂入 3 张正式图（参考图 + 正式起 + 正式承），绝不把对照反例塞进版本列表充当学生迭代
    expect(teacherPortfolio.imageVersions).toHaveLength(3)
    expect(teacherPortfolio.selectedVersions["character-reference"]).toBe(LESSON3_TEACHER_SAMPLE_VERSION_IDS.characterReference)
    expect(teacherPortfolio.selectedVersions.opening).toBe(LESSON3_TEACHER_SAMPLE_VERSION_IDS.opening)
    expect(teacherPortfolio.selectedVersions.development).toBe(LESSON3_TEACHER_SAMPLE_VERSION_IDS.development)

    const readableAssetIds = new Set<string>()
    for (const ver of teacherPortfolio.imageVersions) {
      const stored = await teacherCoordinator.readAsset(ver.mainAssetId)
      const probed = await probeStoredImageAsset(stored, false)
      expect(probed.ok).toBe(true)
      readableAssetIds.add(ver.mainAssetId)
    }

    const refVer = getModule2Lesson3EffectiveReferenceVersion(teacherPortfolio, {
      readabilityVerified: true,
      readableAssetIds,
    })
    expect(refVer?.id).toBe(LESSON3_TEACHER_SAMPLE_VERSION_IDS.characterReference)

    expect(teacherPortfolio.lesson3?.panels.opening.sceneDescription).toBe(
      rawDemo.panels.find(p => p.slot === "opening")?.sceneDescription,
    )
    expect(teacherPortfolio.lesson3?.panels.development.sceneDescription).toBe(
      rawDemo.panels.find(p => p.slot === "development")?.sceneDescription,
    )
    expect(teacherPortfolio.lesson3?.connectionReview.text).toBe(rawDemo.connectionReviewExample)

    // 教师内存样例在课时 3 前三关演示上下文就绪，但绝不被算作学生课程完成（step4 / completed 为 false）
    const gates = computeModule2Lesson3Gates(teacherPortfolio, {
      readabilityVerified: true,
      readableAssetIds,
    })
    expect(gates.step1).toBe(true)
    expect(gates.step2).toBe(true)
    expect(gates.step3).toBe(true)
    expect(gates.step4).toBe(false)
    expect(gates.completed).toBe(false)
    expect(computeModule2Lesson1Gates(teacherPortfolio).completed).toBe(false)
    expect(computeModule2Lesson2Gates(teacherPortfolio).completed).toBe(false)
    expect(canStartModule2Lesson3(teacherPortfolio)).toBe(false)
  })

  it("A19：C3 真实产出 2+2=4 个独立图位不去重；C4 明确下午正式承与细节说明；课堂模板与 generation-log 制作记录严格区分", async () => {
    const bundleRes = await loadGuanDengLesson3SampleBundle({
      fetchImpl: createDiskSampleFetch(),
    })
    expect(bundleRes.ok).toBe(true)
    if (!bundleRes.ok) return
    const { bundle } = bundleRes

    // 1. C3 序列 A [opening-clear, opening-clear] + 序列 B [opening-clear, development-clear] = 4 个独立图位
    const c3 = bundle.comparisons.find(c => c.id === "C3")!
    expect(c3.layout).toBe("two-sequences")
    expect(c3.neutralLabelA).toBe("序列 A")
    expect(c3.neutralLabelB).toBe("序列 B")
    expect(c3.slotsA).toHaveLength(2)
    expect(c3.slotsB).toHaveLength(2)
    expect(c3.slotsA.length + c3.slotsB.length).toBe(4)
    expect(c3.slotsA.map(s => s.assetId)).toEqual(["opening-clear", "opening-clear"])
    expect(c3.slotsB.map(s => s.assetId)).toEqual(["opening-clear", "development-clear"])
    // 4 个图位拥有各自独立的唯一 slotKey，绝不合并
    const uniqueSlotKeys = new Set([...c3.slotsA, ...c3.slotsB].map(s => s.slotKey))
    expect(uniqueSlotKeys.size).toBe(4)

    // 2. C1、C2、C4 中性标签及 C4 时间线与细节差异说明
    const c1 = bundle.comparisons.find(c => c.id === "C1")!
    expect(c1.neutralLabelA).toBe("示例 A")
    expect(c1.neutralLabelB).toBe("示例 B")
    expect(c1.slotsA[0]?.assetId).toBe("opening-too-close")
    expect(c1.slotsB[0]?.assetId).toBe("opening-clear")

    const c2 = bundle.comparisons.find(c => c.id === "C2")!
    expect(c2.layout).toBe("pair-with-reference")
    expect(c2.referenceSlot?.assetId).toBe("character-reference")
    expect(c2.referenceSlot?.file).toBe("linhe-reference.jpg")
    expect(c2.slotsA[0]?.assetId).toBe("development-character-drift")
    expect(c2.slotsB[0]?.assetId).toBe("development-clear")

    const c4 = bundle.comparisons.find(c => c.id === "C4")!
    expect(c4.optional).toBe(true)
    expect(c4.slotsA[0]?.assetId).toBe("development-wrong-time")
    expect(c4.slotsB[0]?.assetId).toBe("development-clear")
    expect(c4.methodologyNote).toBe(LESSON3_C4_METHODOLOGY_NOTE)
    expect(c4.methodologyNote).toContain("次日下午日光图才是符合本课“承”的正式示例")
    expect(c4.methodologyNote).toContain("书包肩带")

    // 3. 课堂示范模板与 generation-log.json 实际制作记录严格区分，绝不混充
    const charProd = bundle.productionByAssetId["character-reference"]!
    expect(charProd.hasRetainedPrompt).toBe(false)
    expect(charProd.actualPrompt).toBeNull()
    expect(charProd.actualPromptDisplay).toBe(LESSON3_PRODUCTION_PROMPT_MISSING_LABEL)

    const openProd = bundle.productionByAssetId["opening-clear"]!
    expect(openProd.hasRetainedPrompt).toBe(true)
    expect(openProd.actualPrompt).toContain("Use case: lighting-weather")
    expect(openProd.inputs).toEqual(["provenance/opening-original-warm.jpg"])
    expect(openProd.actualPrompt).not.toBe(bundle.demo.panels.opening.promptTemplate)

    const devProd = bundle.productionByAssetId["development-clear"]!
    expect(devProd.hasRetainedPrompt).toBe(true)
    expect(devProd.actualPrompt).toContain("Use case illustration-story")
    // 正式“承”的历史制作参考必须如实指向 provenance/upstream-panel03.jpg，绝不谎称是 linhe-reference.jpg
    expect(devProd.inputs).toEqual(["provenance/upstream-panel03.jpg"])
    expect(devProd.inputs).not.toContain("linhe-reference.jpg")
    expect(devProd.actualPrompt).not.toBe(bundle.demo.panels.development.promptTemplate)

    // 4. 核对载入内存后的版本记录与披露视图模型
    const memoryPersistence = createModule2MemoryPersistence()
    const teacherCoordinator = new Module2SaveCoordinator(memoryPersistence, () => undefined, { session: "teacher" })
    const blank = createNewModule2Portfolio(undefined, NOW)
    teacherCoordinator.hydrate(blank)

    const loaded = await loadLesson3CompleteTeacherSample({
      isTeacherMode: true,
      portfolioId: blank.id,
      now: NOW,
      stageTeacherMemoryAsset: asset => teacherCoordinator.holdMemoryAsset(asset),
      applyTeacherPortfolio: assembled => { teacherCoordinator.update(() => assembled) },
      loaderOptions: { fetchImpl: createDiskSampleFetch() },
    })
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return

    const tp = teacherCoordinator.getCurrent()!
    // 工作台草稿框放的是中文课堂示范模板
    expect(tp.lesson3?.panels.opening.promptDraft).toBe(bundle.demo.panels.opening.promptTemplate)
    expect(tp.lesson3?.panels.development.promptDraft).toBe(bundle.demo.panels.development.promptTemplate)

    // 而版本自身保存的是 generation-log 真实记录（无留存则为空串，绝不偷填中文模板，也绝不伪造附了 linhe-reference.png）
    const charVer = tp.imageVersions.find(v => v.id === LESSON3_TEACHER_SAMPLE_VERSION_IDS.characterReference)!
    const openVer = tp.imageVersions.find(v => v.id === LESSON3_TEACHER_SAMPLE_VERSION_IDS.opening)!
    const devVer = tp.imageVersions.find(v => v.id === LESSON3_TEACHER_SAMPLE_VERSION_IDS.development)!

    expect(isLesson3TeacherSamplePreloadedVersion(tp, charVer)).toBe(true)
    expect(charVer.prompt).toBe("")
    expect(openVer.prompt).toBe(openProd.actualPrompt)
    expect(devVer.prompt).toBe(devProd.actualPrompt)
    expect(openVer.referenceAssetIds).toEqual([])
    expect(devVer.referenceAssetIds).toEqual([])

    const charDisc = getLesson3TeacherSampleVersionDisclosure(charVer.id, bundle)!
    const devDisc = getLesson3TeacherSampleVersionDisclosure(devVer.id, bundle)!
    expect(charDisc.actualPromptDisplay).toBe("制作提示词未留存")
    expect(devDisc.historicalInputs).toEqual(["provenance/upstream-panel03.jpg"])
    expect(devDisc.historicalNote).toContain("upstream-panel03.jpg")
  })

  it("A20：已有学生档案下进入教师模式、载入课时 3 样例、执行真实演示上传与演示完成、再退出教师模式，学生 IndexedDB 档案与 revision 100% 不变", async () => {
    const db = setupIndexedDb()
    const { portfolio: initialStudentPortfolio, studentRefAsset } = await buildStudentArchiveFixture()

    // 先将学生档案与学生参考图真实存入 IndexedDB
    const importedStudent = await db.repo.replaceAtomically(initialStudentPortfolio, [studentRefAsset])
    const savedStudent = await db.repo.savePortfolio({
      ...initialStudentPortfolio,
      revision: importedStudent.revision,
      updatedAt: NOW,
    })

    const beforeStudentFromDb = await db.repo.getActivePortfolio()
    const beforeAssetCount = await countDbAssets(db.getDb)
    expect(beforeStudentFromDb).not.toBeNull()
    expect(beforeStudentFromDb?.revision).toBe(savedStudent.revision)
    expect(beforeAssetCount).toBe(1)
    const beforeSnapshotJson = JSON.stringify(beforeStudentFromDb)

    // 模拟进入教师模式：建立独立内存持久化与教师协调器，并登记一个测试用 objectURL 验证退出释放
    const revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined)
    try {
      const teacherPersistence = createModule2MemoryPersistence()
      teacherPersistence.assets.rememberObjectUrl?.("blob:teacher-demo-preview-1")
      const teacherCoordinator = new Module2SaveCoordinator(teacherPersistence, () => undefined, {
        session: "teacher",
      })
      const blankDemo = createNewModule2Portfolio(undefined, NOW)
      teacherCoordinator.hydrate(blankDemo)

      // 教师模式下任何试图改动学生档案的操作一律被拦截（返回 false）
      const blockedMutation = await runModule2StudentArchiveMutation(true, async () => {
        await db.repo.clearActivePortfolio()
      })
      expect(blockedMutation).toBe(false)

      // 1) 教师载入课时 3 完整讲解样例
      const loaded = await loadLesson3CompleteTeacherSample({
        isTeacherMode: true,
        portfolioId: blankDemo.id,
        now: NOW,
        stageTeacherMemoryAsset: asset => teacherCoordinator.holdMemoryAsset(asset),
        applyTeacherPortfolio: assembled => { teacherCoordinator.update(() => assembled) },
        loaderOptions: { fetchImpl: createDiskSampleFetch() },
      })
      expect(loaded.ok).toBe(true)
      if (!loaded.ok) return

      // 2) 教师在第 2 关子步骤 3 执行「用教师预置图演示上传流程」（正式“起” opening-clear.png）
      const demoUploadPrep = await prepareLesson3TeacherUploadDemoPayload("opening", {
        cachedBundle: loaded.bundle,
        fetchImpl: createDiskSampleFetch(),
        now: LATER,
      })
      expect(demoUploadPrep.ok).toBe(true)
      if (!demoUploadPrep.ok) return
      expect(demoUploadPrep.payload.actualProductionPrompt).toBe(
        loaded.bundle.productionByAssetId["opening-clear"]?.actualPrompt,
      )
      expect(demoUploadPrep.payload.honestReferenceAssetIds).toEqual([])

      const submitRes = await uploadModule2Lesson3PanelImage({
        file: demoUploadPrep.payload.file,
        input: {
          slot: "opening",
          prompt: demoUploadPrep.payload.actualProductionPrompt,
          promptConfirmedAt: LATER,
          referenceAssetIds: demoUploadPrep.payload.honestReferenceAssetIds,
          note: demoUploadPrep.payload.note,
        },
        captureUpload: req => captureModule2Lesson3PanelUpload(teacherCoordinator, req),
        submit: (prepared, capture) => teacherCoordinator.submitPreparedImage(prepared, capture),
        trackWork: work => teacherCoordinator.trackImageWork(work),
        prepareDeps: createNodePrepareDeps(),
      })

      expect(submitRes.status).toBe("saved")
      expect(submitRes.versionId).toBeTruthy()

      // 教师在版本列表中点“选用这张”切换到刚演示上传的新版本，并在第 4 关点击“演示完成”
      teacherCoordinator.update((cur) => {
        const selected = selectModule2Lesson3PanelVersion(cur, "opening", submitRes.versionId!, LATER)
        if (!selected.ok) return cur
        // 因现在 opening 有 2 个版本，教师补充演示对比说明或直接演示完成
        return selected.portfolio
      })
      teacherCoordinator.update((cur) => {
        const res = confirmModule2Lesson3Completion(cur, LATER)
        return res.ok ? res.portfolio : cur
      })
      await teacherCoordinator.flush()

      // 3) 教师退出教师模式：等待在途任务、清空内存档案、释放全部内存图片与 objectURL
      await teacherCoordinator.finishOpenImageCommitThenInvalidate()
      teacherCoordinator.hydrate(null)
      teacherCoordinator.releaseHeldImages()

      expect(revokeSpy).toHaveBeenCalledWith("blob:teacher-demo-preview-1")
      expect(await teacherPersistence.assets.getAsset(loaded.portfolio.imageVersions[0]!.mainAssetId)).toBeNull()

      // 4) 核查学生本机 IndexedDB：档案 JSON、revision、图片资产数量 100% 纹丝不动！
      const afterStudentFromDb = await db.repo.getActivePortfolio()
      const afterAssetCount = await countDbAssets(db.getDb)
      expect(afterStudentFromDb?.revision).toBe(savedStudent.revision)
      expect(JSON.stringify(afterStudentFromDb)).toBe(beforeSnapshotJson)
      expect(afterAssetCount).toBe(1)
      expect(await db.assets.getAsset(studentRefAsset.assetId)).not.toBeNull()
    } finally {
      revokeSpy.mockRestore()
    }
  })

  it("A21：模拟样例 PNG 404、PNG 字节损坏/哈希不符或清单 404 时，精确报告缺失素材名且支持重试，绝不静默替换或报假就绪，且不影响学生编辑", async () => {
    const memoryPersistence = createModule2MemoryPersistence()
    const teacherCoordinator = new Module2SaveCoordinator(memoryPersistence, () => undefined, {
      session: "teacher",
    })
    const blankDemo = createNewModule2Portfolio(undefined, NOW)
    teacherCoordinator.hydrate(blankDemo)

    // 场景 1：模拟 opening-clear.jpg 返回 HTTP 404
    const missingPngResult = await loadLesson3CompleteTeacherSample({
      isTeacherMode: true,
      portfolioId: blankDemo.id,
      now: NOW,
      stageTeacherMemoryAsset: asset => teacherCoordinator.holdMemoryAsset(asset),
      applyTeacherPortfolio: assembled => { teacherCoordinator.update(() => assembled) },
      loaderOptions: {
        fetchImpl: createDiskSampleFetch({
          statusByRelativeFile: { "opening-clear.jpg": 404 },
        }),
      },
    })

    expect(missingPngResult.ok).toBe(false)
    if (!missingPngResult.ok) {
      expect(missingPngResult.missingAssets).toEqual(["opening-clear.jpg（正式起）"])
      expect(missingPngResult.message).toContain("opening-clear.jpg（正式起）")
    }
    // 教师内存必须仍保持原空白态，绝不写入残缺样例或虚报完整就绪
    expect(teacherCoordinator.getCurrent()?.lesson3).toBeNull()
    expect(teacherCoordinator.getCurrent()?.imageVersions).toHaveLength(0)

    // 场景 2：模拟 development-clear.jpg 被静默替换成另一张图片（格式/SHA-256 与清单不一致 / 损坏）
    const wrongBytesResult = await loadLesson3CompleteTeacherSample({
      isTeacherMode: true,
      portfolioId: blankDemo.id,
      now: NOW,
      stageTeacherMemoryAsset: asset => teacherCoordinator.holdMemoryAsset(asset),
      applyTeacherPortfolio: assembled => { teacherCoordinator.update(() => assembled) },
      loaderOptions: {
        fetchImpl: createDiskSampleFetch({
          bodyByRelativeFile: { "development-clear.jpg": TINY_STUDENT_PNG },
        }),
      },
    })

    expect(wrongBytesResult.ok).toBe(false)
    if (!wrongBytesResult.ok) {
      expect(wrongBytesResult.missingAssets).toEqual(["development-clear.jpg（正式承）"])
    }
    expect(teacherCoordinator.getCurrent()?.lesson3).toBeNull()

    // 场景 3：模拟教师演示上传时预置图 404，随后网络恢复点击“重试加载”成功
    const demoFail = await prepareLesson3TeacherUploadDemoPayload("opening", {
      fetchImpl: createDiskSampleFetch({
        statusByRelativeFile: { "opening-clear.jpg": 404 },
      }),
    })
    expect(demoFail.ok).toBe(false)
    if (!demoFail.ok) {
      expect(demoFail.missingAssets).toEqual(["opening-clear.jpg（正式起）"])
    }

    const demoRetryOk = await prepareLesson3TeacherUploadDemoPayload("opening", {
      fetchImpl: createDiskSampleFetch(),
    })
    expect(demoRetryOk.ok).toBe(true)

    // 场景 4：模拟 teacher-demo.json 404 时准确列出缺失配置文件名；同时学生端编辑完全不受阻断
    const missingJsonRes = await loadGuanDengLesson3SampleBundle({
      fetchImpl: createDiskSampleFetch({
        statusByRelativeFile: { "teacher-demo.json": 404 },
      }),
    })
    expect(missingJsonRes.ok).toBe(false)
    if (!missingJsonRes.ok) {
      expect(missingJsonRes.missingAssets).toEqual(["teacher-demo.json"])
    }

    // 学生正常编辑描述完全独立运行，零依赖教师静态素材
    const { portfolio: studentPortfolio } = await buildStudentArchiveFixture()
    const editedStudent = setModule2Lesson3SceneDescription(
      studentPortfolio,
      "development",
      "即使教学素材 404，学生正常编辑第 2 格画面描述依然顺畅保存",
    )
    expect(editedStudent.ok).toBe(true)

    // 路径安全防护：拒绝路径穿越或外链协议
    expect(sanitizeLesson3SampleRelativePath("../secret.png")).toBeNull()
    expect(sanitizeLesson3SampleRelativePath("https://example.com/a.png")).toBeNull()
    expect(sanitizeLesson3SampleRelativePath("provenance/upstream-panel03.png")).toBe("provenance/upstream-panel03.png")
  })

  it("A22：对照图与工作台图片遵循 object-contain、清单标准 alt、onError 缺图重试与灯箱关闭回焦契约", () => {
    const deckCode = readFileSync(
      path.resolve(process.cwd(), "src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3ComparisonDeck.tsx"),
      "utf8",
    )
    const bannerCode = readFileSync(
      path.resolve(process.cwd(), "src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3TeacherDemoBanner.tsx"),
      "utf8",
    )
    const workshopCode = readFileSync(
      path.resolve(process.cwd(), "src/modules/module-2-ai-comic/lessons/lesson-3/components/Lesson3PanelWorkshop.tsx"),
      "utf8",
    )

    expect(deckCode).toContain("object-contain")
    expect(deckCode).not.toContain("object-cover")
    expect(deckCode).toContain("onError")
    expect(deckCode).toContain("重试加载")
    expect(deckCode).toContain("onCloseAutoFocus")
    expect(deckCode).toContain("展开观察分析")
    expect(deckCode).toContain("课堂时间充裕选讲")

    expect(bannerCode).toContain("载入本课完整讲解样例")
    expect(bannerCode).toContain("清空回空白演示")
    expect(bannerCode).toContain("重试加载")

    expect(workshopCode).toContain("用教师预置图演示上传流程")
    expect(workshopCode).toContain("LESSON3_CLASSROOM_PROMPT_TEMPLATE_BADGE")
    expect(workshopCode).not.toContain("object-cover")
  })
})
