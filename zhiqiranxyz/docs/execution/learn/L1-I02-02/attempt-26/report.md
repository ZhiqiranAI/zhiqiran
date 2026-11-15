# RV04 同 SHA 本地 F Gate 与正式 runner 离线登记

2026-11-12（Asia/Shanghai）。对干净候选 `bbb06edef34331b68ecae383e11c42379646760e` 签发 `L1-G-F PASS / LOCAL_ONLY`，范围 `L1-I02-02/RV04/LOCAL_SYNTHETIC_ONLY`。同 SHA 的 `L1-F08` 通过类型检查、383 项 Learn 测试、21 项 WWW 测试、构建和 58 组 HTTP／浏览器检查。对归档冻结包重新执行 `verifyFrozen` 通过。[F Gate](./f-gate-bbb06ed-local.json) · [F runner 回执](./evidence/f-complete/receipt.json) · [冻结包核验](./evidence/f-frozen-check.json)

首轮在外层沙箱中有 8 项原生隔离用例失败，记录到调用 `/bin/ps` 被拒。经批准的同 SHA 复跑保留凭据清空、fixture 网络保护和套件原生隔离，完整通过。另用新合成包重跑 RV04，PRE、RV04 和本地清理通过。将本轮实际签发的 Gate 放入合成材料构成的正式 profile 离线校验包，准入返回 `RV04_F_GATE`。[首轮失败读回](./evidence/f-initial/sandbox-readback.json) · [本地重跑回执](./evidence/rv04-local-replay/receipt.json) · [正式准入拒绝](./evidence/formal-local-gate-denial.json)

正式 runner 离线登记明确 RDS TLS、私有 OSS 短期身份、真实 Web 和 ZIP Worker。教师材料使用单独签准、不同 SHA 的教师专用 PDF 探针，预留一个精确输入键。ZIP 作业仍为三班 A/B 六个。待批原件覆盖 HTTP、ZIP 与私有对象权限。历史预览以已存在且指纹仍有效的页验证关闭策略，检查授权审阅者亦无法取页且转换无派发。正式候选须实现这些关闭边界、受控导入与独立审批，再绑定同 SHA 正式 F Gate 和正式准入。[离线登记](../../../../admission/l1-i02-02/rv04/formal-runner-offline.md)

D02 A/B 继续待签。B 送审字节 SHA-256 为 `e187867995398bc382d87e39b40c295fccab69db6af21eab9f8cd06ced24027c`，与前次归档相符。N-B/N-C 原回执及 RV06 专项原回执的摘要与既有归档相符。正式 RV04 和 L1-G-I 均为 `NOT_RUN`。本轮未连接 RDS/OSS，跳过 ECS、A 批和 D1-0。[归档清单](./receipt.json)
