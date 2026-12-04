# L2-I01-03 同候选执行回执

2026-11-29，北京时间。正式 I01-03 **BLOCKED**。候选为 `8d6f6666edd217596cf1991ef110d3b74ae2f2a0`，目标为开发 ECS `i-uf6i1vsrq19akrpa10el`、RDS `pgm-uf6hs61s4ln82yw1` 的 `zhiqiranxyztest`。执行人 Codex。用户批准复用《提示词基础》第三节及合成 PDF、在开发私有 OSS 安装原件、登记下载审批，以及采用既有两名测试身份和隔离认证。24 小时窗口以任务启动时间保守记至 2026-11-30 09:48:09，授权登记于 09:50:58。SQL 限只读，课程受众限本次测试，导师限该课节任务且没有原件权益。[回执 JSON](./receipt.json)

## 实际执行

| 项目 | 分母与观测 | 原始证据 |
| --- | --- | --- |
| 同 SHA G-F 与制品 | 干净检出。G-F 源文件校验 **3/3**，托管 F08 **960/960**、命令 **24/24**。开发运行键 `46160878903-1`。私有归档与六个运行标签的镜像配置均匹配 **6/6**。原部署回执逐项记录了发布 OCI 描述符与 ECS 平台配置摘要的对应关系。 | [G-F](../attempt-06/main-8d6f666-g-f.json) · [本轮归档回读](../../../../../../.artifacts/i01-03-20261129/authorized/ecs-archive-configs-readback.json) · [原交付回执](../../../../../../.artifacts/gh-ecs-deployment-20261128/resumed/ecs-auto-8d6f666-deployment-readback.json) |
| 开发 HTTPS | 原开发入口健康和有效证书 **4/4**。候选冻结的 HTTPS 探针 **FAIL**。Learn 实际健康 200、fixture 登录 404、登录回跳 303。Tool 实际健康 200、fixture 登录 404，随后 `GET /auth/login` 返回 200，探针要求 303。原开发入口复核同样返回 200 HTML，`/api/login-info` 返回中央 SSO 入口。WWW 首页另行复核 200 HTML。 | [原开发入口](../../../../../../.artifacts/i01-03-20261129/authorized/ecs-target-binding-readback.json) · [路由诊断](../../../../../../.artifacts/i01-03-20261129/authorized/ecs-entry-route-readback.json) |
| 隔离认证与注销 | 首次启动因 ECS Python 3.6 参数不兼容退出 1，确认清理。适配后启动同归档 Auth、Learn Web、Tool Web 和 WWW，独立回环 `127.0.0.2:443` 使用 `zr_xyz_session` 和独立短期签名。两名指定账号登录 302，回跳匹配。冻结 SSO 探针 **PASS**，跨来源注销 403，Learn 同源注销 303，旧导师会话在 Learn 和 Tool 均失效。两条新建会话均已清理，临时容器和监听已关闭，原 Auth 保持 `zr_xyz_session_dev`。复跑共 **3/4**，退出 1，失败项为 HTTPS 探针。 | [首次回执](../../../../../../.artifacts/i01-03-20261129/authorized/ecs-isolated-auth-readback.json) · [复跑回执](../../../../../../.artifacts/i01-03-20261129/authorized/ecs-isolated-auth-retry-readback.json) · [配置摘要输入](../../../../../../.artifacts/i01-03-20261129/authorized/isolated-auth-config.json) |
| OSS 原件安装 | 原件 **16,301 字节**，写入 `learn/ecs-development/i01-03/` 的专用子前缀。ACL 私有、签名读回字节等于候选、匿名读取 403 `AccessDenied`，存储验证 **3/3**。 | [对象与摘要](./receipt.json) · [OSS 元数据](../../../../../../.artifacts/i01-03-20261129/authorized/oss-stat.log) · [匿名回执](../../../../../../.artifacts/i01-03-20261129/authorized/oss-anonymous-readback.json) |
| 样课与两名账号 | TLS 1.3 只读事务确认目标库。课程、工作稿、当前版、课节、offering 和应用原件资源均为 0，现有课程创建角色和课内发布审核角色均为 0。两名封存账号均启用，试用登记、该课权益和导师指派均为 0。匿名查询指定课节返回 404。已从同 SHA 生成单节合成草稿，公开课节清单为空。 | [只读结果](../../../../../../.artifacts/i01-03-20261129/authorized/db-i01-03-inventory.json) · [单节草稿](../../../../../../.artifacts/i01-03-20261129/authorized/third-lesson-draft.json) |

清单 SHA-256 为 `ec0bdaea4212c88c6a8a5e252258aec84c92ff73e5551fbd6093ef5b7e645d6d`。镜像归档 SHA-256 为 `eb2c6673fb294dfdbc57d44947edbcde054d577c5264ff306508032a2f6c2058`。交付 SQL 输入摘要为 `68301da5915f9032439014bdff928d91a3cc38aa1928df85abd09571e98fdebe`。本轮回环隔离认证使用的脱敏配置摘要为 `64c3d4a7ccdcb8f254dd121189bcee8e30e5b2b17b327673825b23e9e2c60406`。

## 命令与门禁

候选 `apps/learn` 中执行了草稿生成。草稿保留第三节正文、关联媒体和任务 `study.submit`，使用 `paid` 配置表示零公开课节，保留在本地，开发库无课程导入、价格和订单变更。

```bash
node --import tsx scripts/markdown-course.ts "$I01_THIRD_LESSON_SOURCE" --tasks content/fixtures/study-media/prerequisites.json
```

阿里云实际调用为 `aliyun oss cp`、`aliyun oss stat`、`aliyun ecs RunCommand` 和 `aliyun ecs DescribeInvocationResults`。ECS 隔离运行直接调用从同 SHA 提取的 `checkHttps` 与 `checkSso`，执行了正式三类断言中的 **2/3**，其中一项通过、一项失败。独立的正式 `node scripts/verify.mjs I --task L2-I01-03 --admission …` 为 **NOT_RUN，0/3**，因此没有正式 runner 退出码。应用原件 GET、HEAD、Range、跨身份拒绝、撤权、续学和导师反馈均为 **NOT_RUN**。下载审批登记、权益绑定和导师指派均为 **BLOCKED**。[隔离执行脚本](../../../../../../.artifacts/i01-03-20261129/authorized/ecs-isolated-auth-retry.sh) · [只读 SQL 脚本](../../../../../../.artifacts/i01-03-20261129/authorized/db-i01-03-inventory.mjs)

## 下次复核

| 责任方 | 缺项 | 复核条件 |
| --- | --- | --- |
| 课程负责人、Learn 管理员 | 需要能面向指定两名身份的私有单节试用入口和独立的课程管理、原件审核角色。该候选的在线课程读取依赖正式发布，真实运行拒绝合成稿走正式发布。现有内部试用合同对学员要求线下班级权益，无法直接满足本次自学上下文。 | 提供指定范围的试用入口和角色安全引用，或在新候选接入私有自学试用并取得同 SHA G-F。随后可核对原件审批、学员自学权益、导师任务指派及到期时间。 |
| Tool 负责人、交付负责人 | Tool 实际 HTML 登录入口与冻结探针要求不同。正式执行包还缺同目标的 `i01Execution`，包括正式交付契约证据和已绑定的样本 ID。 | 对齐 Tool 实际入口与探针契约。封存 `assetId`、`bindingId`、`enrollmentId` 及实际交付、迁移和目标回执，校验准入后执行正式 I01-03。 |
| 执行人 | 私有 OSS 原件已安装，尚无应用访问授权。 | 在有效窗口内核对授权及目标绑定，再实测原件读取、否权、撤权、续学及导师反馈。过期后重新登记目标操作窗口。 |
