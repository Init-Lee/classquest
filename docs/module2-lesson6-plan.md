# 模块二课时 6 · 完成我的漫画

2026-12-18　[线上入口](https://tool.xnwyedu.com/module/2) · [发布提交 af7cc8c](https://github.com/Init-Lee/classquest/commit/af7cc8c799f57139215786caeb6d60d27bba6145) · [OSS 发布记录](https://github.com/Init-Lee/classquest/actions/runs/50226205973)

课时 6 基于课时 5 的 `eaf6fa2`。本次从 `codex/m2-lesson6` 手动发布，线上验证后快进合入 `module-2-dev`。发布流程见 [deploy-oss.yml](../.github/workflows/deploy-oss.yml)。推送开发分支不会重新发布 OSS。

## 学生与教师入口

1. 确认课时 4 四格初版且四图可读后，可在模块首页进入课时 6。课时 5 未完成时保留续学按钮，完成第六课也只计 5/6。
2. 看示范 → 排版配字 → 试读与改稿 → 确认定稿。双人对话第二句可选，填写时需同时提供说话人和台词。文字变动后，按提示重新试读当前版本。
3. 定稿后通过「我的漫画」打开 `/module/2/comic`。JPG 和 HTML 的文件名及内容包含学生姓名和四位班学号。作业交离线 HTML，末尾三个评价目标的教师记录留空。展示使用 JPG，恢复进度使用学习包。
4. 在教师讲解模式从课卡或课时导航进入第 1 关，可切到投影演示并返回，逐关操作。教师示例导出不带学生身份。退出后核对学生原档及选图。

## 复测办法与结果

在仓库根目录执行以下命令。构建输出包含整个门户和各模块。

```sh
npm run dev
```

```sh
./node_modules/.bin/vitest run src/modules/module-2-ai-comic
npm run test:lesson4-review
./node_modules/.bin/tsc -b --pretty false
npm run build
```

- 发布时模块二 573 项、全仓 840 项通过，类型检查和整站构建通过。全仓 lint 有开发前已存在的 28 个错误和 2 条警告。
- 正式站点用虚构档案检查入口与越级拦截、学生定稿和下载、教师演示隔离、第五课待补、窄屏恢复。五组通过。抽查的 81 条请求路径对应 74 个不同构建文件，摘要一致。模拟 390 × 844 视口导入后重下的 JPG 与桌面版逐字节相同。
- 使用相同构建，在禁网浏览器离线抽测 5 份不同学生的旧包。v4 三份、v5 两份。原包与另存后重导均通过，22 份图片内容一致。两份已完成第三课的记录另用临时副本模拟首次进入第四课，均可从完成窗口进入，确认后刷新可继续第 2 关。未写回作业或成绩。
- 档案按 v1–v5 逐级校验迁移到 v6。学习包外层仍为 v1。换设备前保留原包，勿将真实学习包、学生截图或名单加入仓库。实机投影、同伴试读和展示墙权限仍需校内验收。

## 发布时已知问题

旧档可能出现第三课显示完成，第四课却提示图片暂时无法读取。可用虚构档案复现。保留同一学生的一份历史小说，将选用的角色参考图、“起”或“承”其中一张关联旧版，保持文件和图片可读。第三课能确认选图，第四课按当前小说编号重新检查时被拦。仅保留未选用的旧图不会触发。

开发前基线和本次上线构建均可复现。上述 5 份抽测原包没有触发条件。不要批量改写图片的来源编号。后续修复应区分旧版归属与文件缺失，保留原记录，单独验证学生身份、缺图和换设备恢复。

相关实现见[模块说明](../src/modules/module-2-ai-comic/README.md)、[课时 4 选图条件](../src/modules/module-2-ai-comic/domains/portfolio/lesson4-selectors.ts)、[课时 6 页面](../src/modules/module-2-ai-comic/lessons/lesson-6/)和[学习包](../src/modules/module-2-ai-comic/features/learning-package/)。
