# L2-I01 构建前准入与阿里云连接回执

2026-11-27（Asia/Shanghai）。执行人为 Codex。本轮授权范围覆盖指定 ECS 与 RDS 的互联、保留 RDS 公网连接、创建 ECS 部署目录和 I01 构建前准入。候选为 `b80397520477bf18463015dc94f112c019faa431`。I01 准入 `BLOCKED`，目标验收 `NOT_RUN`。 [本轮准入回执](./prebuild-check.json)

| 项目 | 实际结果 | 责任与证据 |
| --- | --- | --- |
| ECS 部署目录 | `PASS` 1/1。云助手创建 `/srv/zhiqiran`，`root:root`、`0750`，位于系统盘 `/dev/vda3`，创建后可用 34,093,764 KiB。 | 执行人 · Cloud Assistant `t-sh074cul8aw5rsw` |
| ECS 到 RDS 私网探测 | DNS `PASS` 1/1，TCP `FAIL` 1/1。RDS 私网地址为 `192.168.0.99:5432`，ECS 源地址为 `172.23.12.15`，探测时流量走默认网关。私网 TLS 和数据库登录为 `NOT_RUN`。 | 执行人 · Cloud Assistant `t-sh074cuhkdt730g` |
| 两个 VPC 的对等连接与路由 | `BLOCKED`。自动审批拦截 `CreateVpcPeerConnection`，因为它持久连接两个 VPC，创建调用本身无法限定为主机路由。只读回查上海区域对等连接数为 0。 | 变更批准人确认两个 VPC 的持久变更和窗口 · `01A21BF9-E5CF-5756-9E67-8A70D5C921AC` |
| RDS 公网 | TCP `PASS` 1/1，PostgreSQL TLS `PASS` 1/1，CA 和主机名校验通过。公网端点和现有白名单均保留。公网数据库登录为 `NOT_RUN`。 | 执行人 · `DescribeDBInstanceNetInfo` 请求 `01A21BF2-C879-5C8D-BD0E-418A68E68694` 与 15:47:12 本机探测 |
| 候选完整性 | 复核同 SHA G-F 和原始回执摘要，沿用已通过的 F 阶段 955/955。本轮复核首批范围及冻结 SQL 文件摘要 65/65 相符。目标适用的 SQL 子集仍须按数据库基线确定。 | 执行人 · [同 SHA G-F](../../L2-G-F/attempt-09/gate.json) · [范围与 SQL 摘要](../../L2-G-F/attempt-09/scope-and-sql.json) |
| I01 构建前 runner | 执行 1 次，退出 `1`，返回 `FAIL_CLOSED / MISSING_ADMISSION`。未签出预检文件或 I02 可引用的 `DONE` 回执。真实 I01 的 7 条登记断言执行 0/7。 | 执行人 · [原始 runner 日志](./prebuild.txt) |

云助手任务返回退出码 0 表示脚本执行完毕。私网 TCP 的实际检测结果由回执行 `PRIVATE_TCP=FAIL` 记录。公网主机、IP 和本地凭据路径已从归档去除。 [脱敏网络观测与云回执索引](./network-preflight.json)

## 实际执行入口

在 `zhiqiranxyz/` 使用阿里云 CLI 回读指定实例和端点，并按 `InvokeId` 回查云助手探测与建目录的执行记录。公网检测在本机用 `python3` 发 PostgreSQL SSLRequest，再使用 `.env.i01.local` 中的 CA 引用校验 TLS 和主机名。探测未使用数据库身份。

```sh
aliyun ecs DescribeInvocationResults --RegionId cn-shanghai --InvokeId t-sh074cuhkdt730g
aliyun ecs DescribeInvocationResults --RegionId cn-shanghai --InvokeId t-sh074cul8aw5rsw
aliyun vpcpeer ListVpcPeerConnections --RegionId cn-shanghai
```

在干净候选的 `apps/learn` 执行。

```sh
env -i PATH="$PATH" LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --validate-only
```

## 下一项及复核条件

1. **补齐持久网络变更的具体批准。** 确认在上海为 ECS VPC `vpc-uf6mevhoapczrav8cjzwc` 和 RDS VPC `vpc-uf6gx92lamuioxhl9i93l` 创建对等连接。批准窗口内，拟在 ECS 路由表 `vtb-uf6ir6d8njsow3m4wesn2` 添加 `192.168.0.99/32`，在 RDS 路由表 `vtb-uf6dntzavlghk2ncl0tqr` 添加 `172.23.12.15/32`。变更前复核地址和路由表归属。连接建立后从 ECS 验证 TCP 和 TLS，并复测公网。若达不到验收条件，按本次资源 ID 清理新建路由与对等连接。 [阿里云 VPC 对等连接与路由要求](https://www.alibabacloud.com/help/en/vpc/vpc-peer-to-peer-connection)
2. **绑定真实非生产 I01 目标。** 当前本地 Learn 配置指向同一共享 RDS 的正式库公网连接，Tool 连接缺失。共享实例历史隔离结论为 `NO_GO_SHARED_INSTANCE`，须由数据库负责人提供可验的非生产 Learn/Tool 目标、低权限角色、私网连接引用和库基线。由环境与 SSO 负责人补齐四个 HTTPS Origin、两个专用身份及目标、部署、配置引用，再登记 `target-probe`、`readonly-sql` 和 `test-session-logout` 的批准人、执行人和时间窗。 [历史隔离回执](../../../../admission/l2-i01/w2-readonly-preflight.json) · [准入交接与命令](../../../../admission/l2-i01/next-admission.md)
3. **重验构建前准入。** 以同候选和同 SHA G-F 组装获批目标记录，在冻结 `apps/learn` 传 `--admission` 重跑 `--validate-only`。构建登记、SQL 写入、隔离部署和生产发布均为 `NOT_RUN`。 [本轮准入回执](./prebuild-check.json)
