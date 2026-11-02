# L2-F04-01 资料问答入口与资料验收

L2-F04-01 为 DONE / PASS_F_CONTROLLED。F04 包为 IN_PROGRESS，下一项 L2-F04-02（F）。冻结源码 2f3827b5f878581b0be6fd2c91f3d2e0b0ef7593，verificationId 63c8c920-56d0-4c11-a7f6-49ed77b01772。tool 229 项、learn 625 项测试通过，八项任务具名断言通过。九条命令覆盖两个应用的类型检查、全量测试、Web 与 Worker 构建、tool 公共 HTTP、跨应用 Chromium 和交付静态检查。 [正式回执](./receipt.json) · [具名断言](./assertions.json) · [变更清单](./changed-files.json)

独立入口复用 F09 权益、运行、SSE、取消与幂等。历史及详情按账号与工具归属读取。实际浏览器创建资料问答运行并验证另一账号及跨工具 ID 拒绝。当前队列为受控 intake，F04-02 实现正式模型适配器和输出协议。

SQL006 新增私有附件、正文对象与运行来源。上传限 UTF-8 TXT/Markdown，保留原字节。下载复验摘要与长度并强制附件。提交校验最多 3 份、单份 5 MiB、合计 12 MiB 和保守上下文预算。删除要求当前修订，事务内清除正文并撤回依赖运行权限。数据库重开观测到正文对象及派发表为空，依赖运行写入 AUTHORIZATION_REVOKED。 [持久账本](./ledger.json) · [SQL006](./forward-006.sql)

获准 learn 课程块生成规范化入口。两个本机应用实测完成课程跳转、tool 登录回跳和签名来源核验。learn 根据当前账号及课程授权读取来源，仅返回摘要和长度。tool 保存来源标识及这些元数据。发布清单由显式配置管理，F 之外的真实配置及密钥由部署方提供。 [跨应用浏览器](./document-qa-browser.json) · [操作与边界](../../../../../apps/tool/docs/document-qa-intake.md)

```sh
TOOL_ADAPTER_MODE=fixture node zhiqiranxyz/apps/tool/scripts/verify.mjs F --task L2-F04-01
python3 zhiqiranxyz/docs/execution/tool/L2-F04-01/attempt-01/check-evidence.py
```

首轮来源绑定把 core 本地生成声明误计为源码，调整清单后重跑。随后 F10-01 历史兼容用例因对比当前 learn 包字节失败，改从原验收提交读取历史字节，并继续检查当前 Node 声明。另一轮的 learn 测试全部通过，报告校验因旧参数化用例重名拒绝。最终使用文件和用例序号核对全量报告，任务具名断言仍要求唯一。公共 HTTP 另发现提示词详情的 SSR 归属缺口和过期页面文案断言。补入服务端检查，按现行历史链接验证样本和注销清屏，公共回归复测通过。失败及后续复测均归档。 [原始日志](./raw-logs.tar.gz)

真实模型、实际 tokenizer 上限、模型执行时的课程来源再核验、引用质量、真实 PG/SSO/对象服务、多实例、干净安装、备份保留及性能均待后续。L1-G-F 的 PASS/READY 绑定 039cd733 原候选。L2-G-F、其余 Gate 和发布均为 NOT_RUN。本轮运行使用本机 fixture，外部浏览器请求、真实模型和云调用均为零。 [Gate](./gates.json) · [移交](./handoff.json)
