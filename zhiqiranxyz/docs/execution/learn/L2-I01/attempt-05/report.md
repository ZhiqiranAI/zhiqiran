# GitHub 到开发 ECS 自动部署接入

2026-11-27（Asia/Shanghai）。执行人 Codex。用户授权直接部署开发平台，GitHub 操作用本地 `gh`。目标为 `ZhiqiranAI/zhiqiran` 私有仓库、上海开发 ECS `i-uf6i1vsrq19akrpa10el` 和现有 `zhiqiranxyztest` 开发库。GitHub 到 ECS 的交付代码和基础设施已接入，首次应用启动 `BLOCKED`，生产发布 `NO-GO`。 [现有库部署准备](../attempt-04/report.md)

## 实际成果

| 项目 | 执行结果与证据 |
| --- | --- |
| GitHub 仓库与分支 | `gh repo view` 确认私有仓、当前操作者 `ADMIN`、默认 `main`。已推送验证分支 `codex/zhiqiran-ecs-deployment`，最新 SHA `4e9f6f6d6cd217379f60458d98f32fb2df625d57`。`main` 仍为 `9b1afc5946592681492201656ee962fa2f549305`。主工作区的既有改动保留。 [分支](https://github.com/ZhiqiranAI/zhiqiran/tree/codex/zhiqiran-ecs-deployment) |
| 托管功能验证 | 原 `main` 工作流调用退役的 `L1-F02`。本轮切换到 `L2-F08`，首轮失败于 Tool 非交互依赖安装，修复后通过安装。运行 `45973883374` 的 Learn `test` 子进程达到 600 秒上限，`SIGTERM`，没有完整 Vitest 分母。已给 hosted F08 增加逐文件输出、错误码和 20 分钟测试子进程上限。最新精确 SHA 运行 `45977390001` 已完成依赖准备并进入 `Run and review L2-F08`，尚无同 SHA F PASS。 [首次失败](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/45973501719) · [超时证据](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/45973883374) · [最新运行](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/45977390001) |
| 构建、部署代码 | F08 通过后自动构建 Linux/amd64 的五个镜像，Learn Web 和 Worker 共用镜像，六个运行单元在部署目标登记。三份基础镜像指向已核对的官方 digest，冻结 SQL 输入路径实际匹配 65 份。交付程序保存压缩归档、镜像 ID、SHA-256、SQL 摘要及 WWW Tool Origin。部署任务只接当前主分支候选，通过私有 OSS 和固定命令交付，启动时核对 SQL 版本与镜像摘要，冒烟通过才更新 `current.json`。本轮 Bash、Node、YAML 和差异静态检查通过。镜像构建及真实启动 `NOT_RUN`。 [交付代码和条件](https://github.com/ZhiqiranAI/zhiqiran/blob/4e9f6f6d6cd217379f60458d98f32fb2df625d57/zhiqiranxyz/apps/learn/deploy/github-ecs.md) |
| ECS 运行时 | 阿里云内网签名 RPM 安装完成。Docker `26.1.3/amd64`、Compose `2.27.0`、Docker 服务 `active`，实际运行应用容器 0。首轮按默认 releasever `3` 访问镜像源返回 404，改用 EL8 后通过。云助手 `t-sh074d4bv259uyo`，回读请求 `01A21C5C-FB00-5E59-AEB5-077F0F0633A1`。两条临时镜像源出站均已撤销，并回读原 RDS 规则在位。 |
| GitHub 开发部署环境 | 已创建 `zhiqiran-ecs-development`，允许的分支仅 `main`。登记 OIDC 提供商、发布角色和固定命令 ID。自动部署仓库变量尚未启用。 |
| 云角色与私有制品通路 | 已建 `zhiqiran-github-actions` OIDC 提供商与约定的 GitHub 环境发布角色，权限限该 ECS、固定命令和专用 OSS 前缀。GitHub Actions 实际 OIDC 换证和发布 `NOT_RUN`。ECS 已绑定 `zhiqiran-ecs-artifacts-readonly`。OSS 通路实际 1/1 通过，以 ECS 只读角色通过上海私网下载 112 字节，摘要 `34474018287ad3e3526ff8cba52995db82c894fef896c6191e7b0099fc55251f` 匹配，探针随后已清理。云助手 `t-sh074d67bvlhszk`，回读请求 `01A21C6C-3483-575D-8ADF-1A6ABBAC906B`。 |
| ECS 固定命令 | 执行器位于 `/srv/zhiqiran/bin/apply-ecs-candidate.sh`，已核对文件摘要 `0722b1d8e401672f53ff99e3f67437b47754d7773511368811f6a1c3271f177f`。处置初版命令编码错误后，新命令 `c-sh074d6cyjdxfk0` 实际字节和配置回读均相符，已登记到 GitHub 环境并绑定 RAM 策略 v2。用本地云身份调用执行器，调用成功，执行退出 `1`。`compose.yaml`、`runtime.env`、`approved-sql.sha256`、`www-tool-origin`、`smoke.sh` 均缺，启动被拒绝。云助手 `t-sh074d6e73m7q4g`，回读请求 `01A21C6D-F2FB-54C8-986C-B2467967C085`。 |

## 首次启动剩余条件

1. 交付负责人核对精确 SHA `4e9f6f6d6cd217379f60458d98f32fb2df625d57` 或其修复候选的 F08 和 Linux 构建制品。保留全部分母、失败和重试记录后，再将通过的候选并入 `main`。 [最新运行](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/45977390001)
2. DBA 在确认的既有库迁移范围内落实 Learn/Tool 前向变更及低权限身份，记录真实 applied SQL 摘要和私网连接。部署工作流对未登记 SQL 版本停止。 [既有库前向计划](../attempt-04/forward-plan.json)
3. 开发目标负责人提供 HTTPS/SSO 入口和安全配置注入引用，部署负责人据此完成 Compose 编排、预览隔离运行方式、实际 Tool 配置与冒烟。首次受限启动验证后再打开自动更新。 [交付与目标文件](https://github.com/ZhiqiranAI/zhiqiran/blob/4e9f6f6d6cd217379f60458d98f32fb2df625d57/zhiqiranxyz/apps/learn/deploy/github-ecs.md)

本轮 SQL 写入、应用启动、生产冒烟、I01 真实断言、正式发布均为 `NOT_RUN`。原始 F08 日志由 `gh run view 45973883374 --repo ZhiqiranAI/zhiqiran --log-failed` 及同 run 私有 `f08-d0f02d61bc81921e486d7110865953f65385486e` 制品定位。当前运行用 `gh run view 45977390001 --repo ZhiqiranAI/zhiqiran` 回查。云端原始回执可按上表 `InvokeId` 回读。本地脱敏索引位于 `.artifacts/gh-ecs-deployment-20261127/`。
