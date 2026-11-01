# L2-F02-02 稳定账号续学、必修任务与独立复测验收

`L2-F02-02 DONE / PASS_F_CONTROLLED`；F02保持IN_PROGRESS，01/02 DONE、03 NOT_STARTED，不冻结整包、不提高Gate。[正式回执](./receipt.json)绑定源码`749aac46a6082a6ea02dc6caef29547fa74b3bb8`及verificationId`7ffd80b3-8f09-4498-844a-06935cbf2269`，sourceBound=true，Node24.22.1，fixture，真实云和模型调用0。

## 实现与当前范围

工作台已有自学课程阅读器中增加账号续学区，按稳定本人/enrollment/lesson保存阅读块、累计媒体毫秒、本人课节草稿和准备状态；内容摘要、设备及当次会话不是主键。显式保存后确认账号记录，新会话/另一个浏览器上下文可以读取，从已保存位置继续；本机F01 locator仍仅为快捷定位，不自动导入账号，不据此证明学习接触或达标。

课节草稿是准备文本，不是F03 attempt或成果提交。原换行/HTML字面量由textarea原样转义，客户端不解析、不抓取链接、不写私有localStorage。阅读块与播放边界必须通过当前内容、个人前置和媒体校验，文字课不能伪造播放。准备提交、播放结束和阅读均不能写入可信结果。当前身份/同源CSRF/严格UTF8 JSON/64KiB与字段边界贯通；CAS、账号/授权行锁及持久requestId防止旧值覆盖。409保留填写，显式读取最新修订；轮询不推进本地编辑revision；未知响应冻结并确认原UUID/正文，旧异步响应不填回另一组件。未保存草稿仍在内存，浏览器强杀后的未保存恢复不在本项承诺。

管理端从前置图入口进入本轮完成配置，显式分类全部当前任务为必修或复测；拒绝空必修、未知/重复/遗漏ID，全部指定人工mentor确认须在必修组。本轮必修全部满足才显示“本轮课程任务完成”，未复测仍另列待办，未配置复测不等于复测通过；无掌握或颁证字段。沿用submission/rule/mentor独立生产者及既有角色分离，Web/Worker无代写结果权限。

[SQL021](./forward-021.sql)增加续学、命令、完成策略及回执语义摘要4表，RLS/PUBLIC撤权、安全摘要归档、当前Web facade最小权限。可信回执插入时冻结任务及依赖闭包语义摘要，不以正文摘要或展示标题判断等价。纠错重验、添加无关必修不删除既有记录；条件相同且未撤回、issuer与人工指派仍有效时保留当前契约满足。实质条件改变、后续否定、撤回及指派失效不拿旧通过冒充当前通过。不能查明原图的旧记录不推断语义。

任务完成展示不授予教材访问：F01仍逐次检查当前图指纹，旧图回执不自动解锁当前教材；锁定课节的私有续学暂隐藏，不误把整份本人账号查询拒绝，重新获准后原草稿仍在。课程失效拒绝学习API但保留原创记录和本人导出。账号30天恢复期、到期清理与实际purged隐私恢复重放沿用现有生命周期；匿名化enrollment时删除草稿并清空命令摘要/响应，安全归档不含原文。

[完整变更文件](./changed-files.json) · [源码差异文件](./source-changes.json) · [API、存储与限制](../../../../../apps/learn/docs/account-continuation.md) · [适用30断言](./required-tests.json)

## 命令与测试

在`zhiqiranxyz/apps/learn`使用Node24.22.1：

```sh
node scripts/verify.mjs F --task L2-F02-02
python3 ../../docs/execution/learn/L2-F02-02/attempt-01/check-evidence.py
```

正式9条命令均exit0：check、全F test、Web与Worker build、完整原HTTP test:smoke、权益/媒体/前置/目标/续学五浏览器。[Vitest](./vitest.json)480项/57文件，30本项+450回归，无失败/skip/todo。[断言映射](./assertions.json)以file#index绑定480个caseId；旧认证5参数分支仍沿用同名标题，共476个不同标题。[源码输入](./source-inputs.json)与精确提交字节一致，元检查只证明来源与保留，不代替功能测试或Gate。

30项覆盖：稳定身份持久化；文字/播放边界；本人/他人/交付及当前surface；纠错不重置；全部必修及人工确认；独立复测；新增必修保留旧结果；实质语义变化；完整分类与人工必修；撤回及导师ABA；严格字段及伪造结果；CAS/幂等不覆盖；撤销保留；本人导出；账号清理及摘要归档；重复SQL021；真实Web角色连接入口及Worker拒绝；HTTP当前会话/CSRF/字节大小；实际磁盘关闭重开和新session；纠错后原完成保留；最新否定结果；实际purged恢复重放；runner关闭未实现任务；锁定课节仅隐藏自己；以及6项UI草稿/冲突/未知/失效/复测/编辑配置。

| 实际浏览器验证 | 结果与证据 |
| --- | --- |
| 本人显式保存 | 手动选择文字阅读位置、填写原始换行与HTML字面量、选择准备提交；[初始账本](./initial-ledger.json)1续学记录、0可信结果，不因接触/准备产生达标 |
| 稳定账号隔离 | 两个独立同账号browser context读取完全相同已保存草稿、点击账号阅读定位；另一账号草稿空且复用enrollment返回403 |
| 实际视频 | 合成WebM实际解码/播放/暂停，显示累计1.4秒，显式保存到账号；文字与视频各有独立草稿，仍未完成必修 |
| 纠错与重验 | 本机受控入口更正真实当前文字，编辑者实际映射校验及图重新发布；账号原始阅读/播放/草稿/准备/修订均不重置 |
| 必修与复测 | 独立rule结果不足以替代当前mentor确认；指定人工回执后显示本轮课程任务完成，同时独立复测仍待办；没有复制作业结果给复测 |
| 新必修与旧历史 | 实际管理端新增必修、明确保存完成条件；之前结果保留，仅新练习待补，本轮完成改为未完成，不回写失败/欠课或宣称掌握 |
| 重启/导出/布局/退出 | 实际服务器及PGlite目录关闭重开、新登录后恢复相同记录，点击账号定位恢复视频；本人导出含原草稿；1366/390无横向溢出，当前会话失效清除私有填写 |

[浏览器回执](./continuation-browser.json)7组检查；[重启前](./before-restart.json)与[最终账本](./continuation-ledger.json)原始续学记录完全一致：2课节、2次明确保存、各revision1，原文/阅读块和1400ms保留。4条独立类型回执（纠错前后两个submission、一个rule、一个mentor）、4个语义摘要，新增必修及复测均无伪造结果；1份策略revision2，4必修/1复测。外部请求、pageerror、真实云和模型调用均0。[桌面截图](./continuation-1366.png)、[390截图](./continuation-390.png)已经视检。

此续学浏览器刻意不设置课节门槛，便于独立验证纠错后原位置继续；F01当前指纹/课节锁定继续由同轮前置图浏览器和L20202-LOCKED负例覆盖。新结果只由明确标识的本机独立类型SQL契约入口输入，未接真实F03提交、规则评价器和导师个人队列；不能据此称教学工作流或能力验收完成。

同verificationId回归：[权益](./self-browser.json)/[账本](./self-ledger.json)、[媒体](./study-browser.json)/[账本](./study-ledger.json)、[前置图](./prerequisites-browser.json)/[账本](./prerequisites-ledger.json)、[人工目标](./goals-browser.json)/[账本](./goals-ledger.json)，以及[独立课程HTTP](./edition-http.json)、[教学HTTP](./teaching-http.json)、[运营与恢复HTTP](./f0801-http.json)。[客户端静态扫描](./client-boundary.json)未命中所列数据库/SQL/私有表/fixture标记，只是静态边界检查。

[原始日志](./raw-logs.tar.gz)保留正式9命令和五浏览器server，以及开发期目录选择、SQL字段/别名、DTO投影与安全读facade修正及最初原生沙箱限制失败；最终以绑定源码的完整运行结果为准，不隐藏早期失败。构建仍有TanStack inputValidator弃用、动态导入及分块提示，未阻断构建，后续升级处理。

## Gate、原输入与后续

[F02-01前置](./predecessor-f0201.json)精确绑定1e6c8d8及摘要；[完整F01](./predecessor-f01.json)/[候选](./predecessor-f01-candidate.json)仍只绑定56cbe2d原受控范围。[L1-G-F](./predecessor-gate.json)仍仅039cd733原候选PASS/READY，不因本轮进度展示提高Gate；其他8Gate、真实I/P/RELEASE均NOT_RUN。

[移交](./handoff.json)：下一`L2-F02-03`完整暂停/恢复、旧设备冲突、幂等提交和保存失败恢复，受控多客户端验证一致而不测同步耗时。本项同账号读取/CAS/原请求确认只作为安全基础，不代替03完整流程。F03实际成果/判定/导师队列、L3教练、原生PG并发/事务重试/多实例、真实SSO与角色部署、独立恢复、干净安装/CI/目标容器、真实设备/教学效果/性能未验；独立人工QA未分配。review为实现代理自查。

[环境](./environment.json)为fixture，未使用生产凭据或真实云、未改依赖锁、未推送或外部发布。[旧输入](./preserved-inputs.json)保持1902个历史证据、固定A/B产物、上游/锁和许可原字节。[文档输入](./task-document-inputs.json)区分原并行草稿：工作树42包/126子任务，38DONE/88未开始；本任务提交38包/114子任务，38DONE/76未开始。两者均12包DONE、F02一包IN_PROGRESS，其余未开始包分别29/25；原5份草稿保留，PRD不改。

[元检查](./meta-checks.json)及[摘要清单](./manifest.json)封存来源与字节，不提升Gate。下一可执行L2-F02-03，仅F。
