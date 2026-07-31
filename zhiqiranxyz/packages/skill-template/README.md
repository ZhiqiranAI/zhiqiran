# `@zhiqiranxyz/skill-template`

第三方 Skill 标准包模板。

## 目录职责

- `src/index.ts`: Skill 的统一导出入口
- `SKILL.md`: Claude Code / Codex 兼容的标准入口文件，供主站动态发现
- `agents/openai.yaml`: Codex / OpenAI 兼容元数据（可选）
- `references/`: 附加工作流说明、规范或知识材料
- `manifest`: 给运行时和展示层复用的包内元数据
- `inputSchema`: 给运行时做输入校验的 Zod Schema
- `definition`: 给 `@zhiqiran/skill-runtime` 注册的可执行定义
- `registerThirdPartySkillTemplate`: 统一注册入口

## 复制使用

1. 复制当前目录并改名，例如 `packages/skill-notion-sync`
2. 将包名从 `@zhiqiranxyz/skill-template` 改成目标 Skill 包名
3. 修改 `SKILL.md` frontmatter 中的 `name`、`description`、`metadata.id`
4. 按需补充 `agents/openai.yaml`、`references/`、`scripts/`、`assets/`
5. 修改 `manifest`、`inputSchema` 与 `execute` 逻辑
6. 为新 Skill 补充至少一条运行时测试
7. 主站会自动发现 `packages/*/SKILL.md`，无需再手动维护静态 catalog
