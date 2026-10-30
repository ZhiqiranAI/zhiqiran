# L1-F07-03 断言与证据

本地fixture、独立合成编辑/审核/发布身份、PGlite、实际断网转换器与localhost浏览器。测试完整执行288项/38文件，0跳过，www21项；F07整包另执行同一完整回归。所有真实教学P断言仅冻结定义，执行NOT_RUN。

| 断言 | 实际执行范围 | 证据 |
| --- | --- | --- |
| F0703-PAGES | 95来源页及R01单页，完整上屏/口述分开，逐日420分钟来源规划 | publication.json、generated.json、runner/vitest.json |
| F0703-FILES | 27真实PDF、9角色清单、62资源/93用途、41用途实际转换/独立合成审批，源依赖登记 | orchestration/native/edition-receipt.json、file-lists |
| F0703-REHEARSE | 六课次依次开关，V0与询问核对后显式发放M04/R01，后发复盘，93实际GET和10后台角色ZIP逐项核SHA | orchestration/rehearsal/receipt.json及10个实际ZIP |
| F0703-PRIVATE | 学员持教师绑定也不能获取三份完整教师讲义；投影没有口述备注 | runner/vitest.json、http-browser/receipt.json |
| F0703-FREEZE | 14项严格P定义，拒绝伪填PASS/执行者/证据/零独立复做预算 | p-freeze.json、p-checklist.md |
| F0703-DEPENDENCY | 源上屏正文改变后旧PDF不能继续准备候选或复用旧批准 | runner/vitest.json |
| F0703-SELECT | 17项全选禁止创建，明确取消一项后只提交所选16项且带CSRF，原16件上限保留 | tests/ui/teaching-package.test.tsx、http-browser实际16件ZIP |
| F0703-HTTP | 初始晚发PDF HEAD拒绝；保存V0/教师核对/显式M04发放后GET实际PDF核SHA；教师/学员固定路由隔离 | http-browser/receipt.json |
| F0703-BROWSER | 实际两窗口、教师私备注、投影无备注、独立键盘翻页；学员17项选择及后台ZIP实际下载解包16件 | http-browser三个截图、实际PDF/ZIP及receipt.json |
| PDF结构与视觉 | 27件121页，全页文字/边界/页数、16:9及无活动动作，37张完整联络图逐页视检 | pdf-qa.py、pdf-visual/receipt.json、visual-review.json |
| 前置与公开消费者回归 | F02—F07已登记本地断言、44既有HTTP组+02四组+03四组；www21及check/build | runner与package-runner；历史证据不重绑 |
| 来源、权限和状态 | 原67件及02私有文件不改，14P全NOT_RUN，21子任务/七包DONE、9Gate NOT_RUN | meta-check.mjs、meta-checks.json |

原生审批脚本逐份读取全部PNG后以独立合成审核员批准，证明审批与转换路径可运行；本轮人工式可视检查只针对27份新PDF的121页，不宣称真实教师、学员或所有目标办公软件已验收。
