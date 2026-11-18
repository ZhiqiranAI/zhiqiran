# L2-G-F 修复复审

2026-11-16（Asia/Shanghai），候选 `26ce8d4223895f50e14c7656ee5721ef60d710e9` 的 L2-G-F 为 **PASS / READY（仅 F）**。L2-GF-002、003、004 在该候选关闭。`ce623fc` 的 FAIL / BLOCKED 回执保留。审查由实施代理 Codex 执行，独立人工签认为 `NOT_RUN`。 [本轮 Gate](./gate.json) · [原失败 Gate](../attempt-03/gate.json)

## 阻断项复核

| 发现 | 修复与本地复验证据 |
| --- | --- |
| L2-GF-002 · 旧文档生成权限 | 049 删除四个退役文档 RPC，并撤销对应角色的档案读取和版本查询执行权。当前权限脚本不再授予旧文档角色。验证了已有角色、角色继承，以及迁移后才创建角色并重放当前权限的场景。线上原件预览、转换及 Web 下载的具名运行权限仍有效。 |
| L2-GF-003 · 旧授权回退 | 049 删除 24 个退役 RPC。在已迁移的 PGlite 库重放 `ce623fc` 及其父提交的两份完整授权脚本，均因退役函数不存在而以 `42883` 失败。回滚后旧角色权限仍失效，线上授权保留。以旧 Web、Worker 和继承文档角色直接调用采样 RPC，同样无法执行。 |
| L2-GF-004 · 首批课程受众 | 将首批 offering、内容摘要和受众校验恢复到 048 外层函数的下游。以 `learn_web_runtime` 和事务 `real` 模式在本机数据库复验，未入名单、摘要不匹配、受众过期或恢复后未重新准入均返回 403，获准账号读取返回 200。重放 048 后仍受校验。给 Web 角色补授课节路径调用的受控前置判断函数，私有课程函数仍拒绝直接调用。 |

[049 迁移](../../../../../apps/learn/db/initialization/049-online-retirement-fence.sql) · [完整旧授权回放](./rollback-check.json) · [用例源码](../../../../../apps/learn/tests/online-retirement.test.ts)

## 同候选回归与冻结

- PGlite 空库执行 001–049 及当前权限。混合 047 库执行 048/049 并重放，保留线上在籍权限、旧历史记录及对象登记，撤销旧线下权益和审批。旧包取消、租约清空及代次推进，旧文档记录转为失败。历史 SQL 001–048 对 `ce623fc` 逐文件一致。
- 已批准原件的 GET 字节一致，HEAD 返回 200、正确长度和空响应体，Range 返回 206、正确响应范围及字节。低权限 Web 和预览角色跑通 PDF 分页预览与审批。撤销后 GET/HEAD/Range 均为 403。换源再换回不会复活旧批准。新线上发布保留独立原件，跨应用首批路径在 049 上复验通过。
- 同 SHA 正式 `L2-F08` 回执为 `PASS_F_CONTROLLED`。共 **916 项通过**，Learn 599、Tool 267、www 21、API 21、shared 8。复核了 1046 项候选输入、671 项 runner 输入、562 条历史选择器映射及 295 个本机构建文件。L2-GF-001 原修复的 2 条断言保留通过。静态部署检查为 `PASS_STATIC_ONLY`。 [F 证据校验](./f-evidence-check.json)
- 候选清单 SHA-256 为 `2bc95079fc4232f17c3c1485b4c35d508cb854b80109a940cb1fe9f48d964bfd`，verificationId 为 `92858d17-4252-4b93-8315-cbf156dcc1d7`。 [F 回执](../../../../../apps/learn/.artifacts/verify/L2-F08/2026-11-16T11-58-23.910Z-abccff76-055b-426b-b35b-52d7f77ed6ae/receipt.json) · [候选清单](../../../../../apps/learn/.artifacts/verify/L2-F08/2026-11-16T11-58-23.910Z-abccff76-055b-426b-b35b-52d7f77ed6ae/candidate.json)

用 `LEARN_ADAPTER_MODE=fixture TOOL_ADAPTER_MODE=fixture node --import ./scripts/fixture-guard.mjs scripts/verify.mjs F --task L2-F08` 在 Learn app 重跑同 SHA 受控 F。仓库根目录可用 `python3 <本目录>/audit.py <完整候选 SHA> <F 回执目录>` 复核原件，或用 `node --import ./zhiqiranxyz/apps/learn/scripts/fixture-guard.mjs <本目录>/recheck-rollback.mjs <完整候选 SHA>` 回放两份完整旧权限脚本。

## 未验证项

L2-I01 真实联调为 `NOT_RUN`。I01 套件、包含 Tool Web/Worker 的真实部署单元及仍要求 L1-RELEASE 的交付政策是启动前待补项。原生 PostgreSQL/RDS 空库与存量切换、真实备份恢复、旧镜像兼容回退、SSO、私有 OSS、云角色、目标镜像、托管 CI、P 和发布均未执行。较早备份恢复后仍须在隔离状态执行 048/049、确认当前权限及回归原件下载，再开放流量。真实云调用 0，未用生产凭据，未推送或部署。 [I01 静态状态](./i01-static.json) · [迁移和回退说明](../../../../../apps/learn/db/README.md)
