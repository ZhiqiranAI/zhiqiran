# zhiqishu compensation sql

`apps/api/migrations/compensations/zhiqishu` 用于承载发布后发现数据问题时的前向补偿 SQL。

## 使用原则

- 优先做前向补偿，不直接回退已执行的 destructive migration
- 一个补偿文件只处理一类问题，文件名保持递增
- 补偿 SQL 必须保证可审计、可重放、可在预发环境先演练

## 推荐命名

- `0001_fix_validation_report_owner.sql`
- `0002_backfill_export_visibility.sql`

## 执行命令

```bash
pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqiranai db:migrations:compensate:api -- --scope zhiqishu --dry-run
pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqiranai db:migrations:compensate:api -- --scope zhiqishu
```

## 与回滚的关系

- 应用 / 站点回滚优先通过域名切回、SSR 服务回退和静态产物回退完成
- 数据库结构变更默认不做物理回滚，而是通过这里的补偿 SQL 做前向修复
