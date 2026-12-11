<!--
文件说明：ClassQuest 仓库对外入口说明。
职责：介绍项目定位、可用功能、本地运行、生产构建、部署入口与文档索引。
更新触发：项目定位、功能范围、运行方式、技术栈、部署模型、发布版本或文档入口变化时，需要同步更新本文件。
-->

# ClassQuest — 程序化教学平台

> 面向中学课堂的程序化教学平台。学生按「模块 → 课时 → 关卡」逐步完成学习任务；教师可在指定课时使用独立控制台组织同步课堂。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Tech Stack](https://img.shields.io/badge/stack-React%20%2B%20Vite%20%2B%20TypeScript-61DAFB)](https://vitejs.dev)
[![Release](https://img.shields.io/badge/release-module4--lesson6--v0.7.7-emerald)](https://github.com/Init-Lee/classquest/releases)

## 项目简介

ClassQuest 采用 **平台门户 + 独立课程模块 + 轻量后端** 结构：

```text
Platform Portal → Module → Lesson → Step
```

- **学生端**：浏览器访问平台首页，选择课程模块，按课时与关卡学习；支持本地档案、继续学习包与阶段快照。
- **教师端**：模块 4 课时 5/课时 6 提供独立 [教师控制台](src/teacher-console/README.md)（`/teacher/*`），用于组织试答、统计反馈与 V3 发布审核。
- **后端**：FastAPI + SQLite，主要服务模块 4 的题卡提交、互审、Live Lesson Session 与统计（详见 [backend/README.md](backend/README.md)）。

## 功能概览

### 模块 1 · 未来来信

七年级 AI 讲故事项目，固定包含六个课时。阶段 4 已开放课时 1（主题）、课时 2（风格与人物）、课时 3（起：写一个吸引人的开头）、课时 4（承：写出事情的发展）、课时 5（转：写出故事的关键变化）和课时 6（合：让故事有一个恰当的结尾）。六课完成后可从首页进入 `/module/1/story` 阅读「我的小说」（由各课确认稿派生，不是第七课）。可读小说页可下载 TXT、Markdown、HTML 整篇作品；未完成课时 6 时首页不显示「我的小说」按钮。阶段 5 已收口，可打包 OSS。使用独立本地档案、version 1 继续学习包、口令教师讲解模式，并在完成对应课时后从首页课时卡下载阶段快照交作业。详见 [模块 1 README](src/modules/module-1-ai-story/README.md)。

### 模块 2 · AI 四格漫画（建设中）

七年级图像生成项目，固定六课时：学生把模块 1 完成的小说改编成四格漫画，图片在外部 AI 工具中生成，平台负责规划画面、记录提示词与版本、比较修改。当前已有小说导入解析与学习包，课时 1—5 已开放，课时 6 后续开放。课时 3 为「画出起和承」四关：明确两格叙事任务／画出第 1 格起／画出第 2 格承／检查前后衔接。课时 4 为「画出转和合」四关：明确转合任务／画出第 3 格转／画出第 4 格合／四格连读 Check 1。课时 5 为「让漫画更清楚」五关：看图找出容易看错的地方／想好这次怎么改／带回新图／比较后选一张／放回四格再读一次。教师演示是纯内存的灯、岸、信三组对照，不写学生档案。完成课时 1、2、3、4 或 5 后可下载阶段快照交作业；课时 5 的入口在完成弹窗、首页已完成课卡和教师顶栏。阶段快照不能恢复进度，继续学习请用保存/导入学习包。导入前能看到课时 5 进度和已核实轮次。快照里的系统初看只标「材料齐全」「待补充」或「需教师判断」，不是成绩；教师记录（√ / ×）留空，由老师手写。档案 schema 已到第 5 版，导入 v1/v2/v3/v4 学习包会逐级迁到第 5 版；高于第 5 版拒绝且不覆盖当前档案。数据库名仍是 `classquest-module2-v1`，`.cqpack` 外层 version 仍是 1。教师样例在 `public/module-2/samples/guan-deng/`、`guan-deng-lesson3/`、`guan-deng-lesson4/`、`lesson5-comparisons/`；课时 4 的转、台阶太亮、合是本目录 jpg，角色、起、承引用课时 3 的 jpg。课时 5 对照是 WebP，不进学生资产。母版在 `image-originals/module-2/`，不进 dist。门户已可进入课时 1—5，课时 6 与 `/module/2/comic` 仍未开放。模块仍在建设中。详见 [模块 2 README](src/modules/module-2-ai-comic/README.md)。

### 模块 3 · AI 科学传播站

已完成 6 个课时、24 个关卡。本地优先的学习进度、继续学习包、阶段快照与教师演示模式。详见 [模块 3 README](src/modules/module-3-ai-science-station/README.md)。

### 模块 4 · AI 信息辨识员

七年级收束模块，围绕新闻与图片中的 AI 痕迹判断，完成题卡创作、互审、试答与修订。

| 课时 | 主题 | 状态 |
|------|------|------|
| 1 | 框架发布与样例拆解 | 已开放 |
| 2 | 素材搜集与合规初筛 | 已开放 |
| 3 | 题目卡 V1 制作与解析填写 | 已开放 |
| 4 | 题目卡互审与 V2 入库准备 | 已开放（可联调后端互审） |
| 5 | 网页试答与反馈优化 | 已开放（学生四步流程 + 教师控制台） |
| 6 | 发布确认、公共挑战与可信复盘 | 已开放（教师端发布审核与统计增强、学生三步流、匿名访客公共挑战已接入） |

**课时 5 学生流程（简要）**

1. 提交 V2 题卡到班级题池，连接课堂会话  
2. 等待试答 → 匿名作答、揭示与快评  
3. 查看本人题卡统计报告  
4. 完成 V3 修订，生成本地完成摘要与 HTML 快照（异步个人任务，不依赖教师「开放修订」）

**课时 5 教师流程（简要）**

登录教师控制台 → 创建会话 → 锁定题池 → 开放/锁定试答 → 计算并开放统计反馈（同步课堂收口）→ 可只读查看学生修订计划。

**课时 6 教师流程（简要）**

登录教师控制台 → 在班级卡片进入课时 6 发布审核 → 查看公共题库概览与待确认数 → 预览学生 V3 题卡、课时 5 统计与修订说明 → 单张或勾选后批量确认可发布 → 查看基础运行统计、Top N 简表、全量逐题统计、课上/访客对比与中性质量信号。

**课时 6 访客公共挑战（简要）**

从 `/m4/challenge?context=public_showcase` 进入，无需登录或学生档案即可完成 6 题公共挑战；模块 4 首页会在无档案状态提示它适合已完成课时五或有同等基础的学生，有进度学生需完成课时五后才在当前进度行动区看到入口。答题前不展示答案、解析、来源或作者，答题后只展示正解、解析和来源摘要。

**课时 6 学生端（简要）**

完成课时 5 后从 `/module/4/lesson/6/step/1` 进入，查看本人 V3 发布状态，完成课时内 `lesson6_class` 公共 6 题挑战，再填写可信复盘并生成 `lesson6-stage-v1` 本地快照；快照不包含 runId、答案、得分、排名、匿名 session 或完整题卡 JSON。

**老师上线使用**请优先阅读：[模块 4 课时 5 教师使用说明](docs/TEACHER-GUIDE-MODULE4-LESSON5.md)、[模块 4 课时 6 教师使用说明](docs/TEACHER-GUIDE-MODULE4-LESSON6.md)

模块细节见 [模块 4 README](src/modules/module-4-ai-info-detective/README.md)。

## 快速开始

**环境要求**：Node.js ≥ 18。

### 仅前端（本地演示 / fixture 模式）

```bash
npm install
npm run dev
```

浏览器打开 `http://localhost:5173`。首页可进入各课程模块；教师控制台入口为 `/teacher/login`。

### 前端 + 后端联调（模块 4）

1. **后端**（在 `backend/` 目录，详见 [backend/README.md](backend/README.md)）：

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env   # 按需填写，勿提交真实密钥

export CLASSQUEST_DATABASE_PATH=runtime/db/classquest.sqlite
export PYTHONPATH=.

python scripts/init_db.py
python scripts/seed_module4_accounts.py   # 课时 5 账号
python scripts/seed_module4_lesson6_dev_demo.py --reset   # 可选：课时 6 教师端与公共挑战 2班演示数据，仅本地联调
uvicorn app.main:app --reload
```

2. **前端**：复制并配置环境变量（参考 [.env.production.example](.env.production.example) 中的 `VITE_*` 键名，本地可写入 `.env.local`）：

| 场景 | 关键变量 |
|------|----------|
| 课时 4 互审 | `VITE_MODULE4_LESSON4_PEER_REVIEW_MODE=http` |
| 课时 5 学生端 | `VITE_MODULE4_LESSON5_MODE=http` |
| 课时 6 发布状态/公共挑战/教师发布审核 | `VITE_MODULE4_LESSON6_MODE=http` |
| 教师控制台全量联调 | `VITE_TEACHER_CONSOLE_MODE=http` |
| API 地址 | `VITE_API_BASE_URL=http://127.0.0.1:8000` |

各模块/课时的完整联调说明见对应目录下的 `README.md`，不要在本文件重复 API 清单。

## 生产构建与部署

```text
前端：Vite build → OSS 静态托管
后端：轻量服务器 → Nginx → FastAPI → SQLite / 本地运行时文件
```

**OSS 直连后端（推荐）** — 先配置 `.env.production`（从 [.env.production.example](.env.production.example) 复制），再执行防呆构建：

```bash
npm run build:oss
```

将生成的 `dist/` 上传 OSS。服务器端 `backend/.env` 需配置 `CORS_ALLOWED_ORIGINS` 允许 OSS 域名。

| 文档 | 用途 |
|------|------|
| [docs/DEPLOYMENT-V1_5.md](docs/DEPLOYMENT-V1_5.md) | V1.5 部署模型总览 |
| [backend/OPS-PRODUCTION-UPDATE.md](backend/OPS-PRODUCTION-UPDATE.md) | 生产环境后端更新步骤 |
| [docs/TEACHER-GUIDE-MODULE4-LESSON5.md](docs/TEACHER-GUIDE-MODULE4-LESSON5.md) | 课时 5 教师上课说明 |
| [docs/TEACHER-GUIDE-MODULE4-LESSON6.md](docs/TEACHER-GUIDE-MODULE4-LESSON6.md) | 课时 6 教师上课说明 |

## 技术栈

- **前端**：React、TypeScript、Vite、React Router v6、Tailwind CSS
- **本地数据**：浏览器存储 + 继续学习包导出/导入（模块 1 / 3 / 4）
- **后端**：FastAPI、SQLite、本地文件存储；生产经 Nginx + HTTPS 对外
- **测试**：Vitest 回归测试（`src/**/*.regression.test.ts`，`npm run test:lesson4-review` 全量运行）；模块 2 本机数据库测试使用开发依赖 `fake-indexeddb` 模拟 IndexedDB

## 仓库结构（摘要）

```text
src/
├── platform/              # 平台门户、全局路由、模块注册
├── teacher-console/       # 模块 4 课时 5/课时 6 教师控制台
├── modules/               # 独立课程模块（module-1、module-2 建设中、module-3、module-4）
└── shared/                # 业务无关 UI 与工具

backend/                   # FastAPI 后端
docs/                      # 架构、部署、教师指南
```

完整边界与依赖规则见 [FILE-STRUCTURE.md](FILE-STRUCTURE.md)。

## 版本与分支

| 标签 | 说明 |
|------|------|
| `module4-lesson6-v0.7.7` | 模块 4 课时 6 文档与发布口径收口 |
| `module4-lesson6-v0.7.6` | 模块 4 课时 6 发布审核、公共挑战与统计 |
| `module4-lesson5-v0.7.5` | 模块 4 课时 5 Live Lesson Session 联调闭环 |
| `module4-lesson4-v0.7.4` | 模块 4 课时 4 补丁 |
| `v0.7.2` | 模块 4 课时 2 |
| `v0.6.0` | 模块 3 六课时完成（单应用形态） |

模块 4 按课时独立分支推进；学生学习包内的 `appVersion` 表示数据包格式口径，与上述发布标签独立维护。

模块 1 当前在 `module-1-lesson-2-dev` 推进阶段 2，数据包 `appVersion` 为 `0.1.0`，与产品发布版本独立。

## 文档入口

- [FILE-STRUCTURE.md](FILE-STRUCTURE.md) — 仓库结构真相源
- [docs/DOCS-INDEX.md](docs/DOCS-INDEX.md) — 架构与开发文档索引
- [docs/TEACHER-GUIDE-MODULE4-LESSON5.md](docs/TEACHER-GUIDE-MODULE4-LESSON5.md) — **课时 5 教师上课说明**
- [docs/TEACHER-GUIDE-MODULE4-LESSON6.md](docs/TEACHER-GUIDE-MODULE4-LESSON6.md) — **课时 6 教师上课说明**
- [docs/CURSOR-START-HERE.md](docs/CURSOR-START-HERE.md) — 开发前阅读入口
- [docs/ARCHITECTURE-V1_5.md](docs/ARCHITECTURE-V1_5.md) — V1.5 总体架构

## 开源许可

[MIT License](LICENSE) © 2026 ClassQuest Contributors
