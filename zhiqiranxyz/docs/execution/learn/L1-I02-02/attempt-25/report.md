# RV04 独立 runner 本地验证

2026-11-12（Asia/Shanghai）。从 `fe8175e8043137eb98eb3361ddd6cf5291196f08` 冻结本地候选 `bbb06edef34331b68ecae383e11c42379646760e`。通过 `--local-run` 从合成准入进入 PRE 和 RV04 两个断言，结果为 `PASS_RV04_LOCAL_SYNTHETIC`，本地清理通过。[候选增量包](./candidate.bundle) · [本地 runner 回执](./evidence/local-run/receipt.json) · [归档摘要](./receipt.json)

| 验证阶段 | 本地结果 |
| --- | --- |
| PRE | 当前候选、时窗和合成许可包匹配。A/B 的 PDF 与源摘要校验通过。检查两在课班与一结课班、分权身份、两个 PDF 键和六个预留 ZIP 键，初始存储为空。 |
| A 已批、B 为草稿 | 三班取得 A PDF 和 A ZIP，导入 B 草稿后 A 继续可取。用 A 的派生件准备新候选被拒绝。 |
| B 源已发布、B 文件待批 | 三班使用 A PDF 和 ZIP 原链接发起 GET、HEAD、Range，均收到 403。A PDF 和三份旧 ZIP 的存储摘要保持一致。缺审批的必需件无法发布。经专用测试课的临时可选绑定，三班请求待批 B 原件返回 403，ZIP 申请被拒且未产生新作业。 |
| B 独立审批后 | 三班取得 B PDF 和 B ZIP，B PDF 的 HEAD/Range 返回 200/206。六个实际 ZIP 输出均匹配预留作业 UUID、对象键和首次代次，校验条目 SHA-256、CRC 及清单。A 链接继续拒绝。 |
| 访问反例和清理 | 跨班、匿名及关闭结课访问均被拒绝。结课班在 A/B 下载各阶段保持归档，在线转换调用为 0。本地 PGlite 已关闭，临时工作区已删除。 |

归档包含 66 条 HTTP 事件、两次合成许可导入、两次独立审批、三次待批 ZIP 拒绝和六份 ZIP 结果。输入包为本轮合成快照，复跑时重新生成带有效时窗的包。[事件日志](./evidence/local-run/events.jsonl) · [合成输入包](./evidence/synthetic-packet.tar.gz)

类型检查通过。RV04 准入 CLI 17/17，含正式 profile 调用本地 runner 被拒、入口互斥及误用旧本地 F Gate 被拒。应用回归 23/23，含下载 16 项、既有 RV04 本地验收 5 项、N-B/N-C 准入 2 项。[准入回归](./evidence/admission.tap) · [应用回归](./evidence/regression.vitest.json)

D02 真实 A/B 继续待签，B 送审 PDF SHA-256 为 `e187867995398bc382d87e39b40c295fccab69db6af21eab9f8cd06ced24027c`。正式候选、正式同 SHA F Gate、真实 runner、实际资源、前置准入、时窗和清理授权待补。正式 RV04、L1-G-I 均为 `NOT_RUN`，本轮 RDS/OSS 连接数为 0，跳过 ECS、A 批和 D1-0。[缺项清单与复跑命令](../../../../admission/l1-i02-02/rv04/local-runner.md) · [N-B 原回执](../attempt-15/receipt.json) · [N-C 原回执](../attempt-14/receipt.json) · [RV06 专项原回执](../attempt-18/receipt.json)
