# L1-I01 正式 I 重跑回执

2026-11-10 北京时间。候选 `e6d92ea4ac5f041dd9814a128cd1a029d99442bc`，运行标记 `fb469c3d5932aa5d39091ffa`。F 从干净检出运行，359 项 Learn、21 项 www、58 组本机 HTTP 检查通过。同 SHA F Gate 和正式 I 准入预检通过。此前专项诊断未附加 OSS 权限，正式重跑在 Anray 提交精确四键绑定后开始。[STS 诊断](./formal-i-sts-diagnosis.md) · [F Gate](../../../../.artifacts/learn-i01-formal-retry.UEcATU/gate.json)

两台上海 SAE 探针校验封存文件摘要后执行。59 条脱敏事件归档于 [SAE 原始日志](../../../../.artifacts/learn-i01-formal-retry.UEcATU/sae-trace.jsonl)，SHA-256 为 `5a1ff3ef87317fbf7939a7591a3695fc9c0cd9eeef938dcf92f79ec1f6e9e431`。

- 写入和读取阶段通过。两次分片中止均返回 204，独立查询均返回 `404 NoSuchUpload`。私有 HEAD、GET、Range 以及匿名、越权、无效令牌和受限会话的拒绝对照符合预期。
- 两个工作负载各自换取本角色成功，两个跨角色方向返回 `401 AuthenticationFail.NoPermission`。缺失挂载、错误 audience 和错误 subject 的本地身份输入校验均拒绝。
- 读探针凭据于 17:32:42 到期。过期后实际请求返回 `403 InvalidAccessKeyId`，请求 ID `6AF2E4BCDA872C3233779092`。脚本只接受 `SecurityTokenExpired`，因此记录 `EXPIRED_DENIAL_UNPROVEN` 并在换取新凭据前退出。阿里云文档也列出 STS 过期可触发该错误。[OSS 403 错误说明](https://www.alibabacloud.com/help/en/oss/user-guide/http-403-error-code)
- 清理阶段验证对象归属和内容后，精确删除本轮两条样例，均返回 204。新操作会话逐一查询四个固定键，均返回 `404 NoSuchKey`。两台 SAE 探针均已复核为 0 个实例。

默认正式入口运行 11 项，8 项通过。OSS-01 和 STS-01 的第一次封存校验分别超过默认 5 秒用例限制，STS-02 因上文的实际刷新阶段失败。使用同一 SHA、真实日志和完整登记用例，以 30 秒默认超时复验，10 项通过，唯一失败为 STS-02，无跳过。正式 I 准入保持 `BLOCKED`。[机器可读回执](./formal-i-retry-execution.json)

RAM 本人验证完成后回读授权表为空，四键临时绑定解除。最终独立 RDS 会话于 17:40:14 完成，确认本轮测试行无残留、八个 `NOLOGIN` 角色和双向数据库隔离均有效。本机临时凭据文件已清理。

下一候选的[修复补丁](../../../../.artifacts/learn-i01-formal-retry.UEcATU/next-expiry-runner-fix.review.patch)已通过语法检查和 `git apply --check`。补丁要求同一份凭据先在到期前成功读取，再接受已知的两种过期拒绝响应，最后重新换取凭据并验证读取。同时为正式 I 配置 30 秒单用例超时，覆盖首个用例校验封存文件的耗时。补丁尚未应用到本轮候选。
