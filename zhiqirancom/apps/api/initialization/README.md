# 开发阶段初始化 SQL

此目录保存 API 持有的业务初始化 SQL；共享表先由 `@zhiqiran/db-schema` 初始化。

执行入口为 `apps/api/scripts/db/initialize.ts`，默认 `--plan` 只读取文件；配置 RDS 后才显式 `--execute`。没有执行历史登记、自动跳过或补偿操作。
