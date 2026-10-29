# L1-F05-01最终候选指纹

输入main/clean；父SHA `b0e5df719c88961dc38a7e95ac62e692e66cd5fe`，精确F回执针对dirty候选。最终源码/文档/证据由同一提交记录，不循环写自身SHA。无真实环境/镜像/生产准入。

| 指纹 | SHA-256 |
| --- | --- |
| sourceDigest | `a4b1c97c16b11c577ab72835c56a398667a815c74cd5834ff2a2595b7c96d126` |
| lockDigest | `5197dc1e3e432bdfac027ea7df7e718708d814c16e4fb78c8034a9f6713e7a14` |
| suiteDigest | `9bafad85cad336022483480ab9c23709727a762fb62c3cc6f0bfa2551fdc9acf` |
| fixtureDigest | `f7245a7aedf31cfe9ab6ff3aa0074937a4f012c0201510fb08d36e4440b97a59` |

source集合/算法与runner一致：learn src/tests/scripts/db/deploy/content及core/src/courses；不含www，排除routeTree.gen.ts及Markdown。configDigests见runner/receipt.json，最终归档后再验。receipt/vitest JSON原字节保留，日志只去行尾空白和末尾多余空行/规范末尾换行；原始文件SHA与归档对应见[raw-source-digests](./raw-source-digests.json)。

| 关键输入 | SHA-256 |
| --- | --- |
| `pnpm-lock.yaml` | `5197dc1e3e432bdfac027ea7df7e718708d814c16e4fb78c8034a9f6713e7a14` |
| `zhiqiranxyz/packages/core/src/courses/file-review.ts` | `46d0749251d6e32bd64bf36562c18768741dc077a76481e157ad9928aa16c507` |
| `zhiqiranxyz/apps/learn/db/initialization/009-file-review.sql` | `362ccc454093f4b1da221f4b9f6d5f9e24b6bdbb97b3893f86091f3ec99a8b2a` |
| `zhiqiranxyz/apps/learn/src/server/document-converter.server.ts` | `ad8577a1b0a584a30f008c85ced92fe2b04a5a1f3ae5e4c14281f71f502b42f9` |
| `zhiqiranxyz/apps/learn/src/server/file-review.server.ts` | `a6022d0c714d620dc9964d701bf7a58799a7f37d48de4c640d918f2ae866d932` |
| `zhiqiranxyz/apps/learn/scripts/stage-policy.mjs` | `a4e9941630bae0a5aa54edbcb4c04e209352278ba68dde9b682605ff7afa1c16` |
| `zhiqiranxyz/apps/learn/content/fixtures/file-review/source.pdf` | `7768077dceff9d2fce7d06139388720894764728082bda296a74a24791e98e02` |
| `zhiqiranxyz/apps/learn/content/fixtures/file-review/source.docx` | `2df73dd09e4f8b3942f63096e90ac4ad96c5123f5095fba9a1bfec1bc4680449` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md` | `ed661bcf601da31165ea707ce8e3a1d0c279f9f332e978d77c9f40d9e8aaa075` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用技术方案.md` | `0ac607d78f1d813e86a6a1395c53a7008409ca04e8990cd003448234ccfa4895` |
| `zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md` | `689dabfd94cd6dfadcb08d5be9defd7a01a91aeafd7ead403885dd14cbbb9224` |
| `zhiqiranxyz/docs/ZhiqiranXYZ线下教学需求规范.md` | `64bd80665ae38ba3416629b58f36ab0ce03e0adb3f18dc269b9c025d48fb2497` |

运行环境：Node24.12.0、PGlite0.3.14、Poppler26.05.0、LibreOffice26.8、python-docx1.2.0/reportlab4.4.9。bundled目录`~/.cache/codex-runtimes/codex-primary-runtime/dependencies`，字体`/System/Library/Fonts/STHeiti Medium.ttc`。实际部署/容器/Node22/远端CI未运行。

Git属性将本任务PDF/DOCX标为binary以保留原始字节和PDF xref偏移；不按文本修剪有效文档内容。
属性文件SHA-256 `afabaecbb33a3ab60c84d433dc0cc9581892cdafad91c97a2d5fb3f8d7221eb9`；不改变运行时源码或fixture摘要。
