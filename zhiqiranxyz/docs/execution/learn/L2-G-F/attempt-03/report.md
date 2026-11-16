# L2-G-F 正式审查

2026-11-16（Asia/Shanghai），候选 `ce623fce59da81e77258177a8eb7c86d59b92095` 的 L2-G-F 判定为 **FAIL / BLOCKED**，候选处置为 **FIX_REQUIRED**。L2-I01 真实联调准入阻断，执行状态为 `NOT_RUN`。本轮由实施代理 Codex 审查，独立人工签认 `NOT_RUN`。历史 `43fb4d8` 的 PASS 继续绑定原候选。 [本轮 Gate](./gate.json) · [历史 Gate](../attempt-02/gate.json)

## 同候选 F 证据及定向复验

复核 L2-F08 验收 ID `645d2d78-e862-45e5-8026-aac807bd9d3d`、候选清单 SHA-256 `71eca0da840ef4a1e52b72fcd480f92a573ce72dc47312d74749e48986ddb20d`。校验 1,045 项候选输入、670 项 runner 输入与该提交的 Git 原件，核对 295 个本机构建文件和 8 份补充报告，并确认 001–047 与父提交逐文件相同。原报告 Learn 596、Tool 267、www 21、API 21、shared 8，共 **913 项通过**。复核了 562 条前置选择器映射、L2-GF-001 原修复的 2 条断言、Learn 16 条和 Tool 5 条 F08 runner 选择器。 [证据校验](./f-evidence-check.json)

本轮补跑 8 项仓库回归和 2 项审查探针。原回归全部通过，两个探针重现以下阻断。PDF 复验使用合成原件和隔离渲染，宿主允许渲染包装器调用 `/bin/ps` 作资源监测。 [定向日志](./targeted.txt) · [探针源文件](./sql-role-probe.test.ts)

| 复核项 | 本地观察 |
| --- | --- |
| 获准线上课独立原件 | 原件 GET 200 且字节一致，HEAD 长度正确，Range 206 且返回字节正确。未登录 401，其他账号及旧绑定 403。 |
| 审批和换源 | PDF 分页预览和审批后可下载。撤销即时拒绝 Range。换源后旧批准失效，换回原字节仍须重新批准。新线上发布保留独立原件；旧线下发布方案拒绝。 |
| 048 前向迁移 | 合成混合库重放 048 两次，保留线上在籍权益和有效线上目标。旧线下入学记录失效，旧下载目标禁用，旧打包租约终止并推进代次，新运行时旧路由返回 404。 |
| 退役角色与回退 | 仅重放当前授权脚本时，旧课堂和打包样本 RPC 执行权关闭，旧文档角色的四项执行权保留。重放父提交授权脚本恢复三项采样的旧 Web/Worker RPC 执行权。 |
| 首批线上受众 | 持有效旧线上权益但无首批准入的账号，课程接口从 047 的 403 变为 048 的 200。原件仍拒绝。PGlite 中以 Web DB 角色和事务 `real` 模式调用快照，迁移前为 `42501`，迁移后可读。 |

## 阻断发现

1. **L2-GF-002 · 旧文档生成服务权限退役不完整。** 048 将旧准备记录置为失败，撤权循环遗漏 `learn_document_runtime`。当前 `permissions.sql` 对该角色仍授予 `prepare/input/finish/fail` 四项执行权。实测四项在迁移后和重放当前授权后均为真。013 的特权函数仍可读取当前课程来源、准备生成记录并登记产物。验收须覆盖已有角色、历史角色成员关系、新旧授权脚本及角色缺席后重建，保持线上 PDF 预览和隔离转换角色正常。 [048 撤权](../../../../../apps/learn/db/initialization/048-retire-offline-teaching.sql#L148) · [运行授权](../../../../../apps/learn/db/initialization/permissions.sql#L54) · [013 函数](../../../../../apps/learn/db/initialization/013-generated-documents.sql#L32)
2. **L2-GF-003 · 已迁移数据库重放旧授权会恢复旧执行权。** 在同一 048 数据库，重放父提交 `permissions.sql` 后，`learn_people_index`、`learn_classroom_command`、`learn_complete_package` 的有效执行权从拒绝变成允许。再次执行 048 可撤回这三项，旧文档四项仍允许。本项只确认权限复活，真实旧镜像交付和已取消作业能否产生结果仍为 `NOT_RUN`。兼容回退须在开放流量前验证当前数据库围栏和实际角色权限，阻断旧授权重放或由 DB 层拒绝退役操作。 [迁移和授权日志](./targeted.txt) · [回退政策](../../../../../apps/learn/scripts/delivery-policy.mjs#L137)
3. **L2-GF-004 · 048 覆盖了 044 的课程首批受众校验。** 048 重建 `learn_read_current_course` 时保留了学习端、线上上下文和科目筛选，漏掉 044 的 `learn_first_batch_context`。课程快照沿用该入口，仍在籍但未入名单的合成账号可读课程。独立原件另经访问基函数校验，本用例下载保持 403。修复须在 048 及后续迁移状态同时覆盖未登记 offering、错误内容摘要、受众撤销或过期、恢复隔离，以及有效准入正例。 [044 首批校验](../../../../../apps/learn/db/initialization/044-first-batch.sql#L146) · [048 课程读取](../../../../../apps/learn/db/initialization/048-retire-offline-teaching.sql#L86) · [快照入口](../../../../../apps/learn/db/initialization/005-arrangement.sql#L288)

## L2-I01 真实联调准入条件

1. **修复并重新冻结候选。** 先完成 L2-F08-01/02 的受众和退役权限修复与复验，由 L2-F08-03 冻结新 SHA。新候选须有匹配的 F 回执、候选清单摘要和 **L2-G-F PASS**。原 `43fb4d8` 的 PASS 在准入验证中返回 `STALE_ADMISSION_RECEIPT`。 [准入本地检查](./admission-check.json)
2. **补齐准入与部署工具链。** I 阶段用例登记为空，L2-I01 整包与三个子任务都返回 `MISSING_STAGE_ASSERTIONS`，`--validate-only` 同样经过此检查。登记并实现隔离的 `tests/integration/` 断言，统一 runner 与交付政策。线上 L2 已取消 L1-RELEASE 前置，交付校验仍要求它，须改为核对实际运行基线或确认空库。完成 Tool Web/Worker 的交付单元及不可变制品，验证完整部署清单。 [I runner](../../../../../apps/learn/scripts/stage-policy.mjs#L1301) · [Flow 执行契约](../../../../../apps/learn/deploy/flow-contract.json#L29) · [交付校验](../../../../../apps/learn/scripts/delivery-policy.mjs#L202) · [部署单元](../../../../../apps/learn/deploy/units.json#L32)
3. **冻结真实隔离目标和授权。** 用户批准明确的非生产目标、可用测试内容与账号、访问和迁移/恢复操作范围、操作者及窗口。绑定候选 SHA、隔离租户、Flow/ACR/ECS 目标、镜像与配置摘要、RDS TLS 和最小权限角色、私有 OSS 及 RAM/STS、SSO HTTPS/Origin/注销、线上 Worker/隔离转换、合规测试材料和限定受众。登记空库或当前 schema/ACL/作业/对象基线，指定备份、停止旧进程和回退判定。
4. **把恢复隔离校验设为开放流量的前置。** 在 F 复验本地空库和混合 047 库前向迁移、已撤权会话/链接/作业、旧镜像及授权配置组合。获准进入 I01 后，在隔离原生 PostgreSQL 重验并发停切、权限和已批准原件，验证回退镜像持续使用现行 SQL 与权限。恢复 048 之前的快照时，恢复目标保持隔离，补齐前向迁移和当前授权，核对旧角色、旧入口、旧租约和历史审批不可用，验证当前获准学员的审批与 GET/HEAD/Range 后才开放。当前原生恢复代码用 `--no-acl` 并核对备份和授权文件摘要，仍需对恢复后的 048 围栏提供可见证据。 [数据库运行手册](../../../../../apps/learn/db/README.md#L7) · [原生恢复入口](../../../../../apps/learn/src/server/postgres-recovery.server.ts#L275) · [I/P 移交](../../../../../apps/learn/acceptance/first-batch-handoff.json)

## 未验证项与再审

本轮未重跑整套 F。原生 PostgreSQL 空库、真实存量迁移及回退恢复，真实 SSO/RDS/OSS、镜像/Flow/CI、两项工具真实供应商、性能、线上试点和发布均为 `NOT_RUN`。真实存量角色、持有的旧链接及待回收对象归属为 `UNKNOWN`。没有真实云调用、生产凭据、源代码改动、新提交、推送或部署。

`audit.py` 对留存 F 回执、Git 原件、原报告及本机构建重算校验。 `recheck.sh tests/first-batch.test.ts tests/online-retirement.test.ts --reporter=verbose` 在候选 HEAD 上重跑定向测试。 `check-admission.mjs` 只执行本地政策拒绝检查，未生成真实准入。下一可执行为 **L2-F08-01 本地修复**，再重跑受影响回归并提交新候选审查。 [证据校验脚本](./audit.py) · [定向复验脚本](./recheck.sh) · [准入校验脚本](./check-admission.mjs)
