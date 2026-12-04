# I01-03 开发环境材料与准入核对

2026-11-29（北京时间）。候选为 `8d6f6666edd217596cf1991ef110d3b74ae2f2a0`，开发 ECS 为 `i-uf6i1vsrq19akrpa10el`，数据库沿用 `zhiqiranxyztest`。本轮正式准入 `BLOCKED`，I01-03 runner 目标断言执行 **0/3**，原件 GET、HEAD、Range、撤权、续学和导师反馈均为 `NOT_RUN`。执行人为 Codex。 [同 SHA G-F](../attempt-06/main-8d6f666-g-f.json) · [开发交付记录](../attempt-06/resumed-20261128.md)

| 核对项 | 实际结果 | 交接 |
| --- | --- | --- |
| 候选与开发目标 | 复算 G-F 引用的候选、回执和断言 3/3 摘要相符。云助手只读回查退出 0，目标 `current` 的运行键为 `46160878903-1`，清单摘要为 `ec0bdaea4212c88c6a8a5e252258aec84c92ff73e5551fbd6093ef5b7e645d6d`。Learn 与 Auth 均运行该 SHA。 | 复用同 SHA 构建、部署、RDS 私网 TLS 和开发冒烟证据。 |
| 非 ADP 样课 | 《提示词基础》三节母稿及测试任务可复用。候选清单为 `FIXTURE_ONLY`，其中 `formalContent`、`formalAudience` 均为空。开发 Learn 匿名目录查询实际返回 404 `not_found`，范围限该目录查询。 | 课程负责人批准把现有样课用于本次开发验收，或提供替代样课版本、课节及任务。登记允许的测试受众和有效期。 |
| 私有原件 | 合成 PDF `prompt-basics.original` 的候选文件摘要复算相符，16,301 字节，SHA-256 `7768077dceff9d2fce7d06139388720894764728082bda296a74a24791e98e02`。已有该原件的本地测试审批及独立的开发 OSS 通路证据。本次目标原件的批准及绑定待登记。 | 原件审核人与存储负责人给出用途许可、独立审批、对象引用以及目标课节和受众。可批准在专用开发前缀安装现有合成 PDF。执行方回填 `assetId`、`bindingId`、`enrollmentId`、大小及摘要。 |
| 学员与导师 | ECS 实际回读两个独立的封存冒烟身份，凭据文件权限 `0600`。原部署证据覆盖 SSO 冒烟。当前资料未登记对指定样课和原件的学员权益、拒绝/注销账号范围及实际导师指派。 | 身份与课程负责人批准复用现有身份或给出安全引用，指定获权学员、无同一原件权益的拒绝/注销身份，以及导师账号、任务范围和权限期限。 |
| 正式授权 | 现有目标文件为旧候选草案，批准人、操作者、窗口及正式测试身份为空。同 SHA 干净检出运行 `--validate-only`，实际退出 1、`FAIL_CLOSED / MISSING_ADMISSION`。 | 给出可核对的授权引用，或确认批准人、操作者、开始及截止时间。正式 runner 要求在窗口内同时具备 `target-probe`、`readonly-sql`、`test-session-logout`。若需安装材料、绑定权益或导师、提交测试反馈和撤权，逐项确认开发资源与允许动作。 |
| 认证兼容 | ECS 只读回查退出 0，当前 Auth 的 Cookie 名为 `zr_xyz_session_dev`。候选 I01 探针固定发送 `zr_xyz_session`，候选中央 Auth 按已配置的名称读取。 | 沿用该 SHA 跑正式 runner 前，需确认一份兼容且隔离的测试认证配置，重新绑定实际配置摘要。 |

候选的正式 I01-03 runner 登记三项断言，分别为 HTTPS、当前批准原件、SSO 注销。撤权、续学及导师反馈的实际观测另附于同候选业务证据。执行顺序为登记批准的配置及材料，实测原件读取与跨账号拒绝，执行续学和导师反馈，再撤销指定测试原件授权并复测原链接。

### 本轮原始证据

- 在候选 `apps/learn` 运行 `env -i PATH="$PATH" LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01-03 --validate-only`，退出 1，`MISSING_ADMISSION`。 [准入日志](../../../../../../.artifacts/i01-03-20261129/admission-validate-only.log)
- ECS 运行版本、合成身份数量与公开目录只读核对 `t-sh074j089rxoh6o`，回查请求 `01A224D7-B30E-5441-A4D1-30A253A05FBB`，退出 0。 [目标只读回执](../../../../../../.artifacts/i01-03-20261129/ecs-inventory-readback.json)
- Auth Cookie 名只读核对 `t-sh074j0dgan8um8`，回查请求 `01A224D9-23E9-51F8-930C-3E72107DF656`，退出 0。 [认证只读回执](../../../../../../.artifacts/i01-03-20261129/ecs-auth-cookie-readback.json)
