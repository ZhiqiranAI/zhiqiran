# 开发轮保留

这些文件仅证明各自当时的输入；sourceBound=false 不重绑为正式提交。第一轮因源码在运行期间改变而 SOURCE_CHANGED_DURING_RUN 拒绝；两轮本地检查通过但存在包根临时日志未入 Git，不能封存为正式验收。最终将日志移入 .artifacts 后，同一 bf1041a 源码完整验证 sourceBound=true。逐文件 Git 读取缓冲已覆盖48MiB bundle。

最初完整根 CJS 打包加载报 `TypeError: Class extends value #<Object> is not a constructor or null`，来自 Dexie ImageDB；该输出来自本轮工具执行记录，不冒充独立原始文件。正式 server 入口不包含该浏览器路径或环境扫描器；上游根 ESM/CJS/DTS 构建仍通过并保留日志。依赖准备起初离线缓存为空报 ERR_PNPM_NO_OFFLINE_TARBALL，随后显式 registry 安装367个锁定包、禁用脚本成功；后续离线重复安装通过。Node24.12实际拒绝日志保留。
