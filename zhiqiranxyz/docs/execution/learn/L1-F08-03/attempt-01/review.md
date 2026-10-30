# L1-F08-03及F08整包：线下收口与候选冻结

结论：`DONE / PASS_F_CONTROLLED`，F08整包DONE，L1-F01—F08八包/24子任务受控完成；[冻结候选](./runner/l1-candidate.json)为`FROZEN_F_CANDIDATE_ONLY`。九个网站Gate与课程G0—G4仍NOT_RUN，L1-G-F为NOT_ASSESSED；下一可执行是L1-G-F审查，不自动启动I或L2工具。

先将代码提交到不可变源码`52e4ab1ad5275acf1b76a6d084c40ee48952c8e9`，再执行全量F08，最终源摘要`a4a97f45c14195695fcf2165477c844a891c5222af5950f8a63602f166633448`。本轮[回执](./runner/receipt.json)保留dirty=true，冻结617份代码/配置/锁/SQL/内容/共享依赖/公开消费者输入均核对源码提交字节；dirty只剩文档/证据，不通过改dirty字段伪造干净树。后续证据提交不被写成受测SHA，源码变化必须重新执行对应候选。

没有连接真实云、读取生产凭据、调用真实计费模型、构建/拉取/推送镜像、执行Flow/ACR/SAE、外部发布或下一任务。没有自动审批拒绝。

## 实现与实际证明

- 新`acceptance/l1-closure.json`规定L1发布范围、9项RV的当前运行时test文件/名称选择器、具体I/P/RELEASE责任任务。`l1-closure.mjs`验证完整运行后才一次写入冻结JSON；`freeze-l1-candidate.mjs`只读复验源码、原始文件、完整测试和未验定义，拒绝直接改汇总数据。新增10项汇总器/负例测试独立于既有325项业务回归。
- F08整包正式注册01/02/03文件/断言并集，运行所有L1 F文件及www。冻结检验每个已登记L1包的非空实际文件；未实现I/P/RELEASE和L2工具继续拒绝。F01规范证据只以ORIGINAL_SCOPE_ONLY及文件摘要保留，不重绑为本轮业务PASS。
- 同轮verificationId传入受控子进程，主HTTP、独立样章编排/教材、运营/个人数据及原生恢复回执必须一致；来源SHA/源摘要、五步命令退出码和准确分母均核验。过期.artifacts不能补缺执行。受控角色ZIP和本人导出实际字节也与回执匹配。
- [9项RV切片](./rv-f-slices.json)逐项提取当轮passed业务测试名，覆盖直调与CSRF、SSR/hydration/分支、A-B-A/新批、旧派生件、候选冲突原子性、跨科目共享回收、PNG预览与转换失败、任务委托/取消/重启、范围/门禁/兼容回滚。汇总器的合成输入测试不替代上述实际业务执行。
- 六条组合旅程分别为编辑审核当前内容、班级邀请及分时发放、角色讲义/投屏、批准原件HEAD/Range/ZIP、D02先V0后M04/D06分支/D16原件、账号生命周期及收紧恢复。证据来自同一轮的多个独立身份/SQL上下文，不冒充一个跨全部场景的单一长会话；**58组HTTP/浏览器、新增浏览器检查0**。
- [41项未验清单](./pending.json)：18个RV真实I/P切片、9项资源/部署/SQL/性能/恢复/正式准备、原14项真实工具/独立复做/试讲等P定义。各项保留assertionId/sourceTask/targetStage/targetTask/status/missingPrerequisite，全NOT_RUN；原14定义含完整requiredEvidence，未编造操作人、教师、学员或独立签认。F01原48项历史移交表保持原范围和字节，不能将本次41条称为全平台义务总量。
- L1仅线下范围、公开发现及已有个人数据/运营；共同模型保留无班自学和个人上下文。线上自学发布、工具、教练、成果评价和认证能力均未放行，原教材发布权UNKNOWN及真实教学P结论未改变。

[使用说明](../../../../../apps/learn/acceptance/README.md)、[逐项断言](./assertions.md)、[最终复核](./final-review.md)、[完整变更清单](./change-files.json)。

## 命令与结果

仓库根：

| 命令 | 实际结果 |
| --- | --- |
| `node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F08` | check、learn **335/335（44文件、0失败/跳过/todo）**、build、**58组HTTP/浏览器**、www **21/21/check/build**均exit0；冻结成功 |
| `node zhiqiranxyz/apps/learn/scripts/freeze-l1-candidate.mjs zhiqiranxyz/docs/execution/learn/L1-F08-03/attempt-01/runner` | [只读复验](./frozen-check.json)通过：617输入、准确源摘要、9RV/41未验、原始证据不变；Gate NOT_RUN |
| `node zhiqiranxyz/docs/execution/learn/L1-F08-03/attempt-01/verify-frozen-mutations.mjs` | [5项实际封存后反例](./frozen-mutation-results.json)全部非零拒绝：篡改测试汇总、未验状态、发布范围、源码摘要、实际角色ZIP字节；另计，未混入335分母 |
| `node zhiqiranxyz/docs/execution/learn/L1-F08-03/attempt-01/meta-check.mjs` | 源码/617输入、回执/原日志摘要、RV/未验、私有来源/历史不变、文档状态/链接及提交范围核对通过 |
| `git diff --check`、`git diff --cached --check` | 通过；仅原始runner日志按证据目录.gitattributes保留原始字节，不关闭源码diff或检查 |

专项在apps/learn执行：`env -i HOME="$HOME" PATH="$PATH" LEARN_ADAPTER_MODE=fixture LEARN_LOCAL_FIXTURE=1 NODE_OPTIONS="--import=$PWD/scripts/fixture-guard.mjs" node node_modules/vitest/vitest.mjs run --config vitest.config.ts tests/l1-closure.test.ts tests/runner.test.ts`，17/17通过。最终整包只有一次正式执行，未以失败/空套件跳过换取通过。受控负例预期FAIL_CLOSED不是业务回归失败；既有构建chunk体积提示保留，不改阈值。

冻结引用的是原始日志字节，`runner/*.log`不可规范化；Git将其作为原始二进制证据，人工阅读用[readable](./readable/runner/)。原始日志另存[raw-logs.tar.gz](./raw-logs.tar.gz)，可读副本仅去ANSI/控制符/行尾空白与多余末尾空行，[格式与摘要](./log-format.json)逐项核对，不重写候选bundleFiles哈希。测试JSON、原回执和实际交付字节不改。

## 状态、风险、Gate与下一步

本任务开始即有5个并行认证规划文档脏改动。工作区保留并同步本任务状态；提交只含基线上的F08-03文档快照，见[文档输入](./document-inputs.json)、[原有文件摘要](./preexisting-worktree.json)。提交版计划v2.3.26/技术2.1.22，114任务中24DONE/90未开始；工作区扩展版另有126项，24DONE/102未开始，不能混用分母。原67来源、独立学员版、Word/PDF及历史证据字节不改。

真实统一账号事件/注销、RDS权限/多连接/前向SQL、OSS最小身份/刷新/回收、Linux/SAE隔离转换端、独立持久归档/共享协调、Node22/镜像/Flow/ACR/SAE、真实探针/发布单/混合版本回滚、性能/调度/备份RPO/RTO均未验证。素材平台发布权UNKNOWN；独立教师/学员、真实外部工具、独立复做和试讲及实名容量/交接仍待验；已下载离线字节无法远程收回。本机合成过程不是生产/教学准入。

下一可执行 **L1-G-F审查**：核对F01—F08全部交付、正式实现完整性、准确源码/原始证据、责任/审查与未验移交，再决定Gate。当前九个Gate均NOT_RUN，L1-I01与L2-F09-01仍受G-F约束；本次不自动授予，也不执行需要真实凭据或外部授权的下一阶段。
