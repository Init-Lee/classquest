/**
 * 文件说明：模块 2 课时 4 学生端四关教学引导、核对说明与完成目标文案。
 * 职责：集中管理课时 4 第 1—4 关的思考问题、画面描述引导、外部生成三步提示、轮次差异按钮文案、四格连读观察线索、多版对比说明及完成弹窗三项学习目标，避免页面散落不一致表述或泄露内部枚举名。
 * 更新触发：当课堂引导问题、四格连读 Check 1 提示、轮次差异操作按钮文案或本课学习目标表述调整时，需要同步更新本文件与页面回归测试。
 */

export const LESSON4_TURN_QUESTION = "和上一格相比，哪个动作、发现或选择改变了事情的走向？"
export const LESSON4_ENDING_QUESTION = "结尾回应前面哪件事？还能从哪个可见细节认出这种改变？"

export const LESSON4_STEP1_QUESTIONS = [
  "到第三格，谁有了新发现或作出了什么决定？",
  "到第四格，哪处变化能让读者看出事情有了结果？",
] as const

export const LESSON4_DESCRIPTION_GUIDE =
  "把这一格定格成一个可以画出来的单一瞬间：写清楚谁在哪里、正在做什么动作、画面里必须看见哪件关键物品或变化（不要把几件事塞进同一格）。"

export const LESSON4_PROMPT_STALE_NOTICE =
  "检测到本格分镜、画面描述或共同设定刚刚更新过，当前提示词草稿还未同步最新内容；如需同步可点击右侧按钮重新整理。"

export const LESSON4_PROMPT_MANUAL_TWEAK_NOTICE =
  "你已手动微调过提示词草稿，系统完整保留了你的修改；若想恢复为标准模板，可点击右侧按钮重新整理。"

export const LESSON4_EXTERNAL_STEPS = [
  {
    step: 1,
    title: "复制提示词，按需下载参考图",
    detail: "复制右侧提示词草稿；若外部绘图工具支持参考图，把右侧需要的角色或前格画面单张下载到本地。",
  },
  {
    step: 2,
    title: "在外部绘图工具中生成单格画面",
    detail: "粘贴提示词，按工具能力上传刚才下载的参考图（也可不附或任选组合），生成方形或近似比例的单格漫画。",
  },
  {
    step: 3,
    title: "把满意的图片保存到本地并回来核对",
    detail: "把生成的原图下载到电脑，点「下一步：添加图片并核对」，如实记录这次实际发送的提示词和附过的参考图。",
  },
] as const

export const LESSON4_IMAGE_MISSING_TEXT = "暂时读不到这张图片，请导入之前保存的学习包或重新添加。"
export const LESSON4_SENTENCE_TOGGLE_NOTE = "短句开关只改变看图方式，不影响完成判定。"
export const LESSON4_SINGLE_VERSION_NOTE = "这一格只有一版可用画面，不用对比。"
export const LESSON4_MULTI_VERSION_NOTE = "这一格有两版或更多可用画面，请选择另一版，并写下调整点和为什么选当前这版。"

export const LESSON4_CHECK1_OBSERVATION_CLUES = [
  "连贯性：从第 1 格到第 4 格，主要角色的外观衣着、关键道具与整体色调氛围还能认出来吗？",
  "转折感：第 3 格“转”相比前两格，能不能从动作、表情或环境细节看出事情走向发生了变化？",
  "收束感：第 4 格“合”回应了前面的哪件事，画面里哪处可见细节说明事情有了结果？",
  "后续方向：只看画面不看分镜短句时，哪一格最容易让人看不明白，后续最想改哪里（或补哪句文字）？",
] as const

export const LESSON4_CHECK1_HINT =
  "可以写最想改的一处和改法，也可以写「暂未发现明显问题」，并指出画面依据。不打分，也不用同伴互评。"

export const LESSON4_LEGACY_PROMPT_UNVERIFIED_WARNING =
  "这张图片来自旧记录且尚未完成提示词核对（或标记为无法核实），请先在下方补核对或改选其他已核对版本。"

export const LESSON4_SAVE_LABEL = "保存并完成本课"
export const LESSON4_CONFIRM_CONTEXT_LABEL = "确认后两格任务，开始画“转”"
export const LESSON4_KEEP_ROUND_LABEL = "按原轮次保存候选"
export const LESSON4_NEW_ROUND_LABEL = "按当前最新选图开始新一轮"

export const LESSON4_GOALS = [
  "跨界迁移（T1）：把小说“转”的变化与“合”的回应分别提炼成可画出的单一瞬间，与前两格自然衔接。",
  "创新实践（T2）：结合有效角色参考图、前格已选画面与共同设定，生成、如实核对并选定“转”和“合”两格画面。",
  "问题解析（T3）：连读完整四格初版，依据具体画面细节完成阶段自检 Check 1（多版时说明对比选择依据）。",
] as const
