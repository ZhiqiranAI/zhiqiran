# L2-G-F 首批线上功能验收

2026-12-04（北京时间）。新候选 `5e904861de4bd8c4c7a5cb76c0167ad01f16bea8` 的完整 F08 和原件复核通过，同 SHA L2-G-F 签收为 **`PASS / READY`**，覆盖首批受控功能范围。[Gate 回执](./gate.json) · [原件、命令、分母与摘要](./evidence-index.json)

## 候选更新

原冻结候选 `553f618a373ea52319d43f62c319ffca7f64a451` 的原生 F08 以 941/941 项、24/24 条命令通过，复核退出 0。独立回环复验实际恢复 BFCache 时，服务端注销后的前十个动画帧中，前两帧读到了旧付费正文，随后才显示锁定。该复验退出 1，原候选因此停止签收并换候选。首次原生 F08 的类型检查因隔离检出的本地依赖链接缺失退出 2，F08 返回 1。修复依赖链接后在原 SHA 重跑，两个原生回执和失败浏览器原件均归档。[初始范围冻结](../../../../release/first-batch-553f618.md) · [失败的 BFCache 原件](../../../../../../.artifacts/learn-f08-20261204/553f618/bfcache-observation-test-policy.json)

新候选在课节访问边界等待路由加载器完成重验，再开放当前视图。浏览器套件加入服务端注销、原浏览器 Cookie 不变、真实 BFCache 恢复及十帧采样断言。两候选之间的应用差异集中在课节读取组件和课程发布浏览器专项，SQL 差异为 0。冻结范围沿用首批非 ADP Markdown、独立审批 PDF、个人学习链路与两项独立工具。[课节读取](../../../../../apps/learn/src/online-course-reader.tsx) · [浏览器验收](../../../../../apps/learn/scripts/course-release-browser.mjs) · [内容清单](../../../../release/first-batch-content-checklist.md)

## 实际覆盖

| 核对项 | 观察与断言 |
| --- | --- |
| 跨账号普通后退 | 先由获权账号打开付费正文，第二标签页退出并登录未获权账号后后退。`pageshow.persisted=false`，事件及页面完成后均无付费正文，页面显示购课提示。原候选的独立完整 Chromium 观测也记录了 Cookie 变化后的缓存未恢复。 |
| 真实 BFCache 恢复 | 在独立 Chromium 151 本机测试配置中，从另一请求上下文注销服务端会话，保留原浏览器 Cookie，并核对会话已失效。实际返回为 `pageshow.persisted=true`，未发生新主文档响应。事件时及随后十个动画帧均未显示付费正文，最终显示购课提示。 |
| 付费正文 | `L20803-COURSE-RELEASE` 及课程浏览器覆盖同一课节由公开转付费、游客与已登录未获权账号锁定、获权账号读取修订正文、会话切换及 `private, no-store`。失败发布维持上一修订。 |
| PDF 原件及撤权 | 经独立审批后，获权 GET/HEAD 为 200，Range 为 206，未获权下载为 403。`F0503-FLOW` 核对撤销审批后访问和旧审批重放均被拒。`F0502-AUTH` 核对下载绑定撤销会在访问私有对象前拒绝。`F0503-CROSS` 核对共用字节的课程仍各自按独立审批处理。合成 PDF 为 16,301 字节，SHA-256 为 `7768077dceff9d2fce7d06139388720894764728082bda296a74a24791e98e02`。 |
| 模拟支付 | 夹具模拟支付和对账浏览器通过。`AC-PAY-02-PRODUCTION-FENCE` 覆盖支付宝与微信正式适配器拒绝模拟收据、关闭测试收款时 HTTP 404、低权限真实模式 SQL 拒绝，并核对未创建权益。真实商户验证为 `NOT_RUN`。 |
| ADP 封闭 | `L20801-CLOSED` 覆盖旧授权的服务端拒绝、课程直达、题库及试卷、测评和反馈、原件下载、领取及授权变更、后台结算、资料来源与本人导出。`L20801-GOAL-FENCE` 与 `L20801-HISTORICAL-GOAL` 补查旧目标和历史成果隔离。 |

实际恢复使用 Chromium 的本机测试参数启用 no-store 页面恢复并忽略缓存功能阻断检查，同时保留 Cookie 变化驱逐逻辑。候选 HTTP 响应仍为 `private, no-store`。浏览器普通后退和实际恢复分别签录。[浏览器原始回执](./course-release-browser.json) · [Chromium 测试参数实现](https://chromium.googlesource.com/chromium/src/+/f0f0d8addd3efc829be97d6e8c6eb4a07c427130/content/browser/renderer_host/back_forward_cache_impl.cc)

## F08 与 G-F 复核

在干净的 `5e90486` 检出中，从 `zhiqiranxyz/apps/learn` 用显式夹具模式执行。

```sh
export LEARN_ADAPTER_MODE=fixture TOOL_ADAPTER_MODE=fixture
node scripts/verify.mjs F --task L2-F08
node scripts/review-first-batch.mjs "$F08_RECEIPT_DIRECTORY"
```

F08 返回 `PASS_F_CONTROLLED`，退出 0。复核返回 `PASS_F_EVIDENCE_INTEGRITY`，退出 0。实测分母为 Learn 621/621、Tool 269/269、WWW 22/22、API 21/21、共享包 8/8，合计 941/941。命令 24/24，登记课程断言 27/27，补充原件 14/14。视频 26 条、DOCX 4 条按套件政策排除。复核覆盖 1,146 个候选输入、755 个 runner 输入和四应用 324 个本地构建文件，并核对原审批数据为 `FIXTURE_ONLY`。[原生 F08 回执](../../../../../../.artifacts/learn-f08-20261204/5e90486/native/receipt.json) · [原生复核结果](../../../../../../.artifacts/learn-f08-20261204/5e90486/final.review.json)

本轮部署检查为 `PASS_STATIC_ONLY`，真实云调用与模型派发均为 0。I01/I02、P01/P02、生产配置、正式发布均为 `NOT_RUN`。阿里云基础服务按用户人工签收记 **PASS（人工验收）**。[阿里云基础服务签收](../../../../admission/aliyun-foundation-acceptance.md)
