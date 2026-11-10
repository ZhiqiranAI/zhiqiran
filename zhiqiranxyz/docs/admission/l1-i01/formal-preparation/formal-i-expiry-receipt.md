# L1-I01 凭据到期复验

2026-11-10 北京时间。候选 `884a85bec72050d94a1e1c4df195fac63feb79df` 应用了 STS-02 补丁，并把正式 I 默认单用例超时设置为 30 秒。F 从干净检出通过，包含 359 项 Learn、21 项 www 和 58 组本机 HTTP 检查。同 SHA F Gate 已绑定，I 准入预检通过。[同 SHA F Gate](../../../../.artifacts/learn-i01-expiry.HZOgYt/gate.json)

正式 I 运行标记 `a7ea90b325f2e79e7c3f1536`。两台上海 SAE 探针分别校验七个文件后执行，探针脚本 SHA-256 为 `9949fe16fd7131e474610ac79907395a38ec0addbc86db1663c0c490c5741eb3`。RAM 暂时将既有四键策略绑定到操作角色。写入与读取阶段已归档。[写入日志](../../../../.artifacts/learn-i01-expiry.HZOgYt/seed.jsonl) · [读取日志](../../../../.artifacts/learn-i01-expiry.HZOgYt/read.jsonl)

读探针以本轮同一份凭据先后进行到期前、到期后读取，随后换取不同的新凭据读取同一个对象。旧凭据到期时间为 18:11:11。换新前后的成功读取均验证了对象内容与本轮归属标记。

| 对照 | 北京时间 | 实际结果 | OSS 请求 ID |
| --- | --- | --- | --- |
| 旧凭据到期前 | 17:56:11.518 | `200` | `6AF2EA3B7790E43437DC762A` |
| 同一凭据到期后 | 18:11:13.072 | `403 SecurityTokenExpired` | `6AF2EDC1B600103234FAEF03` |
| 换取新凭据后 | 18:11:13.243 | `200` | `6AF2EDC1EDD5C33636030C5C` |

五个云端阶段均通过，62 条原始脱敏事件的 SHA-256 为 `5a00baca9b6270de134eae2bafd0d03559152b334589fd024dbbccab97cc6c33`。[完整 SAE 日志](../../../../.artifacts/learn-i01-expiry.HZOgYt/sae-trace.jsonl)

操作角色核对归属后只删除本轮两条样例，均返回 204。另一个独立操作会话逐个读取四个固定键，均返回 `404 NoSuchKey`。两台 SAE 探针复核为 0 个运行实例，RAM 临时绑定解除后授权表为空。[解绑截图](../../../../.artifacts/learn-i01-expiry.HZOgYt/ram-authorization-table-empty.jpg)

同 SHA 的正式入口以候选内置的 30 秒默认配置执行，11 项全部通过，无跳过，结果为 `PASS_I`。18:16:00 完成独立 RDS 只读复核，本轮测试行无残留，八个 `NOLOGIN` 角色和双向数据库隔离均有效，本机临时凭据文件已移除。候选的正式 I 准入为 `READY`。[机器可读回执](./formal-i-expiry-execution.json)
