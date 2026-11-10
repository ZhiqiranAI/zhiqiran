# 正式 I 控制台核对与集中审批单

2026-11-10，北京时间。执行人 Howell，复核人 Anray。本文先记录控制台只读核对，再追加已批准的云端探针回执。上海轻量版已通过私网 STS 换取和[固定样例 OSS 验证](./oss-execution-receipt.md)，正式库已通过 [A 项只读预检](./rds-preflight-receipt.md)。

## 已核实的目标

| 项目 | 控制台所见 |
| --- | --- |
| RDS | 华东 2（上海），PostgreSQL 18，实例 `pgm-uf6hs61s4ln82yw1`。正式库 `zhiqiranxyz` 和开发库 `zhiqiranxyztest` 均运行中，共用实例。正式库绑定普通账号 `zhiqiranxyz`。开发账号 `zhiqiranxyztest` 在控制台列为高权限账号。实际数据库 owner、可执行权限及库内对象待查 |
| RDS TLS | 实例 SSL 已开启且配置成功。控制台证书保护主机为公网 `pgm-uf6hs61s4ln82yw1ao.pg.rds.aliyuncs.com`，端口 5432，证书有效期显示至 2027-11-09 18:47:13。正式连接使用该主机、已核对的 CA 和 `verify-full`，经客户端验证后才可记为已通过 |
| OSS | 当前账号的 Bucket `zhiqiranxyz`，华东 2（上海），标准存储、同城冗余。ACL 私有，阻止公共访问开启，Bucket Policy 列表为空，未开启版本控制，无桶级保留策略，默认服务端加密为“无”。控制台文件列表显示暂无数据。公开网络 HTTPS 地域端点为 `https://oss-cn-shanghai.aliyuncs.com`，私网端点为 `https://oss-cn-shanghai-internal.aliyuncs.com` |
| SAE/RRSA | 开通前控制台显示账号尚未开通 SAE。开通后的状态见下方复核 |

[RDS 数据库管理](https://rdsnext.console.aliyun.com/detail/pgm-uf6hs61s4ln82yw1/dataManage/databaseList?region=cn-shanghai) · [OSS 概览](https://oss.console.aliyun.com/bucket/oss-cn-shanghai/zhiqiranxyz/overview) · [SAE 控制台](https://saenext.console.aliyun.com/overview) · [RRSA 邀测说明](https://help.aliyun.com/zh/sae/configure-authentication-service)

## SAE 开通后复核

2026-11-10 08:38–08:41（北京时间），Anray 确认开通 SAE 并由 Howell 继续。控制台华东 2（上海）显示应用和实例均为 0，命名空间仅有默认项。RAM 显示服务关联角色 `AliyunServiceRoleForSAE` 于 08:34:58 创建，绑定账号级系统策略 `AliyunServiceRolePolicyForSAE`。角色 SSO 的 OIDC 提供商列表为空。当前能确认 SAE 服务已开通，上海 RRSA 邀测权益仍为 `UNKNOWN`。[SAE 服务关联角色说明](https://help.aliyun.com/zh/sae/service-linked-role-2-0) · [RRSA 邀测及配置入口](https://help.aliyun.com/zh/sae/configure-authentication-service)

上海 VPC 控制台列出可用区 C 的 `zhiqiran_vSwitch`（`vsw-uf6xipgberiuwxkrqcoc4`），属于现有 RDS 所在的 `zhiqiran_vpc`。这是网络候选。探针仍需明确安全组、出站边界以及与现有 RDS 的隔离方式。

首次尝试打开“创建标准版应用”入口时，自动审批因可能创建或暂存计费资源而拦截。Anray 随后明确授权只打开表单，后续查看已完成。

正式库 A 项的客户端已准备好。已在 Git 忽略的 `.env.i01.local` 预填正式库端点、普通账号、TLS 模式和本机已有 CA 路径，密码留空。本轮仍为控制台只读核对，正式库连接、探针创建和 OSS/STS 实测均为 `NOT_RUN`。

## 上海 RRSA 表单复核

2026-11-10 09:04（北京时间）。从上海 SAE 首页进入标准版应用表单，填入用于表单校验的临时名称 `learn-i01-rrsa-preview`，进入高级设置。页面显示“身份认证服务”及“开启 RRSA OIDC”，开关可操作、当前关闭。**控制台入口已核实，实际启用、Provider 生成、角色绑定、令牌挂载、STS 交换和 OSS 操作均为 `NOT_RUN`。** 未切换 RRSA 或提交创建。官方文档仍将 RRSA 标为邀测，实际启用结果以返回的状态为准。[阿里云 RRSA 配置说明](https://help.aliyun.com/zh/sae/configure-authentication-service)

2026-11-10 10:13（北京时间），按 Anray 建议核对轻量版。通过“创建轻量版应用”打开上海表单，地址确认 `cn-shanghai` 和 `version=lite`，填入临时名称后进入高级设置。**轻量版同样显示“开启 RRSA OIDC”，开关可操作、当前关闭。** 未切换或提交。后续审批按轻量版编制。实际启用、角色绑定、令牌挂载和 STS 换取仍为 `NOT_RUN`。

表单显示系统创建或选择已有命名空间、镜像或代码包部署、规格、实例数等选项。本轮只查看表单。默认演示镜像及两个实例为表单默认值，探针采用经复核的专用镜像摘要与单实例配置。

| 事项 | 操作范围 | 核对状态 |
| --- | --- | --- |
| C1 · 首次启用 | 在上海轻量版探针表单开启 RRSA，核对自动生成的地域 OIDC 提供商 | 已完成，见下方 C1 执行回执 |
| C2 · 私网探针 | 上海轻量版，`learn-i01-read`、`learn-i01-write`、`learn-i01-clean` 各一个专用命名空间及对应探针应用。应用与 C3 的对应角色配套配置。先验证读探针的身份交换，成功后按需启动写入和清理探针。各应用最多 1 个实例，1 vCPU、2 GiB，最长 2 小时。仅私网访问，无公网入口、EIP、负载均衡或自动扩容 | 锁定探针镜像摘要与私网拉取方式。现有 `zhiqiran_vSwitch` 与 RDS 同 VPC，只作为候选，需核实专用安全组能限制出站至 STS/OSS 等必要目标并隔离 RDS。需要新增网络资源时另列实际变更 |
| C3 · RAM/STS | 按读、写、清理分三个角色，分别精确匹配对应命名空间的 OIDC Provider、issuer、audience、subject。批准受限的 STS 获取、刷新、拒绝及撤权测试。期末停机并移除本轮专用绑定，保留地域共享 Provider | C1 取得 Provider 实值后提交信任与权限策略摘要。STS 用上海 VPC 端点，实际 token audience 以 SAE 注入为准 |
| D · 私有 OSS | Bucket `zhiqiranxyz`。读角色对 `fixture.txt` 执行 HEAD/GET/Range；写角色限定写入、取消及单个已记录 upload ID 的分片中止；清理角色只删除获批且确认由本轮创建的精确键。拒绝对照键的准备单独登记 | 核对[对象与大小清单](./oss-sts-probe-draft.json)、键未占用和清理回执。共用一个 2 小时时窗，末 30 分钟用于清理、停机和只读复核 |

按默认服务器、上海首档公开单价，3 个轻量版 1 vCPU/2 GiB 实例同时运行 2 小时的 SAE 计算费估算为 **¥1.00**（0.9 CU/实例秒 × 3 × 7,200 秒 × ¥0.00005144/CU）。拟议 SAE 计算费上限为 **¥2**，提交前以最终表单和实际网络、镜像条件重算；OSS 请求按其实际账单。执行窗口起止时间待复核配置后填写。[SAE 计费](https://help.aliyun.com/zh/sae/product-overview/billing-new) · [STS 地域端点](https://help.aliyun.com/en/ram/developer-reference/api-sts-2015-04-01-endpoint)

## C1 执行回执

2026-11-10 10:19:57（北京时间），经 Anray 批准改用轻量版执行测试，Howell 在 `cn-shanghai` 轻量版表单打开 RRSA。表单显示开关已选中并出现 RAM 角色选择框。RAM OIDC 列表新增 SAE 自动创建的地域提供商 `sae-rrsa-cn-shanghai-f837`，确认 issuer 为 `https://oidc-sae-cn-shanghai-online.oss-cn-shanghai.aliyuncs.com/f837e08d-4d9e-47b0-86a2-d137a6a8f8f9`，客户端 ID 为 `sts-vpc-inner.cn-shanghai.aliyuncs.com`。实际 ARN 已录入本机策略草案。**C1 已完成。** 表单仍未提交，运行时令牌和 STS 未测试。

已根据实际 Provider 生成本机 `.artifacts/learn-i01-rrsa/ram-oss-policy-draft.json`，SHA-256 为 `dfb339b72634c3723b83339740cc2917526965190ecf2f4bc77e69d02cc087c9`。三份策略分别按命名空间限定信任，OSS 资源精确到本轮对象。命名空间完整 ID 和 subject 是按官方格式推导的拟定值，需在 C2/C3 绑定及实际令牌中复核。C2/C3/D 待锁定网络与镜像并完成分项审批。

## 读角色与探针准备回执

2026-11-10 北京时间。经 Anray 授权及 RAM 本人验证，`learn-i01-read` 于 10:29:42 创建。控制台回读的信任策略只匹配上海 Provider 和 `cn-shanghai-learn-i01-read` 的预期 subject。自定义策略 `learn-i01-oss-read` 于 10:31:23 创建，允许 `oss:GetObject` 读取清单中的单个 `fixture.txt`。控制台的 Beta 权限摘要将资源标为“未定义有效资源”，保存的 JSON 与草案一致。首次绑定被自动审批拦截，Anray 即时确认后复核绑定结果为 1 成功、0 失败。OSS 数据面仍需实测。[OSS RAM 策略说明](https://help.aliyun.com/zh/oss/user-guide/ram-policy/)

首个读角色探针使用 SAE Python ZIP，包为本机 `.artifacts/learn-i01-rrsa/sts-read-probe.zip`，SHA-256 为 `e748856a21b2df7d7ea9fb52f11f59ae94fd5707c5b92fbcca881ea37cd54eaf`。启动命令 `python3 probe.py serve` 提供健康端点；通过 Webshell 执行 `python3 probe.py exchange` 才发起一次上海私网 STS 请求。包中只含探针源码和公开身份匹配值。已用模拟 STS 响应验证身份失配拦截及输出脱敏，正式云端请求待执行。[SAE Python ZIP 部署](https://help.aliyun.com/zh/sae/deploy-a-python-application-using-a-zip-package) · [STS OIDC API](https://help.aliyun.com/en/ram/developer-reference/api-sts-2015-04-01-assumerolewithoidc)

上海安全组列表未查到现有资源。已在现有 `zhiqiran_vpc` 预填企业级安全组 `learn-i01-probe`，删除草稿中的预置开放规则。最终草稿入站规则为空，出站仅允许 `100.64.0.0/10` 的 TCP 443，以及 `100.100.2.136/32`、`100.100.2.138/32` 的 TCP/UDP 53，共五条规则。该段涵盖阿里云私网服务，应用只请求核定的 STS 端点；其余出站由企业级安全组默认拒绝，数据库 5432 未放行。安全组待确认，未创建。拟在确认后的两小时内只运行一个轻量版读探针，计算费沿用 ¥2 上限。[企业级安全组默认规则](https://help.aliyun.com/zh/ecs/user-guide/basic-security-groups-and-advanced-security-groups) · [阿里云私网服务网段与 DNS](https://help.aliyun.com/zh/ack/best-practices-for-managing-on-premises-idc-resources-in-ack-hybrid-cloud-node-pools)

本节登记准备时的状态。实际部署和身份核对见下方执行回执；写入和清理角色待读探针通过后推进。

## 读探针隔离资源与提交准备

2026-11-10 北京时间。安全组与探针获批后，自动审批要求对安全组和命名空间的最终提交分别即时确认。Anray 已分别确认，两个资源均已创建。

- 上海企业级安全组 `learn-i01-probe`（`sg-uf6fjkl8amdavx7vkkbl`）于 10:46:27 创建，VPC 为 `vpc-uf6gx92lamuioxhl9i93l`。详情回读入站规则为空。出站为 `100.64.0.0/10` TCP 443，以及 `100.100.2.136/32`、`100.100.2.138/32` 的 TCP/UDP 53，共五条规则。
- 上海专用命名空间 `learn-i01-read` 已创建并可在轻量版应用表单中选中。表单已选 `zhiqiran_vSwitch`（`vsw-uf6xipgberiuwxkrqcoc4`）及上述安全组。
- 应用草稿 `learn-i01-read` 已接收核验过的 `sts-read-probe.zip`，版本 `rrsa-read-e748856a`，启动命令 `python3 probe.py serve`。实例 1 个，1 vCPU／2 GiB。RRSA 已开启并选择 `learn-i01-read` RAM 角色，EIP 关闭。参考计算费 ¥0.000037/秒，两小时约 ¥0.27。
- Anray 已即时确认提交“创建应用”并运行读探针。沿用专用安全组确认起两小时及 ¥2 上限，只运行读探针。执行结果如下。

## 读探针部署与停机回执

| 项目 | 结果 |
| --- | --- |
| 部署 | 上海 SAE 轻量版 [`learn-i01-read`](https://saenext.console.aliyun.com/cn-shanghai/app-list/9bdbb445-f272-4d35-a2ce-909832659f5d/micro-app/base)，应用 ID `9bdbb445-f272-4d35-a2ce-909832659f5d`。10:54:00 提交，10:55:32 变更记录显示执行成功，实例列表显示 1 个私网实例运行，包版本 `rrsa-read-e748856a` |
| RRSA 注入 | 10:58:14 在实例内执行 `python3 /home/admin/probe.py exchange`。角色与 Provider ARN 匹配；已读取注入的 OIDC 令牌，issuer 和 audience 匹配。令牌主体为 `system:serviceaccount:sl-1786229472300889-cn-shanghai-learni01read:sae-oidc-sa`，与原先 `…cn-shanghai-learn-i01-read:sae-oidc-sa` 不符。该差异来自本次运行观察，其他命名空间仍须各自核对 |
| STS 与 OSS | `OIDC_CLAIMS_MISMATCH`。探针在本地身份检查处退出，未向 STS 发出请求，未取得临时凭据。未访问 OSS 或 RDS，未写入对象或 SQL |
| 停机 | 10:58:46 提交停止，10:59:01 变更记录显示执行成功。重新打开实例列表，默认分组显示运行 0 个实例且列表为空。保留探针应用配置、命名空间、安全组、RAM 角色和已绑定策略 |

已准备本机复测草案：`.artifacts/learn-i01-rrsa/read-trust-observed-subject.review.json`（SHA-256 `842f388f7dd0f0f36c4582685147e2c6ee77e0b0ef811b5f2140f47cf2028097`）仅把读角色 `oidc:sub` 的单值替换为上述实测值，保留 `StringEquals`、原 Provider、issuer、audience 和 OSS 单对象权限。`.artifacts/learn-i01-rrsa/sts-read-probe-v2.review.zip`（SHA-256 `edaa8b465a3d179eb68948a153a0425a4bf8633b98b7e6995993cf1158818147`）保留探针代码，仅更新包内预期 subject。用合成令牌离线确认实测主体能通过检查，旧值与不同主体在联网前被拒绝。

## 读探针 STS 复测回执

Anray 批准先只读排查主体冲突，再仅修改读角色的 `oidc:sub`、更新并运行同一私网单实例、执行一次 STS 换取并停机。限时 30 分钟、费用上限 ¥2。RAM 最终提交经即时确认及 Anray 本人安全验证完成。

| 项目 | 复核结果（北京时间） |
| --- | --- |
| 命名空间 | 上海控制台列表仅有 `default` 和 `learn-i01-read`。按本探针实测主体及列表核对，未发现当前主体冲突 |
| RAM | 保存前后逐项回读，唯一语义变化为 `oidc:sub` 的单值替换为 `system:serviceaccount:sl-1786229472300889-cn-shanghai-learni01read:sae-oidc-sa`。Provider 回读为单元素数组，仍为同一 ARN；issuer、audience、`StringEquals`、动作均一致。原 `learn-i01-oss-read` 单对象只读策略仍绑定，授权时间仍为 10:33:53 |
| 部署 | 同一应用 `learn-i01-read`，原安全组与交换机，1 个 1 vCPU／2 GiB 私网实例。`rrsa-read-edaa8b46` 配置变更 11:08:27–11:09:11 成功；启动变更 11:09:37–11:10:08 成功。容器内 `probe.py`、`target.json` 的 SHA-256 均与批准包内容匹配 |
| STS | 11:10:19 在容器内执行一次 `AssumeRoleWithOIDC`，使用上海私网端点 `sts-vpc.cn-shanghai.aliyuncs.com`，返回 `STS_EXCHANGE_OK`。Request ID `01A1C36F-65F8-5011-B0D0-F02AF3EFD384`，临时凭据到期 11:25:20（UTC 03:25:20）。探针核对所扮演的角色并只输出脱敏结果，未输出或保存令牌及凭据 |
| 停机 | 11:10:30 提交停止，11:10:46 变更记录显示执行成功。另行打开实例列表确认默认分组运行 **0 个实例**，列表为空。从提交启动到停机完成 69 秒；按表单参考单价估算计算费约 ¥0.003，实际以账单为准 |
| 边界 | 未调用目标 Bucket 的 OSS API，未连接正式库，未执行 SQL。STS 刷新、服务端拒绝与撤权均未执行。正式 I 准入仍为 `BLOCKED`、集成为 `NOT_RUN` |

## 审批事项和执行时窗

下列时窗均按北京时间。B 项的服务开通已由 Anray 办理，C1 的表单启用与地域 Provider 核对已完成。其余操作以所列资源、权限和时窗为审批依据。

固定样例上传、读取、拒绝与清理复核已准备本机产物，单独审批后执行。 [上海私有 OSS 固定样例审批单](./oss-approval.md)

| 项目 | 拟批准的动作 | 建议时窗或启用条件 |
| --- | --- | --- |
| A · 正式库只读预检 | Howell 从当前本机用正式普通账号 `zhiqiranxyz`、`verify-full` 连接正式库，执行[预检 SQL](./formal-rds-preflight.sql)，摘要前缀 `259de218`。仅查看 TLS、库 owner、schema、对象计数和角色。凭据与完整范围见[只读预检审批单](./rds-preflight-approval.md) | 已在批准的 30 分钟内执行一次并通过，见[只读预检回执](./rds-preflight-receipt.md) |
| B · SAE 与 RRSA 表单核对 | SAE 已开通并已登记服务关联角色，上海轻量版与标准版表单均可见 RRSA 开关 | 已完成表单核对，C1 见执行回执 |
| C · 隔离探针与 RAM/STS | 按上表 C1–C3 依次复核首次启用、私网探针、角色与凭据测试 | 资源、策略和成本复核后填写北京时间连续 2 小时时窗 |
| D · OSS 读写、分片与清理 | 三个本轮自有键仅限 `learn/i01/l1-i01-20261110-01/owned/` 下的 `fixture.txt`、`cancel.bin`、`multipart.bin`。读角色只对 `fixture.txt` 执行 HEAD/GET/Range。写角色只执行限定 PUT、取消，并按记录的 upload ID 中止分片。拒绝对照键单独登记创建及清理边界。清理角色仅处理获批且已证明为本轮创建的精确对象。保留私有 ACL、阻止公共访问和其他 Bucket 设置 | 与 C 同一窗口，预留最后 30 分钟清理、停机和只读复核 |
| E · 正式库 DDL、角色和赋权 | 开发账号已降权，E1 八个 `NOLOGIN` 角色保留，E2 已提交，E3 已通过。随后撤销开发库 `PUBLIC CONNECT`，双方 owner 的跨库登录均被拒，八个运行角色的开发库 `CONNECT` 均为 false。见[降权与续跑回执](./rds-isolation-and-resume-receipt.md)及[双向隔离回执](./rds-bidirectional-connect-receipt.md) | E 项与双向连接隔离复核完成 |
| F · 正式库测试事务 | 按确切运行身份和样例验收连接池、权限与回滚。审批单附样例键、SQL 摘要、预期副作用及独立只读复核 | E 与测试注册完成后，另填连续 60 分钟窗口 |

同一 PostgreSQL 实例内角色全局共享。现有 [开发初始化入口](../sql-review/01-initialize.sql) 锁定 `zhiqiranxyztest` 和开发库指纹，审批摘要 `2fee8324` 仅覆盖此前的开发库。本轮正式 SQL 在 A 后重新生成。角色和连接权限评估同时核对跨库影响。[PostgreSQL CREATE ROLE](https://www.postgresql.org/docs/18/sql-createrole.html)

[SAE 开通与协议说明](https://help.aliyun.com/zh/sae/sae-2-preparations/) · [探针最小权限](./sae-oidc-preparation.md) · [OSS 精确对象草案](./oss-sts-probe-draft.json)
