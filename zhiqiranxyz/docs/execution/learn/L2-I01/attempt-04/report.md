# 复用现有 RDS 的 I01 部署准备

2026-11-27（Asia/Shanghai）。执行人 Codex。用户取消 I01 专用双测试库隔离要求，使用现有开发 RDS `pgm-uf6hs61s4ln82yw1` 和 ECS `i-uf6i1vsrq19akrpa10el`。拟在既有 `zhiqiranxyztest` 中接入 Learn、Tool 和 Tool 共享账本，登记各应用运行身份。旧 W2 双空库和维护库 `PUBLIC CONNECT` 判据退出当前准入。生产发布仍为 `NO-GO`。 [现行准入交接](../../../../admission/l2-i01/next-admission.md) · [RDS 私网及公网验证](../attempt-03/report.md)

## 实际结果

| 项目 | 实际结果及证据 |
| --- | --- |
| 冻结候选 | `b80397520477bf18463015dc94f112c019faa431`。复用同 SHA G-F 955/955，重算冻结 SQL 65/65。Learn 与 Tool 的本地交付静态校验均通过，2/2。Flow 和 Tool pipeline 均为关闭状态，实际镜像未构建或登记。 [G-F](../../L2-G-F/attempt-09/gate.json) · [静态原始输出](./static-delivery.txt) |
| 同库接入规则 | 对冻结候选的 `validateI01Target` 执行 1 次本地策略检查。以相同既有库指纹和两项独立应用身份输入，校验通过。相同数据库可以分别登记 Learn 与 Tool 连接。目标实测 `NOT_RUN`。 |
| ECS 候选登记 | 云助手执行成功，1/1。写入 `/srv/zhiqiran/releases/b80397520477bf18463015dc94f112c019faa431/candidate.json`，`root:root 0640`，SHA-256 为 `fe769fe6c9aee9efd6649d0e8f0f2af03e2ea8bae38611d5795eb9187f9238cc`。内容为候选与 G-F 摘要，制品状态 `NOT_REGISTERED`。云助手 `t-sh074d1ya7m8000`，回读请求 `01A21C40-FF35-599B-A732-2E087316B206`。 |
| ECS 运行与拉取路径 | ECS 为 Alibaba Cloud Linux 3、x86_64、2 vCPU、约 1.8 GiB 内存、约 32.5 GiB 空闲磁盘。容器运行时、Node 和反向代理未安装。云助手 `t-sh074d1m9bw737k` 回读 `01A21C3D-4771-5811-9B10-2DF6D537394A`。系统自带 HTTP 软件源超时，镜像站 HTTPS 主机名验证失败。上海 ACR 私网 `/v2/` TLS 可达并返回 `401`，只验证了入口。按 `zhiqiran` 查找的企业仓实例为 0，其他私仓或构建服务尚未登记。云助手 `t-sh074d1pyglvfnk`、`t-sh074d239ol3jsw`，ACR 查询请求 `01A21C40-2763-5465-A3F9-83A2B08B165B`。 |
| RDS 既有库目录 | 两个既有库各只读检查 1 次，选定库补查 1 次，3/3 成功。两库各有 84 张 Learn 表，Tool 和共享账本均为 0；现用身份仍未满足冻结 runner 的 `limited` 条件。选定库见 SQL016 标记，未见 SQL017 标记，旧 `learn_people_index()` 仍在。仅观察系统目录和权限，使用既有公网 `verify-full`。 [双库原始目录结果](./rds-baselines.jsonl) · [选定库补查](./selected-baseline.json) |
| I01 预检 | 从干净候选执行 1 次，退出 `1`，`FAIL_CLOSED / MISSING_ADMISSION`。真实 I01 执行 0/7，I02 所需回执未签出。 [预检原始输出](./prebuild.txt) |

实际镜像构建、私有登记、数据库写入、应用启动、真实模型派发、线上冒烟和正式发布均为 `NOT_RUN`。交付输入中制品、配置和环境绑定摘要待采集。现有配置缺 `TOOL_DATABASE_URL` 和目标 SSO 配置。Learn、Tool、Auth、WWW 的实际 HTTPS Origin 和专用测试会话待登记。

## 部署执行顺序及责任方

1. **交付运维确认构建与 ECS 运行入口。** 优先提供现用构建服务及 ECS 可拉取的私有仓路径。备好已验证的容器运行时安装来源，固定 Learn/Tool/转换器基座、应用镜像、WWW 站点产物和实际拉取摘要。ECS 现有目录可继续用于同 SHA 候选。启动前登记 CPU、内存预算和每项运行单元映射。
2. **数据库负责人审定既有库前向 SQL。** 本轮按 `zhiqiranxyztest` 生成评审清单。Learn 从核对 017–054 及最终角色权限开始，先确认完整已装基线和备份点，再逐项选定执行范围。Tool 按共享账本 001、Tool 001–008 的顺序审查首次安装。分配低权限运行账号，核对旧路径、已授权内容和当前状态的保留。取得该范围和窗口后执行，并绑定真实 SQL 摘要。 [现有库 SQL 审阅清单](./forward-plan.json)
3. **平台和身份负责人完成 I01 启动配置。** 绑定真实连接、私网 TLS、四个 HTTPS Origin、SSO 回跳和注销会话、私有 OSS、Worker 及测试样本，核对实际部署配置和动作窗口。通过预检后完成目标启动与健康检查。收款关闭、模拟 API 禁用和 ADP 封闭均按目标实测。

## 实际命令入口

从 `zhiqiranxyz/` 使用云助手，下列标识可定位本轮命令与回执。只读 PostgreSQL 检查使用本地 `.artifacts/i01-deploy-20261127/read-existing-baselines.mjs`，凭据只进入本地客户端环境。

```sh
aliyun ecs DescribeInvocationResults --RegionId cn-shanghai --InvokeId t-sh074d1m9bw737k
aliyun ecs DescribeInvocationResults --RegionId cn-shanghai --InvokeId t-sh074d1pyglvfnk
aliyun ecs DescribeInvocationResults --RegionId cn-shanghai --InvokeId t-sh074d239ol3jsw
aliyun cr ListInstance --region cn-shanghai --InstanceName zhiqiran --PageSize 10
aliyun ecs DescribeInvocationResults --RegionId cn-shanghai --InvokeId t-sh074d1ya7m8000
node ../.artifacts/i01-deploy-20261127/read-existing-baselines.mjs zhiqiranxyztest
```

在冻结候选的 `apps/learn` 执行。

```sh
node scripts/deployment-check.mjs
node ../tool/scripts/deployment-check.mjs
env -i PATH="$PATH" LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --validate-only
```
