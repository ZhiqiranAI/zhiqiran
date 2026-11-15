# L1-I02-03 D16 十件预制替代基线

候选 `c9ea5a6eda888821c0d81233e736142817e97f4d`。替代基线 `D16-C01-Yanting-Prebuilt-v1` 已冻结，摘要为 `a6102f0ca916570eceeaa3f4b93bf7ed7ed7dec59e92cfe909999b454767a6dc`。L1-I02-03 保持 `IN_PROGRESS`，D16 正式交付和 L1-G-I 均为 `NOT_RUN`。[材料清单](./baseline/manifest.json) · [正式登记](./registration.json)

## 十件交付材料

| 格式 | 成品 | 题证 |
| --- | --- | --- |
| PDF | [M01 开放与游览规则](./baseline/files/M01.pdf) · [M05 栈道关闭公告](./baseline/files/M05.pdf) | Q01、Q08 |
| DOCX | [M02 日间门票与入园](./baseline/files/M02.docx) · [M10 停车收费告示 B](./baseline/files/M10.docx) | Q02、Q07、Q10 |
| TXT | [M03 接驳车](./baseline/files/M03.txt) · [M04 无障碍](./baseline/files/M04.txt) · [M06 十月简报](./baseline/files/M06.txt) · [M07 团队讲解](./baseline/files/M07.txt) · [M08 失物查询](./baseline/files/M08.txt) · [M09 停车收费告示 A](./baseline/files/M09.txt) | Q01、Q03–Q06、Q10 |

保留原 Q01–Q10 问句和编号，另立虚构场景、正文及数值。Q09 以十件完整资料证明库存信息缺失。Q01 保留过期的十月宣传与当日关闭公告的对照，Q07/Q08 保留恰好 1.20 米和 16:00 的边界，Q10 保留同范围的两份停车价格及停止动作。教师题证表单独存放，排除在学员十件清单和 ZIP 之外。新场景与价格须同步到拟发课件、教学答案和 F04 对照。原受控课程仍保留旧基线及原件围栏。[教师专用题证表](./baseline/teacher/Q01-Q10.md)

十件源稿和成品逐项归档 SHA-256。两件 PDF 共三页，文字可提取且页码与段号可回查。两件 DOCX 各一页，可编辑且保留 § 定位，解码内嵌字体后与归档字体字节一致。检查了五页渲染、十件成品与源稿的文字一致性、题号和关键定位。PDF/DOCX 中文使用带 SIL OFL 1.1 的 Noto Sans SC 子集，许可原文和来源归档在同一基线。[许可依据](./baseline/license/authorization-basis.md) · [复核脚本](./verify-baseline.py)

## 本地交付实测

使用冻结候选的 PGlite 和本地对象适配器。用临时测试签名受控导入十件成品和教师表，测试审阅者离线核对固定字节，另一身份发布。未签导入和未完成审批的发布均拒绝。两在课班和一获准结课班逐件取回十件，30 次哈希一致。三份 ZIP 各含十件，逐件核对哈希、大小与 CRC。教师可读取专用表，学员课次列表、直达及打包均拒绝。撤销测试许可后，30 个原件入口、三个旧 ZIP 和新打包请求均拒绝。转换调用为 0。[本地结果](./local-delivery.json) · [逐项事件](./local-events.jsonl)

初次本地运行把分页注释带入课程源块，后续又发现原稿哈希和课程规范化摘要需分别绑定。测试脚本改为用候选现有 Markdown 清洗逻辑入库，保留两次失败回执。最终同批成品通过，候选源码保持冻结。[第一次运行](./first-vitest.json) · [第二次运行](./second-vitest.json) · [通过回执](./vitest.json)

## 正式准入

生成和离线验证授权、材料来源与字体许可已有归档。面向正式班级分发仍需项目负责人确认本清单摘要、目标课程和获准班级，并由独立审核人签认题证、文件字节、教师用途和发布范围。正式登记还需绑定同 SHA 的适用 F Gate、实际环境、时窗与清理范围。现有 RV04 正式入口限定 D02 的两版 PDF 换源，D16 十件交付须独立登记适用入口。当前正式字段留空，非生产 RDS/OSS 本轮未连接。[正式登记](./registration.json)

既有回执已按摘要核对，A 批未重跑，ECS、在线转换和 D1-0 继续后置。[历史回执索引](./retained-evidence.json)
