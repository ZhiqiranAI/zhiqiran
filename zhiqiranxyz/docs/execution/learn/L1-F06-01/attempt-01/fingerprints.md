# 候选与指纹

- 父HEAD：`7ad1d8a9db854d947217ebd0a12935c49b177e9b`，main起点clean。运行回执dirty=true表示本轮候选改动，源码/文档/证据随同提交，不循环写自身提交SHA。
- 最终F源码摘要：`b29cdda6285b286b65ab02c332ec03c2b89ae1068a6e4b892f11d0036f551d2a`。
- 根锁摘要：`5197dc1e3e432bdfac027ea7df7e718708d814c16e4fb78c8034a9f6713e7a14`；与父提交逐字节一致。
- [runner/receipt.json](./runner/receipt.json)包含配置、fixture与断言集合摘要；publicConsumer=true，含www消费者。源码算法与runner一致，排除Markdown和生成路由，生成路由由类型检查/构建/实际HTTP覆盖。
- [raw-source-digests.json](./raw-source-digests.json)列逐源码SHA；[visual-review.json](./visual-review.json)列五张实际截图SHA。
- `node zhiqiranxyz/docs/execution/learn/L1-F06-01/attempt-01/meta-check.mjs` 重核源码/配置/锁、测试、浏览器/HTTP、114任务/38包/9Gate、当前改动范围、文档链接和diff空白。
- 历史F01—F05证据未修改；[changed-files.json](./changed-files.json)是本提交完整改动清单，新增证据只在本attempt。
