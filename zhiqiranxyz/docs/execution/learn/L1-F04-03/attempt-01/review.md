# L1-F04-03及班级包整包受控验收

2026-10-29 Asia/Shanghai。输入main/clean，父HEAD `085f911b899d881c0969501bd0e707e56cbe7fcb`；本任务dirty候选源码/配置/锁/fixture见[fingerprints](./fingerprints.md)，最终源码与证据同一Git提交。依据计划v2.3.13 L1-F04-03及包级标准、PRD1.4.1 R-CLASS-01/04/05/06/07与AC-CLASS-01/03/04/05适用切片、线下规范1.5.1 FR06/10/11/12及AC13/16事实补记切片、技术2.1.9。输出计划v2.3.14、技术2.1.10；owner/reviewer=Codex实现和本地自检，不虚构独立人工/真实教学签收。

结论：**L1-F04-03与L1-F04整包DONE / PASS_F_CONTROLLED**。实际运行01/02/03已登记断言并集，原[01证据](../../L1-F04-01/attempt-01/review.md)和[02证据](../../L1-F04-02/attempt-01/review.md)保留。所有9个Gate **NOT_RUN**；受控包通过不授予L1-G-F、工具启动、真实教学或外部发布许可。releaseScope=`L1-classroom-invitations-delivery-offline-facts-controlled`，零真实云/模型、无性能、通知发送、推送或部署。

## 03断言与完整流程

| assertionId | 预期与实现 | 实测 / 证据 |
| --- | --- | --- |
| F0403-FLOW | 本科目管理员邀请成员/指定授课教师，经中央会话确认→独立课次→初始开放→手动环节→同一学员会话刷新；不能把其他角色带入学员视图 | classroom-flow.test.ts通过实际API/SQL邀请接受和教师指派，学员未开放403→初始正文→明确发放后正文/附件→停止后仅初始；Cookie未换，敏感字段/教师内容缺席 PASS |
| F0403-TWO-CLASSES | 两个班的初始/手动状态独立，正文指向同一当前资料；错班/错本人权益拒绝 | A发放/B不开放手动；B明确发放后A撤销不影响B；双方不能借对方URL/enrollment读取 PASS |
| F0403-INSTANCE | 相同教学日重做须新课次，不复制原手动状态；翻页/挂载/GET无发放副作用 | A/B/重做实例均从未开放创建，原A手动开放后重做仅初始；UI挂载未调用fetch、刷新只重新读取；HTTP新实例/多次GET仍不含阶段内容 PASS |
| F0403-REPLAY | 同requestId只1条有效事件，跨班或改参数冲突；撤销后旧回执不复活；失权后重放拒绝 | API交错重复/跨班409→撤销→旧回执200但材料仍关闭→撤教师后403；SQL/HTTP仅1条release_stage事件 PASS |
| F0403-FACT | 补记保实际/补记两时间，只存自述事实；未开放/撤销后/审批失效都不能由补记授权 | 实际SQL/API补记前后比较账号/成员/权益/班级/课次/职责/绑定/审批/legacy及当前发放/代数/有效事件/revision完整快照相同；策略指纹相同、重复仅1条事实；关闭403，开放初始仍无手动；发放后撤销再补记仍无手动/下载 PASS |
| F0403-SCOPE | 事实限定当前授权教师、本班课次、对应学员资料编号；未知/讲义/跨课次/未来/空/重复/伪角色/改请求拒绝 | 400/403/409反例全通过，失败无部分事实；他班context不返回本班补记，学员DTO无教师自述 PASS |
| F0403-CURRENT | 两班/获准结课学员读取当前正文，归档不放开手动项或延长成员期限；撤成员后原会话刷新拒绝 | A/B共用CURRENT_SHARED_FLOW，B归档并明确保留访问仍仅初始；移除B后403、A继续；既有F03实际发布/当前一致回归全部通过 PASS |
| F0403-PERSIST | 事实与幂等回执在实际文件目录关闭/重开后保持；Web无直接修改/内部base权 | PGlite文件目录重开后原回执、1条补记；SET LOCAL ROLE Web直接UPDATE补记或调用context_base拒绝 PASS |
| F0403-UI | 补记表单与线上操作分栏、明确确认、纯文本事实/双时间；刷新等待/失败清旧材料，失权清旧补记，4xx不重试旧包 | 5个jsdom测试：明确record_offline且无挂载发放、双时间/安全转义、等待/失败清旧数据、刷新后替换DTO、403清补记并无重试按钮 PASS |
| F0403-HTTP | 构建服务与两个合成SSO身份，经过实际管理与受控审核发布，完成两班/新课次/补记流程 | 新增3组、总28组：启用原成员/指派教师，实际重审发布登记过的两人trial受众；新A/B/重做课次；补记不打开B；A发放/B和新实例仍关闭；B发放/A撤销独立；重复回执不复活，教师SSR有补记而学员SSR无；撤成员后403；重开SQL后2条事实、A仅1次有效发放且无活跃旧grant PASS |

线下事实是教师自述，不证明过去许可；表单可填写原清单绑定编号，服务端需该绑定仍存在且属于相同科目/课节/offering的学员资料，未知或已删除编号拒绝。关闭授课实例可补记；归档/到期/撤销授课权限仍依既有策略拒绝，不因学员alumni访问产生教师写权。原始文件、正文与历史教材不进入补记；学员读取/下载不依赖补记表。

## 整包01/02回归与边界

| 已登记切片 | 本次包级复核 |
| --- | --- |
| F04-01邀请、职责、成员/教师、结课/撤销 | 12个PostgreSQL/API和4个UI原用例、3组原HTTP全部回归；精确身份、哈希令牌、原子权益、独立职责、期限与撤销、自学不强制班级 PASS |
| F04-02课次、初始/手动、精确绑定和退役 | 19个PostgreSQL/API/兼容性和4个UI原用例、3组原HTTP全部回归；正文/附件同stageKey、用途/审批独立、A→B→A/隐藏/删除重加不复活、旧fixture拒绝 PASS |
| 包级“管理→当前学员可见内容” | 实际受控API及本地HTTP贯通，学员正文与附件元数据均按当前授权过滤；下载审批不由教师发放替代，双角色/跨班反例 PASS |

实际私有字节/HEAD/Range、PDF/DOCX审阅、ZIP/媒体/转换、真实离线备用包在F05/F06；本包没有文件获取假链接，也不把合成元数据或本地补记当真实断网实训。F0303-H01、F0401-H02/H03、F0402-H03的F04受控管理/流程适用部分已由本回执承接，原历史NOT_RUN记录不改写；真实I/P、实际文件/教学等义务继续移交。

## 实际命令与结果

仓库根执行 `node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F04`：**exit 0 / PASS_F_CONTROLLED**。03精确集合已登记，包级命令实际执行01/02/03并集。完整参数见[机器回执](./runner/receipt.json)，逐项测试见[Vitest JSON](./runner/vitest.json)。

| 子命令（apps/learn工作目录） | exit | 结果 |
| --- | --- | --- |
| `node scripts/run.mjs check` | 0 | TypeScript及生成路由检查通过 |
| `node scripts/run.mjs test --reporter=json --outputFile=<receipt-dir>/vitest.json` | 0 | learn178/178、21/21文件；0失败/跳过/todo，新增7个持久SQL/API完整流程及5个UI测试 |
| `node scripts/run.mjs build` | 0 | React客户端、Start SSR和Nitro构建通过，非镜像/部署 |
| `node scripts/run.mjs test:smoke` | 0 | 28组实际回环HTTP/SSR、持久SQL重开及客户端SQL/认证代码排除，realCloudCalls=0 |
| `node ../www/scripts/verify-local.mjs` | 0 | 共享消费者类型、21/21测试/11文件、构建、公开SSR通过；无受限正文泄漏 |

Node v24.12.0、PGlite0.3.14，F启动器白名单环境/.env关闭/远端TCP、DNS、UDP和fetch拒绝。部署结果仅PASS_STATIC_ONLY，flowEnabled=false、imageBuilt=false。www既有node builtin externalize/chunk警告保留，非本任务阻断；未扩为工具迁移或包优化工作。

## 缺陷与复核

首轮176/177通过，新增补记清单使资料名称合法出现两次，旧UI断言getByText多匹配；改为检查至少一个可见资料标签，保留无挂载网络与审批/权限断言，[失败日志/退出码](./preliminary/ui-selector-receipt.json)原样保留。自检还发现403清旧数据时需同时清新增offlineNotes，已修正并新增专门UI用例；4xx不保留旧重试包。最终178/178与整包全部已登记断言通过，无未修复的本任务阻断缺陷。

## 未决风险、Gate与下一项

- **下一可执行L1-F05-01**，F03/F04依赖已DONE；开始当前文件/受众/用途/交付条件审批与真实本地PDF/DOCX转换审阅，未批原件不能经预览泄漏。本轮不继续F05。
- 真实SSO/RDS多连接、死锁/序列化重试、跨应用撤权、云角色/OSS/SAE、Node22/干净锁安装/镜像/远端CI仍NOT_RUN，留I01/I02；没有生产连接或凭据动作。
- 当前空L1库完整001—008→permissions由独立身份执行，真实Web/Push不DDL。008可在兼容本地007追加，不清数据；真实已有数据的前向兼容、角色部署与恢复须I验证。
- 实际字节/预览/Range/ZIP/转换/离线备用、真实教材和通知/回收留F05—F08；容量、传播、恢复和全部真实教学留P，外部发布留RELEASE。事实补记不是原许可证明或真实断网教材验收。
- **所有9个Gate NOT_RUN**，受控包DONE不替代L1-G-F或外部发布授权。

[变更文件](./changes.md)、[移交义务](./handoffs.md)、[最终指纹](./fingerprints.md)。只修改zhiqiranxyz/，根锁及历史证据保持；未推送/部署/对外发布。
