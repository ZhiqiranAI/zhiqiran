# Zhiqishu 数据与对象存储口径

## 1. 目标

冻结知其数正式版的数据边界、表归属、对象存储目录与迁移顺序，作为 P1-05 的唯一口径。

关系型数据库统一采用 PostgreSQL 兼容能力，支持以下两种部署选项：

| 选项                   | 说明                   | 使用要求                               |
| ---------------------- | ---------------------- | -------------------------------------- |
| `Aliyun PostgreSQL`    | 自主管理或云数据库实例 | 与共享仓储、迁移脚本和索引口径保持一致 |
| `CloudBase PostgreSQL` | 托管型 PostgreSQL 实例 | 与共享仓储、迁移脚本和索引口径保持一致 |

统一配置项如下：

| 配置项        | 说明                          |
| ------------- | ----------------------------- |
| `DB_PROVIDER` | `aliyun_pg` 或 `cloudbase_pg` |
| `DB_HOST`     | 数据库地址                    |
| `DB_PORT`     | 数据库端口                    |
| `DB_NAME`     | 逻辑库名                      |
| `DB_USER`     | 连接账号                      |
| `DB_PASSWORD` | 连接密码                      |
| `DB_SSL_MODE` | SSL 模式，如 `require`        |
| `DB_SCHEMA`   | 默认 schema，通常为 `public`  |

本文仅定义逻辑模型、索引口径与对象存储目录，不绑定具体云厂商实现。

## 2. 表归属冻结

### 2.1 共享表

| 表名                   | 来源              | 用途                       |
| ---------------------- | ----------------- | -------------------------- |
| `user_profiles`        | `zhiqiran-shared` | 统一用户资料与角色承载     |
| `file_assets`          | `zhiqiran-shared` | 全局文件资产与对象存储映射 |
| `resource_attachments` | `zhiqiran-shared` | 通用资源挂载关系           |
| `export_products`      | `zhiqiran-shared` | 导出产物与分享分发         |
| `audit_logs`           | `zhiqiran-shared` | 审计日志                   |
| `background_jobs`      | `zhiqiran-shared` | 后台任务治理               |
| `credit_accounts`      | `zhiqiran-shared` | 积分账户                   |
| `credit_transactions`  | `zhiqiran-shared` | 积分流水                   |

### 2.2 `zhiqishu` 业务表

| 表名                           | 用途               | 归属模块        |
| ------------------------------ | ------------------ | --------------- |
| `zhiqishu_sessions`            | 问答会话头信息     | M03             |
| `zhiqishu_messages`            | 用户消息与系统消息 | M03             |
| `zhiqishu_responses`           | 回答聚合记录       | M03             |
| `zhiqishu_response_blocks`     | 结构化回答块       | M03 / M04 / M06 |
| `zhiqishu_animation_templates` | 动画模板           | M08             |
| `zhiqishu_animation_jobs`      | 动画任务           | M08             |
| `zhiqishu_generation_attempts` | 生成尝试记录       | M03 / M06       |
| `zhiqishu_validation_reports`  | 验证报告           | M06             |

## 3. 标准 block 类型冻结

正式版 `zhiqishu_response_blocks.block_type` 冻结为以下集合：

- `problem_understanding`
- `strategy_analysis`
- `step_explanation`
- `verification`
- `summary`
- `geogebra`
- `chart`
- `illustration`
- `animation_entry`

## 4. 关键数据约束

1. 所有归属型业务记录统一使用 `user_id`。
2. 问答主链路数据归属关系为：`session -> messages -> responses -> response_blocks`。
3. 上传、截图、视频、导出等媒体先写对象存储，再写 `file_assets`。
4. 动画、导出、图片题素材等与业务实体的关系统一通过 `resource_attachments` 或业务表字段建立。
5. 审计日志与后台任务统一复用共享表，不重复建模。
6. 业务层只依赖 PostgreSQL 通用能力，不绑定厂商专属权限模型、扩展语义和连接方式。

## 5. 对象存储目录冻结

```text
/{env}/
  /shared/
    /avatars/
    /exports/
    /attachments/
  /zhiqishu/
    /question-images/
    /render-snapshots/
    /videos/
    /html-exports/
    /temp/
```

## 6. 对象存储使用规则

| 目录                | 用途                   | 生命周期             |
| ------------------- | ---------------------- | -------------------- |
| `question-images/`  | 图片题原图与处理前素材 | 按业务保留           |
| `render-snapshots/` | 视觉校验截图、导出截图 | 按任务保留           |
| `videos/`           | 动画视频与媒体资源     | 按业务保留           |
| `html-exports/`     | HTML 导出产物          | 按分享与导出策略保留 |
| `temp/`             | 中间文件、临时渲染产物 | 开启自动回收         |

## 7. 迁移顺序冻结

1. 先准备共享表接入能力与连接串。
2. 再创建 `zhiqishu_sessions`、`zhiqishu_messages`、`zhiqishu_responses`、`zhiqishu_response_blocks`。
3. 随后创建 `zhiqishu_generation_attempts`、`zhiqishu_validation_reports`。
4. 最后创建 `zhiqishu_animation_templates`、`zhiqishu_animation_jobs` 等长任务相关表。

## 8. 查询与索引口径

- `zhiqishu_sessions`: `(user_id, updated_at desc)`
- `zhiqishu_messages`: `(session_id, created_at)`
- `zhiqishu_responses`: `(session_id, created_at)`
- `zhiqishu_response_blocks`: `(response_id, block_order)`
- `zhiqishu_animation_jobs`: `(user_id, status, created_at)`
- `zhiqishu_generation_attempts`: `(response_id, stage, created_at)`
- `zhiqishu_validation_reports`: `(owner_type, owner_id, created_at)`
- `file_assets`: `(biz_module, owner_id, created_at)`

## 9. 第一阶段结论

- 共享表与业务表边界已冻结。
- block 类型与对象存储目录已冻结。
- 第二阶段可直接开始编写 `apps/api/migrations/apps/zhiqishu` 下的业务迁移脚本。
