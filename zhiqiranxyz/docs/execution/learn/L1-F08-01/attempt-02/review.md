# L1-F08-01 修复验收：GF-001/002

结果：`DONE / PASS_F_CONTROLLED`。GF-001/002在实现及本地受控验收范围关闭；GF-003仍OPEN，F08-03和F08包仍FIX_REQUIRED。L1-G-F保留`FAIL / BLOCKED`，其他8Gate、真实I/P/RELEASE及课程教学验收均NOT_RUN。下一可执行任务是L1-F08-03修复、重跑整包并冻结新候选，再重审G-F；当前不准入I或L2。

本轮无真实云连接、生产凭据、原生PostgreSQL客户端执行、镜像构建、推送或外部发布。使用实际本地PGlite数据库/磁盘字节、合成账号/教材、localhost和既有断网转换沙箱。备份恢复正式驱动的SQL及工具/对象传输可注入；F以协议替代传输验证命令、数据和失败分支，不能写成已在RDS运行pg_dump/pg_restore/psql。

依据实施计划L1-F08-01及[L1-G-F原始审查](../../L1-G-F/attempt-01/report.md)。新增attempt-02，不修改旧回执、旧候选及原素材；[1491个原输入Git对象](./preserved-inputs.json)按原基线核对，状态为ORIGINAL_SCOPE_ONLY。旧G-F FAIL不是本轮新Gate结论，旧PASS也不重绑当前HEAD。

## 修复与证据

| 发现 | 实现 | 当前证据及边界 |
| --- | --- | --- |
| GF-001 | runtimeDatabase(real)调用configuredProductionDatabase，读取显式共享独立归档配置、绑定存储与DB指纹；事务至提交确认置于跨工厂锁内，UNKNOWN保留pending/锁，缺配置在数据库/凭据传输前拒绝 | [正式工厂删除/注销回执](./production-protocol/injection.json)、15项专项中的INJECT/CONFIG/ARCHIVE，以及[未知pending](./production-protocol/unknown-archive/pending.json)。实际本地SQL成功，未削弱原SECURITY_ARCHIVE_REQUIRED保护；真实共享卷/角色另验 |
| GF-002 | createProductionOperations组装createOperationsMaintenance、createRecoveryService、PostgreSQL快照/隔离恢复驱动和私有对象端口；新增独立管理CLI及构建/镜像登记 | [备份协议](./production-protocol/backup-protocol.json)、[恢复组合](./production-protocol/restore-protocol.json)、[维护重启](./production-protocol/maintenance.json)、[失败隔离](./production-protocol/restore-failure.json)、[构建](./runner/build.log)。传输替代，真实客户端/角色/TLS未运行 |
| GF-003 | 不属于本次01修复，原94条原子定义逐条适用性/当轮证据及完整新冻结仍待03 | OPEN，G-F及准入继续FAIL/BLOCKED，不复用旧候选签发新PASS |

机器可读关闭范围见[finding-resolutions.json](./finding-resolutions.json)。主要代码为[正式DB工厂](../../../../../apps/learn/src/server/platform/production-database.server.ts)、[正式管理组合](../../../../../apps/learn/src/server/production-operations.server.ts)、[PostgreSQL恢复协议](../../../../../apps/learn/src/server/postgres-recovery.server.ts)、[管理配置](../../../../../apps/learn/src/server/operations-config.server.ts)和[独立CLI](../../../../../apps/learn/scripts/production-operations.mjs)。[正式操作手册](../../../../../apps/learn/deploy/operations-runbook.md)包含配置、角色、审批字段、命令、UNKNOWN处置及I/P移交。

恢复首先验证不同的源/目标DB及对象存储指纹、相同构建来源、精确审批和空目标；持久隔离标记先于工具执行。生成恢复SQL后，在同一显式管理事务内恢复数据、收紧PUBLIC权限、应用最小角色权限并暂停旧访问；重放备份之后的删除及撤权，校验非空合成当前教材行及真实对象字节。只有最终源head仍匹配才解除基础隔离，旧权益/邀请/审批不恢复；失败和重试拒绝均保留标记。此非空当前行属于合成元数据，不代表又完成一次实际课程发布审批。原受控完整教材/权限路径随全量HTTP回归另行执行。

## 命令与实测

在仓库根执行：

```sh
node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F08-01
node zhiqiranxyz/docs/execution/learn/L1-F08-01/attempt-02/meta-check.mjs
git diff --cached --check
```

- 最终[runner回执](./runner/receipt.json)：`PASS_F_CONTROLLED`，check/test/build/http/www五条命令退出码全部0。learn **350/350、45文件**，含新增正式组合专项**15/15**；www **21/21**；Web/各Worker/管理入口及公开站构建成功。
- [本地HTTP日志](./runner/http.log)：原44组加F0702四组、F0703四组、F0801六组，共**58组**。F0801[浏览器回执](./http-browser/receipt.json)与当轮verificationId一致，externalRequests=0、realCloudCalls=0；原生断网包/转换执行仍受既有沙箱约束。
- 最终verificationId为`acbca3f3-9e47-469b-96d0-d9269efe9f7e`，执行基线`63eedbc18560730cdbe980070b4007fcaf6121d6`加工作树；回执中的dirty=true如实保留。
- 最终源码摘要为`f4e4cff6e1288dcbdb858eb756e97f0469c1c8791b6fa6e7bcb03c6e8b40d9ea`。[源码输入](./source-inputs.json)覆盖376文件及acceptance等实际runner根目录。配置、锁及夹具摘要亦由meta重算。回执保留dirty=true，不伪称最终Git提交SHA本身已执行；提交封存相同运行源码和随后文档/证据。
- [meta结果](./meta-checks.json)只证明本轮范围、哈希、测试/调用证据、旧文件保留和文档链接，不是新Gate或生产运行证明。

开发期先后有：类型声明传参错误造成一次check失败（已移除错误字段）；macOS /tmp符号链接别名被真实路径防护拒绝造成8个专项失败（测试改用realpath临时目录，未弱化保护）；随后专项14/14、15/15通过。初次完整350项通过后，将工具stderr缓冲改成总计8KiB上限，再完整重跑350项并通过。本次保留[开发运行日志](./development-runs/)及[前一源码回执](./development-runs/earlier-source-pass/receipt.json)，不把早期PASS当最终源码证据。封存检查首轮另因自引用输出尚未生成及日志末尾空行失败，已修正检查器对输出的处理和可读日志空白；[失败日志](./development-runs/f0801r2-meta-initial.log)保留，运行源码不受影响。原始日志字节在[raw-logs.tar.gz](./raw-logs.tar.gz)，可读副本仅按[log-format](./log-format.json)去控制符/规范空白。

文档提交基于计划v2.3.28/技术2.1.24，114任务中23DONE/1FIX_REQUIRED/90NOT_STARTED；并行ADP规划工作区保持独立，其126任务口径为23DONE/1FIX_REQUIRED/102NOT_STARTED。通过[文档快照摘要](./document-inputs.json)选择性暂存任务增量，不纳入并行认证PRD/规划内容，工作区原文本保留。任务状态在计划、技术、覆盖记录、索引和README同步；历史章节仍保留当轮数字，当前结论见各文档末节。[变更文件](./change-files.json)。

## 未决风险与后续门禁

- **GF-003为当前G-F阻断项**：原94条定义范围及当轮证据、RV与未验清单合并、全部适用F通过后重新冻结。旧52e4ab1候选已被审查拒绝，不复用本轮F08-01回执代替整包冻结。
- **真实协议NOT_RUN**：本地没有执行原生PostgreSQL工具；测试中的PGDMP文件是注入协议夹具，恢复数据来自真实本地PGlite快照。实际pg_dump完整归档、pg_restore TOC/生成SQL、psql单事务、所有者/SECURITY DEFINER/最小角色/TLS必须在获准I环境验证；真实已有数据库的权限准备/前向SQL也尚未执行。
- **介质与云NOT_RUN**：共享RWX卷的原子性、fsync、崩溃、多实例、存储身份/物理隔离及独立备份密钥，实际OSS/OIDC身份/字节/删除及统一账号来源均待I。host/bucket字符串指纹不能识别资源别名，真实隔离须登记核对。
- **可用性与时限NOT_RUN**：备份持有同库归档锁，其他请求可失败忙碌；真实负载/调度窗口、停止及告警、RPO/RTO在I/P。CLI已提供，未声称云定时任务或告警已部署。
- **兼容与交付NOT_RUN**：备份绑定构建来源，跨构建恢复需保留兼容镜像/配置或另行验证迁移。Debian客户端安装、匹配主版本、Node22干净安装/实际镜像及远端CI未运行；本机Node24.12.0成功不替代目标验证。
- **UNKNOWN与切换**：pending、遗留锁或quarantine必须保持拒绝；inspect只查询，无强制清理、自动恢复重试或流量切换。管理员核实、重新授权及发布须另行证据和授权。本轮零真实云、零外部发布。
