# L2-I01 W1 只读盘点回执

> 以下为 W1 的历史资源盘点。后续准入的阿里云基础服务统一为 **PASS（人工验收）**，W1 的 RDS、私网和 OSS 基础探测无需补测。 [基础服务验收](../aliyun-foundation-acceptance.md)

2026-11-17（Asia/Shanghai），依据本轮会话中对 `00ae01c` 的 W1 批准，仅回读上海 RDS/OSS 资源元数据及开发库系统目录。观测回执时间为 08:25:03–08:29:25。源候选和同 SHA Gate 摘要匹配。L2-I01 真实准入 `BLOCKED`，真实联调 `NOT_RUN`。 [同 SHA Gate](../../execution/learn/L2-G-F/attempt-05/gate.json) · [选定字段回执](./w1-inventory.json)

## 复用判断与草案回填

| 对象 | W1 实测 | 判断 |
| --- | --- | --- |
| 上海 RDS | `pgm-uf6hs61s4ln82yw1` 为 Running，PostgreSQL 18，实例 SSL 开启。控制面回读到 VPC 私网入口及另一个入口。开发库目录确认该实例还挂有正式库，当前盘点登录的正式库 `CONNECT` 权限为 false。 | 实例可列为候选。已测的 `verify-full` 路径是现有公网连接，未测拟部署主机的私网链路。仍须选定隔离库、ECS/VPC 路由与白名单，核对实际私网域名和证书匹配。 |
| Learn 库基线 | `zhiqiranxyztest` 为既有库。PostgreSQL 18.6，经 `verify-full` 建立 TLS 1.3。84 张 Learn 表均启用 RLS。存在 016 恢复表，未见 017 自学策略表、047、048 或 049 标记。三个抽查的退役 RPC 仍在。 | 开发库未达到候选接入基线。若另批复用，需核实完整已装迁移及数据保留方案，从确认基线审查完整前向链，覆盖 017 至 049 中所缺迁移和当前授权。 |
| Learn 角色 | 盘点登录是库 owner。八个具名 Learn 运行组均为 `NOLOGIN`。Web 和 Worker 各有一个直接登录成员，两组成员为同一现有开发登录。目录显示该登录可在 `public` 建对象，未满足最小身份检查。 | 现有登录映射未通过独立、最小权限运行角色要求。实际 Web、Worker、预览、回收及独立迁移身份和批准后的 ACL 仍须登记。 |
| Tool 库及角色 | 被查开发库中 `tool_*` 和 `xyz_ai_*` 表均为 0，同实例目录未见按 Tool 命名的库。本地未登记 `TOOL_DATABASE_URL`。 | 暂无已确认的 Tool 连接目标。Tool 与共享账本的实际 SQL 基线、TLS 和 Web/Worker 角色均待确认。 |
| 上海 OSS | `zhiqiranxyz` 位于 `oss-cn-shanghai`，Standard、ZRS，ACL 为 private。读桶策略返回 `NoSuchBucketPolicy`。公共访问阻止未取得当前证据，版本控制响应无明确状态字段。 | 可列为候选桶。复用前仍需确定候选数据的专用范围、当前公共访问保护、各进程的短期身份和越权拒绝，以及拟部署主机提供现有 OSS 适配器所需 OIDC/STS 的方式。本轮仅回读桶级元数据。 |

已将所见资源、开发库指纹、基线标记、TLS 和角色映射回填到 `i01Target.review.w1` 及证据引用。最终 `target` 的环境、Learn/Tool 目标、运行角色和配置摘要等字段待核实后再填。盘点的目录摘要仅绑定本次观察。 [i01Target 草案](./i01-target-draft.json)

## 剩余缺项及执行窗口

- **测试账号**。确认隔离 SSO 租户、四个 HTTPS Origin 与两名专用账号的 ID 和有效期。指定具备样本下载权益的学员账号，以及用于跨账号拒绝和注销的另一会话。
- **获准原件**。合成 PDF 的 16,301 字节及摘要已核对，真实目标的使用审批仍待确认。登记私有前缀、精确对象、批准用途与期限，以及课程的 `assetId`、`bindingId` 和 `enrollmentId`。首批 fixture 清单中正式受众和内容仍为 0。
- **后续窗口**。W2 准备与切换、W3 联调探测与注销、W4 按需回退与清理的日期、开始/截止、操作者、审批者及对应权限均待确认。W1 回执记录的是实际观察时间。W2–W4 尚未授权。 [授权清单](./authorization-request.json)

PostgreSQL 会话只连接开发库，以只读事务终止并回滚。未连接正式库、读取业务行、变更云资源、启动真实联调、推送或部署。
