# D16 第一在课班旧原件撤权首次执行

候选 `9e2ba9628bdeb63bf1bfb9e8f9c20a050a71f16c`，沿用已签认的 D16 岩汀谷基线和原同 SHA F Gate。独立窗口为北京时间 2026-11-14 10:48:37 至 11:18:37，清理截止 11:53:37。[准入](./admission-check.json) · [资源](./resource-scope.json)

业务断言为 `NOT_RUN`。范围缩减后执行器仍要求三套业务对象凭据，实际按登记提供两套，校验失败。执行器在创建业务运行目录及发出业务请求前停止。候选应用与材料未修改。[执行日志](./live-run.log) · [回执](./receipt.json)

清理为 `PASS`。十个 OSS 键均确认不存在，临时 RDS、RAM 和本机资源已清理，三组 STS 只读请求均返回 403。[OSS](./oss-cleanup-1.json) · [资源操作](./operations.jsonl) · [STS](./retired-oss.json) · [本机](./local-cleanup.json)
