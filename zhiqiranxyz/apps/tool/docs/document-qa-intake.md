# 资料问答实验台的资料与运行入口

资料问答使用 tool 发布清单中的 `document-qa` 标识。入口为 `/document-qa`，本人历史和详情在 `/document-qa/runs` 与 `/document-qa/runs/$runId`。复用公共账号、工具权益、运行、SSE、取消、幂等和并发限制。独立入口可直接使用，无需课程、班级或个人目标。历史路由和接口同时校验账号与工具。

受控 intake 配置只用于入队及状态查询。启用冻结的执行配置后，独立 Worker 支持引用、资料不足和冲突输出。 [资料问答 Worker 与引用](./document-qa-execution.md)

## 私有资料

SQL006 在迁移角色下显式执行。上传接收原始 UTF-8 TXT 或 Markdown 字节，解析过程拒绝无效编码、二进制控制字符和超量输入。私有正文由 `tool_storage_objects` 保管，`tool_assets` 与现有生命周期索引绑定本人和工具。下载复验摘要与长度，并以强制附件、no-store、nosniff 和 CSP sandbox 返回。删除须同源 CSRF 和当前修订。事务内回收正文、留下最小墓碑并使依赖运行失去当前访问权限。原子存储使用数据库的有限文本对象，独立对象服务及备份物理保留期留待真实环境复核。

提交接受粘贴文本、本人私有资料和获准课程文本。最多 3 份，每份 5 MiB，合计 12 MiB。还以 UTF-8 字节计入 32,768 的保守上下文预算，预留 4,096 输出和 2,048 组装空间。超限拒绝。执行 Worker 按冻结模型配置复核实际序列化消息大小。只处理文本，URL 抓取、PDF 和代码执行不属于该入口。

## 课程实践

learn 依据当前课程阅读权限和显式发布清单生成链接。链接包含课程、正文块、本人授权上下文和适用课次标识。tool 依据当前认证账号签名请求固定 learn 源。learn 同一事务检查当前账号、课程权益、正文、当前前置和适用班级课次，再返回长度和 SHA-256。tool 存储来源标识、摘要及长度。正文仍由 learn 保管。

真实配置由独立部署流程提供 `LEARN_DOCUMENT_QA_SOURCES`（JSON 形式的课程与正文块清单）、`LEARN_DOCUMENT_QA_TOOL_ORIGIN`、`TOOL_DOCUMENT_QA_LEARN_ORIGIN` 及双端短期请求签名所用的 `DOCUMENT_QA_BRIDGE_SECRET`。两端明确配置 HTTPS 源。签名覆盖固定方法和路径、来源、账号、时间戳。本机 fixture 使用两个固定回环源及合成身份，真实模式拒绝 fixture 签名键。当前工具清单与适配配置由显式数据库发布控制。启动器没有开发 Skill 扫描或生产自动迁移。

本机证据由 tool 的 `verify.mjs F --task L2-F04-01` 生成，涵盖 tool、learn 受影响测试、双端本机构建及跨应用 Chromium 链路。
