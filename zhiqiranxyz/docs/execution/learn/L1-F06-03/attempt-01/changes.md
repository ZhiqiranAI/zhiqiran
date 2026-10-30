# 变更文件与用途

- `apps/learn/src/course-access-boundary.tsx`：权限请求代次、隐藏/离页退休旧响应。
- `src/protected-route-cache.ts`、`src/router.tsx`：非活动缓存回收、错误状态提交前清旧数据、禁默认预加载。
- `src/server/runtime.server.ts`：本地登录原生表单同源Referrer与CSRF兼容；`course-documents.server.ts`导出现有隔离转换工具供离线验收，无新HTTP端口。
- `tests/teaching-paths.test.ts`、`tests/ui/teaching-permissions.test.tsx`、`tests/ui/protected-route-cache.test.ts`：7项实际回归；`tests/runner.test.ts`登记整包并继续拒绝未实现任务。
- `scripts/teaching-paths-browser.mjs`、`scripts/verify-offline-bundles.mjs`及document-smoke/smoke/stage-policy：真实浏览器全路径、4包隔离打开及整包runner。
- 根/应用/部署/文档README、计划v2.3.20、技术2.1.16、覆盖记录及本轮证据同步；历史证据与根锁不改。

完整路径、证据文件和数量见[changed-files.json](./changed-files.json)。所有变更仅zhiqiranxyz/。
