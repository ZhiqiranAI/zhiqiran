# RV01/RV02 独立浏览器本地补测

2026-11-14（北京时间），基线 `9e2ba9628bdeb63bf1bfb9e8f9c20a050a71f16c`。Chromium 151 使用回环 HTTP、合成登录、PGlite 和临时本地对象，首批预览关闭。十项断言为 `PASS_LOCAL_BROWSER_ONLY`，正式 RV01/RV02 为 `NOT_RUN`。已保存浏览器入口、SHA-256、运行产物摘要、逐项观测和清理结果。[机器回执](./receipt.json) · [本地入口](./rv01-rv02-browser.mjs)

[attempt-10](../attempt-10/report.md) 已在真实 RDS/OSS 上通过合成会话下的 RV01 受保护 HTTP、角色/跨班和跨站写拒绝，以及 RV02 阶段材料和分支的服务端断言。原 A 批结果为 `FAIL_I`。本轮补真实浏览器的渲染、路由状态、返回历史、同一浏览器身份切换、合成课次上下文与 ZIP。没有找到适用本切片的获准隔离 HTTPS、真实测试 SSO、同 SHA F Gate 或独立准入时窗。现有 `9e2ba96` 签发范围为 D16 预制切片。[目标准入条目](../../../../admission/l1-i02-02/README.md#单独审批的目标切片) · [D16 F Gate](../../L1-I02-03/attempt-08/f-gate.json)

| 覆盖 | 观察结果 |
| --- | --- |
| 教师正例与会话切换 | 教师 SSR、hydration、DOM、Server Function 和原件有合成教师标记。成功 SSR 与 Server Function 带 `private, no-store`。同一 Chromium 退出后会话失效，重放旧会话返回 401。切换学员后重放 Server Function 得到序列化的 `ACCESS_DENIED`，教师原件返回 403。另一账号读取同一 ZIP 返回 403。浏览器返回后未见受限标记。 |
| CSRF | 浏览器上下文的 HTTP 请求携带有效合成会话及令牌，设置跨站 Origin 和 Sec-Fetch-Site，返回 403／`CSRF_REJECTED`，班级状态无变化。清理前回查拒绝请求新增命令 0、审计 0。 |
| D02 后发与教师件 | 保存检查点前、仅保存后，SSR 和 Server Function 均不含后发标记，原件拒绝。教师显式放行后同一课次可取。待发件及教师件打包均拒绝。 |
| D06 R01 | 班 A 的 X01 初始 ZIP 校验通过且排除 R01。检查点前和仅保存 `x01-inquiry-saved` 后，R01 在 SSR 与 Server Function 均不可见，原件下载 403。教师显式发放后可通过 SSR、Server Function、下载和 ZIP 获取，ZIP 清单、CRC 及成员哈希匹配。班 B 的 X01 和班 A 的正常/X02/X03 均无 R01 标记，直达原件和打包均为 403。错配报名 ID 返回 403；学员本人导出未包含受限标记。 |

受保护页面成功响应的缓存头已验证。切换身份后的两个越权 SSR 请求返回 500，未带 `Cache-Control`，首轮因此触发缓存断言。复跑保留这项观测，单独核对拒绝页的 SSR、路由状态及 DOM 均无受限标记。返回历史时未观察到 BFCache 实际恢复。真实 HTTPS/SSO、目标缓存策略以及 BFCache 实际恢复仍待取证。

执行入口依赖候选已构建的 `.output` 和 Playwright。在候选 Learn 目录放置归档脚本后，可使用回环守卫运行。

```sh
env -i PATH="$PATH" HOME="$HOME" TMPDIR=/private/tmp \
  node --import ./scripts/fixture-guard.mjs scripts/rv01-rv02-browser.mjs /private/tmp/rv01-rv02-receipt.json
```

浏览器与回环服务已关闭，临时 PGlite、对象及归档目录已读回不存在。浏览器外部请求为 0，文件审核请求为 0。未调用真实 RDS/OSS。A 批与 D16 未重跑，首批未发放，结课权益关闭。ECS、在线转换与 D1-0 后置，L1-G-I 为 `NOT_RUN`。
