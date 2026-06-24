# 共享仓库发版流程

## 目标

- 使用 Changesets 管理 semver
- 通过 CI 执行 `check/test/build`
- 通过 `pnpm pack` 产出内部发版 tarball
- 通过 changelog、release manifest 和 Git tag 支持回滚

## 日常流程

1. 开发完成后执行 `pnpm changeset`
2. 提交变更说明并发起合并请求
3. CI 执行 `pnpm release:check`
4. 主干合并后执行 `pnpm version:packages`
5. 执行 `pnpm release:pack`
6. 执行 `pnpm release:manifest`
7. 将 `.artifacts/*.tgz` 与 `docs/release/release-manifest.json` 归档到对应 release

## 回滚策略

- 代码回滚：回退到上一个稳定 tag
- 产物回滚：重新安装上一个 release tarball
- 数据库相关包回滚：禁止回滚已执行的 destructive migration，只允许前滚修复
- AI / Upload / Export 路由回滚：优先通过环境变量切换回旧 provider 或禁用新路径

## 推荐命令

```bash
pnpm release:check
pnpm version:packages
pnpm release:pack
pnpm release:manifest
```
