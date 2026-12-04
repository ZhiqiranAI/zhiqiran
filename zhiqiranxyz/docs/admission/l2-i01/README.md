# L2-I01 本地准入准备

> 已归档候选 `50feee5` · 同 SHA L2-G-F 为 `PASS / READY`（仅 F） · I01 开发验证 `PASS_I01_DEVELOPMENT_LOCAL` · 真实 I01 `NOT_RUN`

2026-11-27 决定取消 I01 专用双测试库隔离要求，继续使用已确认的开发 RDS `pgm-uf6hs61s4ln82yw1`，推进 ECS 开发环境部署。旧 W2 双空库 SQL 包及维护库 `PUBLIC CONNECT` 判据作为历史记录。阿里云基础服务按 **PASS（人工验收）** 引用。按实际选用的库核对 Learn、Tool 和共享账本的连接配置及运行角色，数据变更依实际目标、SQL 与时窗执行。 [基础服务验收](../aliyun-foundation-acceptance.md) · [现行交接](./next-admission.md)

开发部署继续按同候选整理实际制品、配置、测试账号、获准原件和操作授权，并验收课程及原件访问、SSO 和 Worker。正式 I01 runner 继续核对两项应用连接、实际数据库行为及其余目标断言。 [操作授权清单](./authorization-request.json) · [开发验证回执](../../execution/learn/L2-G-F/attempt-07/report.md)

八项人工测试的汇总确认与正式切换缺项已登记。 [人工确认与缺项](./manual-test-confirmation.md)

此前准备资料包括 [W1 盘点回执](./w1-inventory.md)、[共享实例预检回执](./w2-readonly-preflight.json) 和 [已取消的独立实例预检送审单](./w2-dedicated-rds-opening-review.md)。

## 隔离目标

| 范围 | 提议配置 | 待核对并登记 |
| --- | --- | --- |
| 环境与交付 | 非生产 VPC / ECS 交付目标，私有 ACR。Learn Web、预览与回收 Worker、隔离转换器、Tool Web、Tool Worker、www 共 6 个注册单元。中央 API/SSO 使用隔离租户或隔离实例。 | 云账号、地域、主机/租户、容器目标、私有仓与基础镜像摘要、配置摘要、Flow 服务连接、当前发布与回退兼容清单。 |
| 域名与账号 | Learn、Tool、SSO、www 四个隔离 HTTPS Origin。两个专用测试账号分别用于已批准原件和注销，互无对方原件权限。 | 真实域名、证书、回调和 Cookie 配置，账号 ID、有效期、测试课程原件和用途审批记录。只注入临时会话，回执中不写令牌。 |
| 数据库与迁移 | 复用开发 RDS。Learn 和 Tool 分别登记实际连接和运行角色，可复用同一既有库。 | 核实实际 schema、角色和权限，核对既有库前向变更及 Tool 共享账本，对实际执行的 SQL 留存摘要。 |
| OSS、身份与归档 | 专用私有 Bucket/前缀，Learn 独立取流、预览和回收身份，转换器隔离且无 DB/OSS/云凭据。工作负载使用获准的 RAM/STS 短期身份。 | Bucket 与对象边界、对象 SHA-256、各身份操作能力、禁止公开读出与跨范围访问的证据、独立安全归档和备份恢复目标。 |
| 进程与验证 | Tool Web 使用 `tool-web` 镜像目标，监听 3040。Tool Worker 使用 `tool-worker` 目标，独立进程，无公开 HTTP 监听。 | Learn Worker/转换器及 Tool Worker 的实际进程、角色、产物和探测记录。I01 验证环境接入，真实供应商请求和质量样本随 I02 授权。 |

## 正式联调资料索引

[已登记的联调断言](../../execution/learn/L2-G-F/attempt-06/i01-boundary-check.json)和[目标草案](./i01-target-draft.json)保留既有 runner 的证据契约，真实准入仍待确认。构建、部署和数据写入分别记录实际授权。L2 使用同候选 L2-G-F，L3 继续核对实际 L2-RELEASE。 [正式校验器](../../../apps/learn/scripts/i01-policy.mjs)
