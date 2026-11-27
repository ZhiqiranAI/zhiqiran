# 上海 G 区 ECS 迁移和 I01 准入复核

2026-11-27（Asia/Shanghai）。执行人 Codex。用户批准迁移指定 ECS，确认当前 RDS 用于开发且没有真实业务数据，保留 RDS 公网端点及配置。ECS 迁移和私网传输验证完成。I01 构建前准入 `BLOCKED`，目标验收 `NOT_RUN`。 [迁移与探测回执](./network-migration.json) · [I01 预检回执](./prebuild-check.json)

| 项目 | 实际结果 | 证据 |
| --- | --- | --- |
| 目标 G 区交换机 | 原有 G 区交换机 0 个。新建 `vsw-uf6r5lzyp0z4ap4c4kldi`，网段 `192.168.16.0/27`，回读 `Available`。 | `01A21C27-24C6-5624-B9CE-5BCCB46548AE` |
| 安全组 | 复用原来 0 个 ENI 的 `learn-i01-probe`。保留云助手和 DNS 规则，增加到 `192.168.0.99/32` 的 TCP 5432 出站规则。该组没有入站规则，远程管理经云助手。 | `sgr-uf69z1ynxpdkj6jzpliz` |
| ECS 停机与迁移 | 16:41:30 发起正常停机，16:41:55 回读 `Stopped`。迁移并启动后，16:43:31 回读 `Running`。ECS 主私网 IP 由 `172.23.12.15` 变为 `192.168.16.14`，公网 IP 保持。`/srv/zhiqiran` 回读 `root:root 0750`。 | `01A21C2C-90AC-57E4-98DE-C0777DC46A95` |
| ECS 恢复点 | 迁移前 1 份标准系统盘快照 `s-uf69z5uxpnjy9ay6s8z8` 回读完成 100%，保留 1 天。回退 `NOT_RUN`。 | `01A21C2A-6A52-5712-A7B7-7FCB9F780BA5` |
| RDS 私网 | ECS `192.168.16.14` 到 RDS `192.168.0.99:5432` 的 TCP `PASS` 2/2。PostgreSQL TLS 1/2。验证内网域名的一次 `FAIL`，原因是证书覆盖公网域名。复测仍直连私网 IP，以证书覆盖的 RDS 名称校验，TLS 1.3、CA 和主机名均 `PASS`，证书指纹与公网探测相同。 | 私网失败 `t-sh074d03gyv0cg0`，私网复测通过 `t-sh074d08pwp0fls` |
| RDS 公网 | 切换前后 TCP 和 PostgreSQL TLS 均 `PASS` 2/2，CA 和原公网主机名校验通过。RDS 两个端点回读相符，证书和白名单未变更。 | `01A21C2D-1076-5965-B546-628335B01A66`，本地探测 16:40:28 和 16:44:04 |
| I01 构建前 | 冻结候选 `b80397520477bf18463015dc94f112c019faa431`，同 SHA G-F 955/955，本轮重算 SQL 摘要相符 65/65。预检执行 1 次，退出 `1`，`FAIL_CLOSED / MISSING_ADMISSION`。真实 I01 执行 0/7。 | [G-F](../../L2-G-F/attempt-09/gate.json) · [原始 runner 日志](./prebuild.txt) |

私网检测使用 PostgreSQL SSLRequest。第一次 TLS 完成到证书名称核验时失败。第二次仍用 RDS 私网 DNS 确认目标地址并向 `192.168.0.99` 建立 TCP，将现有证书覆盖的 RDS 主机名用于 TLS 校验。云助手探测只传公开 CA。真实 Learn/Tool 进程的私网连接和双库身份登录为 `NOT_RUN`。按照阿里云说明，现用云证书只保护一个端点。切换保护对象会重启实例。 [阿里云 RDS 云证书说明](https://www.alibabacloud.com/help/en/rds/apsaradb-rds-for-postgresql/configure-ssl-encryption-for-an-apsaradb-rds-for-postgresql-instance)

## 实际命令

在 `zhiqiranxyz/` 使用阿里云 CLI。以下为切换主命令。回读按上表 RequestId、快照 ID 和 InvokeId 可定位。

```sh
aliyun vpc CreateVSwitch --RegionId cn-shanghai --VpcId vpc-uf6gx92lamuioxhl9i93l --ZoneId cn-shanghai-g --CidrBlock 192.168.16.0/27 --VSwitchName zhiqiran-i01-ecs-g --Description 'Zhiqiran I01 ECS Shanghai G' --ClientToken zhiqiran-i01-ecs-g-20261127
aliyun ecs AuthorizeSecurityGroupEgress --RegionId cn-shanghai --SecurityGroupId sg-uf6fjkl8amdavx7vkkbl --DestCidrIp 192.168.0.99/32 --IpProtocol tcp --PortRange 5432/5432 --NicType intranet --Policy accept --Priority 1 --Description 'zhiqiran-i01-rds-private-5432' --ClientToken zhiqiran-i01-rds-egress-20261127
aliyun ecs CreateSnapshot --region cn-shanghai --DiskId d-uf6i1vsrq19akrp3fvez --Category Standard --RetentionDays 1 --SnapshotName zhiqiran-i01-ecs-pre-vpc-20261127 --Description 'One-day ECS rollback snapshot before VPC migration' --ClientToken zhiqiran-i01-pre-vpc-snapshot-20261127
aliyun ecs StopInstance --region cn-shanghai --InstanceId i-uf6i1vsrq19akrpa10el --ForceStop false --StoppedMode KeepCharging --DryRun true
aliyun ecs StopInstance --region cn-shanghai --InstanceId i-uf6i1vsrq19akrpa10el --ForceStop false --StoppedMode KeepCharging
aliyun ecs ModifyInstanceVpcAttribute --region cn-shanghai --InstanceId i-uf6i1vsrq19akrpa10el --VpcId vpc-uf6gx92lamuioxhl9i93l --VSwitchId vsw-uf6r5lzyp0z4ap4c4kldi --SecurityGroupId.1 sg-uf6fjkl8amdavx7vkkbl
aliyun ecs StartInstance --region cn-shanghai --InstanceId i-uf6i1vsrq19akrpa10el
aliyun ecs DescribeInvocationResults --RegionId cn-shanghai --InvokeId t-sh074d03gyv0cg0
aliyun ecs DescribeInvocationResults --RegionId cn-shanghai --InvokeId t-sh074d08pwp0fls
aliyun rds DescribeDBInstanceSSL --region cn-shanghai --DBInstanceId pgm-uf6hs61s4ln82yw1
```

本地 TLS 探测脚本、云助手实际发送的脚本及返回、只读 SQL 脚本和结果在根目录 `.artifacts/i01-ecs-rds-20261127/migration/`。仓库回执保留脱敏摘要及云端记录索引。候选在独立检出的 `apps/learn` 运行以下命令。

```sh
env -i PATH="$PATH" LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --validate-only
```

## 当前开发 RDS 的 I01 准入顺序

| 顺序 | 现状、责任与下一步 |
| --- | --- |
| 1 · 审定双库边界 | 数据库负责人。候选库名为 `zhiqiranxyz_l2_i01_learn` 与 `zhiqiranxyz_l2_i01_tool`，现有 0/2。两个现有开发应用库不向 `PUBLIC` 授予 `CONNECT`。配置中的建库管理员有 `CREATEDB`、`CREATEROLE`，但对维护库 `postgres` 无所有权、无 `SET ROLE` 到 owner 的权限、无 `CONNECT` 转授权限。该系统库仍有默认 `PUBLIC CONNECT`，现有 W2 `04-cross-db.sql` 会拦截。先确认可接受的维护库边界及核验方式，对两个应用数据库要求相互拒绝跨库，并拒绝既有登录进入测试库。保持维护库配置，等确认方案与 SQL 范围再执行。 [历史 W2 隔离检查](../../../../admission/l2-i01/w2-sql/04-cross-db.sql) |
| 2 · 落实两个空库和运行时私网配置 | 数据库负责人和部署负责人。获准后分设 owner、迁移和低权限运行身份，先建空库并取基线，适用迁移以本候选冻结清单为准。连接使用现有证书覆盖的名称，从 I01 运行单元解析或路由到 RDS 私网地址，实际验证 Learn 和 Tool 的 TCP 对端与 `verify-full`。地址变化时需检查发布配置。登记公开端点保留证据。 [冻结范围与 SQL](../../L2-G-F/attempt-09/scope-and-sql.json) |
| 3 · 完成 I01 构建前准入 | 环境、SSO 与发布负责人。补齐四个隔离 HTTPS Origin、两个专用测试身份、双库指纹、schema 基线、目标、部署及配置摘要，以及 `target-probe`、`readonly-sql`、`test-session-logout` 的可引用动作批准和时窗。以冻结候选运行带批准文件的 `--validate-only`。 [准入组装](../../../../admission/l2-i01/next-admission.md) |

目录查询共执行 3 次，1 次现有测试库身份组合被拒，2 次在现有开发库 `zhiqiranxyz` 内以普通身份执行只读事务成功。只读取 PostgreSQL 系统目录。数据库创建、权限写入、业务迁移、应用安装和正式库创建均为 `NOT_RUN`。正式运营前需按当时实际目标复核同实例测试与正式数据库的权限、容量与恢复边界。
