# 工具公共契约

纯TypeScript定义与校验：稳定toolId、唯一顶层routeBase、保留路径与嵌套页面、资源owner/tool/kind/id/revision和最小DTO。不会读取环境、创建数据库/SDK或调用模型。应用以file依赖消费，类型检查和正反例由apps/tool首次本地检查执行。持久注册、权益与资源实现归F09-02，运行/额度账本同由02建立；这里只定义共享边界，不宣称实现了持久层。
