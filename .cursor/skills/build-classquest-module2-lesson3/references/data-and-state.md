# 数据与状态契约

## 迁移

基线portfolio schemaVersion=2，新增根lesson3，建议写v3；实际仓库若已有更新则续最新迁移链，不降级。
合法v1按现有路径迁v2再v3；合法v2补lesson3:null。未知高版本拒绝，旧档案保留。
validate.ts白名单重建必须包含新字段。不能只加类型。
.cqpack容器version=1与portfolio版本独立；不改容器就无需升容器版本。数据库classquest-module2-v1名字不等于档案schema，扩JSON不新建DB。

## 建议形状（实现等价语义）

lesson3:null或：
- contentVersion:1、startedAt、step:1|2|3|4、completed/completedAt（派生缓存）。
- contextConfirmation：sourceSnapshotId、起承句子、共同设定快照、参考图versionId/mainAssetId、confirmedAt。
- panels.opening/development：sceneDescription、promptDraft、promptDraftBasis、descriptionConfirmedAt、descriptionConfirmedValue。
- panelReviews.opening/development：versionId、当前语义快照、reviewedAt；用于改设定后复核旧图。
- connectionReview：text、confirmedAt可空、selectedPair、descriptionSnapshot、contextSnapshot。
- reviewNeeded可作提示缓存；门禁按快照重算。

根selectedVersions为唯一选图指针；根imageVersions保留版本，assetIds保留全部库存。不要在lesson3再存第二个可写选图指针。
对话框展开、revision、色卡显示名不作为语义变化。

## 版本与捕获

新增recordOrigin:lesson3-upload，不借用lesson2-upload：
- lesson3-upload：lesson2Context:null，lesson3Context必填。
- lesson2-upload：保留lesson2Context，lesson3Context:null。
- legacy-v1：两上下文null。
lesson3Context：sourceSnapshotId、slot、两句快照、共同设定快照、该格描述、当时可用参考图versionId/mainAssetId、核对时间。slot只限opening/development。
ImageVersion.prompt保存本图实际prompt；新增promptConfirmedAt，新课时3上传必填，旧图为null，不能伪造旧核对历史。
referenceAssetIds只含本次实际附给外部工具的图。参考图可用≠实际已附；可为空，不假称使用。
点击“确认记录并保存这张”才冻结slot/prompt/上下文，深拷贝；异步结束不用新的草稿替换。
资产去重≠版本去重；同字节可有不同记录，但同operationId只成功一次。
已存prompt本期只读。澄清可写备注；未来正式更正需保留更正前文本和时间。

## 失效规则

| 变更 | 保留 | 重确认 |
|---|---|---|
| 改该格描述 | 全部图和历史prompt、另一格描述 | 该格描述、该格选图、最终衔接 |
| 只改待生成prompt | 旧版本和已确认选图 | 新图上传核对；不使旧成果自动失效 |
| 换起／承选图 | 全部图与描述 | 该格选图、最终衔接 |
| 改前课角色/风格/hex/参考图 | 本课草稿与图、旧生成上下文 | G1、两格选图、最终衔接 |
| 改原作或起承分镜 | 全部内容作为旧草稿 | G1、相关描述与选图、最终衔接 |
| 只改转合 | 起承内容 | 若课时2门禁失效先复核，不能删除起承 |
| 改反思 | 其他内容 | 最终确认 |
| revision/展开/色卡显示名 | 全部 | 无额外失效 |

旧图可在新设定下明确复核继续用，历史generationContext不能改成新值。

## 门禁

G1：前课有效＋参考图可用＋两句＋contextConfirmation匹配。
G2：G1＋两段非空描述，确认值匹配。
G3：G2＋两selectedVersions属于本档案、正确slot、可读＋必要prompt确认＋两格复核匹配。
G4：G3＋非空反思＋绑定当前两图与上下文的最终确认＋保存成功。
教师通过独立memory路径演示，不套学生“本人小说不能是样例”的限制，不写学生gates。
领域纯函数验证字段和引用；IO/资产可读性在service/仓库的恢复、选图、完成边界核实。读取图未完成时显示核对中。
旧v1/v2已选起承图只保留浏览，不代表课时3完成；须补当前确认和必要prompt核对，历史未知信息明确标注未知。

## 旧漫画图的提示词补核对

在lesson3新增versionPromptReviews，按versionId索引。每条含status（confirmed-existing／supplemented／unknown）、originalPromptSnapshot、actualPromptText可空、reviewedAt、note。这是现在的补核对，不是过去生成时的确认。
旧版本本身的prompt、promptConfirmedAt:null和生成上下文保持不变。
- 旧prompt非空且学生能核对为本图实际使用：存confirmed-existing及原文副本；G3可接受这条当前核对。
- 旧prompt空或不准确，但能从外部记录核实：存supplemented和核实后的实际文本、补录说明；G3可接受，不覆盖旧记录。
- 无法核实：存unknown，保持可浏览、可保存草稿与学习包；不能假称已完成。提示“这张旧图还缺可核对的提示词，请补录实际记录或选择记录完整的版本”。
新lesson3-upload仍使用上传时promptConfirmedAt。G3只接受新上传的确认，或旧图confirmed-existing/supplemented且实际文本非空；unknown不能通过。快照明确标“当前补核对”及时间，不标成原生成时间。补核对改变时最终衔接确认失效，记录随学习包往返。
