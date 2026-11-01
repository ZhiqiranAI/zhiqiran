# L2-F11-03 私有资产、历史与完整工作坊验收

本轮 `L2-F11-03 DONE / PASS_F1103_CONTROLLED`，整包 `L2-F11 PASS_F_CONTROLLED`。子任务结论来自同一次完整F11运行选择的01/02/03适用断言，不另造单项运行回执。实际[receipt.json](./receipt.json)保留task=L2-F11、packageComplete=true，源码 `eb0e2e5f62a507a71f8e260581e1e1c011d6e974`，verificationId `04f9eaad-6727-40d4-9591-9cd34514906f`。仅F11业务受控范围；Gate `NOT_RUN`，不代表L2-G-F通过。

## 实现与边界

- 本人私有资产/回收站/详情、名称与标签、system/user正文与变量、不可变版本/显式旧版分支、CAS冲突草稿、复制/JSON及TXT导出、删除/30天恢复全部接入实际持久端口。保存可先于模型优化或A/B，不分配AI请求、额度或席位。
- 资产内容CAS修订与生命周期代次分开；运行绑定固定版本节点，当前owner/tool/来源/引用摘要每次复验。删除及来源撤回使下游失效；恢复只修复同资产内部树，不复活外部旧引用或任务。未确认消费者/备份/外部引用时拒绝purge；合格清理擦除私有正文，保留摘要与审计/费用。
- 实际历史展示输入、结果/partial、固定条件和已知/未知费用；查询、刷新、复制、导出不重发模型。SSO回跳仅允许合法固定ID参数，拒绝正文/任意参数/跨用户/跨工具混用；退出或访问变化掩码清除内容。资产最多100版本，列表50条游标分页。
- [SQL005](./forward-005.sql)为显式增量、可重复执行；真实服务端标准PG路径与既有生产拒绝fixture入口保留，无自动启动DDL。课程/导师固定版本读取类型只冻结边界，先授权当前课程事实再读取当前owner版本；F05/F08实际提交/导师接入未实施。

[完整变更文件](./changed-files.json) · [源码变更](./source-changes.json) · [全部断言](./assertions.json) · [接口与生命周期说明](../../../../../apps/tool/docs/prompt-assets.md)

## 命令与实际结果

在 `zhiqiranxyz/apps/tool` 使用Node24.22.1：

```sh
node scripts/verify.mjs F --task L2-F11
```

16条命令全部exit0：固定core A重建/嵌入、候选B重建、check、test、Web/Worker build、core加载、原prompt HTTP Worker、原升级恢复、原工作坊浏览器、同条件比较独立进程/浏览器、质量集结构检查、实际资产独立进程/浏览器、交付静态检查。[Vitest](./vitest.json)223项/18文件，20项F1103、203项回归，无skip/todo/失败。[源码输入](./source-inputs.json)逐项匹配提交与运行前后字节；[F11局部冻结候选](./f11-candidate.json)绑定同SHA与verificationId。[原始日志](./raw-logs.tar.gz)包含正式16命令及开发阶段失败，保留初期类型、旧UI/runner期望和沙箱loopback EPERM；最终运行没有以skip掩盖失败。

| 验证 | 真实执行的本地受控行为 | 结果 |
| --- | --- | --- |
| [资产浏览器](./assets-browser.json) / [账本](./assets-browser-ledger.json) | 手工保存零模型→版本二→另一写入制造冲突→保留草稿刷新→从旧版分支→固定v1重开→优化/迭代→直接保存→刷新/导出历史→混用ID/另账号/SSO回跳→回收站恢复→撤销会话 | 7组检查；仅2次localhost合成模型HTTP、2个attempt/2次成功、40微单位合成费用、0预留/0席位；保存等动作不派发模型 |
| [实际资产升级进程](./assets-process.json) / [持久状态](./assets-process-state.json) | seed→A步提交后父端SIGKILL→升级B→回退A→生命周期复验，5个顺序独立进程打开同一本地PGlite目录 | 8次localhost模型HTTP、7次成功、160微单位合成费用、0席位；B不抢A队列、旧A与待续B保持原快照，成功A不重复、deadline/spec不变；B排队任务回退后由B排空；实际资产/旧历史可重开 |
| [原F11-01](./workshop-browser.json) / [账本](./workshop-ledger.json) | 优化/迭代、复制/差异、user模式、空结果、取消及会话撤销 | 5次HTTP、3成功；取消仍保留1未知席位/100预留、80合成费用，不误当释放 |
| [原F11-02浏览器](./comparison-browser.json) / [账本](./comparison-browser-ledger.json) | system/user/partial业务A/B | 9次HTTP、5成功、180合成费用；2完整比较/1部分，无剩余席位 |
| [原业务重启](./comparison-process.json) | source→A后SIGKILL→只续B | 3阶段/3次HTTP，期限/spec/A输出不变 |
| [原F10升级](./upgrade-process.json) / [原Worker](./prompt-http-worker.json) | 固定双引擎、7阶段/2次SIGKILL和供应商未知状态恢复；另进程Worker实派发 | 原控制继续通过；UNKNOWN和未释放预留保留，未宣称生产恢复正确 |

数据库分别计账，不把不同演练的成功/费用混成同一业务账。浏览器使用构建SSR与异步Worker模块共享单个PGlite driver；进程演练顺序独立重开持久目录，不是原生PostgreSQL多实例并发证明。费用均来自合成usage/固定fixture单价。[实际导出资产](./asset-v2.json)和[实际导出运行](./run.json)可核对版本/固定引用/正文。[1366截图](./assets-1366.png)、[390截图](./assets-390.png)已检查无横向溢出；[客户端边界扫描](./client-boundary.json)确认当前7个JS中没有core A/B压缩体或fixture凭据。

## 质量、保留项和Gate

[20例+4个A/B数据集](./quality-dataset.json)覆盖通用/写作/资料整理/开发各5例，12首次优化system/user各6、8迭代各4；4个A/B各2。包含事实、硬约束、变量、格式、盲评尺度及入门/失败说明。[结构检查](./quality-dataset-check.json)仅验证覆盖，[真实质量记录](./real-quality-not-run.json)60个优化/迭代槽与8个A/B回答槽全部NOT_RUN、输出/评分null；合成SSE不是质量结果，不声称改写更好。

[移交](./handoff.json)保留真实SSO/provider/tokenizer/计费取消、原生PG多实例、镜像/CI/部署回退与真实质量在I，课程绑定/提交/导师读取由F05/F08实现，性能/教学/发布在P/RELEASE。未用生产凭据、未连接真实云、未推送或外部发布。工具默认仍准备中。

[元检查](./meta-checks.json)和[文件摘要](./manifest.json)只验证字节与证据一致性，不签Gate。相对任务前fce80cb，1689个历史证据、固定A/B产物、上游/锁/第三方许可输入原字节保留，见[保留清单](./preserved-inputs.json)。L1-G-F仍仅对039cd733原候选PASS/READY，旧FAIL/BLOCKED不改，其余8Gate NOT_RUN。任务状态为11包/33子任务DONE（工作树93、任务提交81子任务未开始，差异来自既有并行认证规划草稿）。本轮按任务范围暂存四份文档的增量，已有五份并行文档草稿仍保留，见[文档输入](./task-document-inputs.json)。

下一可执行 `L2-F01-01`，仅F；`L2-F04`还依赖未完成F02，不能因F11完成就提前准入。
