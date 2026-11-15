# RV04 材料签认、候选冻结与同 SHA F 复核

2026-11-12（Asia/Shanghai）。逐件读回 D02、D06、D16 的 62 件文件和 SHA-256，逐条核对 93 个发放用途和 206 个站内内容块。现有正式许可已确认 0 件。清单逐用途列出权利签字人、教学复核人、首批发布负责人和独立审阅者应确认的内容及待填写证据。实名和授权资格待项目负责人登记。[许可签认清单](../../../../admission/l1-i02-02/rv04/material-signoff.md) · [候选读回](./evidence/material-readback.json)

| 课次 | 初始必需用途 | 可替代安排 |
| --- | ---: | --- |
| D02 | 10 | 9 项可用获准等效件，1 项清单重生成。另发的 M05、M04 和对应课件须保留 C 环节及 G-V0 检查点。 |
| D06 | 29 | 14 项可用获准等效件，11 项须按正常与分支输入成组复核，4 项清单重生成。R01 仍限 X01，并在检查后另发。 |
| D16 | 16 | 10 项原件按当前基线固定，5 项可用获准等效件，1 项清单重生成。原件许可缺失时另立十件整组基线，保留 2 PDF、2 DOCX、6 TXT 和证据关系。 |

从 `1822acc71a5d195ca374c0531c3b7bac1fff5639` 单独切出本地候选 `e98b0e1d2f65397a961787b672ff5483ef4d7da8`。只纳入上一轮经核验的五个 RV04 文件，逐文件对照 attempt-21 SHA-256；原业务代码、真实材料和来源围栏沿用父提交。候选的工作树已复核为干净。增量 Git bundle 可在拥有父提交的本地仓库恢复同一提交。[候选增量包](./candidate.bundle) · [定向验收](./evidence/scoped/vitest.json)

同一 SHA 的完整 `L1-F08` 通过类型检查、383 项 Learn 测试、21 项 WWW 测试、构建和 58 组 HTTP/浏览器检查。首次运行有 8 项既有原生转换用例因外层沙箱拒绝 `/bin/ps` 失败。保留 F 启动器的 fixture 与断网约束，获准在本机复验后通过。归档中的冻结包已在干净候选上用 `verifyFrozen` 重新校验，结果为 `PASS_FROZEN_SOURCE_AND_EVIDENCE_ONLY`。同 SHA F Gate 复核材料已备，签字栏和正式结论保持待填。[F runner](./evidence/f-complete/receipt.json) · [冻结包核验](./evidence/f-frozen-check.json) · [F Gate 待复核单](./f-gate-review.json)

独立准入草案已记录 L1-I02-01 前序回执及 21 份摘要复核、PRE/RV04 断言、最小身份、两个 PDF 和六个 ZIP 的逻辑对象、时窗与清理。当前导入入口仅限本地合成课程和 PGlite，正式候选 SHA、正式 runner、许可、实际资源和时窗均待确认。正式 RV04 和 `L1-G-I` 保持 `NOT_RUN`。本轮未连接 RDS/OSS，ECS、A 批和 D1-0 跳过，N-B 和 RV06 原回执保留。[独立准入准备](../../../../admission/l1-i02-02/rv04/independent-admission.md)
