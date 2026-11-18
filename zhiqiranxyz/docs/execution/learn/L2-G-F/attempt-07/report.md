# L2-G-F 复审与 L2-I01 开发验证

2026-11-17（北京时间），对 `50feee5209cbcafa3badd68f04149a87de1eb1b2` 的同 SHA 本地 L2-G-F 复审为 **PASS / READY（仅 F）**，无新增阻断。复审由 Codex 完成，独立人工签认仍为 `NOT_RUN`。 [Gate 回执](./gate.json) · [复审范围](./review-scope.json)

## 受影响 F 检查与冻结

从干净检出执行 `LEARN_ADAPTER_MODE=fixture TOOL_ADAPTER_MODE=fixture node scripts/verify.mjs F --task L2-F08`。20 条子命令全部通过。Learn 606、Tool 267、www 21、API 21、共享包 8，共 **923 项通过**。类型检查、构建、本机 HTTP/浏览器及本地 Worker 均在 F 回执中。部署配置只做静态验证。

复核冻结候选和 F 回执的 SHA、verificationId、候选和 runner 输入、测试映射、补充回执及 295 个构建文件摘要。与 `5217cf0` 比较新增两项 Learn 断言，原通过断言全部保留。候选仅改 Learn runner、授权校验、回归和说明，独立 Tool F09 未重跑。 [F 证据核对](./f-evidence-check.json) · [冻结候选](../../../../../apps/learn/.artifacts/verify/L2-F08/2026-11-17T08-19-37.363Z-f0be7cd4-9a08-408c-914a-d8a1172d23f8/candidate.json) · [F 回执](../../../../../apps/learn/.artifacts/verify/L2-F08/2026-11-17T08-19-37.363Z-f0be7cd4-9a08-408c-914a-d8a1172d23f8/receipt.json)

## 本地操作授权下的 L2-I01

同一干净检出使用本次 Gate 和本会话用户批准的一次性本地操作授权，执行 `node scripts/verify.mjs I --task L2-I01 --development --admission <本轮准入文件>`。结果为 **`PASS_I01_DEVELOPMENT_LOCAL`**，Learn 5、Tool 4 共 **9 项通过**。

- 线上原件使用注入预览和本地对象传输验证审批、撤销、换源、失权、匿名和跨账号拒绝，以及 `GET`、`HEAD`、`Range` 的实际响应与字节。
- Learn 和 Tool 验证中央会话、注销及旧会话拒绝。Worker 验证租约、撤权重查、停取新任务和禁止供应商调用。

[本地授权](./development/target.json) · [准入文件](./development/admission.json) · [开发验证回执](./development/receipt.json) · [运行日志](./development/run.log)

## 未执行项

RDS 专项及真实 I01 均为 `NOT_RUN`。本轮使用内嵌数据库和受控传输，未执行真实 TLS、RDS 白名单/ACL 检查、原生迁移/恢复、真实 SSO、OSS、目标 Worker 或供应商调用。未连接云、推送或部署。
