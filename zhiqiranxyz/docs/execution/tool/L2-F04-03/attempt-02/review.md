# 资料问答引用撤权与 Worker 重启复验

本轮沿 F04 的本人资料与 Learn 课节桥接验证。依赖对照 F11 的私有资产、版本和共享运行边界，以及 F02 的本人授权和课节访问。课程来源使用现有合成 `study.text.body`，学员以 `study-u1` 进入，Learn 服务端核对当前本人及授权、许可清单和正文摘要，Tool 保留引用位置。正式材料及发布另循获准流程。[F04 原回执](../attempt-01/receipt.json) · [F11 回执](../../L2-F11-03/attempt-02/receipt.json) · [F02 回执](../../../learn/L2-F02-03/attempt-01/full-f02/receipt.json) · [Learn 来源入口](../../../../../apps/learn/src/server/document-qa-source.server.ts)

## 复现与修复

使用原 Web 构建和新增的浏览器断言执行 `node scripts/run.mjs test:document-qa-execution`。学员在运行详情展开引用后，撤销隔离库样例课的授权。该引用接口立即返回 403 且响应没有原文，留在同一页的浏览器在 12 秒后仍显示原文，复现命令退出 1。

展开引用后每 5 秒用当前权限重新读取。接口拒绝或请求失败即清除引用正文。失焦、离开详情或重新点击时取消旧检查和定时器。复核复用只读引用接口，因此不派发模型。浏览器通过现有课程阅读入口、签名桥接和测试账号完成撤权回归。[引用展示](../../../../../apps/tool/src/run-panel.tsx#L15) · [跨应用浏览器脚本](../../../../../apps/tool/scripts/document-qa-browser.mjs)

另一个账号读取本人附件、运行详情和两个运行的引用均应返回 404。独立用户删除私有附件后，本人再读引用应返回 404。重启验证在两次成功运行后关闭原 Worker，使用另一个进程打开同一个磁盘夹具库并轮询，逐条比对结果和摘要、派发次数、费用预留、席位和扣费账本。未知响应走既有 F0402 案例，重建持久层及 Worker 实例后保持 `uncertain`，不产出结果、不追加派发、保留费用预留。[Worker 夹具](../../../../../apps/tool/scripts/document-qa-worker-fixture.mjs) · [未知响应回归](../../../../../apps/tool/tests/document-qa.test.ts#L534)

## 复跑

在 `apps/tool` 使用 Node v24.22.1 运行。

```sh
node scripts/verify.mjs F --task L2-F04
```

2026-11-24 实测 `PASS_F_CONTROLLED`，Tool 267/267（19 文件），Learn 632/632（76 文件），10 个子命令均退出 0。回执绑定源码 `c43ed29f996c2b09449185e48c89bc9cfe3fa453`，验证 ID `3ac1ff0c-63a8-4545-a587-dbdadba0b121`。原始测试报告和同轮各项产物仍在 `apps/tool/.artifacts/verify/2026-11-24T12-26-20.897Z-3ac1ff0c-63a8-4545-a587-dbdadba0b121/`。[整包回执](./receipt.json)

| 场景 | 实测结果 |
| --- | --- |
| 本人私有资料 | Chromium 原字节上传、下载及本人问答通过。另一账号读取附件、运行和引用均为 404。删除附件后本人引用为 404，库中正文已回收。 |
| 已获准课节 | 学员从 Learn 阅读入口回跳 Tool 并成功询问，浏览器核对了课程摘录。另一账号引用为 404。撤销学员授权后，本人引用为 403，原页面自动清除摘录。 |
| 独立 Worker 重启 | 原进程退出后，新进程从同一磁盘库读取两条 `succeeded`。三次轮询均为 `IDLE`。每条的结果摘要、一次派发、一次成功计数及 7 微单位合成费用一致，费用预留和占用席位均为 0。 |
| 未知响应 | 既有 F0402 用例重建 Worker 与持久端口，确认一次派发、状态 `uncertain`、无结果、无已确认费用、保留 10 微单位合成预留和一个席位，成功计数未扣。 |
| 固定题集 | 20/20 通过，10 条可回答、4 条资料不足、3 条冲突、3 条拒绝。入队后撤权的 QA-20 验证零派发。 |

[浏览器与账本回执](./document-qa-execution.json) · [固定题集回执](./document-qa-quality.json)

现有发布顺序断言 `L20801-TOOL-ORDER` 通过。资料问答须等提示词工作坊先发布并启用。两次 SSE 请求均为回环替身，真实云和模型调用为 0。真实模型质量、原生 PostgreSQL 和真实 SSO、新源码的 L2-G-F、I、P 与正式发布均为 `NOT_RUN`。[发布顺序实现](../../../../../apps/tool/src/server/management.server.ts#L110) · [发布顺序断言](../../../../../apps/tool/tests/control.test.ts#L778)
