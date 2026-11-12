# ECS 首轮测试运行配置

该配置用于首批隔离联调。Web、ZIP Worker 和回收进程使用同一审核通过的镜像 digest。Web 只发布宿主机回环端口，由测试 HTTPS 入口转发。在线文件预览及其 Worker 关闭。按实际范围另确认 www 与认证中心的在运行版本。

- 每个服务使用独立的 `/etc/learn-ecs/*.env`，含各自 RDS 登录、首批测试 OSS 设置、HTTPS Origin、CSRF 配置和同一归档存储标识。业务进程不持有数据库管理员权限。部署不执行 DDL。
- 在宿主机按 Web、Worker 和 collector 分开准备 `/run/learn-ecs/sts/` 子目录。受信进程通过受限角色取得各自短期 STS，以原子替换写入 `credentials.json`。文件由容器内有效 UID 拥有并限制为 `0600`。内容字段为 `accessKeyId`、`accessKeySecret`、`securityToken` 和 ISO 时间 `expiresAt`。续签必须在到期前完成，测试时核对实际对象操作使用新凭据。业务容器应拒绝直接访问 IMDS，且只挂载本角色的凭据目录。
- 当前安全归档要求共享的 `0700` 目录和 `0600` 文件，三个服务以 UID 1000 运行在独立容器中。共享卷仅用于安全归档，凭据及环境文件独立挂载。权限验收须验证容器无法读到其他服务的凭据，且各自实际 OSS/RDS 权限符合正反例。
- 开机前冻结 `LEARN_IMAGE=仓库@sha256:摘要`、兼容回退 digest 及各自配置摘要。实际 Flow 主机任务、拉取身份、宿主机签发进程、网络限制与测试回调随准入单登记。仅凭这份 Compose 无法完成部署验收。
