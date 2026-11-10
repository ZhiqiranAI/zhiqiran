# 上海私有 OSS 固定样例审批单

状态 `APPROVED_EXECUTED`。Howell 执行，Anray 审批。目标是上海账号内私有 Bucket `zhiqiranxyz`，数据请求固定使用 `https://zhiqiranxyz.oss-cn-shanghai-internal.aliyuncs.com`。复用已通过 STS 的 SAE 轻量版 `learn-i01-read`。本机演练为 `PASS_OFFLINE_OSS_REVIEW`，真实固定样例为 `PASS_FIXED_FIXTURE_OSS_PROBE`，正式 I 准入为 `BLOCKED`。审批将实例时段收紧至 10 分钟，实际包摘要和结果见[执行回执](./oss-execution-receipt.md)。下文保留审批前的估算和原始包摘要。

| 本轮精确对象键 | 固定内容 | 预期结果 |
| --- | --- | --- |
| `learn/i01/l1-i01-20261110-01/owned/fixture.txt` | `L1-I01 private OSS fixture` 加末尾换行，27 字节，SHA-256 `4b34f53f1eeaf8bb554d246b5af5a95846e8f3e31348336201db35f6c164ff91` | 读角色 HEAD 200、GET 200 且内容一致、`Range: bytes=0-5` 返回 206、`Content-Range: bytes 0-5/27` 和 `L1-I01`。同一个对象匿名 GET 返回 403 `AccessDenied` |
| `learn/i01/l1-i01-20261110-01/deny/known.txt` | `L1-I01 private denial canary` 加末尾换行，29 字节，SHA-256 `83863fc4bd0a1f8e65c139c1663bab45438c28ff4ae2762cd29bfad5589f0596` | 操作角色先 GET 200 并核对本轮标记和内容，随后读角色 GET 403 `AccessDenied`。404、签名错误、令牌错误或超时均不算权限拒绝通过 |

对照对象纳入这张审批单的创建和清理范围。较早的 [OSS 草案](./oss-sts-probe-draft.json) 仍适用于取消上传、分片和其余正式 I 用例。两个对象合计 56 字节，均继承私有访问设置。

| 待批准项 | 范围 |
| --- | --- |
| O1 · SAE 和 RAM | 给现有 `learn-i01-read` 部署下表读包，沿用现有信任与 `oss:GetObject`，资源仍为 `fixture.txt`。拟新建上海专用命名空间及应用 `learni01ossops`，绑定新 RAM 角色 `learn-i01-oss-ops` 和自定义策略 `learn-i01-oss-ops-policy`。独立命名空间避免读探针继承写权限。操作角色只信任原上海 Provider 的一个 issuer、audience 和预期主体 `system:serviceaccount:sl-1786229472300889-cn-shanghai-learni01ossops:sae-oidc-sa`。主体按读探针结果拟定，执行前查重并在实例中回读匹配。权限仅包括目标 Bucket 的 `oss:GetBucketVersioning`，以及上述两键的 `oss:GetObject`、`oss:PutObject` 和 `oss:DeleteObject`。两应用各最多 1 个轻量版 1 vCPU／2 GiB 实例，使用现有 `zhiqiran_vpc`、`zhiqiran_vSwitch`、安全组 `learn-i01-probe`，保留原私网边界。权限草案见下表 |
| O2 · 固定样例上传与读取 | 核对 Bucket 归属、私有 ACL、阻止公开访问、版本控制从未开启、无影响清理的保留限制。执行窗口内预留两键给本轮，避免其他写入。操作探针确认两键 HEAD 404，再用 `x-oss-forbid-overwrite: true` 和 `Content-MD5` 各上传一次，随后 GET 核对内容和本轮随机标记。读探针执行表中五个请求。遇到占用、409、主体不符或网络不通时停止推进。禁止覆盖只在版本控制从未开启时生效。 [PutObject](https://help.aliyun.com/zh/oss/developer-reference/putobject) · [GetBucketVersioning](https://help.aliyun.com/zh/oss/developer-reference/getbucketversioning) |
| O3 · 精确删除、复核和停机 | 仅删除 GET 同时匹配本轮随机标记与样例字节的精确键。删除前再查版本控制状态。上传或删除结果未知时，先查精确键，按实际归属对账。成功删除后另起进程取得新的 STS 凭据，用只读命令确认两键各返回 `404 NoSuchKey`。任一失败均登记键、请求 ID 和剩余状态。两应用均停机并回读 0 个运行实例，解除本轮操作角色的策略绑定，保留配置和审计。 [DeleteObject](https://help.aliyun.com/zh/oss/developer-reference/deleteobject/) |

批准范围为 O1–O3。对象权限限上表两键，Bucket 权限限版本控制查询。取消上传、分片、对象版本处理、桶配置变更和正式库均为独立范围。

执行时窗按北京时间。建议从本次批准起 60 分钟，前 30 分钟用于只读复核与准备 O1，后 30 分钟用于已就绪实例和数据验证。单个实例从启动到停机不超过 30 分钟，最后 10 分钟预留清理、核对和停机。若在前 30 分钟内未就绪，停止推进并登记。建议合计审批上限 **¥2**。按上海首档默认服务器的计算单价，两实例均运行满 30 分钟，计入每实例 20 GiB 磁盘的保守计算估算约 **¥0.223**。正常路径 20 次 OSS 请求，另预留最多 5 次精确键只读对账，上传共 56 字节，走上海同地域内网，OSS 预计 **低于 ¥0.01**。实际以启动表单和账单为准。 [SAE 计费](https://help.aliyun.com/zh/sae/product-overview/billing-new) · [OSS 请求计费](https://help.aliyun.com/zh/oss/api-operation-calling-fees) · [OSS 计费示例](https://help.aliyun.com/zh/oss/billing-examples)

| 本机交付物 | SHA-256 |
| --- | --- |
| `oss-reader.review.zip` | `391d42501b6b1d52794cee1a67c5fe3f3bd3bd6a6efdfb25b60f18c1173e6dfb` |
| `oss-operator.review.zip` | `3b6c0d750a3786e472c502b056f07b5b2b1dc9bce832277b3256db8b16070cc7` |
| `operator-trust.review.json` | `568de0ab8b0428b672191d05732176f91f6617d3dccef0e8fc517ed14fbc1b72` |
| `operator-policy.review.json` | `34a34439ea1980c667b4063dd03b18da3b3b7f1696c850718730e433d26dde9f` |

产物位于 `zhiqiranxyz/.artifacts/learn-i01-rrsa/oss-review/`。两个包均沿用 `python3 probe.py serve` 作为启动命令。待批准后在相应 Webshell 中运行 `python3 oss_probe.py <phase> --live --nonce <本轮32位十六进制标记> --until <批准结束的Unix秒>`。先记录本轮标记，再依次执行操作探针 `seed`、读探针 `read`、操作探针 `cleanup`、新进程 `verify`。两包的身份绑定不同。每阶段各换取一次 15 分钟 STS 凭据，仅保留时间、HTTP 状态、请求 ID 与核对结果。即使读取阶段失败，只要曾尝试写入，也进入归属核对与清理。服务端删除复核使用两个精确键的查询结果，遇到 403 或其他错误时登记为未确认。

本机演练运行 ZIP 内实际入口并替换网络传输。检查了阿里云 V4 规范化请求摘要、角色和时窗限制、版本控制启用时拒绝写入、同名对象保护、未知 PUT 结果的归属复核、匿名及越权拒绝、清理和新进程复核。 [OSS V4 签名](https://help.aliyun.com/zh/oss/developer-reference/recommend-to-use-signature-version-4/)
