# L1-F04-02候选与证据指纹

输入main/clean，父SHA `fdcab421bb1190ec8fbb743a899047aaf310e99e`；机器回执验证本任务dirty候选，最终源码/文档/证据由同一Git提交记录，不循环写入自身SHA。Node v24.12.0、PGlite0.3.14、fixture；releaseScope `L1-classroom-session-staged-materials-controlled`。无真实服务/模型、image/environment准入，容器和远端CI为NOT_RUN。

| 指纹 | SHA-256 |
| --- | --- |
| sourceDigest | `d3f5e0e5aca541266a5051bff696efc5a1665fc5ac7c738cc6f6ed3a1b80dba4` |
| lockDigest | `5197dc1e3e432bdfac027ea7df7e718708d814c16e4fb78c8034a9f6713e7a14` |
| suiteDigest | `6ba677210c3f63d84a799588381676c4a7c17682787a0b42e0a4871aa9dbe0ed` |
| fixtureDigest | `372c41678f1e0fa8c6f9b7216a9d4af880dcbf117fc93b0f05fe58e90becf1ca` |

源码使用runner相同集合/算法：learn src/tests/scripts/db/deploy/content、core/src/courses及www src/scripts，排除routeTree.gen.ts和Markdown；归档后确认源码、配置与根锁均与回执一致。未修改www源文件，仅回归共享契约消费者。

| 文件 | SHA-256 |
| --- | --- |
| `pnpm-lock.yaml` | `5197dc1e3e432bdfac027ea7df7e718708d814c16e4fb78c8034a9f6713e7a14` |
| `zhiqiranxyz/packages/core/package.json` | `3c76da149e10615aea4557365e45c195c8e6ee9c5531ba7cc4d4dbda97b69dbb` |
| `zhiqiranxyz/packages/core/src/courses/classroom.ts` | `7a42f59d47829c1535081102ea0996e7bca12ce98b1dffb5f611338daf598086` |
| `zhiqiranxyz/packages/core/src/courses/contracts.ts` | `7e0382c8979f97c33f24a673d1ff4da04632b0999c43dbcc98dd326562853fae` |
| `zhiqiranxyz/packages/core/src/courses/publishing.ts` | `d21c01e19230b4dc23eae06acc2712dbe66b35ab514928623f5372c64d1000fa` |
| `zhiqiranxyz/apps/learn/db/initialization/001-foundation.sql` | `643f88dc8f28fbb0399aabcc39b6cd7a1f48603f3fd6d6671ac21aadd02fbd76` |
| `zhiqiranxyz/apps/learn/db/initialization/004-publishing.sql` | `f2e59e4c9b68d8f17b89803ad556a983e365235d23f3d35b481c02681e2df86e` |
| `zhiqiranxyz/apps/learn/db/initialization/005-arrangement.sql` | `9ef588306702598eb764cc07989c0b7e281c344c2b20ef16bda81ae6b8039e6e` |
| `zhiqiranxyz/apps/learn/db/initialization/006-people.sql` | `be57b7bf838d5be5abe2aa1d13028d24e1eae3e1f164c47ce4c5234f8a6a2241` |
| `zhiqiranxyz/apps/learn/db/initialization/007-classroom.sql` | `de8a15728cff933282690b83b7d15996a840d8b241fbf4a16e5a8a4a52fdbf1d` |
| `zhiqiranxyz/apps/learn/db/initialization/permissions.sql` | `cb7e89e6c62c47de03c8ab6d6030502589ddd5f0f2ac2a3e46e24bd92a17d797` |
| `zhiqiranxyz/apps/learn/src/server/classroom.server.ts` | `a7edcb6fb7997d4c34455b974b51b784e3bd341ee457e1160efb225e66008dae` |
| `zhiqiranxyz/apps/learn/scripts/fixture-schema.mjs` | `72f5ff58ad35294f0ac943b63a6092838d5bde0f59aa82e6c45335a59cc9dd5c` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md` | `f816ebfb0fbdc461170e6b467230f0fdf1568e8fc6abd5da0cd5149a4d4fec73` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用技术方案.md` | `5a495d0c29075d39bd67835b530fdbc0e3057eff1784ddabd1c8dc8cd9067665` |
| `zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md` | `689dabfd94cd6dfadcb08d5be9defd7a01a91aeafd7ead403885dd14cbbb9224` |
| `zhiqiranxyz/docs/ZhiqiranXYZ线下教学需求规范.md` | `64bd80665ae38ba3416629b58f36ab0ce03e0adb3f18dc269b9c025d48fb2497` |

receipt/Vitest JSON按原始字节保存；log只去除行尾空白并规范末尾换行。原始日志仍在本机.artifacts或/tmp，preliminary摘录明确标注范围。

| 原始文件 | SHA-256 |
| --- | --- |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F04-02/2026-10-29T14-35-22.338Z-48fd003b-5f8c-4fc6-8c68-f1acf0f1a455/www.log` | `53298ed8bcbadec709153df2f15280a990ad4c344f9585b4d20953ec537aa430` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F04-02/2026-10-29T14-35-22.338Z-48fd003b-5f8c-4fc6-8c68-f1acf0f1a455/vitest.json` | `9d2d1bdbdd3c020935e27307bfcf48ca88122f85ac9951556f3e383ee6f89cf5` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F04-02/2026-10-29T14-35-22.338Z-48fd003b-5f8c-4fc6-8c68-f1acf0f1a455/test.log` | `f2c7896b62d4a8ea4633455fbc54feff86b32bdfa0a2e132dbea401362f88cf7` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F04-02/2026-10-29T14-35-22.338Z-48fd003b-5f8c-4fc6-8c68-f1acf0f1a455/http.log` | `f174a9fc69180a2ed542f855e259431c0ef9cd0699fb80abdc0a1d26914cc359` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F04-02/2026-10-29T14-35-22.338Z-48fd003b-5f8c-4fc6-8c68-f1acf0f1a455/check.log` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F04-02/2026-10-29T14-35-22.338Z-48fd003b-5f8c-4fc6-8c68-f1acf0f1a455/receipt.json` | `fe42c2e80acd7bdc7c425528c56011b8b3ae1f708c6fc1237828f5e7d96dba38` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F04-02/2026-10-29T14-35-22.338Z-48fd003b-5f8c-4fc6-8c68-f1acf0f1a455/build.log` | `d40bd77dc7bdb1084b01d128ee470dfcf70ac10c0c1e99f2369e803c0fffa1ed` |
| `zhiqiranxyz/apps/www/.artifacts/f0301/vitest.json` | `f69ecfc4d98fab92ea924d18b74a5abb45539c72716276824d50022e2060ec54` |
