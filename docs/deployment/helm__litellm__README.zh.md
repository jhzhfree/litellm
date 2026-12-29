# AI-SecurityGw 组件化 chart

此 chart 部署独立的网关、后端和 UI 服务

此 chart 不部署 Lens。请通过 [its own chart](https://github.com/BerriAI/lens/tree/main/helm/lens) 部署 Lens，然后设置 `lens.enabled: true`、`lens.url`、`lens.publicUrl`、`lens.gatewaySecret.name` 和 `lens.serviceTokenSecret.name`。密钥键名默认为 `gateway-secret` 和 `service-token`。当该 Lens 运行在此 release 的命名空间中且 chart ingress 应将 `/lens-ingest` 路由到它时，设置 `lens.service.name`。旧的 `lensWorker` 值不再读取，启用它们会导致渲染失败

对于使用各组件独立主机名的 ingress，请设置全部三个 `ingress.componentHosts` 值，将 `ingress.host` 和 `ingress.extraPaths` 留空，将 `ui.backendUrl` 配置为后端的公共来源，将 `backend.gatewayUrl` 配置为网关的公共来源，并将 `ui.publicUrl` 设置为面向浏览器的 UI 来源。只有当配置了 `ingress.componentHosts` 时，UI Deployment 才会从 `ui.backendUrl` 接收 `AI_SECURITYGW_BACKEND_URL`。

```yaml
ingress:
  enabled: true
  host: ""
  componentHosts:
    ui: ui.example.com
    backend: backend.example.com
    gateway: gateway.example.com
  extraPaths: []
ui:
  publicUrl: https://ui.example.com
  backendUrl: https://backend.example.com
backend:
  gatewayUrl: https://gateway.example.com
```

## 企业计费指标

计费指标使用 Cognito bearer 认证。创建带有 `client-id` 和 `client-secret` 键的 Secret，然后启用计费指标：

```bash
kubectl create secret generic litellm-billing-metrics --from-literal=client-id=... --from-literal=client-secret=...
```

```yaml
billingMetrics:
  enabled: true
```

启用计费指标时，chart 要求 HTTPS 端点、HTTPS 令牌 URL 和 Secret 名称

## 路由到其他 Service

对于共享主机名，`ingress.extraPaths` 可以使用 `serviceName` 和 `servicePort` 路由到同一命名空间中的某个 Service。端口可以是数字，也可以是命名的 Service 端口。使用这些字段时省略 `service`

```yaml
ingress:
  enabled: true
  className: alb
  host: gateway.example.com
  extraPaths:
    - path: /moyai
      pathType: Prefix
      serviceName: moyai-ingress
      servicePort: 8080
```

该 Service 和应用程序必须已经支持该路径前缀。chart 会将路径添加到现有 Ingress，并保留其内置路由。它不会创建目标 Service 或重写请求

对于 AWS ALB，当应用程序需要与 AI-SecurityGw 不同的健康检查时，请配置目标 Service 的 `alb.ingress.kubernetes.io/healthcheck-path` 注解。现有的 `service` 别名（`gateway`、`backend`、`ui`）仍然受支持
