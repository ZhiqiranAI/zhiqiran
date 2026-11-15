# RV04 独立离线准入校验

2026-11-12（Asia/Shanghai）。已在 L1 隔离候选 `fe8175e8043137eb98eb3361ddd6cf5291196f08` 实现 `L1-I02-02/RV04` 独立校验和 `--validate-only` 入口。父提交为 `e98b0e1d2f65397a961787b672ff5483ef4d7da8`。源码与测试已绑定干净候选，增量包可在拥有父提交的仓库恢复。旧 N-B/N-C 校验逻辑、历史检出和回执保持原样；新候选的旧清单仅重新绑定共享 `verify.mjs` 的文件摘要。[离线入口和包字段](../../../../admission/l1-i02-02/rv04/offline-validator.md) · [候选增量包](./candidate.bundle)

| 校验 | 本机结果 |
| --- | --- |
| 合成正例 | 输出 `ADMISSION_VALIDATED_NOT_RUN`，精确绑定本候选 SHA 和 `SYNTHETIC_OFFLINE`，正式结果 `NOT_RUN` |
| 许可及摘要 | 未签许可、缺签认、改动 PDF 字节、改动源字节及许可源摘要不符均拒绝 |
| 候选与时窗 | 根候选 SHA 不符、缺少开始时点均拒绝 |
| Gate 边界 | 用真实归档的 `e98b0e1` 本地 Gate 模拟两种准入均拒绝；同 SHA 的本地 scope 也拒绝。合成 Gate 即使写正式 scope 仍不能进入正式校验 |
| 精确范围与模式 | ZIP 精确键不符、合成材料使用 real 模式、直接请求正式执行均拒绝 |
| N-B/N-C 回归 | 两组历史入口测试通过，旧 reader、旧 scope、旧前序文件及其他清单项一致 |

新命令行测试 **15/15**，N-B/N-C 回归 **2/2**。本轮仅验证本机包校验，未签发新 F Gate。真正的 RV04 runner、正式候选 SHA、A/B 许可、实际资源/角色、预检、CA、时窗和批准仍待补。校验器读取归档签认与授权依据并校对摘要，签字真实性和资格仍由正式准入复核人确认。[命令行 TAP](./evidence/rv04-cli.tap) · [旧入口回归](./evidence/legacy-nb-nc.vitest.json)

D02 A/B 的 PDF 和源文件均与已归档哈希一致。本轮回填本地读回证据，新增正式签认 0 项。现有 A 证据只支持原受限来源导入，尚未确认 A 无法获准，A′ 保留为条件替代。B 送审字节保持原 SHA-256。历史签认包保持原样，新增复核记录列出每版仍缺的权利、内容、发布和独立审阅凭据。[A/B 签认复核](../../../../admission/l1-i02-02/rv04/d02-guide/signoff-readback.json)

正式 RV04 和 `L1-G-I` 为 `NOT_RUN`。未连接 RDS/OSS，ECS、A 批和 D1-0 跳过。N-B 与 RV06 原回执保留。
