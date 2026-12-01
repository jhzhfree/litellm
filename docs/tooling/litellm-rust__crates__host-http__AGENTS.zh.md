负责托管调用的 HTTP 驱动器，包括响应体需求、取消和生命周期观察

`serve` 和 `serve_unary` 接收一个可选的 `ObservationSender`，与活动 hook 分开。观察在 hook 为 `()` 时也有效，并覆盖响应转换和响应体传递

将端点路径、请求解析、部署选择以及特定于 API 的响应和错误格式保留在 gateway-inference 中

依赖中立的 host protocol，绝不要依赖核心路由、Python 或 gateway crate

不要在 HTTP 响应体需求之前派生生产者任务或缓冲数据块
