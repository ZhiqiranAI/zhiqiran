# D16 第一在课班旧原件撤权

候选 `9e2ba9628bdeb63bf1bfb9e8f9c20a050a71f16c`，沿用已签认的 D16 岩汀谷基线与同 SHA F Gate。北京时间 2026-11-14 10:50:34 开窗，11:20:34 停止业务，11:55:34 清理截止。上海非生产 RDS 使用专用临时库及两个登录，私有 OSS 限十个学员原件键。候选下载路由使用回环 HTTPS 测试会话及真实 RDS／OSS 适配器。[准入与时窗](./admission-check.json) · [对象和权限范围](./resource-scope.json) · [同 SHA F Gate](../attempt-08/f-gate.json)

| 断言 | 结果 |
| --- | --- |
| 撤权前对照 | 第一在课班 M01–M10 十个 GET 入口均返回 200。首次遇到瞬时超时的只读请求在同一窗口按相同参数重试。 |
| 撤权事务 | 10:58:13 提交，仅将该学员在第一在课班的选课置为停用，影响一条记录。 |
| 撤权后原入口 | 同一学员会话对相同十个 URL 请求，逐件核对 assetId、bindingId、班级、选课和课次参数前后一致。十次均返回 403 和 `ACCESS_DENIED`，最迟 10:59:58 取证。 |
| 最终读回 | 清理前 RDS 保有十个 `ready` 的原件对象登记，实测库仅有一个班级，ZIP 作业及转换租约均为零。 |

逐件参数、前后状态、撤权时间与证据摘要已归档。[逐件回执](./receipt.json) · [原始事件](./live/events.jsonl) · [执行器回执](./live/runner-receipt.json)

本次清理于 11:00:22 完成。十个 OSS 原件校验归属后删除，逐键读回不存在。临时 RDS 数据库及两个登录、三个 RAM 角色和四项策略、签发绑定、本地回环及凭据清理通过，三组 STS 清理后均返回 403。[OSS 清理](./oss-cleanup-1.json) · [RDS／RAM 读回](./operations.jsonl) · [STS 拒绝](./retired-oss.json) · [本机清理](./local-cleanup.json)

首次窗口的执行器在发出业务请求前因身份数量校验中止，结果 `NOT_RUN`，资源清理通过。修正执行器后重新登记时窗，应用和材料 SHA 保持原值。其余两班、ZIP 和 A 批沿用历史回执。ECS、在线转换和 D1-0 继续后置，L1-G-I 保持 `NOT_RUN`。[首次回执](../attempt-09/report.md) · [D16 验收汇总](../d16-acceptance-and-gate-inputs.md)
