# L1-F06-01 讲义、投屏与实训续作受控验收

2026-10-30 Asia/Shanghai。输入 main/clean，父HEAD `7ad1d8a9db854d947217ebd0a12935c49b177e9b`。依据实施计划v2.3.17的L1-F06-01、技术方案2.1.13、平台PRD1.4.1 R-CLASS-02/03/05/06/08、线下需求1.5.1 AC01—04/09/13适用切片；输出计划v2.3.18、技术2.1.14。owner/reviewer：Codex实现与本地自检，没有独立人工/教学/生产签收。

结论：**L1-F06-01 DONE / PASS_F_CONTROLLED，F06包IN_PROGRESS**。learn 246/246测试（29文件）、www 21/21（11文件）、Web/独立Worker及www构建、38组本地HTTP/浏览器检查通过。固定role API/SSR、真实Chromium双窗口/全屏/复制/工具替身和撤权均实际执行。仅本任务受控通过；**所有9个Gate NOT_RUN**，02/03/整包未验收。16子任务DONE、98 NOT_STARTED；5包DONE、F06 IN_PROGRESS、32包NOT_STARTED。

## 断言与证据

| assertionId | 结果 |
| --- | --- |
| F0601-LECTURE | 教师连续讲义含获准私有备注/内部内容，学员/editor不返回；实际个人窗口讲义链接定位PASS |
| F0601-PROJECTION | 教师零学员enrollment仍可投屏；确切课次学员独立正文，无teacher/internal/来源元数据PASS |
| F0601-RELEASE | 读取/翻页不新增权益、发放或下载批准；阶段发布/撤销影响投屏及实训PASS |
| F0601-PRACTICE | 六项指引、保留必要条件的提示词、当前项目/教学日及既有F03续作；缺输入不返回操作/提示词PASS |
| F0601-CURRENT | 未发布编辑不影响；成功审核发布后统一当前指引/摘要变化PASS |
| F0601-REQUIRED | 必需课节输入获准时可投，撤销后无投屏正文且学员课节阻断；仅步骤输入缺失时只阻断该步PASS |
| F0601-REVOKE | 错班/课次/角色/撤销授课权拒绝，非教师不能套用projection PASS |
| F0601-CONFIG | 私有块作学员指引/页、未知项目引用、凭据URL、重复稳定ID拒绝PASS |
| F0601-API | 固定presenter/projection、不信role参数、中央失效401、private no-store PASS |
| F0601-KEYBOARD | Arrow/Home/End/PageUp/PageDown/Space与选择器，表单/链接忽略，不发业务请求PASS |
| F0601-WINDOW | noopener独立窗口、私有控制/notes不入projection，独立页位无强制同步PASS |
| F0601-POSITION | 按账号/角色/科目/班级/课次分区，只存获准稳定ID；隐藏/无效位置不恢复正文PASS |
| F0601-CLOCK | 数字计时启停重置、会话续接，不能据此计算成绩/完成；全屏失败仍可翻页PASS |
| F0601-SELF | 精确提示词复制、本设备摘要自查、变更自动失效；无新成果/进度提交PASS |
| F0601-FOCUS | 工具/页面返回先清旧内容，重验后回位；失权保持关闭PASS |
| F0601-READER | 学员当前目录/演示/连续文本切换及实训续作PASS |
| F0601-HTTP | 真实构建服务匿名401/伪role400、角色分开SSR/JSON与缺输入过滤PASS |
| F0601-BROWSER | Chromium 151.0.7922.34真实双窗口、独立翻页、全屏内键盘、1366/1920/390px、复制、工具切回/重载续作和实时撤权PASS |

[逐测试JSON](./runner/vitest.json)、[浏览器机器回执](./browser/receipt.json)、[截图视检](./visual-review.json)。浏览器用本地fixture SSO会话与合成课程，唯一工具请求被route.fulfill为本地HTML，其余非同源拒绝；没有真实工具/云服务调用。全屏/翻页只验证功能，不采样响应耗时或并发。

## 实际命令

仓库根执行 `node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F06-01`，exit0，**PASS_F_CONTROLLED**；[机器回执](./runner/receipt.json)记录父SHA、源码/配置/锁/fixture摘要。实际子命令：

| 命令（apps/learn工作目录） | 结果 |
| --- | --- |
| `node scripts/run.mjs check` | exit0，TypeScript/路由PASS |
| `node scripts/run.mjs test --reporter=json --outputFile=<receipt>/vitest.json` | exit0，246测试/29文件，零失败/跳过/todo |
| `node scripts/run.mjs build` | exit0，Web及ZIP/preview/collector独立构建入口PASS |
| `node scripts/run.mjs test:smoke` | exit0，38组本地HTTP/浏览器，包含之前36组及新增2组；独立入口拒绝fixture |
| `node ../www/scripts/verify-local.mjs` | exit0，受影响共享schema的21测试/11文件、构建、3公开SSR/私有404/hydration/客户端扫描PASS |

Node24.12.0、现有锁文件/本机运行时；没有安装依赖、修改根锁、构建/拉取镜像、real启动、远端CI、推送或发布。www构建保留既有大chunk和Node内置模块externalize提示，本次未做性能/兼容矩阵达标判定。

## 实现边界与复核

projection为内部只读授权surface：真实class_teacher、准确班级/科目/开放课次、试用teacher许可与learner_delivery阶段/依赖规则共同决定可见页，不伪造学员身份；备注仅presenter同事务教师过滤后追加。012仅具名scope函数，001/003/004/005同步；旧fixture保留并拒绝，真实现有库前向SQL/角色留I。Web不DDL或新增授课/学员许可。

经验配置由既有草稿/审核/发布承载；学员挂独立learner块，私有notes引用不混入学员DTO。六项指引/复制/工具与项目只来自当前可见配置，文件仍走F05逐请求网关。设备只保存位置ID、自查摘要及数字计时，无正文/提示词/权限/凭据。个人自查不是成绩或正式进度，项目沿用既有F03记录、本地文件或既有交付渠道，不另建重复收集表。

保留[首轮SQL错误](./preliminary/unit-01.log)、[测试期待修正](./preliminary/unit-02.log)、[Window目标异常](./preliminary/unit-03.log)及[首轮HTTP失败](./preliminary/first-http.log)。CASE表达式缺括号导致初始化失败已修正；原测试误将“仅步骤缺输入”期待为“整个课节阻断”，现区分步骤与课节的独立要求并补充课节输入撤销测试；Window合成键盘事件增加Element检查。浏览器末尾撤权请求多传requestId，被严格接口400拒绝，已移除；之前正常功能通过不冒充撤权PASS。最终候选完整验收已通过，源码摘要与文档/证据同提交，不循环写自身提交SHA。

## 未决风险、Gate与下一项

- **下一可执行L1-F06-02**：实际生成PDF、Word模板和角色分包，完整来源依赖、独立审批与中文/表格阅读；03全路径/断网及整包另验，不自动继续。
- **9个Gate均NOT_RUN**，01的PASS不签发L1-G-F或生产、工具启动、外部发布准入。
- 真实Chrome/Edge当前与上一版本、Safari/投影设备、真实教材与师生教学质量、跨设备正式进度未验证；本地位置/自查只提供当前设备续作，正式进度留L2。
- 真实SSO/RDS多连接/前向兼容SQL/最小角色、OSS/STS/SAE、Node22干净安装/镜像/CI，继承F05的Linux容器/SAE隔离执行端仍NOT_RUN；容量/恢复/翻页耗时/并发与实际教学留I/P/RELEASE。
- 已获准呈现/下载的字节无法从用户设备远程撤回；后续请求和切回重验会拒绝新读取。未发现01受控范围内未解决阻断。

原始日志逐字节保留于[raw-logs.tar.gz](./raw-logs.tar.gz)，供阅读的.log仅规范化行尾空白与EOF空行；[原始/阅读副本摘要](./log-format.json)及独立解包逐项核对PASS，不改测试结果或错误内容。
