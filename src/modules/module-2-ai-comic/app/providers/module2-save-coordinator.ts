/**
 * 文件说明：模块 2 本地优先单一保存协调器。
 * 职责：同步合并函数式乐观更新、串行写入（合并连续保存，只写最新内存态）、flush（等待在途图片任务与排队写入完成）、代次与会话失效（替换 / 新建 / 清除 / 换来源 / 切教师模式后旧任务作废），并对外发布 saveState；
 *       图片提交与文字保存走同一条串行队列：按上传捕获判别联合（lesson2-upload / lesson3-upload / lesson4-upload / lesson5-upload）深拷贝冻结并在提交时基于最新文字状态追加新版本，不自动改选图或完成态；同 operationId 幂等只写一次，“saved” 只在持久化事务 resolve 后发布。课时 5 的迟到结果必须对得上当时的作品、来源和轮次，对不上就不写入。
 * 更新触发：模块 2 保存队列、课时 2/3/4/5 图片捕获与分发、教师内存图片暂存、最终确认发布时机、导出等待、代次失效或错误恢复语义变化时，需要同步更新本文件与协调器回归测试。
 */

import { isModule2StaleWrite } from "@/modules/module-2-ai-comic/infra/persistence/indexeddb/transaction"
import { IMAGE_PRESETS } from "@/modules/module-2-ai-comic/constants/resource-limits"
import {
  addModule2ImageVersion,
  buildModule2Lesson2ImageVersion,
  buildModule2Lesson3ImageVersion,
  buildModule2Lesson4ImageVersion,
  buildModule2Lesson5ImageVersion,
  cloneModule2ImageUploadCapture,
  cloneModule2Lesson2GenerationContext,
  cloneModule2Lesson3GenerationContext,
  cloneModule2Lesson4GenerationContext,
  cloneModule2Lesson5GenerationContext,
  isModule2Lesson3PanelSlot,
  isModule2Lesson4PanelSlot,
  isModule2Lesson5PanelSlot,
  isValidModule2IsoTimestamp,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-versions"
import {
  MODULE2_IMAGE_STUDENT_MESSAGES,
  module2ImageResult,
  type Module2CreateImageCaptureInput,
  type Module2CreateLesson2ImageCaptureInput,
  type Module2CreateLesson3ImageCaptureInput,
  type Module2CreateLesson4ImageCaptureInput,
  type Module2CreateLesson5ImageCaptureInput,
  type Module2ImageSession,
  type Module2ImageSubmitResult,
  type Module2ImageUploadCapture,
  type Module2Lesson2ImageUploadCapture,
  type Module2Lesson3ImageUploadCapture,
  type Module2Lesson4ImageUploadCapture,
  type Module2Lesson5ImageUploadCapture,
  type PreparedModule2Image,
} from "@/modules/module-2-ai-comic/domains/portfolio/image-submit"
import {
  createModule2Id,
  type AssetId,
  type ImageVersion,
  type Module2Portfolio,
  type Module2StoredAsset,
} from "@/modules/module-2-ai-comic/domains/portfolio/types"
import type { Module2ImageAssetAccess } from "@/modules/module-2-ai-comic/infra/persistence/repositories/asset.repository"

export interface Module2ImageCommitResult {
  revision: number
  writtenAssetIds: AssetId[]
  reusedAssetIds: AssetId[]
}

export interface Module2PersistenceBoundary {
  /** 保存档案并设为活动档案；resolve 代表事务已完成，返回落盘后的 revision。 */
  save: (portfolio: Module2Portfolio) => Promise<{ revision: number }>
  /** 原子替换活动档案（导入 / 新建），资产与档案同事务提交；resolve 代表事务已完成。 */
  replace: (portfolio: Module2Portfolio, assets: Module2StoredAsset[]) => Promise<{ revision: number }>
  /** 删除模块二数据库里的当前活动档案。失败时不得把内存档案清空。 */
  clear: (expected?: Module2Portfolio | null) => Promise<void>
  /** 原图、主图、版本和库存在同一事务提交。activate 为 false 时不改活动档案指针。 */
  commitImage: (
    portfolio: Module2Portfolio,
    assets: Module2StoredAsset[],
    options?: { activate?: boolean },
  ) => Promise<Module2ImageCommitResult>
  /** 缩略图和预览读取。教师模式传内存实现，不要传学生仓库。 */
  assets: Module2ImageAssetAccess
}

const EMPTY_IMAGE_ASSETS: Module2ImageAssetAccess = {
  getAsset: async () => null,
  getThumbnail: async () => null,
  putThumbnail: async () => undefined,
  release: () => undefined,
}

export type Module2SaveState = "idle" | "saving" | "saved" | "error"

export interface Module2SaveStatus {
  state: Module2SaveState
  error: Error | null
}

type Module2PortfolioUpdater = (current: Module2Portfolio) => Module2Portfolio

interface SucceededImageOperation {
  versionId: string
  portfolioId: string
  generation: number
  imageEpoch: number
}

export class Module2SaveCoordinator {
  private readonly persistence: Module2PersistenceBoundary
  private readonly onStatus: (status: Module2SaveStatus) => void
  private readonly session: Module2ImageSession
  private current: Module2Portfolio | null = null
  private generation = 0
  private imageEpoch = 0
  private queue: Promise<void> = Promise.resolve()
  private pendingTasks = 0
  private saveQueued = false
  private lastError: Error | null = null
  private mutationLocked = false
  private imageCommitActive = 0
  private imageCommitWait: Promise<void> = Promise.resolve()
  private readonly imageWork: Promise<unknown>[] = []
  private readonly inflightByOperation = new Map<string, Promise<Module2ImageSubmitResult>>()
  private readonly doneByOperation = new Map<string, SucceededImageOperation>()

  constructor(
    persistence: Omit<Module2PersistenceBoundary, "commitImage" | "assets"> & Partial<Pick<Module2PersistenceBoundary, "commitImage" | "assets">>,
    onStatus: (status: Module2SaveStatus) => void = () => undefined,
    options: { session?: Module2ImageSession } = {},
  ) {
    this.persistence = {
      ...persistence,
      commitImage: persistence.commitImage ?? (async () => { throw new Error("未配置图片提交") }),
      assets: persistence.assets ?? EMPTY_IMAGE_ASSETS,
    }
    this.onStatus = onStatus
    this.session = options.session ?? "student"
  }

  hydrate(portfolio: Module2Portfolio | null): void {
    this.bumpContext()
    this.current = portfolio
    this.lastError = null
    this.saveQueued = false
    this.onStatus({ state: "idle", error: null })
  }

  getCurrent(): Module2Portfolio | null {
    return this.current
  }

  getGeneration(): number {
    return this.generation
  }

  getImageEpoch(): number {
    return this.imageEpoch
  }

  /** 点击上传确认时同步抄下代次、档案、会话并深拷贝冻结上下文。图片解码准备仍在这条调用之外进行。 */
  createImageCapture(input: Module2CreateLesson5ImageCaptureInput): Module2Lesson5ImageUploadCapture
  createImageCapture(input: Module2CreateLesson4ImageCaptureInput): Module2Lesson4ImageUploadCapture
  createImageCapture(input: Module2CreateLesson3ImageCaptureInput): Module2Lesson3ImageUploadCapture
  createImageCapture(input: Module2CreateLesson2ImageCaptureInput): Module2Lesson2ImageUploadCapture
  createImageCapture(input: Module2CreateImageCaptureInput): Module2ImageUploadCapture
  createImageCapture(input: Module2CreateImageCaptureInput): Module2ImageUploadCapture {
    if (!this.current) throw new Error("当前没有可更新的模块二学习记录。")
    const baseMeta = {
      operationId: createModule2Id("m2op"),
      portfolioId: this.current.id,
      generation: this.generation,
      imageEpoch: this.imageEpoch,
      session: this.session,
    }

    if (input.origin === "lesson5-upload") {
      if (!isModule2Lesson5PanelSlot(input.slot)) {
        throw new Error(`课时 5 上传槽位非法：${String(input.slot)}`)
      }
      if (input.prompt.trim() === "") throw new Error("课时 5 上传图片必须核对并填写非空实际提示词。")
      if (!isValidModule2IsoTimestamp(input.promptConfirmedAt)) {
        throw new Error("课时 5 上传图片必须提供有效的提示词核对时间。")
      }
      if (!input.lesson5Context || input.lesson5Context.slot !== input.slot) {
        throw new Error("课时 5 生成上下文缺失或与槽位不一致。")
      }
      const capture: Module2Lesson5ImageUploadCapture = {
        ...baseMeta,
        origin: "lesson5-upload",
        slot: input.slot,
        sourceSnapshotId: input.sourceSnapshotId,
        prompt: input.prompt,
        promptConfirmedAt: input.promptConfirmedAt,
        note: input.note,
        toolLabel: input.toolLabel.trim(),
        referenceAssetIds: [...input.referenceAssetIds],
        activate: input.activate,
        lesson5Context: cloneModule2Lesson5GenerationContext(input.lesson5Context),
      }
      return capture
    }

    if (input.origin === "lesson4-upload") {
      if (!isModule2Lesson4PanelSlot(input.slot)) {
        throw new Error(`课时 4 上传槽位非法：${String(input.slot)}`)
      }
      if (input.prompt.trim() === "") throw new Error("课时 4 上传图片必须核对并填写非空实际提示词。")
      if (!isValidModule2IsoTimestamp(input.promptConfirmedAt)) {
        throw new Error("课时 4 上传图片必须提供有效的提示词核对时间。")
      }
      if (!input.lesson4Context || input.lesson4Context.slot !== input.slot) {
        throw new Error("课时 4 生成上下文缺失或与槽位不一致。")
      }
      const capture: Module2Lesson4ImageUploadCapture = {
        ...baseMeta,
        origin: "lesson4-upload",
        slot: input.slot,
        sourceSnapshotId: input.sourceSnapshotId,
        prompt: input.prompt,
        promptConfirmedAt: input.promptConfirmedAt,
        note: input.note,
        toolLabel: input.toolLabel.trim(),
        referenceAssetIds: [...input.referenceAssetIds],
        activate: input.activate,
        lesson4Context: cloneModule2Lesson4GenerationContext(input.lesson4Context),
      }
      return capture
    }

    if (input.origin === "lesson3-upload") {
      if (!isModule2Lesson3PanelSlot(input.slot)) {
        throw new Error(`课时 3 上传槽位非法：${String(input.slot)}`)
      }
      if (input.prompt.trim() === "") {
        throw new Error("课时 3 上传图片必须核对并填写非空实际提示词。")
      }
      if (!isValidModule2IsoTimestamp(input.promptConfirmedAt)) {
        throw new Error("课时 3 上传图片必须提供有效的提示词核对时间。")
      }
      if (!input.lesson3Context || input.lesson3Context.slot !== input.slot) {
        throw new Error("课时 3 生成上下文缺失或与槽位不一致。")
      }
      const capture: Module2Lesson3ImageUploadCapture = {
        ...baseMeta,
        origin: "lesson3-upload",
        slot: input.slot,
        sourceSnapshotId: input.sourceSnapshotId,
        prompt: input.prompt,
        promptConfirmedAt: input.promptConfirmedAt,
        note: input.note,
        toolLabel: input.toolLabel.trim(),
        referenceAssetIds: [...new Set(input.referenceAssetIds)],
        activate: input.activate,
        lesson3Context: cloneModule2Lesson3GenerationContext(input.lesson3Context),
      }
      return capture
    }

    const lesson2Capture: Module2Lesson2ImageUploadCapture = {
      ...baseMeta,
      origin: "lesson2-upload",
      slot: input.slot,
      sourceSnapshotId: input.sourceSnapshotId,
      prompt: input.prompt,
      note: input.note,
      toolLabel: input.toolLabel,
      referenceAssetIds: [...input.referenceAssetIds],
      activate: input.activate,
      lesson2Context: cloneModule2Lesson2GenerationContext(input.lesson2Context),
    }
    return lesson2Capture
  }

  /**
   * 登记尚在准备或提交中的图片任务。导出会先等这些任务结束，再读队列。
   * 必须在任务开始 await 之前登记，避免导出插进准备和提交之间。
   */
  trackImageWork(work: Promise<unknown>): void {
    const tracked = work.finally(() => {
      const index = this.imageWork.indexOf(tracked)
      if (index >= 0) this.imageWork.splice(index, 1)
    })
    this.imageWork.push(tracked)
  }

  /**
   * 先写入数据库，成功后才把这份档案发布为当前内存态。
   * 课时最终完成确认用它：失败或还在写入时，外部仍看到确认前的档案。
   * 写入期间暂时锁住其他修改，避免把完成状态和更新的草稿缠在一起。
   */
  async commitWhenSaved(updater: Module2PortfolioUpdater): Promise<Module2Portfolio> {
    if (this.mutationLocked) throw new Error("学习记录正在替换，请稍后重试。")
    if (!this.current) throw new Error("当前没有可更新的模块二学习记录。")
    const base = this.current
    if (isModule2StaleWrite(this.lastError)) throw this.lastError
    this.mutationLocked = true
    const generation = this.generation
    try {
      await this.enqueue(async () => {
        if (generation !== this.generation || !this.current || this.current.id !== base.id) {
          throw new Error("作品已切换，这次确认没有保存。")
        }
        // 之前排队的文字或图片可能刚刚成功。只用此页队列确认的修订号，不能去库里借另一页的新号。
        if (isModule2StaleWrite(this.lastError)) throw this.lastError
        const drafted = updater(this.current)
        if (drafted === this.current) {
          if (this.lastError) throw this.lastError
          return
        }
        const snapshot = { ...drafted, revision: this.current.revision, updatedAt: new Date().toISOString() }
        const result = await this.persistence.save(snapshot)
        if (generation !== this.generation || !this.current || this.current.id !== snapshot.id) {
          throw new Error("作品已切换，这次确认没有保存。")
        }
        this.current = { ...snapshot, revision: result.revision }
      })
      if (!this.current) throw new Error("这次确认没有保存。")
      return this.current
    } finally {
      this.mutationLocked = false
    }
  }

  /** 乐观更新：立即合并到内存并排队保存；连续更新只保留一次待写入，写入时取最新内存态。 */
  update(updater: Module2PortfolioUpdater): Module2Portfolio {
    if (this.mutationLocked) throw new Error("学习记录正在替换，请稍后重试。")
    if (!this.current) throw new Error("当前没有可更新的模块二学习记录。")
    const updated = updater(this.current)
    if (updated === this.current) return this.current
    const next = { ...updated, revision: this.current.revision, updatedAt: new Date().toISOString() }
    if ((next.sourceSnapshot?.id ?? null) !== (this.current.sourceSnapshot?.id ?? null)) {
      this.bumpContext()
      this.saveQueued = false
    }
    this.current = next
    this.scheduleSave()
    return next
  }

  /** 失败后重试：再次写入当前内存态。 */
  retry(): Promise<void> {
    if (!this.current) return Promise.resolve()
    return this.scheduleSave()
  }

  /** 等待准备中的图片和全部排队写入完成；任一文字写入失败即抛出，不把旧数据冒充最新。 */
  async flush(): Promise<Module2Portfolio> {
    if (this.mutationLocked) throw new Error("学习记录正在替换，请稍后重试。")
    while (this.imageWork.length > 0) {
      await Promise.allSettled([...this.imageWork])
    }
    let pending: Promise<void>
    do {
      pending = this.queue
      await pending
    } while (pending !== this.queue)
    if (this.lastError) throw this.lastError
    if (!this.current) throw new Error("当前没有可保存的模块二学习记录。")
    return this.current
  }

  /** 原子替换（新建空草稿或导入）：使旧排队保存失效，事务成功后才切换内存态；失败保持原档案。 */
  async replace(portfolio: Module2Portfolio, assets: Module2StoredAsset[] = [], intent: "import" | "initialize" = "import"): Promise<Module2Portfolio> {
    if (this.mutationLocked) throw new Error("学习记录操作正在进行，请稍后重试。")
    this.mutationLocked = true
    this.bumpContext()
    this.saveQueued = false
    const generation = this.generation
    try {
      let saved = portfolio
      await this.enqueue(async () => {
        const result = intent === "initialize"
          ? await this.persistence.save(portfolio)
          : await this.persistence.replace(portfolio, assets)
        saved = { ...portfolio, revision: result.revision }
      })
      if (generation === this.generation) this.current = saved
      return saved
    } finally {
      this.mutationLocked = false
    }
  }

  /**
   * 清除当前档案：先让尚未落盘的旧保存失效，再删库中的活动档案。
   * 事务成功后内存才变为空；失败则保留内存档案，也不把顶栏标成保存失败。
   */
  async clear(recoverCorrupt = false): Promise<void> {
    if (this.mutationLocked) throw new Error("学习记录操作正在进行，请稍后重试。")
    this.mutationLocked = true
    this.bumpContext()
    this.saveQueued = false
    const generation = this.generation
    try {
      await this.enqueue(async () => {
        await this.persistence.clear(recoverCorrupt ? undefined : this.current)
      }, false)
      if (generation === this.generation) {
        this.current = null
        this.lastError = null
        this.onStatus({ state: "idle", error: null })
      }
    } finally {
      this.mutationLocked = false
    }
  }

  /**
   * 切教师模式或重置演示前调用：已经进入事务的图片提交先写完，尚未开始的旧命令作废。
   * 不抬高文字保存代次，避免把学生还没落盘的文字丢掉。
   */
  async finishOpenImageCommitThenInvalidate(): Promise<void> {
    const pending = this.imageCommitActive > 0 ? this.imageCommitWait : null
    this.imageEpoch += 1
    this.doneByOperation.clear()
    if (pending) await pending
  }

  /** 释放教师内存里的 Blob 和登记过的 objectURL。学生仓库的 release 是空操作。 */
  releaseHeldImages(): void {
    this.persistence.assets.release?.()
  }

  /** 读取当前模式自己的图片。页面不要直接打开学生数据库。 */
  readAsset(assetId: AssetId): Promise<Module2StoredAsset | null> {
    return this.persistence.assets.getAsset(assetId)
  }

  /**
   * 把一张已经在内存里的图片放进当前会话的图库。
   * 只允许教师会话。学生会话直接返回 false，不调用提交。
   */
  async holdMemoryAsset(asset: Module2StoredAsset): Promise<boolean> {
    if (this.session !== "teacher") return false
    const portfolio = this.current
    if (!portfolio) return false
    await this.enqueue(async () => {
      await this.persistence.commitImage(portfolio, [asset], { activate: false })
    }, false)
    return true
  }

  /**
   * 提交一张已经准备好的图片。同一 operationId 成功后再次调用不会再新增版本。
   * 入队前再次深拷贝冻结 capture，防止排队期间外部引用修改；文字保存状态不受单次图片失败影响。
   */
  submitPreparedImage(prepared: PreparedModule2Image, capture: Module2ImageUploadCapture): Promise<Module2ImageSubmitResult> {
    const frozenCapture = cloneModule2ImageUploadCapture(capture)
    const inflight = this.inflightByOperation.get(frozenCapture.operationId)
    if (inflight) return inflight
    const replay = this.replaySucceeded(frozenCapture)
    if (replay) return Promise.resolve(replay)
    let result = module2ImageResult("failed", frozenCapture.operationId, MODULE2_IMAGE_STUDENT_MESSAGES.saveFailed)
    const promise = this.enqueue(async () => {
      result = await this.runImageCommand(prepared, frozenCapture)
    }, false).then(() => result)
    this.inflightByOperation.set(frozenCapture.operationId, promise)
    void promise.finally(() => {
      if (this.inflightByOperation.get(frozenCapture.operationId) === promise) {
        this.inflightByOperation.delete(frozenCapture.operationId)
      }
    })
    return promise
  }

  private replaySucceeded(capture: Module2ImageUploadCapture): Module2ImageSubmitResult | null {
    const done = this.doneByOperation.get(capture.operationId)
    if (!done) return null
    if (done.portfolioId !== capture.portfolioId || done.generation !== this.generation || done.imageEpoch !== this.imageEpoch) return null
    if (!this.current || this.current.id !== done.portfolioId) return null
    if (!this.current.imageVersions.some(version => version.id === done.versionId)) return null
    return module2ImageResult("saved", capture.operationId, "", this.current, done.versionId)
  }

  private buildVersionFromCapture(
    prepared: PreparedModule2Image,
    capture: Module2ImageUploadCapture,
    now: string,
  ): ImageVersion {
    const id = createModule2Id("m2v")
    if (capture.origin === "lesson5-upload") {
      return buildModule2Lesson5ImageVersion({
        id,
        slot: capture.slot,
        sourceSnapshotId: capture.sourceSnapshotId,
        mainAssetId: prepared.main.assetId,
        originalAssetId: prepared.original.assetId,
        prompt: capture.prompt,
        promptConfirmedAt: capture.promptConfirmedAt,
        createdAt: now,
        toolLabel: capture.toolLabel,
        note: capture.note,
        lesson5Context: capture.lesson5Context,
      })
    }
    if (capture.origin === "lesson4-upload") {
      return buildModule2Lesson4ImageVersion({
        id,
        slot: capture.slot,
        sourceSnapshotId: capture.sourceSnapshotId,
        mainAssetId: prepared.main.assetId,
        originalAssetId: prepared.original.assetId,
        prompt: capture.prompt,
        promptConfirmedAt: capture.promptConfirmedAt,
        createdAt: now,
        toolLabel: capture.toolLabel,
        note: capture.note,
        lesson4Context: capture.lesson4Context,
      })
    }
    if (capture.origin === "lesson3-upload") {
      return buildModule2Lesson3ImageVersion({
        id,
        slot: capture.slot,
        sourceSnapshotId: capture.sourceSnapshotId,
        mainAssetId: prepared.main.assetId,
        originalAssetId: prepared.original.assetId,
        prompt: capture.prompt,
        promptConfirmedAt: capture.promptConfirmedAt,
        referenceAssetIds: [...capture.referenceAssetIds],
        createdAt: now,
        toolLabel: capture.toolLabel,
        note: capture.note,
        lesson3Context: capture.lesson3Context,
      })
    }
    return buildModule2Lesson2ImageVersion({
      id,
      slot: capture.slot,
      sourceSnapshotId: capture.sourceSnapshotId,
      mainAssetId: prepared.main.assetId,
      originalAssetId: prepared.original.assetId,
      prompt: capture.prompt,
      referenceAssetIds: [...capture.referenceAssetIds],
      createdAt: now,
      toolLabel: capture.toolLabel,
      note: capture.note,
      lesson2Context: capture.lesson2Context,
    })
  }

  private referencesExistInPortfolio(
    portfolio: Module2Portfolio,
    prepared: PreparedModule2Image,
    capture: Module2ImageUploadCapture,
  ): boolean {
    const knownAssets = new Set<AssetId>([
      ...portfolio.assetIds,
      prepared.original.assetId,
      prepared.main.assetId,
    ])
    for (const refAssetId of capture.referenceAssetIds) {
      if (!knownAssets.has(refAssetId)) return false
    }
    if (capture.origin === "lesson4-upload") {
      const pointers = [...capture.lesson4Context.availableSources, ...capture.lesson4Context.attachedSources]
      for (const pointer of pointers) {
        if (!knownAssets.has(pointer.assetId)) return false
        if (!portfolio.imageVersions.some(item => item.id === pointer.versionId)) return false
      }
    }
    if (capture.origin === "lesson3-upload" && capture.lesson3Context.availableReference) {
      const avail = capture.lesson3Context.availableReference
      if (!knownAssets.has(avail.mainAssetId)) return false
      if (!portfolio.imageVersions.some(item => item.id === avail.versionId)) return false
    }
    return true
  }

  private async runImageCommand(
    prepared: PreparedModule2Image,
    capture: Module2ImageUploadCapture,
  ): Promise<Module2ImageSubmitResult> {
    const cancelled = module2ImageResult("cancelled", capture.operationId, MODULE2_IMAGE_STUDENT_MESSAGES.contextSwitched)
    if (!this.contextStillMatches(capture)) return cancelled
    if (isModule2StaleWrite(this.lastError)) return module2ImageResult("failed", capture.operationId, this.lastError.message, this.current)
    const replay = this.replaySucceeded(capture)
    if (replay) return replay
    const latest = this.current
    if (!latest) return cancelled
    if (capture.origin === "lesson5-upload") {
      const pending = latest.lesson5?.pendingGenerationRound
      if (
        !latest.lesson5
        || !pending
        || pending.operationId !== capture.lesson5Context.operationId
        || pending.slot !== capture.slot
        || pending.sourceSnapshotId !== capture.sourceSnapshotId
      ) {
        return cancelled
      }
    }

    if (!this.referencesExistInPortfolio(latest, prepared, capture)) {
      return module2ImageResult("failed", capture.operationId, MODULE2_IMAGE_STUDENT_MESSAGES.saveFailed, latest)
    }

    const now = new Date().toISOString()
    let version: ImageVersion
    try {
      version = this.buildVersionFromCapture(prepared, capture, now)
    } catch (error) {
      console.error("[module2 persistence] invalid image capture payload", error)
      return module2ImageResult("failed", capture.operationId, MODULE2_IMAGE_STUDENT_MESSAGES.saveFailed, latest)
    }

    let basePortfolio = latest
    if (capture.origin === "lesson5-upload") {
      const lesson5 = latest.lesson5
      if (!lesson5) {
        return module2ImageResult("failed", capture.operationId, MODULE2_IMAGE_STUDENT_MESSAGES.saveFailed, latest)
      }
      const draft = lesson5.activeDraft
      basePortfolio = {
        ...latest,
        lesson5: {
          ...lesson5,
          pendingGenerationRound: null,
          activeDraft: draft && draft.operationId === capture.lesson5Context.operationId
            ? { ...draft, candidateAfterVersionId: version.id, updatedAt: now }
            : draft,
        },
      }
    }
    if (capture.origin === "lesson4-upload") {
      const lesson4 = latest.lesson4
      if (!lesson4) {
        return module2ImageResult("failed", capture.operationId, MODULE2_IMAGE_STUDENT_MESSAGES.saveFailed, latest)
      }
      basePortfolio = {
        ...latest,
        lesson4: {
          ...lesson4,
          panels: {
            ...lesson4.panels,
            [capture.slot]: {
              ...lesson4.panels[capture.slot],
              pendingGenerationRound: null,
            },
          },
        },
      }
    }

    // 基于队列最新文字状态追加新 ImageVersion 与库存资产，绝不拿上传开始时的旧档案覆盖期间输入的文字，也不改写选图指针。
    const added = addModule2ImageVersion(basePortfolio, version)
    const snapshot: Module2Portfolio = { ...added.portfolio, updatedAt: now }
    const addedIds = new Set(added.addedAssetIds)
    this.current = snapshot
    const assets = prepared.mainIsOriginal ? [prepared.original] : [prepared.original, prepared.main]
    try {
      const saved = await this.enterImageCommit(() => this.persistence.commitImage(snapshot, assets, { activate: capture.activate }))
      if (this.current?.id === snapshot.id) this.current = { ...this.current, revision: saved.revision }
      this.doneByOperation.set(capture.operationId, {
        versionId: version.id,
        portfolioId: snapshot.id,
        generation: capture.generation,
        imageEpoch: capture.imageEpoch,
      })
      await this.cacheThumbnail(prepared)
      return module2ImageResult("saved", capture.operationId, "", this.current, version.id)
    } catch (error) {
      if (isModule2StaleWrite(error)) this.recordConflict(error)
      else console.error("[module2 persistence] image commit failed", error)
      if (this.current?.id === snapshot.id) {
        this.current = {
          ...this.current,
          imageVersions: this.current.imageVersions.filter(item => item.id !== version.id),
          assetIds: this.current.assetIds.filter(id => !addedIds.has(id)),
        }
      }
      return module2ImageResult("failed", capture.operationId, MODULE2_IMAGE_STUDENT_MESSAGES.saveFailed, this.current)
    }
  }

  private contextStillMatches(capture: Module2ImageUploadCapture): boolean {
    if (capture.session !== this.session) return false
    if (capture.generation !== this.generation || capture.imageEpoch !== this.imageEpoch) return false
    if (!this.current || this.current.id !== capture.portfolioId) return false
    return (this.current.sourceSnapshot?.id ?? null) === capture.sourceSnapshotId
  }

  private async enterImageCommit<T>(task: () => Promise<T>): Promise<T> {
    this.imageCommitActive += 1
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    this.imageCommitWait = gate
    try {
      return await task()
    } finally {
      this.imageCommitActive -= 1
      release()
    }
  }

  private async cacheThumbnail(prepared: PreparedModule2Image): Promise<void> {
    try {
      await this.persistence.assets.putThumbnail({
        assetId: prepared.main.assetId,
        presetVersion: IMAGE_PRESETS.thumbnailPresetVersion,
        blob: prepared.thumbnail.blob,
        width: prepared.thumbnail.width,
        height: prepared.thumbnail.height,
        createdAt: new Date().toISOString(),
      })
    } catch (error) {
      console.warn("[module2 assets] 缩略图缓存写入失败，稍后会重建", error)
    }
  }

  private bumpContext(): void {
    this.generation += 1
    this.imageEpoch += 1
    this.doneByOperation.clear()
  }

  private scheduleSave(): Promise<void> {
    if (this.saveQueued || isModule2StaleWrite(this.lastError)) return this.queue
    this.saveQueued = true
    const generation = this.generation
    return this.enqueue(async () => {
      this.saveQueued = false
      if (isModule2StaleWrite(this.lastError)) throw this.lastError
      if (generation !== this.generation || !this.current) return
      const snapshot = this.current
      const result = await this.persistence.save(snapshot)
      // 写入期间若有新编辑，只同步 revision，不回退内存中的新内容
      if (this.current?.id === snapshot.id && this.current.revision === snapshot.revision) {
        this.current = { ...this.current, revision: result.revision }
      }
    }).catch(() => undefined)
  }

  private recordConflict(error: Error): void {
    this.lastError = error
    this.onStatus({ state: "error", error })
  }

  private enqueue(task: () => Promise<void>, reportStatus = true): Promise<void> {
    if (reportStatus) {
      this.pendingTasks += 1
      this.onStatus({ state: "saving", error: null })
    }
    const result = this.queue.then(async () => {
      try {
        await task()
        if (reportStatus) this.lastError = null
      } catch (cause) {
        const error = cause instanceof Error ? cause : new Error(String(cause))
        if (!reportStatus && isModule2StaleWrite(error)) this.recordConflict(error)
        else if (reportStatus && !isModule2StaleWrite(this.lastError)) this.lastError = error
        throw error
      } finally {
        if (reportStatus) {
          this.pendingTasks -= 1
          if (this.pendingTasks === 0) {
            this.onStatus(this.lastError ? { state: "error", error: this.lastError } : { state: "saved", error: null })
          }
        }
      }
    })
    this.queue = result.catch(() => undefined)
    return result
  }
}
