# L2-F11-01：原创提示词优化与迭代工作页

结果：**DONE / PASS_F1101_CONTROLLED**，只完成F11-01；F11整包IN_PROGRESS，02/03 NOT_STARTED。源码 `bbdab69`；verificationId `30757d9d-0207-44fa-bac8-b1fe7c43e103`；Node `v24.22.1`；sourceBound=true。全局dirty=true来自既有并行规划文档，执行源逐项绑定源码提交。实现/自审为Codex FE/BE/AI/PM角色，独立人工QA未分配，不代签Gate。

## 交付与边界

原创React四步：描述任务→生成改写→核对差异/继续迭代→同条件试跑并保存。首屏以任务简报为主，四场景入门样例只填入草稿；高级设置默认收起，支持系统/用户模式和变量。正文、按需字符差异、事实/约束核对提示及纯正文复制已接通。剪贴板拒绝时可手动选择正文。A/B试跑和资产保存明确禁用并标注待接入，不要求先完成A/B才能保存，不把本项称为工作坊完整闭环。

服务端工作坊入口复用现行SSO、Origin/CSRF、本人权益、持久运行和公共额度/费用账本。浏览器不能指定owner、内部profile、endpoint或凭据。迭代必须引用本人已完成源run：创建事务内检查当前来源访问、实际输出hash/正文、原文/模式/变量一致，再原子登记现有版本依赖边；删除/撤权及恢复后的修订使旧依赖不能复活。完成运行的基础输入固定，修改须显式开始新任务。恢复读取在同一事务检查输入hash与冻结历史输出hash，损坏内容不能成为可复制成果。

原文/上一版20,000、迭代4,000、测试8,000、变量值合计20,000均按Unicode码点，变量最多20项；拒绝不成对surrogate，不静默截断。HTTP按512,000字节流式限额、严格UTF8解码；提示词域输入JSON单独允许300,000序列化UTF16单元，解决原16KB边界拒绝合法非BMP文本的问题，其他域边界不放宽。

实际core组装路径被复用作无传输预检，覆盖冻结模板展开、变量测试展开、结构修复历史与指令、maxOutputTokens预留；队列创建前拒绝超限，修复在第二次attempt预留前检查。工作坊profile必配contextWindowTokens/maxOutputTokens/tokenBudgetVersion并进入原快照digest；受控输出默认4,096，只读展示，修改配置须产生新快照。旧无context字段的F10快照保持兼容，不能通过新工作坊入口发起请求。

预算 `utf8-bytes-v1` 为role/content UTF8字节数+每消息32+固定256，再加输出预留。它是显式保守准入规则，**不是通用模型精确tokenizer或任意provider包装上界的实证**，可能提前拒绝可被模型接收的长输入。真实tokenizer/消息包装/模型输出范围必须在I核验；未知预算版本、缺配置或超限均拒绝，不换模型或截断。文字差异采用线性公共前后缀及连续变更区段，不是语义质量评分。

提交结果不明保留同一key/input，必须显式确认；双击只提交一次，确认在profile切换后仍返回原冻结run。断线清正文，重连/刷新只GET原运行；取消查询权威终态，空/失败/未知片段不交付成功正文。失败/取消/超时可显式保留输入开始新运行，unknown不自动重发。未提交草稿仅本页内存；URL只含run标识，来源权限变化清除全部私有输入/输出。

## 命令与结果

在仓库根目录执行：

```sh
/Users/anray/.nvm/versions/node/v24.22.1/bin/node zhiqiranxyz/apps/tool/scripts/verify.mjs F --task L2-F11-01
python3 zhiqiranxyz/docs/execution/tool/L2-F11-01/attempt-01/check-evidence.py
git diff --check
```

[正式回执](./receipt.json)共11命令exit0：core-build、core-embed、candidate-b-build、check、test、build、core-load、prompt-http-worker、upgrade-restart-rollback、workshop-browser、deployment。A/B原发布物重现，Web/独立Worker构建，原F10 HTTP/独立进程升级回退及静态交付检查均回归。**163测试/14文件，新增26、原137回归，无失败/跳过/todo**。[原始报告](./vitest.json)、[逐断言绑定](./assertions.json)、[执行源清单](./source-inputs.json)、[完整原始日志包](./raw-logs.tar.gz)。

| 验收切片 | 断言与实际结果 |
| --- | --- |
| Unicode边界 | UNICODE/LIMITS：20,000非BMP原文及输出、4,000迭代、8,000测试、变量项数/总值精确边界；超1码点及非法surrogate拒绝 |
| 完整消息预算 | CONTEXT/EXPANSION/CONFIG/PREFLIGHT/REPAIR-BUDGET：实际core消息与预检digest相同；模板重复/变量展开/修复消息/输出预留超限拒绝；无效新建零run/预留/attempt，修复超限无第二次发送 |
| 实际优化/迭代 | DURABLE/ITERATE：system/user经真实固定core及共享账本保存；迭代引用本人已完成源并保持原文/模式/变量；伪造正文或跨用户来源拒绝 |
| 来源与恢复 | SOURCE-REVOKE/IDEMPOTENT/READ-AUTH：来源删除后不派发，恢复不复活旧边；同key跨配置切换确认原run；恢复读取核对权限及输入/输出hash，不暴露模型配置 |
| 取消/失败/HTTP | CANCEL-EMPTY/HTTP：取消无成功；空正文失败并保留输入；合法80KB非BMP POST通过，CSRF/跨Origin、超大体、额外owner拒绝 |
| 原创页面与交互 | UI-STEPS/COUNTS/RESULT/FROZEN：高级默认收起，A/B及资产明确待接；正文按文本显示、不运行markup；差异按码点线性处理，剪贴板只含正文，原始输入需新任务才可编辑 |
| 模糊提交/断线/权限 | UI-ITERATE/AMBIGUOUS/RECONNECT/TERMINALS/ACCESS/CANCEL/RECOVERY：迭代锁定来源；同key确认、不自动POST；重连仅GET；拒绝/卸载后的迟到响应不恢复内容；取消、额度和剪贴板失败有恢复路径 |
| 阶段准入 | RUNNER：仅F11-01登记，要求源码绑定F10整包及原前置；F11整包/02/03、空集合、未知任务与未过真实Gate不准入 |

## 实际浏览器证据

[Chromium回执](./workshop-browser.json)走已构建SSR与当前登录API：登录→system优化→持久正文/字符差异/纯正文复制→来源绑定迭代→刷新恢复不重发→user模式→空结果→取消→撤销会话清内容。模型HTTP只请求127.0.0.1合成SSE，共5次；外部浏览器请求与pageerror均0。固定A/B core及fixture key的实际客户端扫描见[客户端边界](./client-boundary.json)。

[实际账本](./ledger.json)：5个attempt，3个成功、1个空结果失败、1个取消；80合成成本与100保守预留分别记账，取消仍保留1个provider席位。明确1条迭代来源边。模型/模板/预算配置和每次实际wire消息随证据冻结；合成数据不计入真实质量成绩。

本地浏览器fixture使用异步已构建Worker模块与SSR共享**单个PGlite驱动**，不在HTTP内同步调用模型，也不证明生产独立进程/原生PG并发。原F10独立Worker的[HTTP回归](./prompt-http-worker.json)是另5次localhost请求；[七阶段升级恢复](./upgrade-process.json)另7次合成模型请求和1次独立结束查询，含2次预期SIGKILL；三组账本不合并。它们的取消/unknown义务仍按各自证据保留。

[桌面1366截图](./workshop-1366.png)及[手机390截图](./workshop-390.png)已实际查看；无横向溢出、键盘焦点可达，textarea显示完整正文并可选择。页面明确标注本地合成结果，不代表模型质量。

## 状态、保留和移交

实施计划/技术方案/复核记录/导航及应用说明已同步：10包、31子任务DONE；F11 IN_PROGRESS，01 DONE、02/03 NOT_STARTED；下一 **L2-F11-02** 仅F。工作区已有42包/126子任务的并行认证规划保留；提交按原38包/114子任务基线只纳入对应任务增量，分别为95/83子任务NOT_STARTED，不纳入PRD并行改动。[文档输入摘要](./task-document-inputs.json)、[变更文件清单](./changed-files.json)。

[保留清单](./preserved-inputs.json)从任务前7d9c897核对所有旧execution、upstream/A/B固定发布物和第三方许可Git blob/SHA256，原94定义/49项未验、失败、旧候选及Gate回执不改。类型错误、来源删除终态断言初始不匹配与未提交源码试跑保留在[开发记录](./prior-development)和日志包；不得把sourceBound=false试跑代替正式源码绑定验收。

**Gate：NOT_RUN，F11整包未验收。** 原L1-G-F仍只绑定039cd733及原候选；其余8Gate及三次RELEASE无提升。[8项后续义务](./handoff.json)：业务A/B及实际资产/历史/质量集交F11-02/03；真实provider tokenizer/上下文/事实与硬约束忠实度、计费/取消、SSO/native PG、干净安装/镜像/CI与实际部署回退交I；性能/真实试用/教学及运维交P；外部发布另需准入授权。未使用生产凭据、未连接真实云、未push或外部发布。
