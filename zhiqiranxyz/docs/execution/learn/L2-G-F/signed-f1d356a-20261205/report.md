# L2-G-F 功能复验

2026-12-05（北京时间）。新候选 `f1d356a84dc847dd60aaf1f2ea93fc7e0cbde18d` 的 **L2-G-F PASS**。从干净同 SHA 检出运行 Learn 与 Tool 夹具模式，原生 F08 及其原件复核均退出 0。实际通过 941/941 项断言、24/24 条命令。部署检查为 `PASS_STATIC_ONLY`，实际供应商派发和真实云调用均为 0。[Gate 回执](gate.json) · [原生回执](native-receipt.json) · [复核](native-review.json)

| 断言来源 | 通过及分母 |
| --- | --- |
| learn | 621/621 |
| tool | 269/269 |
| www | 22/22 |
| api | 21/21 |
| shared | 8/8 |

工作坊指令、变量集校验、同条件比较、历史持久化和升级回退纳入本轮 Tool 夹具覆盖。原候选的 P02 失败留作历史证据。新候选的真实集成、性能恢复前置、发布演练及 G-P 待取证。[零派发专项](../../L2-P02/prompt-diagnostic-5e90486-20261205/report.md)

```sh
LEARN_ADAPTER_MODE=fixture TOOL_ADAPTER_MODE=fixture node scripts/verify.mjs F --task L2-F08
node scripts/review-first-batch.mjs "$F08_RECEIPT_DIRECTORY"
```
