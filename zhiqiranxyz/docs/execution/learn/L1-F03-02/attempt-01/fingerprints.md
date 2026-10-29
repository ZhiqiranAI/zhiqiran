# L1-F03-02候选与原始证据指纹

日期2026-10-29（Asia/Shanghai）；输入main/clean，HEAD `6e9a213774bb2d50a283b89518cc13b3d2857691`。runner验证为dirty实现候选；最终提交由Git记录，测试后只补文档和证据，提交前复核源码/配置一致。releaseScope=`L1-course-review-atomic-publish-controlled`，adapterMode=fixture，Node v24.12.0，镜像未构建，真实环境/模型/生产凭据未使用，Gate NOT_RUN。

源码摘要 `34713177ea3db7c7eaac14846d531b4ba188e6fa4e89c6affa2fdac574a05e76`，覆盖learn src/tests/scripts/db/deploy/content、core课程契约和www src/scripts，排除Markdown与生成路由。fixture集合摘要 `74b8936fe8cb8862a18472509d90ffd09c6722b7a882eba02ce1386a162e0945`，配置与根锁摘要逐项见[receipt](./runner/receipt.json)。两份固定字节夹具仅为本地协议材料，input/output各自按实际字节计算SHA，output未由转换器生成；没有真实教材或真实审批证明。模型/费用数据不适用。

## 来源、内容、规则与配置

| 文件 | SHA-256 |
| --- | --- |
| `pnpm-lock.yaml` | `5197dc1e3e432bdfac027ea7df7e718708d814c16e4fb78c8034a9f6713e7a14` |
| `zhiqiranxyz/packages/core/package.json` | `7aad0a2b1d825b646622730fe838cd4cb540ad9e3a7d217b3bd0343b4293d3a8` |
| `zhiqiranxyz/packages/core/src/courses/publishing.ts` | `78ddc9f4d997bd7b0e12c99abb22f51e70b14ab7b36339b5efeffa34595dafa8` |
| `zhiqiranxyz/apps/learn/db/initialization/004-publishing.sql` | `5a45528566126b02b5d07039bf5cf9b9abd88775c4d7f52c568946d3a8b06bf4` |
| `zhiqiranxyz/apps/learn/db/initialization/permissions.sql` | `9fe5c2c0579f24ee03cd5ba35d40311ecc981fbcd79e0dc98a7b98eaf7f3b0bd` |
| `zhiqiranxyz/apps/learn/src/server/publishing.server.ts` | `547491093457ad55d9051eb64f1df4e93a2ff0e38eceab12129f11c74e36d046` |
| `zhiqiranxyz/apps/learn/src/publication-panel.tsx` | `8479539a6f55016b89f6e8d3fc3f32930906688d3dbd1117465c5f9ae21508de` |
| `zhiqiranxyz/apps/learn/content/fixtures/publishing/input.txt` | `ca8f117440fd437b23dcd3eb6380ead5aff0a4bdb4352ff7dd851dd4c78d61a1` |
| `zhiqiranxyz/apps/learn/content/fixtures/publishing/output.txt` | `49c4d0952c81f47534d2d02ed8dd0eb14b8913a8adefecdfb3f680671fb5a271` |
| `zhiqiranxyz/apps/www/src/core/courses/public-catalog.json` | `03bc0bcfb0cfabedf23ac750271963c1ccd0bfde966fb0815ec359777c45c8c7` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md` | `4e2ec17d8ac15b3083e7505276744be1686f4c80244602450c05fe4d8f31124e` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用技术方案.md` | `420e437a94af2942f9b1c54ce16f7298f53c3fef336b8628546bb3271360b048` |
| `zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md` | `689dabfd94cd6dfadcb08d5be9defd7a01a91aeafd7ead403885dd14cbbb9224` |
| `zhiqiranxyz/docs/ZhiqiranXYZ线下教学需求规范.md` | `64bd80665ae38ba3416629b58f36ab0ce03e0adb3f18dc269b9c025d48fb2497` |

## 未规范化的本机runner原始产物

机器receipt/Vitest JSON按原字节归档；log仅规范化行尾空白，原始本机.artifacts仍保留。以下摘要属于原始文件；归档由Git校验。

| 原始文件 | SHA-256 |
| --- | --- |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03-02/2026-10-29T12-49-39.434Z-e039907d-d573-4451-82c5-6261000edb97/build.log` | `f9aa65f6e54224d3e1afc9f6503742e2db383676fe62a878d97e3cac0e2fcd08` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03-02/2026-10-29T12-49-39.434Z-e039907d-d573-4451-82c5-6261000edb97/check.log` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03-02/2026-10-29T12-49-39.434Z-e039907d-d573-4451-82c5-6261000edb97/http.log` | `a61f7abdb476f83578a9c96fb35e7b477246d0e0ab56896b407f6bd7db40e0c6` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03-02/2026-10-29T12-49-39.434Z-e039907d-d573-4451-82c5-6261000edb97/receipt.json` | `8f5997117db8d0a605037d5383e2ae2ddeb39f19a5194708ddca69a04aa6c3c2` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03-02/2026-10-29T12-49-39.434Z-e039907d-d573-4451-82c5-6261000edb97/test.log` | `97785b657f2f214d4e768112279e21d7c89fa019987db5ccd25624eb36e6efc6` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03-02/2026-10-29T12-49-39.434Z-e039907d-d573-4451-82c5-6261000edb97/vitest.json` | `da9cc35ee454d78585ad3c858b81061ef60031ac92488fb1b9f2c92a8df9b267` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03-02/2026-10-29T12-49-39.434Z-e039907d-d573-4451-82c5-6261000edb97/www.log` | `606f1978ae72fe71ade70ff218c9bbcc59972a05e7b630d4a611bab452c2b2e7` |
