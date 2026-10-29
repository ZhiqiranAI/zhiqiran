# L1-F05-02最终候选指纹

输入main/clean；父SHA `15cec2e286b86861dc4fe713dd7962bc8775ef66`，回执针对dirty候选。最终源码/文档/证据由同一提交记录，不循环写自身SHA。无真实环境/镜像/生产准入。

| 指纹 | SHA-256 |
| --- | --- |
| sourceDigest | `07e23b61ac70d7f3f2185f939de5bbf94a9e49fe289d179c35cc45144e56a152` |
| lockDigest | `5197dc1e3e432bdfac027ea7df7e718708d814c16e4fb78c8034a9f6713e7a14` |
| suiteDigest | `37fd1779ba18fd1cf602007cad3986dd153fab03f4cf55f4cffc50c2627583d2` |
| fixtureDigest | `f7245a7aedf31cfe9ab6ff3aa0074937a4f012c0201510fb08d36e4440b97a59` |

源集合/算法同runner：learn src/tests/scripts/db/deploy/content及core/src/courses；不含www，排除routeTree.gen.ts及Markdown。configDigests见runner/receipt.json。receipt/vitest JSON原字节保存；日志仅去行尾空白与末尾多余空行/规范末尾换行；原始SHA和对应路径见[raw-source-digests](./raw-source-digests.json)。

| 关键文件 | SHA-256 |
| --- | --- |
| `pnpm-lock.yaml` | `5197dc1e3e432bdfac027ea7df7e718708d814c16e4fb78c8034a9f6713e7a14` |
| `zhiqiranxyz/packages/core/src/courses/downloads.ts` | `925cb068932ee587fcd0006f0b952c8d6c8c2c196c727e1037f7cccc7bd66935` |
| `zhiqiranxyz/apps/learn/db/initialization/010-download-packages.sql` | `073054e830be261e2ae768c69506555229a23c5b17aa3a1f2e1368cc62ee1daf` |
| `zhiqiranxyz/apps/learn/db/initialization/permissions.sql` | `4a20b8229ecf3ee4b17cfb9c491d0af3e5763ed00a3a3ff82841ebd015e9e03e` |
| `zhiqiranxyz/apps/learn/src/server/downloads.server.ts` | `66844db14624bdf69aff146c599c7f870919b82c35d58623dfbf990ca5a838a2` |
| `zhiqiranxyz/apps/learn/src/server/delivery-objects.server.ts` | `f4ca2cb7a448c524952e152679058886f8ff2fbd373187c63421df89f768e996` |
| `zhiqiranxyz/apps/learn/src/server/package-worker.server.ts` | `ea1eaeebf85f7d9725459dd4edf1d702b32d5569d34335932636eff307f7247a` |
| `zhiqiranxyz/apps/learn/scripts/worker.config.mjs` | `8fabfdf84757e574ce2687c84ffc01dfd22c9cd4f35594144ab10de260300547` |
| `zhiqiranxyz/apps/learn/vite.config.ts` | `6c29b610ba30bb5cabf1e650808e88e90277d43daf89b6c99eb01d1480cd5f87` |
| `zhiqiranxyz/apps/learn/scripts/stage-policy.mjs` | `47b8ce643a19fc7b62563b72495622315e492fd95f47bbaab6df80726ab235b5` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md` | `7bcf175c40c6df981f09ad2fde34ca3a0c52f3ab292a768bfb79c21e2a911fc6` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用技术方案.md` | `2d8927299473c5b2c1a71b3173099b71d9895941723839d116769e942504ed5e` |
| `zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md` | `689dabfd94cd6dfadcb08d5be9defd7a01a91aeafd7ead403885dd14cbbb9224` |
| `zhiqiranxyz/docs/ZhiqiranXYZ线下教学需求规范.md` | `64bd80665ae38ba3416629b58f36ab0ce03e0adb3f18dc269b9c025d48fb2497` |

Node24.12.0、PGlite0.3.14；标准Python zipfile独立验包。配置/根锁/fixture按最终精确F回执再核；Node22/镜像/远端CI/真实云与生产配置均未运行。
