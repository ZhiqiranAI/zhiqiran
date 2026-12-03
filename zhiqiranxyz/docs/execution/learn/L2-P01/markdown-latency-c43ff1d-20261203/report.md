# Learn 私有 Markdown 翻页专项复验

冻结候选 `c43ff1d97ba02f24f52d8e7064064fceb45e69f0` 在上海 G 区开发 ECS 的私有回环环境通过专项复验。**220/220 次有效翻页，整体 P95 135.0 毫秒，阈值 200 毫秒。** 采样于北京时间 2026 年 12 月 3 日 16:10–16:12 执行，使用 `zhiqiranxyztest` 中两节既有的私有合成 Markdown。[原始日志](/Users/anray/Documents/project/zhiqiran/.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261203-p01-markdown-latency-r4/raw/browser.ndjson) · [分阶段统计](/Users/anray/Documents/project/zhiqiran/.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261203-p01-markdown-latency-r4/observations.json) · [回执](outcome.json)

## 长尾定位与修复

原候选 `c4f397a` 的 30 次翻页均成功，P95 815.17 毫秒，17 次超过 200 毫秒。与冷启动重叠的 11 次 P95 为 910.19 毫秒，其余 19 次 P95 为 313.14 毫秒。原始日志只记录整体区间，无法回算服务端和浏览器各段耗时。[原始复验报告](../zero-dispatch-c4f397a-20261203/report.md) · [原始 30 条](/Users/anray/Documents/project/zhiqiran/.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261203-p01-zero-dispatch/c4-pilot-raw-files/browser.ndjson)

旧课节读取进入共有归档写队列并重算完整安全归档。本地对照使用实际归档实现和合成 SQL 驱动。模拟写锁占用 100 毫秒时，旧路径 8/8 成功，写锁等待 P95 106.72 毫秒，执行了 8 次归档快照查询。占用 280 毫秒时，旧路径 8/8 返回 `DATABASE_UNAVAILABLE`，写锁等待 P95 251.11 毫秒。新路径在同一条件下 8/8 完成，归档快照查询为 0。[本地原始对照](/Users/anray/Documents/project/zhiqiran/.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261203-p01-markdown-latency-r4/archive-contention.ndjson)

课节正文每次加载都校验会话，并在 PostgreSQL 强制只读事务内查询当前权益和发布状态。读取绕过归档写队列，查询前后都检查归档身份、待确认提交和恢复隔离标记。浏览器夹具按共享归档的读写顺序执行。写入通过归档完成提交，原件和视频在各自的授权入口处理。

## 同 SHA 实测

各 P95 使用最近秩法。下表计时单位为毫秒，分阶段 P95 分别计算。

| 场景 | 有效 / 计划 | 失败 | 超过 200 ms | 点击到正文 P95 | 服务端加载 P95 | 归档检查 P95 | 归档写锁等待 | 浏览器收到响应到正文可见 P95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 单独翻页 | 110/110 | 0 | 1 | 140.6 | 108.28 | 55.70 | 0 | 18.6 |
| 与冷启动实际重叠 | 110/110 | 0 | 3 | 134.5 | 92.60 | 41.36 | 0 | 33.5 |
| 合计 | 220/220 | 0 | 4 | 135.0 | 104.72 | 51.67 | 0 | 27.8 |

整体会话校验 P95 为 32.03 毫秒，SQL 正文查询 P95 为 16.04 毫秒，点击到发出请求 P95 为 11.8 毫秒。保留了全部 4 次超过 200 毫秒的结果。最慢一次为 421.7 毫秒，其中服务端加载 389.59 毫秒，包含归档检查 116.88 毫秒和正文查询 69.24 毫秒，浏览器收到响应到正文可见为 15.0 毫秒。[长尾样本及分段记录](/Users/anray/Documents/project/zhiqiran/.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261203-p01-markdown-latency-r4/observations.json)

220/220 次获权翻页各触发一次成功的课节 Loader，带回 `private, no-store` 和 `Vary: Cookie`。游客与已登录未获权各有 4/4 个拒绝回执，覆盖两节课的 HTML 和 API，各返回 404 且未返回正文。采样进程退出 0。两次会话注销均回读为失效，临时权益、凭据及回环实例均已清理。账本新增父请求、派发、执行尝试、供应商回执和费用均为 0。[原始角色与注销回执](/Users/anray/Documents/project/zhiqiran/.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261203-p01-markdown-latency-r4/raw/browser.ndjson) · [收尾账本](/Users/anray/Documents/project/zhiqiran/.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261203-p01-markdown-latency-r4/access-after.json) · [运行清理](/Users/anray/Documents/project/zhiqiran/.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261203-p01-markdown-latency-r4/cleanup-loopback.stdout)

首轮在已登录未获权账号的会话检查处停止，220 个计划槽均未启动。直连 Auth 的浏览器探针与登录请求的语言头有差异，Auth 审计查询未找到能确认首轮原因的匹配记录。改用 Learn 同源会话入口后，本地计时夹具通过，随后在新批准的一次性凭据范围内完成补采。首轮退出 1，两个会话和临时权益已清理，账本为零。[首轮原始回执](/Users/anray/Documents/project/zhiqiran/.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261203-p01-markdown-latency-r3/raw/browser.ndjson) · [本地浏览器干跑](/Users/anray/Documents/project/zhiqiran/.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261203-p01-markdown-latency-r4/dry-browser.stdout)

## 门禁与重跑准入

同 SHA G-F 已签收，941 项测试、24 条命令通过。首次完整门禁调用漏设 fixture 模式，失败回执已保全。以显式 fixture 模式从干净候选重跑后通过原生证据复核。[G-F 签收](/Users/anray/Documents/project/zhiqiran/.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261203-p01-markdown-latency-r3/f-native/same-sha-g-f.json) · [原始证据复核](/Users/anray/Documents/project/zhiqiran/.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261203-p01-markdown-latency-r3/f-native/f-review.json)

Learn `linux/amd64` 镜像与实际运行容器均回读为同 SHA。I01 零派发预检绑定实际镜像、配置和目标摘要，从干净候选的 `apps/learn` 执行，退出 0 并返回 `ADMISSION_VALIDATED_NOT_RUN`。正式 I01 和适用 I02 仍待取得同 SHA 回执，G-I 待签收，P01 重跑准入保持 `NOT_RUN`。[镜像制品](/Users/anray/Documents/project/zhiqiran/.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261203-p01-markdown-latency-r4/learn-image-receipt.json) · [I01 准入包](/Users/anray/Documents/project/zhiqiran/.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261203-p01-markdown-latency-r4/i01-preflight/admission.json) · [退出回执](/Users/anray/Documents/project/zhiqiran/.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261203-p01-markdown-latency-r4/i01-preflight/runner.stdout)

下一项由交付执行人制备并核对 `c43ff1d` 正式 I 所需的整包制品。验收执行人在该阶段批准的目标、窗口和派发额度内取得正式 I01 与适用 I02 的同 SHA 回执，签收 G-I 后从干净候选运行 `P --task L2-P01 --validate-only`。[证据文件和 SHA256 索引](evidence-index.json)
