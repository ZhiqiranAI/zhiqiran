# RV01/RV02 越权页面与历史返回定向回归

基线 `9e2ba96`。新候选 `f43602ac0fb17a06f15a0f32f41e14ba4979bbf1` 位于隔离工作区分支 `codex/learn-rv01-rv02-browser-isolation`。仅调整教师课程和学员课次两个页面的 `ACCESS_DENIED` 响应。授权成功页面保持 200，匿名跳转和其他错误沿用原处理。候选类型检查、构建及本地 Chromium 151 定向回归通过。[候选补丁](./candidate.patch) · [机器回执](./receipt.json) · [回归入口](./rv01-rv02-browser.mjs) · [原回执](../attempt-37/report.md)

| 场景 | 授权访问 | 切换账号后直接访问与历史返回 |
| --- | --- | --- |
| 教师课程页，教师切换为学员 | 200，包含合成教师标记 | 均为 403，带 `Cache-Control: private, no-store`，SSR、路由状态与 DOM 未见受限标记 |
| 学员课次页，学员切换为无该班学员资格的教师 | 200，包含已发放 R01 合成标记 | 均为 403，带 `Cache-Control: private, no-store`，SSR、路由状态与 DOM 未见受限标记 |

## BFCache 实际观测

同一 Chromium 上下文中，从受保护页导航到入口页，在另一个标签页注销并切换身份，再返回原历史条目。两次导航类型均为 `back_forward`，两次 `pageshow.persisted` 均为 false。Chromium CDP 两轮均报告 `BrowsingInstanceNotSwapped` 和 `BackForwardCacheDisabledForDelegate`。实际 BFCache 恢复为 **0/2**，本轮通过证据覆盖重新请求的返回路径。

运行使用回环 HTTP、合成身份、PGlite 及临时本地对象。浏览器和服务已退出，临时数据库、对象与归档目录读回不存在，外部请求和文件审核请求均为 0。真实 HTTPS/SSO 准入仍缺，正式 RV01/RV02 与 `L1-G-I` 保持 `NOT_RUN`。A 批、D16 未重跑，首批未发放，ECS、在线转换和 D1-0 后置。
