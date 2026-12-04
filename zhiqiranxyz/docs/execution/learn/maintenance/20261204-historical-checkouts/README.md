# 历史检出清理与浏览器回归记录

2026-12-04，核对基线为 `2f775f816592abb4384de832ed03d131f2f90073`。

| 原检出 | 未提交内容 | 在当前主线的处理 |
| --- | --- | --- |
| `f43602ac` | 两个浏览器脚本检验切换账号后的课堂内容可见性与历史返回 | 将跨账号历史返回检查移植到现行付费 Markdown 课节的 [course-release-browser.mjs](../../../../../apps/learn/scripts/course-release-browser.mjs)。原脚本与已退役的课堂接口、课件及特定候选绑定，完整补丁在本地验收归档。 |
| `039cd733` | 8 个文件组成混合 RDS 开发入口、夹具网络例外和旧课堂数据探针 | 现行夹具使用回环网络。已在原提交上回放历史收尾补丁和本次归档补丁，两者分别还原全部 8 个文件。 |
| `cfec82f2` | Learn 和 Tool 的两个 TanStack 生成路由树 | 逐一比对路由导入，Learn 81 个、Tool 8 个均已纳入现行主线。原始生成差异保存在本地补丁。 |

用现行源码重建 Learn 后，课程发布夹具的 4 项测试全部通过。浏览器验证先以有权益账号读取合成付费正文，离开课节，在第二个标签页退出并登录无权益账号，再用浏览器后退返回原地址。该次 `pageshow.persisted=false`，页面显示购课提示，事件发生时和加载后的页面均未显示受限正文。真实 BFCache 恢复分支记为 `NOT_RUN`。[Chromium 本地回执](./browser-evidence.json)

本地归档位于工程根目录下的 `.artifacts/git-consolidation-20261204-2f775f81/clone-cleanup/`。`recovery.json` 登记每份补丁的基线、文件和摘要，以及未纳入主线历史的本地 Git 对象包。`retained-evidence.json` 按原路径登记运行记录、日志及目录摘要，供验收回执继续定位原件。
