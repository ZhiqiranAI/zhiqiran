# L1-G-F重新审查：PASS / READY

2026-10-31（Asia/Shanghai）审查完成，**L1-G-F = PASS，准入 = READY（仅本期F范围）**。GF-001/002/003均在本地F审查范围关闭，无新增F阻断发现。[新Gate回执](./gate.json)绑定精确源码/候选；[旧FAIL/BLOCKED](../attempt-01/gate.json)及被拒候选保持原字节，未把旧结果改为PASS。

下一可执行 **L2-F09-01（F）**：按计划优先建立apps/tool公共框架、fixture/零云出站、SSO契约及本地检查。本轮未实施该任务。L1-I01仅满足G-F前置，真实资源、账号/权限、I测试集合、环境准入和外部操作仍须另行准备/授权；本回执不是已部署、生产放行或真实环境验收。

执行/复核为Codex本地验收审查，不冒充独立人类签认。其余8个阶段Gate及课程G0—G4仍NOT_RUN；本轮无真实云、生产凭据、原生PostgreSQL客户端执行、镜像构建、远端CI、推送或外部发布。

## 候选及全量交付

- 受测源码：`039cd7331af6616e2c1eb9e3745164743489be14`，源码摘要`6ddcb4eb62e068e9bacc0d8dfd749875859b8d1238bb6f22b63d8f4f3f040540`。
- 候选证据提交：`a8b5e380099e937ef0e8d9b6a1a90f8836e4e7c4`；[新冻结候选](../../L1-F08-03/attempt-02/runner/l1-candidate.json) SHA-256：`08c02740ee7986915416e8bc90b623c195ae938e16e16acd77dfcc0382f1ff7b`。
- 当轮完整F执行verificationId：`46e14d3a-35e4-4638-a1ea-9a87f0a3013e`；learn358/358、47文件、www21/21、58组HTTP/浏览器及check/test/Web/各Worker/www构建通过。630项源码/配置/锁/内容/共享输入和全部bundle摘要复验通过，代码自冻结后未变。候选内部Gate占位NOT_RUN保持原样，正式PASS在本目录单独回执中绑定。
- [8包24子任务矩阵](./delivery-matrix.json)核对F01文档/契约原范围、F02—F08现行正式实现及本轮运行组合；不把F01旧文档PASS重绑为运行证明。[候选核对](./candidate-review.json)明确本审查未重复358项整套，另执行33项修复专项。旧335/350/358历史运行各自绑定原SHA，不改为当前审查提交已执行。

依据实施计划7.1“本期完整业务F断言100%通过，正式实现齐备”。真实云、性能或真实教学未执行本身不是F失败；正式代码和受控正确性证据仍须齐备。本轮只审查源码、执行本地专项并增加审查/状态文档，没有修改应用代码、SQL、依赖清单或锁文件。

## 三项修复复核

| 发现 | 本轮核对 | 结论 |
| --- | --- | --- |
| GF-001 | AST确认runtimeDatabase(real)默认调用configuredProductionDatabase()，受控ports分支另存在；正式工厂读取共享独立归档配置并注入createDatabase。原SECURITY_ARCHIVE_REQUIRED保护保留，锁覆盖SQL事务到归档确认；本人删除/注销、配置缺失、跨工厂锁及UNKNOWN持久pending/锁测试通过 | CLOSED_F_REVIEWED；真实共享卷/多实例持久性留I |
| GF-002 | 非测试createOperationsMaintenance、createRecoveryService、createPostgresRecoveryPort调用各1处，实际管理组装/配置/CLI/构建入口存在；CLI在导入正式传输前validateProduction。专项验证一致快照协议、维护重启/停止、物理目标隔离、审批/来源、真实本地字节恢复与较晚删除重放、失败隔离/新runtime拒绝及禁止自动重试 | CLOSED_F_REVIEWED；原生PG客户端/RDS/OSS/OIDC、调度与RPO/RTO未验 |
| GF-003 | 原94定义逐字段核对原ID/来源/责任任务/检查点，209条精确具名分支绑定当轮报告和源码/实现/测试字节；缺项/失败/跳过/重名/陈旧回执/任意改列后期均拒绝；整包358项与新候选已冻结 | CLOSED_F_REVIEWED；只按下述适用范围计算，不报94条完整业务全PASS |

[正式调用链与源码摘要](./source-inspection.json)、[逐项关闭范围](./finding-resolutions.json)均指向冻结输入。33项新执行包含正式组合15项、原子证据4项、测量/负载准备3项、冻结器11项，全部passed，无skip/todo；生产协议用可注入替代传输及实际本地PGlite/对象字节，未启动真实云或原生PG工具。

## 原94条适用性审查

[逐项审查账本](./atomic-review.json)保留全部94行，不删分母：

| 原定义范围 | 数量 | 判定 |
| --- | --- | --- |
| 全部适用本期线下F | 90 | 精确当轮具名用例通过，正式实现/测试摘要匹配630项冻结输入 |
| 部分适用 | 2 | 本期切片通过，后期部分另列NOT_RUN，不把整条后期业务当PASS |
| 整体后期 | 2 | NOT_APPLICABLE_L1，保留原ID并明确L2 F任务；不计PASS |

92条含本期适用检查点，209条为分支映射记录，可复用同一实际用例，不能称为209项不同执行。重点复核的范围依据如下：

1. AC-OPS-02.L1-F08.01/.02的个人开始时间分母及人工学习修正/延期/失败，依冻结baseline的L1线下与L2个人学习划分，保留至L2-F08-01。L1运营无默认正文权限、用户问题状态仍适用并单独取证，未一起移走。
2. AC-COURSE-04.L1-F03.02保留L1不可变发布候选/审阅条件证明；“不自动更改历次成果”的个人尝试快照依原来源与baseline留L2-F03-01，不用发布nonce冒充个人尝试标准。
3. AC-COURSE-05.L1-F08.02的L1正文/预览/原件/HEAD/Range/ZIP及媒体配置围栏有证据，媒体流/字幕鉴权依三类课节与网关范围移交L2-F01-02。配置验证不证明已存在媒体流端口。
4. AC-OPS-04及线下AC14的F测量/负载准备已补代码和功能测试：正式API输出Server-Timing；52身份节奏、独立浏览器时钟/样本、3520项计划事件及可注入动作驱动可校验，故障停止不重试。F用无I/O动作和逻辑时钟；CLI真实执行事件数0，ACTIONS_COMPLETED_ONLY不等于性能PASS。真实浏览器/账号/负载及所有时限留P。

原F01全部主断言与历史移交仍按原范围NOT_RUN；本轮49项不是全平台未验总量，不能借本次L1范围决定删除L2/L3累计义务。

## 49项未验清单及风险

[移交复核](./handoff-review.json)逐ID/完整内容确认原41项不变，新增8项（4项跨期F、4项真实PG/共享归档/独立身份/浏览器负载），49项全部NOT_RUN；14项真实工具调用/独立复做/试讲定义仍无虚构操作人、复核人或结果。

- **I**：真实SSO事件/注销、RDS角色/TLS/事务/既有数据前向SQL、原生pg_dump/pg_restore/psql、OSS/OIDC及对象一致性/删除、共享卷fsync/原子性/崩溃/多实例、Linux/SAE转换端和实际部署链路未验。源码中的协议和独立身份配置不等于真实目标已验证。
- **P**：实际调度/告警、备份锁争用的可用性、负载/容量/浏览器/传播时延、RPO≤24h/RTO≤4h、真实教学/人类独立签认、岗位实名/容量仍待验；本机测试耗时不作为成绩。
- **内容/RELEASE**：素材平台发布权仍UNKNOWN，已下载离线字节不能远程擦除；正式目标内容/权限准备、流量切换、镜像推广与发布需相应Gate和授权，不由本次PASS开放。
- **候选隔离**：后续I须使用受审源码039cd733的干净候选/检出与精确Gate证据；不能把本次Gate的sha改成审查文档HEAD，也不能让并行L2代码混入L1候选。源码或共享输入改变须复验受影响项并另冻候选。
- **工具链**：本轮发现旧PGlite链接指向已失效/tmp目录；先从本机npm缓存校验锁定0.3.14的SHA-512，在learn/node_modules内恢复后复跑33项通过。未联网、未改锁/清单；Node22干净安装和实际镜像仍NOT_RUN。本机恢复不代替目标工具链验收。

## 命令、证据和状态

| 命令（仓库根，专项命令在learn内） | 结果与边界 |
| --- | --- |
| `node zhiqiranxyz/apps/learn/scripts/freeze-l1-candidate.mjs zhiqiranxyz/docs/execution/learn/L1-F08-03/attempt-02/runner` | 630输入及358/47、www21、58HTTP、94逐项/49未验完整性复验通过；不重写原候选 |
| `env -i HOME="$HOME" PATH="$PATH" LEARN_ADAPTER_MODE=fixture LEARN_LOCAL_FIXTURE=1 NODE_OPTIONS="--import=$PWD/scripts/fixture-guard.mjs" node node_modules/vitest/vitest.mjs run --config vitest.config.ts tests/production-operations.test.ts tests/atomic-acceptance.test.ts tests/measurement-preparation.test.ts tests/l1-closure.test.ts --reporter=json --outputFile=<本轮报告>` | 首轮18用例通过但DB测试模块未加载，success=false/退出1，不计33通过；本机缓存恢复后33/33、4文件通过。初次失败及依赖恢复证据保留 |
| `node zhiqiranxyz/docs/execution/learn/L1-G-F/attempt-02/inspect-review.mjs` | 调用链、8包24子任务、94逐项、49未验与33专项核对，形成新PASS Gate |
| `node zhiqiranxyz/docs/execution/learn/L1-G-F/attempt-02/verify-review.mjs` | 源码/证据摘要与纯本地准入策略检查通过：同SHA Gate仅满足I前置；旧FAIL、错误SHA、篡改摘要、dirty和缺镜像/缺I测试集合仍拒绝，未创建真实I准入 |
| `node zhiqiranxyz/docs/execution/learn/L1-G-F/attempt-02/meta-check.mjs` | 文档状态/文件范围/旧输入/日志/链接/候选复验；不是另一套生产或人类验收 |
| `git diff --check`、`git diff --cached --check` | 本轮新增审查/状态补丁通过；原冻结日志的两处尾空格保持原字节，不重写或放宽应用检查 |

本轮依据源码039cd733及其证据提交a8b5e38，审查提交另存，不伪称后续HEAD已执行358项整套。原先FAIL Gate、旧候选、所有历史回执、原件/教材/PDF均按[旧输入账本](./preserved-inputs.json)逐Git对象核对；新审查不重新绑定其SHA。[检查结果](./checks.json)、[meta](./meta-checks.json)、[完整变更](./change-files.json)、[原始日志](./raw-logs.tar.gz)及[格式记录](./log-format.json)。

计划/技术/覆盖记录/索引/README同步：24子任务/8包DONE；新L1-G-F PASS/READY，其余8Gate NOT_RUN，L2-F09包NOT_STARTED且F准入READY。提交基线为114任务、24DONE/90NOT_STARTED；并行ADP工作区为126任务、24DONE/102NOT_STARTED。通过[文档快照摘要](./document-inputs.json)只提交本任务增量，5份预存认证规划文件保留在工作区，不混入本轮提交。
