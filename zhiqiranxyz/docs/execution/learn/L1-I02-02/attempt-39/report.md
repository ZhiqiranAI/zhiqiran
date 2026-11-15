# RV01/RV02 BFCache 实际恢复补测

候选 `f43602ac0fb17a06f15a0f32f41e14ba4979bbf1`，复核本地构建产物与 [attempt-38](../attempt-38/receipt.json) 一致。使用完整 headless Chromium 151.0.7922.34（Playwright `channel: chromium`），以 `pageshow.persisted`、文档实例及 CDP `Page.backForwardCacheNotUsed` 交叉取证。全部连接限本地回环，应用使用合成身份。

| 场景 | 实际测得 | 结果 |
| --- | --- | --- |
| 普通对照页 | `pageshow.persisted=true`，无新 HTTP 响应 | 确认 Chromium 可以恢复 BFCache |
| `private, no-store` 对照页，Cookie 未变 | `pageshow.persisted=true`，无新 HTTP 响应 | 确认该缓存头本身未阻止本次恢复 |
| 同一对照页，另一标签页修改 HttpOnly Cookie | `persisted=false`，CDP 为 `CacheControlNoStoreHTTPOnlyCookieModified` | 确认 Cookie 变更使 Chromium 放弃恢复 |
| 旧教师课程页，教师退出后切换到学员 | `persisted=false`，文档重新创建，CDP 为 `CacheControlNoStoreHTTPOnlyCookieModified` | 恢复页泄漏断言 `NOT_RUN` |
| 旧学员课次页，学员退出后切换到教师 | `persisted=false`，文档重新创建，CDP 为 `CacheControlNoStoreHTTPOnlyCookieModified` | 恢复页泄漏断言 `NOT_RUN` |

两条应用路径实际命中 **0/2**，本轮状态为 `BLOCKED_BFCACHE_NOT_RESTORED`。按退出条件停止，沿用原 403 回执。新 HTTP 状态仅作为历史返回的浏览器观测记录。应用代码及运行产物保持原候选。

浏览器、控制服务和应用服务已退出，临时 PGlite、本地对象及归档目录均已删除。应用浏览器外部请求为 0，文件审核请求为 0。真实 HTTPS/SSO 准入待齐，正式 RV01/RV02、L1-G-I 保持 `NOT_RUN`。A 批和 D16 沿用原回执，首批未发放，ECS、在线转换和 D1-0 后置。

[机器回执](./receipt.json) · [Chromium 对照脚本](./bfcache-control.mjs) · [应用历史返回脚本](./rv01-rv02-bfcache.mjs)

## 本地收口

沿用本轮浏览器回执和 attempt-38 的 403 回执。恢复页泄漏断言保留 `NOT_RUN`，本地浏览器切片收口。另在同 SHA 上执行认证、教学权限和路由缓存的定向 F 用例，26 项通过。正式 F Gate 待按独立切片签发。[定向 F 结果](./f-targeted-tests.json) · [正式准入与时窗缺项](../../../../admission/l1-i02-02/README.md#rv01rv02-本地收口与正式准入)
