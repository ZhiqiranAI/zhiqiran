# L1-I02-01 正式候选与准入复核

2026-11-10（北京时间）。正式候选为 `2cd1fcef4a7028953a23d2e3c627e52351a3e6b3`，本地 Git 分支 `codex/learn-l1-i02-01`。执行和证据复核由 Codex 完成。真实操作拟由 Howell 按审批单执行。任务状态 `IN_PROGRESS`，资源准入 `BLOCKED`，正式联调 `NOT_RUN`。

## 冻结与 F 结果

- 从 `884a85b` 隔离派生。差异限于 Learn 的 runner、准入校验、测试和合成样例 SQL，应用运行源码、数据库 001–016 和权限初始化字节一致。正式 runner 对本机测试绑定 F bundle 摘要和前置回执，并检查允许的目标、动作、时窗、CA 和临时凭据文件权限。
- 从干净候选运行 `LEARN_ADAPTER_MODE=fixture node scripts/verify.mjs F --task L1-F08`。类型检查、本机构建通过，Learn 360 项／52 个测试文件、www 21 项、HTTP／浏览器 58 组通过。验收用例在本机用 Web 和 Worker 分权、临时归档端口和本地对象演练。Learn 回归无失败、跳过或待办。
- `verifyFrozen` 返回 `PASS_FROZEN_SOURCE_AND_EVIDENCE_ONLY`。同 SHA `L1-G-F` 回执为 `PASS / READY`，适用于 L1-I02-01 的 F 前置。正式资源验证另行执行。[F Gate](../../../../admission/l1-i02-01/f-gate.json) · [F runner](../../../../admission/l1-i02-01/evidence/f-runner-receipt.json) · [本机 HTTP 输出](../../../../admission/l1-i02-01/evidence/f-http-output.txt)

## I01 前置与正式断言

历史 I01 候选 `884a85b` 的 11 项 `PASS_I` 和清理回执均按原 SHA 和摘要登记。当轮 I01 前置将在批准后结合历史证据和新库、两键的只读复核签发。原八个 `NOLOGIN` 角色及双向库隔离已通过历史验收，本轮实际核对待执行。

| ID | 正式核对 | 状态 |
| --- | --- | --- |
| `L1I0201-PRE` | `verify-full`、独立登录角色与业务库隔离、84 张 RLS 表、空库和两个精确 OSS 样例键状态 | `NOT_RUN` |
| `L1I0201-JOURNEY` | 合成编辑者与独立审核、两班发放、师生访问与直调拒绝、真实原件与 Worker ZIP、提交前故障回滚和结课撤销 | `NOT_RUN` |

[登记及摘要](../../../../admission/l1-i02-01/registration.json) · [历史 I01 回执](../../L1-I01-03/attempt-01/report.md)

## 风险与下一步

真实云调用为 0。现有非生产管理员的建库、建角色与授权能力，临时 STS 的签发和有效期，Bucket 版本状态，以及真实 RDS、OSS 与清理结果均待核对。正式业务验证使用进程内合成身份，应用与 Worker 在本机执行，OSS 适配器将一个逻辑 ZIP 键限定到审批单的固定键。本地构建及演练未产生部署或发布。

批准后先执行 A1 只读预检，再按时窗推进临时库初始化、精确两键联调和独立清理。L1-I02-01 验收后才进入 02。阶段 Gate `L1-G-I` 为 `NOT_RUN / NOT_ASSESSED`。[审批单](../../../../admission/l1-i02-01/README.md)
