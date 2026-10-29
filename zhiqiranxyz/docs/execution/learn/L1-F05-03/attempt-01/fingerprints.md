# L1-F05-03及整包最终指纹

输入main/clean；父SHA `867c4ac8d0096c9a72dae26930500bf555fd63b3`，F回执针对dirty候选；源码/文档/证据同一提交，不循环写自身SHA。无生产/镜像/环境准入。

| 指纹 | SHA-256 |
| --- | --- |
| sourceDigest | `ec6f5094df2adc5099c4582c55353ff76976203fe51ef072ff43244c09d25bc0` |
| lockDigest | `5197dc1e3e432bdfac027ea7df7e718708d814c16e4fb78c8034a9f6713e7a14` |
| suiteDigest | `a76f9e5f9403e9c529514c6da40a2797e312c985dbb46d68b54a5123967c5256` |
| fixtureDigest | `f7245a7aedf31cfe9ab6ff3aa0074937a4f012c0201510fb08d36e4440b97a59` |

源集合/算法同runner：learn src/tests/scripts/db/deploy/content及core/src/courses；不含www，排除routeTree.gen.ts及Markdown。configDigests见runner/receipt.json，最终归档后再核。receipt/vitest JSON原字节保留；log仅去行尾空白/末尾多余空行并规范换行；原始SHA及对应归档见[raw-source-digests](./raw-source-digests.json)。

| 关键文件 | SHA-256 |
| --- | --- |
| `pnpm-lock.yaml` | `5197dc1e3e432bdfac027ea7df7e718708d814c16e4fb78c8034a9f6713e7a14` |
| `zhiqiranxyz/apps/learn/db/initialization/001-foundation.sql` | `065d9e0b80a2cbcdcb61b219a8a54322928657a44fcb72a59aee7f095fe8fcea` |
| `zhiqiranxyz/apps/learn/db/initialization/011-file-lifecycle.sql` | `e453b89c982d2e696306fd508dbb764fcd5e32f7cc56bc8ad3b514ed830cb44d` |
| `zhiqiranxyz/apps/learn/db/initialization/permissions.sql` | `22094e8a6e8a8441d06c6e8d4dd615cb282d5362b6ebe56af6fadce360f918dd` |
| `zhiqiranxyz/apps/learn/src/server/object-collector.server.ts` | `2bebb604a4930e5ca37b731245073f8d585ef695df3a3fcc7a01d1d42afc846f` |
| `zhiqiranxyz/apps/learn/src/server/preview-worker.server.ts` | `55b4229422c7a56660f526440083f1a44921d80bd04a9354f117f15cde674d86` |
| `zhiqiranxyz/apps/learn/src/server/converter-isolation.server.ts` | `044d204415ef53b6b1d1a35bfbd379a88595ffd3850f8aa2943f23d15db2038a` |
| `zhiqiranxyz/apps/learn/src/server/converter-container.server.ts` | `d5256ddddc00588a7ada9a68911c1641369c7d70c593c64f2f0dc8054f46a400` |
| `zhiqiranxyz/apps/learn/scripts/preview-resource-exec.py` | `8e7d348acbb364e9101902b9baec5720692fe99e2baeacc477352d36a8379785` |
| `zhiqiranxyz/apps/learn/deploy/Converter.Dockerfile` | `4d8976cc989889166bdd6446d438c56245c5018bf1e6d56cd9166c7be7db4a17` |
| `zhiqiranxyz/apps/learn/scripts/stage-policy.mjs` | `1bc41f41973880a77639d6fa822bafbcc9bb2c1562e3de537fdd458c52603cab` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md` | `ce917d88e4e46c6f2c199e6dc8cd8c39f4bb820ec021ae7f391da89eef47e058` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用技术方案.md` | `387b0b7c8e24667de398e307b10b27e992d222a45412a89495769c205f3c6638` |
| `zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md` | `689dabfd94cd6dfadcb08d5be9defd7a01a91aeafd7ead403885dd14cbbb9224` |
| `zhiqiranxyz/docs/ZhiqiranXYZ线下教学需求规范.md` | `64bd80665ae38ba3416629b58f36ab0ce03e0adb3f18dc269b9c025d48fb2497` |

Node24.12.0/PGlite0.3.14/Poppler26.05.0/LibreOffice26.8，Python zipfile独立验包。native任务环境/超限结果见artifacts；Linux容器/SAE执行端、Node22/镜像/CI/真实服务/生产删除均NOT_RUN。
