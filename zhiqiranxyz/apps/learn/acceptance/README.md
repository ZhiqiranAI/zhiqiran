# L1候选冻结与未验清单

从Git根执行：

```sh
node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F08
node zhiqiranxyz/apps/learn/scripts/freeze-l1-candidate.mjs <本轮runner目录>
```

整包必须包含F08-01/02/03并集，实际执行所有learn F文件、www、构建、localhost HTTP/浏览器后才冻结。03精确选择仍可验证实现，但不能替代整包冻结。缺文件、空套件、skip/todo、错误/取消、来源SHA/源码变动、旧兄弟回执、文件摘要不符或缺RV证据均拒绝；F/I/P集合独立，未知任务仍拒绝。失败保留FAIL，不生成空PASS。

本轮先提交源码，再对该不可变SHA执行。全局dirty可如实记录并行文档和证据变化，但冻结的代码/配置/锁/SQL/内容/共享依赖/公开消费者必须与该提交字节一致，无新未跟踪源文件；运行中源摘要变化也失败。sourceSha是实际受测代码提交，随后仅证据/文档的提交不能把原回执SHA改写成新HEAD已执行。后续选用别的源码候选须重新核验/执行，并取得对应Gate；本工具不签发I准入。

`l1-candidate.json`保存源SHA/摘要、逐文件输入账本、准确测试分母、完整运行组合证据摘要、RV01—RV09当轮具体test文件/名称、六条组合旅程及41项未验义务。六条旅程来自当轮既有HTTP/浏览器与运行时SQL/对象断言的组合，不冒充一个共享数据库的单一长会话；保留各独立身份和测试库边界。58组浏览器/HTTP没有因汇总而增数。

运行verificationId传入受控子进程。主HTTP、样章编排/课件、个人数据和恢复回执必须同轮，旧.artifacts不能填补本轮缺执行。实际角色ZIP/本人导出字节与回执核对；www测试在本轮成功命令后复制。候选复验重新读取完整测试/日志及RV选择器，核对原始文件和源码账本；不能只改摘要/汇总结论取得通过。冻结为wx一次写入，不覆盖已有候选。

L1 releaseScope仅线下班课、公开发现、讲义/投屏、文件与运营；源码公共模型保留无班自学和个人上下文，但不授权在线自学发布、工具/教练/评价或认证能力。原67来源、独立学员版、27PDF及14个真实教学定义不改；素材发布权仍UNKNOWN。F01规范回执仅ORIGINAL_SCOPE_ONLY，不能重绑为本次运行通过。

清单按assertionId/sourceTask/targetStage/targetTask/status/missingPrerequisite登记：18项RV真实I/P、9项资源/部署/SQL/性能/恢复/正式准备，以及原14项真实工具/独立复做/试讲等P定义；全部NOT_RUN，包含原始定义和证据要求。尚未到阶段不冒充BLOCKED，不把缺云账号算F失败；业务正式实现完整性仍须L1-G-F审查。

候选结论是FROZEN_F_CANDIDATE_ONLY，L1-G-F保持NOT_RUN/NOT_ASSESSED；不能据此启动I或L2工具。下一可执行为L1-G-F审查：核对F01—F08全部交付及实际责任/审查输入，再决定是否放行。I/P/RELEASE必须另取准入和授权，不能用本地锁/构建定义替代Flow/ACR/SAE、真实身份/存储/SQL、多实例、Linux转换端、性能/RPO/RTO或真实师生验收。
