<!--
文件说明：模块 2 目录结构真相源。
职责：记录模块内分层、文件职责、依赖方向、阶段边界和新增课时/关卡的步骤。
更新触发：模块 2 新增目录、移动文件、调整分层、依赖方向、阶段边界或新增功能步骤时，需要同步更新本文件。
-->

# FILE-STRUCTURE — Module 2

## 当前结构（课时 1–6 与本机作品页）

```text
module-2-ai-comic/
├── app/
│   ├── layout/
│   │   ├── Module2Shell.tsx                 # 模块外壳：Provider、顶栏、保存状态、教师横幅、学习包按钮位、Outlet
│   │   ├── Module2SaveStatus.tsx            # 唯一的保存状态组件：正在保存…／已保存到本机／保存失败（可重试）
│   │   ├── Module2TopProgress.tsx           # 顶部六课时进度
│   │   └── module2-top-progress-state.ts    # 顶部进度纯函数状态
│   ├── providers/
│   │   ├── Module2Provider.tsx              # 学生档案、保存状态、图片上传、第六课核图与导航、讲解模式
│   │   ├── module2-save-coordinator.ts      # 唯一保存协调器：文字、课时 2/3/4/5 图片分发提交、导入、重置同一队列；教师会话可暂存内存图
│   │   ├── module2-save-coordinator.regression.test.ts
│   │   ├── module2-image-save.regression.test.ts # 课时 2 A11–A17：文字不丢、旧任务失效、教师隔离、缩略图可重建
│   │   ├── module2-lesson3-image-save.regression.test.ts # 课时 3 A05–A10/A16/A23：逐图提示词核对、附图如实记录、并发改字切页签不串格、教师隔离与课时 2 回归
│   │   └── module2-teacher-mode.ts          # 教师模式内存档案、内存图片和缩略图；退出释放；导入／重置不写学生库
│   └── lesson-registry.ts                   # 六课时开放、真实完成与访问判定，课时 6 读取已核图的导航结果
├── constants/
│   ├── class-options.ts                     # 班级／座号选项（与模块一口径一致，独立维护）
│   ├── class-options.regression.test.ts
│   ├── resource-limits.ts                   # RESOURCE_LIMITS 与 IMAGE_PRESETS（初始值，待机房验证）
│   └── teacher-passphrase.ts                # 模块内独立课堂口令校验
├── domains/portfolio/
│   ├── types.ts                             # 保留 v1–v5 输入形状，v6 定义第六课文字、试读与定稿快照
│   ├── validate.ts                          # v1–v6 分版校验，检查来源与四图快照，拒绝未来版本
│   ├── validate.regression.test.ts
│   ├── migrate.ts                           # v1 → v2 → v3 → v4 → v5 → v6，旧档添加 lesson6: null
│   ├── lesson1-update.ts                    # 课时 1 修改语义、失效规则与四关门禁
│   ├── lesson1-update.regression.test.ts
│   ├── lesson2-selectors.ts                 # 课时 2 快照比较与 G1—G4，不相信 completed
│   ├── lesson2-update.ts                    # 课时 2 只初始化一次、变更失效、复核和读回重算（同步重算课时 3、课时 4 派生缓存）
│   ├── lesson2-update.regression.test.ts    # A01—A10：迁移、独立视觉方向、门禁与往返
│   ├── lesson3-selectors.ts                 # 课时 3 前课承接、G1—G4 纯函数门禁（含按格多版本选择依据必选判定）、旧图提示词核对判定与差异计算
│   ├── lesson3-update.ts                    # 课时 3 初始化一次、失效矩阵、选图复核、按格多版本选择依据实时更新与旧图提示词补核对
│   ├── lesson3-update.regression.test.ts    # 课时 3 v3 迁移、门禁、失效矩阵、旧图补核对与学习包往返回归
│   ├── lesson4-selectors.ts                 # 课时 4 纯读取：转/合参考来源、轮次差异、Check 1 与 G1—G4；不写档案
│   ├── lesson4-source-review.ts             # 首次进入时识别本人的旧版选图，确认后按当前小说初始化
│   ├── lesson4-update.ts                    # 课时 4 只初始化一次；分镜、共同设定和角色参考图只写本课副本；选图与 Check 1 落盘
│   ├── __tests__/lesson4-portfolio.regression.test.ts # 课时 4 schema v4 迁移、门禁与高于 v4 拒绝
│   ├── __tests__/lesson4-source-review.regression.test.ts # 旧版选图确认、身份、图片和状态变化
│   ├── lesson5-selectors.ts                 # 课时 5 入场、计轮、五关解锁与完成重算；不写档案
│   ├── lesson5-update.ts                    # 课时 5 入场基线、草稿、历史回认、选版与连读确认
│   ├── lesson5-projection.ts                # 课时 4 Check 1 的内存只读投影；不写回 selectedVersions
│   ├── __tests__/lesson5-portfolio.regression.test.ts # 第 5 版迁移、两轮直通与换图后 Check 1 仍指向初版
│   ├── lesson6-composition.ts               # 档案署名、版本归属、四图引用和可见内容比较
│   ├── lesson6-dialogue.ts                  # 对话角色、自动冒号、发言行与完整性检查
│   ├── __tests__/lesson6-dialogue.regression.test.ts
│   ├── lesson6-selectors.ts                 # 初版、当前选图和前课有效性判断
│   ├── lesson6-navigation.ts                # 任务清单、试读及定稿有效性、续学与直达限制
│   ├── lesson6-update.ts                    # 开始本人排版、编辑、试读确认和定稿
│   ├── __tests__/lesson6-update.regression.test.ts
│   ├── __tests__/lesson6-fixtures.ts        # 虚构前课学生档案
│   ├── __tests__/lesson6-entry.regression.test.ts
│   ├── __tests__/lesson6-portfolio.regression.test.ts
│   ├── __tests__/lesson6-selectors.regression.test.ts
│   ├── image-versions.ts                    # 档案内图片版本与资产清单追加；课时 2、课时 3、课时 4 与课时 5 上传上下文冻结与版本工厂
│   └── image-submit.ts                      # 按课时判别的图片上传捕获联合（lesson2-upload / lesson3-upload / lesson4-upload / lesson5-upload）、提交参数与学生四句短句
├── infra/persistence/
│   ├── indexeddb/
│   │   ├── connection.ts                    # 数据库 classquest-module2-v1 与四个 store 的定义、连接
│   │   └── transaction.ts                   # 事务封装：只在 complete 时成功，异常即 abort；错误分类
│   ├── repositories/
│   │   ├── portfolio.repository.ts          # 档案、图片同事务核对活动 ID 与修订号，显式导入、导出快照和清除
│   │   ├── asset.repository.ts              # 资产 blob 与缩略图缓存读写
│   │   └── asset-record.ts                  # 资产记录的读取校验
│   ├── module2-persistence.ts               # 默认仓库实例（共享一个连接）
│   └── persistence.regression.test.ts       # 基于 fake-indexeddb 的仓库测试
├── features/
│   ├── comic-export/
│   │   ├── comic-canvas.ts                 # 公开画布的四格坐标、测字、排版、文件名与 JPG 编码
│   │   ├── comic-canvas.regression.test.ts # 图片比例、断行、溢出、过期导出与尺寸检查
│   │   ├── lesson6-jpeg.ts                  # 提取可见内容、核对字体和 JPG 元数据
│   │   └── lesson6-jpeg.regression.test.ts
│   ├── assets/
│   │   ├── lesson6-asset-check.ts           # 逐格核对哈希和浏览器解码，切换档案或模式时取消旧请求
│   │   ├── lesson6-asset-check.regression.test.ts
│   │   ├── asset-service.ts                 # 事务外准备图片：识别、文件头尺寸、解码显示尺寸、主图／缩略图；不重编码原图
│   │   ├── upload-reference-image.ts        # 课时 2 参考图上传：先准备图片，再把结果交给保存协调器的提交接口
│   │   ├── upload-panel-image.ts            # 课时 3 起承漫画图上传：前置校验冻结槽位／实际提示词／实际附图并登记在途任务，复用 prepareModule2Image 后提交协调器
│   │   ├── upload-lesson4-panel-image.ts    # 课时 4 转合图上传：先决定按原轮次或按当前选图新开一轮，再交给同一保存协调器
│   │   ├── __tests__/upload-lesson4-panel-image.regression.test.ts # 课时 4 上传来源、轮次冻结与 lesson4-upload 回归
│   │   ├── upload-lesson5-panel-image.ts    # 课时 5 四格修改图上传：来源只能是 lesson5-upload，再交给同一保存协调器
│   │   ├── __tests__/upload-lesson5-panel-image.regression.test.ts # 课时 5 上传来源、轮次冻结与 lesson5-upload 回归
│   │   ├── image-sniff.ts                   # 按魔数识别 MIME、读文件头尺寸、JPEG 方向和上限检查
│   │   ├── image-plan.ts                    # 主图／缩略图尺寸与格式规划
│   │   ├── image-canvas.ts                  # 解码（按 EXIF 方向）、透明检测、canvas 输出
│   │   ├── sha256.ts                        # SHA-256（crypto.subtle 优先，纯 JS 兜底）
│   │   ├── serial-queue.ts                  # 串行／限并发执行器
│   │   └── assets.regression.test.ts
│   ├── global-actions/
│   │   ├── Module2GlobalActions.tsx         # 学生顶栏同一行：保存学习包、导入学习包（含课时 1—6、已核实轮次与选图预览）、重置；教师模式不显示也不执行导入或重置
│   │   ├── lesson1-system-preview.ts        # 课时 1 系统初看纯函数：字段与规则检查，返回档位和事实说明；不实现 agent，不写教师记录
│   │   ├── lesson1-stage-snapshot.ts        # 课时 1 阶段快照 HTML、文件名与入口规则；只展示系统初看，教师记录留空，不写学生库
│   │   ├── lesson1-stage-snapshot.regression.test.ts
│   │   ├── Lesson1StageSnapshotButton.tsx   # 课时 1 完成弹窗、课卡、教师课时页共用的下载按钮
│   │   ├── lesson2-system-preview.ts        # 课时 2 系统初看纯函数：三项档位和一句事实；共同项确认后仍是需教师判断；不实现 agent
│   │   ├── lesson2-stage-snapshot.ts        # 课时 2 阶段快照 HTML、离线预览、文件名与入口规则；不写回档案或资产库
│   │   ├── lesson2-stage-snapshot.regression.test.ts
│   │   ├── Lesson2StageSnapshotButton.tsx   # 课时 2 完成弹窗、课卡、教师课时页共用的下载按钮
│   │   ├── lesson3-system-preview.ts        # 课时 3 系统初看纯函数：三项档位和一句事实；衔接说明只要写了字仍是需教师判断；不实现 agent
│   │   ├── lesson3-stage-snapshot.ts        # 课时 3 阶段快照 HTML、三张离线预览、文件名与入口规则；不写回档案或资产库
│   │   ├── lesson3-stage-snapshot.regression.test.ts
│   │   ├── Lesson3StageSnapshotButton.tsx   # 课时 3 完成弹窗、课卡、教师课时页共用的下载按钮
│   │   ├── lesson4-system-preview.ts        # 课时 4 系统初看纯函数：三项档位和一句事实；Check 1 只要写了字仍是需教师判断
│   │   ├── lesson4-stage-snapshot.ts        # 课时 4 阶段快照 HTML、五张离线预览、文件名与入口规则；不能恢复进度，不写回档案或资产库
│   │   ├── lesson4-stage-snapshot.regression.test.ts
│   │   ├── Lesson4StageSnapshotButton.tsx   # 课时 4 完成弹窗、完成后的课卡、教师课时顶栏共用的下载按钮
│   │   ├── lesson5-system-preview.ts        # 课时 5 系统初看纯函数：三项档位；Check 1 和连读只要写了字仍是需教师判断
│   │   ├── lesson5-stage-snapshot.ts        # 课时 5 阶段快照 HTML；图片内嵌，不能恢复进度，不写回档案
│   │   ├── lesson5-stage-snapshot.regression.test.ts
│   │   ├── Lesson5StageSnapshotButton.tsx   # 课时 5 完成弹窗、完成后的课卡、教师课时顶栏共用的下载按钮
│   │   ├── student-file-session.ts          # 保存前后档案版本核对、共用学习包与冲突草稿备份
│   │   ├── lesson6-download.ts              # 从已保存定稿重验四张图片，下载 JPG 或 HTML
│   │   ├── lesson6-download.regression.test.ts
│   │   ├── lesson6-system-preview.ts        # 三项材料核对与事实说明
│   │   ├── lesson6-stage-snapshot.ts        # 第六课学生与教学示例快照，三处教师记录留空
│   │   ├── lesson6-stage-snapshot.regression.test.ts
│   │   ├── lesson6-teacher-export.ts        # 教师示例快照和无署名 JPG，仅使用示范图文
│   │   └── lesson6-teacher-export.regression.test.ts
│   ├── source-import/                       # 小说字符串解析与候选草稿，不覆盖已确认来源
│   │   ├── parse-novel.ts                   # 按文件内容分流；阶段快照与模块一进度文件只给指引
│   │   ├── parse-novel-html.ts              # 新版数据块与旧版 HTML
│   │   ├── parse-novel-markdown.ts          # 旧版 Markdown；边界不明则转人工
│   │   ├── novel-draft.ts                   # 候选草稿、人工粘贴与改稿
│   │   ├── stage-novel.ts                   # 接入课时 1 的保存候选语义
│   │   ├── teaching-sample.ts               # 教学样例题目与四段正文指纹
│   │   └── source-import.regression.test.ts
│   ├── learning-package/                    # .cqpack 打包、校验与下载
│   │   ├── package-contract.ts              # 路径、体积、文件名、导入预览（课时 1—6 状态、课时 5 已核实轮次、参考图与四格选图）；外层 version 仍是 1
│   │   ├── package-zip.ts                   # fflate 打包与限额解压
│   │   ├── package-read.ts                  # 清单、图片与门禁重算
│   │   ├── prepare-learning-package.ts      # 先保存再取快照，自检后才可下载
│   │   ├── pack.worker.ts                   # Vite 模块 Worker
│   │   ├── pack-client.ts                   # 页面侧 Worker 调用
│   │   ├── download-cqpack.ts               # 交给浏览器下载，不声称已写入磁盘
│   │   ├── lesson6-package.regression.test.ts # 新旧包、错版、未确认稿与换机恢复
│   │   └── learning-package.regression.test.ts
│   └── progress-ui/
│       ├── InnerStepProgress.tsx            # 课时内四关进度组件
│       └── inner-step-progress-state.ts     # 四关进度纯函数状态
├── lessons/lesson-1/
│   ├── components/
│   │   ├── identity-form.ts             # 第 1 关身份：文件已有项只读，缺项才补填
│   │   ├── identity-form.regression.test.ts # 文件身份锁、合并与确认口径
│   │   ├── lesson1-chrome.tsx           # 关卡标题（第 1 关可占满内容区）；下一关前等待保存完成
│   │   ├── lesson1-step2-visit.ts       # 本机记下已打开第 2 关，供第 1 关只读；不写入档案
│   │   ├── lesson1-step2-visit.regression.test.ts # 第 2 关本机记号按档案分开
│   │   ├── lesson1-commit.ts            # 确认动作等待本机保存完成
│   │   ├── Lesson1CompletePanel.tsx     # 完成弹窗：三项目标、系统初看说明、保存学习包、阶段快照、进入课时 2；回到首页不改档案
│   │   ├── OriginalWorkPanel.tsx        # 已确认原作；窄屏在下，宽屏在右
│   │   ├── SampleComicBoard.tsx         # 四格整页、单格对照；一次修改图文始终可见（宽屏左图右文，窄屏上图下文）
│   │   ├── SampleResponsibilityCard.tsx # 第 2 关三步短段、已有教学图与折叠 AARON；右侧竖标签滑出，默认收起，开合不落盘
│   │   ├── SampleFigure.tsx             # 单张样例图与放大
│   │   ├── SampleMissingNotice.tsx      # 列出缺少的样例文件
│   │   └── use-guan-deng-sample.ts      # 读取样例清单
│   ├── sample/load-guan-deng-sample.ts  # 以 sample-manifest.json 为唯一清单
│   ├── steps/
│   │   ├── Step1ImportNovel.tsx         # 顶部单页选项卡、四段田字、占满内容区；进第 2 关后全文只读，解锁或重新导入才改。不提供练习入口
│   │   ├── Step2ReadSample.tsx          # 主区顺序：四格、一次修改图文、一条观察；职责解说只在右侧滑出栏
│   │   ├── Step3PickScenes.tsx          # 起承转合四句，每句单行输入
│   │   └── Step4VisualDirection.tsx     # 视觉词分三层（已选、可点、自写）与一句理由；「完成本课」在两组下靠右；点后打开完成弹窗
│   ├── config.ts                            # 四关标题与路径
│   ├── copy.ts                              # 给学生看的固定说明，不含小说正文
│   ├── guards.ts                            # 关卡门禁：调用 lesson1-update 的真实门禁，教师全开
│   └── routes.tsx                           # 四关、最近一关、门禁；旧练习地址回到第 1 关
├── lessons/lesson-2/
│   ├── components/
│   │   ├── lesson2-chrome.tsx           # 关卡标题；进入下一关前等待保存完成
│   │   ├── Lesson2KnowledgePanel.tsx    # 第 1 关「怎样写特征」；默认收起，开合不落盘
│   │   ├── StoryReferencePanel.tsx      # 原作和四句分镜；四个便签一次看一段，只读，左栏不超过一屏
│   │   ├── CharacterTraitsForm.tsx      # 称呼、3—5 行特征、可选配角说明
│   │   ├── PaletteEditor.tsx            # 右列空色卡 3—5 格；复制配色提示词只记课时 2
│   │   ├── PromptDraftEditor.tsx        # 一个可编辑提示词框；只重置。复制在下一步只读展示
│   │   ├── ReferenceVersionList.tsx     # 版本图、版本号、实际尺寸；不展示提示词；讲解示例小字只在教师演示显示；选定步才可改选
│   │   ├── CommonSettingsSummary.tsx    # 第 4 关只读汇总；宽屏成对，四格浅色底，窄屏上下堆，点图放大
│   │   └── Lesson2CompletePanel.tsx     # 完成窗：已保存、三项目标、系统初看说明、阶段快照、保存学习包、进入课时 3、回到首页
│   ├── steps/
│   │   ├── Step1Character.tsx           # 角色外观；仅在小说或四句变化时显示复核条
│   │   ├── Step2Style.tsx               # 左列视觉词和较矮的理由；右列色卡、提示词和下一关
│   │   ├── Step3Reference.tsx           # 四步可回看；第 3 小步一点添加图片；第 4 小步选图，自查收在图旁
│   │   └── Step4Shared.tsx              # 汇总确认靠右；事务成功后才打开完成窗
│   ├── reference-substep.ts             # 第 3 关四小步停留，只记在本次浏览器会话
│   ├── config.ts                            # 四关标题与路径
│   ├── copy.ts                              # 给学生看的固定说明，不含小说正文
│   ├── guards.ts                            # 调用 lesson2-selectors 的真实门禁；教师可浏览
│   ├── prompt-draft.ts                      # 中性提示词模板
│   ├── palette-prompt.ts                    # 第 2 关外部配色提示词；只拼当前档案，不请求模型
│   ├── teacher-sample.ts                    # 读取《关灯这件事》；补讲解用的角色、色卡和提示词；把 comic-panel-02 挂成已选用的讲解参考图
│   ├── lesson2-page.regression.test.ts      # 草稿、门禁、讲解样例；第 3 关按步、第 4 关成对
│   └── routes.tsx                           # 四关、只初始化一次、教师样例；教师讲解可下载当前演示快照
├── lessons/lesson-3/
│   ├── components/
│   │   ├── lesson3-chrome.tsx           # 课时 3 关卡标题头与右下进入下一关按钮（等待协调器落盘后再跳转）
│   │   ├── Lesson3KnowledgePanel.tsx    # 右侧滑出画画锦囊折叠栏（默认收起，Esc 可关，支持按需展开本关 C1—C4 对照启发，开合不落盘）
│   │   ├── Lesson3ZoomableImage.tsx     # 统一 object-contain 等比完整图片与带图注放大灯箱（Esc 关闭并回焦触发按钮）
│   │   ├── Lesson3ComparisonDeck.tsx    # 课时 3 四组课堂对照面板（C1 画面信息、C2 角色一致含参考图、C3 故事推进 4 独立图位不去重、C4 时间线选讲；先问后析 + 单图 404 重试）
│   │   ├── Lesson3UpstreamDiffBanner.tsx # 本课或前课分镜句、共同设定、参考图更新时的变化项复核横幅（引导在本课第 1 关就地确认）
│   │   ├── Lesson3SharedSettingsCard.tsx # 课时 3 四格共同设定摘要（左右并排展示、本课就地微调与留痕、紧凑速览）
│   │   ├── Lesson3PanelWorkshop.tsx     # 第 2 关「起」与第 3 关「承」共用的单格 4 子步骤全流程工作台（含课堂示范模板标识、教师预置图演示上传及 C1/C2/C4 挂载）
│   │   ├── Lesson3VersionList.tsx       # 已存起/承版本卡片画廊、教师样例 generation-log 真实制作记录展示、旧图三选一补核对面板与设定变更复核按钮
│   │   ├── Lesson3TeacherDemoBanner.tsx # 教师讲解模式内存演示横幅（一键载入完整讲解样例、重新载入、清空回空白演示与缺素材重试）
│   │   └── Lesson3CompletePanel.tsx     # 完成弹窗：三项目标、保存状态（区分学生本机与教师内存）、保存学习包、阶段快照插槽、进入课时 4
│   ├── steps/
│   │   ├── Step1NarrativeTask.tsx       # 第 1 关：起承分镜就地微调与留痕 + 常驻展开小说原文 + 角色参考图切换上传与共同设定微调（教师模式挂载 C3 对照）
│   │   ├── Step2OpeningPanel.tsx        # 第 2 关：专注走完第 1 格「起」全流程闭环（描述与提示词 → 外部生成 → 添加核对 → 选定「起」，教师模式挂载 C1 对照）
│   │   ├── Step3DevelopmentPanel.tsx    # 第 3 关：对照已选定的第 1 格「起」，走完第 2 格「承」全流程闭环并选定「承」（教师模式挂载 C2 主讲 + C4 选讲对照）
│   │   └── Step4CheckConnection.tsx     # 第 4 关：左栏纯净「起 + 承」双图并排对看卡 + 右栏三页签文件夹（按格多版本选择依据实时写入 + 前后衔接检查说明 + commitWhenSaved 完成发布）
│   ├── config.ts                            # 课时 3 四关标题、路径、40 分钟分配（5 + 14 + 14 + 7）与单格元数据
│   ├── copy.ts                              # 学生端固定引导文案、第 3 关对照「起」引导语、缺图统一提示、学习目标与锦囊条目
│   ├── guards.ts                            # 调用 lesson3-selectors（按格闭环 G2「起」/ G3「承」+ 资产可读性验证）的路由守卫与缺项诊断
│   ├── lesson3-asset-check.ts               # 页面/服务边界实际核实参考图与起/承版本二进制可读性及 objectURL 预览
│   ├── lesson3-teacher-sample-context.tsx   # 课时 3 教师样例清单缓存、一键内存载入/重置与旁栏惰性加载上下文
│   ├── panel-substep.ts                     # 单格工作台 4 子步骤的 sessionStorage 停留状态（按 portfolioId + slot 隔离，不落盘）与可点击计算
│   ├── prompt-draft.ts                      # 按六段教学顺序组装单格待生成提示词草稿（兼容非人类主角，零硬编码人物/时段/比例）
│   ├── teacher-sample.ts                    # 读取 `guan-deng-lesson3` 静态清单、6 张核心图校验、C1—C4 视图模型、教师内存样例装配与真实预置图上传准备
│   ├── lesson3-page.regression.test.ts      # 课时 3 四关配置、按格闭环门禁、4 子步骤、旧图补核对、复核与视觉交互契约回归测试
│   ├── lesson3-teacher-sample.regression.test.ts # 课时 3 A18—A22：教师样例内存载入、C3 四图位不去重、generation-log 与课堂模板隔离、师生隔离与缺图重试回归测试
│   └── routes.tsx                           # 课时 3 四关路由外壳、首次初始化一次、资产核实等待、教师样例上下文、关卡进度条与教师顶栏阶段快照
├── lessons/lesson-4/                        # 课时 4「画出转和合」：明确转合任务、画第 3 格转、画第 4 格合、四格连读 Check 1
│   ├── components/
│   │   ├── lesson4-chrome.tsx           # 课时 4 关卡标题头与进入下一关按钮（等待协调器落盘后再跳转）
│   │   ├── Lesson4SourceReviewPanel.tsx # 旧版画面逐图核对与保存，正常选图跳过
│   │   ├── Lesson4ComparisonDeck.tsx    # 课时 4 教师四组先问后析对照；只读样例图，不写入学生资产
│   │   ├── Lesson4SharedSettingsCard.tsx # 第 1 关共同设定在本课微调，不回写课时 3
│   │   ├── Lesson4PanelWorkshop.tsx     # 第 2 关「转」与第 3 关「合」共用的单格四子步工作台
│   │   ├── Lesson4VersionList.tsx       # 已存转/合版本、旧图提示词补核对与设定变更复核
│   │   ├── Lesson4TeacherDemoBanner.tsx # 教师讲解模式内存样例横幅：载入、重置与缺素材说明
│   │   └── Lesson4CompletePanel.tsx     # 完成弹窗：三项目标、保存学习包、阶段快照插槽、进入课时 5
│   ├── steps/
│   │   ├── Step1TurnEndingTask.tsx      # 第 1 关：确认转、合任务；分镜短句、角色参考图和共同设定只写本课副本
│   │   ├── Step2TurnPanel.tsx           # 第 2 关：画出并选定第 3 格「转」；参考来源最多角色、起、承
│   │   ├── Step3EndingPanel.tsx         # 第 3 关：画出并选定第 4 格「合」；参考来源再加已选的转
│   │   └── Step4ReadThrough.tsx         # 第 4 关：四格同屏（短句先藏后显）与 Check 1；保存并完成本课
│   ├── config.ts                            # 四关标题、路径与 5 + 14 + 14 + 7 分钟
│   ├── copy.ts                              # 学生端固定引导文案与学习目标
│   ├── guards.ts                            # 调用 lesson4-selectors 的路由守卫
│   ├── lesson4-asset-check.tsx              # 核实角色参考图与四格主图是否可读
│   ├── lesson4-teacher-sample-context.tsx   # 教师样例清单缓存、内存载入与重置
│   ├── panel-substep.ts                     # 单格四子步停留，只记在本次浏览器会话
│   ├── prompt-draft.ts                      # 按教学顺序组装转/合待生成提示词草稿
│   ├── teacher-sample.ts                    # 读取 guan-deng-lesson4 清单：转、台阶太亮、合用本目录 jpg，角色、起、承引用课时 3 jpg
│   ├── lesson4-page.regression.test.ts      # 四关、Check 1、首页续学与第六课前置条件
│   ├── lesson4-teacher-sample.regression.test.ts # 教师内存样例、对照与学生库隔离
│   └── routes.tsx                           # 课时 4 四关路由、首次初始化一次、教师顶栏阶段快照；学生顶栏不放阶段快照
├── lessons/lesson-5/                        # 课时 5「让漫画更清楚」五关：看图找出容易看错的地方、想好这次怎么改、带回新图、比较后选一张、放回四格再读一次
│   ├── components/
│   │   ├── lesson5-chrome.tsx           # 五关标题与底部导航：左上一关，右主按钮；保存落定后再跳转
│   │   ├── Lesson5FourStrip.tsx         # 四格总览；默认遮住分镜文字
│   │   ├── Lesson5ComparisonCaseDeck.tsx # 灯、岸、信三组对照；学生端默认折叠，展开后才请求图片
│   │   ├── Lesson5TeacherDemoBanner.tsx # 教师讲解横幅；案例留在本次内存，不写学生档案
│   │   └── Lesson5CompletePanel.tsx     # 学习包、阶段快照与第六课入口。学生先保存再跳转，教师进入第 1 关
│   ├── steps/
│   │   ├── Step1SelectProblem.tsx       # 第 1 关：看图找出容易看错的地方
│   │   ├── Step2AdjustConditions.tsx    # 第 2 关：想好这次怎么改
│   │   ├── Step3BringImage.tsx          # 第 3 关：带回新图；当前四格先不替换
│   │   ├── Step4CompareVersions.tsx     # 第 4 关：比较后选一张
│   │   └── Step5ReadThrough.tsx         # 第 5 关：放回四格再读一次
│   ├── config.ts                            # 五关标题、路径与四格网格
│   ├── copy.ts                              # 学生端固定按钮和提示
│   ├── guards.ts                            # 五关解锁；满两轮核实后可直达第 5 关
│   ├── lesson5-asset-check.tsx              # 核实入场四格、当前四格和两轮前后图是否可读
│   ├── lesson5-history-flow.ts              # 「我以前改过这一格」一次只展示一对
│   ├── lesson5-teacher-context.tsx          # 教师三组对照的内存状态
│   ├── prompt-draft.ts                      # 按当前目标格组装待生成提示词草稿
│   ├── teacher-catalog.ts                   # 读取 lesson5-comparisons 清单；缩略图 256、网页图 768
│   ├── lesson5-page.regression.test.ts      # 五关、两轮直达第 5 关、换图后课时 4 Check 1 仍指向初版
│   ├── lesson5-teacher-sample.regression.test.ts # 灯、岸、信按需加载，学生库零写入
│   └── routes.tsx                           # 五关路由、旧四关地址映射、教师顶栏阶段快照
├── lessons/lesson-6/                       # 学生四关、定稿与教师逐关讲解
│   ├── Lesson6Frame.tsx                    # 师生共用课内进度、切关与返回
│   ├── Lesson6TeacherPreview.tsx           # 教师的四关操作、示例文件与位图释放
│   ├── lesson6-teacher-context.tsx         # 跨关保留本次教师内存记录
│   ├── lesson6-teaching.ts                 # 教学示例的试读、修改和确认状态
│   ├── lesson6-teaching.regression.test.ts
│   ├── Lesson6Projection.tsx               # 第 1 关投影，复用四图，关闭后归还焦点
│   ├── lesson6-projection.regression.test.ts
│   ├── Lesson6StudentPreview.tsx           # 学生路由、四关进度、整页试读和本机作品
│   ├── Lesson6Student.module.css           # 宽窄屏布局、作品区和控件位置
│   ├── Lesson6Example.tsx                  # 第 1 关，同图三读与示范切换
│   ├── Lesson6Editor.tsx                   # 第 2、3 关共用的标题、自动署名、旁白与两行对话编辑
│   ├── Lesson6Artwork.tsx                  # 作品画布与键盘选格
│   ├── Lesson6Artwork.module.css           # 编辑选框与焦点样式
│   ├── Lesson6Tasks.tsx                    # 反馈、作品说明、隐私核对与定稿
│   ├── Lesson6Downloads.tsx                # 成果下载、交作业及班级展示说明
│   ├── lesson6-board.ts                    # 按班核对校内链接与座号分列
│   ├── lesson6-board.regression.test.ts
│   ├── useLesson6Session.ts                # 实际取图时复查摘要与尺寸、保存、版本复核和异步清理
│   ├── lesson6-images.regression.test.ts    # 替换图片、有效预览和迟到位图释放
│   ├── navigation.regression.test.ts       # 各种学生进度、顶栏、首页和直达路径
│   ├── Lesson6Demo.tsx                     # 三版预览、局部编辑状态与下载
│   ├── Lesson6Demo.module.css              # 投影、窄屏、放大和全屏布局
│   ├── Lesson6Controls.tsx                 # 课堂追问、逐格选择、标题和配文
│   ├── Lesson6Views.tsx                    # 画面放大、展开原文与读者试读
│   ├── teacher-sample.ts                   # 复用课时 3 原文与课时 5 正式四图
│   └── teacher-sample.regression.test.ts   # 按需加载、图序、字节核对和位图释放
├── pages/
│   ├── Module2HomePage.tsx                  # 六课卡片与完成数、第五课待补、第六课续学、阶段快照与教师入口
│   ├── module2-home-continue.ts             # 按档案决定主入口，第五课待补时保留常规续学
│   ├── module2-home-continue.regression.test.ts
│   └── dev/Module2AssetsDevPage.tsx         # 仅开发环境：图片资产测试页（独立夹具档案，不切换活动档案）
├── module.config.ts                         # 平台配置（id/slug/basePath/status/lessonCount）
├── module2.regression.test.ts               # 骨架纯函数、门禁与模块边界回归测试
├── routes.tsx                               # 六课路由、学生作品页、师生切换及教师内存会话
├── README.md
└── FILE-STRUCTURE.md
```

## 模块外静态素材

`classquest/public/module-2/samples/guan-deng/` 是课时 1/2 教师样例的静态文件，从 `build_Plan/module-2/assets/` 原样复制。页面只 fetch `sample-manifest.json` 及其点名的原文、记录和图片。这些图片不是学生资产，不进 assets store，也不进学习包。`sample-viewer.html` 只随素材保留，页面不嵌入它。第 2 关知识栏直接引用同目录已有的四格、`revision-before.png` 和风格图，不另建 `knowledge/`。

`classquest/public/module-2/samples/guan-deng-lesson3/` 是课时 3 教师演示与四组对照的静态素材目录（6 张核心图 + 2 张 provenance 图 + 清单与讲解记录，已安装并通过校验，由 `lessons/lesson-3/teacher-sample.ts` 与 `Lesson3ComparisonDeck.tsx` 按清单读取；仅写入教师内存，不进入学生资产库或学习包，也不覆盖课时 1 的 `guan-deng/`）。

`classquest/public/module-2/samples/guan-deng-lesson4/` 是课时 4 教师讲解样例目录。清单由 `lessons/lesson-4/teacher-sample.ts` 读取。转、台阶太亮、合是本目录 jpg（`turn-clear.jpg`、`turn-bright.jpg`、`ending-clear.jpg`）；角色、起、承引用 `guan-deng-lesson3/` 的 jpg。只写入教师内存，不进入学生资产库或学习包，也不覆盖 `guan-deng/` 与 `guan-deng-lesson3/`。PNG 母版在 `classquest/image-originals/module-2/`（课时 4 为 `guan-deng-lesson4/`），不进 `public/`，也不进 dist。

`classquest/public/module-2/samples/lesson5-comparisons/` 是课时 5 教师三组对照：清单、提示词、制作记录、`thumb/` 256 WebP 与 `web/` 768 WebP。灯、岸、信只进教师内存，不进入学生资产库或学习包。没有另做 `image-originals`。

## 依赖方向

```text
pages / lessons  → app / features / infra / constants / domains
app              → infra / domains / constants / features（仅 UI 组件）
features         → infra / domains / constants
infra            → domains / constants
domains          → constants；不依赖 app / pages / lessons / features / infra
模块 2 全部代码   → 只可额外依赖 src/shared/ui、src/shared/utils、src/platform
```

- 上述方向约束生产代码；`*.regression.test.ts` 为组装测试场景可引用其他层。
- 课时 1 门禁只在 `lesson1-update.ts`，课时 2 门禁只在 `lesson2-selectors.ts`，课时 3 门禁只在 `lesson3-selectors.ts`，课时 4 门禁只在 `lesson4-selectors.ts`，课时 5 门禁只在 `lesson5-selectors.ts`，课时 6 的前课判断在 `lesson6-selectors.ts`（前课门禁直接复用前课选择器，不复制第二套前课判定）。档案仓库和保存状态组件仍各只有一套（`portfolio.repository.ts`、`Module2SaveStatus.tsx`），不要再新增平行实现。
- IndexedDB 事务内不 await 异步工作（哈希、解码、字节比较都在事务外完成）。
- `pages/dev/` 只能通过 `import.meta.env.DEV` 条件懒加载注册，不能被生产代码静态 import；它只能读写自己的夹具档案。
- 禁止 import 其他模块（含模块 1）业务代码；与模块 1 只通过“小说文件”契约连接。`module2.regression.test.ts` 会扫描源码中的跨模块 import。
- 平台层只在 `src/platform/module-registry.ts` 与 `src/platform/router/index.tsx` 组合本模块入口。

## 路由

| 路径 | 内容 |
|---|---|
| `/module/2` | 模块首页 |
| `/module/2/lesson/1/step/1—4` | 课时 1 四关。改编样例只在第 2 关；进入第 2 关仍须本人小说已确认且不是教学样例 |
| `/module/2/lesson/1/practice` | 已收掉。直连回到第 1 关 `/module/2/lesson/1/step/1` |
| `/module/2/lesson/2` | 课时 2 入口，进入最近可访问的一关 |
| `/module/2/lesson/2/step/1—4` | 课时 2 四关。初次进入要求课时 1 真实完成；教师可浏览 |
| `/module/2/lesson/3` | 课时 3 入口，进入最近可访问的一关（已完成时进入第 4 关） |
| `/module/2/lesson/3/step/1—4` | 课时 3 四关。初次进入要求课时 1、2 真实完成且角色参考图可读可用；已开始允许回来复核；教师可浏览 |
| `/module/2/lesson/4` | 课时 4 入口，进入最近可访问的一关（已完成时进入第 4 关） |
| `/module/2/lesson/4/step/1—4` | 课时 4 四关：明确转合任务、画第 3 格转、画第 4 格合、四格连读 Check 1。教师可浏览 |
| `/module/2/lesson/5` | 课时 5 入口，进入最近可访问的一关（已完成时进入第 5 关） |
| `/module/2/lesson/5/step/1—5` | 课时 5 五关：看图找出容易看错的地方、想好这次怎么改、带回新图、比较后选一张、放回四格再读一次。教师可浏览 |
| `/module/2/dev/assets` | 仅开发环境：图片资产测试页；生产构建不注册 |
| `/module/2/lesson/6`、`/module/2/lesson/6/step/:step` | 学生按当前四图、身份与有效进度续学。教师从第 1 关进入，可任选关卡。投影仅在教师第 1 关打开 |
| `/module/2/comic` | 学生有有效定稿时可查看本机漫画并返回修改，否则按档案续学或提示前置条件。教师会话回模块首页 |
| 其他未知地址 | 回到 `/module/2` |

## 新增课时 / 关卡步骤

1. 在 `app/lesson-registry.ts` 把对应课时设为 `available: true`，并按真实保存字段实现 `isComplete`。
2. 新建 `lessons/lesson-N/{config,guards,routes}.ts(x)` 与 `steps/`，门禁只看必要字段、确认状态与来源匹配。
3. 在 `routes.tsx` 注册 `lesson/N/*`。
4. 为访问规则与门禁补 `*.regression.test.ts`。
5. 更新本文件与模块 `README.md`；开放首个可用课时后，同步把 `module.config.ts` 与平台注册表的 `status` 改为 `active`。
