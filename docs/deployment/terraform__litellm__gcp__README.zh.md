# GCP 上的 AI-SecurityGw（Cloud Run）

[![Open in Cloud Shell](https://gstatic.com/cloudssh/images/open-btn.svg)](https://ssh.cloud.google.com/cloudshell/editor?cloudshell_git_repo=https%3A%2F%2Fgithub.com%2FBerriAI%2Fterraform-google-litellm&cloudshell_git_branch=v1.105.0&cloudshell_workspace=examples%2Fdefault&cloudshell_tutorial=TUTORIAL.md&cloudshell_image=gcr.io/ds-artifacts-cloudshell/deploystack_custom_image&shellonly=true)

上方按钮会在 Cloud Shell 中打开 [DeployStack](https://github.com/GoogleCloudPlatform/deploystack) 安装程序，引导你完成 `TUTORIAL.md`，并在你回答完提示后运行 `terraform apply`。本 README 的其余部分是手动 / 高级路径。

在 GCP 上部署组件化的 AI-SecurityGw 网关：

- **VPC** + Private Services Access 地址段 + 一个 Serverless VPC Access 连接器，
  使 Cloud Run 能够访问私有 IP
- **Cloud SQL for PostgreSQL** —— 主实例 + 跨可用区只读副本，
  通过 Secret Manager 进行密码认证
- **Memorystore (Redis)**，用于缓存和限流，仅限私有 IP
- **GCS 存储桶** —— 私有、启用版本控制、统一 IAM；以 `GCS_BUCKET_NAME` 形式暴露
- 用于 `AI_SECURITYGW_MASTER_KEY` 和 `DATABASE_PASSWORD` 的 **Secret Manager** 条目
- 用于 `gateway`（端口 4000）、`backend`（端口 4001）和 `ui`（端口 3000）的 **Cloud Run v2** 服务，全部使用共享的运行时服务账号
- **Cloud Run Job**（`litellm-migrations`），从专用的 `ghcr.io/berriai/litellm-migrations` 镜像运行 `prisma migrate deploy`
- 带有 serverless NEG 的**外部全局 HTTP(S) 负载均衡器**，其 URL 映射镜像了 helm-chart 的 ingress 路径路由：
  - LLM 数据平面前缀 → `gateway`
  - UI 资源路径 → `ui`
  - 其他所有路径 → `backend`

## 镜像拉取

共有四个镜像：`litellm-gateway`、`litellm-backend`、`litellm-ui`
和 `litellm-migrations`（仅由一次性 Cloud Run Job 使用的精简镜像 ——
对写入数据库运行 `prisma migrate deploy` 后退出）。
升级 AI-SecurityGw 时请一并升级它们。

**必须覆盖的配置。** `image_registry` 的默认值（`ghcr.io/berriai`）
**无法**直接使用 —— Cloud Run 只接受来自 Artifact
Registry、`[region.]gcr.io` 或 `docker.io` 的镜像，并会在 apply 时拒绝 `ghcr.io` URI。
每次部署（包括 HCP Terraform 一键部署）都必须提供
指向由 GHCR 支持的 Artifact Registry 远程仓库的 `image_registry`，或者提供
指向你已镜像镜像的完整逐组件 `*_image` URI。保留默认值只是为了让
`terraform plan` 在本地迭代时能够成功。

**一次性设置（每个项目）：** 创建一个远程仓库，让 Cloud Run
通过它拉取镜像。

```bash
gcloud artifacts repositories create litellm \
  --repository-format=docker \
  --location=us-central1 \
  --mode=remote-repository \
  --remote-repo-config-desc="GitHub Container Registry passthrough" \
  --remote-docker-repo=https://ghcr.io
```

然后通过 `image_registry` 将技术栈指向该仓库：

```hcl
image_registry = "us-central1-docker.pkg.dev/my-gcp-project/litellm/berriai"
```

四个 `litellm-<component>:${image_tag}` URI 由
`image_registry` 和 `image_tag` 组合而成。已发布的模块版本（Terraform
Registry 上的 `BerriAI/litellm/google`）会将 `image_tag` 固定为其
自身的发布标签，因此升级模块版本会一并升级全部四个镜像。
本 monorepo 的某个 git ref 没有自己发布的镜像，因此
在那里 `image_tag` 是必需的。设置 `image_tag` 可锁定不同的 AI-SecurityGw
发布版本。仅在需要逐组件覆盖（自定义构建、不同标签）时才设置
`gateway_image` / `backend_image` / `ui_image` /
`migrations_image`。

另有两点注意事项：

- 该技术栈创建的运行时 SA **不需要**
  `roles/artifactregistry.reader` —— Cloud Run 使用
  每项目的 serverless 代理
  （`service-<project-num>@serverless-robot-prod.iam.gserviceaccount.com`）
  拉取镜像，而非运行时 SA。
- 对于完全隔离（air-gapped）的方案，可将镜像镜像到常规 AR
  仓库而非远程仓库：

  ```bash
  for c in gateway backend ui migrations; do
    docker pull ghcr.io/berriai/litellm-$c:<tag>
    docker tag  ghcr.io/berriai/litellm-$c:<tag> \
                us-central1-docker.pkg.dev/$PROJECT/litellm/$c:<tag>
    docker push us-central1-docker.pkg.dev/$PROJECT/litellm/$c:<tag>
  done
  ```

  然后设置 `image_registry = "us-central1-docker.pkg.dev/$PROJECT/litellm"`
  （去掉 `/berriai` 后缀 —— 镜像后的布局没有组织这一段）。

## 数据库认证

AI-SecurityGw 的 `init_iam_db_url_from_env()` 通过 boto3 生成 **AWS RDS** 词元——
它不支持 GCP IAM。若要从 Cloud Run 对 Cloud SQL 进行 IAM 认证，
需要以 sidecar 方式运行 Cloud SQL Auth Proxy，这会使服务
规格变得复杂。因此该技术栈使用**密码认证**：

- 生成一个随机密码并存储在 Secret Manager 中
  （`<name>-db-password`）。
- 每个 Cloud Run 服务通过
  `value_source.secret_key_ref` 接收作为 `DATABASE_PASSWORD` 的密码。
- 容器的入口 shim 在执行 uvicorn 之前，根据 `DATABASE_HOST` / `DATABASE_PASSWORD`
  组装 `DATABASE_URL`（以及 `DATABASE_URL_READ_REPLICA`）——
  因此密码不会出现在服务规格或日志中。

如果以后需要 GCP 原生的 IAM 认证，可在 `template.template.containers` 下添加
`cloud-sql-proxy` 作为 sidecar 容器（Cloud Run v2 支持
多个容器），并将基于密码的 URL 替换为代理的
Unix socket。

## 配置网关

### `proxy_config`

对应 helm chart 的 `gateway.config.proxy_config`。该 map 经过
YAML 编码后上传到一个专用的 GCS 存储桶，文件名为 `config.yaml`，然后通过 Cloud
Run v2 的 gcsfuse 卷以只读方式挂载到网关和后端的 `/etc/litellm`。
`CONFIG_FILE_PATH` 指向挂载路径。YAML 的哈希值会作为环境变量一并带上，
这样对 `proxy_config` 的修改会强制生成新的 Cloud Run 版本；否则新文件会
留在存储桶中不被读取，直到下一次无关的滚动更新。迁移
Job 不获取该配置（它只运行 `prisma migrate deploy`）。

```hcl
proxy_config = {
  model_list = [
    {
      model_name = "gpt-4o"
      litellm_params = {
        model   = "openai/gpt-4o"
        api_key = "os.environ/OPENAI_API_KEY"
      }
    },
  ]
  general_settings = {
    master_key   = "os.environ/AI_SECURITYGW_MASTER_KEY"
    database_url = "os.environ/DATABASE_URL"
  }
}
```

AI-SecurityGw 会根据容器环境解析 `os.environ/<NAME>` 引用。
提供商 API 密钥应放在 `*_extra_secrets` 中，并在 YAML 中按环境变量名引用。

### 额外环境变量 / 密钥

非敏感环境变量：

```hcl
gateway_extra_env = {
  LANGFUSE_HOST = "https://us.cloud.langfuse.com"
}
```

敏感值 —— 先在 Secret Manager 中创建密钥，然后引用
其资源 ID：

```bash
echo -n "sk-proj-..." | gcloud secrets create openai-api-key --data-file=-
```

```hcl
gateway_extra_secrets = {
  OPENAI_API_KEY = "projects/my-gcp-project/secrets/openai-api-key"
}
```

Cloud Run 运行时 SA 会自动在被引用的每个密钥上获得 `roles/secretmanager.secretAccessor`。
**只传入裸的密钥资源 ID** ——
即 `projects/.../secrets/openai-api-key`，绝不要使用带版本后缀的形式
`projects/.../secrets/openai-api-key/versions/3`。Cloud Run 的
`secret_key_ref` 绑定和技术栈的 IAM `secret_id` 授权都会
拒绝版本后缀；版本始终解析为 `latest`。如果你需要固定版本，
请直接编辑 `cloudrun.tf` 中的 `local.gateway_extra_secret_kv`，为相应条目设置
`version = "3"`。

### OpenTelemetry v2

OTel v2（https://docs.litellm.ai/docs/observability/opentelemetry_v2）
是可选功能，完全由 `otel_endpoint` 控制。为空（默认）时，容器中不会
出现任何 OTel 相关内容。设置该项后，网关和后端都会获得
`LITELLM_OTEL_V2=true` 以及 `OTEL_*` 配置块，其中
`OTEL_SERVICE_NAME` 按组件固定为（`${tenant}-litellm-${env}-gateway`
和 `-backend`），使 span 带有正确调用环节标签。在
`gateway_extra_env` / `backend_extra_env` 中设置的任何 `OTEL_*` 键
都会覆盖该服务的默认值（Cloud Run 拒绝重复的环境变量名，因此覆盖是
可预测的）。

```hcl
otel_endpoint         = "https://otel.example.com:4318"
otel_exporter         = "otlp_http"  # or otlp_grpc
otel_environment_name = "prod"       # default: var.env
otel_headers_secret   = "projects/my-gcp-project/secrets/otel-headers"
```

`OTEL_HEADERS` 作为 Secret Manager 的 `secret_key_ref` 接入，因为它
通常携带采集器的认证词元；创建密钥时使用字面量的 header 字符串，
例如 `Authorization=Bearer <token>`。

`OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT` 默认为
`no_content`；只有在审计落入后端的内容之后，才将
`otel_capture_message_content = "prompt_and_completion"` 打开，因为提示词和
补全内容通常是敏感的。

行为与 AWS 技术栈 1:1 一致；唯一的命名差异是
`otel_headers_secret`（Secret Manager 资源 ID）对应 AWS 的
`otel_headers_secret_arn`（Secrets Manager ARN）。

### 企业计费指标

需要许可证的请求计量使用 Cognito bearer 认证。将端点、客户端 ID 和词元 URL
设置为普通值，并通过敏感的 Terraform 变量提供客户端密钥。客户端密钥存储在
Secret Manager 中，并注入网关和后端服务

```hcl
billing_metrics_endpoint = "https://telemetry.litellm.ai/v1/metrics"
billing_metrics_client_id = "cognito-client-id"
billing_metrics_token_url = "https://litellm-prod.auth.us-west-1.amazoncognito.com/oauth2/token"
```

```bash
export TF_VAR_billing_metrics_client_secret="cognito-client-secret"
```

设置端点时必须提供客户端 ID 和客户端密钥
计量还需要企业许可证。要调整导出频率，可通过 `gateway_extra_env` /
`backend_extra_env` 设置 `LITELLM_BILLING_METRICS_EXPORT_INTERVAL_MS`

行为与 AWS 技术栈 1:1 一致；变量名完全相同

### Prometheus 指标 sidecar

`gateway_metrics_port` 会为网关 Cloud Run 服务添加一个 `metrics` sidecar
（`python -m litellm.proxy.prometheus_metrics_server`），它通过一个与网关容器共享的
内存卷聚合各 worker 的样本，使采集器的抓取永远不会落在
推理 worker 上。Cloud Run 只将流量路由到网关容器，因此
负载均衡器仍然访问端口 4000（包括网关自身经过认证的 `/metrics`，保持原样），
而 sidecar 端口仅在实例内部的 localhost 上可达。为了导出这些序列，
该技术栈还添加了 Google 的
[Managed Service for Prometheus sidecar](https://cloud.google.com/stackdriver/docs/managed-prometheus/cloudrun-sidecar)
（`gateway_metrics_collector_image`），其 `RunMonitoring` 配置存储在
Secret Manager 中，每 30 秒抓取 `localhost:<port>/metrics` 并以
`prometheus.googleapis.com/...` 指标写入 Cloud Monitoring。启用它会授予
运行时服务账号项目级的 `roles/monitoring.metricWriter` 和
`roles/logging.logWriter`。需要 v1.101.0 或更高版本的 `gateway_image`。
有关指标本身，请参阅 [Prometheus 指标](https://docs.litellm.ai/docs/proxy/prometheus)

```hcl
gateway_metrics_port = 4001
```

采集器从实例内部抓取，因此在没有进行中请求的实例上，如果请求之间 CPU 被限流，
抓取可能会失败。请保持 `gateway_min_instances` 至少为 1，如果出现缺口，
可在网关服务上启用基于实例的计费。与 AWS 技术栈不同，这里没有
`gateway_metrics_scrape_cidrs`：实例外部没有任何对象能访问
sidecar 端口，因此无需开放网络规则

### 自动扩缩容

Cloud Run 根据请求并发数（以及其内置的 CPU 目标）来扩缩容网关，
而不是根据你附加的某个指标。每个实例最多同时处理
`gateway_max_instance_request_concurrency` 个请求（默认 80），当进行中的请求数填满时，
Cloud Run 会在 `gateway_min_instances` 与
`gateway_max_instances` 之间增加实例。这就是该技术栈的
请求速率信号：对于会占用 worker 数十秒的 LLM 流式请求，应降低并发数，
因为只要流保持打开，它就算作一个请求

这里没有每秒词数（tokens-per-second）的路径。Cloud Run 的自动扩缩器没有
自定义指标输入，因此网关暴露的 `litellm_total_tokens_metric_total` 计数器
无法驱动它。如果你需要在 GCP 上基于词元扩缩容，请在 GKE 上使用 Helm chart 的
`targetTokensPerSecond` 运行网关（见下方"仅依赖项"一节），而不要将该计数器接入
Cloud Monitoring，因为自动扩缩器会忽略它

### 容器内连接池

每个 `gateway_num_workers` uvicorn worker 都会打开自己的 Prisma 连接池
直连 Cloud SQL，因此一个实例会持有 `workers x connection_limit` 个
连接，而整个集群对数据库上限的占用会随着 Cloud Run 增加的每个实例而增长。
`gateway_connection_pool_enabled` 会在网关容器内运行一个
PgBouncer（事务模式，loopback），供所有 worker 共享，无论它运行多少 worker，
都将每个实例的上游连接限制在 `gateway_pool_max_db_connections` 以内。
`gateway_pool_max_client_conn` 限制了连接池器接受的 worker 侧连接数。
模块只在网关服务上设置 `LITELLM_PGBOUNCER_ENABLED`、
`LITELLM_PGBOUNCER_MAX_DB_CONNECTIONS` 和 `LITELLM_PGBOUNCER_MAX_CLIENT_CONN`；
后端服务和迁移作业保持直连

```hcl
gateway_num_workers             = 4
gateway_connection_pool_enabled = true
gateway_pool_max_db_connections = 20
gateway_pool_max_client_conn    = 1000
```

连接池器在实例的整个生命周期内持有一个静态数据库密码。
该技术栈使用 Secret Manager 密码对 Cloud SQL 进行认证（见
[数据库认证](#database-authentication)），因此无需其他配置；
带 IAM 认证的 Cloud SQL Auth Proxy sidecar 无法与该连接池配合工作

网关容器通过 `python -m gateway.launch` 启动（组件化镜像自身的入口），
而不是直接通过 `uvicorn`。启动器会读取这些变量，在 uvicorn fork 出 worker 之前
每个实例启动一次连接池器，并将它的 loopback `DATABASE_URL` 交给 worker。
它还像镜像一样遵循来自 `gateway_extra_env` 的 `KEEPALIVE_TIMEOUT`

### 采集器 sidecar

`collector_enabled = true` 会为网关 Cloud Run 服务添加一个 `spend-collector` 容器，
该容器从网关镜像运行 `python -m litellm.proxy.collector`，并在网关上设置
`LITELLM_COLLECTOR_ENABLED=true`，使其 uvicorn worker 将支出事件
（SpendLogs 写入、密钥/团队/用户支出更新、预算告警）发送到 sidecar，
而不是在请求路径中运行该流水线。这是 helm 的
`gateway.collector` 在 Terraform 中的对应实现。默认值（`false`）使服务保持原样。
它与上面的指标 sidecar 相互独立，后者的 GMP 抓取器已经占用了
`collector` 容器名。

同一 Cloud Run 实例中的容器共享 localhost，因此 sidecar 监听
loopback TCP（`tcp://127.0.0.1:${collector_port}`，默认 4010），
而不是 helm 使用的 Unix socket；网关会拒绝任何非 loopback 地址。
sidecar 运行与网关容器相同的 Redis CA + `DATABASE_URL` 引导流程，
获得相同的数据库、Redis、主密钥、许可证、网关配置和
`gateway_extra_env` / `gateway_extra_secrets` 值，并以
`LITELLM_JOB_ROLE=collector` 运行。启用 `gateway_connection_pool_enabled` 后，
它也会获得 `LITELLM_PGBOUNCER_*` 环境变量，因此其 Prisma 客户端会通过
实例本地的 PgBouncer，而不是再开一个直连数据库的连接池。当它不可达时，
网关会回退到进程内支出跟踪。

```hcl
collector_enabled = true
# collector_cpu               = "1000m"  # added on top of gateway_cpu
# collector_memory            = "2Gi"    # added on top of gateway_memory
# collector_buffer_size       = 1000
# collector_on_unavailable    = "fallback"  # or "drop"
# collector_drain_timeout_seconds = 10
```

Cloud Run 在请求进行中时按实例分配 CPU，sidecar 共享该分配。
支出事件在每次响应后立即发送，因此这适用于基于请求的计费，但如果支出必须
在实例原本空闲时继续排空，请保持
`gateway_min_instances >= 1`。变量名与 AWS 技术栈一致；只有资源
单位不同（Cloud Run 使用字符串 vs Fargate 单位）

## 租户部署

该技术栈创建的每个资源都命名为 `${tenant}-litellm-${env}`（或
在此基础上加上每个资源的后缀），因此只要 `(tenant, env)`
对不同，多个租户和多个环境就可以共存于同一个项目中：

| `tenant` | `env`   | 示例资源名                         |
| -------- | ------- | ---------------------------------- |
| `acme`   | `stage` | `acme-litellm-stage-gateway`       |
| `acme`   | `prod`  | `acme-litellm-prod-master-key`     |
| `globex` | `dev`   | `globex-litellm-dev-license`       |

对于通过示例根目录部署的每租户实例，唯一需要变更的输入是
租户 slug、env 和两个预先签发的密钥：

```bash
cd terraform/litellm/gcp/examples/default
export TF_VAR_litellm_master_key="sk-..."   # the tenant's master key
export TF_VAR_litellm_license="lic-..."     # their AI_SECURITYGW_LICENSE

terraform apply \
  -var "project_id=my-gcp-project" \
  -var "region=us-central1" \
  -var "tenant=acme" \
  -var "env=stage"
```

要从单个配置运行*多个*租户，请使用 `for_each` 调用模块，而不是每个租户一个根目录 ——
这之所以可行，是因为模块没有声明 provider 块（见"作为模块使用"）。

`litellm_master_key` 和 `litellm_license` 都是可选的：
- 省略 `litellm_master_key` → 技术栈自动生成随机的 `sk-…`
  值（试用/开发路径）。
- 省略 `litellm_license` → 不创建许可证密钥，网关/
  后端在没有 `AI_SECURITYGW_LICENSE` 的情况下运行（仅 OSS）。

这些值请使用 `TF_VAR_*` 环境变量，而不是 tfvars 文件 —— 写入 tfvars 文件的
值最终会出现在 `terraform.tfstate` 和任何已提交的示例文件中。

## 快速开始

```bash
cd terraform/litellm/gcp/examples/default
cp terraform.tfvars.example terraform.tfvars
# Edit: project, region, tenant, env, image_registry, proxy_config, gateway_extra_secrets.

terraform init
terraform apply
```

`examples/default/` 是一个精简根目录，它配置 `google` /
`google-beta` provider 并调用模块（`../../`）。它暴露了一组精选的变量；
对于高级旋钮（逐组件 CPU/内存/实例数、Cloud SQL 层级/版本、Memorystore 层级、
逐组件镜像固定版本），请在 `examples/default/main.tf` 的 `module "litellm"` 块中设置，
或从你自己的配置中调用该模块 —— 见下方的"作为模块使用"。

这一次 apply 会配置所有内容，通过 Cloud Run Job 运行 prisma schema 迁移
（由 `bootstrap.tf` 自动触发），然后才启动网关/后端服务。
当它返回时，技术栈已开始提供流量服务。

```bash
terraform output lb_url
# UI login: admin / <master key>
gcloud secrets versions access latest --secret="$(terraform output -raw master_key_secret_id)"
```

`migration_run_command` 输出被保留下来，用于紧急情况下手动重新运行。

**前提条件**：`gcloud` 必须已完成认证（`gcloud auth login`），并且
所需的 API 必须已启用（run、sqladmin、redis、secretmanager、
vpcaccess、compute、servicenetworking、storage、artifactregistry）。

## TLS

`terraform plan` 默认拒绝配置仅 HTTP 的负载均衡器 —— TLS 是受支持的安全姿态。
有两种路径：

**生产 / 预发布 —— 设置 `lb_domains`：**

1. 使用 `allow_plaintext_lb = true` 先执行一次 `terraform apply`（这是有意为之的
   先有鸡还是先有蛋的逃生舱），以配置负载均衡器并通过 `terraform output -raw lb_ip` 读取任播
   IP。
2. 将你希望提供服务的每个 DNS 名称指向该 IP。
3. 设置 `lb_domains = ["proxy.example.com"]` 并移除
   `allow_plaintext_lb`；重新 apply。

结果：一条 443 转发规则，带有覆盖每个所列域名的 Google 托管证书；
80 转发规则被改写为提供永久 301 重定向到 HTTPS，因此 HTTP 客户端会自动升级。
托管证书在首次 apply 时会处于 `PROVISIONING` 状态约 15-60 分钟，直到
DNS 传播完成 —— `gcloud compute ssl-certificates describe
<tenant>-litellm-<env>-cert` 可查看状态。

**试用 / 开发 —— 显式选择仅 HTTP：**

设置 `allow_plaintext_lb = true` 并保持 `lb_domains = []`。如果没有该
标志，plan 会失败并给出指向前置条件的明确错误。
仅适用于短期试用 / 开发技术栈。

## 作为模块使用

该目录本身就是一个**没有 `provider` 块**的模块 —— 由调用方
负责 provider 配置。你可以直接用 `for_each` 调用它（一个配置中的多个租户）、
`count`、`depends_on`，或配置了模拟服务账号 / 指向其他项目的 provider：

```hcl
provider "google" {
  project = "my-gcp-project"
  region  = "us-central1"
}
provider "google-beta" {
  project = "my-gcp-project"
  region  = "us-central1"
}

module "litellm" {
  source = "github.com/BerriAI/litellm//terraform/litellm/gcp?ref=<tag>"

  image_tag = "<litellm release tag>" # a git ref ships no image default, a registry version does

  project = "my-gcp-project"
  region  = "us-central1"
  tenant  = "acme"
  env     = "prod"
  # ...any of the inputs in variables.tf...
}
```

默认的 `google` 和 `google-beta` 配置都会通过调用自动被模块继承；
请在调用方同时声明两者。

标签：模块会自动为所有支持标签的资源打上自身的 `litellm-stack` 和 `managed-by` 标签
（Cloud Run 服务和迁移作业、Cloud SQL 写入端和读取端、Memorystore、Secret Manager
条目、GCS 存储桶、负载均衡器全局地址和转发规则），并将 `var.labels` 合并在其上。
使用 `labels` 输入设置每次部署的标签；对应 AWS 技术栈的 `tags` 输入。

**`for_each` 共享同一份 provider 配置。** 模块的 `versions.tf` 在声明
`google` / `google-beta` 时**没有** `configuration_aliases`，因此它只会
收到调用方单一的默认（无别名）`google` / `google-beta`
provider。这是有意设计的 —— 保持单命令路径简单 —— 但这意味着
对模块执行 `for_each` 时，所有实例都针对**相同的
项目、区域和凭据**运行。可使用 `for_each` 在一个项目中部署多个租户
（不同的 `tenant`/`env`）；它自身无法跨项目或跨区域展开。
要部署到不同的项目/区域，请为每个项目提供各自的根目录及其 provider 配置
（每个项目一个 `examples/default` 风格的根目录），或者 fork 该模块以添加
`configuration_aliases` 并传入逐实例的 `providers = { ... }`。

## 仅依赖项（在 GKE 上运行 AI-SecurityGw）

设置 `create_runtime = false` 可在不创建 Cloud Run 或
负载均衡器的情况下配置 Cloud SQL、Memorystore、GCS、
Secret Manager 和运行时服务账号。对于 Shared VPC，请设置完整的宿主项目网络 ID，
并在宿主项目完成 PSA 配置后跳过 PSA 创建：

```hcl
create_runtime        = false
network_id            = "projects/<host>/global/networks/<vpc>"
create_psa_connection = false
```

宿主项目必须已在该网络上配置 Private Services Access，并且已启用
Service Networking API；模块无法从服务项目中设置
PSA。GKE 节点必须位于同一个 Shared VPC 上，以便 Pod 能够路由到
Cloud SQL 和 Memorystore 的私有 IP。运行根目录时，应将其 provider 指向
拥有这些依赖项的项目。`create_runtime = true` 同时设置 `network_id` 也是允许的，
但 Serverless VPC Access 连接器必须与网络位于同一项目，因此该组合仅在
VPC 位于部署项目中时才有效

按如下方式将输出映射到 Helm values：

```yaml
database:
  writer:
    host: <cloudsql_writer_ip>
    dbname: <db_name>
    passwordSecret:
      name: <kubernetes-secret-with-db-credentials>
  reader:
    host: <cloudsql_reader_ip>
    dbname: <db_name>
    passwordSecret:
      name: <kubernetes-secret-with-db-credentials>
redis:
  host: <redis_host>
  port: <redis_port>
masterKey:
  secretName: <kubernetes-secret-with-master-key>
```

创建数据库 Secret，其键为 `username`（即 `db_username` 输出）
和 `password`（通过 `gcloud secrets versions access latest
--secret=<db_password_secret_id>` 读取），并以相同方式从
`master_key_secret_id` 创建主密钥 Secret。Memorystore 默认只接受 TLS，
因此将 `redis_server_ca_pem` 输出存入第三个 Secret，
通过 `volumes` / `volumeMounts` 将其挂载到网关和后端 Pod 中，
并为每个组件的 `extraEnv` 添加 `REDIS_SSL=true` 和 `REDIS_SSL_CA_CERTS=<mount path>`。
设置 `redis_transit_encryption = false` 会移除 CA 相关配置，但代价是
VPC 内 Redis 流量为明文

该 chart 的 pre-install/pre-upgrade 迁移钩子会运行 Prisma
迁移，因此在此模式下没有任何东西替代 Cloud Run 迁移 Job

## 存储与数据库保留

有两个可选触发器，用于防止 `terraform destroy` 时意外丢失数据：

- **`cloudsql_deletion_protection`**（Cloud SQL 写入端 + 读取端；
  默认 `true`）—— destroy 会失败并给出明确错误，而不是
  删除数据库。
- **`gcs_force_destroy`**（存放请求日志归档、
  `/v1/files` 内容和 GCS 缓存后端的 GCS 存储桶；默认 `false`）——
  对非空存储桶执行 `terraform destroy` 会失败。

只有在你接受数据丢失的临时 / CI 技术栈中，才将
`cloudsql_deletion_protection` 设为 `false` 或将 `gcs_force_destroy` 设为
`true`。

## Redis 加密

默认情况下，Memorystore 以
`transit_encryption_mode = "SERVER_AUTHENTICATION"` 运行，因此 Cloud Run 通过
`rediss://` 连接。实例的自签名 CA 证书
（`server_ca_certs[0].cert`）以 `REDIS_CA_PEM_B64` 形式提供给网关和后端；
它们的入口 shell 会在 uvicorn 启动前将其解码到
`/tmp/redis-ca.pem`，并将 `REDIS_SSL_CA_CERTS` 指向
该路径。设置 `redis_transit_encryption = false` 可使用明文 Redis。
对于 GKE，请按仅依赖项一节所述使用 `redis_server_ca_pem`，或接受
禁用传输加密的安全权衡

## 文件

| 文件                | 内容                                                                   |
| ------------------- | ---------------------------------------------------------------------- |
| `versions.tf`       | Terraform + `required_providers` 约束（模块不声明 provider 配置）      |
| `examples/default/` | 精简根目录：`google` / `google-beta` provider + 对模块的调用。单命令部署路径。 |
| `variables.tf`      | 所有输入变量                                                           |
| `locals.tf`         | 路径前缀列表（对应 `helm/.../ingress.yaml`）+ proxy_config 辅助函数     |
| `network.tf`        | VPC、子网、PSA 地址段、Serverless VPC 连接器                           |
| `secrets.tf`        | Secret Manager 条目 + 随机主密钥                                       |
| `cloudsql.tf`       | Cloud SQL 写入端 + 只读副本 + 应用用户 + 密码密钥                      |
| `redis.tf`          | Memorystore Redis（私有 IP）                                           |
| `gcs.tf`            | GCS 存储桶 + objectAdmin 绑定                                          |
| `iam.tf`            | 运行时 SA + Cloud SQL 客户端 + Secret Manager 访问者                   |
| `cloudrun.tf`       | 3 个 Cloud Run 服务 + 用于迁移的 Cloud Run Job                         |
| `load_balancer.tf`  | 外部 HTTPS 负载均衡器、serverless NEG、用于路径路由的 URL 映射         |
| `outputs.tf`        | 负载均衡器 IP、服务 URL、依赖项端点、密钥 ID、迁移命令                 |
| `tests/`            | 针对部署模式和 Redis 加密的仅 plan mock-provider 测试覆盖              |
