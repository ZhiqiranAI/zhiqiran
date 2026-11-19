# @zhiqiranxyz/learn

Learn 承载线上课程编辑与发布、自学、原件审批与下载、认证、导师复核、个人成果与复测。 [平台范围](../../docs/ZhiqiranXYZ平台PRD.md) · [线上实施计划](../../docs/ZhiqiranXYZ学习应用开发实施计划.md#online-scope)

在本目录运行：

```sh
node scripts/run.mjs dev
node scripts/run.mjs check
node scripts/run.mjs test
node scripts/run.mjs build
node scripts/run.mjs test:smoke
```

本地开发默认监听 `127.0.0.1:3020`。fixture 启动器使用合成身份及 PGlite 数据，默认持久目录为 `.artifacts/development-db`，可用 `LEARN_FIXTURE_DIRECTORY` 指向独立目录。冒烟使用临时数据目录。

- [部署、验证与配置](./deploy/README.md)
- [数据库初始化、迁移及权限](./db/README.md)
- [线上运维与恢复](./deploy/operations-runbook.md)
- [课程与个人学习](./docs/self-entitlements.md) · [媒体](./docs/study-media.md) · [个人前置](./docs/personal-prerequisites.md) · [成果复核](./docs/evidence-reviews.md)
- [ADP 受控集成回执](../../docs/execution/learn/L2-F07-03/attempt-01/report.md) · [当前本地证据](../../docs/execution/learn/L2-G-F/attempt-07/report.md)
