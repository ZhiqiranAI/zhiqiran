# Learn 验证与部署

## 本地命令

在 `apps/learn` 中运行：

| 命令 | 用途 |
| --- | --- |
| `node scripts/verify.mjs F --task L2-F08` | 首批线上受控回归与候选冻结，使用已提交的候选输入 |
| `node scripts/verify.mjs I --task L2-I01 --development --admission <file>` | 使用同候选 Gate 和本地开发授权，校验受控 HTTPS、SSO、原件和 Worker |
| `node scripts/deployment-check.mjs` | 校验运行单元、镜像入口、关闭的 Flow 契约和构建上下文 |
| `node scripts/production.mjs` | 真实环境启动入口，校验 `real` 和配置后导入应用 |

F 收集 `src` 与 `tests` 下的适用集合，排除 I/P。I、P 分别匹配阶段目录。runner 核对测试文件、具名断言及实际通过数，拒绝空、失败、跳过、遗漏与重复结果。回执写入 `.artifacts/verify/<task>/<attempt>/`，记录候选 SHA、配置、命令、退出码、源摘要、断言和原始结果。

## 正式准入与运行

真实 I01 按获批目标使用同 SHA Gate、独立交付配置和操作授权。构建前可用 `--validate-only` 校验适用的正式准入。实际验证还要求真实制品、基础设施与执行证据。现行开发阶段使用本地入口，真实 I/P/RELEASE 状态见平台文档。 [I01 准入](../../../docs/admission/l2-i01/README.md) · [发布清单](../../../docs/release/first-batch.md)

生产 Web 的数据库和存储权限按运行角色配置。Web、线上预览/回收、隔离转换器、Tool Web/Worker 和 www 的交付边界见[运行单元](./units.json)。正式配置、物理迁移、镜像组合、私有对象身份与回退均随实际目标验证。 [数据库手册](../db/README.md) · [交付手册](./delivery-runbook.md) · [运行与恢复](./operations-runbook.md)
