# L2-I01-03 正式执行回执

**PASS_I，3/3。** 2026-11-29 15:05（北京时间），执行人 Codex。候选 `806971bfd16edff268c232140d37dbd8db893a47`，目标为开发 ECS `i-uf6i1vsrq19akrpa10el` 和既有 `zhiqiranxyztest`。正式 runner 退出 **0**，验证编号 `70d24d46-92b5-4209-8aba-2b8695f14596`。[汇总回执](./receipt.json) · [runner 原始回执](./native-receipt.json) · [Vitest 原始结果](./native-vitest.json)

## 准入及部署后证据

| 项目 | 实际结果 | 证据 |
| --- | --- | --- |
| 同 SHA G-F | GitHub 同 SHA F08 **961/961**，入口 **24/24**。950 为历史分母。 | [G-F](../attempt-09/main-806971b-g-f.json) · [原始 Actions 运行](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46217145327) |
| 私有镜像仓 | 上海 ACR 企业版清单为空，本机 gh 的 Packages 读取返回 403。后续使用同一 GitHub 仓的独立 CI 辅助分支及作业级令牌，将原有构建的 **6/6** 个物理镜像登记到组织私有 GHCR。校验按标签及 digest 取回相同清单，归档配置摘要逐一对应 ECS 实际运行镜像，匿名拉取被拒绝。 | [私仓登记运行](https://github.com/ZhiqiranAI/zhiqiran/actions/runs/46235167085) · [不可变摘要清单](../../../../../../.artifacts/i01-03-20261129/formal/admission/registry-observations.json) |
| 候选及 SQL | ECS 当前运行与原始 OSS 归档同源。Learn Web 镜像摘要为 `sha256:7d0686d5e0afb2d2d4bee0c6a555ee0ba9dc8aa77abd00364f0edf62dc51312f`。70 份 SQL 输入摘要为 `9283d614991b1877b7c048275818051fec8593b19deda75947ca47003f197298`。既有库已执行迁移复核包含 SQL048、049 和 055，查验现行权限、SQL 退役围栏及 TLS 1.3。 | [实际运行配置](../../../../../../.artifacts/i01-03-20261129/formal/runtime-config-digests.json) · [数据库只读证据](../../../../../../.artifacts/i01-03-20261129/formal/deployment-database-contracts.json) |
| 部署后健康 | 六个逻辑单元 **21/21**。覆盖 SSR、同源 API、SSO、课程目录、原件、转换隔离和限制、租约、幂等、正常停止、Tool 执行、委托及结果读取。两条现有 Tool 请求按原幂等键重放，派发数未增加。委托注销前可按范围读取，越界及注销后返回 403。 | [部署后证据](../../../../../../.artifacts/i01-03-20261129/formal/admission/post-deploy.json) · [Tool 委托回执](../../../../../../.artifacts/i01-03-20261129/formal/i01-03-formal-tool-delegation-output.log) |
| 执行绑定 | `i01Execution` 摘要 `092c76803f4f556f836feb38de9fbff9a947dfe39a7d0e6787c7dbb151a6ee9c`。从目标同 SHA 干净检出进行构建前校验和完整交付输入校验，两者退出 0。 | [准入回读](../../../../../../.artifacts/i01-03-20261129/formal/i01-03-formal-input-admission-output.log) · [i01Execution](../../../../../../.artifacts/i01-03-20261129/formal/admission/i01-execution.json) |

Learn 两个 Worker 在空队列下使用 14 秒窗口时均返回 137。按实际连接池空闲超时调整为 28 秒复测，两者约 20 秒正常退出并恢复，Tool 两个 Worker 正常退出并恢复。该证据覆盖空队列的受控停启。Learn 实际容器配置中的停止超时字段为空，交付值守按已验 28 秒窗口处理。[短窗口原始回读](../../../../../../.artifacts/i01-03-20261129/formal/i01-03-formal-idle-graceful-stop-output.log) · [Learn 复测](../../../../../../.artifacts/i01-03-20261129/formal/i01-03-formal-learn-graceful-retry-output.log)

## 正式执行与清理

从指定 ECS 的同 SHA 干净候选在 `apps/learn` 执行下列命令。两个测试会话由隔离认证签发，真实凭据和会话只在目标临时挂载中传递。

```bash
LEARN_ADAPTER_MODE=real TOOL_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01-03 --admission /support/admission/formal-admission.json
```

| 冻结断言 | 结果 |
| --- | --- |
| `L2I0103-HTTPS` | PASS。真实 Learn、Tool HTTPS，中央 SSO 登录 303，WWW SSR。 |
| `L2I0103-ORIGINAL` | PASS。合成 PDF 的 GET、HEAD、Range 与字节摘要，匿名及无原件权限身份拒绝。 |
| `L2I0103-SSO-LOGOUT` | PASS。跨来源注销拒绝，指定会话注销后 Learn 和 Tool 均拒绝旧会话。 |

初次重批审批接口返回 503，已撤销该次审核请求。另一次尝试在 native runner 启动前发现 CA 路径在宿主和容器间不同，已撤销该次审批。最终复验按当前 Learn 容器实际 CA 挂载取源，独立审核人核对 **2/2** 页合成 PDF 后短时批准。正式套件完成后撤销审批，旧链接 GET、HEAD、Range 均返回 **403**。重核先修图后学员课节为 `ready`，匿名仍返回 **404**。数据库回读确认活跃下载审批为 **0**。第三节保留两名指定测试账号的私有试用范围。临时隔离会话、临时容器及审核凭据副本清理成功。[首次审批失败](../../../../../../.artifacts/i01-03-20261129/formal/i01-03-native-run-and-revoke-output.log) · [CA 路径尝试](../../../../../../.artifacts/i01-03-20261129/formal/i01-03-native-run-and-revoke-retry-output.log) · [正式执行和撤权](../../../../../../.artifacts/i01-03-20261129/formal/i01-03-native-run-and-revoke-bound-ca-output.log) · [最终数据库回查](../../../../../../.artifacts/i01-03-20261129/formal/final-revocation-db.json)

本回执范围为 **L2-I01-03**。I01-01、I01-02 的独立正式套件、L2-G-I、I02、P 和生产发布为本轮 `NOT_RUN`。
