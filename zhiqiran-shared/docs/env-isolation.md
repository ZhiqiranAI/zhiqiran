# 双项目环境隔离与部署说明

## 隔离原则

- `zhiqiranai` 与 `ideatone` 必须使用独立的 `.env` 文件与部署环境组
- 数据库连接串必须独立，不共享 `DATABASE_URL`
- AI provider 凭证必须独立，避免跨项目串用 quota、日志与账单
- 统一认证、对象存储、资源分发域名建议按项目环境分离

## 文件模板

- `zhiqiranai/.env.example`
- `ideatone/.env.example`
- `zhiqiran-shared/docs/ai-env-matrix.md`
- `zhiqiran-shared/docs/db-integration.md`

## 部署检查清单

1. 确认项目级 `DATABASE_URL` / `DIRECT_DATABASE_URL` 已隔离
2. 确认 `OPENAI_*`、`ANTHROPIC_*`、`AI_CLOUDBASE_*` 未在两个项目之间复用占位值
3. 确认 `STORAGE_ADMIN_TOKEN` 仅出现在服务端环境
4. 确认 `ASSET_PUBLIC_BASE_URL*` 与 `SITE_PRIMARY_DOMAIN_*` 和项目匹配
5. 确认回滚时可切回上一组环境变量快照
