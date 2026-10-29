# L1-F04-02 课次、初始/手动环节与统一材料授权受控验收

2026-10-29 Asia/Shanghai。输入main/clean，父HEAD `fdcab421bb1190ec8fbb743a899047aaf310e99e`；本任务dirty候选已冻结并验证，[fingerprints](./fingerprints.md)记录源码/配置/锁/fixture，最终源码/文档/证据同一Git提交。依据实施计划v2.3.12 L1-F04-02、PRD1.4.1 R-CLASS-01/04/05/06/07及AC-CLASS-01/03/04适用切片，线下规范1.5.1 FR05/06/10/11，技术2.1.8权限及当前内容规则；输出计划v2.3.13、技术2.1.9。

结论：**L1-F04-02 DONE / PASS_F_CONTROLLED；F04包 IN_PROGRESS，01/02 DONE，03 NOT_STARTED；全部9个Gate NOT_RUN。** owner/reviewer=Codex实现及本地自检，不虚构独立人工/教学签收。releaseScope=`L1-classroom-session-staged-materials-controlled`。仅完成02；部分幂等/双角色/隔离回归不代替03完整课堂流程、线下补记和包级复核。未连接真实云/模型、执行性能、发送通知、推送、部署或对外发布。

## 断言、预期与实测

| assertionId | 实现与正反例预期 | 实测 / 所属证据 |
| --- | --- | --- |
| F0402-SESSION | 新课次独立且默认关闭，明确初始确认才开放；科目教师+本班指派双鉴权，编辑/管理/学员不能代发 | 实际SQL创建/关闭/开放、初始仅正文和批准附件，错角色/错课次/另一班拒绝；classroom.test.ts PASS |
| F0402-STAGE | stageKey环节同事务处理正文与附件，不包含教师资料或同文件另一环节 | practice发放前后与停止后白名单精确比对，stage正文/文件同时出现/消失，other-file和teacher secret不进入DTO；PASS |
| F0402-BINDING | AccessService按确切bindingId及用途重新核验，不能借同文件其他绑定 | initial-file可下载时stage-file/other-file拒绝；明确practice后仅其绑定可用；错误purpose拒绝；PASS |
| F0402-PURPOSE | 同文件preview/download分开绑定和环节，不因一个开放而开放另一个 | 实际预览许可先拒绝→独立preview发放后允许→停止preview不撤另一个download的发放；使用预置合成ready元数据，不是实际图片处理；PASS |
| F0402-APPROVAL | 教师发放不创建或恢复文件批准，逐用途重新核验当前审批 | 停止stage-target审批后body仍可见、stage-file消失、initial-file不受影响；旧approved布尔恢复仍不激活已退役target；PASS |
| F0402-ABA | 当前环节条件A→B→A退役旧grant；旧请求回执重放不写权限，新请求携旧指纹409 | stageKey roundtrip后旧正文不可读；旧回执不复活；新确认新grant才恢复，旧grant仍inactive；PASS |
| F0402-FILE | 文件SHA A→B→A使相关全部用途退役，正文与无关资源独立 | 当前file回旧SHA仍无附件，重新确认初始也不替代新审批；无关stage正文继续可读；PASS |
| F0402-TRANSITION | 发放模式、用途、课节、offering、nonce及对象状态roundtrip不能复用旧授权 | 五种绑定字段逐项A→B→A及storage deleted→ready，正文/文件相关发放均退役；无关正文不变；PASS |
| F0402-HIDE | 祖先隐藏/路径变动使相关初始/手动发放退役，恢复显示不能复活 | 祖先隐藏后恢复仍为空；当前初始确认仅恢复初始，手动仍关闭；PASS |
| F0402-TOMBSTONE | 删除再加同绑定ID不重置代数 | 实际保存/删除/重插同一binding，generation增长且旧grant无效，新显式发放才可读；PASS |
| F0402-CURRENT | 新常规绑定随已开放课次读取当前内容；新手动项未发放；普通措辞修订沿用原开放 | 新regular出现/new-manual不出现，已发正文返回updated answer；既有F03改名/排序/当前共享回归保留；PASS |
| F0402-CAS | requestId幂等且受当前权限约束；不同payload冲突；停止/重开不恢复手动发放 | 重复同命令1个事件，参数不同409，close后拒读，open_initial后手动仍关闭；PASS |
| F0402-ISOLATION | 本人cohort/成员/期限/课次与角色分开，不把教师或自学权益转换为班级材料权 | 错班/错enrollment/教师伪学员拒绝；移除后拒绝，self仍读本人student；原F04-01期限/职责测试全部回归 PASS |
| F0402-SQL | 全部新表RLS，Web只执行具名入口，无grant/epoch DML、retire/policy helper权 | 实际SET LOCAL ROLE可读授权context；改发放/代数或调用内部retire函数拒绝；PASS |
| F0402-PUBLISH | stageKey从实际工作稿/文件计划进入固定审核manifest与当前绑定；媒体正文/播放附件必须同环节 | 实际导入/准备/审核/发布，practice正文+原始输入文件2个绑定，初始不释放，明确环节后同时返回；错误lessonId拒绝，旧媒体范围反例及新增不同stageKey反例拒绝；PASS |
| F0402-REQUIRED | 必需初始输入无当前合法下载批准时，不开放、不写事件、不增revision | 当前requirements fixture实际SQL查询，拒绝整命令；PASS |
| F0402-API | 固定teacher/learner路由、中央SSO、Origin/CSRF与strict schema，无对象键/未发放正文 | 匿名401、CSRF/跨域403、伪role400、撤教师授权后旧请求403；学员API private/no-store且敏感字段不出现；PASS |
| F0402-DURABLE | 事件、grant与幂等回执持久到真实本机PostgreSQL文件目录 | PGlite关闭/重开后同回执、不增事件、当前手动材料可读；PASS |
| F0402-FIXTURE | 旧本地持久schema不能继续沿用旧鉴权或静默升级/清库 | 用实际SQL去掉当前字段，guard拒绝FIXTURE_SCHEMA_OUTDATED且原enrollment行数不变，恢复测试库字段；真实HTTP新空库可启动；PASS |
| F0402-UI | 页面显示班/课次/环节/材料/审批，挂载不发放；用户明确重试沿用原requestId，失权清旧视图 | 4个jsdom测试：表单/精确清单、503明确重试同payload、403清空、学员安全文本DTO；PASS |
| F0402-HTTP | 实际构建服务/本地SQL/API/SSR验证02操作与过滤，重放不复活 | 25组learn HTTP含新增3组：授课SSR→创建未开放课次→初始开放→批准文件可见/手动正文不可见→明确发放/学员SSR可见→停止→旧回执不复活/旧指纹409；SQL重开仅1条release_stage事件、无活跃旧环节grant；PASS |

## 实际命令与回执

仓库根执行 `node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F04-02`：**exit 0 / PASS_F_CONTROLLED**。子命令在apps/learn工作目录执行，完整参数/退出码见[runner receipt](./runner/receipt.json)，逐文件结果见[Vitest JSON](./runner/vitest.json)。

| 子命令 | exit | 实测 |
| --- | --- | --- |
| `node scripts/run.mjs check` | 0 | 生成路由及TypeScript检查通过 |
| `node scripts/run.mjs test --reporter=json --outputFile=<receipt-dir>/vitest.json` | 0 | learn166/166、19/19文件；0失败/跳过/todo，新增19个PostgreSQL/API/兼容性及4个UI测试 |
| `node scripts/run.mjs build` | 0 | React客户端、Start SSR、Nitro构建通过；不是容器/部署 |
| `node scripts/run.mjs test:smoke` | 0 | 25组真实127.0.0.1 HTTP/SSR、持久目录重开、客户端SQL/认证代码排除 |
| `node ../www/scripts/verify-local.mjs` | 0 | 受影响公共课程消费者：类型检查、21/21测试/11文件、构建和公开SSR；导航/公开数据未泄露受限内容 |

最终Node v24.12.0、PGlite0.3.14，F启动器去除真实凭据/.env并拒绝远端TCP/DNS/UDP/fetch。realCloudCalls=0；部署检查PASS_STATIC_ONLY、flowEnabled=false、imageBuilt=false。www现有node builtin externalize/chunk警告仍保留，未将其扩展为本任务工具迁移工作。

## 失败与修正

[preliminary](./preliminary/sql-initialization-receipt.json)保留007字符串未闭合导致初始化失败；[列映射/别名记录](./preliminary/sql-columns-alias-receipt.json)保留stage_key INSERT列缺失及PL/pgSQL record与SQL别名冲突，修正后全部SQL回归。诊断时临时在合成fixture打印PG错误，已移除，不改变生产错误脱敏。

[旧用例回归摘录](./preliminary/policy-regression-receipt.json)记录4个旧测试假定新审批/发布后能自动恢复已退役课堂材料。现按F04规则先断言拒绝，再通过真实教师命令确认当前初始清单；未删安全反例。另有2个新增夹具问题（错误SHA占位、直接给安全Markdown传原始HTML）已改为合法SHA和安全fenced-code示例，[记录](./preliminary/fixture-expectations-receipt.json)保留，校验规则未放松。

首次最终回执165测试通过，随后复核发现旧fixture目录可能仍保留旧函数，增加启动拒绝和实际SQL兼容性反例，重跑得到当前166测试最终回执；[此前回执](./preliminary/pre-fixture-guard-pass-receipt.json)不作为最终指纹。现无未修复的本子任务阻断缺陷。

## 风险、未验边界与Gate

- 03完整教师/学员课堂流程、两个班/新课次/重复交错、线下补记与整包复核尚未验收；02基础幂等/隔离测试不使03或整包DONE。下一可执行 **L1-F04-03**，runner仍拒绝整个L1-F04和03。
- 实际私有文件/Range/旧URL/媒体/原件预览/打包与转换由F05/F06接续，本次只提供当前材料DTO及统一授权端口，无对象键、原始地址或假下载链接。实际网关必须保留确切bindingId/用途/context，不借同资源其他合法绑定；对应作业接入亦须保留精确使用条件。
- 真实SSO/RDS/RAM/OSS/SAE、多连接锁争用、死锁/序列化重试、跨应用撤权、Node22/干净锁安装/镜像/远端CI均NOT_RUN，移交I01/I02。单进程PGlite和本地耗时不证明容量/传播或恢复时限。
- 当前修订为确认空L1库完整001—007→permissions，由独立DB身份执行；不能向旧库只追加007而沿用旧函数。旧fixture明确拒绝并保留目录；已有真实数据须另备前向兼容SQL，不能清库回退或Web启动DDL。
- 真实教材/教学、通知/交付/共享回收留F07/F08和P；实际负载/时效/恢复/教学与正式发布留P/RELEASE。所有9个Gate **NOT_RUN**，本次F通过不授予L1-G-F、工具启动或外部发布许可。

完整文件见[changes](./changes.md)，未执行义务见[handoffs](./handoffs.md)。源码/配置/锁已与最终回执重新比对；只修改zhiqiranxyz/，根锁及历史证据未修改，未推送或发布。
