# 数据、独立确认与兼容

目录：版本策略 → 字段 → 初始化 → 变更 → 门禁 → 升级。
字段名可按仓库习惯适配，语义与引用不能省略。下文是本轮新增设计，并非已实现类型。

## 版本策略

新档案`schemaVersion:2`；保留真实v1输入类型/校验，增加v1→v2纯迁移、v2校验、统一解码入口。不能只把旧类型改为`1 | 2`而不分别校验。

理由：旧v1校验白名单重建对象，若新数据仍标v1，旧页面可能静默删掉课时2。标v2会触发旧页既有future-version拒绝。新页读合法v1/v2，未来>2明确拒绝且旧档案不变。

`.cqpack`三件套布局与manifest `version:1`保持，因为容器布局未改；内部档案schema独立升2。数据库名、档案版本、课时contentVersion、包版本和产品版本分别维护。数据库仍是现有名字/stores，仅JSON字段变化不新建数据库。

若实际仓库已采用其他无损策略，先证明旧客户端拒收、旧包升级、新字段保留、损坏拒绝，再适配。

## 建议字段

根新增`lesson2: Lesson2State | null`，未开始为null。根`visualDirection`始终归课时1。当前选图唯一真相源仍是`selectedVersions['character-reference']`。

| 位置 | 字段/语义 |
|---|---|
| lesson2 | contentVersion:1、startedAt、step:1..4、completed/completedAt派生缓存 |
| initialVisualDirection | 首次进入时深拷贝课时1words/reason/referenceStyleId/confirmedAt，只作初始历史依据 |
| context | 当前已复核sourceSnapshotId、四句storyboardSnapshot |
| character | label、traits:string[]、可选supportingNote、confirmedAt |
| appearance | 本课words、palette:{hex,label}[]、reason、可选referenceStyleId、confirmedAt |
| promptDraft | 当前可编辑草稿，不等于版本历史 |
| referenceReview | versionId、settingsSnapshot、三个自查布尔、choiceReason、confirmedAt；未核对为null |
| sharedConfirmation | confirmedAt、sourceSnapshotId、storyboardSnapshot、settingsSnapshot、selectedVersionId；未确认null |
| reviewNeeded | 可选source/storyboard/reference提示；不能单靠布尔判断有效性 |
| ImageVersion.recordOrigin | v2必有，`legacy-v1`或`lesson2-upload`；前者只由合法v1迁移产生 |
| ImageVersion.lesson2Context | 生成上下文快照（角色、外观、来源/分镜）；lesson2-upload必有，legacy-v1为null |

表中未带lesson2前缀的新增学习字段均在lesson2内。

settingsSnapshot包含语义值：角色称呼、规范特征、本课视觉词、规范色值、referenceStyleId及用于prompt的配角说明；不含portfolio.revision、保存时间、关卡、UI展开状态，防止每次保存都失效。
storyboardSnapshot按opening/development/turn/ending固定顺序规范化。比较用确定性序列化或稳定哈希，不用对象引用相等。

JSON只有普通文本/数字/布尔/数组/对象/资产ID；不能有Blob、File、base64、dataURL、objectURL。review和confirmation的versionId是确认依据，不是第二个可写选图指针。

规范化：文本用于比较时trim并Unicode NFC，保留原输入供编辑；视觉词按规范值去重，颜色接受#RGB或#RRGGBB并统一展开为大写六位HEX，按色值去重。四句按固定次序比较，不依赖对象遍历。字段结构上限：角色称呼80字、单特征120字且最多5条、配角说明500字、视觉词沿用30字/最多6项（完成要求2—3）、色卡最多5项/色名30字、理由与选图理由1000字、prompt沿用8000字。所有列表允许未完成草稿为空；限制只防无界输入，不用最小字数评价质量。

v2图片创建命令必须接收非可选lesson2Context并写recordOrigin=lesson2-upload；v2校验拒绝这种origin缺context。合法v1迁移保留旧版本ID/内容，写legacy-v1及null上下文。不能给所有缺context的坏v2自动补legacy标签。旧版来源不意味着已经适用于当前设置，仍需当前referenceReview。

## 只初始化一次

v1迁移升级schema、初始化lesson2:null，并按上表追加旧图片版本的来源标记；原有学习字段保留，不代表进入本课。首次实际进入且课时1真实完成，深拷贝初始视觉方向到本课appearance，初始化context；角色空、色卡从空开始，学生自己选满 3—5 色后才算这一关的材料。所有确认空。已经改过或已经确认的颜色不会在再次进入时被清空。未确认且仍是旧起步三色 #34495E、#F2E8D5、#D8A66A 时，进入第 2 关页面视为未选。

新进入的色卡不预置颜色，页面也不推荐固定色值。学生自选配色。进入下一关前须先复制提示词；复制时间记在课时 2 的 palettePromptCopiedAt，不是成绩，不保存回复，也不自动填色。

刷新、重进、导入、查看课时1，均不重建已存在lesson2。初值不得共享数组/对象。

教师例外：允许从空内存档案浏览四关；此时只显示空表单，不伪造已完成前置。提供“载入讲解样例”显式操作，读取现有guan-deng静态小说，建立isTeachingSample=true、身份空白的内存演示来源及四句分镜、示例视觉方向，初始化演示lesson2；再演示上传和选图。样例加载失败时仍可浏览，但不能编造正文。教师跳过导航门禁不等于学生完成，快照标记演示；返回学生模式不迁入演示数据。

## 变更语义

| 动作 | 课时1 | 课时2 |
|---|---|---|
| 本课改视觉词/色值/角色特征 | 字段/确认/完成态不变 | 清相关关卡确认、选图核对与最终确认；保留图片、prompt、选择指针供复核 |
| 本课只改解释理由/颜色显示名 | 不变 | 清本关和最终确认；无需因此重生成或废弃已核图 |
| 本课只改promptDraft | 不变 | 不改历史prompt、选图和核对；只影响下一次生成 |
| 新上传图片 | 不变 | 新增版本/资产；不自动替换当前选图或完成 |
| 选择另一已存版本 | 不变 | 清选图核对和最终确认，保留其他版本 |
| 课时1后来只改视觉词/理由 | 按它自己的规则 | 本课字段/选图/确认不变，不重新复制，不仅因此被前置门禁锁住 |
| 小说确实改变/换来源 | 现有历史与复核机制 | 来源待复核、最终确认失效，设定/图/历史prompt全保留 |
| 四句分镜改变 | 现有规则 | context不匹配，最终确认失效，保留选图并对新分镜复核 |
| 相同内容再次确认 | 不额外制造失效 | 不因时间戳变化让参考图过期 |

小说/分镜复核：先在课时1确认当前来源和分镜，再回本课明确保留/修改设置、重核参考图；无声后台不得更新context。旧图可用则允许再次核对后续用，不强制新生成，不篡改旧ImageVersion.sourceSnapshotId或prompt；新review关联当前context。旧来源须在sourceHistory中合法存在。

复核入口固定在课时2第1关顶部，只在context变化时出现旧/新小说题目与四句对照。当前小说/分镜尚未确认时给“返回课时1核对”；确认后提供“已核对，继续使用这些设定”。该动作更新context并清旧referenceReview/最终确认；原角色/风格确认可保留，但学生改动相关字段时按上表清除。第3关重新核对选图，第4关重新最终确认。它是既有四关中的条件区，不增加第五关。

## 门禁与校验

结构合法、课堂完成、运行时图片可读分开。草稿可空；结构校验不能要求全体完成，但须校验类型、长度上限、枚举、日期、唯一ID与引用。

- 初次进入要求课时1真实完成。已有本课状态允许恢复查看/复核，不仅因课时1后来修改视觉方向而踢回；当前小说/分镜未重确认时不能最终完成。本课初始化必须有合法初始视觉快照，不能用孤立completed布尔伪造。
- G1：角色称呼非空，3—5去空白去重特征，character确认有效。
- G2：G1 + 2—3不同视觉词、3—5不同规范色值、非空理由、appearance确认有效。
- G3：G2 + 当前选图是合法character-reference版本 + 非空实际prompt/选图理由 + 三项自查true + review版本/设置/当前context匹配。
- G4：G3 + 当前来源/分镜已确认，context匹配，sharedConfirmation逐项匹配。按钮还要异步检查所选图原图/主图可读并等待保存成功。

referenceReview应包含当前sourceSnapshotId/storyboardSnapshot（可直接内嵌context），以支持旧来源图片在当前故事下重新确认。只靠settingsSnapshot不足以证明换来源后已复核。

合法sourceHistory旧图经当前明确复核可复用，不能硬性要求version.sourceSnapshotId等于当前sourceId导致永远无法恢复。历史归属与当前适用核对分别验证。

读图失败显示修复提示，不显示就绪或输出缺图快照。flags只是缓存，载入/导入/编辑后据真实字段重算，不能相信completed:true。图像语义是否真的一致由教师检查，运行时校验不假装识图。

最终确认用协调器中的提交命令：把候选sharedConfirmation留在待提交状态，不先发布为已确认；事务成功后才发布到Provider并同步完成flags。提交时短暂禁用重复确认/冲突修改，页面离开、失败、重试都不让首页/注册表提前显示完成。普通草稿继续乐观保存。课时1“下一关”原有等待flush口径继续保留。

不需要另建整个作品版本历史系统；已有图片版本及生成上下文不被后续表单改写。确认对象留语义快照，不能只有一个孤立时间戳。

## 升级与包读取

1. v1先严格校验再纯迁移，坏v1不能用默认值修好；迁移幂等，不丢字段/库存，不补造身份和历史时间。
2. 本机读回：解码v1/v2 → 纯迁移/校验 → 两课门禁重算 → 内存发布。读取失败不新建空档案覆盖。第一次成功保存才落盘新格式，失败保留旧数据。
3. 包读取：先校验原始字节的大小/哈希/manifest ID/revision与资产清单、真实图片，再迁移；不拿升级后JSON去比旧包哈希。
4. 迁移不改id/revision/assetIds，真正保存时才增加revision。导入预览显示课时2进度与参考图版本数，不能把原图/主图二进制数当成“几张作品”。
5. 预览确认后原子替换，取消/缺图/坏引用/配额失败不动旧档案。协调器和React状态接收同一份规范化档案，不能只setState。
6. 导出v2，自检走同一读取路径。覆盖候选小说、sourceHistory、未选版本、referenceAssetIds、两课确认；旧页面拒绝新v2，不降级导出并丢课时2。

7. hydrate/迁移重算只能更新派生布尔，不用new Date补造缺失的历史completedAt。原记录缺时间保持null，只有本次显式确认成功才生成新确认时间；旧课时1真实字段完整仍可进入本课。
