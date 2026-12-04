# 自学课节与媒体映射（L2-F01-02）

以下记录原本地媒体设计。视频测试暂停，后续采用阿里云流媒体。历史诊断入口不参与 L2 Gate。

仅完成 F 阶段的三种课节、受限播放、双向定位和当前任务要求入口。F01 整包已在03按权益/媒体/前置与结果契约范围受控完成；个人前置图由 L2-F01-03 实现，提交/评价由 F03 实现，账号及跨设备播放位置由 F02 实现。播放结束和本地继续位置均不写入任务达标。

## 当前课程与显式校验

课程读取继续使用当前发布内容和本人 `self_paced` enrollment 上下文。文字课节采用稳定文字步骤；视频课节采用稳定时间步骤；混合课节要求每个文字正文有映射步骤。学习目标、起点、任务、成果与评价依据来自同一 lesson.unit。原下载面板继续按独立批准判定。

有当前科目编辑职责的账号进入 `/manage/courses/:subjectId/study`。选择课节，对照当前正文引用和已登记媒体提交 `lesson-study-v1` JSON：视频根块、按顺序的视频/字幕分段、封面、课节命名空间内唯一的 step ID、正文 blockId，以及分段累计时间轴上的 startMs/endMs。文字形式不接受视频和时间范围；混合形式不能遗漏文字步骤。时间必须有序、不重叠且不超出受信任分段总时长。

`POST /api/manage/courses/:subjectId/study` 需要当前会话、同源 CSRF、JSON（最多64KiB）、expectedRevision、expectedLessonDigest 和 requestId。服务端校验当前正文/媒体引用、实际字幕字节 SHA-256、UTF-8、VTT 时序及受信任时长，提交时再次比较当前 sourceDigest。冲突保留编辑草稿，显式刷新后重新核对；结果未知只确认同一 requestId。历史请求重放不撤销后来的 held 状态。

SQL018为显式增量，启动不运行生产DDL。映射、注册信息和命令表启用RLS且撤销PUBLIC权限；Web仅调用带当前职责/身份检查的facade，无直接表写入、原始source helper或媒体注册权。独立的媒体处理身份 `learn_media_runtime` 才能调用 `learn_register_study_media`，生产角色需由获授权的迁移操作预先配置。时长登记不是任意编辑者提供的数字；真实扫描/转码、原始容器时长探测、不可变对象版本及其处理流水线属于后续真实环境验收。

## 更新后的阻断与恢复

sourceDigest绑定当前课节、实际正文及摘要、关联节点/播放及阅读绑定、媒体SHA/MIME/大小/时长/对象状态。正文、绑定、媒体注册或对象变化持久设置受影响映射为 held 并增加修订；节点变更保守暂停相关科目的映射。A→B→A恢复原内容也不能恢复旧批准。恢复隔离同样暂停映射。只有编辑者对当前来源显式再次校验，才生成新指纹、开放当前入口；旧播放/任务定位URL继续拒绝。

`GET /api/learner/courses/:subjectId/study/:lessonId?context=…` 返回安全映射视图，不含对象键、源文件路径或原始SQL数据。未校验、来源变化、正文/播放不获授权时，视图明确阻断。`…/:lessonId/task?context=…&v=…` 仅返回当前任务说明（kind=task-brief-only、outcome=NOT_ASSESSED），不创建尝试、不提交、不判定能力通过。

## 受限媒体

播放器使用原生播放/暂停、0.5—2倍速、VTT字幕和分段累计时间轴。步骤定位实际分段与时间，当前播放位置可反向定位文字。元数据时长不符或媒体失败暂停入口。只在同设备的 owner + 当前映射指纹命名空间保存位置；权限变化/来源变化轮询后停止播放并移除播放器。

`…/:lessonId/parts/segment-N|caption-N|poster?context=…&v=…` 每个GET和HEAD都检查当前SSO会话、本人enrollment、当前正文、该课节的准确play绑定、映射指纹和所有分段当前状态。字幕全量核对哈希和时间；视频/封面流检查大小，全量读取检查哈希，Range采用独立登记的不可变对象元数据。每个后续流chunk及打开期间1秒轮询复验当前授权，撤销时停止流。

响应为 `private, no-store`、inline、nosniff，无公开对象URL，无304缓存放行。单一bytes Range返回206，多范围/越界返回416；HEAD保持相同鉴权。播放不创建 `learn_download_targets`，不允许以download-purpose调用替代。隐藏下载控件只是界面提示，浏览器获准接收的字节不承诺DRM或不可复制。

## 本地复现与边界

使用Node24.22.1，在apps/learn目录：

```sh
node scripts/run.mjs check
node scripts/run.mjs test
node scripts/run.mjs build
node scripts/run.mjs test:study
```

专用浏览器脚本仅接受显式fixture模式，在127.0.0.1启动合成账号/数据库，拦截外部请求。私有fixtures由本地Canvas/MediaRecorder生成，两段各2秒的WebM、VTT及封面不位于public目录。实际解码、字幕、倍速、双向定位、局部变更后编辑者修订、旧指纹拒绝、每个part隔离和撤销均接受验证；这四秒片段不能证明10分钟720p播放、目标浏览器/设备兼容、生产性能或实际教学效果。真实云、SSO、原生PG并发、目标容器、真实素材处理与I/P/RELEASE均未运行。


## F01-03接续状态

F01-01/02/03与整包已完成受控复核，当前个人前置图和三类结果契约见[接口说明](./personal-prerequisites.md)。旧回执保留原切片边界。F03实际提交/评价/导师工作流、F02账号跨设备进度及所有真实I/P/发布仍未验。
