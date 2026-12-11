/**
 * 文件说明：模块 2 课时 5 学生端五关的按钮和提示文案。
 * 职责：把看图、改条件、交图、比图和连读用到的句子集中放在一处，页面不要另写一套评分语。
 * 更新触发：五关按钮、句式提示、未知提示词说法、同一张图提示或本课学习目标变化时，需要同步更新本文件与页面回归测试。
 */

export const LESSON5_DIRECT_READ_LABEL = "直接去第 5 关连读"
export const LESSON5_GO_PLAN_LABEL = "去想怎么改"
export const LESSON5_GO_DRAW_LABEL = "去画，画完再交图"
export const LESSON5_CONTINUE_SLOT_LABEL = "继续改这一格"
export const LESSON5_OTHER_SLOT_LABEL = "另选一格"
export const LESSON5_GO_READ_LABEL = "放回四格再读一次"
export const LESSON5_HISTORY_LABEL = "我以前改过这一格"
export const LESSON5_PULL_OBSERVATION_LABEL = "用上次自查的观察"
export const LESSON5_PROBLEM_HINT = "我想让人看出____，可图上____，容易让人以为____。"
export const LESSON5_REPLACE_LABEL = "用它替换当前这一格"
export const LESSON5_ADOPT_LABEL = "采用新图"
export const LESSON5_KEEP_LABEL = "保留原图"
export const LESSON5_SAVE_ROUND_LABEL = "记下这一版"
export const LESSON5_SAVE_LABEL = "保存并完成本课"
export const LESSON5_SAME_IMAGE_NOTE = "同一张图，保留过程记录，这一对不能计成一轮。"
export const LESSON5_UNKNOWN_PROMPT = "未能核实"
export const LESSON5_BASELINE_VIEW = "看课时四初版"
export const LESSON5_CURRENT_VIEW = "看现在的四格"
export const LESSON5_SHOW_SENTENCES = "看四句分镜"
export const LESSON5_HIDE_SENTENCES = "收起四句分镜"
export const LESSON5_SENTENCE_TOGGLE_NOTE = "短句开关只改变看图方式，不影响完成判定。"
export const LESSON5_NO_REFERENCE_LABEL = "本次未附参考图"
export const LESSON5_UPLOAD_READY_LABEL = "确认记录并保存这张"
export const LESSON5_UPLOAD_BLOCKED_LABEL = "请先选择图片并核对提示词"
export const LESSON5_UPLOAD_BUSY_LABEL = "正在保存…"

export const LESSON5_GOALS = [
  "问题解析（T1）：指出某一格里读者可能读错的具体画面，而不是只说好看。",
  "创新实践（T2）：只改写明的那一处条件，并留下修改前和这次尝试。",
  "审美与表达判断（T3）：用画面依据说明保留哪一版，再把四格连起来读。",
] as const
