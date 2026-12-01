# 网关 UI

独立于前端构建布局提供 UI 登录和会话。

`router(backend, store, secure_cookies)` 提供登录、会话和发现端点，无需读取文件。`static_assets(directory)` 将任意静态导出挂载到 `/ui/` 下，保留其文件布局和目录重定向。该导出必须使用相对资源 URL 或以 `/ui/` 为根的 URL；缺失的路径返回 404。不假定任何框架或资源目录名称

使用 Axum 组合它们：

```rust
let ui = litellm_gateway_ui::router(backend, store, true)
    .merge(litellm_gateway_ui::static_assets(directory));
```

`dashboard_assets(directory)` 用现有仪表盘的 `_next` 别名和 branding 路由包装通用挂载。`gateway` 可执行文件显式选择该适配器，以保留现有的仪表盘 URL。不同的前端可以使用 `static_assets` 或提供自己的 Axum router

`gateway` 负责环境配置和服务器启动。`gateway-auth` 实现本地管理员后端和 `UiSession` 提取器。登录响应和发现 schema 仍遵循当前仪表盘的 HTTP 契约

在 `litellm-rust` 中使用现有仪表盘导出和网关配置运行：

```sh
export LITELLM_CONFIG=/path/to/config.yaml
export LITELLM_UI_PATH=/path/to/litellm/proxy/_experimental/out
export UI_USERNAME=admin
read -rs UI_PASSWORD
export UI_PASSWORD
cargo run -p litellm-gateway
```

打开 `/ui/login/` 进行登录。默认启用 HTTPS cookie。仅对于本地 HTTP 开发，设置 `LITELLM_UI_SECURE_COOKIES=false`。省略 `LITELLM_UI_PATH` 会使 UI 路由保持禁用。启用 UI 时必须提供 `UI_PASSWORD`，且绝不回退到推理主密钥

`POST /v2/login` 接受 JSON 凭据并返回仪表盘的词元和重定向 URL。`axum-login` 通过 `tower-sessions` 处理已认证的会话。登录会轮换会话、设置绝对 24 小时过期时间，并签发 HttpOnly 的 `litellm_session` cookie。JavaScript 可读的 `token` cookie 在其 `key` 字段中包含展示声明和一个 CSRF 词元。它既不包含主密钥也不包含会话 ID

`GET /session/info` 和 `POST /session/logout` 同时需要会话 cookie 和来自仪表盘词元的 `Authorization: Bearer <key>`。授权由会话中存储的用户决定，而非客户端提供的 JWT 声明。登出会删除服务端会话并清除两个 cookie。仅 JSON 登录可阻止跨源表单提交，登录尝试使用一个共享令牌桶，每个网关进程的突发量为十，补充速率为每分钟十个

网关使用进程本地的 Moka 会话存储，带过期机制和 10000 个会话的容量。重启会使会话失效，容量淘汰可能提前让用户登出。多进程部署需要向 router 提供共享的 `SessionStore`

当前范围是本地管理员登录、会话、发现和静态资源。SSO、数据库支撑的用户、跨源 worker、自定义 URL 前缀以及管理 API 均未实现。调用管理 API 的仪表盘页面仍需要这些路由。UI 请求和响应体被排除在推理网关的调试请求体记录器之外

从 `litellm-rust` 运行回归套件，无需浏览器、仪表盘构建、运行中的网关或提供商凭据：

```sh
cargo test -p litellm-gateway-ui -p litellm-gateway-auth -p litellm-gateway --locked -- --test-threads=1
```

`gateway-ui/tests/routes.rs` 通过真实的 Axum router、注入的会话存储且不带资源文件，测试发现、登录、cookie、校验、限流、CSRF、过期、密码变更、会话轮换和登出

`gateway-ui/tests/assets.rs` 测试不带 Next.js 目录的纯 HTML/JavaScript/CSS 导出，包括重定向和路径穿越拒绝。单独的兼容性用例覆盖现有仪表盘别名和 branding

`gateway-auth/tests/ui.rs` 检查凭据匹配、空配置、用户查找和依赖密码的会话哈希。`gateway/tests/server.rs` 检查可选挂载、生产环境 Moka 存储、与推理的凭据隔离、本地 HTTP cookie，以及登录密钥不进入日志

该命令串行运行，因为现有的网关日志测试在并发测试期间可能丢失 tracing 事件

这些测试覆盖网关的 HTTP 契约。它们不执行仪表盘的 JavaScript，也不验证视觉渲染
