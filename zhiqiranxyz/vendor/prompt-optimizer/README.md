# 内部上游镜像

L2-F10-01，本地内部用途。上游来源为 `https://github.com/linshenkx/prompt-optimizer.git`，固定 `01170aaa4bded3e17d259888552777099799f7a5`（2.13.0）。`upstream.bundle` 保留本地已获得的全部 66 refs 和完整对象历史，所选 HEAD 有 1,022 个提交；不表示同步过远端当前最新状态。文件约 48 MiB，随仓库保存，避免只有一份不可恢复的本地 `.git`。

`source-lock.json` 固定 bundle、原始 pnpm 锁文件、core tree、Node 24.22.1、pnpm 10.6.1 与补丁 SHA256。原始 package/Node/锁文件/上游 LICENSE 独立保存。`patches/0001` 仅缩小隔离构建工作区到 core；`0002` 新增服务端入口，复用正式 PromptService、模板与内存存储，不导出浏览器、模型配置扫描器或自动创建的 SDK。原 core 实现和依赖锁字节不修改。完整根入口仍执行原构建，但不作为平台运行入口。

闭源复用依据：用户于 2026-10-29 已确认 prompt-optimizer 当前及未来版本的闭源授权，见[工具设计](../../docs/ZhiqiranXYZ提示词工作坊与工具应用设计.md)第 1、8 节。此登记承接已确认决定，不重新要求授权，不声称拥有独立法律文件或对第三方代码作重新许可。上游版权/AGPL 声明原样保留；运行产物中 mustache 4.2.0、zod 4.6.7 的 MIT 许可分别随 [THIRD_PARTY_NOTICES](../../packages/prompt-optimizer-adapter/releases/THIRD_PARTY_NOTICES.json)保留。

离线恢复与构建操作见[适配包](../../packages/prompt-optimizer-adapter/README.md)。恢复时设 `upstream` 为原始 URL，push URL 设为 `DISABLED_LOCAL_MIRROR_ONLY`；脚本从 bundle 克隆且从不 fetch 上游，不产生私有托管仓库、远端推送或公开 npm 包。本次不把上游 UI、图像工具、新模型入口纳入平台功能。

第三方许可证、上游版权、内部补丁和项目授权依据分别保留。升级候选必须更改固定来源/补丁/摘要并按受影响任务回归；运行不使用浮动分支、版本范围或自动下载。两候选兼容、历史读取及队列恢复由 F10-03 交付，真实质量、镜像及回退由 I，性能由 P。
