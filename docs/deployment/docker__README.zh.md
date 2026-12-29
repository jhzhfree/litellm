# Docker 开发指南

本指南提供使用 Docker 和 Docker Compose 构建和运行 AI-SecurityGw 应用程序的说明。

> **只想运行 AI-SecurityGw？** 本指南从源代码构建。若改为运行已发布的
> 镜像，请使用此目录中的 `docker-compose.quickstart.yml` —— 即
> [Docker 快速入门](https://docs.litellm.ai/docs/proxy/docker_quick_start) 文档所述的
> 双服务栈（网关 + Postgres）：
>
> ```bash
> curl -sSLO https://github.com/BerriAI/litellm/raw/main/docker/docker-compose.quickstart.yml
> printf 'AI_SECURITYGW_MASTER_KEY=sk-%s\nLITELLM_SALT_KEY=sk-%s\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" > .env
> docker compose -f docker-compose.quickstart.yml up -d
> ```

## 先决条件

- Docker
- Docker Compose

## 构建和运行应用程序

要构建并运行应用程序，你将使用位于项目根目录的 `docker-compose.yml` 文件。该文件配置为使用 `Dockerfile.non_root`，以提供安全的非 root 容器环境。

### 1. 设置主密钥

应用程序需要一个 `AI_SECURITYGW_MASTER_KEY` 来签名和验证词元（token）。在运行应用程序之前，必须将此密钥设置为环境变量。

在项目根目录创建一个 `.env` 文件，并添加以下行：

```
AI_SECURITYGW_MASTER_KEY=your-secret-key
```

将 `your-secret-key` 替换为一个强随机生成的秘密。

### 2. 构建并运行容器

设置好 `AI_SECURITYGW_MASTER_KEY` 后，可以使用以下命令构建并运行容器：

```bash
docker compose up -d --build
```

此命令将：

-   使用 `Dockerfile.non_root` 构建 Docker 镜像。
-   以分离模式（`-d`）启动 `litellm`、`litellm_db` 和 `prometheus` 服务。
-   `--build` 标志确保如果 Dockerfile 或应用程序代码有任何更改，都会重新构建镜像。

### 3. 验证应用程序正在运行

可以使用以下命令检查运行中容器的状态：

```bash
docker compose ps
```

要查看 `litellm` 容器的日志，请运行：

```bash
docker compose logs -f litellm
```

### 4. 停止应用程序

要停止正在运行的容器，请使用以下命令：

```bash
docker compose down
```

## 嵌入式 LiteAdmin MCP

包含嵌入式 LiteAdmin MCP 的源码构建可以在现有 AI-SecurityGw 端口上通过 `/admin/mcp` 提供服务。此功能尚未发布。保留你现有的数据库、主密钥和代理配置，然后将以下设置添加到服务容器的环境中：

```bash
LITELLM_ENABLE_ADMIN_MCP=true
AI_SECURITYGW_LICENSE="your-enterprise-license"
PROXY_BASE_URL=https://gateway.example.com
```

对于上述统一源码部署，将它们放入其 `.env` 文件并重新构建：

```bash
docker compose up -d --build
```

在组件化部署中，在后端容器上设置该标志和许可证，并将 `/admin/mcp` 路由到后端服务。网关组件不包含此端点。统一镜像、数据库镜像、非 root 镜像和后端镜像构建都捆绑了该连接器

托管默认禁用。选择启用需要有效的 Base Enterprise 许可证；未获许可的启用或无效的标志值会阻止启动。启用它会保留 `/admin`，因此请先重命名任何名为 `admin` 的 MCP 服务器别名

使用原生密钥认证时，用个人代理管理员 bearer 密钥连接。当启用 `enable_oauth2_proxy_auth` 时，改由现有受信任代理身份头选择用户；MCP bearer 是连接器要求的，但不选择原生用户。解析出的用户必须具有存储的 `proxy_admin` 角色，且 `trusted_proxy_ranges` 适用于原始调用方的直接对等端

嵌入式响应默认为 `full`；选择 `LITELLM_ADMIN_RESPONSE_VIEW=compact` 要求后续的保存结果读取到达同一个工作进程，即使是在多 worker 的 pod 内也是如此

有关客户端配置、工具限制和验证，请参阅 [LiteAdmin MCP 指南](https://docs.litellm.ai/docs/proxy/liteadmin_mcp#run-liteadmin-mcp-inside-litellm)

## 加固 / 离线测试

为确保变更对非 root、只读根文件系统和受限的出站流量是安全的，请始终使用加固的 compose 文件进行验证：

```bash
docker compose -f docker-compose.yml -f docker-compose.hardened.yml build --no-cache
docker compose -f docker-compose.yml -f docker-compose.hardened.yml up -d
```

此设置：
- 从 `docker/Dockerfile.non_root` 构建，并将 Prisma 引擎和 Node 工具链烘焙进镜像。
- 以非 root 用户运行代理，使用只读 rootfs 和仅可写的 tmpfs 挂载：
  - `/app/cache`（Prisma/NPM 缓存；支撑 `PRISMA_BINARY_CACHE_DIR`、`NPM_CONFIG_CACHE`、`XDG_CACHE_HOME`）
  - `/app/migrations`（Prisma 迁移工作区；支撑 `LITELLM_MIGRATION_DIR`）
- 预构建并从只读路径提供 admin UI：
  - `/var/lib/litellm/ui`（预先重构的 Next.js UI，带 `.litellm_ui_ready` 标记）
  - `/var/lib/litellm/assets`（UI 徽标和资源）
- 通过本地 Squid 代理路由所有出站流量，该代理拒绝对外访问，因此 Prisma 迁移必须使用缓存的 CLI 和引擎。

还应使用以下命令验证离线 Prisma 行为：

```bash
docker run --rm --network none --entrypoint prisma ghcr.io/berriai/litellm:main-stable --version
```

即使使用 `--network none`，此命令也应成功（显示引擎版本），确认 Prisma 二进制文件无需网络访问即可使用。

## 故障排除

-   **`build_admin_ui.sh: not found`**：如果 Docker 构建上下文设置不正确，可能会出现此错误。请确保从项目根目录运行 `docker-compose` 命令。
-   **`Master key is not initialized`**：此错误表示未设置 `AI_SECURITYGW_MASTER_KEY` 环境变量。请确保已在项目根目录创建了定义了 `AI_SECURITYGW_MASTER_KEY` 的 `.env` 文件。
