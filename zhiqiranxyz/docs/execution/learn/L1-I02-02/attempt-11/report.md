# L1-I02-02 RV07 管理端 PNG 取页复现、修复与 F Gate

上轮真实候选 `0f8698f` 已完成列表回读和首份 PDF 的 2 页登记。管理端 HTTP 取页返回 `application/json`，当时只保留了内容类型，无法确定真实 HTTP 状态或错误码。DOCX 和 ZIP 未执行。[真实实测回执](../attempt-10/report.md) · [上一轮取页诊断](../attempt-10/evidence/rv07-http-diagnostic.json)

本机使用原生 PostgreSQL 18.6、原驱动、冻结 SQL 和回环对象存储。让首份已登记 PDF 的管理端取页语句延迟 11.2 秒，旧候选的 10 秒语句超时触发 SQLSTATE `57014`。HTTP 返回 `503`、`application/json` 和脱敏错误码 `DATABASE_UNAVAILABLE`，同时数据库仍保存已登记的 2 页。该结果确认了取页超时这一可复现路径，历史真实触发原因仍为 `UNCONFIRMED`。[基线复现](./evidence/baseline-reproduction.json)

修复仅为取页查询设置 30 秒事务局部超时，成功后恢复原值再做安全归档，失败时由事务回滚恢复。服务端记录取页操作、事务阶段及脱敏数据库错误。正式 runner 记录 HTTP 状态、标准化媒体类型、受控错误码和 PNG 签名结果，响应正文与身份信息留在请求内。

相同延迟下，管理端 PDF 和 DOCX 各 2 页均返回 `200 image/png` 且 PNG 签名正确，查询后超时恢复为 10 秒。未登录返回 `401 AUTH_REQUIRED`，无管理权限返回 `403 ACCESS_DENIED`。三个负例按预期拒绝，ZIP 的完整性、清单和 SHA-256 均通过。[修复后本机回执](./evidence/fixed-native-rehearsal.json)

40 项定向回归及类型检查通过。完整 F 覆盖 Learn 378 项、www 21 项和 HTTP／浏览器 58 组，已核验冻结树并绑定同 SHA F Gate。A 批离线准入只使用合成材料。本机 PostgreSQL 已停机，临时数据已移除，本轮真实 RDS、OSS 和 RAM 调用为 0。[同 SHA F Gate](./f-gate.json) · [定向回归](./evidence/targeted-tests.json) · [本机准入空跑](./evidence/offline-dry-run.json)

新候选真实 A 批为 `NOT_RUN`，批准为 `NOT_GRANTED`。B、C 待单独批准，L1-G-I 为 `NOT_RUN / NOT_ASSESSED`。[A 批审批与时窗](../../../../admission/l1-i02-02/rv07-png-a-retry.md) · [归档回执](./receipt.json)
