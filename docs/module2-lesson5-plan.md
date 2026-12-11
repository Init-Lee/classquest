# 模块二课时 5 实施计划：让漫画更清楚

本文只记录课时 5 已确认计划的实质内容和批次进度。业务代码只落在 `classquest/src/modules/module-2-ai-comic/`。技能目录保持原位，不复制、不移动到 `classquest/.cursor/skills/`。浏览器运行时不请求 `.cursor/` 或 `build_Plan/`。

基线：仓库根目录是 `classquest/`，分支 `module-2-dev`，HEAD `c116112e714f78367207d7eae03fd8f6143658ba`。B1 不改 README、FILE-STRUCTURE、门户文案。学生五关已经由用户确认。B3 教师演示用户已确认，计划文件里的 B3 已勾成 completed。B4 阶段快照和学习包用户已确认，计划文件里的 B4（`m2-l5-b4-snapshot-pack`）已勾成 completed。课时 6 与 `/module/2/comic` 仍锁定。B5 文档和总验收用户已确认，计划文件里的 B5（`m2-l5-b5-docs-verify`）已勾成 completed。

## 两条必须保住的路径

1. 第五课换了某一格之后，第四课原来的 Check 1 还在。根上的 `selectedVersions` 仍是唯一的当前选图。首次「从我的四格开始」会重算课时 1—4 的真实门禁，并原子记下 `entryBaseline`（来源、课时 3 确认时间与选对、Check 1 确认时间与文本、当时四格版本 ID）。只要来源、课时 3 确认、Check 1 和四张初版图都还对得上，而且偏离初版的格子都来自课时 5 已登记的选版，课时 3/4 的门禁就用这四个初版 ID 在内存里重算，不写回根。`lesson5-upload` 不计入前课的候选数，避免单版格因为第五课多传一张就被要求重做多版对比。
2. 第三课、第四课里已经有的同格修改，核实后可以直接连读，不必为了过关再上传。扫描同一来源下的根级 `iterations`、课时 3 起/承选版、课时 4 转/合选版，以及同源同格的两张不同主图。同一张图（相同版本 ID 或相同主图散列）、A/B 对调、双击和重复导入都不加轮。A→B 再 B→C 计 2 轮，即使第二轮又选回 B。四要素写清且两图可读才计入。只写「好看」、图失效、跨来源、跨格，或提示词未知，都不伪造历史提示词。核实满 2/2 后，数据层允许进入连读。旧课回认默认不改当前四格；只有明确替换当前格才更新 `selectedVersions`。

轮次正文只放在根级 `iterations`。`roundBindings` 只记录来源键、无序主图对和是否改过当前格。高于 schema 5 的档案直接拒绝，不覆盖当前档案。`.cqpack` 外层 version 仍为 1，IndexedDB 库名仍是 `classquest-module2-v1`。

## 实施进度

- **B1（数据契约 v5、迁移、历史回认计轮、上传协调、课时 3/4 初版保护）**：用户已确认。验收目标是 A01 数据层、A02–A09、A15。完成标记的重算放在 `lesson5-selectors.ts`，避免和课时 4 的更新函数绕成环。
  - 命令（在 `classquest/` 目录）：
    - `npx vitest run` 下列 17 个文件：`domains/portfolio/__tests__/lesson5-portfolio.regression.test.ts`、`features/assets/__tests__/upload-lesson5-panel-image.regression.test.ts`、`domains/portfolio/validate.regression.test.ts`、`domains/portfolio/lesson2-update.regression.test.ts`、`domains/portfolio/lesson3-update.regression.test.ts`、`domains/portfolio/__tests__/lesson4-portfolio.regression.test.ts`、`infra/persistence/persistence.regression.test.ts`、`features/learning-package/learning-package.regression.test.ts`、`features/assets/assets.regression.test.ts`、`features/assets/__tests__/upload-lesson4-panel-image.regression.test.ts`、`app/providers/module2-lesson3-image-save.regression.test.ts`、`features/global-actions/lesson3-stage-snapshot.regression.test.ts`、`features/global-actions/lesson4-stage-snapshot.regression.test.ts`、`lessons/lesson-3/lesson3-page.regression.test.ts`、`lessons/lesson-4/lesson4-page.regression.test.ts`、`lessons/lesson-3/lesson3-teacher-sample.regression.test.ts`、`lessons/lesson-4/lesson4-teacher-sample.regression.test.ts`
    - `npx tsc -b --pretty false`
  - 结果：17 个测试文件、189 条测试全部通过；`tsc -b` 退出码 0。未跑全量 `test:lesson4-review`。没有 commit，没有 push。
- **B2（学生页面与导航）**：用户已确认。课堂是五关，不是旧计划里的四关。计划文件里的 B2（`m2-l5-b2-student-ui`）已勾成 completed。

## 用户确认后的五关（优先于旧的四关计划）

课时四已经完成四格初版和第一次连读自查。课时五从读者视角找出一处可能看错的画面，调整一个具体条件，比较修改前后，决定采用哪一版，再放回四格检验。每关只突出当下要做的一件事。

| 关 | 学生当下要做的事 |
| --- | --- |
| 第 1 关 | 看图，找出一处容易看错的地方。资料齐就直接选格；默认遮住四句分镜。写下一句观察后，点「去想怎么改」保存并进入第 2 关。选定目标计 0 轮。 |
| 第 2 关 | 想好这次怎么改。带上目标格、修改前的图和第 1 关的问题，写出改哪一处、留下哪些细节，复制提示词，按需下载参考图，然后离开网页去作画。 |
| 第 3 关 | 试画一次，带回新图。核对实际提示词和参考图，也可以选「本次未附参考图」。保存成功后进入比较。上传仍走 `upload-lesson5-panel-image`，来源只能是 `lesson5-upload`。当前四格先不替换。 |
| 第 4 关 | 比较两版，选一张。并排看修改前和这次尝试，回答哪一处变了、有没有解决原来的问题，然后「采用新图」或「保留原图」。完成后可以「继续改这一格」回第 2 关，或「另选一格」回第 1 关。两轮已齐时主按钮进入第 5 关。 |
| 第 5 关 | 放回四格，再读一次。默认看现在的四格并遮住文字，带回开头的问题。学习包按钮仍是「保存学习包」。阶段快照不放在关卡页面中间，完成后从完成弹窗下载（见 B4）。 |

旧四关草稿不升 schema。`lesson5.contentVersion` 为 1 时，按已经完成的任务映射到五关：连读到第 5 关，比较或已有候选图到第 4 关，已经记下出图轮次到第 3 关，只停在改条件到第 2 关。图片、文字和根上的 `selectedVersions` 都保留。打开旧的 `/module/2/lesson/5/step/4` 时，按这份映射跳到对应新关。`contentVersion` 为 2 的五关草稿不再重映射。高于 schema 5 的档案仍然直接拒绝。

历史修改仍是累计两轮有据修改。第 1 关只在学生点「我以前改过这一格」后才出现核对，并且一次只展示学生选定的一对。已核实两轮可以直接去第 5 关；已核实一轮再补一轮。核实旧记录默认不改当前四格，也不把内存里的初版四格写回 `selectedVersions`。

上一轮四关页面的浏览器记录不再作为这一版的验收。五关改完后的命令和结果写在下面。B2 已由用户确认。

- `npx tsc -b --pretty false`：通过。
- 课时 5 相关 vitest 7 个文件、67 条测试：通过。覆盖单版起步、同格三版只出一张核对卡、旧四关草稿映射、两轮直达第 5 关，以及换图后课时 4 Check 1 仍指向初版。学习包、持久化和课时 2—4 档案回归另 5 个文件、71 条测试也通过。
- 浏览器验收用全新的 Chrome `--user-data-dir`（`/tmp/classquest-lesson5-accept/profile-*`），没有打开当前浏览器档案，也没有清空那份猫图测试输入。页面没有请求 `.cursor/` 或 `build_Plan/`。
- 单版起步：选格、写一句观察、进入第 2 关，全程没有历史入口；带回新图后完成比较，并点「继续改这一格」回到第 2 关，第 1 关的问题还在。
- 同格三版：第 1 关主流程没有配对表；点「我以前改过这一格」并只选一对后，只有一张核对卡。
- 已有两轮：点「直接去第 5 关连读」进入第 5 关；刷新后仍是 `/module/2/lesson/5/step/5`。保存学习包后，换一个空配置导入，打开 `/module/2/lesson/5` 仍落到第 5 关。
- **B3（教师演示三组对照）**：用户已确认。计划文件里的 B3（`m2-l5-b3-teacher-media`）已勾成 completed。教师演示套在现在的五关上，纯内存，不写学生 IndexedDB。素材在 `public/module-2/samples/lesson5-comparisons/`：清单、提示词、制作记录、9 张 256 缩略图、9 张 768 网页图。技能包里没有另外的原图，所以没有做 `image-originals`，也没有把原图打进 dist。没有覆盖课时 1 的关灯 jpg。
  - 灯《关灯这件事》：优先正式的「转」。教师可以把 A 或 B 放回讲解用四格，也可以试改后保留旧版。岸是视线，信是投信。学生第 1—3 关有折叠的「看一组示例」，收着时不请求图片，打开后才加载，不预填答案。
  - 命令（在 `classquest/` 目录）：
    - `python3 build_Plan/module-2/build-classquest-module2-lesson5/scripts/check_assets.py`
    - `npx vitest run src/modules/module-2-ai-comic/lessons/lesson-5/lesson5-teacher-sample.regression.test.ts src/modules/module-2-ai-comic/lessons/lesson-5/lesson5-page.regression.test.ts src/modules/module-2-ai-comic/lessons/lesson-4/lesson4-teacher-sample.regression.test.ts`
    - `npx tsc -b --pretty false`
  - 结果：素材脚本 `OK: 3 cases, 9 panels, 18 WebP files, 751,878 bytes`。上述 vitest 3 个文件、21 条测试通过。`tsc -b` 退出码 0。
  - 浏览器：全新 Chrome 用户目录 `/tmp/classquest-lesson5-b3/profile-teacher` 与 `/tmp/classquest-lesson5-b3/profile-student`，没有打开当前载着猫图的浏览器，也没有清空那份输入。教师模式第 1 关能看到灯的对照；岸、信要点开才请求对应的图；灯组「用 A 放回四格」后出现讲解四格，「试改后保留旧版」后四格仍用正式的转。学生第 1 关「看一组示例」收着时，页面没有 `lesson5-comparisons` 的图片请求。页面没有请求 `.cursor/` 或 `build_Plan/`。桌面和约 390 宽都看过。
  - 投屏调整（含在已确认的 B3 里）：教师第一次进入课时五仍按关卡默认选案例；进入后前进、回看和跳关都沿用当前案例，直到手动切换。点「重置讲解状态」后重新按默认选。案例只留在本次讲解内存，不写学生 IndexedDB。教师投屏隐藏「请先从第 1 关开始」这类补做提示；第 5 关已经放回教学四格时，标题下直接问连读。学生过关条件和补做提示不变。
  - 截图：
    - `/tmp/classquest-lesson5-b3/teacher-step1-desktop.png`
    - `/tmp/classquest-lesson5-b3/teacher-shore-open-desktop.png`
    - `/tmp/classquest-lesson5-b3/teacher-lamp-place-a-desktop.png`
    - `/tmp/classquest-lesson5-b3/teacher-lamp-keep-old-desktop.png`
    - `/tmp/classquest-lesson5-b3/teacher-step1-390.png`
    - `/tmp/classquest-lesson5-b3/student-fold-closed-desktop.png`
    - `/tmp/classquest-lesson5-b3/student-fold-closed-390.png`
- **B4（阶段快照与学习包往返）**：用户已确认。计划文件里的 B4（`m2-l5-b4-snapshot-pack`）已勾成 completed。学生五关和教师三组对照的任务流程没有改。系统初看只用「材料齐全 / 待补充 / 需教师判断」：Check 1、选出的问题和连读说明只要写了字，就是「需教师判断」，不按字数或上传张数打分；两轮都核实且图能打开，实践才是「材料齐全」。离线阶段快照只出现在三处：课时 5 完成弹窗、首页课时 5 已完成后的课卡、教师讲解时课时 5 顶栏。第 1—4 关页面没有下载按钮。快照把图片嵌进 HTML，缺的文字和图写「待补充」。课时 5 的 `entryBaseline` 仍有效时，课时 3、课时 4 的快照用入场时的初版四格来画，不把内存里的初版写回根上的 `selectedVersions`。学习包外层 version 仍是 1，档案 schema 仍是 5，IndexedDB 库名仍是 `classquest-module2-v1`。导入预览增加「课时 5」和「已核实轮次 X/2」。教师演示仍不写学生档案。按钮文案仍是「保存学习包 / 导入学习包」。课时 6 和 `/module/2/comic` 仍锁定。
  - 命令（在 `classquest/` 目录）：
    - `npx vitest run src/modules/module-2-ai-comic/features/global-actions/lesson5-stage-snapshot.regression.test.ts src/modules/module-2-ai-comic/features/global-actions/lesson4-stage-snapshot.regression.test.ts src/modules/module-2-ai-comic/features/global-actions/lesson3-stage-snapshot.regression.test.ts src/modules/module-2-ai-comic/features/learning-package/learning-package.regression.test.ts src/modules/module-2-ai-comic/lessons/lesson-5/lesson5-page.regression.test.ts src/modules/module-2-ai-comic/lessons/lesson-4/lesson4-page.regression.test.ts src/modules/module-2-ai-comic/lessons/lesson-3/lesson3-page.regression.test.ts`
    - `npx tsc -b --pretty false`
  - 结果：7 个测试文件、74 条测试通过。`tsc -b` 退出码 0。往返用的是真实打包器 `prepareModule2LearningPackage`，没有手写 `.cqpack`。
  - 浏览器：全新 Chrome 用户目录 `/tmp/classquest-lesson5-b4/profile`，复用已有的 `http://127.0.0.1:5173/`，没有打开当前载着猫图的浏览器，也没有清空那份输入，没有停 5173。页面没有请求 `.cursor/` 或 `build_Plan/`。导入预览能看到课时 5「已完成」和已核实轮次「2/2」。完成弹窗和首页课时 5 课卡都能下载同一份学生快照。教师顶栏下载的是「教学演示」，缺的材料标「待补充」。清空这台验收浏览器里的模块二档案后再导入，打开课时 5 仍落到 `/module/2/lesson/5/step/5`。离线 HTML 用 `file://` 打开，能看到选出的问题、这一轮怎么改、比较后选了哪一版，以及放回四格前后的图。桌面和约 390 宽都看过完成弹窗和首页课卡。换图之后再打开课时 4 的 Check 1 页面这一步没有在浏览器里点；这一条由 `lesson5-stage-snapshot.regression.test.ts` 锁住：课时 4 快照仍是初版图和原来的提示词，根上的 `selectedVersions` 没有被写回。
  - 截图：
    - `/tmp/classquest-lesson5-b4/shots/preview-import.png`
    - `/tmp/classquest-lesson5-b4/shots/step5-complete-dialog.png`
    - `/tmp/classquest-lesson5-b4/shots/step5-complete-dialog-390.png`
    - `/tmp/classquest-lesson5-b4/shots/home-card.png`
    - `/tmp/classquest-lesson5-b4/shots/home-card-390.png`
    - `/tmp/classquest-lesson5-b4/shots/teacher-topbar.png`
    - `/tmp/classquest-lesson5-b4/shots/reimport-preview.png`
    - `/tmp/classquest-lesson5-b4/shots/after-reimport-step5.png`
    - `/tmp/classquest-lesson5-b4/shots/offline-snapshot.png`
- **B5（README、FILE-STRUCTURE、门户文案与总验收）**：用户已确认。计划文件里的 B5（`m2-l5-b5-docs-verify`）已勾成 completed。对外口径改为课时 1—5 已开放，课时 6 后续开放。档案写成第 5 版。学习包外层 version 仍是 1，IndexedDB 库名仍是 `classquest-module2-v1`。课时 5 按已落地的五关写：看图找出容易看错的地方、想好这次怎么改、带回新图、比较后选一张、放回四格再读一次。教师演示写成纯内存的灯、岸、信三组对照。阶段快照写在完成弹窗、首页已完成课卡和教师顶栏。学习包导入前能看到课时 5 进度和已核实轮次。课时 6 与 `/module/2/comic` 仍锁定。没有把技能目录写进 `classquest/.cursor/skills/`。学生五关、教师三组对照和阶段快照的任务流程没有改。总验收里只改了两处不改任务流程的 lint：阶段快照测试里一处 `let` 改成 `const`；教师上下文退出讲解时的清状态保留原行为，并加了一行 eslint 例外说明。
  - 命令（在 `classquest/` 目录）：
    - `npm run test:lesson4-review`（即全量 `vitest run`）
    - `npx tsc -b --pretty false`
    - `npx eslint src/modules/module-2-ai-comic`
    - `npm run lint`（package.json 里的 `eslint .`）
    - `npm run build`
  - 结果：全量 vitest 75 个文件、618 条测试通过。`tsc -b` 退出码 0。模块二 eslint 0 个 error、1 条既有 warning（`Lesson5ComparisonCaseDeck.tsx` 的 `sample` 依赖，没有改教师对照流程）。`npm run lint` 失败：28 个 error，分布在模块 3（10）、模块 4（11）、`src/shared/ui`（4）、教师控制台（3），不是这次课时 5 文档改动引入的，没有去改那些模块。`npm run build` 退出码 0。
  - 两条核心路径由测试锁住，浏览器没有点完：
    - 换图后课时 4 Check 1 仍指向初版、只读：`lesson5-page.regression.test.ts`「采用新图只改当前格，第 4 关回看的版本 ID 仍是当时交上的四格」；`lesson5-portfolio.regression.test.ts`「换掉转以后，用初版重算第四课仍然完成」。测到回看版本 ID 仍是入场四格，根上的当前选图已是新图。
    - 课时 3 和课时 4 已有两轮、核实后不重新上传即可连读：`lesson5-page.regression.test.ts`「课时 3 和课时 4 各一轮核实后是 2/2」测到没有 `lesson5-upload`、可以进入第 5 关；`lesson5-portfolio.regression.test.ts`「起格一轮、合格一轮核实后是 2/2」测到对调不加轮、默认不改当前四格。
  - 浏览器：全新 Chrome 用户目录 `/tmp/classquest-lesson5-b5/profile-d`，复用 `http://127.0.0.1:5173/`，没有打开当前载着猫图的浏览器，没有清空那份输入，没有停 5173。页面没有请求 `.cursor/` 或 `build_Plan/`。门户能看到「课时 1—5 已开放，课时 6 后续开放」。模块首页能看到「当前开放课时 1—5。课时 6 还没开放」，课时 6 课卡有锁、没有进入按钮。空档案直接打开第 1 关会停在「还不能进入课时 5」。教师讲解进入后，第 1 关标题是「找出容易看错的地方」，进度是第 1 关到第 5 关，顶栏有「下载当前课阶段快照」，灯、岸、信在页面上。约 1366、760、390 三个宽度看了模块首页和课时 5 第 1 关，文档横向宽度没有超出窗口。`/module/2/lesson/6` 和 `/module/2/comic` 都会回到模块首页。
  - 截图：
    - `/tmp/classquest-lesson5-b5/shots/portal-1366.png`
    - `/tmp/classquest-lesson5-b5/shots/home-1366.png`
    - `/tmp/classquest-lesson5-b5/shots/home-760.png`
    - `/tmp/classquest-lesson5-b5/shots/home-390.png`
    - `/tmp/classquest-lesson5-b5/shots/step1-1366.png`
    - `/tmp/classquest-lesson5-b5/shots/step1-760.png`
    - `/tmp/classquest-lesson5-b5/shots/step1-390.png`

Cursor 计划文件里的 B1、B2、B3、B4、B5 已勾成 completed。B5 用户已确认。技能目录没有移动。没有清空猫图测试输入，没有停 5173。
