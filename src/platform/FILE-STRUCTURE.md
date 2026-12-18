<!--
文件说明：src/platform/ 目录结构真相源。
职责：记录平台层文件职责、依赖方向和禁止放入的业务内容。
更新触发：平台层新增、移动、删除文件或调整路由组合方式时，需要同步更新本文件。
-->

# FILE-STRUCTURE — src/platform

## 结构

```text
src/platform/
├── README.md
├── FILE-STRUCTURE.md
├── router/
│   └── index.tsx
├── layout/
│   └── PlatformShell.tsx
├── pages/
│   ├── PortalHomePage.tsx
│   └── NotFoundPage.tsx
├── module-registry.ts
└── types.ts
```

## 依赖方向

```text
platform        → modules / teacher-console / shared
teacher-console → shared
modules         → shared
shared          → 无业务依赖
```

平台可以组合模块路由与 teacher-console 独立路由，但不承载模块内部业务或教师控制台业务。

`router/index.tsx` 中 `/module/1` 挂载 `Module1Shell`，并把首页、课时 1、课时 2 与后续 story 子路径交给模块自己的 lazy routes 分发。

`module-registry.ts` 与 `pages/PortalHomePage.tsx` 介绍模块 2 的六个课时。`router/index.tsx` 将 `/module/2` 交给 `Module2Shell` 和模块内路由。课时 6 与学生作品页 `/module/2/comic` 的进入条件都由模块管理。

`router/index.tsx` 中 `/m4/challenge` 是模块 4 课时 6 公共挑战的顶层公开路由，直接 lazy 加载 `Module4PublicChallengePage`。该路由必须与 `/module/4` 平级，绕开 `Module4Shell`、`Module4Provider` 和课时访问 guard，以便访客无需登录或建档即可进入公共挑战。

