# L1-I02-02 RV07 管理端回读修复的 A 批重跑审批

候选 `0f8698f6f4db504e36d25faa10751deb1c2098e8`，计划 SHA-256 `7ab548a890f7ab6f26fe4e2692cdf9d55d8d4564ea3c072d1e4991051a7d00a2`。仅申请 A 批。该候选真实联调为 `NOT_RUN`，批准为 `NOT_GRANTED`。B、C 各自待批。[冻结计划](../../../../.artifacts/learn-i02-02-rv07-readback-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/plan.json) · [同 SHA F Gate](../../execution/learn/L1-I02-02/attempt-09/f-gate.json) · [本机回执](../../execution/learn/L1-I02-02/attempt-09/report.md) · [逐文件审批索引](./rv07-readback-a-retry-index.json) · [上一轮实测及清理](../../execution/learn/L1-I02-02/attempt-08/report.md)

预览请求写入和管理端回读使用同一个带身份的事务。登记页仍使用已有的 30 秒局部上限。本次沿用原 A 批 SQL 语句、对象键及权限模板。控制与初始化 SQL 的集合摘要为 `98105848c6aff974cf2fccff2402ac2d8371755c552d144ec86498f8d785bb57`。含正式用例内联 SQL 源文件的集合摘要为 `3182a34c8c4f3597169cb069a3f7493794fb971a91738fd9cf25e7cb4c9096d0`，两份源文件因诊断接线更新摘要，内联 SQL 字节保持一致。继续绑定 L1-I02-01 候选 `23f1dfd` 的正式通过及清理回执。[只读预检](../../../../.artifacts/learn-i02-02-rv07-readback-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/preflight.sql) · [初始化](../../../../.artifacts/learn-i02-02-rv07-readback-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/initialize.psql) · [清理](../../../../.artifacts/learn-i02-02-rv07-readback-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/cleanup.sql) · [独立复核](../../../../.artifacts/learn-i02-02-rv07-readback-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/reconcile.sql)

| 范围 | 申请的操作 |
| --- | --- |
| 非生产 RDS | 从本机既有白名单以 `verify-full` 连接，先核对 TLS、临时名称、八个 `NOLOGIN` 角色和双向 CONNECT 隔离。通过后仅创建、初始化和写入 `learn_i0202_a`。临时登录限 `learn_i0202_a_owner`、`learn_i0202_a_web`、`learn_i0202_a_conversion`、`learn_i0202_a_worker`。按原方案授予和撤回成员资格。 |
| 上海私有 OSS `zhiqiranxyz` | 固定前缀 `learn/i02/l1-i02-02-01/a/` 下的 `preview-a.pdf`、`preview-b.pdf`、`preview.docx`、`preview-encrypted.pdf`、`preview-invalid.pdf` 五个输入和 `learner.zip` 唯一输出。先签名确认版本控制关闭、六键均返回 404，再以禁止覆盖方式上传五件输入，核对长度与 SHA-256。 |
| RAM 与 STS | 使用既有非生产签发身份 `zhiqiranxyztest`。临时操作身份可查询版本状态、读六键、写五件输入和按归属删六键。Web 只读指定对象，转换只读五件输入，打包只读 DOCX 且只写 ZIP。四套短时 STS 到期时间受批准截止约束，签发所需临时 AccessKey 用完即删。[原权限模板](../../../../.artifacts/learn-i02-02-rv07-readback-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/oss-a.json)，SHA-256 `e7b54409b92e4b7499ea406cb0bfa79201873393f384c7ea87d546d18c86a13a`。 |

建议 T0 为批准消息发出的北京时间，授权时窗为 60 分钟。

1. 从 T0 起做 RDS、签名 OSS 和 RAM 只读预检。确认通过后创建临时资源并写入样例。初始化客户端最多 **7 分钟**，任何先决条件不符即停止后续写入。
2. 正式 runner 最多 **30 分钟**，最迟在 **T+40 分钟**停止。执行 PRE、RV01、RV02 和 RV07。核对请求写入及回读、有效 PDF 和 DOCX 的 PNG 登记、访问控制、三个负例和 ZIP。归档 `file-review-diagnostics.jsonl` 与 `preview-diagnostics.jsonl` 的脱敏字段，未产生时登记为 `NOT_EMITTED`。提交阶段遇到连接中断时先查临时库状态，保留提交结果未知的情形。现有 PostgreSQL 驱动在本机硬断连检查中出现未捕获异常，正常链路重跑中若进程提前退出，保留当时证据和临时库状态，然后清理。
3. 至少预留最后 **20 分钟**清理和独立复核。停 runner 并关闭连接。以对象台账和摘要为依据清理六个键，另开签名客户端确认均为 404。按归属删除临时库、四个登录和临时 RAM 授权，另开只读会话核对原八个角色及双向 CONNECT 隔离，验证旧 STS 被拒并移除本机临时凭据。

本单范围是本机 runner 接入既有非生产 RDS 和 OSS。正式及开发库的业务数据、部署和发布属于本单范围之外。
