# zhiqiwen compensation sql

`apps/api/migrations/compensations/zhiqiwen` 用于承载 `zhiqiwen` 发布后发现数据问题时的前向补偿 SQL。

## 使用原则

- 优先做前向补偿，不直接回退已执行的 destructive migration
- 一个补偿文件只处理一类问题，文件名保持递增
- 补偿 SQL 必须保证可审计、可重放、可在预发环境先演练
