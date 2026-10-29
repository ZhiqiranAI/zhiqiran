# L1-F02-01输入与产物指纹

输入提交`dd199b00068fc63f0bc1d96854e37a89b39474a3`；验证时本轮代码/文档dirty，成果提交SHA以Git记录为准。指纹在最终受控构建后读取；.output与node_modules不进入提交，本表用于核对本轮本机产物，不是发布镜像。

| 文件 | SHA-256 |
| --- | --- |
| `pnpm-lock.yaml` | `337966772be420c875fe5700d984b911b6f14b5a65b3785d73c8dc1448e62c0e` |
| `zhiqiranxyz/apps/learn/package.json` | `8fefb3a8fc149d59f46993b7e4f9faa8b179e0052b64d15117ea654c2344ddf0` |
| `zhiqiranxyz/apps/learn/vite.config.ts` | `bac8a0b207e4e5bb175246a28093d1f77dade8a6e516134797a34606be26c893` |
| `zhiqiranxyz/apps/learn/src/server/auth.server.ts` | `7994d2eeb5756de1a02fc07e473453dcfe4c753725228881a6933143e95d390c` |
| `zhiqiranxyz/apps/learn/src/server/runtime.server.ts` | `6a9bb6d0e32801e4a986fb64df41026a17c2eb39bdbc1be247a3fc54a2031994` |
| `zhiqiranxyz/apps/learn/scripts/fixture-guard.mjs` | `9eddeadcf8153dba742b7dd0ff9d2c02545257776b93bdd1dbab7909b3d455fb` |
| `zhiqiranxyz/apps/learn/.output/server/index.mjs` | `d6e120fe9b951e12f2e324fcbc6d27d5aed15bc52cc1f8f96a293818e355af91` |
| `zhiqiranxyz/apps/learn/.output/public/assets/auth.frontchannel-logout-BkROot2t.js` | `40516939da25f81e966da7ff9cbc11e61117e5eeab224e4f4cb4c99e4b90654c` |
| `zhiqiranxyz/apps/learn/.output/public/assets/index-EHGKH6jB.js` | `31df0703290b179c482978729a3982d5f6c11ef873ccd685c864badb66427e06` |
| `zhiqiranxyz/apps/learn/.output/public/assets/jsx-runtime-DGeXAQPT.js` | `c2d44aaf9f8fb72cd9cdab2793140bcf8ca534918e10ead6e78d59535cc9ab36` |
| `zhiqiranxyz/apps/learn/.output/public/assets/routes-DxRw4XQO.js` | `c812464b58c8a383199aa10da05b2e18e4971c8b082a0570141bafcc8c88dd5e` |
| `zhiqiranxyz/apps/learn/.output/public/assets/workspace-Bue6DdxO.js` | `67da55e84e4b3813fe09a22f39af3ca7796dfe3a9b13312c4d54f30c87efd8db` |

原始摘要：Vitest 3 files passed / 25 tests passed；HTTP结果PASS_FIXTURE_HTTP_ONLY，10组检查通过，realCloudCalls=0、realAuthOrModel=false。相关源码可通过app README命令复验，实际目标环境I/P另取证。
