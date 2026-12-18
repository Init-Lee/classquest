/**
 * 文件说明：模块 2 课时 4 B3 阶段教师讲解样例、6 图 4 对照、留存状态诚实披露与学生库零污染回归测试。
 * 职责：覆盖验收标准 A07 与 A08。核对课时 4 的 3 张新 jpg 与课时 3 引用图的尺寸、字节数和 sha256；验证转格 2 版、合格 1 版，以及转、台阶太亮、合的实投附图。第 3 关 ending-echo 的 A 组仍是两个 opening 槽位。课堂演练标记只在临时改勾选时出现。教师流程不写入学生 IndexedDB。
 * 更新触发：当 `lessons/lesson-4/teacher-sample.ts`、`Lesson4ComparisonDeck.tsx`、`Lesson4TeacherDemoBanner.tsx`、`lesson4-teacher-sample-context.tsx` 或 `public/module-2/samples/guan-deng-lesson4/` 元数据调整时，需要同步更新本文件。
 */

import { existsSync, readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { IDBFactory } from "fake-indexeddb"
import { describe, expect, it } from "vitest"
import { Module2SaveCoordinator } from "@/modules/module-2-ai-comic/app/providers/module2-save-coordinator"
import {
  createModule2MemoryPersistence,
  runModule2StudentArchiveMutation,
} from "@/modules/module-2-ai-comic/app/providers/module2-teacher-mode"
import {
  addModule2ImageVersion,
  buildModule2Lesson2ImageVersion,
  buildModule2Lesson3ImageVersion,
  captureModule2Lesson2UploadContext,
  captureModule2Lesson3UploadContext,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import {
  confirmModule2SourceImportDraft,
  confirmModule2Storyboard,
  confirmModule2VisualDirection,
  markModule2SampleViewed,
  saveModule2SourceImportDraft,
  setModule2SampleObservation,
  setModule2SceneSentence,
  setModule2VisualReason,
  setModule2VisualWords,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson1-update"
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
  confirmModule2Lesson3BothPanels,
  confirmModule2Lesson3Completion,
  confirmModule2Lesson3Context,
  confirmModule2Lesson3PanelDescription,
  confirmModule2Lesson3PanelReview,
  initializeModule2Lesson3,
  selectModule2Lesson3PanelVersion,
  setModule2Lesson3ConnectionText,
  setModule2Lesson3PromptDraft,
  setModule2Lesson3SceneDescription,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson3-update"
import {
  computeModule2Lesson4Gates,
  countModule2Lesson4ReadablePanelVersions,
  isLesson4ChoiceReviewValid,
  lesson4ChoiceReviewRequired,
  listModule2Lesson4AvailableSources,
  pointerFromRoundSource,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors"
import {
  confirmModule2Lesson4Check1,
  confirmModule2Lesson4Context,
  initializeModule2Lesson4,
  setModule2Lesson4SceneDescription,
} from "@/modules/module-2-ai-comic/domains/portfolio/lesson4-update"
import {
  createNewModule2Portfolio,
  MODULE2_SCHEMA_VERSION,
  type Module2Portfolio,
  type Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import type { PrepareModule2ImageDeps } from "@/modules/module-2-ai-comic/features/assets/asset-service"
import { readImageHeader, sniffImageMime } from "@/modules/module-2-ai-comic/features/assets/image-sniff"
import { sha256Hex } from "@/modules/module-2-ai-comic/features/assets/sha256"
import {
  captureModule2Lesson4PanelUpload,
  uploadModule2Lesson4PanelImage,
} from "@/modules/module-2-ai-comic/features/assets/upload-lesson4-panel-image"
import { createModule2DbProvider, MODULE2_STORES } from "@/modules/module-2-ai-comic/infra/persistence/indexeddb/connection"
import { Module2PortfolioRepository } from "@/modules/module-2-ai-comic/infra/persistence/repositories/portfolio.repository"
import { Lesson4ComparisonCard } from "@/modules/module-2-ai-comic/lessons/lesson-4/components/Lesson4ComparisonDeck"
import { canEnterModule2Lesson4Step, canOpenModule2Lesson4 } from "@/modules/module-2-ai-comic/lessons/lesson-4/guards"
import {
  getLesson4StepComparisons,
  getLesson4TeacherSampleVersionDisclosure,
  GUAN_DENG_LESSON4_CORE_IMAGE_IDS,
  GUAN_DENG_LESSON4_PUBLIC_BASE,
  isLesson4TeacherSamplePreloadedVersion,
  LESSON4_CLASSROOM_DRILL_ENDING_LABEL,
  LESSON4_CLASSROOM_DRILL_TURN_LABEL,
  LESSON4_PRODUCTION_INPUTS_MISSING_LABEL,
  LESSON4_PRODUCTION_PROMPT_MISSING_LABEL,
  LESSON4_TEACHER_SAMPLE_VERSION_IDS,
  loadGuanDengLesson4SampleBundle,
  prepareLesson4CompleteTeacherDemoSample,
  prepareLesson4TeacherUploadDemoPayload,
  sanitizeLesson4SamplePublicUrl,
} from "@/modules/module-2-ai-comic/lessons/lesson-4/teacher-sample"

const PUBLIC_ROOT = path.resolve(process.cwd(), "public")
const LESSON4_SAMPLE_DIR = path.resolve(PUBLIC_ROOT, "module-2/samples/guan-deng-lesson4")

const NOW = "2026-12-03T08:00:00.000Z"
const LATER = "2026-12-03T08:15:00.000Z"

const TINY_STUDENT_PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="),
  ch => ch.charCodeAt(0),
)

function must<T extends { ok: true; portfolio: Module2Portfolio } | { ok: false; reason: string }>(res: T): Module2Portfolio {
  if (!res.ok) throw new Error(res.reason)
  return res.portfolio
}

/**
 * 基于 `public/` 真实静态文件构造离线测试 fetch，支持按公共 URL 注入 HTTP 状态码或字节篡改。
 */
function createPublicDiskFetch(overrides?: {
  statusByUrl?: Record<string, number>
  bodyByUrl?: Record<string, Uint8Array | string>
}): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const rawUrl = typeof input === "string"
      ? input
      : input instanceof URL
        ? input.pathname
        : input.url
    const pathname = rawUrl.split("?")[0]!
    if (!pathname.startsWith("/module-2/samples/")) {
      return new Response("Not Found", { status: 404 })
    }

    const forcedStatus = overrides?.statusByUrl?.[pathname]
    if (forcedStatus && forcedStatus !== 200) {
      return new Response("Forced Error", { status: forcedStatus })
    }

    if (overrides?.bodyByUrl && Object.prototype.hasOwnProperty.call(overrides.bodyByUrl, pathname)) {
      const custom = overrides.bodyByUrl[pathname]!
      if (typeof custom === "string") {
        return new Response(custom, {
          status: 200,
          headers: { "content-type": "application/json; charset=utf-8" },
        })
      }
      const copy = new Uint8Array(custom.byteLength)
      copy.set(custom)
      return new Response(copy, {
        status: 200,
        headers: { "content-type": pathname.endsWith(".png") ? "image/png" : "image/jpeg" },
      })
    }

    const diskPath = path.resolve(PUBLIC_ROOT, pathname.replace(/^\/+/, ""))
    if (!diskPath.startsWith(PUBLIC_ROOT) || !existsSync(diskPath)) {
      return new Response("Missing", { status: 404 })
    }

    const buf = readFileSync(diskPath)
    if (pathname.endsWith(".json")) {
      return new Response(buf.toString("utf-8"), {
        status: 200,
        headers: { "content-type": "application/json; charset=utf-8" },
      })
    }
    const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
    const copy = new Uint8Array(bytes.byteLength)
    copy.set(bytes)
    return new Response(copy, {
      status: 200,
      headers: { "content-type": pathname.endsWith(".png") ? "image/png" : "image/jpeg" },
    })
  }) as typeof fetch
}

/** 构造用于测试上传协调器的无 DOM Canvas 直通图像处理器（校验真实 JPEG/PNG 头与尺寸）。 */
function makePassthroughPrepareDeps(): PrepareModule2ImageDeps {
  return {
    decode: async (blob: Blob) => {
      const bytes = new Uint8Array(await blob.arrayBuffer())
      const sniff = sniffImageMime(bytes)
      if (!sniff.ok) throw new Error("bad-image")
      const header = readImageHeader(bytes, sniff.mime)
      if (!header) throw new Error("bad-header")
      return {
        width: header.width,
        height: header.height,
        close: () => undefined,
      }
    },
    hasAlpha: () => false,
    render: async () => new Blob([TINY_STUDENT_PNG], { type: "image/jpeg" }),
  }
}

async function createStoredStudentPngAsset(tagByte: number, createdAt: string): Promise<Module2StoredAsset> {
  // 构造带真实不同 sha256 的存储记录
  const base = new Uint8Array(TINY_STUDENT_PNG.byteLength + 1)
  base.set(TINY_STUDENT_PNG, 0)
  base[TINY_STUDENT_PNG.byteLength] = tagByte
  const digest = await sha256Hex(base)
  return {
    assetId: `sha256:${digest}`,
    sha256: digest,
    mime: "image/png",
    width: 1,
    height: 1,
    byteLength: base.byteLength,
    blob: new Blob([base], { type: "image/png" }),
    createdAt,
  }
}

async function buildCompletedLesson3StudentPortfolio(now: string): Promise<{
  portfolio: Module2Portfolio
  assets: Module2StoredAsset[]
}> {
  const refAsset = await createStoredStudentPngAsset(1, now)
  const openAsset = await createStoredStudentPngAsset(2, now)
  const devAsset = await createStoredStudentPngAsset(3, now)

  const base = {
    ...createNewModule2Portfolio(
      {
        clazz: "初一（2）班",
        studentName: "陈小雨",
        classSeatCode: "0216",
      },
      now,
    ),
    id: "m2p-student-l4-real",
  }
  const staged = saveModule2SourceImportDraft(base, {
    origin: "manual",
    filename: null,
    sourceFileSha256: null,
    importedAt: now,
    sourceConfirmedAt: null,
    student: { ...base.student },
    storyTitle: "走廊尽头的旧雨伞",
    parts: {
      opening: "傍晚放学时突降大雨，我在走廊尽头看见一把挂在窗钩上的深绿旧雨伞。",
      development: "第二天课间我去失物招领处询问，值日同学指着伞柄上的木牌让我看名字缩写。",
      turn: "放学前我蹲在图书角翻开旧借书卡，发现那个缩写正是刚转学同桌留下的记号。",
      ending: "周五雨停后的傍晚，我把擦干的旧雨伞挂回窗钩，并在木牌旁系上一张回信小卡。",
    },
    isTeachingSample: false,
    importNote: "",
  }, now)
  let p = must(confirmModule2SourceImportDraft(staged, {
    snapshotId: "m2src-stu-real-1",
    student: base.student,
    now,
  }))

  p = setModule2SampleObservation(markModule2SampleViewed(p, now), "四格漫画每格只抓一个最关键的动作瞬间。", now)
  p = setModule2SceneSentence(p, "opening", "傍晚大雨，我在走廊窗钩前停步望向深绿旧雨伞。", now)
  p = setModule2SceneSentence(p, "development", "课间失物处，值日同学指着伞柄上的木牌缩写给我看。", now)
  p = setModule2SceneSentence(p, "turn", "放学前图书角，我蹲在书架旁比对旧借书卡上的同名缩写。", now)
  p = setModule2SceneSentence(p, "ending", "雨停后的傍晚，我把系好回信卡的旧雨伞挂回走廊窗钩。", now)
  p = must(confirmModule2Storyboard(p, now))
  p = setModule2VisualWords(p, ["清晰线条", "柔和光影"], now)
  p = setModule2VisualReason(p, "清晰线条方便辨认木牌与借书卡细节。", now)
  p = must(confirmModule2VisualDirection(p, now))

  p = must(initializeModule2Lesson2(p, now))
  p = must(setModule2Lesson2CharacterLabel(p, "陈小雨"))
  p = must(setModule2Lesson2CharacterTraits(p, ["齐肩黑发", "浅灰校服外套", "深蓝书包"]))
  p = must(confirmModule2Lesson2Character(p, now))
  p = must(setModule2Lesson2Palette(p, [
    { hex: "#2F4F4F", label: "雨伞绿" },
    { hex: "#E8ECEF", label: "走廊灰白" },
    { hex: "#8B5A2B", label: "木牌棕" },
  ]))
  p = must(markModule2Lesson2PalettePromptCopied(p, now))
  p = must(confirmModule2Lesson2Appearance(p, now))

  const l2Ctx = captureModule2Lesson2UploadContext(p)
  if (!l2Ctx) throw new Error("missing l2 context")
  const refVer = buildModule2Lesson2ImageVersion({
    id: "v-stu-ref",
    slot: "character-reference",
    sourceSnapshotId: l2Ctx.sourceSnapshotId,
    mainAssetId: refAsset.assetId,
    originalAssetId: refAsset.assetId,
    prompt: "齐肩黑发初中生角色设定图",
    referenceAssetIds: [],
    createdAt: now,
    toolLabel: "测试工具",
    note: "",
    lesson2Context: l2Ctx,
  })
  p = addModule2ImageVersion({ ...p, assetIds: [refAsset.assetId, openAsset.assetId, devAsset.assetId] }, refVer).portfolio
  p = must(selectModule2Lesson2ReferenceVersion(p, "v-stu-ref"))
  p = must(confirmModule2Lesson2ReferenceReview(p, {
    featuresVisible: true,
    noObviousConflict: true,
    reusableForLaterFrames: true,
    choiceReason: "校服外套与书包特征清楚。",
  }, now))
  p = must(confirmModule2Lesson2SharedSettings(p, now))

  const readable = new Set([refAsset.assetId, openAsset.assetId, devAsset.assetId])
  const gateOpts = { readableAssetIds: readable, readabilityVerified: true }

  p = must(initializeModule2Lesson3(p, now, gateOpts))
  p = must(confirmModule2Lesson3Context(p, now, gateOpts))
  p = must(setModule2Lesson3SceneDescription(p, "opening", "傍晚走廊窗边挂着深绿旧雨伞，陈小雨停步抬头查看。"))
  p = must(setModule2Lesson3PromptDraft(p, "opening", "走廊尽头深绿旧雨伞单格漫画"))
  p = must(confirmModule2Lesson3PanelDescription(p, "opening", now))

  const openCtx = captureModule2Lesson3UploadContext(p, "opening", now, gateOpts)
  if (!openCtx) throw new Error("missing openCtx")
  const openVer = buildModule2Lesson3ImageVersion({
    id: "v-stu-open",
    slot: "opening",
    sourceSnapshotId: p.sourceSnapshot!.id,
    mainAssetId: openAsset.assetId,
    originalAssetId: openAsset.assetId,
    prompt: "走廊尽头深绿旧雨伞单格漫画",
    promptConfirmedAt: now,
    referenceAssetIds: [refAsset.assetId],
    createdAt: now,
    toolLabel: "测试工具",
    note: "",
    lesson3Context: openCtx,
  })
  p = addModule2ImageVersion(p, openVer).portfolio
  p = must(selectModule2Lesson3PanelVersion(p, "opening", "v-stu-open", now, gateOpts))
  p = must(confirmModule2Lesson3PanelReview(p, "opening", now, gateOpts))

  p = must(setModule2Lesson3SceneDescription(p, "development", "失物招领处桌前，值日同学指着伞柄木牌上的缩写。"))
  p = must(setModule2Lesson3PromptDraft(p, "development", "失物招领处查看伞柄木牌单格漫画"))
  p = must(confirmModule2Lesson3PanelDescription(p, "development", now))

  const devCtx = captureModule2Lesson3UploadContext(p, "development", now, gateOpts)
  if (!devCtx) throw new Error("missing devCtx")
  const devVer = buildModule2Lesson3ImageVersion({
    id: "v-stu-dev",
    slot: "development",
    sourceSnapshotId: p.sourceSnapshot!.id,
    mainAssetId: devAsset.assetId,
    originalAssetId: devAsset.assetId,
    prompt: "失物招领处查看伞柄木牌单格漫画",
    promptConfirmedAt: now,
    referenceAssetIds: [refAsset.assetId, openAsset.assetId],
    createdAt: now,
    toolLabel: "测试工具",
    note: "",
    lesson3Context: devCtx,
  })
  p = addModule2ImageVersion(p, devVer).portfolio
  p = must(selectModule2Lesson3PanelVersion(p, "development", "v-stu-dev", now, gateOpts))
  p = must(confirmModule2Lesson3PanelReview(p, "development", now, gateOpts))
  p = must(confirmModule2Lesson3BothPanels(p, now, gateOpts))
  p = must(setModule2Lesson3ConnectionText(p, "两格都保留了深绿旧雨伞和校服特征，地点从走廊自然过渡到失物处。", gateOpts))
  p = must(confirmModule2Lesson3Completion(p, now, gateOpts))

  p = must(initializeModule2Lesson4(p, now, gateOpts))
  p = must(confirmModule2Lesson4Context(p, now, gateOpts))
  p = must(setModule2Lesson4SceneDescription(p, "turn", "陈小雨蹲在图书角书架前，手里拿着旧借书卡核对缩写。"))

  const validated = readModule2Portfolio(p)
  if (!validated.ok) throw new Error(validated.errors.join("; "))

  return {
    portfolio: validated.value,
    assets: [refAsset, openAsset, devAsset],
  }
}

describe("模块 2 课时 4 B3：教师讲解样例、6 图 4 对照、留存披露与学生库零污染（A07 / A08）", () => {
  it("A07-1：课时 4 目录使用 3 张新 jpg，角色/起/承仍引用课时 3，且 6 张图的字节数、1254×1254 与 sha256 一致", async () => {
    const filesInLesson4Dir = readdirSync(LESSON4_SAMPLE_DIR).sort()
    expect(filesInLesson4Dir).toEqual([
      "demo.json",
      "ending-clear.jpg",
      "production.json",
      "sample-manifest.json",
      "story.json",
      "turn-bright.jpg",
      "turn-clear.jpg",
    ])
    expect(existsSync(path.resolve(LESSON4_SAMPLE_DIR, "ending-no-change.jpg"))).toBe(false)
    expect(existsSync(path.resolve(LESSON4_SAMPLE_DIR, "ending-no-change.png"))).toBe(false)

    const fetchImpl = createPublicDiskFetch()
    const loaded = await loadGuanDengLesson4SampleBundle({ fetchImpl })
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return

    const { bundle } = loaded
    expect(bundle.manifest.images).toHaveLength(6)
    expect(GUAN_DENG_LESSON4_CORE_IMAGE_IDS.map(id => bundle.imagesById[id].publicUrl)).toEqual([
      "/module-2/samples/guan-deng-lesson3/linhe-reference.jpg",
      "/module-2/samples/guan-deng-lesson3/opening-clear.jpg",
      "/module-2/samples/guan-deng-lesson3/development-clear.jpg",
      "/module-2/samples/guan-deng-lesson4/turn-clear.jpg",
      "/module-2/samples/guan-deng-lesson4/turn-bright.jpg",
      "/module-2/samples/guan-deng-lesson4/ending-clear.jpg",
    ])
    expect(bundle.imagesById.turn.sha256).toBe("1526810bf3e1d45c1983cf7f03a6ab067d393a212a4e07404058083356e02d9c")
    expect(bundle.imagesById["turn-bright"].sha256).toBe("3534d96964c032c31eaec17845b367a8a6eb1c9120ef2c4faa6d1e7ea9048aa3")
    expect(bundle.imagesById.ending.sha256).toBe("2fc07e2c3dda42fdbe7ba1f9b1bca94e850cabaa71c2d208031011c5a04d10b6")
    expect(bundle.production.recordsByAsset.turn.recordedProductionInputs).toEqual([
      "development-clear.webp",
      "linhe-reference.webp",
    ])
    expect(bundle.production.recordsByAsset["turn-bright"].recordedProductionInputs).toEqual(["turn-clear.png"])
    expect(bundle.production.recordsByAsset.ending.recordedProductionInputs).toEqual([
      "opening-clear.webp",
      "linhe-reference.webp",
    ])

    for (const id of GUAN_DENG_LESSON4_CORE_IMAGE_IDS) {
      const meta = bundle.imagesById[id]
      expect(meta.mime).toBe("image/jpeg")
      expect(meta.width).toBe(1254)
      expect(meta.height).toBe(1254)

      const diskPath = path.resolve(PUBLIC_ROOT, meta.publicUrl.replace(/^\/+/, ""))
      expect(existsSync(diskPath)).toBe(true)

      const buf = readFileSync(diskPath)
      const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
      expect(bytes.byteLength).toBe(meta.bytes)

      const sniff = sniffImageMime(bytes)
      expect(sniff).toEqual({ ok: true, mime: "image/jpeg" })

      const header = readImageHeader(bytes, "image/jpeg")
      expect(header).toMatchObject({ width: 1254, height: 1254 })

      const realSha = await sha256Hex(bytes)
      expect(realSha).toBe(meta.sha256)
    }

    // 路径白名单拦截路径穿越与外部/构建计划目录
    expect(sanitizeLesson4SamplePublicUrl("/module-2/samples/../secret.jpg")).toBeNull()
    expect(sanitizeLesson4SamplePublicUrl("/.cursor/skills/manifest.json")).toBeNull()
    expect(sanitizeLesson4SamplePublicUrl("/build_Plan/module-2/demo.json")).toBeNull()
    expect(sanitizeLesson4SamplePublicUrl("https://example.com/a.jpg")).toBeNull()
  })

  it("A07-2：任一公共图片 404 或字节哈希被篡改时清晰中文报错且不生成残缺样例，恢复后重试即成功", async () => {
    const missingFetch = createPublicDiskFetch({
      statusByUrl: {
        "/module-2/samples/guan-deng-lesson4/ending-clear.jpg": 404,
      },
    })
    const res404 = await prepareLesson4CompleteTeacherDemoSample({
      fetchImpl: missingFetch,
      now: NOW,
    })
    expect(res404.ok).toBe(false)
    if (!res404.ok) {
      expect(res404.message).toContain("ending-clear.jpg")
      expect(res404.missingAssets.some(item => item.includes("ending-clear.jpg"))).toBe(true)
    }

    // 模拟保持文件长度与 JPEG 头不变、仅篡改中间 1 个压缩数据字节导致 SHA-256 不一致
    const turnDisk = readFileSync(path.resolve(PUBLIC_ROOT, "module-2/samples/guan-deng-lesson4/turn-clear.jpg"))
    const tampered = new Uint8Array(turnDisk.byteLength)
    tampered.set(turnDisk)
    const midIdx = Math.floor(tampered.byteLength / 2)
    tampered[midIdx] = (tampered[midIdx]! ^ 0xff)

    const tamperedFetch = createPublicDiskFetch({
      bodyByUrl: {
        "/module-2/samples/guan-deng-lesson4/turn-clear.jpg": tampered,
      },
    })
    const resTampered = await prepareLesson4CompleteTeacherDemoSample({
      fetchImpl: tamperedFetch,
      now: NOW,
    })
    expect(resTampered.ok).toBe(false)
    if (!resTampered.ok) {
      expect(resTampered.message).toContain("turn-clear.jpg")
      expect(resTampered.missingAssets.some(item => item.includes("校验未通过") || item.includes("不符"))).toBe(true)
    }

    // 恢复正常静态资源后重试成功
    const recovered = await prepareLesson4CompleteTeacherDemoSample({
      fetchImpl: createPublicDiskFetch(),
      now: NOW,
    })
    expect(recovered.ok).toBe(true)
  })

  it("A07-3：载入完整教师样例后满足转格 2 版必对比、合格 1 版免对比，并按实投记录披露转、台阶太亮、合的附图", async () => {
    const prepared = await prepareLesson4CompleteTeacherDemoSample({
      fetchImpl: createPublicDiskFetch(),
      now: NOW,
    })
    expect(prepared.ok).toBe(true)
    if (!prepared.ok) return

    const { portfolio, bundle, readableAssetIds } = prepared
    const gateOpts = { readableAssetIds, readabilityVerified: true }

    expect(portfolio.schemaVersion).toBe(MODULE2_SCHEMA_VERSION)
    expect(portfolio.sourceSnapshot?.isTeachingSample).toBe(true)
    expect(portfolio.student).toEqual({ clazz: "", studentName: "", classSeatCode: "" })

    // 前三关门禁就绪，但教学样例绝不伪装成学生已完成本课
    const gates = computeModule2Lesson4Gates(portfolio, gateOpts)
    expect(gates).toEqual({
      step1: true,
      step2: true,
      step3: true,
      step4: false,
      completed: false,
    })

    // 转格预置 2 版（v1 问题图 turn-bright + v2 正式选定图 turn），且预填对比记录合法
    expect(countModule2Lesson4ReadablePanelVersions(portfolio, "turn", gateOpts)).toBe(2)
    expect(lesson4ChoiceReviewRequired(portfolio, "turn", gateOpts)).toBe(true)
    expect(portfolio.selectedVersions.turn).toBe(LESSON4_TEACHER_SAMPLE_VERSION_IDS.turn)
    const turnVersions = portfolio.imageVersions.filter(v => v.slot === "turn")
    expect(turnVersions.map(v => v.id)).toEqual([
      LESSON4_TEACHER_SAMPLE_VERSION_IDS.turnBright,
      LESSON4_TEACHER_SAMPLE_VERSION_IDS.turn,
    ])
    expect(
      isLesson4ChoiceReviewValid(
        portfolio,
        "turn",
        portfolio.lesson4?.check1.versionChoiceReviews.turn ?? null,
        gateOpts,
      ),
    ).toBe(true)

    // 合格仅预置 1 版正式 ending（绝不把“起”重复图塞进 ending 候选列表），示范单版免对比
    expect(countModule2Lesson4ReadablePanelVersions(portfolio, "ending", gateOpts)).toBe(1)
    expect(lesson4ChoiceReviewRequired(portfolio, "ending", gateOpts)).toBe(false)
    expect(portfolio.selectedVersions.ending).toBe(LESSON4_TEACHER_SAMPLE_VERSION_IDS.ending)
    const endingVersions = portfolio.imageVersions.filter(v => v.slot === "ending")
    expect(endingVersions.map(v => v.id)).toEqual([LESSON4_TEACHER_SAMPLE_VERSION_IDS.ending])

    // 角色参考图仍未留存；转、台阶太亮、合按 2026-12-03 实投附图展示
    const charDisc = getLesson4TeacherSampleVersionDisclosure(LESSON4_TEACHER_SAMPLE_VERSION_IDS.charRef, bundle)
    expect(charDisc?.hasRetainedPrompt).toBe(false)
    expect(charDisc?.actualPromptDisplay).toContain(LESSON4_PRODUCTION_PROMPT_MISSING_LABEL)
    expect(charDisc?.inputsStatus).toBe("unretained")
    expect(charDisc?.inputsDisplayLabel).toBe(LESSON4_PRODUCTION_INPUTS_MISSING_LABEL)

    const turnDisc = getLesson4TeacherSampleVersionDisclosure(LESSON4_TEACHER_SAMPLE_VERSION_IDS.turn, bundle)
    expect(turnDisc?.fileName).toBe("turn-clear.jpg")
    expect(turnDisc?.inputsStatus).toBe("recorded")
    expect(turnDisc?.recordedInputs).toEqual(["development-clear.webp", "linhe-reference.webp"])
    expect(turnDisc?.inputsDisplayLabel).toContain("development-clear.webp")
    expect(turnDisc?.constructionOrderNote).toContain("turn-clear.jpg")
    expect(turnDisc?.referenceBadgeText).not.toContain("确认未附参考图")

    const turnBrightDisc = getLesson4TeacherSampleVersionDisclosure(LESSON4_TEACHER_SAMPLE_VERSION_IDS.turnBright, bundle)
    expect(turnBrightDisc?.fileName).toBe("turn-bright.jpg")
    expect(turnBrightDisc?.inputsStatus).toBe("recorded")
    expect(turnBrightDisc?.recordedInputs).toEqual(["turn-clear.png"])
    expect(turnBrightDisc?.constructionOrderNote).toContain("turn-bright.jpg")

    const endingDisc = getLesson4TeacherSampleVersionDisclosure(LESSON4_TEACHER_SAMPLE_VERSION_IDS.ending, bundle)
    expect(endingDisc?.fileName).toBe("ending-clear.jpg")
    expect(endingDisc?.hasRetainedPrompt).toBe(true)
    expect(endingDisc?.actualPromptDisplay).toContain("第4格")
    expect(endingDisc?.inputsStatus).toBe("recorded")
    expect(endingDisc?.recordedInputs).toEqual(["opening-clear.webp", "linhe-reference.webp"])
    expect(endingDisc?.referenceBadgeText).not.toContain("制作附图未完整留存")

    // 课堂中文模板与版本里的实投提示词分开保存
    expect(portfolio.lesson4?.panels.turn.promptDraft).toContain("画一幅单格漫画")
    expect(turnVersions[1]?.prompt).toContain("development-clear.webp")
    expect(isLesson4TeacherSamplePreloadedVersion(portfolio, endingVersions[0]!)).toBe(true)
  })

  it("A07-4：四关四组对照完整映射，且第 3 关 ending-echo 的 A 组 [opening, opening] 真实渲染 2 个独立画框槽位绝不去重", async () => {
    const loaded = await loadGuanDengLesson4SampleBundle({
      fetchImpl: createPublicDiskFetch(),
    })
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return

    const { bundle } = loaded

    const step1Cards = getLesson4StepComparisons(bundle, 1)
    const step2Cards = getLesson4StepComparisons(bundle, 2)
    const step3Cards = getLesson4StepComparisons(bundle, 3)
    const step4Cards = getLesson4StepComparisons(bundle, 4)

    expect(step1Cards.map(c => c.id)).toEqual(["turn-event"])
    expect(step1Cards[0]?.pairSlots?.map(s => s.image.id)).toEqual(["development", "turn"])

    expect(step2Cards.map(c => c.id)).toEqual(["turn-evidence"])
    expect(step2Cards[0]?.pairSlots?.map(s => s.image.id)).toEqual(["turn-bright", "turn"])
    expect(step2Cards[0]?.constructionOrderNote).toContain("turn-clear.jpg")
    expect(step2Cards[0]?.constructionOrderNote).toContain("turn-bright.jpg")

    expect(step3Cards.map(c => c.id)).toEqual(["ending-echo"])
    const endingEcho = step3Cards[0]!
    expect(endingEcho.layout).toBe("two-sequences")
    expect(endingEcho.sequences).not.toBeNull()
    const [seqA, seqB] = endingEcho.sequences!

    // 关键断言：A 组 ["opening", "opening"] 必须保留 2 个独立槽位，slotKey 互不相同
    expect(seqA.slots).toHaveLength(2)
    expect(seqA.slots.map(s => s.image.id)).toEqual(["opening", "opening"])
    expect(seqA.slots[0]!.slotKey).not.toBe(seqA.slots[1]!.slotKey)

    expect(seqB.slots).toHaveLength(2)
    expect(seqB.slots.map(s => s.image.id)).toEqual(["opening", "ending"])

    // 真实渲染 Lesson4ComparisonCard HTML，断言 DOM 中存在 4 个独立 data-comparison-slot（A 组 2 个 + B 组 2 个）
    const step3Html = renderToStaticMarkup(
      React.createElement(Lesson4ComparisonCard, { comparison: endingEcho }),
    )
    const slotMatches = [...step3Html.matchAll(/data-comparison-slot="([^"]+)"/g)].map(m => m[1])
    expect(slotMatches).toEqual([
      "ending-echo-seq-0-slot-0",
      "ending-echo-seq-0-slot-1",
      "ending-echo-seq-1-slot-0",
      "ending-echo-seq-1-slot-1",
    ])
    const openingImgMatches = [...step3Html.matchAll(/<img[^>]+src="[^"]*opening-clear\.jpg"/g)]
    expect(openingImgMatches).toHaveLength(3) // A 组 2 张独立 <img> + B 组第 1 张 <img> = 3 张

    // 第 4 关 read-all 四格连读，默认隐藏分镜短句（短句先藏后显）
    expect(step4Cards.map(c => c.id)).toEqual(["read-all"])
    const readAll = step4Cards[0]!
    expect(readAll.fourSlots?.map(s => s.image.id)).toEqual([
      "opening",
      "development",
      "turn",
      "ending",
    ])
    const step4Html = renderToStaticMarkup(
      React.createElement(Lesson4ComparisonCard, { comparison: readAll }),
    )
    expect(step4Html).toContain("展开四句示范分镜")
    expect(step4Html).not.toContain(readAll.fourSlots![0]!.caption!)
  })

  it("A08：课堂演练模拟上传标记与学生模式隔离，且进入教师讲解、载入样例、四关跳转、演练上传、演示完成、退出全流程对学生 IndexedDB 100% 零污染", async () => {
    // 1. 教师模式下即使档案为空也可无拦截进入并切换第 1—4 关；顶栏全局动作在教师模式下隐藏
    expect(canOpenModule2Lesson4(null, true)).toBe(true)
    for (const stepId of [1, 2, 3, 4] as const) {
      expect(canEnterModule2Lesson4Step(null, stepId, true)).toBe(true)
    }
    const globalActionsSource = readFileSync(
      path.resolve(process.cwd(), "src/modules/module-2-ai-comic/features/global-actions/Module2GlobalActions.tsx"),
      "utf-8",
    )
    expect(globalActionsSource).toContain("if (isTeacherMode) return null")

    // 2. 验证子步 3 课堂演练载荷：临时改勾选才出现演练标记，且不把已留存附图说成未留存
    const endingDemoPayload = await prepareLesson4TeacherUploadDemoPayload("ending", {
      baseUrl: GUAN_DENG_LESSON4_PUBLIC_BASE,
      fetchImpl: createPublicDiskFetch(),
      now: NOW,
    })
    expect(endingDemoPayload.ok).toBe(true)
    if (!endingDemoPayload.ok) return
    expect(endingDemoPayload.payload.classroomDrillWarningWhenSourcesChecked).toContain(
      LESSON4_CLASSROOM_DRILL_ENDING_LABEL,
    )

    const turnDemoPayload = await prepareLesson4TeacherUploadDemoPayload("turn", {
      variantId: "turn",
      baseUrl: GUAN_DENG_LESSON4_PUBLIC_BASE,
      fetchImpl: createPublicDiskFetch(),
      now: NOW,
    })
    expect(turnDemoPayload.ok).toBe(true)
    if (!turnDemoPayload.ok) return
    expect(turnDemoPayload.payload.classroomDrillWarningWhenSourcesChecked).toContain(
      LESSON4_CLASSROOM_DRILL_TURN_LABEL,
    )

    // 3. 在 fake-indexeddb 中写入一份真实学生课时 4 进行中档案与 3 张学生资产
    const factory = new IDBFactory()
    const getDb = createModule2DbProvider(factory)
    const studentPortfolioRepo = new Module2PortfolioRepository(getDb)

    const studentSeed = await buildCompletedLesson3StudentPortfolio(NOW)
    const importedStudent = await studentPortfolioRepo.replaceAtomically(studentSeed.portfolio, studentSeed.assets)
    const savedStudent = await studentPortfolioRepo.savePortfolio({
      ...studentSeed.portfolio,
      revision: importedStudent.revision,
      updatedAt: NOW,
    })

    const readAllAssetIdsFromIdb = async (): Promise<string[]> => {
      const db = await getDb()
      return await new Promise<string[]>((resolve, reject) => {
        const tx = db.transaction(MODULE2_STORES.assets, "readonly")
        const req = tx.objectStore(MODULE2_STORES.assets).getAllKeys()
        req.onsuccess = () => resolve(req.result.map(String).sort())
        req.onerror = () => reject(req.error)
      })
    }

    const beforeStudentPortfolio = await studentPortfolioRepo.getActivePortfolio()
    const beforeAssetIds = await readAllAssetIdsFromIdb()
    expect(beforeStudentPortfolio).not.toBeNull()
    expect(beforeStudentPortfolio?.revision).toBe(savedStudent.revision)
    expect(beforeAssetIds).toHaveLength(3)

    // 4. 模拟开启教师讲解模式：使用独立内存持久化与真实教师协调器，载入完整课时 4 样例 + 课堂演练勾选 4 项来源上传 ending + 演示完成 Check 1
    const teacherMemory = createModule2MemoryPersistence()
    const teacherCoordinator = new Module2SaveCoordinator(teacherMemory, () => undefined, {
      session: "teacher",
    })
    teacherCoordinator.hydrate(createNewModule2Portfolio(undefined, NOW))

    const preparedSample = await prepareLesson4CompleteTeacherDemoSample({
      fetchImpl: createPublicDiskFetch(),
      now: LATER,
    })
    expect(preparedSample.ok).toBe(true)
    if (!preparedSample.ok) return

    for (const sampleAsset of preparedSample.assets) {
      await teacherCoordinator.holdMemoryAsset(sampleAsset)
    }
    teacherCoordinator.update(() => preparedSample.portfolio)
    await teacherCoordinator.flush()

    const loadedTeacherPortfolio = teacherCoordinator.getCurrent()!

    // 4a. 刚载入样例时（转 2 版、合 1 版）：验证“转必填对比、合单版免对比（endingChoice: null 直接通过）”
    const preDrillCheck1 = confirmModule2Lesson4Check1(
      loadedTeacherPortfolio,
      {
        text: loadedTeacherPortfolio.lesson4!.check1.text,
        turnChoice: loadedTeacherPortfolio.lesson4!.check1.versionChoiceReviews.turn,
        endingChoice: null,
      },
      LATER,
      { readableAssetIds: preparedSample.readableAssetIds, readabilityVerified: true },
    )
    expect(preDrillCheck1.ok).toBe(true)
    if (preDrillCheck1.ok) {
      expect(preDrillCheck1.portfolio.lesson4?.check1.versionChoiceReviews.ending).toBeNull()
      // 教学样例即使演示确认 Check 1，completed 也恒为 false
      expect(
        computeModule2Lesson4Gates(preDrillCheck1.portfolio, {
          readableAssetIds: preparedSample.readableAssetIds,
          readabilityVerified: true,
        }).completed,
      ).toBe(false)
    }

    // 4b. 模拟教师在第 3 关子步 3 载入 ending 预置图，并勾选全部 4 个可用来源（角色、起、承、转）保存进教师内存
    const endingSources = listModule2Lesson4AvailableSources(loadedTeacherPortfolio, "ending", {
      readableAssetIds: preparedSample.readableAssetIds,
      readabilityVerified: true,
    })
    expect(endingSources).toHaveLength(4)
    const attachedPointers = endingSources.map(pointerFromRoundSource)

    const drillUploadRes = await uploadModule2Lesson4PanelImage({
      file: endingDemoPayload.payload.file,
      input: {
        slot: "ending",
        prompt: endingDemoPayload.payload.actualProductionPrompt,
        promptConfirmedAt: LATER,
        attachedSources: attachedPointers,
        note: endingDemoPayload.payload.note,
        roundDecision: "keep-original-round",
      },
      captureUpload: req => captureModule2Lesson4PanelUpload(teacherCoordinator, req),
      submit: (preparedImg, capture) => teacherCoordinator.submitPreparedImage(preparedImg, capture),
      trackWork: work => teacherCoordinator.trackImageWork(work),
      prepareDeps: makePassthroughPrepareDeps(),
    })
    expect(drillUploadRes.status).toBe("saved")
    expect(drillUploadRes.versionId).toBeTruthy()
    if (drillUploadRes.status !== "saved") return
    // 上传不自动改写原选定版本
    expect(teacherCoordinator.getCurrent()!.selectedVersions.ending).toBe(LESSON4_TEACHER_SAMPLE_VERSION_IDS.ending)

    const postDrillReadable = new Set([
      ...preparedSample.readableAssetIds,
      drillUploadRes.mainAssetId,
      drillUploadRes.originalAssetId,
    ])

    // 演练上传第 2 张“合”后，ending 从 1 版变为 2 版，此时补充对比说明再次演示完成
    teacherCoordinator.update((cur) => {
      const demoCheck1 = confirmModule2Lesson4Check1(
        cur,
        {
          text: cur.lesson4!.check1.text,
          turnChoice: cur.lesson4!.check1.versionChoiceReviews.turn,
          endingChoice: {
            comparisonVersionId: drillUploadRes.versionId,
            adjustmentSummary: "课堂演练上传了第二份候选图作演示对比。",
            choiceReason: "保留原预置正式图用于四格连读示范。",
          },
        },
        LATER,
        { readableAssetIds: postDrillReadable, readabilityVerified: true },
      )
      if (!demoCheck1.ok) throw new Error(demoCheck1.reason)
      return demoCheck1.portfolio
    })
    await teacherCoordinator.flush()

    const afterDemoTeacher = teacherCoordinator.getCurrent()!
    // 教学样例即使演示确认 Check 1，completed 也恒为 false
    expect(afterDemoTeacher.lesson4?.check1.confirmedAt).toBe(LATER)
    expect(
      computeModule2Lesson4Gates(afterDemoTeacher, {
        readableAssetIds: postDrillReadable,
        readabilityVerified: true,
      }).completed,
    ).toBe(false)

    // 模拟教师模式下误触修改学生档案守卫：必须直接拦截返回 false
    let mutatedStudent = false
    const guardAllowed = await runModule2StudentArchiveMutation(true, async () => {
      mutatedStudent = true
      await studentPortfolioRepo.clearActivePortfolio()
    })
    expect(guardAllowed).toBe(false)
    expect(mutatedStudent).toBe(false)

    // 退出教师模式并释放全部内存图片与内存档案
    await teacherCoordinator.finishOpenImageCommitThenInvalidate()
    teacherCoordinator.hydrate(null)
    teacherCoordinator.releaseHeldImages()
    expect(await teacherMemory.assets.getAsset(preparedSample.portfolio.imageVersions[0]!.mainAssetId)).toBeNull()

    // 5. 重新从学生 IndexedDB 读回档案与资产表：断言 100% 原封不动、零新增、零修改、零覆盖
    const afterStudentPortfolio = await studentPortfolioRepo.getActivePortfolio()
    const afterAssetIds = await readAllAssetIdsFromIdb()

    expect(afterStudentPortfolio).toEqual(beforeStudentPortfolio)
    expect(afterStudentPortfolio?.revision).toBe(savedStudent.revision)
    expect(afterStudentPortfolio?.student.studentName).toBe("陈小雨")
    expect(afterStudentPortfolio?.sourceSnapshot?.storyTitle).toBe("走廊尽头的旧雨伞")
    expect(afterStudentPortfolio?.lesson4?.panels.turn.sceneDescription).toBe(
      "陈小雨蹲在图书角书架前，手里拿着旧借书卡核对缩写。",
    )
    expect(afterAssetIds).toEqual(beforeAssetIds)

    const openDb = await getDb()
    openDb.close()
  })
})
