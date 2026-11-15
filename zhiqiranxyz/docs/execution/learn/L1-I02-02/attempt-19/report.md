# L1-I02-02 / RV04 本地验证回执

2026-11-12（Asia/Shanghai）。候选 `1822acc71a5d195ca374c0531c3b7bac1fff5639`。普通合成课程的预制文件路径 `PASS_LOCAL_SYNTHETIC`，RV04 正式联调 `NOT_RUN`，L1-G-I `NOT_RUN`。本轮在干净候选上复核同 SHA `L1-G-F PASS`、冻结包和源摘要。回归使用本地 PGlite、内容寻址文件存储、应用路由和 ZIP Worker，测试文件已从候选移除。[机器回执](./receipt.json) · [F Gate 核验](./evidence/f-gate-check.json) · [测试结果](./evidence/vitest.json)

| 场景 | 结果 |
| --- | --- |
| A 版基线 | 两个在课班和一个已获准的结课班取得旧 PDF 和 ZIP，6 次 HTTP 200。结课班从 A 版基线到 B 版批准始终保持归档。 |
| B 版草稿及生效 | B 版仅为草稿时，重用旧派生件准备候选被拒，旧的已发布 PDF 与 ZIP 仍可读。B 版源材料一发布、尚未登记新 PDF 时，三班原链接均返回 403。 |
| 旧件及待批新件 | 三班复用旧 PDF、旧 ZIP 的原链接，GET、HEAD、Range 共 18 次均返回 403。读回本地存储，旧 PDF 和三个旧 ZIP 字节哈希保持一致。三班待批新 PDF 返回 403，三个新 ZIP 申请均为 `ACCESS_DENIED`。 |
| B 版独立审批后 | 三班取得新版 PDF 和 ZIP，6 次 HTTP 200。新版 PDF 内容哈希与审批目标相符，ZIP 的 CRC、清单和内含 PDF 哈希校验通过。三班旧链接仍返回 403。跨班、关闭结课访问均返回 403，匿名返回 401。 |
| 在线生成路径 | 用合成渲染端口通过生成器登记 PDF 后，候选审批返回 `CURRENT_FILE_REVIEW_REQUIRED`。文件审核停在 `prepared`、页数为 0，尝试批准返回 `PREVIEW_REQUIRED`。两个数据库拒绝均为 SQLSTATE `23514`，三班访问均返回 403。 |
| 三样章受控范围 | 模拟 `local_controlled` 来源与课程，确认预制 PDF 未被生成器登记，仍触发 `CURRENT_FILE_REVIEW_REQUIRED`。现有受控版本的正式准入保持关闭。 |

回归共记录 57 次 HTTP 响应和 6 个经 CRC 与清单检查的 ZIP。预制 PDF 为合成字节，编辑者 `manager`、独立审阅者 `reviewer`、发布者 `publisher` 分别执行候选准备、审批、发布。审批前从本地存储读回文件并核对哈希。审批依据为 `LOCAL_FIXED_BYTES_INSPECTED:<SHA-256>`，回读候选摘要、目标指纹、条件摘要、受众、用途及审批 nonce。源材料、两版 PDF、六份 ZIP、链接、角色及请求结果见原始事件。[原始事件](./evidence/local-events.jsonl) · [复跑入口](../../../../admission/l1-i02-02/rv04/README.md)

正式切片需登记独立 RV04 入口、复核实际候选同 SHA F Gate 及 L1-I02-01 前置回执、冻结精确 RDS/OSS 资源与清理范围、绑定批准时窗。在线生成文件和受控课程的 PDF/DOCX 还需 rendered 页图、逐页阅览和审核确认，在线预览后置期间对应的正例保持 `NOT_RUN`。首批正式材料需确认是否具备独立许可和适用的交付、审批入口。本地链接证据覆盖应用下载路由，真实 RDS、私有 OSS 和实际目标配置仍待验。[独立准入草案](../../../../admission/l1-i02-02/rv04/admission-draft.json)

本轮跳过 ECS 与临时购机。N-B 和 RV06 原回执按原范围保留，A 批未重跑，D1-0 继续后置。[N-B 原回执](../attempt-15/report.md) · [RV06 原回执](../attempt-18/report.md)
