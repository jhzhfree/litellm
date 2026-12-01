# 请求

## 提取器用 crate 的 Error 拒绝

自定义提取器设置 `type Rejection = Error`，这样格式错误的请求体会得到该接口（surface）的错误信封，而不是 axum 的纯文本拒绝。绝不要在 handler 中使用 axum 自带的 `Json`、`Query` 或 `Path`，它们的拒绝是纯文本的。拒绝应是变体的 source，而不是它的字符串。`crates/gateway-inference/src/request.rs` 中的 `JsonObject` 和 `InferenceBody` 就是范例

```rust
impl<S: Send + Sync> FromRequest<S> for JsonObject {
    type Rejection = Error;

    async fn from_request(request: Request, state: &S) -> Result<Self, Self::Rejection> {
        let body = Bytes::from_request(request, state).await.map_err(|error| {
            if error.status() == StatusCode::PAYLOAD_TOO_LARGE {
                Error::BodyTooLarge
            } else {
                BodyError::Read(error).into()
            }
        })?;
        Ok(Self(object(&body)?))
    }
}
```

当 handler 需要在错误体中使用请求中的某些内容时（例如 `/v1/messages` 上的 request id），请将提取器接为 `Result<JsonObject, Error>`，让 handler 自己映射拒绝，就像 `messages::create` 那样。对于只读取可选 header 的提取器，`Infallible` 是正确的拒绝类型，就像 `RequestId` 那样

## 路径

Python proxy 为某条路由注册的每个别名都要一起注册在 `crates/gateway-inference/src/lib.rs` 中，例如裸路径、其 `/v1` 形式、`/engines/{model}` 和 `/openai/deployments/{model}` 形式，否则某个别名会悄无声息地表现得与其他别名不同。网关认识但不提供服务的路径（例如 `/v1/completions`）会被路由到 `request::unsupported`，它返回 `Error::Unsupported(path)`，使客户端在该接口的信封中收到 501，而不是裸的 404

`crates/gateway` 会合并挂载的路由器，并将共享的入站中间件添加为 `route_layer`，因此认证只对匹配到的路由运行。端点路径和解析仍留在挂载的 crate 中，参见这两个 crate 的 `AGENTS.md`

## 流式响应

一旦响应头发出，状态码就无法更改。流式 handler 会构建 `litellm_host_http::Sse::new(Json, |error| Bytes::from(Error::from(error).sse_frame()))`，其中闭包把流中失败渲染为 `event: error` 帧，其状态和消息与该接口上 JSON 失败所携带的相同：Anthropic 用 `sse_frame()`，Responses API 的 `error` 事件用 `responses_sse_frame()`。`litellm_host_http::Error<E>` 将 `Call(E)`（路由自身的错误）与 `Protocol`（宿主 bug）区分开，该 crate 的 `From` 会把后者映射为 `Internal`
