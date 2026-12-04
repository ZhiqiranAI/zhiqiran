# 历史检出清理与浏览器回归记录

2026-12-04，核对基线为 `2f775f816592abb4384de832ed03d131f2f90073`。

| 原检出 | 未提交内容 | 在当前主线的处理 |
| --- | --- | --- |
| `f43602ac` | 两个浏览器脚本检验切换账号后的课堂内容可见性与历史返回 | 将跨账号历史返回检查移植到现行付费 Markdown 课节的 [course-release-browser.mjs](../../../../../apps/learn/scripts/course-release-browser.mjs)。原脚本与已退役的课堂接口、课件及特定候选绑定，完整补丁在本地验收归档。 |
| `039cd733` | 8 个文件组成混合 RDS 开发入口、夹具网络例外和旧课堂数据探针 | 现行夹具使用回环网络。已在原提交上回放历史收尾补丁和本次归档补丁，两者分别还原全部 8 个文件。 |
| `cfec82f2` | Learn 和 Tool 的两个 TanStack 生成路由树 | 逐一比对路由导入，Learn 81 个、Tool 8 个均已纳入现行主线。原始生成差异保存在本地补丁。 |

用现行源码重建 Learn 后，课程发布夹具的 4 项测试全部通过。浏览器验证先以有权益账号读取合成付费正文，离开课节，在第二个标签页退出并登录无权益账号，再用浏览器后退返回原地址。该次 `pageshow.persisted=false`，页面显示购课提示，事件发生时和加载后的页面均未显示受限正文。真实 BFCache 恢复分支记为 `NOT_RUN`。[Chromium 本地回执](./browser-evidence.json)

本地归档位于工程根目录下的 `.artifacts/git-consolidation-20261204-2f775f81/clone-cleanup/`。`recovery.json` 登记每份补丁的基线、文件和摘要，以及未纳入主线历史的本地 Git 对象包。`retained-evidence.json` 按原路径登记运行记录、日志及目录摘要，记录清理当时的原件位置。

## 验收原件去重归档

后续把 24 处剩余验收材料统一迁入工程根目录下的 `.artifacts/acceptance-archive-20261204/`。原路径、文件大小、权限和 SHA-256 登记在 `index.sqlite3`，每种内容在 `objects/` 中存放一份。两个既有 `frozen` 别名通过归档内的只读硬链接视图继续提供原件。归档原件和索引保存在本机，仓库登记[校验清单](./archive-seal.json)及[查询工具](./evidence_archive.py)。

| 验证项 | 结果 |
| --- | ---: |
| 原始文件路径 | 383,546 |
| 唯一文件内容 | 15,924 |
| 重复内容组 | 6,212 |
| 在已查资料中有直接文件引用的旧路径 | 1,936 |
| 目录内回执及另外核对的关联回执 | 420 + 54 |
| 回执中登记的文件与摘要绑定 | 6,625 |
| 丢失或摘要不符的已登记文件绑定 | 0 |

原有 3 份失败回执各记录了一条非零退出的命令，计划写出的 Vitest JSON 未生成。`summary.json` 中的 `failed_outputs` 登记了命令、退出码、失败回执和对应日志。归档保留其原始结果。离线验收回执中的 ZIP 摘要按实际原包校验，截图单独按文件字节校验。

在工程根目录执行以下命令可验证全部原件，并按一份回执的相对文件名取回对应内容。

```sh
archive=.artifacts/acceptance-archive-20261204
python3 "$archive/evidence_archive.py" verify
receipt=.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/.artifacts/edition-http/receipt.json
python3 "$archive/evidence_archive.py" locate G-V0.md --receipt "$receipt"
python3 "$archive/evidence_archive.py" inventory "$receipt"
```

`receipts.json` 按回执列出原路径、SHA-256、相同内容的份数和引用计数。`references` 可列出一份回执的文件绑定，`restore` 可把旧路径对应的文件或整棵目录还原到新位置。未查到直接路径引用的原件同样保留一份。

本地归档中的 `duplicate-groups.jsonl.gz` 列出每组重复内容的 SHA-256、份数和一个原路径，`referenced-paths.json` 列出仍有直接文件引用的旧路径。24 个旧目录移出原位后，再次校验了完整归档和两个别名，并逐项复算移出原件的 47 处目录或日志摘要；全部一致后删除了旧目录。
