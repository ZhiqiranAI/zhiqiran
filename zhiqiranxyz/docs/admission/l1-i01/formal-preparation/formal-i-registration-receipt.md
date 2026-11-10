# L1-I01 正式套件登记与执行回执

2026-11-10，北京时间。基于隔离候选 `ee72b2d`，已在 `codex/l1-i01-postgres-json` 登记正式 I 的 4 个测试文件与 11 个断言 ID。准入校验绑定候选、F 封存摘要、RDS／OSS／SAE 范围和五份操作时窗回执，真实 runner 检查实际返回的断言 ID 和状态。RDS 使用独立管理员事务内切换角色，样例回滚。SAE 使用冻结候选的 Python ZIP 和两个既有 RRSA 身份，目标限四个固定测试键。[当前资源范围](./resource-admission-v2.json)

第一轮 `2749e017e33d451ea6df195572c82104cd81062b` 的完整 F 及同 SHA Gate 通过。正式 I 的准入与 RDS 子集实测 2 项通过、3 项失败，失败分别为准入断言超过 Vitest 默认时限、切换运行角色后 TLS 目录字段可见性、第二条连接超时。16:01:58 独立只读复核通过，无样例或关联安全日志残留，八个 `NOLOGIN` 角色及双向数据库隔离保留。

修正后的候选为 `7bb066d59758457b575aa02890a37ea83d7618b7`。干净工作树完整 F 通过，共 359 项 Learn、21 项 www、58 组本机 HTTP 检查，F 云端调用为 0。封存 SHA-256 为 `58634b7835c1a85dab0c4a3f898be72382d3e4ca1de35bb58162c685f49024fb`，同 SHA 的 `L1-G-F` 已绑定，正式 I 准入预检通过。[F 封存候选](../../../../../.artifacts/learn-i01-formal-candidate/zhiqiranxyz/apps/learn/.artifacts/verify/L1-F08/2026-11-10T08-01-10.395Z-b4fe0e49-59a2-49dd-b015-9073080d7127/l1-candidate.json) · [同 SHA F Gate](../../../../.artifacts/learn-i01-formal-run.JCvTLK/gate.json)

## 本轮执行结果

正式 I 保持 `BLOCKED`。运行标记 `9a8089d7b426e9e7e5d94b1d`。准入与 RDS 两个测试文件的 **5 项全部通过**，包括 `verify-full`、双向跨库登录拒绝、8 个 `NOLOGIN` 角色和运行授权矩阵。16:15:47 独立只读复核确认本轮样例及关联测试行均为 0，两库连接隔离保持有效。详见[机器可读执行回执](./formal-i-execution.json)。

16:30–16:31，两台上海 SAE 探针在私网各自运行同一候选的封存脚本。SAE 文件上传返回 `ServiceUnavailable`，改在实例临时目录分段装载并校验 ZIP 内的全部七个文件。探针脚本 SHA-256 为 `91dc16b5c549d1b7fb43249dd0936192644b7698c6dc6ae61de4c909c56a2c16`。部署配置未更新。

| 断言 | 云端实测与判定 |
| --- | --- |
| OSS-01 | 两条固定样例写入并回读成功。私有 HEAD、GET 返回 200，Range 返回 206；跨键、匿名和受限会话请求返回 403。读阶段随后在 STS 对照失败，未登记为 runner PASS。Range 请求 `6AF2D648BB07A53930409C02`。 |
| OSS-02 | 四键写前均为 404。初始化取消样例的分片上传返回 403 `SignatureDoesNotMatch`，请求 `6AF2D639878BA7363243D6`；未取得 UploadId，上传分片及中止断言没有完成。 |
| OSS-03 | 错误令牌返回 403 `InvalidSecurityToken`，请求 `6AF2D648819FE83332069`；受限会话返回 403 `AccessDenied`。断网注入与真实证据的组合断言未通过 runner 登记。 |
| OSS-04 | 操作探针核对归属标记与内容后，仅删除本轮两条样例，返回 204；新换取的操作会话逐个查询四键，全部返回 404 `NoSuchKey`。独立 STS 请求 `01A1C495-7E13-5FC1-BDB4-099D724D61B4`；四个复核请求依次为 `6AF2D666C0E4A13232C0EF7C`、`6AF2D666B7962F33383B26B2`、`6AF2D666A972D636358677DD`、`6AF2D666C9F5A53539882CD9`。清理通过；完整云端 runner 未运行。 |
| STS-01 | 两个工作负载各自换取本角色成功。读身份尝试操作角色未满足预期拒绝，探针报 `FOREIGN_ROLE_ACCEPTED`。当前脚本在记录该对照的状态码和请求 ID 前退出；不能据错误标签断定已经跨角色取得权限。操作侧反向对照、挂载缺失及声明不匹配测试未完成。 |
| STS-02 | `NOT_RUN`。在前置失败后未开始 900 秒凭据到期与刷新验证。 |

16:32 已在 SAE 分别核实 `learn-i01-read`、`learni01ossops` 都为 **0 个实例**。16:37，Anray 完成阿里云本人验证后，RAM 的 `learn-i01-run-2749e01` 授权表显示「没有数据」，临时绑定已解除。临时策略定义保留为未绑定状态；本轮未修改其他权限策略或角色信任。本机临时数据库凭据文件已删除。

本机复现了分片请求的签名差异：`urllib` 会为带请求体但没有明确 Content-Type 的请求自动添加 `application/x-www-form-urlencoded`，而探针提前计算签名时未包含它。已准备[修复补丁](../../../../.artifacts/learn-i01-formal-run.JCvTLK/next-probe-fix.review.patch)，在签名前设置 Content-Type，并在判定跨角色对照前记录脱敏 HTTP 状态、错误码和请求 ID；本机语法与 `git apply --check` 通过，尚未应用到封存候选。操作角色的当前 RAM 信任已只读回读：单条 `StringEquals`，只包含操作命名空间主体。下轮先用不附加 OSS 临时权限的 STS 对照定位拒绝，再按修复候选重跑受影响的 F，绑定同 SHA Gate 后重跑 I。
