# L2-F02-03及完整F02受控验收

`L2-F02-03 DONE / PASS_F_CONTROLLED`，完整`L2-F02 DONE / PASS_F_CONTROLLED`。01/02/03全部受控完成，13包/39子任务DONE，下一L2-F03-01，仅F。两轮绑定源码`85ce60e8ee9f71b882386c7904268b7aa28f8b19`，03 verificationId`5c40cab8-0598-4459-b839-fb146ee94021`、整包verificationId`867fb606-df4f-4e45-83f0-b32a4b5120c0`；sourceBound=true，不提高Gate。Node24.22.1，fixture，真实云/模型调用0。

[03正式回执](./receipt.json) · [完整F02回执](./full-f02/receipt.json) · [F02本地候选](./full-f02/f02-candidate.json)

## 业务实现与包级范围

F02-01的本人手工目标、未知/明确0时间容量、原始基线及快照，F02-02的稳定本人/授权/课节阅读、播放、精确草稿与准备状态、必修与人工确认/复测独立展示继续保留。新任务补齐账号续学暂停/恢复、旧页面冲突、幂等确认与保存中断恢复，不把课节草稿改成F03成果提交。

暂停在一个事务中先确认当前快照，再更新账号续学状态；保留阅读、播放、本人原文、准备状态、可信任务历史及复测待办。暂停不改变权益有效期或班级，不生成逾期、欠课、失败、能力通过或证书。其他当前页面观察暂停后冻结输入并停止真实播放器，恢复保留原记录且不自动播放/提交。纯控制pause接口可不带正文；常规页面提供“保存并暂停”。

独立账号续学状态修订在暂停/恢复时递增，课节revision在保存时递增；服务端同时检查两者。旧设备即使带最新课节revision，旧状态代次仍拒绝。冲突时保留本页原文，可比较账号记录，再明确读取新基准后保存或放弃本页填写采用账号版本；轮询不偷偷推进编辑基准，不做最后写入覆盖或自动合并。账号/授权行锁、当前本人/权益/CSRF、严格UTF8 JSON与64KiB、课节/媒体/阅读校验继续执行。

本标签页sessionStorage恢复副本绑定已确认本人/课程/授权，保存原始填写、预期修订及未确认请求的UUID/序列化正文。先通过当前本人/授权读取，再明确恢复填写或丢弃；不自动提交。最长24小时，格式/字段/大小/时间/课节校验，损坏或过期只清本地副本。确认成功后清理，失效或身份变化清私有字段与当前副本，显式退出清应用全部恢复键；私有localStorage仍不用。关闭标签页、存储禁止/配额不足及设备损坏时不保证未同步草稿恢复；副本不是跨设备备份或加密保险箱，失败时页面提示复制保留。

未知保存冻结原请求，可只读查询或明确确认完全相同UUID/正文。applied后读取当前账号记录，不重复POST；not_found不推断成功或零次执行，继续保留未知。重复回执只确认历史操作，随后保存/暂停/恢复不会被旧请求重新执行。变更正文/动作/授权的UUID重用拒绝。旧021 UUID不被复用，旧已确认最小回执也可只读查询；Web撤销旧save入口，仅新检查facade可变更。

[SQL022](./forward-022.sql)显式增量新增sessions/requests，RLS/PUBLIC撤权、安全摘要归档、Web/Worker最小权限。服务器确认回执不含草稿，账号到期清理及真实purged隐私恢复重放清原文、状态和回执摘要/响应。未变更生产数据库、课程许可、云配置或依赖锁。

[完整变更文件](./changed-files.json) · [源码变更](./source-changes.json) · [交互/API与限制](../../../../../apps/learn/docs/continuation-recovery.md)

## 命令、断言与实际证据

在`zhiqiranxyz/apps/learn`使用Node24.22.1：

```sh
node scripts/verify.mjs F --task L2-F02-03
node scripts/verify.mjs F --task L2-F02
python3 ../../docs/execution/learn/L2-F02-03/attempt-01/check-evidence.py
```

03和完整F02**各518测试/60文件、10条命令exit0**，无失败/skip/todo：check、全部F test、Web/Worker build、完整原HTTP test:smoke、权益/媒体/前置/目标/续学/恢复六浏览器。03为[38适用断言](./required-tests.json)，整包为[01/02/03共94断言](./full-f02/required-tests.json)。[03测试报告](./vitest.json)/[518分支映射](./assertions.json)、[完整F02测试报告](./full-f02/vitest.json)/[518分支映射](./full-f02/assertions.json)，唯一caseId按file#index绑定源码和各自verificationId；旧认证5参数分支仍同名，共514个不同标题。01/02保留旧用例标题的历史措辞，当前runner拒绝断言已移动到未实现F03，不能把旧标题解释为当前整包关闭。

38本项覆盖暂停快照原子性、显式恢复、状态与课节双修订、两个独立服务客户端交错保存/暂停、旧状态拒绝、旧保存/暂停回执不重演、只读查询、内容更正后确认、UUID复用拒绝、失败事务全回滚、严格字段、课程失效、结果不变、本人导出、账号清理/真实purged重放、重复SQL022、实际Web角色连接入口/旧helper和Worker拒绝、HTTP当前身份/只读/CSRF、真实磁盘关闭重开、新会话恢复、旧021确认、阶段runner，及标签页scope/24小时/坏数据/原始序列化/退出清理和8项页面流程。

| 实际恢复浏览器流程 | 结果 |
| --- | --- |
| 双客户端旧修订 | 同账号两个独立browser context同起点编辑；A保存，B旧修订拒绝并保留原文，B比较/明确读取基准再保存，A刷新得到一致revision2 |
| 暂停与恢复 | 真实合成WebM播放中，A保存并暂停至课节revision3/状态1，实际视频暂停，B输入冻结；B明确读取后恢复状态2。旧状态0即使携带课节revision3仍返回409 |
| 已提交后丢响应 | 实际POST先route.fetch成功提交，再abort响应。页面未知并冻结；同标签页reload后，经当前身份读取才恢复原请求，GET确认applied，不发生第二次POST，课节只到revision4 |
| 未发出即中断 | 拦截POST不dispatch。reload恢复后GET为not_found，页面继续未知；明确重试完全相同UUID/正文，仅新增一次revision5 |
| 账号隔离与一致 | 另一账号不能读取A授权或已知requestId。第二个同账号context明确采用最新账号记录，得到中断恢复后的同一原文/revision5 |
| 真正重启 | 再次保存暂停至课节revision6/状态3，实际服务器与PGlite目录关闭重开；新登录读取相同原文/状态与回执，明确恢复状态4不修改课节revision |
| 布局与失效 | 1366/390无横向溢出；私有localStorage无草稿，sessionStorage可恢复；当前会话失效后清私有填写及恢复键。没有外部请求/模型/真实云调用或同步耗时判定 |

[03恢复浏览器](./recovery-browser.json)和[整包恢复浏览器](./full-f02/recovery-browser.json)各7组检查。03[重启前](./before-restart.json)/[重开后](./reopened.json)/[最终账本](./recovery-ledger.json)原始课节记录完全相同：1课节、6次快照、revision6，最终正文为“未到达服务器的填写，恢复后仍保留”。状态paused3→active4；8条接受回执＝4save+2pause+2resume，原课节save命令6条，任务结果0。请求原始观察在[POST记录](./observed-posts.json)，丢响应提交只出现1次，未发出及明确重试2次正文/UUID一致。[桌面截图](./recovery-1366.png)、[390截图](./recovery-390.png)已视检；完整F02[账本](./full-f02/recovery-ledger.json)及[截图](./full-f02/recovery-390.png)分别绑定整包ID。

包级六浏览器同时保留[目标账本](./full-f02/goals-ledger.json)、[续学账本](./full-f02/continuation-ledger.json)、[权益账本](./full-f02/self-ledger.json)、[媒体账本](./full-f02/study-ledger.json)、[前置账本](./full-f02/prerequisites-ledger.json)及各自回执。F02-01只记录本人声明的人工来源，不是站外内容鉴定；F02-02本轮完成不宣称能力或颁证，旧前置图指纹不能凭历史任务保留解锁当前教材。前置/续学浏览器的结果是明确标识的本机独立类型契约测试口，不冒充F03真实提交、规则评价器或导师队列。

[03源码输入](./source-inputs.json)、[整包源码输入](./full-f02/source-inputs.json)逐字节对应同一提交。[客户端扫描](./client-boundary.json)绑定最终完整F02构建，只证明所列私有SQL/表/fixture标记未进入客户端；真实授权由功能/角色请求证明。[原始日志](./raw-logs.tar.gz)包含两轮10命令、六浏览器server和开发失败日志。

## 失败保留、Gate与移交

首轮正式源`f56a01c`有517/518通过，唯一失败是既有F0801-MAINTENANCE测试以实际UTC23点为起点，加一小时跨日后错误期待同一天不再执行。生产每日调度行为正确。本轮只把该测试起点固定为UTC10点，另作`b308f31`测试提交，专项4项通过；随后保留刷新后的远端比较区、加强必须实际查看账号原文的浏览器断言，再对最终源码重跑03与整包；原失败回执/源码输入/报告封存在原始日志，不算通过。开发期原临时SDK链接失效，仅从npm本地缓存恢复SDK、类型与debug依赖，未联网或改锁，不能证明干净依赖安装；原本机启动目录/类型修正日志也保留。既有TanStack inputValidator弃用、动态导入和分块提示不阻断构建，后续升级处理。

[F02-02前置](./predecessor-f0202.json)绑定749aac4及精确摘要，[F02-01前置](./predecessor-f0201.json)绑定1e6c8d8；[完整F01](./predecessor-f01.json)/[候选](./predecessor-f01-candidate.json)只证明56cbe2d原范围。[L1-G-F](./predecessor-gate.json)仍仅039cd733原候选PASS/READY；旧FAIL/BLOCKED不改。当前本地F02候选不是L2-G-F，其他8Gate及I/P/RELEASE仍NOT_RUN。

[移交](./handoff.json)：下一`L2-F03-01`实现尝试条件快照与成果草稿/提交、文本/文件/附说明链接和辅助条件，20MiB单文件/100MiB总量及类型边界，源码不执行。F03实际判定与导师个人队列、L3教练、原生PG并发/事务重试/多实例、真实SSO及角色部署、独立恢复、CI/干净安装/目标容器、设备矩阵/性能/同步耗时/真实教学未验；独立人工QA未分配，review为实现代理自查。

[环境](./environment.json)明确fixture、未使用生产凭据、未连接真实云、未改依赖锁、未推送/部署/外部发布。[旧输入](./preserved-inputs.json)保持1947个历史证据、上游/许可/锁与固定A/B产物原字节。[文档输入](./task-document-inputs.json)区分并行草稿：工作树42包/126子任务，39DONE/87未开始；任务提交38包/114子任务，39DONE/75未开始。两者均13包DONE，其余未开始包29/25；原5份规划草稿保留，PRD未改。

[元检查](./meta-checks.json)、[摘要清单](./manifest.json)只证明来源与字节一致性，不提高Gate。
