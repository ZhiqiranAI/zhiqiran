# L1-F04-03及包级候选指纹

输入main/clean，父SHA `085f911b899d881c0969501bd0e707e56cbe7fcb`；回执针对本任务dirty候选，最终源码/文档/证据由同一Git提交记录，不循环写自身SHA。Node v24.12.0、PGlite0.3.14、fixture。整包releaseScope `L1-classroom-invitations-delivery-offline-facts-controlled`；无真实服务/模型/image/environment准入，镜像和远端CI未运行。

| 指纹 | SHA-256 |
| --- | --- |
| sourceDigest | `08111f13b19407db5156262ea9e99c93d84ae076c67b07eb7d2dc3593f43944e` |
| lockDigest | `5197dc1e3e432bdfac027ea7df7e718708d814c16e4fb78c8034a9f6713e7a14` |
| suiteDigest | `8c211fe2d238bff878f23211ca250a30f9c85457cdbc7aa78c3403021bf2211f` |
| fixtureDigest | `372c41678f1e0fa8c6f9b7216a9d4af880dcbf117fc93b0f05fe58e90becf1ca` |

采用runner同一源集合/算法：learn src/tests/scripts/db/deploy/content、core/src/courses及www src/scripts，排除routeTree.gen.ts与Markdown；归档后已对照最终回执确认源码/配置/根锁一致。

| 文件 | SHA-256 |
| --- | --- |
| `pnpm-lock.yaml` | `5197dc1e3e432bdfac027ea7df7e718708d814c16e4fb78c8034a9f6713e7a14` |
| `zhiqiranxyz/packages/core/src/courses/classroom.ts` | `65498bc3860cb78eaf1e239e9a8598b8c7ca1a3b41c4e0c7c3f14ccefef568d9` |
| `zhiqiranxyz/apps/learn/db/initialization/008-offline-facts.sql` | `3c43d71251cda577c06bf45a23feb093b46b27c60b5ddc6f6143f67c4efb5b7e` |
| `zhiqiranxyz/apps/learn/db/initialization/permissions.sql` | `1263a15d9d5c14d55b3103fc44c46526e82819caf646ab55432d4ed3d55d716c` |
| `zhiqiranxyz/apps/learn/src/server/classroom.server.ts` | `167e3882acd81c0b6429f34dccc5dabec6209606cc5f7d16d7fa9399219ed078` |
| `zhiqiranxyz/apps/learn/src/classroom.tsx` | `8b5b4e804c54ccfaa537269fb55731df977682732812c167a7053ca84d8e91e0` |
| `zhiqiranxyz/apps/learn/scripts/stage-policy.mjs` | `9e3fb7557aee0dc8bf98c1f93452765e33806f396518125cb5142a4ad6714dbd` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md` | `414748cb57eb4f01d020a958dc051a2a12e9d956ebf97b45497f059452ad2f66` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用技术方案.md` | `1c2fe03fcf469073777d9712a7a97146cb1beb45e2b98a8f744d6251eeb546c9` |
| `zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md` | `689dabfd94cd6dfadcb08d5be9defd7a01a91aeafd7ead403885dd14cbbb9224` |
| `zhiqiranxyz/docs/ZhiqiranXYZ线下教学需求规范.md` | `64bd80665ae38ba3416629b58f36ab0ce03e0adb3f18dc269b9c025d48fb2497` |

receipt/Vitest JSON原字节保留；log仅去行尾空白并规范末尾换行，原始未规范化日志仍在本机.artifacts或/tmp。

| 原始文件 | SHA-256 |
| --- | --- |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F04/2026-10-29T15-15-17.630Z-685cd7f8-aa79-4d66-ae5a-b7836d11715f/www.log` | `d97c387afd90841e4062debb3054142cc8b502b5836cc0aca08f9b088419a2bf` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F04/2026-10-29T15-15-17.630Z-685cd7f8-aa79-4d66-ae5a-b7836d11715f/vitest.json` | `4d1aa0103c12c91e7fd5b7630e9f173fc73c0afa2b976a2041abb78f1a84487a` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F04/2026-10-29T15-15-17.630Z-685cd7f8-aa79-4d66-ae5a-b7836d11715f/test.log` | `0596d8595f16ac9fdd037dd0e50659420a8c205f278a58a1efd43543910caf7b` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F04/2026-10-29T15-15-17.630Z-685cd7f8-aa79-4d66-ae5a-b7836d11715f/http.log` | `0e0dbb1440f69e2fc8800a8789542e2bda61aaa9cb09aa19ee476c5f0497eab2` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F04/2026-10-29T15-15-17.630Z-685cd7f8-aa79-4d66-ae5a-b7836d11715f/check.log` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F04/2026-10-29T15-15-17.630Z-685cd7f8-aa79-4d66-ae5a-b7836d11715f/receipt.json` | `2e55bf44c3d3bb049e6a83ccc59c7dffe2eb8e366c2ba2a5fa76f5739f6be63b` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F04/2026-10-29T15-15-17.630Z-685cd7f8-aa79-4d66-ae5a-b7836d11715f/build.log` | `89e6698f95abe2bd3f424fcf9be9860cf519e508760594bc01743558e066e541` |
| `zhiqiranxyz/apps/www/.artifacts/f0301/vitest.json` | `9f71f1787341df8c1c22d225ca0e2e0153f18cb5c9b2bcaeb1dd7cfcc8da7e6f` |
