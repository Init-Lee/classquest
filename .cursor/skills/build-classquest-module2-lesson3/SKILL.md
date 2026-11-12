---
name: build-classquest-module2-lesson3
description: 在现有 ClassQuest 中实现七年级模块二课时3“画出起和承”。用于 Cursor 开发本课四关、实际提示词与图片版本、教师演示和对比素材、保存恢复及阶段快照。沿用已完成的课时1和2；本轮不开发课时4—6，不自动部署。
---

# ClassQuest 模块二·课时3

将学生已确认的小说分镜和共同设定接成“起”“承”两格。图片必须在真实页面可用，不能只留下文件夹或占位图。

## 工作顺序

1. 读取仓库 AGENTS.md、模块 FILE-STRUCTURE 和未提交修改。
2. 读取 [教学契约](references/teaching-contract.md) 和 [四关页面](references/lesson3-flow.md)。
3. 读取 [仓库接线](references/repo-map.md)、[数据与状态](references/data-and-state.md)、[提示词与保存](references/prompt-and-save.md)，适配最新代码，不回退交接基线。
4. 读取 [教师素材](references/teacher-assets.md) 和 assets/teacher-demo 中 sample-manifest.json、teacher-demo.json。PNG已随包提供。
5. 运行 `python3 .cursor/skills/build-classquest-module2-lesson3/scripts/validate_assets.py`，先解决缺图。
6. 按数据迁移→保存通路→四关→教师样例→快照路由→验收推进。

## 必须交付

- 四关：明确两格叙事任务／完善画面描述／生成并选图／检查前后衔接。40分钟，5+8+20+7。
- 沿用前课原作、分镜、参考图、共同设定。每格一个描述框，不拆十几个必填框。
- 外部工具生成。本站不接模型API，只整理提示词、上传、保存版本、选图、对照。
- 每张新图上传时单独核对实际提示词与实际参考图，不能把当前草稿默认为历史事实。
- selectedVersions为唯一选图指针。上传、选定、确认、持久保存分别处理。草稿修改不改旧版本。
- 图片接入现有单一保存协调器，不另写IndexedDB。
- 教师四关可展示6张核心图、4组对照和讲解；演示在内存，不进入学生资产、学习包或成绩。
- 开放课时3，保留课时1和2，课时4—6仍待开发。同步首页、续学、进度和导入预览。
- 完成后下载离线阶段HTML；恢复用“保存学习包”“导入学习包”。系统初看不评分，教师记录为空。

## 教学事实

正式“起”是夜间卧室；正式“承”是第二天下午楼门口。夜景“承”只作时间误置反例。
“林禾”、初中生及外观是教学改编补充，不是原文明写。
区分制作提示词、课堂示范模板和学生实际提示词，不伪造学生生成或真实试错历史。

## 验收

按 [验收场景](references/acceptance.md) 验证，特别检查教师四关有图、断网快照有图、旧包无损及上传切换不串图。
报告实际运行检查与未验证事项。素材检查不代表网页完成或课堂试用通过。不要自动部署。
