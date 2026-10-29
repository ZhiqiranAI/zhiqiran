# L1-F04-01 邀请、课程职责与班级管理受控验收

2026-10-29 Asia/Shanghai。输入main/clean，父HEAD `b8543fd6886f4a3204b049030bc01367de9396ed`；本次dirty候选的源码/配置/锁/fixture指纹见[fingerprints](./fingerprints.md)，最终代码与证据由同一Git提交记录。依据实施计划v2.3.11 L1-F04-01、平台PRD1.4.1 R-CLASS-01/07及AC-CLASS-01适用切片、线下规范1.5.1 FR06/10/11和技术2.1.7权限/数据/入口规则；输出计划v2.3.12、技术2.1.8。

结论：**L1-F04-01 DONE / PASS_F_CONTROLLED；F04包 IN_PROGRESS，02/03 NOT_STARTED；全部9个Gate NOT_RUN。** owner/reviewer=Codex实现与本地自检，不虚构独立人工或教学签收。只对releaseScope `L1-course-duties-class-invitations-controlled`成立；本次不继续02、不连接真实云或执行性能、推送、部署、邮件发送及外部发布。

## 已验证断言

| assertionId | 实现与正反例预期 | 实测/证据 |
| --- | --- | --- |
| F0401-INVITE | 随机令牌仅一次返回，持久层存SHA-256；绑定收件userId、科目及班级/单一职责；确认前不授予；一次接受原子创建成员+cohort权益，重复不新增 | people.test.ts：摘要/列表无令牌、错人403、确认前0班、确认后1班/1权益、只1条接受审计 PASS |
| F0401-AUTH | 本科目people_admin与中央isAdmin/preview/editor/teacher独立；不能自加职责、跨科目或伪造字段；旧revision不覆盖 | 非管理员/停用/越权拒绝、strict schema 400、CAS 409及失败不增代 PASS |
| F0401-PROJECTION | 中央认证确认的新身份只建立本地账号映射；已停用账号不重启 | 新SSO ID可接受，inactive始终false且拒绝接受 PASS；无中央注册/外部查找 |
| F0401-REVOKE | 撤销/过期邀请拒绝；移除成员退役未接受邀请；已用令牌回放不重新写权限；重新邀请须显式接受 | 撤销/过期拒绝、旧接受回放后0有效班、新邀请后1有效权益、续期不激活历史权益 PASS |
| F0401-CLASS | 只创建offline_cohort班级，同科目可共享offering；不能借online或其他科目offering建班；失败原子回滚 | 新班0成员，复用online FK失败且无残留班/revision；越过班级截止拒绝 PASS |
| F0401-ALUMNI | 结课需显式继续访问与期限，仍读已开放当前学员内容；成员/课程权益/班级期限共同生效；不开放手动阶段 | 实际AccessService：归档默认拒绝、获准后student可读但stage拒绝；移除后student拒绝；self仍可读、他班成员/个人目标不变 PASS |
| F0401-TEACHER | 有效科目教师职责+本班绑定交集；无学生权益也可读讲义；课程教师撤销立即停读并退役指派，恢复须显式重指派 | 指派前0班、指派后仅class1、learner为空；讲义读取→撤销拒绝；课程职责恢复不复活班级、指派过期拒绝 PASS |
| F0401-DUTIES | editor/preview/teacher/people_admin与各审核/publish职责分别维护既有权利表；撤销管理职责使其邀请退役 | 8项职责逐项配置/撤销、仅本科目委派管理；撤销发起者后列表及旧邀请拒绝 PASS |
| F0401-ROLE-INVITE | 职责邀请只授予明确单项，不授予班级、其他审核或管理；重复不能恢复已撤职责 | 新编辑无班、无发布/人员管理权；撤销后已用邀请回放仍revoked PASS |
| F0401-POLICY | 政策收紧退役待接邀请；A→B→A不可复活；成员和管理员期限下次读取生效 | 归档禁访问→恢复在读，旧邀请仍拒绝；成员/管理员过期后下次读取拒绝 PASS |
| F0401-SQL | 所有新表RLS，Web只执行具名函数，无直接DML/内部helper权限；SQL入口仍验证身份 | 实际SET LOCAL ROLE learn_web_runtime可读被授权index；直接改权限表/调用helper拒绝；伪造actor的命令拒绝 PASS |
| F0401-API | SSR与API同源会话、固定surface；写入检查Origin+CSRF；无缓存/无referrer、泛化错误不泄内部信息 | 无会话401、错人/中央admin无业务权403、CSRF/跨域403，受权loader/API一致；returnTo限定本地安全路径 PASS |
| F0401-UI | 有真实表单/确认操作；错误或重验时清旧权限数据；learner不显示teacher列表；邀请不自动接受 | 4个jsdom测试：班级/职责/邀请/教师/期限/成员表单、CAS/CSRF请求、403清空、显式接受、pagehide清除 PASS |
| F0401-HTTP | 实际构建服务+本地持久SQL，两个合成SSO账号完成邀请/接受/撤销/角色SSR，重开数据库检查持久结果 | smoke新增3组、共22组：管理建班→邀请→错人拒绝→第二人SSR预览/接受/重复→学习班级SSR→移除→旧接受无复活；授课SSR仅授权班；重开目录仍1条inactive权益 PASS |

## 命令与结果

从仓库根执行 `node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F04-01`：**exit 0 / PASS_F_CONTROLLED**。其真实子命令在apps/learn工作目录执行（参见[机器回执](./runner/receipt.json)）：

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `node scripts/run.mjs check` | 0 | TanStack路由生成和TypeScript检查通过 |
| `node scripts/run.mjs test --reporter=json --outputFile=<receipt-dir>/vitest.json` | 0 | 143/143测试，17/17文件；失败/跳过/todo均0；含原F02/F03和新增12个PostgreSQL/API、4个UI测试 |
| `node scripts/run.mjs build` | 0 | React客户端、Start SSR与Nitro构建通过；不是容器构建/生产部署 |
| `node scripts/run.mjs test:smoke` | 0 | 22组真实127.0.0.1 HTTP/SSR/本地SQL重开检查；远端网络拒绝，realCloudCalls=0 |

受影响范围为learn及core新增people子路径；www不引用该子路径，本轮未重跑www，不复用其旧通过数冒充本次验证。静态部署检查PASS_STATIC_ONLY、flowEnabled=false、imageBuilt=false。Node v24.12.0、PGlite0.3.14；Node22/干净安装/真实多连接/远端CI均未验。

## 失败记录与修正

[preliminary](./preliminary/auth-placeholder-assumption-receipt.json)保留初轮139测试中1个旧认证断言失败（全入口未开放的假设已过时）；修正为验证尚未开放入口并确认无班级管理链接。新增访问正例最初误将binding ID当content resourceId，导致143中2例拒绝，已改为student/handout/stage并保留[失败日志](./preliminary/fixture-resource-id.log)。类型检查曾报告未使用的测试import（TS6133），已修正，[记录](./preliminary/unused-test-import-receipt.json)保留。一次尝试为受限launcher追加文件过滤参数被显式拒绝，随后使用正式全F收集；未绕过模式/网络门禁。后续完整F回执143/143通过，无未修复本子任务阻断缺陷。

实现复核还补上：成员续期仅恢复最新权益，避免新邀请后重新激活多条旧权益；课程教师撤销或期限缩短退役受影响班级绑定；职责调整/成员调整退役旧待接邀请。所有变更均在最终sourceDigest覆盖集合内。

## 未决风险、Gate与下一项

- F04-02/03的课次、初始/手动发放、同条件附件、线下补记尚未实现；本次班级列表不是授课/发放完成，runner拒绝F04整包及02/03。下一可执行任务 **L1-F04-02**，其后03与包级复核。
- 首位本科目people_admin和真实账号映射需独立管理配置；本地用合成SQL及两固定fixture账号，不说明真实SSO或生产权限已放行。邀请接受不创建internal_test标记、trial_access、下载批准或正式发布准入。
- 初始化006只用于确认空L1库；已有真实数据须另备兼容前向SQL。实际RDS多连接/锁冲突/序列化重试、角色/RAM/对象/流及跨应用会话由I01/I02验证。
- 无实际邮件/通知、文件网关/转换器或教材；分别移交F05/F06/F07/F08。邀请令牌需由管理员自行交付，链接泄漏仍受确切收件账号和有效期限限制。
- 真实负载/容量/传播时效/恢复、师生教学和正式发布留P/RELEASE；本地耗时不构成指标通过。全部9个Gate **NOT_RUN**，本次受控PASS不授予L1-G-F或工具启动许可。

完整文件见[changes](./changes.md)，未验义务见[handoffs](./handoffs.md)。只修改zhiqiranxyz/，根锁保持原摘要；未推送或执行外部操作。
