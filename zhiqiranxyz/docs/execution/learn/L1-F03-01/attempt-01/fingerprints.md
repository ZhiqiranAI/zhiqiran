# L1-F03-01候选与证据指纹

输入分支main，输入HEAD `fd3d454ae9a6c66c038a7ef1d579ece7afe1c79b`，输入clean；运行验证时dirty=true，为本任务实现候选，不以输入SHA假冒已提交实现。最终实现提交由Git记录，验证后仅补文档/证据，源码与配置一致性在提交前复核。

releaseScope `L1-course-configuration-draft-public-synthetic`；adapterMode=fixture；Node v24.12.0；机器回执PASS_F_CONTROLLED，Gate NOT_RUN。无真实环境/模型；未生成镜像或执行部署；Flow仍关闭；环境白名单/非回环TCP、DNS与UDP拒绝，dotenv禁用。无独立人工验收人，Codex实现并自检。

源码摘要（由runner按路径+文件摘要稳定排序，排除生成路由和Markdown）：`1fa4eed542d9456d479ea9988b75d6a90329822dc816635e857573914b39c235`；包含learn src/tests/scripts/db/deploy/content、core课程契约及www src/scripts。包与工具链配置各自摘要见[机器回执](./runner/receipt.json)；两份合成工作稿集合摘要 `61285aa45b539d36e69c1e66a1c2686f8b5db4846a8b25adef132b038adc7952`。www现有Skill服务测试仍为受控本地测试，不表示外部工具运行或真实云可用。

## 关键内容、规则与配置

| 文件 | SHA-256 |
| --- | --- |
| `pnpm-lock.yaml` | `5197dc1e3e432bdfac027ea7df7e718708d814c16e4fb78c8034a9f6713e7a14` |
| `zhiqiranxyz/packages/core/package.json` | `7e13f0b3c44a2786b9c88feebc196935a36997117bd997445012c3456b304af1` |
| `zhiqiranxyz/packages/core/src/courses/contracts.ts` | `cade747b2b3b3c3a84220899310995effd727a3a2120cd0c96ec77704d642e02` |
| `zhiqiranxyz/packages/core/src/courses/public.ts` | `07b1fc669db1b0bb31cfc1b016199c8656b561219a536934d67444e7c44c3b48` |
| `zhiqiranxyz/apps/learn/content/fixtures/sample-inquiry.json` | `9dadad88296a38748866a45807a0edbb02917d5c8e67146766bd6f3e2d2b193a` |
| `zhiqiranxyz/apps/learn/content/fixtures/sample-planning.json` | `b4cd620e272f7f589b88154716c958ce09529af2272224fea54c171841e92f22` |
| `zhiqiranxyz/apps/learn/src/content/safe-markdown.tsx` | `6394e384240221f8490eb5f18cbddeddbd1941ac00281dbec5a7d4d25a11e1db` |
| `zhiqiranxyz/apps/learn/src/server/courses.server.ts` | `54c2ea98025c9c364602c5ae70f2216bd4e11ac405b0ab0fbbbd61ccfba1f8a1` |
| `zhiqiranxyz/apps/learn/db/initialization/003-courses.sql` | `168041dd34214413bdfc0b01a858f21439117ed49be66286c216e9b4ee044ce4` |
| `zhiqiranxyz/apps/learn/db/initialization/permissions.sql` | `506060a62e84c3d283f3c64c93eb884ba35d2e04eb1f7459f74fce27baca162d` |
| `zhiqiranxyz/apps/www/src/core/courses/public-catalog.json` | `03bc0bcfb0cfabedf23ac750271963c1ccd0bfde966fb0815ec359777c45c8c7` |
| `zhiqiranxyz/apps/www/vite.config.ts` | `bf5b0335fb23fd9c3b761dbe5d983e36120b3848e476ffbe98823be750f92148` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md` | `69ea9fb901bc72459df2d4f73bc2a752c643a352e2f3232cdbae559abe59e612` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用技术方案.md` | `e5bf8ec4524e184455a0d88a6ba8fc75cc2c3d3da0597014412313d0cdf9cddb` |
| `zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md` | `689dabfd94cd6dfadcb08d5be9defd7a01a91aeafd7ead403885dd14cbbb9224` |
| `zhiqiranxyz/docs/ZhiqiranXYZ线下教学需求规范.md` | `64bd80665ae38ba3416629b58f36ab0ce03e0adb3f18dc269b9c025d48fb2497` |

## 原始本机产物

归档log仅统一行尾空白；机器receipt与Vitest JSON按原字节复制。以下摘要对应未规范化的原始本机产物，本机.artifacts仍保留；归档本身可由Git校验。

| 原始文件 | SHA-256 |
| --- | --- |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03-01/2026-10-29T11-59-23.709Z-6c06c506-ffbe-409a-998f-398fef7103f1/build.log` | `4b206fce629a4ced25c5e9fb3de7bf00b90e48121888a2508a464c841fb65b49` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03-01/2026-10-29T11-59-23.709Z-6c06c506-ffbe-409a-998f-398fef7103f1/check.log` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03-01/2026-10-29T11-59-23.709Z-6c06c506-ffbe-409a-998f-398fef7103f1/http.log` | `d83af381be6f5827944ca33c424e51b67a267f34c46df31a05f43aadce161480` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03-01/2026-10-29T11-59-23.709Z-6c06c506-ffbe-409a-998f-398fef7103f1/receipt.json` | `64673a451ac3215ab8fe560760f8c89ede6d35e5489154615b3fe238f87b424d` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03-01/2026-10-29T11-59-23.709Z-6c06c506-ffbe-409a-998f-398fef7103f1/test.log` | `ab601c56146a56fcb4c43c5273c661f4b8b08e680377e4ccce88e67bab6dbdbc` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03-01/2026-10-29T11-59-23.709Z-6c06c506-ffbe-409a-998f-398fef7103f1/vitest.json` | `95c1ee5f4ec764f5f83491baaec3a2205794ccd7fe8d6f8b81355cde3e376010` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03-01/2026-10-29T11-59-23.709Z-6c06c506-ffbe-409a-998f-398fef7103f1/www.log` | `c8c60499dcc71f2b58c125194ce13e90610bf97c4d0c4de10fac05aacfb9708a` |
| `zhiqiranxyz/apps/www/.artifacts/f0301/vitest.json` | `b1702604d8737d876862fabe8f73cc37c8d42917591847307a905242519e7296` |
