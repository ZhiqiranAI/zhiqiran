# L2-F01-02 三种课节、受限媒体与双向映射验收

`L2-F01-02 DONE / PASS_F_CONTROLLED`。F01-01/02受控完成，F01包仍IN_PROGRESS，03 NOT_STARTED；不生成F01整包候选、不提高Gate。[正式回执](./receipt.json)绑定源码`b79ce55761b891ebb34b8124c5ad36fd06db9f46`、verificationId`cd8d76d7-373c-48b9-85dc-a5e683d8eb51`。Node24.22.1，fixture，真实云/模型调用0。

## 实现与边界

- 当前自学课程中，文字、视频、混合课节读取同一unit的目标/起点及当前任务说明。实际原生视频播放/暂停、字幕、0.5—2倍速、分段累计定位和本设备继续位置可用；原材料面板继续独立判定文件下载批准。任务入口只返回brief，不创建提交、评价或能力达标。
- 编辑者在 `/manage/courses/:subjectId/study` 对当前正文引用和已登记媒体显式保存映射。严格step ID/block ID、分段、时间范围、顺序、实际字幕字节/哈希/VTT及受信任时长校验；混合课节不能遗漏文字步骤。CAS冲突保留草稿，结果未知只确认原requestId。
- 正文、节点、权限绑定、媒体元数据/对象状态变化持久held并增加修订；A→B→A不复活批准。当前来源重新校验后获得新指纹，旧任务/播放定位继续拒绝。恢复隔离同样held。当前映射状态不会被历史幂等命令重放重置。
- 每个视频分段、封面和字幕GET/HEAD检查当前SSO会话、本人enrollment、准确课节play绑定及当前映射指纹；禁止用另一个课节较宽的同asset绑定越权。流中每chunk和1秒轮询复验，撤销后停止；单Range206、多Range416，no-store，无304绕过和公开对象键。
- [SQL018](./forward-018.sql)是显式增量、可重复执行。三张表RLS/PUBLIC撤权、安全日志沿用既有机制。Web无直接写表/原始source helper/可信媒体登记权限；独立媒体身份才可登记时长。视频全响应与封面全响应检查哈希，部分Range依赖独立登记的不可变对象元数据，生产对象版本/处理流水线留I。

[变更文件全集](./changed-files.json) · [代码文件](./source-changes.json) · [接口和运行说明](../../../../../apps/learn/docs/study-media.md) · [22项适用断言](./required-tests.json)

## 验证命令与结果

工作目录`zhiqiranxyz/apps/learn`，Node24.22.1：

```sh
node scripts/verify.mjs F --task L2-F01-02
```

正式6命令全部exit0：`check`、`test`、`build`（Web/Worker）、原`test:smoke`完整HTTP演练、`test:self`权益浏览器/服务器重启回归、`test:study`实际媒体浏览器。[Vitest](./vitest.json)401项/51文件，22项本项、379项回归，无失败/skip/todo。原认证测试5个参数分支沿用同一标题，按file#index生成401个唯一caseId。[断言绑定](./assertions.json)、[源码输入](./source-inputs.json)及[元检查](./meta-checks.json)可复核同次运行；元检查是证据一致性检查，不是Gate。

| 验证 | 实际证据与限制 |
| --- | --- |
| 三形式与任务 | 三种实际课节均由编辑者从页面提交校验，学员访问当前目标/正文/任务说明；任务结果保持NOT_ASSESSED |
| 实际媒体 | 两段各2秒的本地Canvas WebM，实际浏览器解码帧数>0、时长各2秒、原生播放/暂停、1.5倍速及VTT cue可见；无模型生成或真实课程录屏 |
| 双向定位 | 稳定step定位实际segment/currentTime；视频累计位置反向滚动到文字，播放重渲染后锚点继续存在；同设备按本人/指纹恢复位置，不写达标 |
| 来源更新 | 更新混合课节正文后，仅受影响课节任务/视频暂停，文字课节可继续；编辑者重验恢复新入口，旧指纹仍403 |
| 逐part保护 | 两视频分段/封面/字幕逐项当前owner HEAD/GET，另一账号使用原owner上下文403，真实bytes精确Range及多Range416；0下载批准 |
| 撤销与窄屏 | 撤销个人权益后新part/task403，播放器主动停止并移除；1366和390宽截图已检查，窄屏无横向溢出 |
| SQL/HTTP回归 | 精确play绑定、CAS/幂等、过期/撤销、流中撤权、字幕损坏、恢复held、无私表及登记权限、CSRF和上下文伪造拒绝 |

[媒体浏览器](./study-browser.json)7组检查，外部请求0/pageerror0；[账本](./ledger.json)3个课节映射、4次显式校验，0任务结果、0下载批准。[1366截图](./study-1366.png)、[390截图](./study-390.png)、[私有合成素材来源及哈希](./media-provenance.json)。四秒素材不等于10分钟720p性能测试或真实教学效果。

同verificationId的原功能证据：[权益浏览器](./self-browser.json)和[权益账本](./self-ledger.json)，[独立课程HTTP](./edition-http.json)、[完整教学HTTP](./teaching-http.json)、[运营与恢复HTTP](./f0801-http.json)。[客户端构建扫描](./client-boundary.json)未发现所列SQL/fixture驱动/数据库地址或私有fixture对象键标记；这是静态字符串检查，具体媒体授权另外由上述实际请求证明。

[原始日志](./raw-logs.tar.gz)保存正式6命令、两个浏览器server日志，以及开发阶段失败测试/浏览器报告/诊断截图。初期HTTP未await导致鉴权错误逃出catch、选择器可访问标签不精确、播放子组件重渲染消耗父闭包锚点ID均已修复并验证。构建有TanStack inputValidator弃用和静态/动态导入分块提示，构建成功，后续依赖升级时处理。

## 状态、剩余风险与移交

[前置权益回执](./entitlement-predecessor.json)保持源码`1a13d19`/sourceBound通过，当前runner核对其精确SHA-256与祖先关系。[L1-G-F](./predecessor-gate.json)仍仅对`039cd733`原候选PASS/READY；其他8Gate、本轮所有真实I/P/RELEASE均NOT_RUN。

[后续移交](./handoff.json)：F01-03个人前置图/引用/无环/实际可达/结果类型；F02账号及跨设备进度；F03个人提交和评价。生产扫描/转码及独立容器时长探测、不可变对象保证、原生PG并发/事务重试、真实SSO/对象策略、Node22干净安装/CI/目标容器/设备矩阵留I，10分钟720p启动/卡顿/定位指标和真实学员/教学观察留P。独立人工QA未分配；当前review为实现代理自查。

[环境记录](./environment.json)确认仅本地fixture、未加载生产凭据、未连接真实云、未改依赖锁、未推送或外部发布。既有SDK离线缓存恢复沿用，不当作干净安装证明。[旧输入](./preserved-inputs.json)封存1769个任务前证据/固定A/B产物/上游镜像/锁/许可原字节。

[文档输入](./task-document-inputs.json)区分已有并行草稿与本项增量：工作树42包/126子任务，35DONE/91未开始；本项提交38包/114子任务，35DONE/79未开始。两者均11包DONE、F01一包IN_PROGRESS，其他未开始包分别30/26。5份原文档草稿保留，PRD未作本项改写。[文件摘要](./manifest.json)可复核全部封存内容。

下一可执行 `L2-F01-03`，仅F；本轮不宣称完整F01、账号同步、能力判定或真实环境验收完成。
