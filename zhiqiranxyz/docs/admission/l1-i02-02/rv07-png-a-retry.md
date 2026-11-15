# L1-I02-02 RV07 管理端取页修复的 A 批重跑审批

候选 `c89cd5fa99590a071ef39bf62008fd4bd17b1e5f`，计划 SHA-256 `44ba1b4d9e289711d5e8ff96a1bb0e09f8bc7ea2a69f646848310c1ab332ef4d`。本单只申请 A 批。新候选真实联调为 `NOT_RUN`，批准为 `NOT_GRANTED`。B、C 待单独批准。[冻结计划](../../../../.artifacts/learn-i02-02-rv07-png-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/plan.json) · [同 SHA F Gate](../../execution/learn/L1-I02-02/attempt-11/f-gate.json) · [本机复验](../../execution/learn/L1-I02-02/attempt-11/report.md) · [逐文件索引](./rv07-png-a-retry-index.json) · [上一轮实测与清理](../../execution/learn/L1-I02-02/attempt-10/report.md)

管理端取页只在 PNG 数据库语句期间设置 30 秒事务局部超时。成功后恢复原值，再运行归档查询。失败时由事务回滚恢复设置。本次增加的数据库语句为读取 `current_setting('statement_timeout')`，以及用 `set_config('statement_timeout',$1,true)` 设置和还原。取页业务 SQL、控制 SQL、初始化 SQL 和内联用例 SQL 保持原内容。控制与初始化集合摘要为 `98105848c6aff974cf2fccff2402ac2d8371755c552d144ec86498f8d785bb57`，含用例源文件的集合摘要为 `f4d79e7ccb4a34496ee587d4abe98a850f5898e53fe39e38df588507bc9bac95`。继续绑定 L1-I02-01 候选 `23f1dfd` 的通过及清理回执。[只读预检 SQL](../../../../.artifacts/learn-i02-02-rv07-png-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/preflight.sql) · [清理 SQL](../../../../.artifacts/learn-i02-02-rv07-png-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/cleanup.sql) · [独立复核 SQL](../../../../.artifacts/learn-i02-02-rv07-png-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/reconcile.sql)

| 范围 | 申请的操作 |
| --- | --- |
| 非生产 RDS | 当前本机既有白名单，通过 `verify-full` 核对 TLS、临时名称、八个 `NOLOGIN` 角色和双向 CONNECT 隔离。通过后只创建、初始化及写入 `learn_i0202_a`，登录限 `learn_i0202_a_owner`、`learn_i0202_a_web`、`learn_i0202_a_conversion`、`learn_i0202_a_worker`。沿用成员资格和撤回脚本。 |
| 上海私有 OSS `zhiqiranxyz` | 只使用 `learn/i02/l1-i02-02-01/a/` 下的 `preview-a.pdf`、`preview-b.pdf`、`preview.docx`、`preview-encrypted.pdf`、`preview-invalid.pdf` 和 `learner.zip`。先签名确认版本控制关闭、六键均为 404，再禁止覆盖地上传五件输入，并回读摘要。 |
| RAM 与 STS | 原非生产签发身份 `zhiqiranxyztest`。操作身份查询版本状态、读六键、写五件输入及按归属删六键。Web 只读指定对象，转换只读五件输入，打包只读 DOCX 且只写 ZIP。四套短时 STS 截止受批准时窗约束，临时签发 AccessKey 用完即删。[原权限模板](../../../../.artifacts/learn-i02-02-rv07-png-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/oss-a.json)，SHA-256 `e7b54409b92e4b7499ea406cb0bfa79201873393f384c7ea87d546d18c86a13a`。 |

建议 T0 为批准消息发出的北京时间，时窗为 **60 分钟**。

1. 从 T0 起完成 RDS、签名 OSS 和 RAM 只读预检，全部通过后写入。初始化客户端最多 **7 分钟**。
2. runner 最多 **30 分钟**，最迟于 **T+40 分钟**停止。执行 PRE、RV01、RV02、RV07，验收管理端列表回读、PDF 和 DOCX 页登记、管理端逐页 `200 image/png` 及 PNG 签名、401／403、负例和 ZIP 清单及 SHA-256。归档 `file-review-http.jsonl` 的状态码、内容类型、受控错误码和 PNG 签名结果，并关联 `file-review-diagnostics.jsonl` 和 `preview-diagnostics.jsonl`。若 runner 提前退出，先保留脱敏日志和临时库只读回查，再清理。
3. 至少留最后 **20 分钟**清理并独立复核。按台账与摘要删除对象，另开签名客户端确认六键为 404。移除临时库、登录、RAM 授权和本机临时凭据，另开只读会话复核原角色与双向 CONNECT 隔离，核验旧 STS 被拒。

本单授权目标为既有非生产 RDS、OSS 与临时 RAM 权限。
