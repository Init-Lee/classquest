/**
 * 文件说明：模块 2 顶栏全局学习包操作。
 * 职责：学生模式提供保存学习包、导入和重置。跨页冲突可从本页草稿做只读备份，使用导入包内的四张主图核对课时 6。导入前预览身份、小说、课时 1—5 状态、课时 5 已核实轮次、角色参考图版本数、起承转合选图概况及漫画版本数，确认后才替换本机作品。重置前确认，确认后只清除模块二当前档案；当本机记录读取报错（loadError）时仍开放导入学习包与重置自救通道。教师讲解模式不显示这三颗，也不执行导入或重置。按钮文案仍是「保存学习包 / 导入学习包」。
 * 更新触发：学习包导出顺序、导入预览、点击或拖入读文件、覆盖提示、重置确认文案、读取异常自救可用性、教师模式按钮规则或给学生看的文案变化时，需要同步更新本文件。
 */

import { useLayoutEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react"
import { Download, Loader2, RotateCcw, Upload } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/shared/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog"
import { probeLesson6Assets } from "@/modules/module-2-ai-comic/features/assets/lesson6-asset-check"
import { resolveLesson6Navigation } from "@/modules/module-2-ai-comic/domains/portfolio/lesson6-navigation"
import { useModule2State } from "@/modules/module-2-ai-comic/app/providers/Module2Provider"
import { isModule2StaleWrite, Module2PersistenceError } from "@/modules/module-2-ai-comic/infra/persistence/indexeddb/transaction"
import { saveStudentPackage } from "./student-file-session"
import {
  CqpackError,
  isZipSignature,
  LEARNING_PACKAGE_MESSAGES,
  type LearningPackagePreview,
} from "@/modules/module-2-ai-comic/features/learning-package/package-contract"
import { explainNonZipLearningPackage, interpretCqpack } from "@/modules/module-2-ai-comic/features/learning-package/package-read"
import { unzipWithPackWorker } from "@/modules/module-2-ai-comic/features/learning-package/pack-client"
import { takeChosenImportFiles } from "@/modules/module-2-ai-comic/features/global-actions/take-chosen-import-files"
import type { Module2Portfolio, Module2StoredAsset } from "@/modules/module-2-ai-comic/domains/portfolio/types"

interface PendingImport {
  portfolio: Module2Portfolio
  assets: Module2StoredAsset[]
  preview: LearningPackagePreview
}

function dataTransferHasDirectory(dataTransfer: DataTransfer): boolean {
  return Array.from(dataTransfer.items ?? []).some(item => {
    if (typeof item.webkitGetAsEntry !== "function") return false
    return Boolean(item.webkitGetAsEntry()?.isDirectory)
  })
}

function swallowClickAfterDrop(zone: HTMLElement) {
  const swallow = (clickEvent: MouseEvent) => {
    clickEvent.preventDefault()
    clickEvent.stopPropagation()
    zone.removeEventListener("click", swallow, true)
  }
  zone.addEventListener("click", swallow, true)
  window.setTimeout(() => zone.removeEventListener("click", swallow, true), 100)
}

function displayName(value: string): string {
  const trimmed = value.trim()
  return trimmed || "未填写"
}

function PreviewFacts({ preview, replacing }: { preview: LearningPackagePreview; replacing: boolean }) {
  const rows = [
    ["姓名", displayName(preview.studentName)],
    ["班级", displayName(preview.clazz)],
    ["座号", displayName(preview.classSeatCode)],
    ["小说", displayName(preview.storyTitle)],
    ["小说状态", preview.storyState],
    ["进度", preview.progressLabel],
    ["课时 2", preview.lesson2Label],
    ["角色参考图", `${preview.referenceVersionCount} 个版本`],
    ["课时 3", preview.lesson3Label],
    ["起承选图", preview.lesson3SelectionSummary],
    [
      "起承漫画图",
      `${preview.lesson3PanelVersionCount} 个版本（起 ${preview.openingVersionCount} / 承 ${preview.developmentVersionCount}）`,
    ],
    ["课时 4", preview.lesson4Label],
    ["转合选图", preview.lesson4SelectionSummary],
    [
      "转合漫画图",
      `${preview.lesson4PanelVersionCount} 个版本（转 ${preview.turnVersionCount} / 合 ${preview.endingVersionCount}）`,
    ],
    ["课时 5", preview.lesson5Label],
    ["已核实轮次", preview.lesson5VerifiedRounds],
  ]
  if (preview.lesson6Label) rows.push(["课时 6", preview.lesson6Label])
  return (
    <div className="mt-3 space-y-2 text-sm">
      {rows.map(([label, value]) => (
        <p key={label} className="grid grid-cols-[5.25rem_1fr] gap-2">
          <span className="text-muted-foreground">{label}</span>
          <span className="font-medium">{value}</span>
        </p>
      ))}
      {replacing && <p className="font-medium text-destructive">请先备份当前作品。{LEARNING_PACKAGE_MESSAGES.replaceHint}</p>}
      <p className="text-xs text-muted-foreground">请留好原包。新版保存的学习包可能无法在旧版网页中打开。</p>
    </div>
  )
}

function Diagnostic({ text }: { text: string }) {
  if (!text) return null
  return (
    <details className="mt-3 text-xs text-muted-foreground">
      <summary className="cursor-pointer">诊断</summary>
      <p className="mt-1 whitespace-pre-wrap">{text}</p>
    </details>
  )
}

export function Module2GlobalActions() {
  const session = useModule2State()
  const { portfolio, loadError, isTeacherMode, replaceStudentPortfolio, clearStudentPortfolio, saveStatus, archiveSession } = session
  const activeSave = useRef<AbortController | null>(null)
  useLayoutEffect(() => () => activeSave.current?.abort(), [archiveSession, isTeacherMode])
  const conflict = isModule2StaleWrite(saveStatus.error)
  const canReset = Boolean(portfolio || loadError)
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState("")
  const [noticeDetail, setNoticeDetail] = useState("")
  const [showImportDialog, setShowImportDialog] = useState(false)
  const [showResetDialog, setShowResetDialog] = useState(false)
  const [pending, setPending] = useState<PendingImport | null>(null)
  const [importDone, setImportDone] = useState<LearningPackagePreview | null>(null)
  const [importError, setImportError] = useState("")
  const [importDetail, setImportDetail] = useState("")
  const [dragOver, setDragOver] = useState(false)

  const resetImportDialog = () => {
    setPending(null)
    setImportDone(null)
    setImportError("")
    setImportDetail("")
    setDragOver(false)
  }

  const handleSave = async () => {
    if (isTeacherMode || busy) return
    if (!portfolio) {
      setNotice(
        loadError
          ? "当前本机记录无法读取，暂时无法保存学习包；可导入已备份的学习包或重置后重新开始。"
          : LEARNING_PACKAGE_MESSAGES.noRecord,
      )
      setNoticeDetail("")
      return
    }
    if (activeSave.current) return
    const task = new AbortController()
    activeSave.current = task
    setBusy(true)
    setSaving(true)
    setNotice(LEARNING_PACKAGE_MESSAGES.preparing)
    setNoticeDetail("")
    try {
      const prepared = await saveStudentPackage(session, task.signal, conflict)
      if (task.signal.aborted) return
      if (!prepared.ok) {
        setNotice(prepared.message)
        setNoticeDetail(prepared.diagnostic)
        return
      }
      const warning = prepared.warning ? ` ${prepared.warning}` : ""
      setNotice(conflict ? "已请求下载本页草稿。请先检查下载文件，再重新载入。本机作品未被覆盖。" : prepared.message + warning)
    } catch (error) {
      if (task.signal.aborted) return
      setNotice(error instanceof Error && /作品已|本页作品/.test(error.message) ? error.message : LEARNING_PACKAGE_MESSAGES.packFailed)
      setNoticeDetail(error instanceof Error ? error.message : "保存学习包没有完成")
    } finally {
      activeSave.current = null
      setSaving(false)
      setBusy(false)
    }
  }

  const readImportFile = async (file: File) => {
    setBusy(true)
    setImportError("")
    setImportDetail("")
    setImportDone(null)
    setPending(null)
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      if (!isZipSignature(bytes)) {
        const explained = explainNonZipLearningPackage(bytes)
        setImportError(explained.message)
        setImportDetail(explained.diagnostic)
        return
      }
      const entries = await unzipWithPackWorker(bytes)
      const read = await interpretCqpack(entries, new Date().toISOString())
      const byId = new Map(read.assets.map(asset => [asset.assetId, asset]))
      const checked = await probeLesson6Assets(read.portfolio, async id => byId.get(id) ?? null)
      const preview = { ...read.preview, lesson6Label: resolveLesson6Navigation(read.portfolio, checked).previewLabel }
      setPending({ portfolio: read.portfolio, assets: read.assets, preview })
    } catch (error) {
      if (error instanceof CqpackError) {
        setImportError(error.studentMessage)
        setImportDetail(error.message)
      } else {
        setImportError(LEARNING_PACKAGE_MESSAGES.incomplete)
        setImportDetail(error instanceof Error ? error.message : "无法读取学习包")
      }
    } finally {
      setBusy(false)
    }
  }

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const selected = takeChosenImportFiles(event.target)
    if (selected.length === 0 || busy || isTeacherMode) return
    if (selected.length > 1) {
      setPending(null)
      setImportDone(null)
      setImportError("请一次放入一个学习包。当前作品未改变")
      setImportDetail("")
      return
    }
    await readImportFile(selected[0])
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = "copy"
    setDragOver(true)
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    const next = event.relatedTarget
    if (next instanceof Node && event.currentTarget.contains(next)) return
    setDragOver(false)
  }

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    swallowClickAfterDrop(event.currentTarget)
    setDragOver(false)
    if (busy || isTeacherMode) return
    if (dataTransferHasDirectory(event.dataTransfer)) {
      setPending(null)
      setImportDone(null)
      setImportError("请放入学习包文件，不要放入文件夹。当前作品未改变")
      setImportDetail("")
      return
    }
    const files = event.dataTransfer.files
    if (!files || files.length === 0) {
      setPending(null)
      setImportDone(null)
      setImportError("请放入本模块保存的学习包。当前作品未改变")
      setImportDetail("")
      return
    }
    if (files.length > 1) {
      setPending(null)
      setImportDone(null)
      setImportError("请一次放入一个学习包。当前作品未改变")
      setImportDetail("")
      return
    }
    await readImportFile(files[0])
  }

  const confirmImport = async () => {
    if (!pending || isTeacherMode || busy) return
    setBusy(true)
    setImportError("")
    setImportDetail("")
    try {
      const replaced = await replaceStudentPortfolio(pending.portfolio, pending.assets)
      if (!replaced) {
        setImportError(LEARNING_PACKAGE_MESSAGES.importFailed)
        setImportDetail("没有写入这台电脑上的作品")
        return
      }
      setImportDone(pending.preview)
      setPending(null)
      setNotice(LEARNING_PACKAGE_MESSAGES.restored)
      setNoticeDetail("")
      navigate("/module/2")
    } catch (error) {
      if (error instanceof Module2PersistenceError && error.kind === "quota") {
        setImportError(LEARNING_PACKAGE_MESSAGES.quota)
      } else {
        setImportError(LEARNING_PACKAGE_MESSAGES.importFailed)
      }
      setImportDetail(error instanceof Error ? error.message : "导入没有完成")
    } finally {
      setBusy(false)
    }
  }

  const confirmReset = async () => {
    if (!canReset || isTeacherMode || busy) return
    setBusy(true)
    setNotice("")
    setNoticeDetail("")
    // 先离开课时页，避免档案清空后课时页立刻再建一份空档案。
    navigate("/module/2")
    try {
      const cleared = await clearStudentPortfolio()
      if (!cleared) return
      setShowResetDialog(false)
    } catch (error) {
      setNotice("重置没有完成，这台电脑上的模块二档案还在。")
      setNoticeDetail(error instanceof Error ? error.message : "重置没有完成")
    } finally {
      setBusy(false)
    }
  }

  if (isTeacherMode) return null

  return (
    <>
      <div className="flex min-w-0 flex-col items-end gap-1">
        <div className="flex max-w-full flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <Button
            size="sm"
            disabled={busy}
            title={conflict ? "单独下载本页草稿，不覆盖其他页面的修改" : "把当前作品保存成学习包"}
            onClick={() => void handleSave()}
            className="gap-1.5 border-blue-600 bg-blue-600 px-2 text-xs text-white hover:bg-blue-700 sm:px-3"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            {conflict ? "备份本页草稿" : "保存学习包"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            title="从学习包恢复作品"
            onClick={() => {
              resetImportDialog()
              setShowImportDialog(true)
            }}
            className="gap-1.5 px-2 text-xs sm:px-3"
          >
            <Upload className="h-3.5 w-3.5" />
            导入学习包
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy || !canReset}
            title="清除这台电脑上的模块二档案"
            onClick={() => setShowResetDialog(true)}
            className="gap-1.5 px-2 text-xs text-destructive hover:text-destructive sm:px-3"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            重置
          </Button>
        </div>
        {notice && (
          <div role="status" className="w-full max-w-xs text-right text-xs break-words text-muted-foreground">
            <p>{notice}</p>
            <Diagnostic text={noticeDetail} />
          </div>
        )}
      </div>

      <Dialog
        open={showImportDialog}
        onOpenChange={(open) => {
          if (busy) return
          setShowImportDialog(open)
          if (!open) {
            if (pending && !importDone) setNotice(LEARNING_PACKAGE_MESSAGES.kept)
            resetImportDialog()
          }
        }}
      >
        <DialogContent
          className="max-h-[90vh] overflow-y-auto sm:max-w-3xl"
          onDragOver={event => event.preventDefault()}
          onDrop={event => event.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>导入学习包</DialogTitle>
            <DialogDescription className="sr-only">
              {importDone ? "已恢复" : importError ? "无法导入" : "把学习包拖到左边，或点选文件。"}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_2fr]">
            <div
              role="button"
              tabIndex={0}
              aria-disabled={busy}
              onClick={() => {
                if (!busy) fileInputRef.current?.click()
              }}
              onKeyDown={event => {
                if (busy) return
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault()
                  fileInputRef.current?.click()
                }
              }}
              onDragEnter={handleDragOver}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={event => void handleDrop(event)}
              className={`flex min-h-36 cursor-pointer select-none flex-col items-center justify-center rounded-lg border-2 border-dashed p-4 text-center transition-colors ${
                dragOver
                  ? "border-blue-600 bg-blue-100 ring-2 ring-blue-600 ring-offset-2"
                  : "border-slate-300 hover:border-blue-600 hover:bg-blue-50"
              } ${busy ? "pointer-events-none opacity-60" : ""}`}
            >
              <Upload className={`mb-2 h-8 w-8 ${dragOver ? "text-blue-600" : "text-slate-500"}`} />
              <span className="text-sm font-medium">拖入学习包，或点击选择</span>
            </div>
            <div
              aria-live="polite"
              className={`flex min-h-36 flex-col justify-center rounded-lg border p-4 ${
                importDone
                  ? "border-green-600 bg-green-50"
                  : importError
                    ? "border-red-300 bg-red-50"
                    : pending
                      ? "border-blue-300 bg-blue-50"
                      : "border-border bg-muted/40"
              }`}
            >
              {importDone ? (
                <>
                  <h2 className="text-lg font-semibold text-green-900">{LEARNING_PACKAGE_MESSAGES.restored}</h2>
                  <PreviewFacts preview={importDone} replacing={false} />
                </>
              ) : importError ? (
                <>
                  <h2 className="text-lg font-semibold text-red-900">无法导入</h2>
                  <p role="alert" className="mt-2 text-sm text-red-800">{importError}</p>
                  <Diagnostic text={importDetail} />
                </>
              ) : pending ? (
                <>
                  <h2 className="text-lg font-semibold text-blue-950">请确认</h2>
                  <PreviewFacts preview={pending.preview} replacing={Boolean(portfolio || loadError)} />
                </>
              ) : busy ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  正在读取…
                </p>
              ) : (
                <div className="space-y-1 text-sm text-foreground">
                  <p>把本模块保存的学习包拖到左边，或点选文件。</p>
                  <p>确认前，这台电脑上的作品不会改变。</p>
                </div>
              )}
            </div>
          </div>
          <input ref={fileInputRef} type="file" className="hidden" onChange={event => void handleFile(event)} />
          <DialogFooter className="gap-2 sm:space-x-0">
            {!importDone && (
              <Button
                variant="outline"
                onClick={() => setShowImportDialog(false)}
                disabled={busy}
              >
                取消
              </Button>
            )}
            {pending && !importDone && (
              <Button onClick={() => void confirmImport()} disabled={busy}>
                {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
                确认导入
              </Button>
            )}
            {importDone && (
              <Button onClick={() => setShowImportDialog(false)}>完成</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showResetDialog} onOpenChange={open => { if (!busy) setShowResetDialog(open) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>重置模块二档案</DialogTitle>
            <DialogDescription>
              {portfolio
                ? "会清除这台电脑上的模块二档案。请先保存学习包。"
                : "当前本机学习记录无法读取，确认重置后会清除损坏记录以便重新开始或导入学习包。"}
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            确认后只清除这台电脑上模块二的当前档案，不会改动模块一。
          </p>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowResetDialog(false)} disabled={busy}>取消</Button>
            <Button variant="destructive" onClick={() => void confirmReset()} disabled={busy || !canReset}>
              {busy ? <><Loader2 className="mr-1 h-4 w-4 animate-spin" />重置中...</> : "确认重置"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
