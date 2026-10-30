# L1-F06-03 完整权限路径及实际断网备用包验收

2026-10-30 Asia/Shanghai。依据实施计划v2.3.19 L1-F06-03、技术2.1.15、R-CLASS-02/03/05/06/08及线下AC01—04/09/13适用切片。输出计划v2.3.20、技术2.1.16。起点main/clean，父HEAD `294de6c8cff6718b5f1cd11ba944c1421c5ec8d7`。Codex实现及本地自检；没有独立人工、师生或生产签收。

**L1-F06-03及F06整包DONE / PASS_F_CONTROLLED。** learn 262/262测试、33文件，42组本地HTTP/Chromium及Web/四个独立入口构建，www 21/21测试、公共SSR/包扫描与构建通过。4份角色ZIP在实际进程网络隔离下校验并打开8页PDF/Word；Word表格编辑、保存、重开成功。累计18/114子任务、6/38工作包DONE，96子任务及32包未开始；全部9个Gate仍NOT_RUN。下一可执行L1-F07-01。

## 实测矩阵

| 断言 | 当前执行证据 |
| --- | --- |
| F0603-DIRECT | 匿名401、独立纯学员403；教师正文、presenter/projection、预览PNG、教师原件、角色包/跨owner状态；role/history及条件请求不扩权 |
| F0603-SERIALIZE | 当前学员/安全投影DTO与真实组件SSR不含教师/内部/未发放/受阻提示；授权教师正向SSR可读，真实HTTP SSR与hydration回归 |
| F0603-PREFETCH | 条件请求/预加载标头逐请求授权；撤销后403而非304；实际强制router.preloadRoute不泄漏正文 |
| F0603-COPY/THUMBNAIL | 真实浏览器选区复制、当前获准提示复制均无私有正文；伪造img请求403且未解码；获准审阅者实际当前PNG已解码显示 |
| F0603-REVOKE | 中央到期、课程教师职责、班级教师、课次opened独立拒绝；真实撤权清讲义/投影，单文件HEAD拒绝；审阅职责独立，不因撤销教师阅读权隐含撤销审批身份 |
| F0603-RACE/PAGEHIDE | jsdom真实事件及逆序Promise：旧成功不能在新拒绝或pagehide后恢复正文/图片，只有当前成功可重新打开 |
| F0603-CACHE | 真实TanStack路由单测及Chromium：教师→学员CSR清非活动私有DTO，错误match提交即清旧loaderData；实际捕获的私有serverFn URL以学员cookie重放拒绝，教师正向控制含私有标记 |
| F0603-BROWSER | 焦点/可见性/注销storage广播、旧cookie条件字节链、历史返回及真实登录表单切换同一浏览器到纯学员；教师路径保持关闭，独立学员会话仍可用 |
| F0603-OFFLINE | 4份角色ZIP CRC/严格文件名/完整清单/SHA/大小/受众；Chromium离线5次健康请求失败，4次原生进程连接活跃本机服务被EPERM拒绝；实际Poppler/LibreOffice打开8页，原生Word表格编辑保存重开 |

[最终机器回执](./runner/receipt.json)、[逐测试](./runner/vitest.json)、[www逐测试](./runner/www-vitest.json)、[HTTP日志](./runner/http.log)、[权限浏览器回执](./permission-paths/receipt.json)、[实际断网回执](./offline/receipt.json)、[8页与3张权限截图视检](./visual-review.json)。F06-01五张浏览器回归截图见[browser-regression](./browser-regression/receipt.json)，F06-02本轮重新生成与独立审批见[HTTP产物回执](./http-artifacts/receipt.json)和[来源配方](./artifacts/generation.json)。原01/02历史证据未修改，不把历史回执重绑本轮源码。

## 修复与受控路径

窗口权限边界引入generation：每次重新确认、隐藏或离页退休旧请求，拒绝不解除遮罩；避免先前成功覆盖新的拒绝。路由禁默认预加载、GC为0并清非活动缓存；在updateMatch同一transition中清error/notFound/redirected的loaderData，原位invalidate结束后再次清理。仅在invalidate.finally清理不足以覆盖React提交前的错误状态，真实浏览器已复现并验证修复。当前固定版本框架升级时须保留此回归。

本地fixture登录表单原no-referrer策略会使原生POST的Origin无法通过CSRF；该响应改same-origin，现有nonce/令牌/来源校验保留。实际浏览器提交登录表单、账号切换已通过，不以测试强制伪造Origin绕过产品表单。

单文件GET/HEAD/Range、独立文件批准、撤销/重批、旧nonce/包、跨科目、转换器隔离、源依赖失效及共享回收沿既有F05/F06-02实测回归。本轮不新增审批捷径、真实服务或生产入口调用。

## 断网边界及实际文件

两组独立当前批准场景各有学员/教师ZIP，共4包7个原件8页。学员完整包包含课件PDF（2页）、指导PDF、表格Word；教师讲义PDF独立包。HTTP场景学员PDF/Word与教师PDF也分别批准、生成ZIP并从实际下载网关取回。ZIP/原件/逐页PNG及本地查看HTML已封存于[offline](./offline/receipt.json)，SHA对应本轮回执；不是正式教材。

Chromium `setOffline(true)`，原生读取/Word编辑运行于实际`/usr/bin/sandbox-exec`网络deny；Poppler/LibreOffice同样使用既有隔离转换器。父进程健康检查前后200、离线浏览器5次失败与4次原生EPERM为对照；未改变宿主网络连接。file:// HTML仅查看原件原生渲染结果，不是产品离线网站。已下载副本无法远程撤回，重新联网需重核当前清单与许可；线下事实不产生新许可。只验证当前本机受控合成样本，不宣称主机拔线、多设备Word/浏览器、离线AI或整站离线支持。

## 命令与结果

从仓库根执行：

```bash
node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F06
node zhiqiranxyz/docs/execution/learn/L1-F06-03/attempt-01/meta-check.mjs
git diff --check
```

第一条最终PASS_F_CONTROLLED，依次执行check、262测试、Web/ZIP/preview/collector/document构建、42组HTTP/浏览器、www21测试与构建。第二条核对最终源码/配置/锁摘要、当前产物/ZIP/PNG/原始日志摘要、任务与包计数/9Gate/范围/链接，见[meta-checks](./meta-checks.json)。根锁与父提交一致，未变更依赖。构建保留既有非阻断chunk大小和www Node模块外置警告，没有忽略测试或把零执行记PASS。

首轮FAIL和脚本纠正保留于[preliminary](./preliminary/f0603-test-before.log)：真实异步竞态、错误match残留私有DTO；另有测试惰性登录到期、框架stores API、serverFn重放同源头、断言等待位置/教师自授予被正确拒绝、本地原生表单CSRF等修正。原始日志字节封存在[raw-logs.tar.gz](./raw-logs.tar.gz)，可读副本仅清尾空白，见[log-format](./log-format.json)。最终命令独立重跑，无回填旧PASS。

## 未决风险、Gate与移交

本任务无未解决受控阻断。F06整包DONE不授予L1-G-F；其余F07/F08及三期I/P/RELEASE仍待执行，全部9Gate NOT_RUN。Linux/OCI/SAE隔离端及字体、真实RDS竞争/身份/前向SQL、SSO/OSS/STS、Node22干净安装/镜像/远端CI、真实教材/使用权及Word/设备/师生矩阵、性能/恢复/试讲尚未验收；见[移交](./handoffs.md)。零真实云调用，无推送、部署或外部发布。

下一项L1-F07-01核实10项母稿/索引、使用权与缺项，并按实际路径导入D02/D06/D16及原格式附件；本任务不自动开始F07。完整变更见[changed-files](./changed-files.json)，候选绑定见[fingerprints](./fingerprints.md)。
