# 三样章实际发布物（L1-F07-03）

仅本地受控审阅，LOCAL_CONTROLLED_ONLY / UNKNOWN_RELEASE_RIGHTS。原67来源与F07-02稿件不修改，禁止据此对外发布。以下均为真实PDF，不是后缀伪装；平台逐文件/用途授权、逐块源依赖和独立批准后才能交付。教师讲义和每页口述备注属于teacher，学员上屏独立提取，不能互相降级。

来源D02 33页、D06 32页、D16 30页，共95页/逐日420分钟；另有X01的R01单独回复页，共96投屏页。18课件PDF每件≤10页、6份学员指导及3份完整教师讲义共27件121页。每页上屏文字与教师讲述/互动/视觉/讲评分开保存在manuscripts，publication.json固定来源ID、SHA和阶段映射；generated.json固定配方和真实字节。教学计划是来源安排，实际教学分钟未测。

D02初始P01—12/P14—27，P13在C环节；P28—29在M04环节，P30—33复盘另发。P28原本20分钟包含6分钟V0与14分钟更新：先用初始指导完成V0，教师核对后再发包含P28的课件；不把先后发放延迟算成额外教学分钟。D06正常P01—24，X01—X03分别P25/P26/P27，每次关闭前分支并重置基线；R01只在X01保存询问并核对后另发；P28—32在正常复盘环节。D16初始P01—26，P27—30复盘另发。学员不能通过整本PDF预读后发页。

9份文件清单由当前62资源生成：六课节初始学员清单及三日教师清单，含原格式、字节、SHA、角色和环节。学员清单只列初始项、不泄露后发答案，后发清单以当前下载界面为准；教师清单覆盖本人教学用途。setup显式保存实际清单到`.artifacts/publication-cli/file-lists`；受控演练ZIP中也含对应真实清单。D16复盘后17项按16+1选择生成，不放宽16件上限。

从仓库根执行：`node zhiqiranxyz/apps/learn/scripts/run.mjs build`、`node zhiqiranxyz/apps/learn/scripts/build-sample-publication.mjs`、`node zhiqiranxyz/apps/learn/scripts/setup-sample-publication.mjs`；setup仅新专用fixture、初始六课次关闭。`freeze-teaching-checklist.mjs`固定14项P定义与当前源/产物SHA；真实工具、独立复做、试讲全部NOT_RUN。原稿中的工具版本/外部参考为来源历史，本轮未连接或核实其当前可用性，P须按实际环境预检。

| 文件 | 类别 | 受众 | 课节 / 环节 | SHA256 |
| --- | --- | --- | --- | --- |
| [D02-教师讲义.pdf](./content/private/fde-publication/files/D02-教师讲义.pdf) | handout_pdf | teacher | d02 / initial/teacher | 2d824522f3f123f077604d2e3781a75f8ac64344793b93ab14299e9dfeae7176 |
| [D06-教师讲义.pdf](./content/private/fde-publication/files/D06-教师讲义.pdf) | handout_pdf | teacher | d06 / initial/teacher | ef6f248eef36929428a312cadb39fb9397f6be32201c59aa167362238e318e51 |
| [D16-教师讲义.pdf](./content/private/fde-publication/files/D16-教师讲义.pdf) | handout_pdf | teacher | d16 / initial/teacher | f35cd375bc593908040f2ffc3f4d3f1a322499fc003e8b1af828e740d83350ce |
| [D02-initial-课件-1.pdf](./content/private/fde-publication/files/D02-initial-课件-1.pdf) | slides_pdf | learner | d02 / initial/teacher | ed042b8e2e118aaa693f2ea198903e103f2ba234855265f4b941925edd4784da |
| [D02-initial-课件-2.pdf](./content/private/fde-publication/files/D02-initial-课件-2.pdf) | slides_pdf | learner | d02 / initial/teacher | 02798176e30393fbc6755424e369b3512f67cf3af2f2141081c5f866ad83355f |
| [D02-initial-课件-3.pdf](./content/private/fde-publication/files/D02-initial-课件-3.pdf) | slides_pdf | learner | d02 / initial/teacher | f648ab5faff3698d878cd0cddb7a0969980ead3b307d5545f9c4c701ff99fbd4 |
| [D02-学员指导.pdf](./content/private/fde-publication/files/D02-学员指导.pdf) | guide_pdf | learner | d02 / initial/teacher | c78622b4731a52c484ccbab2d5bb7c9b7b56b342d246d3ab186f8a1e6ded2bda |
| [D02-d02-c-课件-1.pdf](./content/private/fde-publication/files/D02-d02-c-课件-1.pdf) | slides_pdf | learner | d02 / d02-c | 0cc62a75e80728d54f02bbe2742cdb6d661168653300501d282341bbb921a9be |
| [D02-d02-m04-课件-1.pdf](./content/private/fde-publication/files/D02-d02-m04-课件-1.pdf) | slides_pdf | learner | d02 / d02-m04 | 8b9dd7e354588aaa6bbbf07c3f83353dc9bdb80d57dbd0154592952131afaeb1 |
| [D02-d02-review-课件-1.pdf](./content/private/fde-publication/files/D02-d02-review-课件-1.pdf) | slides_pdf | learner | d02 / d02-review | a3ef8c470619eb9e84000ea435e7163fb30e1602629a7461be7b5ec64e5916dd |
| [D06-initial-课件-1.pdf](./content/private/fde-publication/files/D06-initial-课件-1.pdf) | slides_pdf | learner | d06 / initial/teacher | dfeb2d23284f0b34b3a55842339529ecccf2d21181eae654eef543b609d70bce |
| [D06-initial-课件-2.pdf](./content/private/fde-publication/files/D06-initial-课件-2.pdf) | slides_pdf | learner | d06 / initial/teacher | 5a84a1a5c799ca7c368c2e7added08228f19c8a32eb7e3d1e4ced5c5616b92d8 |
| [D06-initial-课件-3.pdf](./content/private/fde-publication/files/D06-initial-课件-3.pdf) | slides_pdf | learner | d06 / initial/teacher | b48c0c637482042e6564bceeaa497f5aad22f2e5f44da4f6f74d71471194b641 |
| [D06-学员指导.pdf](./content/private/fde-publication/files/D06-学员指导.pdf) | guide_pdf | learner | d06 / initial/teacher | 592fa9c3a03cec67691fed8bb6c5c2dd7586f149170d1c4fa639ab96ab11929b |
| [D06-X01-initial-课件-1.pdf](./content/private/fde-publication/files/D06-X01-initial-课件-1.pdf) | slides_pdf | learner | d06-x01 / initial/teacher | f06fe3282d1bf9fd5b89bf00128adba84a8ef11fe5372442f9a859ee4566fe0b |
| [D06-X01-学员指导.pdf](./content/private/fde-publication/files/D06-X01-学员指导.pdf) | guide_pdf | learner | d06-x01 / initial/teacher | eb1ffcca599443055fad39c18ff21f4a1b25945070c87f79f27caba3b7362cbf |
| [D06-X02-initial-课件-1.pdf](./content/private/fde-publication/files/D06-X02-initial-课件-1.pdf) | slides_pdf | learner | d06-x02 / initial/teacher | 988e246d42b6fc6a8997f5c84431af43024444865de7c83ad32b076102c0248f |
| [D06-X02-学员指导.pdf](./content/private/fde-publication/files/D06-X02-学员指导.pdf) | guide_pdf | learner | d06-x02 / initial/teacher | 2b55388131071579daf38f2481cf7300919b56c1d9d7fa3eb4ef35c9d35da38c |
| [D06-X03-initial-课件-1.pdf](./content/private/fde-publication/files/D06-X03-initial-课件-1.pdf) | slides_pdf | learner | d06-x03 / initial/teacher | e3e0f5ba9c3f63d29b8479e159c1ba4520054102f9a37814e23af11e62c23ef0 |
| [D06-X03-学员指导.pdf](./content/private/fde-publication/files/D06-X03-学员指导.pdf) | guide_pdf | learner | d06-x03 / initial/teacher | 2c4c67b2d8664f2fcaa494b96e85dc417b891d84fbef00d49177682bbf73a7de |
| [D06-d06-review-课件-1.pdf](./content/private/fde-publication/files/D06-d06-review-课件-1.pdf) | slides_pdf | learner | d06 / d06-review | 80b836f788b8dc0dcb84e7dc8c84c0cd80b4faf257601f5051adcb5a606e03b3 |
| [D16-initial-课件-1.pdf](./content/private/fde-publication/files/D16-initial-课件-1.pdf) | slides_pdf | learner | d16 / initial/teacher | d035a1837ad926cccd0fb5e49e610cb907729a321101a9bf385c961b2b446a80 |
| [D16-initial-课件-2.pdf](./content/private/fde-publication/files/D16-initial-课件-2.pdf) | slides_pdf | learner | d16 / initial/teacher | e001ed025da8d8e0909d0b70bd0798c4c124f8ed7ddeba8ad0d9fca44bd61cda |
| [D16-initial-课件-3.pdf](./content/private/fde-publication/files/D16-initial-课件-3.pdf) | slides_pdf | learner | d16 / initial/teacher | 1c6b0853bef9683c779ae1f4f3372d427dc5e414c69aff3afaacff45d6867995 |
| [D16-学员指导.pdf](./content/private/fde-publication/files/D16-学员指导.pdf) | guide_pdf | learner | d16 / initial/teacher | 9c49d77b70b0a50abdfc820d90afd693d145780e80ca175ed0e7e39a94a529d0 |
| [D16-d16-review-课件-1.pdf](./content/private/fde-publication/files/D16-d16-review-课件-1.pdf) | slides_pdf | learner | d16 / d16-review | ee05b94828933a70307c96a7e19eb91e567919e5552475d516e45025f88e8939 |
| [D06-X01-d06-r01-课件-1.pdf](./content/private/fde-publication/files/D06-X01-d06-r01-课件-1.pdf) | slides_pdf | learner | d06-x01 / d06-r01 | 5933df262f094a20741f41f80cc67074a9243209331648e8d8a9abc4fb489ca3 |

D02 P33备注逐字保留源脚本末尾的相对参考文字；应用将其显示为惰性文本，来源基准为原脚本目录。仓库审阅请使用[原讲义](./content/private/fde-samples/originals/课程内容/01-认知与任务判断/B01-AI通识与任务表达/D02-生成式AI交互方法论/D02-讲义.md)和[原来源登记](./content/private/fde-samples/originals/课程内容/01-认知与任务判断/B01-AI通识与任务表达/D02-生成式AI交互方法论/教师专用/D02-来源与版本登记.md)，不得将源相对文字当作当前网站跳转链接。meta检查按已导入且固定SHA的原目录核验这两个引用。
