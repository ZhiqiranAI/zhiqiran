# Changesets 使用说明

1. 执行 `pnpm changeset`
2. 选择变更的共享包与 semver 级别
3. 合并前执行 `pnpm release:check`
4. 合并后执行 `pnpm version:packages`
5. 使用 `pnpm release:pack && pnpm release:manifest` 生成内部发版产物
