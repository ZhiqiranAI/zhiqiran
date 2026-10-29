# L1-F03-03及F03整包候选与证据指纹

日期2026-10-29（Asia/Shanghai）。输入main/clean，HEAD `bd0ef006a13ce01ae3102d30b425e2d6e87128cf`；验证时dirty=true，为本任务实现候选，最终代码/证据提交由Git记录。stage=F，releaseScope=`L1-course-configuration-review-arrangement-current`，adapterMode=fixture，Node v24.12.0；无真实云/模型配置、镜像或外部发布。原01/02证据原样保留，最终整包实际复验它们全部已登记断言。

源码摘要 `191780cf5b6b23c21a8899ed8877b3df9bf4f1593c3d568a2c1cbd921d7aa61e`；fixture集合摘要 `372c41678f1e0fa8c6f9b7216a9d4af880dcbf117fc93b0f05fe58e90becf1ca`。源码范围为learn src/tests/scripts/db/deploy/content、core课程契约和www src/scripts，排除Markdown与生成路由；配置/锁逐项摘要见[机器回执](./runner/receipt.json)。验证后仅补文档与证据，提交前核对源码/配置仍一致。

固定PDF/ZIP为本地协议字节夹具：PDF含合成占位文本，ZIP固定包含该PDF与input.txt，不是实际教材转换或实际打包服务的验收。运行时依赖完整性由受信生产者的声明清单约束，本测试显式登记实际字节SHA与来源依赖；不声称自动识别任意压缩包隐藏内容。正式功能/教学/容量/试点确认未产生，沿用02合成本地准入分支测试。

## 内容、来源、规则与配置

| 文件 | SHA-256 |
| --- | --- |
| `pnpm-lock.yaml` | `5197dc1e3e432bdfac027ea7df7e718708d814c16e4fb78c8034a9f6713e7a14` |
| `zhiqiranxyz/packages/core/package.json` | `c0bf2499301f8016fec513e6018599b7d3807b11f71fce24cfde211c939ad928` |
| `zhiqiranxyz/packages/core/src/courses/contracts.ts` | `2664b9469db5ef38ea197842510f5b448818f7423e3ca409ba89ce7230fff009` |
| `zhiqiranxyz/packages/core/src/courses/arrangement.ts` | `d052c7cedd799af77b9ca278155b033345a2261fa60194f0f31ce6d2699c9dcb` |
| `zhiqiranxyz/apps/learn/db/initialization/005-arrangement.sql` | `2de27f551e5cbe4df5c925bf2e2f991d63f777091dd65b6c8c0b9b41a1baeac6` |
| `zhiqiranxyz/apps/learn/db/initialization/permissions.sql` | `634b776936dd8a159c64464ed6786c7b64211ba88222a292c74f38ae93f98b5d` |
| `zhiqiranxyz/apps/learn/src/server/arrangement.server.ts` | `0006c42d260d8393e9afb4cbe88ed0e0cff849e12e5763ad6c1eca5dd46cb338` |
| `zhiqiranxyz/apps/learn/src/server/courses.server.ts` | `5fb01c066069e556bc47a3debd2c95e90dd8ec98a6b4b0434f2bf7c39953b7dd` |
| `zhiqiranxyz/apps/learn/content/fixtures/publishing/derived.pdf` | `d9eb2f3a0227cb3cb8d49cf74eaab28b03c5be6f689eef55262f708645cc0d7a` |
| `zhiqiranxyz/apps/learn/content/fixtures/publishing/bundle.zip` | `062189d3c9d9217d423c6e4eedda7e729382885e65692823c8c202c5679fb2ed` |
| `zhiqiranxyz/apps/www/src/core/courses/public-catalog.json` | `03bc0bcfb0cfabedf23ac750271963c1ccd0bfde966fb0815ec359777c45c8c7` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md` | `d512a1060a7d9c164649291ee7e1f7bfc0fd3a31513a36d91985820a121e0011` |
| `zhiqiranxyz/docs/ZhiqiranXYZ学习应用技术方案.md` | `a337ed99442c42c546d3f859756945d6c3df0f2edf5a23c329f6b3960b7801be` |
| `zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md` | `689dabfd94cd6dfadcb08d5be9defd7a01a91aeafd7ead403885dd14cbbb9224` |
| `zhiqiranxyz/docs/ZhiqiranXYZ线下教学需求规范.md` | `64bd80665ae38ba3416629b58f36ab0ce03e0adb3f18dc269b9c025d48fb2497` |

## 本机原始未规范化日志

receipt和Vitest JSON按原字节归档，log仅规范化行尾空白；原始本机.artifacts仍保留。下表为原始文件摘要，归档由Git校验。

| 原始文件 | SHA-256 |
| --- | --- |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03/2026-10-29T13-32-59.974Z-4b7479a3-f381-4df7-8a5c-8d725900bf23/build.log` | `5e7fad9b47401e72e82f3b263d2b5e583032c5fe5edc4d65f1f4dad3a42bd0dd` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03/2026-10-29T13-32-59.974Z-4b7479a3-f381-4df7-8a5c-8d725900bf23/check.log` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03/2026-10-29T13-32-59.974Z-4b7479a3-f381-4df7-8a5c-8d725900bf23/http.log` | `4f3d40d3af5be1f539ea1f14cc624754a1533dce678f36339f46d060efd24fdd` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03/2026-10-29T13-32-59.974Z-4b7479a3-f381-4df7-8a5c-8d725900bf23/receipt.json` | `afd4dd6aad68e0a34ccbc94fe66a2232b733c5c15c5c73607274b5a495d7854b` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03/2026-10-29T13-32-59.974Z-4b7479a3-f381-4df7-8a5c-8d725900bf23/test.log` | `a32472cc8902293ebfacb88ee5acc235a7c28aaa0c9983bb0b49a2d32a29bc5d` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03/2026-10-29T13-32-59.974Z-4b7479a3-f381-4df7-8a5c-8d725900bf23/vitest.json` | `123a95894c93e3875d000042c75b02a225d26843692e3b9ac8c8f40862e5a01c` |
| `zhiqiranxyz/apps/learn/.artifacts/verify/L1-F03/2026-10-29T13-32-59.974Z-4b7479a3-f381-4df7-8a5c-8d725900bf23/www.log` | `41258b822241d67f645f7cd409a474e873a804409a9397cb41b9cf49a30d49c3` |
