# L2-I01 本地准入准备

> 2026-11-16 · 基线 `26ce8d4223895f50e14c7656ee5721ef60d710e9` · 本地结果见 [验证记录](./local-verification.md) · 真实准入 `BLOCKED` · 真实 I01 `NOT_RUN`

本轮登记首批线上 L2 的 7 条 I01 断言和 6 个交付单元。原 L2-G-F 绑定 `26ce8d4`。runner、测试和交付配方均属于候选输入，真实 I01 使用提交后重新冻结且获同 SHA L2-G-F PASS 的候选。目标、操作者、窗口和授权均待登记。 [待授权清单](./authorization-request.json)

## 隔离目标

| 范围 | 提议配置 | 待核对并登记 |
| --- | --- | --- |
| 环境与交付 | 非生产 VPC / ECS 交付目标，私有 ACR。Learn Web、预览与回收 Worker、隔离转换器、Tool Web、Tool Worker、www 共 6 个注册单元。中央 API/SSO 使用隔离租户或隔离实例。 | 云账号、地域、主机/租户、容器目标、私有仓与基础镜像摘要、配置摘要、Flow 服务连接、当前发布与回退兼容清单。 |
| 域名与账号 | Learn、Tool、SSO、www 四个隔离 HTTPS Origin。两个专用测试账号分别用于已批准原件和注销，互无对方原件权限。 | 真实域名、证书、回调和 Cookie 配置，账号 ID、有效期、测试课程原件和用途审批记录。只注入临时会话，回执中不写令牌。 |
| RDS 与迁移 | 隔离 PostgreSQL，Learn 与 Tool 各用约定数据库连接和最小角色。选确认空库，或只读盘点已装 047/048/049 的既有隔离库。 | RDS 指纹、CA、运行角色、现行 schema/ACL、Tool 与共享账本 SQL、管理员及备份。Learn 空库依次应用 001–049，既有库按盘点执行缺少的 048/049，再应用当前授权。 |
| OSS、身份与归档 | 专用私有 Bucket/前缀，Learn 独立取流、预览和回收身份，转换器隔离且无 DB/OSS/云凭据。工作负载使用获准的 RAM/STS 短期身份。 | Bucket 与对象边界、对象 SHA-256、各身份操作能力、禁止公开读出与跨范围访问的证据、独立安全归档和备份恢复目标。 |
| 进程与验证 | Tool Web 使用 `tool-web` 镜像目标，监听 3040。Tool Worker 使用 `tool-worker` 目标，独立进程，无公开 HTTP 监听。 | Learn Worker/转换器及 Tool Worker 的实际进程、角色、产物和探测记录。I01 验证环境接入，真实供应商请求和质量样本随 I02 授权。 |

三个子任务可用完整 `L2-I01` selector 运行。01 校验同候选 Gate、目标和批准窗口。02 核验全单元交付、迁移与现场探测证据，再用批准的运行角色以只读事务检查 Learn/Tool 的原生 TLS、ACL 和数据库边界。03 检查 HTTPS、生产模式及 fixture 入口拒绝、中央 SSO 路径、获准原件 GET/HEAD/Range 与跨账号拒绝，以及错误 Origin 拒绝和实际测试会话注销。Worker 和转换器的进程/队列与隔离证据由目标侧采集并绑定整套制品。I01 runner 不执行建库、授权变更、SQL 迁移或镜像部署。

## 怎样填写真实准入输入

仅在候选重新通过 F、目标已核实且操作获批后，由负责人与审核者填写。这里未生成真实准入文件。

- `--admission` 使用既有 admission 格式和同提交的 `L2-G-F` 证据。新增 `i01Target: {file, sha256}`。该文件使用 `id=L2-I01-target`、`result=APPROVED`、完整 `candidateSha/configDigest`、`target` 与 `authorization`。把 `target` 的 JSON 指纹用作 `environmentDigest`，登记环境 ID、`non-production`、空库/既有库类别、schema/targets/deployment 摘要、四个 HTTPS Origin、Learn/Tool DB 指纹和角色、两位测试用户 ID。授权记录包含操作者、审批者、开始与结束时间，以及 `target-probe`、`readonly-sql`、`test-session-logout`。
- `--validate-only` 校验同 SHA F Gate、启用测试集合和审批目标，容许镜像构建前无镜像摘要。正式执行还需 `imageDigest`、`i01Execution: {file, sha256}`。执行文件包含 `id=L2-I01-execution`、环境指纹、交付 `manifest/context`、`post-deploy` 探测、迁移回执及批准原件样本。引用摘要校验通过后才读取运行环境，具体结构见 [校验器](../../../apps/learn/scripts/i01-policy.mjs)。
- 交付策略核对目标的 `L2-target-baseline` 已验证回执，绑定库类别、schema、目标映射及当前发布摘要。L2 无 L1-RELEASE 前置，L3 继续验证 L2-RELEASE。迁移回执绑定 048、049、当前权限脚本与目标 schema。恢复旧快照时先保留隔离，补足前向迁移并复验旧入口失效与线上批准原件后再开放。
- 真实执行的 probe 进程只需批准的 HTTPS Origin、运行角色连接、CA 和两个临时测试会话 `LEARN_I01_SAMPLE_SESSION` / `LEARN_I01_LOGOUT_SESSION`。环境数据经受审注入，服务端 CSRF 密钥、部署凭据及生产会话不进入 probe。先读取真实隔离目标的发布清单与制品摘要，确认当前时间仍在批准窗口。

获准后，从 Learn 目录运行：

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --admission <reviewed-file> --validate-only
LEARN_ADAPTER_MODE=real TOOL_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --admission <reviewed-file>
```

第二条会查询原生数据库、访问目标 HTTPS，并注销指定测试会话。镜像构建、SQL 执行、资源变更、部署和备份回退沿待授权清单单独执行。
