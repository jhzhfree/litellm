返回代理的基础 URL 和服务器根路径，以便 UI 构造正确的 URL 来访问代理。

当代理部署在不同于域名根路径的位置时，这很有用。

## 使用方法

**操作** 将 `/litellm` 路径路由到代理。

**结果** UI 将调用 `/litellm/.well-known/litellm-ui-config` 来获取代理基础 URL 和服务器根路径。
