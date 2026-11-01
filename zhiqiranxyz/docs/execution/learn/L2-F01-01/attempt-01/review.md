# L2-F01-01 个人自学权益验收

`L2-F01-01 DONE / PASS_F_CONTROLLED`。仅个人权益切片，F01包仍IN_PROGRESS，02/03 NOT_STARTED，不生成F01整包候选或提升Gate。[正式回执](./receipt.json)绑定源码`1a13d191609eabba59e5bccd9c542d6678a8a883`、verificationId`9fd86084-a526-48be-a874-6a31bb592aae`。Node24.22.1，fixture，真实云和模型调用0。

## 变更与实际行为

- `/workspace/courses`显示当前自学起点、领取前个人有效期规则、本人授权状态/起止时间；当前账号可登录领取、按自己的时间开始，不需要班级、课次或成员。WWW公开课程仍准备中。
- `/manage/enrollments`仅当前课程people_admin可以设置领取模式/天数、直接授予、生效时间/续期或撤销；教师/编辑/普通学员不能管理。默认人工授权，登录领取必须显式开启。
- 重复领取不延长已有期限；到期/撤销不能重领重置。管理员恢复复用enrollment ID，保留个人目标、成果身份和状态，不借用班级进度。策略/授权CAS和持久requestId防止旧命令覆盖新撤权；未知提交只确认原请求，返回后重新查询当前状态。
- 授权变更取消原授权下的后台/ZIP任务，续期不复活旧任务。现有受限内容读取、取源和最终提交均复验当前权限；下载批准独立。课程AI服务接入尚未实现，不能把此作业测试称为AI/provider验收。
- [SQL017](./forward-017.sql)显式增量、可重复执行，沿用既有安全日志/独立归档；恢复先停授权并将登录领取策略关闭，待管理员重新核对。Web/Worker无私表写入或受控时钟helper权限，无自动真实DDL/种子。

[所有变更文件](./changed-files.json) · [代码变更清单](./source-changes.json) · [接口和限制说明](../../../../../apps/learn/docs/self-entitlements.md) · [21项适用断言](./required-tests.json)

## 命令与结果

工作目录`zhiqiranxyz/apps/learn`：

```sh
node scripts/verify.mjs F --task L2-F01-01
```

5条命令全部exit0：`check`、`test`、`build`（Web/Worker）、原`test:smoke`完整HTTP演练、本项`test:self`浏览器/重启。[Vitest](./vitest.json)共379项/49文件，21项本项、358项回归，无失败、skip或todo。原认证测试的5个参数分支沿用同一标题，断言清单以文件/索引单独标识，379个caseId不重复。[断言绑定](./assertions.json)和[源码输入](./source-inputs.json)可复核当前字节与提交SHA；[元检查](./meta-checks.json)只验证证据一致性，不替代功能测试或Gate。

| 本项检查 | 实际结果/证据边界 |
| --- | --- |
| 无班领取与期限 | 受控SQL与真实浏览器均经过正式服务端领取端口；重复领取同ID、起止不滚动；未授权账号不能读取课程 |
| 7天个人差异 | `L20101-SEVEN-DAYS`在已提交源码中调用owner-only DB时钟切口，A=当前时刻减7天、B=当前时刻；实际数据库起止各差7天，当前授权读成功；修改线下班期限/进度后两人仍可读，B无成员记录。Web无该helper执行权。不是浏览器同日领取或真实7天学习观察的替代证据 |
| 到期/撤销/恢复 | 真实statement_timestamp到期边界拒绝；撤销拒绝正文和重领，另一账号不受影响；恢复仍原enrollment/个人目标；旧grant请求重放不恢复已撤销状态，旧后台任务续期后仍canceled |
| 页面/API | 会话、当前课程职责、同源CSRF、16KiB JSON、严格字段检查，客户端不能提供owner/class/session/clock。本人列表不含他人授权ID，原件下载不由课程权益自动批准 |
| 最小权限与恢复 | PUBLIC helper权限撤销、Web/Worker能力检查通过；授权与规则记录安全日志；恢复关闭领取策略，保持失败关闭 |
| [实际浏览器](./self-browser.json) | 7组检查：两学员领取→当前正文SSR→刷新→跨用户/管理拒绝→管理员撤销→同ID恢复→1366/390→实际服务器/PGlite目录重启→撤销SSO会话掩码；外部请求0、pageerror0 |

[浏览器账本](./ledger.json)有2个self_paced_online授权、class_id均null、该课程班级/课次均0；2次claim、1次revoke、1次grant，个人目标保留。浏览器两人是同日实际本地领取，7天差异来自上述独立受控SQL断言，不伪造审计日期。[1366截图](./self-1366.png)与[390截图](./self-390.png)已检查，窄屏无横向溢出。浏览器共享单个PGlite驱动，重启顺序重开目录；不是原生PG多实例并发证明。

原L1回归同verificationId：[独立课程HTTP](./edition-http.json)、[完整教学HTTP](./teaching-http.json)、[运营/恢复HTTP](./f0801-http.json)。原文转换、权限、下载、断网材料、身份与恢复受控检查仍通过。完整[原始日志](./raw-logs.tar.gz)保存正式5命令、浏览器server与开发阶段失败。初期SQL CASE解析、测试类型/时间序列化/作业动作期望已修正；首次沙箱内ps受限未计通过，最终获准的本机隔离检查成功，无skip绕过。

## 移交、状态和保留输入

[移交清单](./handoff.json)保留F01-02三种课节/受限媒体/映射、03个人前置图、F03成果及后续课程AI编排；原生PG多实例/事务重试、真实SSO/对象策略、Node22干净安装/CI/目标验证仍留I，真实不同加入日期的学习观察、性能和教学留P，发布另需RELEASE。阶段Gate均未据本项提高。[L1-G-F前置](./predecessor-gate.json)仍对039cd733原候选PASS/READY，其余8Gate NOT_RUN，旧FAIL/BLOCKED不改。

[环境记录](./environment.json)：旧本机SDK链接指向已清理的临时目录，已仅用本机npm缓存和`--offline`恢复既定SDK版本。未改共享仓库源文件/链接或依赖锁，没有使用生产凭据/连接云；该恢复不是干净安装验收。未推送、未部署或外部发布。

[旧字节清单](./preserved-inputs.json)保存1741个任务前历史证据、固定A/B产物、上游/锁与第三方许可输入的原字节。[文档输入](./task-document-inputs.json)区分已有并行草稿和本任务增量：工作树42包/126子任务，34DONE/92未开始；任务提交38包/114子任务，34DONE/80未开始；两者均11包DONE、F01一包IN_PROGRESS，其他未开始包分别30/26。现有5份并行文档草稿保留，PRD未作本项改写。[文件摘要](./manifest.json)可复核封存内容。

下一可执行 `L2-F01-02`，仅F。F01整包、02/03及所有真实I/P/发布结果仍未验，不由该回执提前放行。
