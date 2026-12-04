# L2-I02-01 Markdown 与 PDF 真实联调

候选 `147c6756ce52d46f196f0fa7d725b0968405debc`，开发 ECS `i-uf6i1vsrq19akrpa10el`，数据库 `zhiqiranxyztest`。同目标、同 SHA 及三个摘要由 [L2-I01 / DONE](../../L2-I01/attempt-15/predecessor.json) 绑定。验收执行人为 Codex。

| 验收项 | 实际结果 |
| --- | --- |
| 入口和身份 | 第一节 Markdown 游客试读通过。第二节未购状态锁定。第三节的两名指定账号可进入，游客和其他账号为 404。 |
| 学习闭环 | 新会话续学、提交、指定导师反馈、到期调度、独立复测全部通过。本人 ZIP 导出 200，跨账号读取 403。 |
| PDF 审核和换源 | 原件和新版本均完成逐页审核，GET/HEAD/Range 分别为 200/200/206。换源后旧审批失效，403/403/403。 |
| 撤权和收尾 | 新版撤权后 403/403/403，恢复原件后旧审批仍拒绝，有效审批 0。临时审核材料清理，探测会话注销完成。真实收款、模拟支付及 ADP 入口拒绝。 |
| 暂缓范围 | 用户批准跳过第二节获权视频和字幕取流。视频与 DOCX 为 `NOT_RUN`。`147c675` 的原生整组仍含视频断言，整组记 `NOT_RUN`。本轮批准范围实测 **10/10**，记为 `PASS_SCOPED`。 |

从干净候选的 `apps/learn` 运行原生准入校验，随后按批准范围执行目标观察。

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-01 --admission "$I0201_ADMISSION" --validate-only
```

首次原件数据库回读超时，续跑保持已完成课程结果。旧审核记录指纹断言失败，归档后以当前指纹重新审核。原始记录在工作区 `.artifacts/i02-01-candidate-20261129/main-147c675/`，文件与 SHA-256 见 [范围回执](./receipt.json)。
