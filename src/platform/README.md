<!--
文件说明：src/platform/ 平台层说明。
职责：说明平台门户、全局路由、模块注册表和平台外壳的职责边界。
更新触发：平台路由、模块注册、门户展示或平台层文件结构变化时，需要同步更新本文件。
-->

# Platform README

`src/platform/` 是 ClassQuest 的平台层。

## 职责

- 平台门户首页
- 全局路由组合
- 模块注册表
- 平台级外壳
- 旧路径重定向

## 不负责

- 模块 3 课时逻辑
- 模块 1 故事课程逻辑
- 模块 2 四格漫画的课时进度、讲解模式和作品导出
- 模块 4 题卡逻辑
- 继续学习包格式
- 教师审核业务
- 公共挑战题目状态机
- 后端 API 具体实现

## 当前路由

```text
/             → 平台门户
/module/1     → 模块 1 首页（Module1Shell + Module1Provider）
/module/2     → 模块 2 六课时与本机作品（Module2Shell + Module2Provider）
/module/3     → 模块 3 首页
/module/4     → 模块 4 首页（Module4Shell + Module4Provider）
/m4/challenge → 模块 4 课时 6 公共挑战匿名页（绕开 Module4Shell/Module4Provider/guards）
/lesson/*     → 重定向到 /module/3/lesson/*
```

