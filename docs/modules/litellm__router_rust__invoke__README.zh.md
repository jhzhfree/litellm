# invoke

`Host::invoke` 的宿主侧：针对 router-core 选中的那个部署运行一次尝试。此处不负责选择、重试、回退或记录冷却（cooldown）。

- `shaping`：一次尝试发送给其部署的 kwargs
- `endpoints`：每个公共路由方法在路由调用之前、周围和之后所做的事情
- `streaming`：流包装器，使得在首个词元（token）之前失败的流会导致该次尝试失败
- `slots`：某个部署的 `max_parallel_requests`
- `walk`：标记在每次尝试上的重试和回退元数据
- `prompt_management`：提示词管理（prompt-management）分组
- `websocket`：Responses websocket 每一轮的准入控制

Rust 宿主用原生端点调用来替代这里的实现。
