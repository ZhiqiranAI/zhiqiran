# 开发阶段数据库结构管理规范

2026-10-21：数据库统一采用阿里云 RDS PostgreSQL，开发阶段在新数据库中初始化。

不转移旧环境数据，不创建或读取迁移历史表，不按数据库中的文件执行记录决定是否跳过 SQL。旧迁移、补偿、状态查询命令已移除。

共享 SQL 放在 `zhiqiran-shared/packages/db-schema/initialization`；应用 SQL 放在 `apps/api/initialization/apps`。结构变更更新 SQL 和仓储定义；不把重复执行当作升级现有数据库的保证。

环境变量、初始化命令及当前验收范围见[阿里云 RDS PostgreSQL 配置指南](../../docs/阿里云RDS-PostgreSQL环境配置指南.md)。

旧实施记录保存在[历史文档](../../docs/history/database-migration-governance.md)，不构成当前 RDS 运行验收。
