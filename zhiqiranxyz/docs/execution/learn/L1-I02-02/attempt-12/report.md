# L1-I02-02 定向诊断与独立验证回执

2026-11-11 启动修订与本机验证，2026-11-12 完成复核（Asia/Shanghai）。当前结论：`BASELINE_OBSERVED`，10/10 本机场景通过；生产代码与超时未修改，原 A 批未重跑，真实云调用为 0。历史真实原因 `UNCONFIRMED`，L1-I02-02 保持 `IN_PROGRESS`，L1-G-I 保持 `NOT_RUN / NOT_ASSESSED`。

[现行诊断与验收安排](../../../../admission/l1-i02-02/rv07-diagnostic-plan.md) · [目标环境前置](../../../../admission/l1-i02-02/target-readiness.md) · [结构化结果](./evidence/local-run-02/summary.json) · [工具及复现方法](./tools/README.md)

## 固定基线与实际环境

源码 `c89cd5fa99590a071ef39bf62008fd4bd17b1e5f` 由 git archive 导出为新副本；只另加诊断测试文件，原候选未修改。工具独立记录摘要，不重签 F Gate。macOS 27.2.1 arm64、Node v24.22.1、PostgreSQL 18.6、原 postgres 驱动；数据库使用专用 Unix socket 和低权运行角色，对象端使用原 OSS SDK 加合成凭据访问回环 HTTP。Poppler 26.05.0、LibreOfficeDev 26.8.0.0.alpha0；版本及关键源码摘要见[环境证据](./evidence/source-and-runtime.json)。这不是目标 Linux/Node 22/云端环境。

local-run-01 被本机沙箱拒绝 PostgreSQL 的共享内存初始化，未运行任何业务场景；保留[失败记录](./evidence/local-run-01/execution.json)。随后获准执行相同本机脚本，local-run-02 的 10 项全部通过，Vitest 测试耗时约 10.83 秒，整次准备/执行/清理约 15.05 秒。这些是诊断计时，不作 P 性能结论。[执行回执](./evidence/local-run-02/execution.json)

## RV07 本机取证结果

| 独立场景 | 观察与结果 |
| --- | --- |
| PDF | 原生转换 2 页；待批时授权管理者直接及 HTTP handler 取页均为有效 PNG；匿名 401、学员 403；完整逐页读取后审批，换源后拒绝；PASS_LOCAL |
| DOCX | 独立干净库转换 2 页；同样验证待批取页、匿名/学员拒绝、审批与换源后拒绝；PASS_LOCAL |
| 撤权 | 独立 PDF 场景，审批后停用管理账号，旧页面拒绝；PASS_LOCAL |
| 超页/加密/无效 | 三个独立场景，分别受控失败、0 存储页且不能取页；PASS_LOCAL，不提供原件回退 |
| 取页超时取证对照 | 仅工具中设置一次 20ms 事务局部超时并延迟查询，记录 operation=read_page、SQLSTATE=57014、cancelReason=statement_timeout、HTTP 503；两页仍在，随后请求 200；PASS_LOCAL |
| 其他 SQL 错误取证对照 | 仅工具中注入除零，记录同一操作的 SQLSTATE=22012、HTTP 503；两页仍在，随后请求 200；PASS_LOCAL |

两个控制实验均显式标记 synthetic；它们验证取证能够区分不同原因，不能确认历史云端故障。未继续提高生产超时，也未自动重放业务写入。事件按 runId/caseId/seq 关联，共 5,142 条，记录阶段起止、受控错误、登记字节量、页图摘要/页数、HTTP 元数据、事务归档和独立回查。[原始结构化事件](./evidence/local-run-02/events.jsonl)

## 不依赖预览的实际推进

| 切片 | 本机执行结果 | 边界 |
| --- | --- | --- |
| N-B | RV03→RV05 两项分别 PASS_LOCAL；预览相关 RPC 调用为 0 | 原生数据库、同一发布计划；未执行 RV04，真实 RDS/OSS 仍 NOT_RUN |
| N-C | RV08→RV09→RV06 三项分别 PASS_LOCAL；预览相关 RPC 调用为 0 | 原生双连接确实观测 pg_blocking_pids 等待；重建的是 Worker 数据库连接，未做独立进程或 SAE 重启；Flow/目标回退仍 NOT_RUN |

既有合成权限种子只支持这些用例，不作为真实文件审批证据。RV04 继续等待预览审批能力收口，不能因 N-B 通过删除该义务。

## 目标环境发现与退出

D0 退出为 `BASELINE_OBSERVED`，不再重复本机正常链路。目标环境静态核对发现 Linux 转换代码执行 `/usr/bin/docker` 并要求本机固定 digest 镜像；现有应用 Dockerfile 未安装 CLI/配置 daemon 或 socket。独立 Converter.Dockerfile 不能证明父端在 SAE 中可启动它。当前结论是部署配置缺口，平台实际能力尚未验证，与历史超时原因分开记录。

新增 D1-0：先在获准目标环境用固定输入、无业务凭据验证转换执行和隔离能力，再准备 D1 的测试库、对象与身份。当前目标镜像 NOT_BUILT、网络/证书/身份 NOT_VERIFIED、真实切片入口 NOT_REGISTERED；因此 D1 为 `BLOCKED_ENVIRONMENT / NOT_RUN`，不申请缺少具体实现的部署批准，也不沿用旧 A 批授权。N-B/N-C 不依赖转换，但各自真实准入仍待登记。[逐项关闭条件](../../../../admission/l1-i02-02/target-readiness.md)

以下保持 OPEN/NOT_RUN：历史根因；断连后驱动未捕获异常；真实 SSO/浏览器；目标 Linux 子进程隔离与退出；真实 Worker 进程恢复；独立生产归档；Flow/目标交付/回退。当前工具的池等待、源流读取结束和原生子进程内部退出码尚未取证，目标执行前按假设补齐，不能把外层耗时当这些内部阶段的耗时。

## 清理与证据复核

所有本机场景连接/回环服务已结束，临时数据库已停止并删除；另行复核 Unix socket 与数据目录均不存在。[清理复核](./evidence/cleanup-recheck.json)。结构化日志字段白名单、连续序号、阶段起止配对、10 个场景结果、5 个独立 RV、SQLSTATE 对照和原生锁等待均经 summarize.py 检查。没有真实云资源、临时云凭据或发布操作。

文档与证据一致性检查通过：20 个新增文档链接有效、证据和工具摘要匹配、70 个 DONE / 126 个子任务保持不变，原 c89cd5f 冻结候选工作区干净，`git diff --check` 通过。[校验记录](./checks.json)。
