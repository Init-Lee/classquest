/**
 * 文件说明：模块 2 课时 3「画出“起”和“承”」的固定学生端文案与教学引导配置。
 * 职责：集中管理本课四关（明确任务 -> 画出第 1 格“起” -> 画出第 2 格“承” -> 检查前后衔接）的一句话目标、单格外部生成三步说明、第 3 关对照“起”成图的引导语、提示词核对说明、缺图统一提示、第 4 关观察三要点、整合反思参考句式、三项学习目标与默认折叠的知识锦囊；不包含小说样例正文或硬编码人物设定。
 * 更新触发：当本课各关引导语、单格工作台文案、学习目标表述、缺图提示文案、知识折叠栏内容或核对表单文案调整时，需要同步更新本文件与相关回归测试。
 */

export const LESSON3_ALL_PARTS = [
  { id: "opening", label: "起" },
  { id: "development", label: "承" },
  { id: "turn", label: "转" },
  { id: "ending", label: "合" },
] as const

/** 硬性规则要求的资产读取与缺图统一文案，绝不静默替换成其他图或教师图。 */
export const LESSON3_IMAGE_LOADING_TEXT = "正在读取图片……"
export const LESSON3_IMAGE_MISSING_TEXT = "暂时读不到这张图片，请导入之前保存的学习包或重新添加"

export const LESSON3_GOALS = [
  "T1（跨界迁移）：把“起”“承”两句分镜分别补成人物、地点、动作和关键物都能看见的单一瞬间描述。",
  "T2（创新实践）：沿用四格共同设定与角色参考图，先走完第 1 格“起”再对照“起”走完第 2 格“承”，如实记录每张图的实际提示词与附图情况并各选定一张。",
  "T3（问题解析）：把“起”“承”两格放在一起对照，结合具体画面依据说明接得上的地方与目前最需要处理之处。",
] as const

export const LESSON3_KNOWLEDGE_ITEMS = [
  {
    title: "一格只画“单一瞬间”",
    body: "漫画的一格像按下一次快门。不要把“早上发消息”和“下午在楼门口遇见邻居”两件事硬塞进同一张画里，挑最能推动故事的那一瞬间来画。",
  },
  {
    title: "人物好看 ≠ 讲清故事",
    body: "如果画面只画了主角半身特写，却把关键物品（比如光落在哪里、手正指着什么）裁掉了，读者就看不懂这一格发生了什么。",
  },
  {
    title: "统一风格 ≠ 每格同色同时段",
    body: "共同设定里的色卡是四格整体方向。如果“起”在夜晚、“承”在第二天白天，第二格完全可以有自然的日光和环境色，只要主角外观特征和画法保持连贯即可。",
  },
  {
    title: "对白留到第 6 课排版",
    body: "绘图工具直接往画面里写中文字很容易变形或乱码。本课只画清楚动作、表情和关键物，必要的旁白或对白留到第 6 课统一排版。",
  },
] as const

export const LESSON3_STEP1_THINKING_PROMPT = "“起”让读者先知道什么困扰？“承”又增加了什么新情况？"

export const LESSON3_STEP2_DESCRIPTION_GUIDE = "写清单一瞬间：谁在哪里、正在做什么、读者在画面里必须看见什么关键物？"

export const LESSON3_DEVELOPMENT_CONTRAST_PROMPT =
  "对照左边已经画好的‘起’，想一想第二格‘承’要增加什么新情况、怎样让读者认出同一个角色？"

export const LESSON3_STEP3_COMPARE_OPENING_HINT = LESSON3_DEVELOPMENT_CONTRAST_PROMPT

export const LESSON3_PROMPT_STALE_NOTICE = "画面描述或共同设定已更新，当前提示词草稿可能过时"

export const LESSON3_PROMPT_MANUAL_TWEAK_NOTICE = "你已手动微调提示词，如需恢复可重新整理"

export const LESSON3_STEP3_DUAL_REF_DOWNLOAD_HINT =
  "生成第 2 格时，可按外部工具能力把角色参考图或上一格画面一并下载喂给 AI，帮助稳住人物和连贯感。"

export const LESSON3_LEGACY_PROMPT_UNVERIFIED_WARNING = "这张旧图还缺可核对的提示词，请补录实际记录或选择记录完整的版本"

export const LESSON3_PANEL_SUBSTEP_LABELS = [
  { id: 1, label: "1. 画面与提示词" },
  { id: 2, label: "2. 外部工具生成" },
  { id: 3, label: "3. 添加图片并核对" },
  { id: 4, label: "4. 选定本格画面" },
] as const

export const LESSON3_EXTERNAL_STEPS = [
  {
    step: 1,
    title: "复制提示词，下载角色参考图",
    detail: "复制右侧待生成提示词；若外部工具支持角色参考图，把本课选定的角色参考图下载到本地。",
  },
  {
    step: 2,
    title: "到常用外部工具按能力附图生成",
    detail: "用平时使用的 AI 绘图工具生成单格画面（本站不接模型；建议方形构图，非方形图片也可上传）。若临时改了提示词请留意。",
  },
  {
    step: 3,
    title: "下载生成的图片，回来添加核对",
    detail: "先在外部工具里把图片下载到电脑，再点下一步添加图片并如实核对提示词和附图情况（复制不等于已发送）。",
  },
] as const

export const LESSON3_STEP4_OBSERVATION_POINTS = [
  "同一角色认得出吗？（外观特征与前课参考图是否连贯）",
  "第二格增加了什么新情况？（有没有推动故事，而不是重复第一格）",
  "关键信息画面里看得见吗，还是留到第 6 课加旁白？",
] as const

export const LESSON3_STEP4_REFLECTION_TEMPLATE_HINT =
  "参考句式：“接得上的地方是……；目前最需要处理的是……，因为图中……”（若未发现明显问题，也可直接写“未发现明显问题”并说明画面依据）"
