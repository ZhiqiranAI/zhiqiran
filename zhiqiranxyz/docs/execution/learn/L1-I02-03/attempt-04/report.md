# L1-I02-03 D16 岩汀谷预制件交付验证

候选 `c9ea5a6eda888821c0d81233e736142817e97f4d`，基线 `D16-C01-Yanting-Prebuilt-v1`。L1-I02-03 保持 `IN_PROGRESS`，L1-G-I 保持 `NOT_RUN`。

## 正式结果

本轮为 `FAIL_D16_ZIP`。十一件材料的独立审批与发布均通过。第一个在课班通过十件原件的 SHA-256 校验及教师专用件下载和打包拒绝，教师账号成功下载题证表。首个在课班的 ZIP 构建出现 OSS PUT 超时且 RDS 未登记输出。其余两个班的完整原件下载、教师隔离、ZIP 与全部班级撤权未取得通过证据。续验完成 RDS TLS 预检后遇到连接超时，在窗口内停止。[正式回执](./receipt.json) · [ZIP 读回](./zip-run/readback.json) · [续验事件](./live/events.jsonl)

清理通过。14 个 OSS 键均读回不存在，临时 RDS 库、三个登录和残留会话归零。四个临时 RAM 角色、五项策略及签发绑定清理完毕，四套旧 STS 的只读探测均返回 403。本地回环会话和凭据目录已移除。[OSS 回查](./oss-cleanup-final-readback.json) · [资源操作](./operations.jsonl) · [旧 STS 拒绝](./retired-oss.json) · [本地清理](./local-cleanup.json)

## 执行依据

Anray 授权两个在课班和一个结课班使用 2 PDF、2 DOCX、6 TXT，教师题证表限教师。十一件成品和规范源摘要已与 Q01–Q10 对照基线及审批目标绑定。Howell 的线下签认由 Anray 转达，归档的是转达原文。Codex 按执行授权完成 D16 同 SHA F Gate 技术签发和时窗登记。2026-11-13 16:15:19 至 16:51:19 可执行业务，17:14:19 为清理截止，均为北京时间。[材料基线](../attempt-03/baseline/manifest.json) · [授权](../../../../admission/l1-i02-03/d16/owner-authorization.json) · [签认转达](../../../../admission/l1-i02-03/d16/howell-signoff-relay.json) · [F Gate](./f-gate.json) · [准入](./admission-check.json)

本轮使用上海非生产 RDS 的独立临时库、三条专用登录、私有 OSS 的 14 个精确键和四套短期对象身份。测试账号通过独立回环 HTTPS 会话服务验证；交付走候选发布、下载和 ZIP Worker 的服务端路径。资源及分权见[资源登记](./resource-scope.json)和[RAM 策略](./policy.json)。

## 执行器纠正与原始回执

- 首轮完成 RDS TLS 预检和第一件 PDF 的对象写入，因执行器对上传回执做整对象比较而中止。实际 OSS 回执包含对象元数据。修正后仍比较大小及 SHA-256。对象经原哈希回查并删除，14 个键均确认不存在。[首轮事件](./first-run/events.jsonl) · [首轮清理](./first-run/oss-cleanup.json) · [本地回归](./local-retry-regression.json)
- 第二轮导入十一件后，发布服务拒绝执行器传入的带偏移 ISO 时间。执行器改为将同一时点转成 UTC `Z` 格式。十一件均经哈希回查并删除，14 个键均确认不存在。两次重试沿用同候选、材料、资源和时窗，按执行器新摘要重新绑定准入。[第二轮事件](./second-run/events.jsonl) · [第二轮清理](./second-run/oss-cleanup.json) · [本地回归](./local-offset-regression.json) · [执行摘要重绑](../../../../admission/l1-i02-03/d16/howell-signoff-execution-second-run.json)
- 第三轮逐件落库独立审批，发布课程并开放三班课次。第一个在课班下载十件后，ZIP Worker 首次 OSS PUT 出现 30 秒响应超时。RDS 只读回查显示代次为 1，租约已过期，未登记 ZIP 输出。保留失败，并用已发布课程续验原件和撤权。[审批与 ZIP 事件](./zip-run/events.jsonl) · [只读回查](./zip-run/readback.json) · [续验登记](../../../../admission/l1-i02-03/d16/howell-signoff-execution-zip-run.json)

## 既有回执和后续验收

原三样章、数据生命周期和原生备份恢复仍引用各自回执。D16 非生产授权仅适用于本轮替代基线。首批实际分发清单及授权、目标持久卷与首次部署验收仍按原计划核对。[前轮 Gate 输入](../attempt-02/gate-delta.md)

D16 的剩余覆盖为三班完整下载和教师隔离、三份真实 ZIP、撤权后的原件与 ZIP 拒绝。先在同候选上定位 ZIP Worker 租约内的流式上传与 RDS／OSS 延迟，再按独立时窗复核这些断言。

RV04、RV07、N-B、N-C 和 RV06 继续使用各自原回执。A 批未重跑。ECS、在线转换和 D1-0 继续后置。[RV04 与 RV07](../../../../admission/l1-i02-02/document-boundaries/README.md) · [N-B](../../L1-I02-02/attempt-15/report.md) · [N-C](../../L1-I02-02/attempt-14/report.md) · [RV06](../../L1-I02-02/attempt-18/report.md)
