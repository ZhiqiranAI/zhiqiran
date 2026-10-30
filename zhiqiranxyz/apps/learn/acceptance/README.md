# L1候选冻结与未验清单

从Git根执行：

```sh
node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F08
node zhiqiranxyz/apps/learn/scripts/freeze-l1-candidate.mjs <本轮runner目录>
```

整包必须包含F08-01/02/03并集，实际执行所有learn F文件、www、构建、localhost HTTP/浏览器后才冻结。03精确选择仍可验证实现，但不能替代整包冻结。缺文件、空套件、skip/todo、错误/取消、来源SHA/源码变动、旧兄弟回执、文件摘要不符或缺RV/原94条原子证据均拒绝；F/I/P集合独立，未知任务仍拒绝。失败保留FAIL，不生成空PASS。

本轮先提交源码，再对该不可变SHA执行。全局dirty可如实记录并行文档和证据变化，但冻结的代码/配置/锁/SQL/内容/共享依赖/公开消费者必须与该提交字节一致，无新未跟踪源文件；运行中源摘要变化也失败。sourceSha是实际受测代码提交，随后仅证据/文档的提交不能把原回执SHA改写成新HEAD已执行。后续选用别的源码候选须重新核验/执行，并取得对应Gate；本工具不签发I准入。

`l1-candidate.json`保存源SHA/摘要、逐文件输入账本、准确测试分母、完整运行组合证据摘要、RV01—RV09当轮具体test文件/名称、原94条逐项适用性/209个具名分支、六条组合旅程及49项未验义务。六条旅程来自当轮既有HTTP/浏览器与运行时SQL/对象断言的组合，不冒充一个共享数据库的单一长会话；保留各独立身份和测试库边界。58组浏览器/HTTP没有因汇总而增数。

运行verificationId传入受控子进程。主HTTP、样章编排/课件、个人数据和恢复回执必须同轮，旧.artifacts不能填补本轮缺执行。实际角色ZIP/本人导出字节与回执核对；www测试在本轮成功命令后复制。候选复验重新读取完整测试/日志、RV选择器及每个原子检查点的精确具名用例，核对原始文件和源码账本；不能只改摘要/汇总结论取得通过。冻结为wx一次写入，不覆盖已有候选。

L1 releaseScope仅线下班课、公开发现、讲义/投屏、文件与运营；源码公共模型保留无班自学和个人上下文，但不授权在线自学发布、工具/教练/评价或认证能力。原67来源、独立学员版、27PDF及14个真实教学定义不改；素材发布权仍UNKNOWN。F01规范回执仅ORIGINAL_SCOPE_ONLY，不能重绑为本次运行通过。

清单按assertionId/sourceTask/targetStage/targetTask/status/missingPrerequisite登记：18项RV真实I/P、9项资源/部署/SQL/性能/恢复/正式准备，以及原14项真实工具/独立复做/试讲等P定义；这些原41项不改，另追加4项跨期F切片和4项真实PG/归档/独立身份/浏览器负载义务；全部NOT_RUN，包含原始定义和证据要求。尚未到阶段不冒充BLOCKED，不把缺云账号算F失败；业务正式实现完整性仍须L1-G-F审查。

候选结论是FROZEN_F_CANDIDATE_ONLY，新候选Gate为NOT_RUN/NOT_ASSESSED；旧L1-G-F FAIL/BLOCKED及其被拒候选保持原字节；不能据此启动I或L2工具。下一可执行为L1-G-F审查：核对F01—F08全部交付及实际责任/审查输入，再决定是否放行。I/P/RELEASE必须另取准入和授权，不能用本地锁/构建定义替代Flow/ACR/SAE、真实身份/存储/SQL、多实例、Linux转换端、性能/RPO/RTO或真实师生验收。

`driveSchedule(plan, ports)`提供已实现的动作驱动：显式waitUntil/navigate/release/revoke/largeFile/convert/record端口，按同一时点成组调用，逐件记录成功/失败；任一动作失败停止后续时间点，不自动重试或报性能通过。52个映射身份的3514项导航/发放动作，加采样开始/中段/结束共6项大文件/转换动作，合计3520项计划事件；这些不是已经执行的真实请求数。F只用无I/O动作及逻辑时钟验证顺序/错误；P调用方必须先取得真实准入、账号/资源/预算授权，再注入浏览器及受控转换动作、真实时钟和原始记录器，不能用空动作或计划事件数取得P成绩。返回ACTIONS_COMPLETED_ONLY也只是动作完成，性能仍NOT_ASSESSED；正式CLI仅校验，executedEvents=0。

## GF-003 修复的原子证据规则

`l1-atomic.json`以F01原assertions.md的SHA及94个原ID为输入，另绑定冻结baseline/source-criteria。92条含本期适用检查点（含2条部分适用）、2条个人统计整体移交L2，不把移交计为PASS；个人尝试和媒体/字幕后续部分另列NOT_RUN。`l1-atomic.mjs`检查每条范围决定、正式实现符号/摘要、具名用例/输入分支和明确后续任务，禁止任意删行、改列移交、缺分支或伪报通过。

当轮atomic.json与Vitest报告、verificationId、SHA、sourceDigest及映射摘要绑定，包含每条状态和测试/实现文件摘要；validateRun重新生成比较，缺失/失败/skip/todo/重名/旧回执均不能冻结。历史350项报告不能覆盖新增测量/范围证据。原41项未验义务逐ID/内容保留，新增8项仅为NOT_RUN，P定义14份仍不填人名或虚构执行。

测量准备入口`node scripts/validate-l1-load-plan.mjs`只检查52会话、5分钟预热/30分钟采样、导航/发放节奏和浏览器各自时钟/最少样本，executedEvents=0；不接收目标URL/凭据或启动负载。正式API的Server-Timing仅是响应诊断，不等于页面主体/翻页/传播时延；真实账号/浏览器动作、全部原始样本、负载及RPO/RTO仍由获准P执行。源码冻结后只追加本文档，不改变已测代码；新候选仍须G-F重审。
