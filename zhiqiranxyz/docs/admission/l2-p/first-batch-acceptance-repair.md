# 首批 L2 课程观测和生产发布验收修复

2026-11-30（北京时间）。冻结候选 `b0e5a05` 在开发目标上取得 Markdown／PDF 范围回执 10/10（本地证据归档 `L2-I02/attempt-14`）。该候选的原生 `course` 断言要求获权学员读第二节，而 SQL056 将该节绑定另行授权的视频窗口。生产通用 runner 对该候选返回 `MISSING_STAGE_ASSERTIONS:L2-RELEASE`。两项均涉及验收套件，使用包含本修复的提交作为新候选。Learn 运行时、内容和已冻 SQL 沿用 `b0e5a05`。生产决策维持 **NO-GO**。[SQL056](../../../apps/learn/db/initialization/056-i02-development-trial.sql) · [原生产准入记录](../../execution/learn/L2-RELEASE/attempt-01/go-no-go.md)

## 课程和 PDF

在获准开发目标内重新登记 SQL056 的开发入口、具体草稿摘要、试用期限和三个独立身份。第一节只在批准的开发入口对游客试读，第三节只向试用名单内的学员和导师开放。视频窗口到期或关闭。第二节 `prompt-basics.model-demo` 的视频正向验收登记为 `NOT_RUN`。旧课节锁定可单独留作反例。SQL057 的 P01 两节私有 Markdown 可继续用于负载，其游客统一拒绝，游客免费试读取证使用 SQL056 第一节。

| 观测 | 执行与判定 | 责任人 |
| --- | --- | --- |
| 游客 | 无 Cookie 请求 `GET /api/courses/prompt-basics/lessons/prompt-basics.what-is-a-prompt`，200，返回实际 Markdown，无下载和续学权益。直达第三节为 404。 | Learn QA 执行，课程运营确认内容和试读范围 |
| 未购／无权 | 使用已登录、名单外且无该课有效权益的独立账号请求同一个第三节 `prompt-basics.rewrite-a-prompt`。预期 404 和 `{"state":"not_found"}`，浏览器也无正文、续学或下载入口。 | Learn QA 执行，身份／权益负责人核对 SSO 和有效权益 |
| 获权 | 指定学员访问同一个第三节，200、`ready`、Markdown 正文及本人选课。存续学后用第二个独立会话回读。再串联线上提交、独立导师反馈、到期复测、本人 ZIP 导出及另一账号 403。 | Learn QA 执行，课程运营、学员和导师测试负责人复核 |
| 已批 PDF、换源和撤权 | 给第三节 `prompt-basics.original` 的专用 PDF 审批。用学员阅读响应里的下载绑定调用 `/api/learner/assets/$assetId/download`，保存 GET 200、HEAD 200 和 Range 206 及字节比对。游客 401，另一账号 403。换源后旧审批 403，审核替换 PDF 并复核可读，再撤销当前审批，旧链接 403。归档原件恢复、有效审批数和残留对象检查。 | 内容／安全审核人签许可，Learn QA 和存储负责人执行及清理 |

`stageAuthorization.course` 使用 `profile: "prompt-basics-markdown-pdf"`，登记脱敏 `learner`、`unpaid`、`mentor` 和 `pdf: {sha256, bytes}`。四条课节响应分别存入 `guest/privateGuest/unpaid/entitled`，每条带 `lessonId/account/status/requestId/data`，游客账号为 `null`。批准原件有效时采集获权学员响应，保留 PDF 的绑定、GET 摘要及字节数、HEAD 长度和 Range 与 GET 块一致的结果。原件变更只用批准的测试对象及窗口。课程组同时用于 I02-01 和 P02。[字段及样例](../../../apps/learn/tests/online-stage-policy.test.ts) · [复用的真实原件探针](../../../apps/learn/tests/integration/probes.ts)

## 演练、生产执行与归档

仓库已登记六单元运行和健康入口。已知 GitHub Actions、固定云助手命令、私有 OSS 前缀和 `smoke.sh` 绑定开发 ECS，Flow 契约为禁用状态。实际生产变更单系统、目标和执行命令仍为 **UNKNOWN**。交付负责人和平台运维须登记实际执行入口、备份及回退命令、生产六单元与 Auth 映射、观察点、受控探测身份和归档目录。发布负责人指定各环节实名操作人和复核人。[开发 ECS 入口](../../../apps/learn/deploy/github-ecs.md) · [Flow 契约](../../../apps/learn/deploy/flow-contract.json) · [运行单元](../../../apps/learn/deploy/units.json)

| 入口 | 可执行的检查与关口 | 责任人 |
| --- | --- | --- |
| P02 隔离演练 | 用已登记的交付路径和同一份手册演练下表步骤。还原兼容制品，回读现有 schema／权限／内容、旧 Worker 围栏，再跑同一组冒烟。须先通过新候选的 G-I 和 P01。通过后签 G-P，签名回执绑定 P02、手册摘要和实际六单元制品。 | 交付工程、Learn／Tool QA、DBA 和 SRE；发布负责人签收 |
| 生产交付预检 | 用受信登记生成生产 `manifest/context`，运行 `node scripts/delivery-cli.mjs validate "$L2_DELIVERY_INPUT" "$L2_EVIDENCE_ROOT"`。核对生产基线、私仓及可兼容版本。部署清单的 `runbookDigest` 和 `context.rehearsal` 指向已批准的演练手册及 I/P 环境、配置摘要。 | 交付工程和生产运维准备，发布负责人复核 |
| 生产准入和执行 | 用下列 `--validate-only` 入口核对准入。同 SHA G-F、G-I、G-P、受审生产工单和窗口齐全后，由目标运维在变更单内执行批准命令。任一步失败或结果未知时停止开放，保留原始回执，核明实际状态后按批准的兼容回退并重做冒烟。 | 发布负责人作 GO 决策，生产运维执行，DBA／存储负责迁移和恢复 |
| 冒烟、推广和归档 | 受限启动后采集十项冒烟并由 QA 复核，批准开放后依次启用工作坊、资料问答、已批准的课程／原件与受众。随后用下列正式入口复核归档文件。 | Learn／Tool QA、身份／存储负责人验证；内容／工具运营操作开关；SRE 接班 |

从 `apps/learn` 的干净同候选检出执行。准入模式只在批准窗口内使用，正式模式可复核窗口内采集并归档的历史证据。

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs P --task L2-P02 --admission "$P02_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs P --task L2-P02 --admission "$P02_ADMISSION"
LEARN_ADAPTER_MODE=real node scripts/verify.mjs RELEASE --phase L2 --admission "$L2_RELEASE_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs RELEASE --phase L2 --admission "$L2_RELEASE_ADMISSION"
```

| 步骤 ID | 操作和原始证据 |
| --- | --- |
| `backup-drain` | 确认恢复点和备份 ID，停止旧作业领用，核对在途终态与旧租约为 0。 |
| `forward-sql` | DBA 用独立迁移身份处理批准的前向 SQL 子集。已应用时保存基线回读与批准的空执行计划。留 SQL 计划、schema／ACL 前后摘要和执行回执。 |
| `restricted-start` | 按手册依赖顺序启动受限制品，回读六单元 digest、Auth 版本、生产配置摘要和健康。只允许获准探测身份完成私有测试。 |
| `smoke` | 逐项采集下列十组证据。实际执行的所有必需项通过后才继续。 |
| `open-workshop` → `open-document-qa` | 分别留开关、授权受众、时间和开启后的独立回读。P02 只在隔离目标用获准试用范围演练。 |
| `content-and-handoff` | 按已批准清单登记实际开放内容、版本、原件、受众和有效期，留最终发布摘要、监控引用、当班／替补和回退责任人。 |

十组冒烟包括 HTTPS/SSO 与注销（`https-sso-logout`）、批准课程各角色（`course-roles`）、私有原件（`private-original`）、本人导出（`personal-export`）、Worker 与转换器（`workers-converter`）、工作坊（`prompt-workshop`）、资料问答（`document-qa`）、退役入口（`retired-paths`）、ADP 服务端封闭（`adp-closed`）及收款和模拟 API（`payments-closed`）。生产课程与原件使用正式批准的探测内容和受众。核对两个真实渠道均关闭、支付确认模拟 API 禁用、未购仍未取得权益。分别留两个独立成功的工具 run ID。每项写 `result: "PASS"`、脱敏原始文件引用 `source`。具体正反例和操作责任见[发布单](../../execution/learn/L2-RELEASE/attempt-01/production-release-order.md)。

P02 和 RELEASE 的授权附件都保存已评审 `runbook` 的文件引用、`sqlPlanDigest`、`contentDigest`、制品组合 `artifactDigest` 和六单元 `runningDigests`。生产另填 `changeId`、单独批准的目标和配置。G-I、G-P 保留同一 I/P 环境及配置摘要，G-P 记录 `runbookDigest` 和六单元 digest。各报告的 `source`、各步骤及冒烟项的 `source` 均引用该受控目录内的脱敏文件与 SHA-256。步骤保留 `id/result/operator/at/source`，P02 另记 `smokeAfterRollback`。归档目录留准入、前置、手册、原始脱敏观测与 runner 输出的 `receipt.json`、`vitest.json` 和执行日志。保留失败及未知观察，回执提交生产工单复核。签发最终 `L2-RELEASE DONE` 时带 `sha`、实际 `releaseDigest`、正式验收回执的引用与摘要、实际开放记录及值守签收。[校验器](../../../apps/learn/scripts/release-evidence.mjs) · [受控样例](../../../apps/learn/tests/online-stage-policy.test.ts)

## 新候选签收

仓库维护者先固定含本修复的新 SHA，在干净检出运行 `L2-F08` 和 `review-first-batch.mjs`，按同 SHA 归档受控 F 证据及拟部署制品。平台和 QA 从获准目标补同 SHA I01、原生 I02-01 课程证据、I02-02 工具质量和 I02-03 恢复／兼容切换的适用证据，由验收负责人签 G-I。原 I02-03 的兼容 Worker 启动摘要失败仍待独立验收和新窗口，须保留失败回执。P01、P02 依次完成后签 G-P。旧 SHA 的通过记录供范围复核。

真实 I、P 和生产操作在新候选与授权签收前均为 **NOT_RUN**。当前项目仅有角色分工，实际发布人员、生产目标和工单由各负责人登记。
