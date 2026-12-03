# 模块二课时 4 实施计划：画出转和合

本文是课时 4 的实施真相源。业务代码只落在 `classquest/src/modules/module-2-ai-comic/`。技能目录保持原位，不复制到 `classquest/.cursor/skills/`。浏览器运行时不请求 `.cursor/` 或 `build_Plan/`。

基线：仓库根目录是 `classquest/`，分支 `module-2-dev`，HEAD `d40d677b389a659c1253bdb7698822400a8cc860`。工作区里已有的静态教学图 JPEG 压缩（`public/module-2/samples` 下 `.jpg` 与 `image-originals/`）保留，不把 PNG 覆盖回 `public/`。

## 实施进度

- **B1（数据契约 v4 + 迁移 + 门禁 + 上传协调器）**：通过。验收覆盖 A01、A02、A03、A06、A11 数据层。
  - 命令（在 `classquest/` 目录）：
    - `./node_modules/.bin/vitest run` 下列 10 个文件：`domains/portfolio/__tests__/lesson4-portfolio.regression.test.ts`、`features/assets/__tests__/upload-lesson4-panel-image.regression.test.ts`、`domains/portfolio/validate.regression.test.ts`、`domains/portfolio/lesson2-update.regression.test.ts`、`domains/portfolio/lesson3-update.regression.test.ts`、`infra/persistence/persistence.regression.test.ts`、`features/learning-package/learning-package.regression.test.ts`、`features/assets/assets.regression.test.ts`、`app/providers/module2-lesson3-image-save.regression.test.ts`、`features/global-actions/lesson3-stage-snapshot.regression.test.ts`
    - `./node_modules/.bin/tsc -b --pretty false`
  - 结果：10 个测试文件、131 条测试全部通过；`tsc -b` 退出码 0。未跑全量 `test:lesson4-review`。
  - 说明：用户已确认 B1。计划文件里 B1 已勾完。
- **B2（学生四关页面 + 四格连读 Check 1 + 路由首页衔接）**：已通过（用户浏览器验收确认）。验收项 A03（页面侧轮次差异交互）、A04、A05、A11、A12。计划文件里的 B2 已打勾完成。
  - 命令（在 `classquest/` 目录）：
    - `npx vitest run src/modules/module-2-ai-comic`
    - `npx tsc -b --pretty false`
    - `npx eslint src/modules/module-2-ai-comic`
    - `npx vite build`
  - 结果：模块二全部 26 个回归测试文件、299 条测试 100% 通过；`tsc -b` 退出码 0；`eslint` 0 error / 0 warning；`vite build` 生产构建成功。未杀 `5173`、未启动常驻开发服务器、未污染本地 IndexedDB，浏览器手动点验留给用户。
  - B2 打磨要点：第 1 关改为结构化共同设定微调卡片 `Lesson4SharedSettingsCard`（拾色器 + 风格预设芯片 + 关键道具/背景 + 固定禁用元素说明）、默认展开小说原文并高亮标出「转」「合」段落、支持同源切换或直接上传新角色参考图；第 2/3 关四子步工作台补齐可折叠前格参照卡、六段式提示词草稿组装、参考来源单张下载、附图复选框与「本次未附参考图」互斥二选一、轮次漂移双按钮操作与旧历史图 `legacy-v1` 三态提示词补核对（`Lesson4VersionList`）；第 4 关实现四格同屏与「短句先藏后显」开关（不影响完成判定）、三标签文件夹检查面板（单版免对比 / 多版并排 `object-contain` 看图必对比，损坏图不计入且不可选；Check 1 四条观察线索 + 单一综合说明框，实时持久化草稿）、提交前 `probeLesson4CriticalAssetsOnce` + `verifyLesson4CriticalAssetsOnce` 重验关键图片；`package-contract.ts` 与 `Module2GlobalActions.tsx` 补齐学习包导入预览的课时 4 自然中文状态文案。
  - B2 样式与按钮逻辑位置结构 1:1 对齐课时 3（响应用户浏览器实测反馈）：
    - 外层壳与步骤条（`lessons/lesson-4/routes.tsx`、`components/lesson4-chrome.tsx`）：对齐课时 3 `Lesson3Frame` 的吸顶进度条模糊背景、动态 `--module2-lesson-chrome-height` 计算、切关置顶、`syncModule2Lesson4Flags` 同步、`splat === ""` 关卡停留记忆以及 `Lesson4ContinueButton` 底部左右关卡导航布局。
    - 第 2/3 关工作台与版本画廊（`Lesson4PanelWorkshop.tsx`、`Lesson4VersionList.tsx`、`config.ts`）：1:1 复刻课时 3 `Lesson3PanelWorkshop` 主题色双边框子步导航条 `PanelSubstepNav`（带 `→` 连接符与 `当前` 标记）、`lg:grid-cols-2` 左右分栏、默认收起的前格对照卡（标题栏优雅内嵌前格切换「承/起」与「转/起/承」）、右栏状态徽标与按需琥珀色提示词重整条、课时 3 同款竖版三色 SVG `ExternalStepSketch` 示意图、右栏一体式参考图双列下载卡（转 3 张 / 合 4 张）+ 只读提示词复制、虚线点击选图框、核对确认复选框、子步 3 三态自适应主按钮（`确认记录并保存这张` / `去选定本格画面（已添加 N 张）→`）+ 左侧「返回上一步」，以及子步 4 选定确认摘要卡与底部左侧「上一关」+ 右侧进入第 3/4 关主按钮。
    - 第 4 关连读自检（`Step4ReadThrough.tsx`）：1:1 复刻课时 3 `Step4CheckConnection` 视觉卡片与交互层级——顶部四格连读画布卡（左格名标题 + 右版本号/总版数与附图来源双徽标 + `bg-muted/20` 等高 `object-contain` 画框，标题栏右侧「展开四句分镜 / 收起四句分镜」）、`grid-cols-3` 三等分文件夹分段标签栏（`免对比` / `已填好` / `必填对比` / `待填写` 胶囊徽章）、单版免对比翡翠绿提示框 + `下一项 →`、多版左对比版右当前选定版并排对照 + 紧凑选版芯片 + 两句必填输入框 + `填好了，看下一项 →`、Check 1 四条观察线索卡片与底部左侧「返回第 3 关」+ 右侧「查看本课小结 / 保存并完成本课」。
- **B3（教师讲解样例 + 对照 + 学生库零污染）**：用户验收通过（2026-12-03）。计划文件 `m2-l4-b3-teacher-demo` 已改为 `completed`。验收覆盖 A07、A08。
  - 命令（在 `classquest/` 目录）：
    - `npx vitest run src/modules/module-2-ai-comic`
    - `npx tsc -b --pretty false`
    - `npx eslint src/modules/module-2-ai-comic`
    - `npx vite build`
  - 结果：补图接入前，模块二 27 个回归测试文件、304 条测试通过；`tsc -b` 退出码 0；`eslint` 0 error / 0 warning；`vite build` 曾成功。2026-12-03 三张新 jpg 接入后再跑：`npx vitest run src/modules/module-2-ai-comic` 仍是 27 个文件、304 条通过；`npx tsc -b --pretty false` 退出码 0；`npx eslint src/modules/module-2-ai-comic` 通过。本轮未再跑 `vite build`，未打 `.cqpack`，未 commit。
- **B4（系统初看 + 离线阶段快照 + v4 学习包往返）**：用户验收通过（2026-12-03）。计划文件 `m2-l4-b4-snapshot-pack` 已改为 `completed`。验收项 A09、A10。
  - 命令（在 `classquest/` 目录）：
    - `npx vitest run src/modules/module-2-ai-comic`
    - `npx tsc -b --pretty false`
    - `npx eslint src/modules/module-2-ai-comic`
  - 结果：模块二 28 个回归测试文件、318 条测试通过；`tsc -b` 退出码 0；`eslint` 0 error / 0 warning。未跑 `vite build`，未 commit，未 push。阶段快照是交作业用的单份离线 HTML，不能恢复学习进度；继续学习仍用「保存学习包」。
- **B5（README / FILE-STRUCTURE 同步 + 全量构建 + 双视口实测）**：文档同步与命令验证通过（2026-12-03）。计划文件 `m2-l4-b5-docs-verify` 已改为 `completed`。1440×900 与 375×812 浏览器实测留给用户，本批未占用 5173。
  - 改动：根级与模块二 `README.md`、`FILE-STRUCTURE.md`，以及门户副标题（`module-registry.ts`、`PortalHomePage.tsx`）。`docs/DOCS-INDEX.md` 没有模块 2 条目，未改。
  - 命令（在 `classquest/` 目录）：
    - `npm run test:lesson4-review`
    - `./node_modules/.bin/tsc -b --pretty false`
    - `npm run build`
  - 结果：70 个测试文件、585 条测试全部通过；`tsc -b --pretty false` 退出码 0；`npm run build`（再次 `tsc -b` 后 `vite build`）退出码 0，生产构建成功。未杀 5173、未启动常驻开发服务器、未 commit、未 push。技能目录未移动。

B2 当时没有改对外文档，README、模块 README 和两份 FILE-STRUCTURE 留到本批。`docs/DOCS-INDEX.md` 只写模块 4 与架构文档，没有过时的模块 2 句子，所以没有改。

## 1. 产品范围（后续批次，本批未做页面）

课时 4 画第 3 格「转」和第 4 格「合」，四关大约 5 + 14 + 14 + 7 分钟。路由预定为 `/module/2/lesson/4/step/1..4`。选定只写根级 `selectedVersions`。

- 第 1 关确认后两格任务：可读的起、承和当前有效角色参考图；分镜短句、共同设定、角色参考图可在本课微调，不回写课时 1。
- 第 2 关画转。可用来源只有角色参考图、起、承。
- 第 3 关画合。可用来源再加已选的转。
- 第 4 关四格连读 Check 1。短句默认可藏。多版对比只计当前来源快照下可读的主图。完成前重验角色参考图、四格已选主图和对比版本。

课时 5—6 保持 `available: false`，`/module/2/comic` 保持锁定。B2 已把课时 4 注册为可进入，并接上四关页面；课时 5—6 和漫画页没有开放。

## 2. 数据契约（B1 已落地）

### 版本

- 保留 `MODULE2_SCHEMA_VERSION_V1 = 1`、`V2 = 2`，新增 `MODULE2_SCHEMA_VERSION_V3 = 3`，当前 `MODULE2_SCHEMA_VERSION = 4`。
- `.cqpack` 外层 `CQPACK_VERSION` 仍为 1。IndexedDB 库名仍是 `classquest-module2-v1`。
- 当前档案类型是 `Module2PortfolioV4`，别名 `Module2Portfolio`。历史 `Module2PortfolioV3` 没有 `lesson4`，图片类型 `ImageVersionV3` 没有 `lesson4Context`。
- 图片来源当前为 `legacy-v1`、`lesson2-upload`、`lesson3-upload`、`lesson4-upload`。v3 白名单仍只接受前三种。
- 课时 4 槽位是 `turn`、`ending`。

### 校验与迁移

- `validateModule2PortfolioV1/V2/V3` 保持严格历史白名单。高于各自版本的输入按未来版本拒绝。
- 新增 v4 白名单。`decodeModule2Portfolio` 把合法 v1、v2、v3 逐级迁到 v4；v4 直接校验；高于 4 返回 `future-version`，不改输入对象，也不覆盖当前档案。
- `migrateModule2PortfolioV3ToV4` 只补 `lesson4: null`，并给旧图片补 `lesson4Context: null`。不改旧字段、时间、`recordOrigin` 和已有选图。
- `readModule2Portfolio` 串联 `sync` 课时 1 → 2 → 3 → 4。课时 3 的 sync 在课时 4 已存在时也会调用课时 4 sync。

### 出图轮次与来源

- 选定真相只在根级 `selectedVersions`，包括 `turn` 和 `ending`。
- `lesson4.panels[slot].pendingGenerationRound` 持久化尚未核对完的出图轮次。`rememberModule2Lesson4GenerationRound` 遇到已有轮次返回 `kept`，不覆盖。
- 轮次里的 `availableSources` 使用 `{ role, slot, versionId, mainAssetId, summary }`。冻结到图片上的 `lesson4Context.availableSources` / `attachedSources` 使用 `{ role, slot, versionId, assetId }`，`role` 与 `slot` 相同。
- 转的可用来源：`character-reference`、`opening`、`development`。合再加 `turn`。禁止本格自身、未来格和另一份故事快照里的版本。
- `referenceAssetIds` 由 `attachedSources` 按 `assetId` 去重得到。两个来源共用同一张二进制时，来源槽位仍留在 `attachedSources`。未附图时 `attachedSources` 为 `[]`。
- 上传时若当前选图和轮次依据不同，必须显式传入 `keep-original-round` 或 `start-new-round`。省略决定时校验失败，不把新选图悄悄当成这一轮的依据。保存成功后，协调器清掉该格的 `pendingGenerationRound`。失败不改选图。

### 失效

- 换故事：保留历史文字和已上传图，清掉不属于当前来源的转/合选图，要求重新核对。
- 上游改 opening、development、分镜或共同设定：只撤回 `completed` 并标 `reviewNeeded`，不删已上传图。
- 只改选转：不清空合的候选图，只让合与 Check 1 待复核。
- 只改选合：不撤销转。

### 计数、有效参考图和完成前重验

- 候选计数必须同时满足槽位和当前 `sourceSnapshotId`。传入可读资产集合时，只计主图可读的版本。两个 `versionId` 共用同一个 `mainAssetId` 仍算 2 版。
- 有效角色参考图：`lesson4.workingReferenceVersionId ??` 课时 3 有效参考，槽位必须是 `character-reference`，且 `sourceSnapshotId` 等于当前快照。
- `verifyLesson4CriticalAssetsOnce` 重验角色参考图、起/承/转/合已选主图，以及 Check 1 引用的对比版本。这是数据层函数，没有页面。

### 导入夹具

导入 `lesson3-complete-v3.cqpack` 后：`schemaVersion` 为 4；课时 1、2、3 完成；`lesson4` 为 null；故事《阁楼里的发条鸟》；学生「测试样例 / 初一（4）班 / 0418」；`selectedVersions` 保持 `ref-bird-v1`、`open-1`、`dev-1`；旧版本 `lesson4Context` 为 null，来源仍是 `lesson2-upload` 或 `lesson3-upload`。

## 3. B1 实际落点

类型并入 `domains/portfolio/types.ts`，与课时 3 相同，没有另建 `lesson4-types.ts`。

新增：

- `domains/portfolio/lesson4-selectors.ts`
- `domains/portfolio/lesson4-update.ts`
- `features/assets/upload-lesson4-panel-image.ts`
- `domains/portfolio/__tests__/lesson4-portfolio.regression.test.ts`
- `features/assets/__tests__/upload-lesson4-panel-image.regression.test.ts`

修改：`types.ts`、`validate.ts`、`migrate.ts`、`lesson2-update.ts`、`lesson3-update.ts`、`image-submit.ts`、`image-versions.ts`、`module2-save-coordinator.ts`、`lessons/lesson-3/teacher-sample.ts`，以及被 schema 版本或新字段碰到的既有测试。

`Module2Provider` 没有改。协调器的 `submitPreparedImage` 已接受扩大后的上传捕获联合类型。外层学习包版本仍是 1（B2 在 `package-contract.ts` 与 `Module2GlobalActions.tsx` 中补齐了课时 4 的导入预览中文状态摘要）。

## 3.1 B2 实际落点

新增（`src/modules/module-2-ai-comic/lessons/lesson-4/`）：

- `config.ts`、`copy.ts`、`guards.ts`、`lesson4-asset-check.tsx`、`panel-substep.ts`、`prompt-draft.ts`、`routes.tsx`
- `components/lesson4-chrome.tsx`、`components/Lesson4SharedSettingsCard.tsx`、`components/Lesson4PanelWorkshop.tsx`、`components/Lesson4VersionList.tsx`、`components/Lesson4CompletePanel.tsx`
- `steps/Step1TurnEndingTask.tsx`、`steps/Step2TurnPanel.tsx`、`steps/Step3EndingPanel.tsx`、`steps/Step4ReadThrough.tsx`
- `lesson4-page.regression.test.ts`

修改（模块内衔接与既有压缩图兼容）：`app/lesson-registry.ts`、`app/layout/module2-top-progress-state.ts`、`app/providers/Module2Provider.tsx`、`pages/module2-home-continue.ts`、`pages/Module2HomePage.tsx`、`pages/module2-home-continue.regression.test.ts`、`module2.regression.test.ts`、`lessons/lesson-3/components/Lesson3CompletePanel.tsx`、`lessons/lesson-3/lesson3-page.regression.test.ts`、`lessons/lesson-3/teacher-sample.ts`、`lessons/lesson-3/lesson3-teacher-sample.regression.test.ts`、`features/learning-package/package-contract.ts`、`features/global-actions/Module2GlobalActions.tsx`、`infra/persistence/repositories/portfolio.repository.ts`、`infra/persistence/persistence.regression.test.ts`、`domains/portfolio/lesson4-selectors.ts`、`domains/portfolio/lesson4-update.ts`、`domains/portfolio/validate.ts`、`domains/portfolio/validate.regression.test.ts`。

B2 本机存量读取与自救恢复加固：
- `validate.ts` 兼容浏览器 IndexedDB 结构化克隆保留的 `undefined` 可选键（如 `selectedVersions` 未选槽位键、跨课时空上下文字段等），无损兼容早期 v4 开发态残留草稿（缺 `boundSourceSnapshotId` / `versionPromptReviews`、旧 `contextConfirmation` / `panelReviews` / `selectedQuad`），并在旧开发态草稿残缺但课时 1—3 合法时安全隔离回退 `lesson4: null`。
- `Module2GlobalActions.tsx` 与 `Module2Provider.tsx` 在本机记录读取报错（`loadError` 非空）时开放顶栏「重置」与「导入学习包」自救通道，恢复后自动清理 `loadError`。

## 3.2 B3 实际落点

公共清单在 `public/module-2/samples/guan-deng-lesson4/`。角色、起、承继续引用课时 3 目录的 jpg，不复制第二份。转、台阶太亮、合使用本目录 2026-12-03 新 jpg：

- `turn-clear.jpg`、`turn-bright.jpg`、`ending-clear.jpg`（1254×1254，JPEG quality 88）
- PNG 母版在 `image-originals/module-2/guan-deng-lesson4/`（`turn-clear.png`、`turn-bright.png`、`ending-clear.png`），不进 `public/`，不进 `dist`
- `ending-no-change` 未接入。课时 1 老图 `guan-deng/comic-panel-03.jpg`、`revision-before.jpg`、`comic-panel-04.jpg` 未覆盖
- `production.json` 里转的附图是 `development-clear.webp` 与 `linhe-reference.webp`；台阶太亮的底图是 `turn-clear.png`；合的附图是 `opening-clear.webp` 与 `linhe-reference.webp`。`demo.json`、`story.json` 的对照分组未改

核对新 jpg（在 `classquest/` 目录）：

```bash
sips -g pixelWidth -g pixelHeight public/module-2/samples/guan-deng-lesson4/turn-clear.jpg public/module-2/samples/guan-deng-lesson4/turn-bright.jpg public/module-2/samples/guan-deng-lesson4/ending-clear.jpg
shasum -a 256 public/module-2/samples/guan-deng-lesson4/turn-clear.jpg public/module-2/samples/guan-deng-lesson4/turn-bright.jpg public/module-2/samples/guan-deng-lesson4/ending-clear.jpg
```

新增（`src/modules/module-2-ai-comic/lessons/lesson-4/`）：

- `teacher-sample.ts`、`lesson4-teacher-sample-context.tsx`
- `components/Lesson4TeacherDemoBanner.tsx`、`components/Lesson4ComparisonDeck.tsx`
- `lesson4-teacher-sample.regression.test.ts`

修改：`domains/portfolio/lesson4-selectors.ts`、`lessons/lesson-4/panel-substep.ts`、`lessons/lesson-4/routes.tsx`、`lessons/lesson-4/steps/Step1TurnEndingTask.tsx`、`lessons/lesson-4/components/Lesson4PanelWorkshop.tsx`、`lessons/lesson-4/components/Lesson4VersionList.tsx`、`lessons/lesson-4/steps/Step4ReadThrough.tsx`。

## 3.3 B4 实际落点

阶段快照是单份离线 HTML，只用于交作业，不能恢复学习进度。继续学习仍用「保存学习包」。

新增：

- `features/global-actions/lesson4-system-preview.ts`
- `features/global-actions/lesson4-stage-snapshot.ts`
- `features/global-actions/Lesson4StageSnapshotButton.tsx`
- `features/global-actions/lesson4-stage-snapshot.regression.test.ts`

修改：`lessons/lesson-4/components/Lesson4CompletePanel.tsx`、`lessons/lesson-4/steps/Step4ReadThrough.tsx`、`lessons/lesson-4/routes.tsx`、`pages/Module2HomePage.tsx`。下载入口只有三处，学生对齐课时 3 的绿色描边按钮：

- 课时 4 完成弹窗（`snapshotSlot`）
- 首页课时 4 卡片，并且只在课时 4 完成后
- 课时 4 教师顶栏（「下载当前课阶段快照」）

学生顶栏不放这个按钮。教师模式走内存讲解协调器，不写学生 IndexedDB。

快照内嵌 5 张离线 data URL：有效角色参考图 + 已选起、承、转、合。长边不超过 1024，不透明 JPEG 0.85，有透明通道再用 PNG。无外链脚本、无外链图片。页内有四句分镜，转、合的画面描述、实际提示词和真实附图来源。转、合各自的多版对比：当前快照下可读版本不少于 2 才写对比；合只有 1 版写免对比。Check 1 综合说明只要非空，系统初看这一项恒为「需教师判断」。三项目标只用「材料齐全」「待补充」「需教师判断」。教师记录（√ / ×）留空。

A10：回归测试用 `prepareModule2LearningPackage` 与 `readCqpackArchive` 做完成态导出、清空、再导入。外层 cqpack version 仍是 1，档案 schema 是 4。四格选图、轮次上下文、多版对比和 Check 1 能读回。

## 4. 后续批次

- B5：README、FILE-STRUCTURE、全量测试和构建已完成。1440×900 与 375×812 浏览器实测留给用户。

## 5. 本批明确不做

- 不改课时 5—6（保持 `available: false`）和 `/module/2/comic`（保持锁定）。
- README / FILE-STRUCTURE 已在 B5 按当前代码同步；没有改课时 4 业务行为。
- 不新增 npm 依赖，不杀 5173，不启动常驻服务器，不 commit，不 push，不触发 OSS。
- 不移动或复制技能目录。
- B4 已由用户验收，`m2-l4-b4-snapshot-pack` 已打勾。
