# GitHub Actions 到开发 ECS

`zhiqiranxyz-learn-fixture` 为同 SHA 执行 `L2-F08` 及证据复核，并在推送或手动运行时并行构建六个 Linux 镜像。Learn Web 与 Worker 使用同一镜像，中央 Auth 随开发候选独立交付。开发部署要求两个作业均成功。私有 Actions 制品包含 Linux 镜像归档、镜像 ID、归档 SHA-256、含 Auth 基础 SQL 的输入摘要，以及 WWW 引用的 Tool、Auth 和 Learn 开发入口。

自动更新目标为开发 ECS `i-uf6i1vsrq19akrpa10el`。GitHub 部署环境 `zhiqiran-ecs-development` 选择 `main`。工作流要求仓库变量 `ZHIQIRAN_ECS_DEV_ENABLED=true`，用 GitHub OIDC 获取阿里云临时身份，只从当前 `main` 的成功构建发布。正式 I01 和生产门禁继续使用各自的实测回执。

## 实际启用依赖

| 配置 | 绑定方式 |
| --- | --- |
| GitHub OIDC | 在部署环境登记 `ZHIQIRAN_ALIYUN_OIDC_PROVIDER`、`ZHIQIRAN_ALIYUN_DEPLOY_ROLE`。RAM 信任绑定 `repo:ZhiqiranAI/zhiqiran:environment:zhiqiran-ecs-development` 和 `sts.aliyuncs.com`。角色的云助手权限只覆盖指定 ECS 与预注册命令。 |
| 云助手 | 固定命令执行 ECS 上的 `apply-ecs-candidate.sh`。工作流调用不传脚本内容或自定义参数。环境变量 `ZHIQIRAN_ECS_DEV_COMMAND_ID` 记录实际命令 ID。 |
| 制品传输 | 使用 `oss://zhiqiranxyz/platform-delivery/ecs-development/` 专用前缀。GitHub 临时角色写入该前缀。ECS 使用受控实例身份通过上海 OSS 私网读取该前缀，主机需有据此配置的阿里云 CLI。 |
| ECS 工作负载 | `/srv/zhiqiran/shared/` 中的 `compose.yaml`、`runtime.env`、`approved-sql.sha256`、`www-tool-origin`、`smoke.sh` 由目标运维配置。Compose 本地使用 `ZHIQIRAN_LEARN_IMAGE`、`ZHIQIRAN_WWW_IMAGE`、`ZHIQIRAN_AUTH_IMAGE`、`ZHIQIRAN_TOOL_WEB_IMAGE`、`ZHIQIRAN_TOOL_WORKER_IMAGE`；转换器按已核验的 `ZHIQIRAN_CONVERTER_IMAGE_ID` 运行。 |
| 数据库和公开面 | DBA 核对既有库前向 SQL 和实际低权限连接。确认批准并已适用的 SQL 版本后，将对应制品 `sqlInputsSha256` 写入 `approved-sql.sha256`。`www-tool-origin` 与仓库的 `ZHIQIRAN_ECS_DEV_TOOL_ORIGIN` 一致。HTTPS/SSO、私有 OSS 和各运行单元由实际目标配置提供。 |

固定执行器验证制品和摘要，串行启动，只在 `compose --wait` 与目标冒烟均成功后更新 `current.json` 并输出同 SHA 回执。SQL 源变化时停止，交独立迁移流程。部署失败后保留 `pending.json`，先核对实际运行状态与兼容回退条件，再处理挂起记录。首次启用前，核验健康脚本覆盖全套运行单元，并实走同一候选的制品上传、私网下载及启动。

## 开发 Learn 私有 OSS

`learn-dev.zhiqiran.xyz` 以 `LEARN_OSS_CREDENTIAL_MODE=ecs_development_sts_file` 显式启用开发接入。现有 ECS 发布角色仅额外获得担任 `zhiqiran-learn-ecs-development` 的权限。开发角色对 `zhiqiranxyz` 私有桶仅有 `learn/ecs-development/` 前缀的对象权限。应用把逻辑 `learn/` 键映射到该前缀。

由宿主使用 `refresh-ecs-development-sts.sh` 生成 15 分钟短期凭据，每 5 分钟轮换。把 `/run/zhiqiran/learn-oss` 目录只读挂载给 Learn Web 和需要对象访问的 Learn Worker，容器内 `LEARN_OSS_STS_CREDENTIAL_FILE` 指向该目录中的 `sts.json`。`LEARN_OSS_ROLE_ARN` 使用开发角色 ARN。目录挂载使原子替换后的文件对容器可见。默认 SAE OIDC 配置仍用于相应目标。
