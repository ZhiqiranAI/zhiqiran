# L1-I01-01 本地准备

2026-11-05（Asia/Shanghai）完成隔离环境授权包和 I 测试登记方案，本轮为 `PASS_DOCUMENT_ONLY`。实际 I 准入为 **BLOCKED**，实际联调为 **NOT_RUN**。准备包供负责人填写并附审批回执，真实资源及操作授权待确认。 [本轮回执](./receipt.json)

交付的[授权包](../../../../admission/l1-i01/authorization-request.json)包含八项独立操作请求，覆盖 SSO、RDS 事务、独立 DDL、私有对象读写、对象删除、RAM/STS、独立归档和后续隔离部署。人员、资源范围、时窗、逐项审批回执及密钥引用分别填写。当前八项均为 `NOT_GRANTED`，95 个实际字段待补录，字段清单见本地校验结果。 [填写说明与逐角色权限](../../../../admission/l1-i01/README.md)

[测试登记方案](../../../../admission/l1-i01/integration-registration-plan.json)定义七个拟登记文件和十八条断言，逐项关联授权、前置条件、目标结果与证据。方案覆盖准入和 SQL 管理前提、SSO/注销/停用、RDS/TLS/角色/事务、OSS 私有取流与清理、OIDC/STS 刷新、归档一致性及隔离运行。每条实际结果均为 `NOT_RUN`，登记状态为 `PROPOSED_NOT_REGISTERED`。

后续实施须在客户端导入前核验明确 real 模式、隔离目标、有效操作批准及候选/Gate/环境/镜像/配置一致性。真实 I 测试放入 `tests/integration/` 并在 I 注册表登记，空集和跳过不通过；未知写入只查询。当前源码的 I 集合仍未登记。将这些拟议测试或 runner 逻辑实施到候选时，按顺序完成受影响 F 复验、冻结新候选和匹配的 Gate，再准备 I01-02 的实际操作。

本轮变更位于文档目录。校验以 `442e7b7` 为本地准备基线，核对原候选输入路径及未跟踪文件，确认本轮未改候选输入。原 L1-G-F 继续只适用 `039cd733`，当前 HEAD 已包含其他期代码，其 Gate 适用性仍须按实际选定候选核对。 [候选核对](./candidate-check.json) · [材料摘要](./materials.json)

| 本机验证命令 | 结果 |
| --- | --- |
| `python3 zhiqiranxyz/docs/execution/learn/L1-I01-01/attempt-02/verify-preparation.py` | 12 项包结构、覆盖关系、错误输入拒绝及本轮输入范围检查通过，实际准入为 BLOCKED |
| `python3 zhiqiranxyz/docs/execution/learn/L1-I01-01/attempt-01/audit.py` | 原 630 项候选输入、15 个封存文件和 8 份原始证据引用核对通过 |
| `node zhiqiranxyz/docs/execution/learn/L1-I01-01/attempt-01/check-admission.mjs` | 8 项纯策略检查通过，当前 I01 集合仍缺失 |

[本地包校验](./package-check.json) · [准入策略结果](./admission-check.json)

阻断项为实际隔离环境和角色/密钥引用待录、操作批准待签认，以及 I 测试仍待代码实现。下一步继续 **L1-I01-01 的授权补录与 I 测试实施准备**。由负责人确认填写的实际目标与分项审批，再按登记方案实现测试及受影响 F 复验。有效准入齐备后才进入 L1-I01-02。L2-I01 继续等待实际 L1-RELEASE 及明确授权。真实云调用为 0，部署和发布均为 NOT_RUN。
