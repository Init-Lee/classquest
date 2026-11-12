# 当前仓库与接线

2026-11-12读取 Init-Lee/classquest 的module-2-dev，HEAD为9b89e41661586097a670966a1a49d94a685f4689（2026-11-09）。
本包依据源码读取与前次教师流程观察，不包含本课网页实现。实际工作树如有更新，以行为适配，不能回退。
仓库：https://github.com/Init-Lee/classquest/tree/module-2-dev

## 已有与新增

| 已有 | 本课增量 |
|---|---|
| 课时1、2四关已开放，均有阶段快照 | 仅开放课时3，更新续学与快照入口 |
| portfolio v2、白名单校验、v1迁移 | v3与lesson3、图像新来源 |
| 单一保存协调器，文字/图片/导入/重置 | 分辨课时3capture和图片版本；保留原并发保护 |
| 完整图片准备、SHA、事务提交、教师内存图 | 两个漫画slot与逐图实际prompt核对 |
| .cqpack v1容器、Worker、一致快照 | 新字段和全部图往返，预览课时3 |
| 课时2教师样例借用故事图作参考图 | 本课独立载入真正简背景角色图和成图，勿改学生档案 |

FILE-STRUCTURE局部标题、计划段还写课时2未开放/未做快照，与实际文件矛盾；不能据此回退已实现功能。

## 源码入口（相对src/modules/module-2-ai-comic）

- domains/portfolio/types.ts、validate.ts、migrate.ts：版本与白名单。
- domains/portfolio/lesson2-selectors.ts、lesson2-update.ts：读共同设定，不复制第二套前课门禁。新增lesson3-selectors/update及针对性测试。
- domains/portfolio/image-submit.ts、image-versions.ts：现有capture强制lesson2Context、工厂写lesson2-upload，必须扩展判别来源。
- app/providers/Module2Provider.tsx、module2-save-coordinator.ts、module2-teacher-mode.ts：现有单一队列、teacher assets、commitWhenSaved。
- infra/persistence/repositories/portfolio.repository.ts、asset.repository.ts、asset-record.ts：沿用原子事务。
- features/assets/asset-service.ts、upload-reference-image.ts：沿用准备与提交服务，可提取中性命名但保留课时2调用。
- features/learning-package/package-contract.ts、package-read.ts、prepare-learning-package.ts、pack.worker.ts：读写新字段、预览及回算。
- features/global-actions/lesson2-stage-snapshot.ts、lesson2-system-preview.ts：复用表现与安全规则，新增lesson3对应入口。
- lessons/lesson-2/components：复用可合适的原作、参考图与色卡显示；不把课时2编辑字段带入本课。
- 新增lessons/lesson-3/{config,copy,guards,routes,prompt-draft,teacher-sample}及四关组件。
- app/lesson-registry.ts、module2-top-progress-state、pages/Module2HomePage.tsx、pages/module2-home-continue.ts、模块routes.tsx。
- public/module-2/samples/guan-deng-lesson3/：本包素材新目录，不覆盖课时1guan-deng素材。

遵守FILE-STRUCTURE依赖方向，domains不能依赖IO；不导入模块一业务或读模块一数据库。
首页：课时2完成后“开始课时3”；进行中续最近可访问关；本课完成“查看课时3”进入第4关。
教师仍走现有口令和内存模式，不用URL参数绕开；课时4—6仍不可进入。

## 前次教师流程发现

课时2示例曾把“拿手机／拉窗帘”等动作当稳定特征，并借用故事图代角色参考图。本课教师样例用明确的改编外观和真正角色参考图，不把这些示范瑕疵延续。
现有上传会捕获promptDraft，但不能证明它与外部实际使用一致。本课新增逐图核对，不假装过去记录已核实。
旧规则若写“课时3—6不开放”，其阶段状态被本轮课时3授权替代；保留其他通用约束，别删除整个.cursor。

## 仓库检查命令

读取现有package.json。当前可用：
- npm run build
- npx vitest run src/modules/module-2-ai-comic
- npm run lint（若有基线问题，分清本次新增与既有，不隐瞒失败）

本包只做素材/规范验证；上述应用检查由实现后执行，不写成已通过。
