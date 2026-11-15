# D16 原件补证

候选 `c9ea5a6`，沿用 Howell 已签认的岩汀谷材料。上海非生产 RDS／OSS 三轮只读预检通过。原件验证使用独立临时库、11 个精确 OSS 键和单独时窗，未登记 ZIP 输出键。[预检](./preflight.json) · [同 SHA F Gate](./f-gate.json) · [准入与时窗](./admission-check.json) · [资源](./resource-scope.json)

| 班级 | 本轮新增哈希 | 教师隔离 | 撤权 |
| --- | --- | --- | --- |
| 第二在课班 | M06–M10 均匹配，M01–M05 沿用 attempt-05 | 目录无教师件，学员与教师两种下载授权均拒绝 | 原件 10/10 拒绝 |
| 结课班 | M01–M10 均匹配 | 目录无教师件，学员与教师两种下载授权均拒绝 | 原件 10/10 拒绝 |

首次路由读取停滞后，保留同一已发布临时课程，重绑外部执行器摘要，直接调用候选下载授权和响应服务。撤权复用撤权前相同的资产、绑定和课次参数，记录服务端 `ACCESS_DENIED`。候选应用代码保持原 SHA。[首次事件](./run-1/events.jsonl) · [续验事件](./live/events.jsonl) · [逐班回执](./receipt.json)

原件切片清理通过。11 个 OSS 键、独立临时库、三个登录、临时 RAM 角色和策略均已清理，本机回环服务及临时凭据已移除。[OSS 回查](./oss-cleanup-1.json) · [资源操作](./operations.jsonl) · [本地清理](./local-cleanup.json)

第一在课班原件证据沿用 attempt-04，既有回执保留。A 批未重跑，ECS、在线转换及 D1-0 继续后置，L1-G-I 为 `NOT_RUN`。[attempt-04](../attempt-04/report.md) · [attempt-05](../attempt-05/report.md)
