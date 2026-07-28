# `@zhiqiranxyz/skill-template`

第三方 Skill 标准包模板。

## 目录职责

- `src/index.ts`: Skill 的统一导出入口
- `manifest`: 给主站目录注册、权限映射和展示层消费的元数据
- `inputSchema`: 给运行时做输入校验的 Zod Schema
- `definition`: 给 `@zhiqiran/skill-runtime` 注册的可执行定义
- `registerThirdPartySkillTemplate`: 统一注册入口

## 复制使用

1. 复制当前目录并改名，例如 `packages/skill-notion-sync`
2. 将包名从 `@zhiqiranxyz/skill-template` 改成目标 Skill 包名
3. 修改 `manifest` 中的 `id`、`skillName`、`title`、`summary`
4. 修改 `inputSchema` 与 `execute` 逻辑
5. 在 `apps/www/src/core/skill/catalog.ts` 中登记该 Skill 的展示入口
6. 为新 Skill 补充至少一条运行时测试
