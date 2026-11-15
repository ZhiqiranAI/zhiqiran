# L1-I02-02 RV07 修复候选的 A 批重跑审批

候选为 `d3737f0f55512a24cba353ba87eda452f02c31a3`，计划 SHA-256 为 `40eec246cb889f36c46a98ce81c1aa17f538fa3080204d8009f356521eb1d191`。此次申请范围为 A，本次已获批并归档，正式结果为 `FAIL_I`，B、C 待单独批准。[同 SHA F Gate](../../execution/learn/L1-I02-02/attempt-05/f-gate.json) · A 批精确范围与摘要（归档 `./rv07-a-retry-index.json`） · [上一轮真实失败与清理回执](../../execution/learn/L1-I02-02/attempt-04/report.md)

A 批继续使用原非生产 RDS 与上海私有 OSS 桶。RDS 临时库为 `learn_i0202_a`，临时登录为 `learn_i0202_a_owner`、`learn_i0202_a_web`、`learn_i0202_a_conversion`、`learn_i0202_a_worker`。A 批控制 SQL 和初始化 SQL 的文件摘要保持一致，含两份内联 SQL 源文件的合并摘要为 `8e30863934111047c8861742a7a88f8bcaaa2ec0610a26b02393769cda74c887`。RAM 策略模板仍按原范围给四套短时 STS 授权，A 批模板摘要为 `e7b54409b92e4b7499ea406cb0bfa79201873393f384c7ea87d546d18c86a13a`，渲染后的截止时间以实际批准时窗为准。A 批精确范围与摘要（归档 `./rv07-a-retry-index.json`）

OSS 只涉及前缀 `learn/i02/l1-i02-02-01/a/` 下的六个固定键。五个输入为 `preview-a.pdf`、`preview-b.pdf`、`preview.docx`、`preview-encrypted.pdf`、`preview-invalid.pdf`，输出为 `learner.zip`。上传前确认版本控制关闭且六键均为签名 404。输入以私有、禁止覆盖方式上传，逐件回读字节和 SHA-256，启动 runner 前输出键仍须为 404。样例与摘要（归档 `./rv07-a-retry-index.json`）

| 北京时间窗口 | 操作与退出条件 |
| --- | --- |
| T0 至 T+40 分钟 | T0 为批准指定起点。先重新做 RDS、OSS 和签发身份的只读预检。通过后按原范围建立临时资源，RDS 初始化客户端最多 7 分钟。核对空库、输入和准入回执后启动 A 批 runner。runner 最多 30 分钟，最迟于 T+40 停止。 |
| runner 结束后至 T+60 分钟 | 至少保留最后 20 分钟清理及独立复核。按摘要和运行台账清理本批对象、临时库、登录及 RAM 授权，逐键签名确认缺失，另开 RDS 只读会话复核八个原角色与双向 CONNECT 隔离，验证旧 STS 被拒并移除本机临时凭据。 |

正式断言为 PRE、RV01、RV02、RV07。RV07 的首份有效 PDF 和 DOCX 必须生成 PNG，并完成相应访问控制检查。超页、加密和无效样例继续返回受控失败。归档已生成的 `preview-diagnostics.jsonl`、逐项测试报告及清理回执。若 runner 在诊断文件生成前结束，记录实际停止点。诊断记录仅含时间、阶段、预定义错误代码、允许的 SQLSTATE 和失败状态更新结果。本机复现和回归证据（归档 `../../execution/learn/L1-I02-02/attempt-05/evidence/local-verification.json`）

[本次真实执行与清理回执](../../execution/learn/L1-I02-02/attempt-06/report.md)
