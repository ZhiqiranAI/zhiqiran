# 候选指纹

父HEAD `07c981e19d8c6b98735419f266afe7bf1f2e0b29`，main起点clean；回执dirty=true表示本次候选，代码/文档/证据在同一提交，不循环写自己的提交SHA。

最终源摘要 `44e26f7f963cff321d8bc48e40e5a92ce271b715200e055ba8b69be54e38bb49`。[回执](./runner/receipt.json)包含source/config/lock/fixture/suite摘要；[逐源码](./raw-source-digests.json)、[视检及PNG摘要](./visual-review.json)、[产物与来源](./artifacts/generation.json)、[四包校验](./archive-review.json)。

根锁与父提交逐字节一致；新增独立子路径不影响www。meta-check.mjs重核源码、配置、锁、255测试、40HTTP、17/114任务、38包、9Gate、链接及授权范围。完整变更见[changed-files.json](./changed-files.json)，历史证据未改。
