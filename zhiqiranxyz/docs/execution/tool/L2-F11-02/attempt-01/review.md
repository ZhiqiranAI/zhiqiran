# L2-F11-02：同条件A/B、原子比较与部分恢复

结论：**DONE / PASS_F1102_CONTROLLED**，只完成F11-02；F11仍IN_PROGRESS，01/02 DONE、03 NOT_STARTED。源码 `02e2b50`；verificationId `1a76b1ce-433f-46a5-8294-5f0e38d3c569`；Node `v24.22.1`；sourceBound=true。全局dirty=true来自原有并行规划文档，执行源逐文件与源码提交相等。实现/自审为Codex FE/BE/AI角色，独立人工QA未分配，不代签Gate。

## 实现与范围

业务compare只接受本人已完成的optimize/iterate来源、一个显式testInput和变量值。原版取来源的冻结input.prompt，改写版取经hash核验的有效输出；当前来源权限/生命周期/修订必须满足，浏览器不能提交owner、两侧正文、模型配置或“比较成功”。输入、来源修订、单一模型快照和两个最终消息digest在创建事务内固定；新队列不依赖当前默认profile重新组装，切换默认配置不改变已创建比较的模型条件。

`prompt-workshop-ab-v1`规定：system模式只替换各自展开后的system正文，两侧user案例原样一致、空白案例拒绝；user模式固定system，user为各自展开正文+固定分隔说明+同一个JSON字符串案例，允许显式空字符串。未提供testInput拒绝，不自动造案例。两个被测展开正文均非空且变量集合一致，缺值拒绝。变量单次字面替换，值中的 `{{...}}`、`$&`、引号、换行不递归解析；先按字节预限额，避免巨大替换被提前物化，再验证完整消息及maxOutputTokens预留。

实际core的testPromptStream仍参与执行；仅在新组装版本下使用内部literalMessages标记，避免二次变量替换或优化JSON包装。预检对照真实core组装，实际完成证据需与该步messagesDigest、modelConfigDigest、engine/adapter/assembly全部一致才能保存。两侧modelId/temperature/maxOutputTokens来自同一冻结模型，当前契约不支持seed，没有假称供应商支持或静默丢弃用户seed。

A→B顺序执行，一个父请求共用首次开始后的120秒与一次追加机会，正常2次、最多3次attempt。仅明确未受理或显式安全幂等恢复可追加，原dispatch/provider key不变、新attempt；compare不做格式修复，也不因语义不满意重试。A成功后在原run不重发。B失败/未知/取消/超时保留A及已发生费用；流式片段不成为B成果。两份有效回答、最终comparison记录和父成功次数原子提交，只计一次比较成功。

SQL004是显式、可重复的增量前向扩展，无启动DDL、生产种子或数据回滚。比较写失败会回滚B及成功结算，已发送但未落账窗口按uncertain保留费用/席位。到期purge仍要求30天窗口及外部引用权威，比较私有正文/变量/案例同步擦除，保留purged墓碑、原spec/比较摘要及费用审计；摘要指向擦除前记录，不用于恢复正文。永久墓碑不误触发“历史不可读”暂停，未清历史/有效备份/未知引用仍阻止reader退役，从不自动删除reader。

页面已接通同条件试跑、两份只读回答、冻结条件摘要、partial/失败/unknown提示和查询/取消。根页同时保留source的 `run` 与比较的 `compare` 标识，刷新和查询仅GET原记录；模糊POST结果须以原key/input显式确认。新试跑需明确准备并提示将重新执行两侧、另计费用。条件或消息摘要损坏清除正文并标不可比。资产保存仍明确待接入，不要求先A/B才能保存；不以此宣称工作坊完整闭环。

## 命令与结果

在仓库根目录执行：

```sh
/Users/anray/.nvm/versions/node/v24.22.1/bin/node zhiqiranxyz/apps/tool/scripts/verify.mjs F --task L2-F11-02
python3 zhiqiranxyz/docs/execution/tool/L2-F11-02/attempt-01/check-evidence.py
git diff --check
```

[正式回执](./receipt.json)：13条命令全部exit0，**203测试/16文件（新增40、回归163），无失败/跳过/todo**。

| 命令 | 实际结果 |
| --- | --- |
| core-build / core-embed / candidate-b-build | 原固定A/B core、包装、类型、许可逐字节重现；无依赖安装/网络 |
| check / test / build / core-load | 类型与脚本检查、完整适用断言、Web/独立Worker构建、真实固定core无云探针通过 |
| prompt-http-worker / upgrade-restart-rollback | 原F10已构建独立Worker HTTP及七阶段升级/回退回归 |
| workshop-browser | 原F11-01实际登录/优化/迭代/复制/刷新/取消/撤销回归 |
| comparison-process | 新业务比较3阶段独立进程、A落盘后实际SIGKILL、重启只发B |
| comparison-browser | 实际Chromium system/user空案例/partial/刷新与权限撤销 |
| deployment | 静态镜像/交付配置检查，发布关闭；镜像未构建 |

[原始测试报告](./vitest.json)、[203项断言绑定](./assertions.json)、[执行源清单](./source-inputs.json)、[完整原始日志](./raw-logs.tar.gz)。命令均绑定同一源码/verificationId；不生成F11包级候选或阶段Gate。

| F1102验收切片 | 关键实证 |
| --- | --- |
| 两模式组装 | SYSTEM/USER/CASE/VARIABLES：只改变被测正文，固定system或固定案例；JSON空案例及注入样式字符串一致，缺值/空展开/变量集合差异拒绝 |
| 长度与上下文 | BOUNDS：8,000非BMP案例精确边界、变量总长、展开预限额；两侧完整消息含输出预留，不截断。真实tokenizer上界仍留I |
| 实际wire与同条件 | WIRE/CONDITIONS：真实core发送的两份消息与冻结digest相等，模型元数据相同；伪造完成证据不能保存正文或结算成功 |
| 原子持久化 | ATOMIC/PERSIST-FAIL：两回答与比较记录同事务结算1次；故障触发比较写失败时B/结算回滚，恢复uncertain而非假成功 |
| 部分/未知/成本 | PARTIAL/A-FAIL/UNKNOWN/BUDGET：B截断保留A且成本不退，空A不发B，无格式修复；未知B不重发并保留100费用/1席位，父成功额度释放；B前重验全局预算 |
| 尝试与期限 | RETRY/SHARED-RETRY/RESTART/DEADLINE/LATE/QUEUED：追加机会父级共用，最多3次attempt；成功A不重跑、原120秒不重置，排队单独到期，迟到B只对账不交付 |
| 取消/权限/完整性 | CANCEL/CANCEL-LATE/ACCESS/SPEC/RECORD-INTEGRITY：取消后B不得补交；现行本人/来源及修订生效，损坏spec/比较记录不能读取为成果 |
| 前向清理 | FORWARD/PURGE：SQL重放保留比较；合格purge擦除正文并保留审计，先清比较再清来源，永久墓碑不暂停兼容切换，reader只提出审查建议 |
| HTTP/幂等/准入 | HTTP/PROFILE/IDEMPOTENT/RUNNER：CSRF、跨工具/用户、私有模型控制拒绝；同key固定一个父run且跨配置切换沿用原模型；03/整包/真实Gate未准入 |
| React行为 | 10项UI断言：新profile/来源/非空system案例门禁、user显式空、partial与无质量结论、同key确认、取消、拒绝/卸载迟到响应、Unicode超限保留、新试跑不自动派发、损坏条件明确不可比 |

## 实际浏览器与进程

[浏览器回执](./comparison-browser.json)及[实际账本](./comparison-ledger.json)：3个source优化+3个compare，合计9次localhost模型HTTP、9个attempt；两次完整比较、一次B截断partial。5次成功（3 source+2 compare）、180合成成本、保留费用0、实际provider席位0、来源边3。完整比较只结算两次成功，partial不收比较成功次数；A仍可读，B片段不显示为回答。

实际HTTP分别核对system的user案例原样相等、变量值中 `{{opaque}}` 不递归；user固定system、两侧共同 `""` JSON案例后缀；model/temperature/输出上限完全一致。刷新同时恢复source/compare标识且不增加模型请求。390px无横向溢出、键盘可达；撤销会话清除源和比较内容。浏览器出站/异常均0，[7个实际客户端产物扫描](./client-boundary.json)没有A/B core或fixture key。

已查看[桌面完整页](./comparison-1366.png)、[手机完整页](./comparison-390.png)、[桌面比较区](./comparison-panel-1366.png)、[手机比较区](./comparison-panel-390.png)。页面外层明确本地合成结果；截图只用于功能/布局验收，不是模型质量成绩。

[业务进程回执](./comparison-process.json)与[持久过程状态](./business-state.json)：source经真实core优化→业务compare A持久保存后父进程实际SIGKILL→独立新进程打开同一PGlite目录只发B。3次localhost HTTP（source/A/B），比较2次attempt/1次成功，连source合计2次成功/60合成成本，provider席位0。原A行、spec和120秒期限不变，lease epoch增加；比较记录最终原子持久化。

浏览器fixture使用异步已构建Worker模块和SSR共享单个PGlite驱动，不在HTTP内同步模型调用；独立进程恢复另测，但二者都不证明原生PG多实例并发。原[F10独立HTTP回归](./prompt-http-worker.json)另5次请求、[七阶段升级回归](./upgrade-process.json)另7次合成模型请求及1次结束查询/2次SIGKILL、[F11-01工作坊回归](./workshop-browser.json)另5次请求；各自数据库账本分开。旧取消/unknown的预留和席位仍保守保留，不能把新A/B浏览器零席位当全部风险消失。

## 保留、状态与后续

任务状态已同步：10包、32子任务DONE；F11 IN_PROGRESS，01/02 DONE、03 NOT_STARTED，下一 **L2-F11-03** 仅F。并行认证规划的42包/126子任务工作区保持原范围，对应94未开始；本任务Git状态增量按原38包/114子任务基线提交，对应82未开始，不纳入既有PRD改动。[文档输入摘要](./task-document-inputs.json)、[变更清单](./changed-files.json)。

[保留清单](./preserved-inputs.json)从任务前71f5352核对全部旧execution、upstream镜像/锁、固定A/B产物及独立第三方许可Git blob/SHA256。原94定义/49项未验、失败、旧候选及Gate回执均不改。初始语法/类型与租约期限反例失败、201项未提交试跑、早期进程/浏览器证据保留在[开发记录](./prior-development)与日志包；新增清理/不可比验证后的203项源码提交后才做正式验收，不以sourceBound=false试跑替代。

**Gate：NOT_RUN；F11整包未验收。** L1-G-F仍只绑定039cd733及原候选，其余8Gate及三次RELEASE无提升。[7项后续义务](./handoff.json)：实际资产/版本/重开/历史列表/导出及完整质量集交F11-03；真实模型/tokenizer/协议/计费/取消与事实/约束忠实度、SSO/native PG角色/TLS/并发、干净安装/镜像/CI/部署回退交I；受影响性能/真实试用/教学/运维交P，发布另需独立准入授权。未使用生产凭据、未连接真实云、未push或外部发布。
