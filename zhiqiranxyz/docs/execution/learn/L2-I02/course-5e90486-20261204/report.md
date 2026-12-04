# L2-I02-01 课程验收

2026 年 12 月 4 日 21:52:50 至 21:57:02（北京时间）在上海 G 区开发 ECS 和 `zhiqiranxyztest` 完成实际观测。冻结候选 `5e904861de4bd8c4c7a5cb76c0167ad01f16bea8`，沿用 I01 整包 SHA-256 `1f9c5edf7569d0332684a7bb1fb00d05cbafa7bc193ae19acbd245535526544a` 及中央 Auth `0.1.0`。8 个运行实例的镜像 ID 和挂载与 I01 一致，7 个非 Auth 实例的有效配置一致。Auth 本轮轮换测试会话签名密钥，有效配置摘要变动见 `summary.json`。适用 SQL 清单与获准基线相同，新增迁移为 0。阿里云基础服务引用用户人工签收 **PASS**。

从干净候选的 `zhiqiranxyz/apps/learn` 执行 `LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-01 --admission "$I01_ADMISSION"`，退出 **0**，正式 **`PASS_I` 1/1**。分母为冻结套件的 `course` 断言组。运行器封验以下开发目标实跑证据，并绑定同 SHA `G-F` 和 I01 `DONE`。

## 课程、续学与个人数据

| 身份及操作 | 实测 |
| --- | --- |
| 游客读取试读节 `prompt-basics.what-is-a-prompt` | HTML 和 API 均为 200，API 返回指定 Markdown 正文 |
| 游客、已登录无权益测试账号访问 `prompt-basics.rewrite-a-prompt` | 两种身份的 HTML 和 API 均为 404，API 返回 `not_found` |
| 获权学员读取同一私有节并在第二个独立会话续学 | HTML 和 API 均为 200，恢复同一报名记录，进度修订 `8 → 9` |
| 获权学员提交实践，独立导师反馈 | 提交读回为 `submitted`，独立导师反馈为 `mentor_confirmed`，导师私注对学员隐藏，跨账号反馈请求 403 |
| 到期复测 | 实时时钟 21:53:34 到期。到期前 `inactive`，到期时 `due`，独立复测记录为 `recorded` |
| 本人 ZIP 导出、独立导师跨账号请求 | 本人 200，`personal-evidence.zip` 为 1,454 字节，SHA-256 `278bd7db136f578e134c4422158dc6acd0e74682679efe690d65315a8d223c46`。跨账号请求 403 |

第二节保留锁定目录，视频传输未执行。发起发布的账号与审核账号分开。无权益测试账号额外持有本轮限时 PDF 审批权限，学员下载面依然拒绝该账号。

## PDF 换源和撤权

| 阶段 | GET / HEAD / Range | 字节核对 |
| --- | --- | --- |
| 获权学员读取已批原件 | 200 / 200 / 206 | 16,301 字节，SHA-256 `7768077dceff9d2fce7d06139388720894764728082bda296a74a24791e98e02` |
| 换源后沿用旧审批 | 403 / 403 / 403 | 原件有效审批数由 1 变为 0 |
| 获权学员读取重新审批的替换件 | 200 / 200 / 206 | 732 字节，SHA-256 `3db7d84e2868e3b20aa539f1d8d800e7ec041c03a87e8388d1aa542e8463a339` |
| 替换件撤权后 | 403 / 403 / 403 | 下载拒绝 |
| 切回原件后使用旧审批 | 403 / 403 / 403 | 恢复原件摘要，有效审批数为 0 |

两次获准读取的 HEAD 长度均与 GET 一致，Range 前 8 字节与完整正文一致。游客下载为 401，导师和无权益测试账号下载为 403。

## 清理和原始证据

- 恢复原发布指针、草稿和临时权限，读回 17 张受影响表快照一致，报名记录的 `qa_generation` 按既定机制轮换。关闭本轮 21 个测试会话，删除临时凭据。实践、反馈、复测和审批审计记录保留。
- 恢复开发部署基线 `001a9023ed4a5e9ff0bb0c98e7a3d1682f80001a`，8 个实例配置逐一匹配，WWW、Learn、Tool、Auth 四入口均返回 200。模型账本新增正常派发、重试、费用均为 0。
- `course-observed.ndjson` 保存五个实跑阶段的 168 条请求记录，含路径、方法、状态和请求 ID 来源。其中 9 条由目标返回 ID，余下 159 条保留观察器发出的 ID。`request-checkpoints.json` 将关键请求与测试角色、状态和 Range 参数对应，`course.json` 记录实际业务状态，`summary.json` 列出本机原始日志摘要。`native-receipt.json`、`native-vitest.json`、`runner.log`、`runner.exit` 保存正式运行原件，`SHA256SUMS` 可校验归档。
