# 个人前置图与结果契约（L2-F01-03）

本项交付当前个人前置图、引用/无环/起点可达校验、逐资源鉴权及三类可信结果契约。与F01-01权益、F01-02实际媒体合并构成F01受控功能范围。F03将实现个人提交/评价/导师队列并接入本契约；本项的独立生产者演练是本地受控SQL回执，不能作为实际提交、规则引擎或导师工作流验收。F02账号/跨设备进度和I/P/发布均另验。

## 编辑、发布与变更

当前科目编辑者进入 `/manage/courses/:subjectId/prerequisites`，对照当前课节/block ID填写 `personal-prerequisites-v1` JSON。指定当前自学offering、task ID/标题/criterion/kind/entryLessonId/requiredBlockIds/requires，以及lessonGates的lessonId/taskIds。所有条件为AND，提交、规则通过和导师确认是不同语义；能力条件应指向rule或mentor，不以提交型结果表示能力通过。

`GET/POST /api/manage/courses/:subjectId/prerequisites`只允许当前职责，POST要求同源CSRF、64KiB以内UTF-8 JSON、expectedRevision、expectedSourceDigest和持久requestId。结构严格校验，CAS冲突保留草稿，显式刷新后重新核对；未知结果只确认原命令。历史发布重放不会覆盖后续held。

SQL019对当前发布来源再次验证：任务、课节、正文和自学开设引用存在，节点祖先及实际正文当前可读，study映射当前已验证；旧personal_condition需先明确迁移，不能与新图叠加形成隐式规则。任务输入扩展到引用课节及其必需输入，依赖文件须已有独立当前下载批准。入口及输入所在课节的gate必须列入task.requires，避免撤回上游证据后下游逃逸。

发布从**没有任何结果的新学员**开始做固定点模拟，只有任务前置和全部必需入口/输入gate均可达才加入下一轮。显式任务循环、隐式自锁、把唯一必需输入藏在本任务结果之后、隐藏祖先/撤下正文、缺失引用和不获准的依赖文件均拒绝，不能用管理账号权限冒充学员起点可达。结果读取使用去重递归闭包，避免枚举DAG中所有路径。

图与当前来源绑定，正文/节点/绑定/媒体对象/下载批准/study映射变化会持久held并增加修订；节点/材料变更按科目保守暂停。A→B→A不复活旧图。来源与study映射重新核对后编辑者显式重验产生新fingerprint。旧结果仍留在不可变历史中，不被重写为失败；新版本不自动继承旧fingerprint的通过。恢复隔离会held并增加修订，重新准入不能复活备份中的旧授权。

## 当前读取与补齐路径

`GET /api/learner/courses/:subjectId/prerequisites?context=…`只接受本人严格self_paced/enrollmentId上下文，返回安全任务元数据、当前缺口、所需结果和起点链接，不返回他人结果或证据正文。`…/tasks/:taskId?context=…&v=…`逐次检查当前图指纹、本人权益、指定前置及实际输入；只返回契约说明，无提交/通过写入。

当前课程隐藏未满足gate的正文，展示缺口与补齐入口。SQL最底层的内容/媒体鉴权也检查图，依赖、流读取、作业取源/完成都沿用该规则，不能改URL/上下文/客户端勾选绕过。F01-02播放器轮询当前权限，撤回后停止和移除；前置面板轮询检测结果变化并要求刷新，旧异步响应不能恢复内容。直接媒体下载仍需独立批准。

同账号课堂发放仅走cohort与课堂权限，自学图只读取本人self_paced enrollment的可信回执。课堂发放、旧learn_task_outcomes行、AI初评、观看完成和阅读勾选均不能生成新图的通过结果。

## 独立生产者契约

Web/Worker仅有带职责检查的管理/读取facade，无结果表写入、旧鉴权helper、可信结果写入、导师指派或撤回权限。生产角色需显式迁移/配置；启动不建真实表/角色，不加载生产凭据。

| kind | 唯一写入口/独立角色 | 可接受结果 | 附加检查 |
| --- | --- | --- | --- |
| submission | learn_record_submission_result / learn_submission_runtime | submitted | 当前actor必须为enrollment本人，surface=learner |
| rule | learn_record_rule_result / learn_rule_runtime | passed、failed | 当前受信任评价器身份，surface=reviewer；该角色不能执行mentor写入口 |
| mentor | learn_record_mentor_result / learn_mentor_runtime | mentor_confirmed、rejected | 当前active账号且有该enrollment/task的未撤销、未过期导师指派，surface=reviewer |

`prerequisite-results.server.ts`提供严格类型适配；必须注入相应独立角色的DB连接，不能复用Web凭据。每次回执要求enrollmentId/taskId/当前graphFingerprint/evidenceId/evidenceDigest/requestId及对应结果。来源由独立函数/DB执行权固定，不能在请求中声明source=AI后伪装人工。写入先锁定当前账号、本人enrollment与导师指派行；REPEATABLE READ下并发修改导致40001失败关闭，不自动另造结果。真实PG多实例并发仍留I。所有输入和前置按**成果本人**复验，不借用评价者自己的教材权限。后续F03生产者负责实际成果/确定性规则/人工决策与证据哈希的真实性；F01不声明已实现这些生产者。

结果追加、不覆盖；同requestId只重放原回执，重复证据不能另造结论。只有该kind明确的正向结果满足条件，failed/rejected不满足。导师资格/评价者账号撤销持久撤回相关回执；恢复资格不能复活旧确认。`learn_prerequisite_withdraw`只允许独立生产者撤回自己发出的回执；撤回会持久撤回同任务及下游回执、取消该enrollment旧后台/ZIP作业，新的上游结果也不能复活已撤回下游结论或旧作业。历史记录保留；后续重新评价须新证据/新命令。

本人账户导出包含其契约回执元数据，不包含他人回执。账户删除沿用既有匿名化/tombstone策略，撤回本人及签发者相关结果，清除证据引用/摘要和命令响应，匿名化签发者以保留外键；这是隐私删除对历史记录的明确例外，不把结果改为能力失败。

表RLS/PUBLIC撤权和原安全日志/独立归档沿用。指派表不向Web开放，真实F03导师分配工作流尚未实现。安全归档中的新行只记录摘要；恢复采取全图held、旧指纹作废与显式重验的失败关闭策略，不以摘要日志还原通过结果。

## 本地复现

Node24.22.1，在apps/learn目录：

```sh
node scripts/run.mjs check
node scripts/run.mjs test
node scripts/run.mjs build
node scripts/run.mjs test:prerequisites
node scripts/verify.mjs F --task L2-F01-03
node scripts/verify.mjs F --task L2-F01
```

完整F01回归权益浏览器/重启、实际媒体浏览器和个人图浏览器，冻结的仅是当前源码与本地范围候选，不提升L2 Gate。真实云、SSO、原生PG多实例事务重试、角色部署、媒体处理/不可变对象、真实成果工作流、性能和教学均保持NOT_RUN。
