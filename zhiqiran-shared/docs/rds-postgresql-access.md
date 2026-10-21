# RDS PostgreSQL 接入

数据库由 `@zhiqiran/platform/database` 通过标准 `postgres` 驱动连接。认证仓储保留通用链式接口，由 `relational-server.ts` 转换为标识符经过校验、值参数化的 SQL；该接口只允许在服务端使用。

业务连接使用 `DATABASE_URL`，初始化连接使用 `DIRECT_DATABASE_URL`，不自动回退到业务账号。浏览器通过服务端 API 访问数据。

完整配置和命令见[环境配置指南](../../docs/阿里云RDS-PostgreSQL环境配置指南.md)。当前仅完成代码与文档调整，未配置真实 RDS。
