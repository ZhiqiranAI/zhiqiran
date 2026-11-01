# L2-F01-03 个人前置图与完整F01受控验收

`L2-F01-03 DONE / PASS_F_CONTROLLED`；完整`L2-F01 DONE / PASS_F_CONTROLLED`。完整包范围为个人权益、三种课节/受限媒体、个人前置图与三类结果契约。F03实际提交/评价/导师队列尚未实现，不以契约回执代验。Node24.22.1、fixture、真实云和模型调用0。

[03正式回执](./receipt.json)及[完整F01回执](./full-f01/receipt.json)绑定同一最终源码`56cbe2d7bc5b086e81a73a9c27df7b57f61d53f0`，分别verificationId`6f58e2db-88df-4d5f-ba5b-8a22fd1cef5b`与`ea57afd1-64f8-4990-a286-878b4a9795d7`；两次均sourceBound。整包[本地候选](./full-f01/f01-candidate.json)仅冻结已验证范围，不提高任何阶段Gate。

## 实际行为与文件

- 当前编辑者从 `/manage/courses/:subjectId/prerequisites` 配置自学开设、task/kind/criterion/入口/必需输入/requires和lessonGates；当前JSON草稿、严格引用/无环/可达验证、CAS/持久requestId贯通。冲突保留草稿，未知只确认原请求。
- 从没有任何结果的新学员起点做固定点模拟；显式循环、入口自锁、唯一输入藏在自身条件后、缺失或跨课程引用、隐藏祖先/未发布正文、旧personal_condition和不可取得的必需文件均拒绝。实际入口还需当前study映射已验证，入口/输入课节gate须声明为任务依赖。结果检查使用去重递归闭包，30节点/435边DAG用例实际验证。
- 课程显示本人缺口、指定结果类型和补齐路径；未满足gate的正文/播放器隐藏。底层内容/媒体/依赖鉴权也检查本人图，不能用直接URL、另一个账号/上下文或客户端状态绕过。
- submission只接受submitted；rule接受passed/failed；mentor接受mentor_confirmed/rejected且需当前enrollment/task指派。三个SQL执行权/生产者角色分离，Web/Worker无结果写入、指派或原始鉴权helper权限。可信生产者在给定证据Id/哈希及当前graphFingerprint下追加不可变回执，按成果本人复验输入，不借用评价者权限。
- 本人账户导出包含本人契约元数据，其他账号为空；账户删除/签发者注销撤回相关回执，匿名化签发者并清除证据引用/摘要及命令响应，保留外键，避免新表阻断既有隐私流程。隐私删除是历史保留的明确例外，结果类型不改写为能力失败。
- 当前课堂实际发放仅走cohort；同账号已获发的混合课节在自学上下文仍锁定。旧learn_task_outcomes行、AI标记、伪造POST和错误kind不生成新图通过。在事务入口切换独立角色后，经正式createDatabase身份初始化与生产者适配器验证三者只能执行自己的结果入口；包括最小身份检查helper授权。
- 撤回上游证据会持久撤回同任务及下游回执、取消旧后台/ZIP作业，新的上游结果也不复活旧下游结论或旧作业。导师资格撤销后恢复不复活旧人工确认；账号撤销同样撤回该issuer回执。
- 正文/节点/绑定/素材/下载批准/study映射变化持久held并增加图修订；A→B→A不复活旧批准。显式重验生成新指纹，保留旧历史结论，不把它改写为失败或新版本通过。恢复隔离也held，旧指纹作废。

[全部变更文件](./changed-files.json) · [源码变更](./source-changes.json) · [接口与角色说明](../../../../../apps/learn/docs/personal-prerequisites.md) · [SQL019](./forward-019.sql) · [23项本项断言](./required-tests.json) · [66项完整F01断言](./full-f01/required-tests.json)

## 命令、结果与验收证据

在`zhiqiranxyz/apps/learn`使用Node24.22.1：

```sh
node scripts/verify.mjs F --task L2-F01-03
node scripts/verify.mjs F --task L2-F01
python3 ../../docs/execution/learn/L2-F01-03/attempt-01/check-evidence.py
```

两个正式运行**各424项测试/53文件、7条命令exit0，无失败/skip/todo**：`check`、`test`、`build`（Web/Worker）、完整原`test:smoke` HTTP、权益`test:self`、实际媒体`test:study`、前置图`test:prerequisites`。03为23项适用断言+401项回归；完整F01为66项适用断言+358项回归。每次[03断言](./assertions.json)/[整包断言](./full-f01/assertions.json)都有424个file#index唯一caseId，原认证5参数用例仍沿用相同标题。[源码输入](./source-inputs.json)及[整包源码输入](./full-f01/source-inputs.json)与提交字节对应。

| 行为 | 实际证据与范围 |
| --- | --- |
| 编辑与起点 | 浏览器实际校验三种课节媒体映射，再提交循环图被拒绝且草稿保留，发布有效三类图；新学员能取得起点正文/契约，视频与混合课节未泄漏正文/播放器 |
| 类型、本人及模式隔离 | 两名独立self_paced账号；本地独立submission契约回执仅使A视频gate开放，B仍锁定；rule passed不能代替mentor确认，完整三种当前回执才开放混合课节。课堂发放不解锁同账号自学由正式课堂服务SQL用例验证 |
| 伪造与AI | 另一账号复用owner上下文403；学员POST伪造mentor_confirmed/source=AI为405；旧未分型mentor_confirmed行不满足新图；错误kind/未指派导师拒绝 |
| 撤回 | 受控撤回基础回执后，3条相关类型回执均持久revoked，已显示播放器停止移除，新媒体请求403；导师资格A→B→A、结果重放、旧作业不复活均有SQL/服务端断言 |
| 权益与布局 | 实际管理员撤销A后图/任务读取拒绝，B权益仍独立；1366/390宽截图已检查，窄屏无横向溢出 |
| 原权益/媒体 | 两个人领取/刷新/撤销/恢复/服务器重启、实际WebM解码/字幕/倍速/定位/正文改写held→显式重验，以及逐part保护继续通过 |

[03前置浏览器](./prerequisites-browser.json)/[账本](./prerequisites-ledger.json)、[完整包前置浏览器](./full-f01/prerequisites-browser.json)/[账本](./full-f01/prerequisites-ledger.json)分别7组检查，外部请求/pageerror均0。各账本3条独立类型回执仅属于A且撤回后均revoked，另有1条用于拒绝验证的旧未分型行，0下载批准。[1366截图](./prerequisites-1366.png)、[390截图](./prerequisites-390.png)及[整包截图](./full-f01/prerequisites-390.png)。

浏览器可信生产者通过显式fixture、owner-only本地IPC切口调用正式SQL契约，**没有实际接收个人作品、运行生产规则评价或执行人工导师队列**。这些真实生产者属于F03；本轮仅证明契约、当前输入/身份校验与前置消费行为。个人前置独立于同班进度的课堂服务用例是真实本地服务调用，不是模拟POST成功。

同次回归：[权益浏览器](./self-browser.json)、[媒体浏览器](./study-browser.json)、[独立课程HTTP](./edition-http.json)、[完整教学HTTP](./teaching-http.json)、[运营恢复HTTP](./f0801-http.json)；整包对应证据位于[完整包目录](./full-f01/receipt.json)，verificationId分别绑定各自运行，不混用后一次覆盖的HTTP文件。[客户端构建扫描](./client-boundary.json)未命中所列私有SQL、生产者函数、数据库地址或fixture标记，仅是静态检查；实际权限另由SQL角色/HTTP/浏览器证明。

[原始日志](./raw-logs.tar.gz)含两次正式7命令、三浏览器server、开发失败记录及首次失败正式回执/完整Vitest报告/输入。首次源码a2b241a得到423/424，旧夹具检查未识别图包装层；b6b0686修复兼容检查，同时检查原受保护实现和新图包装层。38项专项回归通过。整包中F0501-PERSIST多次SQL导出/重开触及原5秒时限；347be1d仅将该文件I/O功能测试限时明确为20秒，保留全部实际重开与权限断言，不改变性能目标。最终结果写入增加身份/权益/导师指派行锁，防止并发权限变更；347/a4中间运行在封存前发生输入改变，被SOURCE_CHANGED_DURING_RUN拒绝，不计最终通过。最终源码的03及整包各424重跑通过，未以skip或放松旧权限绕过。[先前尝试索引](./prior-attempts.json)保持历史FAIL。构建中既有TanStack inputValidator弃用及分块提示不阻断构建，后续依赖升级时处理。

## Gate、风险与后续

[原L1-G-F](./predecessor-gate.json)仍仅绑定039cd733原候选PASS/READY，旧FAIL/BLOCKED回执不改。[权益前置](./entitlement-predecessor.json)、[媒体前置](./media-predecessor.json)精确哈希与祖先关系已核对。当前完整F01候选不代替L2-G-F，其余8个阶段Gate及真实I/P/RELEASE均NOT_RUN。

[移交](./handoff.json)：下一`L2-F02-01`个人目标/基线；F02账号跨设备续学；F03真实个人提交、规则评价、导师分配/审核工作流；F08接入完整成果并再次贯通。真实PG多实例并发/事务重试、角色部署/SSO/对象及媒体策略、Node22干净安装/CI/目标容器留I，10分钟720p性能与真实学习/教学观察留P。当前四秒媒体片段仍不是性能或教学证据。独立人工QA未分配，review为实现代理自查。

[环境](./environment.json)保持fixture、未加载生产凭据、未连接真实云、未改依赖锁、未推送或发布。[旧输入](./preserved-inputs.json)封存1803个历史证据、固定A/B产物、上游/锁及许可原字节。[文档输入](./task-document-inputs.json)保留已有并行草稿：工作树42包/126子任务，36DONE/90未开始；任务提交38包/114子任务，36DONE/78未开始。两者均12包DONE，其余未开始包分别30/26。原5份草稿保留，PRD未作本项改写。

[元检查](./meta-checks.json)只复核来源/证据/字节一致性，不是阶段Gate；[摘要清单](./manifest.json)覆盖封存文件。下一可执行`L2-F02-01`仅F，不借本轮F完成启动真实云或发布。
