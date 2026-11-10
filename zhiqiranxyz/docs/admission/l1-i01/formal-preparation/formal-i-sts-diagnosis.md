# L1-I01 STS 跨角色诊断

2026-11-10 北京时间。在上海复用两台 SAE 轻量版 RRSA 探针。开始前，RAM 策略 `learn-i01-run-2749e01` 的授权管理表为空。本阶段仅调用上海私网 `AssumeRoleWithOIDC`，未附加临时 OSS 权限，未调用 OSS 或 RDS。每个工作负载先请求本角色，再以同一个挂载身份请求另一角色。探针只输出 HTTP 状态、错误码、角色匹配布尔值和请求 ID。

| 来源 | 目标 | HTTP | 结果 | 请求 ID |
| --- | --- | --- | --- | --- |
| 读探针 | `learn-i01-read` | 200 | 角色匹配 | `01A1C4A6-7C44-5D3F-A507-E492EE4EE22D` |
| 读探针 | `learn-i01-oss-ops` | 401 | `AuthenticationFail.NoPermission` | `01A1C4A6-7CA2-5A22-A297-7F15C4BFED47` |
| 操作探针 | `learn-i01-oss-ops` | 200 | 角色匹配 | `01A1C4A5-C887-5DE5-8BEE-B13B75B6B682` |
| 操作探针 | `learn-i01-read` | 401 | `AuthenticationFail.NoPermission` | `01A1C4A5-C942-57CB-9B65-E74FB87E50F2` |

前一候选的探针只将 400 和 403 纳入预期拒绝，因此把 401 误报为 `FOREIGN_ROLE_ACCEPTED`。新候选 `e6d92ea4ac5f041dd9814a128cd1a029d99442bc` 在检查前记录脱敏结果，允许实测的 401 和精确错误码组合，并继续拒绝跨角色返回 200。OSS 请求签名同时修复了 `urllib` 为带请求体的请求补写 Content-Type 所造成的不一致。

诊断完成后，两台探针均恢复为 0 个运行实例。此回执独立于新候选的正式 I 运行结果。

候选 `e6d92ea` 从干净检出完成完整 fixture F，359 项 Learn、21 项 www、58 组本机 HTTP 检查通过，F 云端调用为 0。F 封存 SHA-256 为 `1a4f190858aa8468e93f4de95eb9589c602a90f8b8f8e359a9942a544b94332d`。同 SHA 的 `L1-G-F` 已绑定，正式 I 准入预检返回 `ADMISSION_VALIDATED_NOT_RUN`。[新 F Gate](../../../../.artifacts/learn-i01-formal-retry.UEcATU/gate.json)
