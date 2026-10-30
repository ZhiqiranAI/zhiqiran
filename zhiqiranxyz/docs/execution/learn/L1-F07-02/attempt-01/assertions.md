# L1-F07-02 断言追踪

| ID | 当前执行证据 | 判定 |
| --- | --- | --- |
| F0702-EDITION | 26资源/34绑定/六课节、独立三Word、21原始SHA及来源依赖；10原格式用途实际审批 | PASS_F_CONTROLLED |
| F0702-D02 | V0保存文件；所有有效学员分别核对；明确发放前M04拒绝；发后HEAD/Range/GET原SHA | PASS_F_CONTROLLED |
| F0702-BRANCH | X01地点缺失专用输入；先判断/询问再R01；正常/X02/X03/另一班错上下文拒绝 | PASS_F_CONTROLLED |
| F0702-D16 | 十原件及Word逐件GET；实际后台ZIP、标准unzip解包核11件SHA/范围/权利声明 | PASS_F_CONTROLLED |
| F0702-REVOKE | 成员撤销/恢复、重登、课次关闭/重开不复活旧阶段发放 | PASS_F_CONTROLLED |
| F0702-AUTH | 错角色/班级/检查项/文件参数、旧policy拒绝；保存事实仅由教师登记 | PASS_F_CONTROLLED |
| F0702-POLICY | 同请求复用；教师授权撤销后旧请求不放行；当前内容变化退役所有检查事实 | PASS_F_CONTROLLED |
| F0702-ROLES | 实际permissions.sql；Web/Worker无边界表及before帮助函数调用权 | PASS_F_CONTROLLED |
| F0702-HOLD | real/关闭准入拒绝；正式候选42501；原格式候选审批捷径拒绝；scope删除拒绝；原来源无当前发布 | PASS_F_CONTROLLED |
| F0702-UI | 教师保存文件名/SHA/自述提交独立record_checkpoint，CSRF；前置未满足发放按钮禁用 | PASS_F_CONTROLLED |
| F0702-HTTP | 专用新库/实际HTTP三角色；D02先V0后M04、分支HEAD拒绝、D16清单及PNG角色隔离 | PASS_F_CONTROLLED |
| F0702-BROWSER | 本地Chromium实际教师检查表单及学员X02 SSR/水合、无R01/地点C；外部请求0 | PASS_F_CONTROLLED |

正式runner共281/281（包含既有回归），www21/21；原44组及新4组HTTP/浏览器均执行。全部适用F断言仅限当前摘要，不代表真实云、工具语义质量、真实学员复做/教学或Gate通过。只在最后一次完整runner之后形成当前结论，failed-runs中的失败保持失败。
