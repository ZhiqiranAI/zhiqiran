# L2-G-F 正式复审

2026-11-05（Asia/Shanghai）对 **`43fb4d889c4c9e91a8ff9e09b36310b143e41ab3`** 完成首批 F Gate 复审，结论为 **PASS / READY（仅 F）**。`L2-GF-001` 在本候选关闭。原 `3158131` 的 FAIL / BLOCKED 回执及原探针按 Git 对象和摘要逐件核对。复审由 Codex 执行，独立人工签认待完成。 [本轮 Gate](./gate.json) · [原失败 Gate](../attempt-01/gate.json)

## 同候选证据

复核候选证据提交 `426d63f`、验收 ID `ecb114b7-7561-48a2-9fb2-65c86ba7776c`、候选清单 SHA-256 `78171e7811e1e3dd39fc39d3148703bec4da66556e4dd15187b2e3eaf0a89472`。核对 Git 原件中的 1,405 项输入、19 个封存文件、本机留存的 362 个构建文件及 8 份同运行补充回执。从原始报告重算 Learn 703、Tool 267、www 21、API 21、共享包 8，共 1,020 项通过，失败、跳过和待办均为 0。原整包运行绑定本候选，本轮补跑定向复验。 [证据审计](./checks.json) · [冻结候选](../../L2-F08-03/attempt-02/candidate.json)

| 适用 F 包 | 同候选通过的历史选择器映射 |
| --- | ---: |
| L2-F01 | 66 |
| L2-F02 | 94 |
| L2-F03 | 92 |
| L2-F04 | 45 |
| L2-F05 | 29 |
| L2-F06 | 13 |
| L2-F08 | 25 |
| L2-F09 | 80 |
| L2-F10 | 57 |
| L2-F11 | 86 |
| 合计 | 587 |

11 份历史回执用于核对选择器及范围。587 条映射对应 571 个去重测试。本轮另外核对修复的 2 条同候选断言，均包含在 1,020 项中。F07 及认证课程开放留后续范围，认证代码的本机兼容结果随原整包报告保存。

## L2-GF-001 与 ADP FDE 关闭复验

- SQL046 以成果关联目标的课程权益判断来源。原失败探针用同一份源码重放，写入返回 403，无成果记录，也无可读详情。数据库中既有的、成果自身科目和权益字段为空的历史记录仍保存，详情与 ZIP 返回 403，列表、复测待办和账号 JSON 导出过滤受限成果。
- 独立本机 SQL 探针保留合成库的受控测试开关，按事务设置 `real` 模式并使用 `learn_web_runtime`。旧目标创建、旧命令重放、解除目标关联、旧详情、ZIP 投影和直读成果表均被拒绝。普通无课目标仍可创建、列表和导出。此检查使用 PGlite 和本机角色。
- 12 项 Learn 及 8 项 Tool 定向回归覆盖 ADP 课程直达、题库和蓝图、旧模考及 Worker、跨应用权限、额度、撤权和迟到结果。另有原失败探针与本机 SQL 角色探针各 1 项，共 22 项通过。范围冻结及 SQL044–046 围栏均继续有效，正式 ADP 开放延期。 [定向结果](./targeted.json) · [SQL 角色探针](./sql-role-probe.test.ts)

## 验证与未决事项

- `python3 zhiqiranxyz/docs/execution/learn/L2-G-F/attempt-02/audit.py --check-builds` 核对原件、归档和留存构建。省略参数时仍可从 Git 和封存报告复核候选。
- `sh zhiqiranxyz/docs/execution/learn/L2-G-F/attempt-02/recheck.sh` 运行 22 项本机复验。过滤范围外的用例不计入本轮通过数。 [原始测试与日志](./raw-targeted.tar.gz)
- `node zhiqiranxyz/docs/execution/learn/L2-G-F/attempt-02/check-admission.mjs` 通过四项准入拒绝检查。新 PASS 只能用于精确 SHA 的 F 前置，缺实际 L1-RELEASE 仍拒绝 L2-I01。 [准入检查](./admission-check.json)
- 正式内容、受众和权利，目标镜像、原生 PostgreSQL 前向迁移与兼容回退、历史数据来源核对、实际 SSO/对象权限、真实模型质量、性能和试点仍待 I/P。真实云调用为 0，I/P 和发布均为 NOT_RUN。 [I/P 移交](../../L2-F08-03/attempt-02/handoff.json)

下一可执行 **`L1-I01-01` 的本地准入核对**。先核对 L1 的实际候选及 `039cd733` 的原 Gate 适用性，清点资源与授权资料。L2-I01-01 等待实际 `L1-RELEASE` 和明确外部授权，届时还须核对本候选是否包含 L1 最终发布修复。
