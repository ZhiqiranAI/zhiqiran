# L2-F02-01 人工目标、可用时间与原始基线验收

`L2-F02-01 DONE / PASS_F_CONTROLLED`。F02包保持IN_PROGRESS，仅01完成，02/03 NOT_STARTED；不冻结F02整包、不提高Gate。[正式回执](./receipt.json)绑定源码`1e6c8d8d3bd4ecb8468d5a7579a87fb4a3df1dc9`、verificationId`076031a9-462e-40c7-bdc7-1032f940da92`，sourceBound=true。Node24.22.1、fixture，真实云/模型调用0。

## 实现、文件与行为

- 工作台新增 `/workspace/goals` 本人页面。最少填写本人目标，可用分钟留空为未知null、明确0与未知分开；场景/受众/成果/本人完成标准/时间说明可逐步填写，不虚构计划、欠课或能力。旧目标没有profile时保持未填写，不自动补成0或创建基线。
- 默认纯个人目标。独立工具用户无需课程授权，create不创建enrollment/class/session；可选关联只引用已有的本人当前自学授权。课程撤销/到期不删除原创目标/基线，保留原关联也不恢复课程访问。
- 本人输入基线任务、显式选择自述状态、原始文本、耗时、允许/实际工具并声明未由AI代写/回填。不会/未完成允许空原文和未知耗时；自述完成要求原文与本人耗时。记录追加，保存当时目标、时间容量、关联与修订快照；目标修改不覆盖原文。文本精确保留换行并转义显示，不执行HTML/Markdown或抓取附件。
- 只记录self_reported_manual输入路径和本人声明，不能证明站外文本没有AI参与；页面无生成/代填入口，源字段/模型/owner等伪造字段拒绝，Worker/评价角色无手工写入权。不写能力结果、可信前置回执或课程解锁。
- [SQL020](./forward-020.sql)沿用learn_goals，增加计划、原始基线与持久命令表。严格当前身份/本人/同源CSRF/64KiB JSON、账号/目标行锁、CAS与幂等，分页保持最早基线可达；Web仅有校验facade，无直接表更新或原始helper权限。实际角色测试在连接事务入口选Web角色后调用正式身份初始化与服务。
- 未知响应保留填写，只确认原请求；409保留草稿，显式读取最新修订不覆盖填写。数据只在当前组件内存，页面离开可能丢失未保存内容；不写localStorage。当前会话/目标访问失效清除私有填写及原文，旧异步响应不重新填回另一身份。
- 本人账户导出包含计划和原始基线/快照，不包含他人数据。软删除即隐藏，30天内恢复保留原记录；到期或账号清理删除原文/快照及计划，清空命令响应/摘要，不阻断匿名化。实际恢复replay purged事件也清理恢复副本。安全归档只放摘要。

[完整变更文件](./changed-files.json) · [源码文件](./source-changes.json) · [接口与限制](../../../../../apps/learn/docs/personal-goals.md) · [26项适用断言](./required-tests.json)

## 命令与结果

在`zhiqiranxyz/apps/learn`使用Node24.22.1：

```sh
node scripts/verify.mjs F --task L2-F02-01
python3 ../../docs/execution/learn/L2-F02-01/attempt-01/check-evidence.py
```

正式8命令全部exit0：`check`、`test`、`build`（Web/Worker）、完整原`test:smoke` HTTP、`test:self`权益浏览器、`test:study`实际媒体浏览器、`test:prerequisites`前置图浏览器、`test:goals`人工目标/原始基线浏览器。[Vitest](./vitest.json)450项/55文件，26本项+424回归，无失败/skip/todo。[断言映射](./assertions.json)以file#index绑定450个唯一caseId，原认证5参数分支仍沿用同名标题；[源码输入](./source-inputs.json)逐字节对应提交，元检查不替代功能测试或Gate。

| 验证 | 实际结果与边界 |
| --- | --- |
| 独立个人目标 | 实际无课程账号手工创建最少目标，[初始账本](./goals-initial.json)1计划、未知时间、null关联、0基线/0授权/0班级课次；不是自动领取或默认课程 |
| 未知提交 | 浏览器拦截真实POST：先route.fetch提交成功再丢响应，页面保留原文、确认同UUID/正文，最终只有1条基线；[首次基线](./goals-first-baseline.json)保留精确换行/HTML字面量、未知耗时、手工来源及原目标快照 |
| 原始与不会 | 双用户实际403隔离；第二条明确选择不会，空原文/未知耗时原样保留，0任务达标/0可信前置结果。原文中的img标记未执行、未产生外部请求 |
| 改写与重启 | 本人补充场景/受众/成果/标准、目标改写与45分钟后原基线/快照不变；实际服务器和PGlite目录重启、重新登录后[重启账本](./goals-restarted.json)仍保留原始记录，不称完整账号续学 |
| 课程失效 | 用户显式独立领取后才可选关联；管理员实际撤销后课程权失效，个人目标/2条基线仍可读/编辑至0可用时间，未创建替代enrollment；无班级或课次 |
| 导出/窄屏/退出 | 本人导出含原文与来源；1366/390截图已检查，窄屏无横向溢出；私有填写不落localStorage；当前SSO会话失效后页面清除原文和未保存填写 |
| 服务端/权限/隐私 | CAS/请求重放、分页读取原始版本、实际Web最小权限、worker拒绝、当前CSRF/大小/字段校验、软删恢复、真实purged删除重放、账号原文清理及实际SQL目录关闭重开均通过 |

[目标浏览器](./goals-browser.json)7组检查，外部请求0、pageerror0；[最终账本](./goals-ledger.json)1个人计划、2条基线、6条实际命令，1个显式领取且已撤销的self enrollment，0班级/课次/能力结果/可信回执。原始首版与首次保存及重启账本字节字段一致。[1366截图](./goals-1366.png)、[390截图](./goals-390.png)。本人口述的耗时/工具/来源未作独立真实性鉴定。

同verificationId回归：[权益](./self-browser.json)/[账本](./self-ledger.json)、[实际媒体](./study-browser.json)/[账本](./study-ledger.json)、[前置图](./prerequisites-browser.json)/[账本](./prerequisites-ledger.json)，以及[独立课程HTTP](./edition-http.json)、[完整教学HTTP](./teaching-http.json)、[运营与恢复HTTP](./f0801-http.json)。[客户端扫描](./client-boundary.json)未命中所列私有表/SQL/helper/数据库标记，仅为静态边界检查，真实授权由上述请求和角色测试证明。

[原始日志](./raw-logs.tar.gz)保留正式8命令、四浏览器server、开发阶段JSX map闭合/unknown数组序列化类型及测试夹具计数/摘要/认证/隐私helper名称修正记录。初期失败不计通过；最终源绑定运行无skip。构建中的既有TanStack inputValidator弃用及分块提示未阻断构建，后续依赖升级处理。

## Gate、风险与移交

[完整F01前置回执](./predecessor-f01.json)及[候选](./predecessor-f01-candidate.json)精确摘要/祖先关系通过，仍只绑定56cbe2d原F01范围，不重新解释为本轮或F03完整业务验收。[L1-G-F](./predecessor-gate.json)仍仅039cd733原候选PASS/READY；其余8Gate及真实I/P/RELEASE均NOT_RUN。

[移交](./handoff.json)：下一`L2-F02-02`稳定账号/授权/课节的阅读、播放、草稿、任务与接触/达标/复测分离；F02-03暂停恢复、旧设备冲突及完整多客户端续学流程未验。本项CAS/未知响应安全处理不能代替整个03。F03/L3实际成果/评价/教练、基线来源/能力的独立核验，原生PG并发/重试/角色部署/多实例/真实SSO/独立恢复/CI/目标容器留后续F/I；性能和真实学习观察留P。独立人工QA未分配，review为实现代理自查。

[环境](./environment.json)确认fixture、未使用生产凭据、未连接真实云、未改依赖锁、未推送或发布。[旧输入](./preserved-inputs.json)保持1860个历史证据、固定A/B产物、上游/锁及许可原字节。[文档输入](./task-document-inputs.json)区分已有并行草稿：工作树42包/126子任务，37DONE/89未开始；任务提交38包/114子任务，37DONE/77未开始。两者均12包DONE、F02一包IN_PROGRESS，其余未开始包分别29/25。原5份草稿保留，PRD未作本项改写。

[元检查](./meta-checks.json)与[摘要清单](./manifest.json)只复核来源、证据和字节一致性，不提升Gate。下一可执行`L2-F02-02`，仅F。
