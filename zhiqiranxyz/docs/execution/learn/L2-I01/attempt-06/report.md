# 开发 ECS 首次受限部署核对

2026-11-28，Asia/Shanghai。执行人为 Codex。获准开发目标为上海 G 区 ECS `i-uf6i1vsrq19akrpa10el` 上的 `/srv/zhiqiran`，以及 RDS `pgm-uf6hs61s4ln82yw1` 中现有的 `zhiqiranxyztest`。开发部署 `BLOCKED`，发布决定 `NO-GO`。自动更新开关仍为空。获准交付范围保留真实收款关闭、模拟支付禁用和 ADP 封闭。 [上轮 ECS 接入](../attempt-05/report.md) · [首批范围](../../../../release/first-batch.md)

## 候选与托管验证

| 项目 | 实际结果与证据 |
| --- | --- |
| `main` 候选 | `0527fc6cde7d593a10ad919daf344af5138b62ed`。五个镜像构建成功，私有制品 ID `15254536409`。L2-F08 在 Learn 用例超时，632/638 通过、6 超时，后续应用分母 `NOT_RUN`。开发部署步骤已跳过。 [GitHub 运行](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46123363490) |
| 修复候选 | `54be6dad0004360aeea8864129e0dcf53f98bf89`。用独立干净检出修改六个 Learn 用例时限及托管 Learn 测试子进程上限。定向复测 6/6 通过。直接推送 `main` 被自动审批拒绝，修复已经由分支推送并提交 PR #1。 [PR #1](https://github.com/ZhiqiranAI/zhiqiran/pull/1) · [托管重跑](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46125486075) |
| PR 回执 | `gh run watch` 退出 0。PR 实际检出的合并验证 SHA 为 `e20ff280ab01b11c576137c95355f66acee23088`，L2-F08 和证据复核通过。Learn 638/638，Tool 267/267，WWW 22/22，API 21/21，Shared 8/8，合计 956/956。24/24 个子命令通过。镜像及部署在 PR 中跳过。原始 F08 回执 SHA-256 `a789e810856a5777a981602927783c6bfb5e8eeecf73b8a74f9010e391c5226c`，证据复核 JSON 摘要 `6a90ff32fc9a9da0a2c2101a1b51388a4eec3319d37c3a30a0f0d61cb2c1685e`。 [PR 运行](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46125486075) |
| 合并后的 `main` | 经常规 PR 合并，实际 SHA `94577261ebb5999236bbae84b235c5e5e77f8721`。Learn Vitest 638/638 通过，随后 `course-release-browser` 退出 1。PGlite 在初始快照启动时再次写入 `prompt-basics-public` 样课，返回 `58P02`。后续应用套件 `NOT_RUN`。原始回执摘要 `3211874bf74eb3a4468f4d3d672ff6a52e828bb75a514c9fb78030b686843c58`。 [合并记录](https://github.com/ZhiqiranAI/zhiqiran/pull/1) · [main 运行](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46126951257) |
| 合并后 Linux 制品 | 五镜像构建通过，GitHub 私有制品 ID `15255694052`，ZIP 归档 447,656,196 字节，GitHub 回执 SHA-256 `2194b805e9b39683c8851c7e048158108cda196491b42f67dfcd813537e6cf05`。本批 ECS 固定命令尚未部署。 |
| 发布快照修复 | `e71c6745fd1d665fae977a8a5ed2c28150e0cb64` 仅修改课程发布浏览器的样课种子开关。原课程断言保留。定向 Learn 构建、用例 1/1 和浏览器回执 `PASS_COURSE_RELEASE_BROWSER_FIXTURE` 均通过。本地原始记录位于本批证据目录 `course-release-retest/`。 [PR #2](https://github.com/ZhiqiranAI/zhiqiran/pull/2) |
| PR #2 托管重跑 | GitHub 工作流运行 `46128288076` 为 `failure`，fixture job 在启动前被账单或支出上限拦截，实际测试 0，F08 `BLOCKED`。仓库账单负责人恢复付款或 Actions 额度后重跑该 SHA。 [平台注释](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46128288076) |
| PR #2 同 SHA 本地全量复测 | 首轮经过课程浏览器后，Tool 265/267。隔离检出的依赖目录符号链接导致 Tool runner 把目录当文件读取，同一共享包又从两个检出被加载。修正独立检出的本地依赖布局，定向复测 2/2，同 SHA 全量重跑和证据复核均退出 0。Learn 638/638、Tool 267/267、WWW 22/22、API 21/21、Shared 8/8，合计 956/956，24/24 个子命令通过。F08 `PASS_F_CONTROLLED`，证据 `PASS_F_EVIDENCE_INTEGRITY`，真实云调用 0。候选回执 SHA-256 `a67dcdcd22196ced6f4ad9bd7de5b87fb09a3bdbfbaafe2de0916034ce49f0ce`。历史 950 项分母的总数差为 +6。 |
| 范围和 SQL | 两候选的首批清单字节相同，SHA-256 `692e6a90a6856f9df2db5b6811fe7bdce8b6a94167b155dec1f972ef396a93a9`。修复候选的 SQL 与 `main` 相同，现行清单的 65 份 SQL 文件均复算一致。950 项为历史比较分母。 [SQL 清单和源文件摘要](../../L2-G-F/attempt-09/scope-and-sql.json) |
| 开发构建配置 | 本地 `gh variable set` 登记 `ZHIQIRAN_ECS_DEV_TOOL_ORIGIN=https://tool-dev.zhiqiran.xyz`，随后的 `gh variable list` 回读相符，`ZHIQIRAN_ECS_DEV_ENABLED` 仍为空。该项随下一次镜像构建生效。 |

失败运行的原始记录可用 `gh run view 46123363490 --repo ZhiqiranAI/zhiqiran --log-failed` 回读。私有证据制品 ID 为 `15255087627`，含 F08 `receipt.json` 与 Learn `vitest.json`。本地副本在仓库根 `.artifacts/gh-ecs-deployment-20261128/0527fc6/`。PR 原始制品 `f08-e20ff280ab01b11c576137c95355f66acee23088` 已用 `gh run download 46125486075 --repo ZhiqiranAI/zhiqiran --pattern 'f08-*'` 下载到同批本地证据目录 `pr-1-fixture/`。

PR #2 在干净候选的 `apps/learn` 实际执行 `LEARN_ADAPTER_MODE=fixture TOOL_ADAPTER_MODE=fixture node scripts/verify.mjs F --task L2-F08`，复核前恢复两份生成路由，随后运行 `node scripts/review-first-batch.mjs` 并传入本次回执目录。原始记录见本批证据目录 `pr-2-local-f08/controlled-receipt/` 与 `pr-2-local-f08/evidence-review.json`。修复已推送 PR 分支，PR 仍为 `OPEN`。`gh variable list` 最终回读显示开发 Tool Origin 已登记、自动部署变量仍为空。

## 目标核对与下一步

| 项目 | 现状和实际证据 | 负责方与下一步 |
| --- | --- | --- |
| ECS 与 HTTPS/SSO | ECS 为 `Running`，公网 IPv4 `8.153.182.210`，阿里云 `DescribeInstances` 请求 `01A2213E-B617-51C0-9E75-36037C4DABAA`。域名负责人已添加四条开发 A 记录。DNSPod 权威回读 4/4 命中该地址。本地 Auth 地址指向 `localhost`。首次 HTTPS、SSO、回跳和注销实测 `NOT_RUN`。 | 域名与身份负责人补齐开发 Auth 服务及安全配置引用。部署负责人配置 TLS 和 SSO 回跳，验证独立测试账号。 |
| TLS 证书与回环实测 | 用户添加 TXT 后，DNSPod 权威值 4/4 匹配。Let’s Encrypt YE2 签发的四域名证书链已装到 `/srv/zhiqiran/shared/tls-development/development-tls.fullchain.pem`，到期 2027-02-26 16:03:21 +08:00，链文件摘要 `25699e1e4c14114033f747124a1b93a47830337e68750d92ea27eb81a11a4a1e`。私钥在 ECS 生成并留在主机。CSR 回执 `t-sh074glaetpc8ow`，安装与密钥匹配回执 `t-sh074gm7gk8almo`，两次退出 0。回环 TLS 证书链、SNI 主机名和 HTTP 200 实测 4/4，`t-sh074gmc6qfrvnk` 退出 0，回读请求 `01A22166-29C6-5E34-94F7-AC1F5EA7F392`。原始证据位于本批本地 `tls/`。 | 部署负责人提供受限反向代理入口，随后在应用启动后核对 SSO。公网 HTTPS/SSO 和应用冒烟 `NOT_RUN`。 |
| 开发反向代理 | 官方 Caddy 2.11.9 制品通过 SHA-256 核验并登记到开发私有 OSS。ECS 以既有只读身份从 OSS 内网下载，实际 `caddy adapt` 和 `caddy validate` 通过。二进制位于 `/srv/zhiqiran/bin/caddy-2.11.9`，配置位于 `/srv/zhiqiran/shared/tls-development/Caddyfile.loopback`，仅规划 `127.0.0.1:443`。云助手 `t-sh074gnbfcjb6dc` 退出 0，回读请求 `01A22170-5AC9-56C3-98EE-E3CF2A223180`。 | 部署负责人待受限应用和 Auth 端口就绪后启动代理及目标冒烟。 |
| ECS 入站 | 实例只关联 `sg-uf6fjkl8amdavx7vkkbl`，安全组完整回读仅有出站规则，显式入站 0 条，HTTPS 入站缺失。证据为 `DescribeInstances` 请求 `01A22152-D5AE-5CD2-8062-C51A858ED052`、`DescribeSecurityGroupAttribute` 请求 `01A22153-4194-590C-B84B-064315E546F4`。本轮无安全组写入。 | 目标负责人确认受限冒烟来源，部署负责人在获准窗口配置对应 TLS 入口并回读，验证未受邀请求拒绝。 |
| PostgreSQL 现库和角色 | 对选定库只读连接在 PostgreSQL 18.6 通过 `verify-full`，Learn 表 84，Tool/共享账本 0，017 标记未发现。现有连接为库所有者、没有 `CREATEROLE`。四个 Learn NOLOGIN 角色可复用，按部署命名查询的 Tool 角色为 0。实例账号类型回读请求 `01A22145-E46F-5B3E-973B-7EC50DFBB355`。 | DBA 从该既有基线确定应用登录身份和权限，落实 Learn 017–054、审核后的权限脚本、共享账本 001 和 Tool 001–008。登记实际应用 SQL 摘要，分别验证 Web/Worker 的低权限 TLS 登录及同库边界。 [既有库前向计划](../attempt-04/forward-plan.json) |
| ECS 到 RDS 私网 | 从 `192.168.16.14` 到 `192.168.0.99:5432`，DNS、TCP、PostgreSQL TLS 1.3 分别实际 1/1。沿用证书覆盖的主机名，CA 和主机名校验通过。已在 `/srv/zhiqiran/shared/rds-ca.pem` 登记公开 CA，摘要 `b44425d8002bd277bca73380cf2de5d0a17b0e050651295d2bc99acd3168885a`。云助手 `t-sh074glzd08gglc` 退出 0，回读 `01A22162-767E-5D57-BB60-8C0915CF2B63`。DB 登录 `NOT_RUN`。 | 部署负责人在低权限角色就绪后验证各实际运行单元的连接，并保留公网端点。 |
| 既有结构核对 | 只读库目录和本地 001–016 对比。表名 84/84、列结构 453/453、函数签名 168/168、索引名 109/109 一致。目录摘要 `51dc1ad6318f8f76f8912459535d8efdbea2345a2f582f130a4be611968111f3`。 | DBA 变更前记录实际备份或恢复点、旧作业状态与当前授权。函数体、索引定义、数据和旧作业行为留待适用实测。 |
| 备份基线 | 本地逻辑备份首轮超时，未生成可用本地备份。自动审批因完整数据库复制到本地的目标授权不足拒绝重试。仅回读现有托管备份，最新成功全量备份 ID `3254530820`，2026-11-27 18:47:21 完成，API 请求 `01A22158-B474-5F52-BDC5-FC820897E34D`。 | DBA 在数据库变更前确认适用恢复点及恢复授权。隔离恢复 `NOT_RUN`。 |
| 合成迁移预演 | 本地 PGlite 从 001–016 合成基线回放 Learn、账本和 Tool，64 份 SQL 执行通过，6/6 关键权限谓词有效，真实目标写入为 0。另验证了旧 Tool 权限脚本守卫调整后的本地投影。合成基线表数 84/0/0，回放后 149/23/6。 | DBA 核对真实角色、RLS 和已执行 SQL。真实迁移 `NOT_RUN`。 |
| 制品交付、运行编排 | 云助手 `t-sh074gi1xeew934` 读回请求 `01A2213B-00E8-5435-9B6B-261D349976DC`。Docker Compose `2.27.0` 已安装。目标 `compose.yaml`、`runtime.env`、`approved-sql.sha256`、`www-tool-origin`、`smoke.sh` 缺失，未发现已部署运行单元。 | 部署负责人绑定同 SHA 制品、目标配置与实际 SQL，配置六单元。核对 Learn Worker 在目标调用 Linux 转换器的实际入口与隔离权限，按 Tool Worker 启动契约登记获准模型配置。 [交付入口](../../../../../apps/learn/deploy/github-ecs.md) |
| 私有原件与冒烟 | 历史制品 OSS 已测私网下载。Learn 原件适配器需要实际服务 OIDC 令牌和受限 STS 角色，原件当前授权取流 `NOT_RUN`。目标冒烟、旧作业停切、支付/API 关闭和 ADP 封闭实测 `NOT_RUN`。 | 私有存储和部署负责人确认各运行身份、限定前缀及获准样本。首次受限启动后录制目标冒烟，保留失败原始记录。冒烟通过后再开启 `main` 自动更新。 |
| I01 构建前准入 | 干净修复候选在 `apps/learn` 实际执行下方命令，退出 1，`FAIL_CLOSED / MISSING_ADMISSION`。真实制品与目标授权的绑定 `BLOCKED`，真实 I01 `NOT_RUN`。 | 交付负责人待同 SHA G-F、开发目标、实际配置、获准动作与窗口齐备后生成 admission 并重新校验。 |

四条开发 A 记录为 `www-dev`、`learn-dev`、`tool-dev` 和 `auth-dev`。开发 Auth 暂按同 ECS 托管登记。DNSPod 权威回读主域名 `zhiqiran.xyz` 的现有 `CNAME` 是 `zhiqiran.xyz.tcbaccess.tencentcloudbase.com.`，本次开发部署保留该记录。

```sh
env -i PATH="$PATH" LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --validate-only
```

只读 TLS 目录和本地预演原始记录保存在仓库根 `.artifacts/gh-ecs-deployment-20261128/db/`，`catalog.json` SHA-256 `689ba67ab29ab33e7d82e6c5ba745bab64040cb982494d0458c665154e76d04b`，`compare-existing-baseline.json` SHA-256 `0c783dbd5bb38ab00b4ca65b3429fd1e6250d172ad6001ed149f747c8cf65cdd`，`rehearse-shared-db.json` SHA-256 `de339896d992f71878a2538f1a5d0f38971f4dd9ebaf9e35c2810c158147dc5e`。I01 拒绝原始输出位于同批证据目录 `i01-missing-admission.log`。
