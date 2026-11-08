# 仓库基线

2026-10-27核对：[Init-Lee/classquest](https://github.com/Init-Lee/classquest)，`module-2-dev`，提交`8484afc65caadde36c5300067f9e48e2b4b66f09`。
依据为源码读取，没有运行该仓库UI或测试；本交接包检查不等于产品验证。

| 范围 | 当前实现 | 本课增量 |
|---|---|---|
| 课时1 | 小说导入、样例、四句画面、视觉词与理由 | 保留回归，完成弹窗衔接课时2 |
| 数据 | v1、白名单运行时重建、课时1真实门禁 | v2与v1迁移、独立lesson2 |
| 保存 | Provider、SaveCoordinator、单一PortfolioRepository | 图片接入同一队列与代次控制 |
| 图片 | 魔数/尺寸校验、压图、SHA去重、原子写入、缩略图重建 | 学生上传、选图、恢复展示 |
| 学习包 | `.cqpack`、fflate Worker、一致快照、原子替换 | 新字段与全部图片版本往返 |
| 快照 | 课时1HTML、系统初看、空白教师记录 | 本课HTML含选图离线预览 |
| 教师模式 | 内存档案，无学生库写入 | 增加内存图片仓库 |
| 路由 | 仅课时1开放 | 只新增课时2 |

## 重点入口

以下相对`src/modules/module-2-ai-comic/`：

- `domains/portfolio/{types,validate,lesson1-update,image-versions}.ts`
- `app/providers/{Module2Provider,module2-save-coordinator,module2-teacher-mode}.ts(x)`
- `infra/persistence/repositories/{portfolio.repository,asset.repository,asset-record}.ts`
- `features/assets/{asset-service,image-sniff,image-plan,image-canvas}.ts`
- `features/learning-package/{package-contract,package-read,prepare-learning-package}.ts`及Worker
- `features/global-actions/lesson1-stage-snapshot.ts`、`lesson1-system-preview.ts`
- 注册表、首页、`pages/module2-home-continue.ts`、模块路由
- 课时1 `Step4VisualDirection.tsx`、`Lesson1CompletePanel.tsx`

## 已发现的接线风险

1. `validate.ts`显式重建对象，只给类型加字段会在校验后丢失课时2。
2. 课时1视觉setter清空`confirmedAt`；课时2不能复用。
3. Provider没有图片提交方法；开发页使用独立夹具档案的调用方式不能照搬。
4. 协调器仅save / replace / clear；图片服务直写仓库会与文字保存竞争。revision递增不能防止旧内容覆盖新内容。
5. 教师memoryPersistence只返回revision，不保存图片；不能因此调用学生默认仓库。
6. 首页续学、导入预览、hydrate和注册表只知道课时1。
7. EXIF旋转JPEG的文件头尺寸可能不同于显示尺寸，须验证原图打包恢复；不能通过删除尺寸校验解决。

数据库仍为`classquest-module2-v1`，portfolios / assets / settings / thumbnailCache四store；名字不等于档案版本。不改store就无须因JSON升级新建数据库。

遵守模块FILE-STRUCTURE依赖方向；领域层不依赖仓库/界面；页面不直接访问IndexedDB。不得导入模块一业务或读其数据库。

教师样例在`public/module-2/samples/guan-deng/`，不进入学生资产或学习包。复用既有样例，本轮不重复生成整套图片。

根文档有模块一历史状态，不能据此回退代码。注释提及`build_Plan/module-2`，但基线树没有该目录。

## 基线漂移

实际工作树可能更新。比较行为，不强求提交相同；复用已实现功能，不回退。若与本轮教学要求冲突，报告具体冲突，不为匹配旧文件名推倒架构。
