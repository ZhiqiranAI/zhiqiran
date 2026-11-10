# 正式 I 工作负载身份探针

Howell 负责准备、操作和登记。正式目标为私有 OSS Bucket `zhiqiranxyz` 和独立数据库 `zhiqiranxyz`。探针只使用 OSS 测试对象，数据库由本机候选另行访问。当前账号的 SAE 已开通，上海轻量版表单已启用 RRSA，RAM 已核实地域 OIDC 提供商，探针部署待复核，配置状态为 `BLOCKED`。身份交换、OSS 探测和清理均为 `NOT_RUN`。[控制台核对与审批单](./console-readonly-review.md)

## 登录后先核对

1. 在 OSS 概览核对 Bucket 归属、地域、HTTPS 端点、私有访问、Bucket Policy、版本控制、保留策略和加密。上海是本机配置给出的地域线索。出现已存在的测试键、版本保留或其他清理限制时，先调整并复核键或清理范围。
2. 上海轻量版 C1 已完成，地域 OIDC 提供商已登记。隔离 VPC、交换机和安全组按 C2 核对。[SAE RRSA 配置](https://help.aliyun.com/zh/sae/configure-authentication-service)
3. 在 RDS 控制台定位正式库及端点，从实例 SSL 设置取 CA，确定独立管理及运行身份的凭据引用。现有开发连接配置与正式测试库分开注入。实际数据库连接和目录核对归入 `AUTH-RDS`。

## 交付一份可批准的配置差异

- 拟用命名空间为 `learn-i01-read`、`learn-i01-write`、`learn-i01-clean`。地域及账号核定后登记实际完整 ID。每个命名空间仅运行对应的轻量版单实例短时探针。探针固定镜像或代码产物摘要，使用隔离网络和私有出站，停用公网入口、负载均衡和自动伸缩。登记 STS/OSS 端点、资源用量、计费估算和停机时间。
- 绑定 SAE 实际提供的 OIDC provider ARN、issuer、audience 及命名空间 subject，逐一核对实测令牌元数据。按实际 provider 分列信任规则，使用精确匹配。同地域可能复用 provider，角色隔离依靠命名空间及精确信任。每个角色只信任对应命名空间。[SAE RRSA 信任示例](https://help.aliyun.com/zh/sae/configure-authentication-service)
- 用 SAE 注入的角色 ARN、provider ARN 和令牌文件路径对接 Learn 的显式 OIDC 适配器。探针保留交换、到期、刷新和拒绝的脱敏回执。令牌和临时凭据留在所属实例。
- 提交拟新增的 SAE/RAM 资源、策略摘要、资源 ID、操作者和北京时间时窗。首次绑定权限和撤权验证分项审批，批准后才应用。若启用 RRSA 会创建地域共享 provider，单独登记其影响和归属。

以下是[本轮对象草案](./oss-sts-probe-draft.json)对应的最小授权。实际 RAM 策略和探针都绑定完整对象键，分片中止绑定本轮记录的 upload ID。OSS 将 HEAD 和 GET 都映射到 `oss:GetObject`，分片初始化和上传使用 `oss:PutObject`，中止为单独权限。[HEAD 权限](https://help.aliyun.com/zh/oss/developer-reference/headobject/)、[分片 API 权限](https://help.aliyun.com/zh/oss/user-guide/multipart-upload)

| 角色 | 允许的操作 | 对象键范围 |
| --- | --- | --- |
| 读 | `oss:GetObject`，用于 HEAD、GET、Range | 草案中的 `fixture.txt` |
| 写 | `oss:PutObject`；对分片键另授 `oss:AbortMultipartUpload`。如复核需要 `oss:ListParts`，仅对该分片键授予 | 草案中的 `fixture.txt`、`cancel.bin`、`multipart.bin` |
| 清理 | `oss:DeleteObject`；以写入回执和对象状态核对本轮归属 | 草案中本轮实际创建、且审批回执列出的精确键 |

拒绝对照键由 Bucket 负责人在 `AUTH-OSS` 内单独登记创建者、键和清理边界。任何版本删除或 KMS 权限须先纳入独立复核。草案覆盖直接探针。业务联调如使用代码生成的其他对象键，由 Howell 先登记精确作业和键再送审。

## 执行与收尾

按有效授权逐步验收 STS 获取、到期刷新、错信任和撤权拒绝，然后核对私有对象 HEAD、GET、Range、字节和哈希，执行有限写入及分片中止。独立清理身份按清单处理已知结果。结果未知时，先按键及已知 upload ID 查询状态。记录请求 ID、剩余对象、版本与分片，以及每个角色的最后一次成功和拒绝。

本轮资源停机后复核命名空间、策略和角色的实际变更，根据审批移除本轮专用绑定并登记回执。地域共享 provider 保留供该地域其他工作负载使用。
