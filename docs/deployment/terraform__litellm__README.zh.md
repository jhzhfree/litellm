# AI-SecurityGw Terraform 技术栈

两个自包含、可复用的 Terraform **模块**，用于部署**组件化**的 AI-SecurityGw proxy —— 网关、后端和 UI 作为三个独立容器（规范 chart 见 `helm/litellm/`，采用相同的拆分方式）。

每个模块都**不声明自己的 `provider` 块**，因此可以用 `count` / `for_each` / `depends_on` 调用，由调用方控制 region、assume-role / impersonation、别名和 `default_tags`。开箱即用的根配置位于 `<stack>/examples/default/` —— 这是一条命令即可部署的路径。要将某个技术栈嵌入你自己的配置，请按 source 调用模块：

```hcl
module "litellm" {
  source = "github.com/BerriAI/litellm//terraform/litellm/aws?ref=<tag>"
  # ... inputs ...
}
```

| 技术栈 | 计算 | 数据库（写入端 + 只读端） | 缓存 | 对象存储 | 公共入口 |
| ------ | ----------- | ---------------------------------- | ----------- | ------------ | ------------------ |
| `aws/` | ECS Fargate | Aurora Postgres（IAM 认证）         | ElastiCache | S3           | Application LB     |
| `gcp/` | Cloud Run   | Cloud SQL Postgres（密码认证） | Memorystore | GCS          | 外部 HTTPS LB  |

每个技术栈都会创建自己的 VPC 和托管数据存储 —— 从 `<stack>/examples/default/` 出发，放入 tfvars 文件后运行 `terraform apply` 即可。两个技术栈都支持类型化的 `proxy_config` 输入（对应 `helm/litellm` 的 `gateway.config.proxy_config`）以及按组件配置的额外环境变量 / 密钥管理器引用。

## 组件

proxy 被拆分为三个可部署单元：

| 组件 | 默认镜像                            | 端口 | 职责                                                                 |
| --------- | ---------------------------------------- | ---- | -------------------------------------------------------------------- |
| `gateway` | `ghcr.io/berriai/litellm-gateway:main-stable` | 4000 | LLM 数据平面（`/v1/chat/completions`、`/v1/embeddings` 等）         |
| `backend` | `ghcr.io/berriai/litellm-backend:main-stable` | 4001 | 管理 API（`/key/*`、`/user/*`、`/team/*`、`/model/*` 等）       |
| `ui`      | `ghcr.io/berriai/litellm-ui:main-stable`      | 3000 | 由 nginx 提供服务的静态 Next.js dashboard                             |

负载均衡器将网关路径前缀（逐字镜像自 `gateway/routes/allowlist.py`）路由到网关，将 UI 资源路径（`/`、`/litellm-asset-prefix/*`、`/_next/*`、`/favicon.ico`）路由到 UI，其余所有路径路由到后端。

## 架构

### AWS（`terraform/litellm/aws/`）

```
                        ┌───────────────────────────────────────┐
                        │            Public Internet            │
                        └─────────────────┬─────────────────────┘
                                          │ HTTP/80
                          ┌───────────────▼───────────────┐
                          │   Application Load Balancer   │
                          │   (path-routing listener)     │
                          └─┬─────────────┬─────────────┬─┘
                            │             │             │
            UI assets, /    │  /v1/chat,  │   /key/*    │
            /_next/*, …     │  /v1/embed, │   /user/*   │
                            │  …          │   …         │
              ┌─────────────▼───┐  ┌──────▼──────┐  ┌───▼──────────────┐
              │    ECS Service  │  │ ECS Service │  │   ECS Service    │
              │       (ui)      │  │  (gateway)  │  │    (backend)     │
              │   Fargate :3000 │  │ Fargate:4000│  │  Fargate :4001   │
              └─────────────────┘  └──────┬──────┘  └────────┬─────────┘
                                          │                  │
              ┌─── private subnets (one per AZ) ──────────────────────┐
              │                                                       │
              │   ┌────────────────────────┐    ┌────────────────┐   │
              │   │  Aurora Postgres       │    │  ElastiCache   │   │
              │   │  cluster (IAM auth)    │    │  Redis (1 node)│   │
              │   │  ┌───────┐  ┌───────┐  │    └────────────────┘   │
              │   │  │writer │  │reader │  │                         │
              │   │  └───────┘  └───────┘  │    ┌────────────────┐   │
              │   └────────────────────────┘    │  S3 bucket     │   │
              │                                  │  (versioned)   │   │
              │   ┌────────────────────────┐    └────────────────┘   │
              │   │  Secrets Manager       │                         │
              │   │  • AI_SECURITYGW_MASTER_KEY  │    ┌────────────────┐   │
              │   │  • DB master password  │    │ One-off ECS    │   │
              │   │  • user-supplied API   │    │ task: prisma   │   │
              │   │    keys (referenced)   │    │ migrate deploy │   │
              │   └────────────────────────┘    └────────────────┘   │
              │                                                       │
              └─── VPC ───────────────────────────────────────────────┘
                          │ NAT gateway in one public subnet
                          ▼
                    egress to LLM providers
```

### GCP（`terraform/litellm/gcp/`）

```
                        ┌───────────────────────────────────────┐
                        │            Public Internet            │
                        └─────────────────┬─────────────────────┘
                                          │ HTTP/80
                          ┌───────────────▼───────────────┐
                          │ External HTTPS Load Balancer  │
                          │   (global, URL map routing)   │
                          └─┬─────────────┬─────────────┬─┘
                            │             │             │
                            │ Serverless NEGs (one per service)
                            │             │             │
              ┌─────────────▼───┐  ┌──────▼──────┐  ┌───▼──────────────┐
              │   Cloud Run     │  │  Cloud Run  │  │    Cloud Run     │
              │      (ui)       │  │  (gateway)  │  │    (backend)     │
              │      :3000      │  │   :4000     │  │      :4001       │
              └─────────────────┘  └──────┬──────┘  └────────┬─────────┘
                                          │                  │
                                          │ Serverless VPC Access connector
              ┌─── VPC (private services access range) ──────────────────┐
              │                                                          │
              │   ┌────────────────────────┐    ┌──────────────────┐    │
              │   │  Cloud SQL Postgres    │    │  Memorystore     │    │
              │   │  ┌───────┐  ┌───────┐  │    │  Redis           │    │
              │   │  │writer │  │reader │  │    └──────────────────┘    │
              │   │  └───────┘  └───────┘  │                            │
              │   └────────────────────────┘    ┌──────────────────┐    │
              │                                  │  GCS bucket      │    │
              │   ┌────────────────────────┐    │  (versioned)     │    │
              │   │  Secret Manager        │    └──────────────────┘    │
              │   │  • AI_SECURITYGW_MASTER_KEY  │                            │
              │   │  • DB password         │    ┌──────────────────┐    │
              │   │  • user-supplied API   │    │ Cloud Run Job:   │    │
              │   │    keys (referenced)   │    │ prisma migrate   │    │
              │   └────────────────────────┘    │ deploy           │    │
              │                                  └──────────────────┘    │
              └──────────────────────────────────────────────────────────┘
```

## 镜像

两个技术栈都接受按组件指定的镜像引用变量。默认值指向公共的 `ghcr.io/berriai/litellm-<component>:main-stable` 镜像，因此技术栈无需前期准备即可端到端运行 —— 生产环境请固定到特定标签：

- **AWS** 可以从任务执行角色能够访问的任何仓库拉取。该角色会附加 `AmazonECSTaskExecutionRolePolicy`，授予对同一账户中仓库的 ECR 拉取权限。

- **GCP Cloud Run** 只能从 Artifact Registry 或 `gcr.io` 风格的仓库拉取。要使用托管在其他地方的镜像，请先将其镜像到 Artifact Registry。

## 迁移

AI-SecurityGw 的 proxy 在启动时会运行 `prisma migrate deploy`，但在首次 apply 时，网关/后端可能会与空数据库竞争。两个技术栈都提供一次性迁移任务，针对后端镜像运行 `python litellm/proxy/prisma_migration.py`：

- AWS：一个 `aws_ecs_task_definition`（`litellm-migrations`）。使用 `aws ecs run-task` 运行 —— 命令会打印在 `terraform output` 中。
- GCP：一个 `google_cloud_run_v2_job`（`litellm-migrations`）。使用 `gcloud run jobs execute` 运行 —— 命令会打印在 `terraform output` 中。

在首次 `terraform apply` 之后、网关/后端服务开始处理流量之前，运行一次迁移任务。

## 两个技术栈的特性对等

两个模块暴露相同的概念接口；具体输入仅在底层云服务强制要求时才有差异。

| 能力 | AWS 输入 | GCP 输入 |
| -------------------------------- | ------------------------------------------------------- | --------------------------------------------------------- |
| 租户 + 环境命名 | `tenant`、`env` | `tenant`、`env` |
| 预共享主密钥 / 许可证 | `litellm_master_key`、`litellm_license` | `litellm_master_key`、`litellm_license` |
| UI 管理员密码 | `ui_password` | `ui_password` |
| 按部署的标签 | `tags`（`map(string)`） | `labels`（`map(string)`） |
| TLS 配置 | `acm_certificate_arn`、`allow_plaintext_alb` | `lb_domains`、`allow_plaintext_lb` |
| 强制销毁对象存储 | `s3_force_destroy` | `gcs_force_destroy` |
| 数据库删除保护 | `skip_final_snapshot` | `cloudsql_deletion_protection` |
| `proxy_config`（类型化 YAML map） | `proxy_config` | `proxy_config` |
| 协调用 Redis | 来自 ElastiCache 的 `REDIS_*`（自动） | 来自 Memorystore 的 `REDIS_*`（自动） |
| 每组件的额外普通环境变量 | `gateway_extra_env`、`backend_extra_env` | `gateway_extra_env`、`backend_extra_env` |
| 额外的密钥支持环境变量 | `gateway_extra_secrets`、`backend_extra_secrets`（ARN） | `gateway_extra_secrets`、`backend_extra_secrets`（资源 ID） |
| 网关上的 Uvicorn `--workers` | `gateway_num_workers` | `gateway_num_workers` |
| OpenTelemetry v2（可选启用） | `otel_endpoint`、`otel_exporter`、`otel_environment_name`、`otel_capture_message_content`、`otel_headers_secret_arn` | `otel_endpoint`、`otel_exporter`、`otel_environment_name`、`otel_capture_message_content`、`otel_headers_secret` |
| 收集器 sidecar（可选启用） | `collector_enabled`、`collector_port`、`collector_cpu`、`collector_memory`、`collector_buffer_size`、`collector_on_unavailable`、`collector_drain_timeout_seconds` | 名称相同；`collector_cpu` / `collector_memory` 使用 Cloud Run 的字符串格式 |

每个模块都会给每一个可打标签 / 可加标签的资源打上自己的技术栈标识标签（AWS 上为 `litellm:stack`，GCP 上为 `litellm-stack` —— GCP 的标签键不允许冒号）以及 `managed-by = "terraform"`，并将 `var.tags` / `var.labels` 合并到其上。AWS 上的提供商 `default_tags` 会合并到所有这些标签之上。

两个云平台都不需要为协调用 Redis 提供输入。每个模块都会配置托管 Redis（AWS 上为 ElastiCache，GCP 上为 Memorystore），并将 `REDIS_HOST`、`REDIS_PORT` 和 `REDIS_SSL`（GCP 上还有 `REDIS_SSL_CA_CERTS`）导出到网关和后端环境变量中。proxy 会回退到这些变量来构建其协调用 Redis，它支撑跨 Pod 的 tpm/rpm 限流、支出跟踪和 Pod 锁管理器。这与 LLM 响应缓存无关，后者默认关闭，除非你在 `proxy_config` 中启用 `litellm_settings.cache`。

要通过模块不管理的 Redis 进行协调，请在 `var.proxy_config` 中设置 `general_settings.coordination_redis`。显式配置块会覆盖 `REDIS_*` 环境变量回退；参见各技术栈 `examples/default/terraform.tfvars.example` 中的注释示例。

两个云平台上的 OTel 均为可选启用：`otel_endpoint` 留空时，不会向容器环境添加任何 OTel 相关内容；设置后，网关和后端都会获得 `LITELLM_OTEL_V2=true` 以及完整的 `OTEL_*` 配置块，其中 `OTEL_SERVICE_NAME` 按组件打上标签（`<tenant>-litellm-<env>-gateway` 和 `-backend`）。在 `gateway_extra_env` / `backend_extra_env` 中设置的任何 `OTEL_*` 键对该服务优先。

## 不包含的内容

- TLS 证书 / 自定义域名。两个技术栈都暴露纯 HTTP 负载均衡器；请自带 ACM 证书（AWS）或托管证书（GCP）并将其接入 LB 资源。
- 远程状态后端。默认使用本地状态 —— 进入团队环境时，请在 `versions.tf` 中添加 `s3` 或 `gcs` 后端块。
- 云提供商默认配置之外的可观测性（AWS 上的 CloudWatch 日志、GCP 上的 Cloud Logging）。通过 `*_extra_env` 变量接入你自己的 Prometheus / Datadog / Langfuse，或启用 OTel v2（见上面对等表）。

## HCP Terraform 无代码（一键）部署

两个技术栈都可作为无代码模块发布到 HCP Terraform 的私有仓库。最终用户的流程是：打开无代码启动 URL，填写几个输入，点击*创建工作区*，HCP 使用一组凭据（静态密钥或动态凭据 OIDC）对你的云账户运行 plan/apply。

启动器必须按技术栈提供的必填覆盖项：

- **AWS**（`terraform/litellm/aws`）：`region`、`azs`、`tenant`、`env`。镜像变量（`gateway_image`、`backend_image`、`ui_image`、`migrations_image`）可保留默认值 —— GHCR 镜像可匿名读取，ECS Fargate 无需额外凭据即可拉取。

- **GCP**（`terraform/litellm/gcp`）：`project`、`tenant`、`env`，**以及以下之一**：
  - `image_registry` 指向由 `https://ghcr.io` 支持的 Artifact Registry **远程**仓库（例如 `us-central1-docker.pkg.dev/<project>/litellm/berriai`），使 Cloud Run 通过它拉取四个上游 `litellm-*` 镜像；或
  - 四个逐组件 `*_image` URI 全部指向已镜像到常规 Artifact Registry 仓库的镜像。

  默认值（`ghcr.io/berriai`）会导致 Cloud Run 拒绝服务定义 —— Cloud Run 只对 Artifact Registry、`[region.]gcr.io` 或 `docker.io` 进行认证。参见 `terraform/litellm/gcp/README.md#image-pulls`，其中给出了用于设置透传仓库的 `gcloud artifacts repositories create … --mode=remote-repository` 命令（一次性，按项目执行）。

无论是否使用 HCP 无代码，仍需手动完成的步骤：

- 一次性迁移任务。技术栈会在 `terraform apply` 期间通过 `local-exec` 自动运行它，但这就要求运行环境中有 `aws` / `gcloud` CLI。HCP 托管的运行环境没有这些 CLI；请使用包含相应 CLI 的自定义镜像的 HCP agent pool，或在首次 apply 后手动运行 `migration_run_command` 输出中打印的命令。
