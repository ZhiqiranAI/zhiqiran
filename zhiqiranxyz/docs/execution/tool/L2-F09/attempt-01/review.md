# 独立 L2-F09 登记差异复核

2026-11-24 在 `apps/tool` 使用 Node v24.22.1 执行下列命令。新回执绑定源码 `0520c27dc35d90ec010f7cfc32daf5baa19c7cb2`，验证 ID 为 `c911ef42-0955-4ef7-9a05-102fe8358add`。[原始回执](./receipt.json)

```sh
node scripts/verify.mjs F --task L2-F09
```

## 历史差异

按历史回执的 SHA-256 核对了原始回执和 Vitest 报告，再将 267 条已通过且不重名的结果与该源码提交的六份登记清单逐项比对。清单共有 246 条，缺登 21 条。[历史失败回执](../../../learn/L2-G-F/attempt-06/standalone-f09-check.json)

| 原任务 | 缺登 | 来源和原因 |
| --- | ---: | --- |
| L2-F04-03 资料问答 | 20 | `document-qa.test.ts` 从版本化数据集执行 QA-01 至 QA-20，覆盖 10 条可回答、4 条证据不足、3 条冲突、3 条拒绝。旧 runner 只在 F04 整包或 F04-03 加载这些名字，执行全套测试的 F09 因此无法登记。 [数据集](../../../../../apps/tool/acceptance/document-qa-cases.v1.json) |
| L2-F08-01 首批发布顺序 | 1 | `control.test.ts` 中的 `L20801-TOOL-ORDER` 检查先发布提示词工作坊才可发布资料问答。Learn 首批验证已登记该断言，Tool 全量清单缺少这项跨任务回归。 [F08-01 回执说明](../../../learn/L2-F08-01/attempt-01/review.md) |

Tool 现在从既有数据集登记 QA-01 至 QA-20，并从独立清单登记 F08-01 的发布顺序。完整报告要求每条登记和每条执行记录都恰好匹配一次，继续拒绝漏项、重复、未登记断言和越范围测试文件。新报告中的历史 21 条各出现且通过一次。[发布顺序登记清单](../../../../../apps/tool/acceptance/f0801-tool-tests.json) · [报告核对逻辑](../../../../../apps/tool/scripts/stage-policy.mjs)

## 新回执

- `PASS_F_CONTROLLED`。Tool **267 项执行、267 项登记、267 项通过**，共 19 个测试文件。F09 自有 80 项，其他任务回归 187 项。WWW 22/22 通过。类型检查、测试、构建、HTTP、WWW、持久恢复、管理端 HTTP 和静态交付检查全部退出 0。
- `sourceBound: true`，生成 `FROZEN_F09_CONTROLLED_CANDIDATE_ONLY`。回执中的 `dirty: true` 源于工作区已有的文档编辑，受测输入逐字节匹配提交。真实云和真实模型调用均为 0。新源码的 L2-G-F、I、P 和发布均为 `NOT_RUN`。
- 本地原始报告与冻结候选位于 `apps/tool/.artifacts/verify/2026-11-24T12-08-27.967Z-c911ef42-0955-4ef7-9a05-102fe8358add/`。已核对 `vitest.json` 和 `f09-candidate.json` 的 SHA-256 与回执一致。
