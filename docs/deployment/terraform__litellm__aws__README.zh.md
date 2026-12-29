# AWS 上的 AI-SecurityGw（ECS Fargate）

在 AWS 上部署组件化的 AI-SecurityGw 代理：

- **VPC**，在你传入的各个 AZ 中包含公有 + 私有子网，以及一个 NAT 网关（传入现有 `vpc_id` 时跳过）
- **Aurora Postgres** 集群 — 一个写入实例 + 一个读取实例，**IAM 数据库认证已启用**（`create_database = false` 时跳过）
- **ElastiCache Redis**（私有，复制组，支持多可用区故障转移以及静态 + 传输中加密），用于缓存 + 限流（`create_redis = false` 时跳过）
- **S3 存储桶**（私有、启用版本控制、SSE-S3）— 以 `S3_BUCKET_NAME` / `S3_REGION_NAME` 形式暴露给网关和后端，用于缓存后端、请求日志归档和 `/v1/files` 存储
- **Secrets Manager** 条目，用于保存 `AI_SECURITYGW_MASTER_KEY`（自动生成，`sk-…`）和 Aurora 主密码（仅用于引导）
- **ECS Fargate 集群**，运行三个服务 — `gateway`、`backend`、`ui`
- **Application Load Balancer**（公有，HTTP/80）采用基于路径的路由：
  - LLM 数据平面前缀（`/v1/chat/*`、`/v1/embeddings`、…）→ `gateway`
  - UI 资源（`/`、`/_next/*`、`/litellm-asset-prefix/*`、…）→ `ui`
  - 其他所有内容（管理 API：`/key/*`、`/user/*`、…）→ `backend`
- **一次性迁移任务**（`litellm-migrations`），从专用 `ghcr.io/berriai/litellm-migrations` 镜像运行 `prisma migrate deploy`

## 自带网络、数据库和 Redis

该堆栈原本会自有的三部分基础设施都是可选的，因此它可以嵌入到网络和数据存储已经准备好的账户中（通常由另一个团队在另一个 Terraform state 中提供）。

**网络。** 设置 `vpc_id` 以及 `public_subnet_ids` 和 `private_subnet_ids` 后，不会创建 VPC、子网、路由表、互联网网关或 NAT 网关。ALB 位于公有子网，ECS 任务和堆栈仍需要的任何子网组位于私有子网，而 `vpc_cidr` / `azs` 不使用。私有子网需要自己的出站通路（NAT 网关，或覆盖 ECR、S3、CloudWatch Logs 和 Secrets Manager 的 VPC 端点），因为任务会拉取镜像、解析密钥并调用 LLM 提供商。

安全组在两种模式下都由模块管理：ALB 组、任务组，以及创建数据库/缓存时的数据库/缓存组。要让任务访问模块不管理的基础设施，可以允许来自 `task_security_group_id` 输出所命名安全组的入站流量，或使用 `additional_task_security_group_ids` 附加你自己的安全组。

```hcl
vpc_id             = "vpc-0123456789abcdef0"
public_subnet_ids  = ["subnet-aaa", "subnet-bbb"]
private_subnet_ids = ["subnet-ccc", "subnet-ddd"]
```

**数据库和 Redis。** `create_database` 和 `create_redis` 默认为 `true`（当前行为）。将其中一项设为 `false` 并传入连接字符串即可使用你已有的服务：该值会存入一个 Secrets Manager 条目，并以 `DATABASE_URL` / `REDIS_URL` 形式传给网关、后端和迁移任务，这两个变量在代理中优先于分散的 `DATABASE_*` / `REDIS_*` 变量，因此任务定义中不会以明文出现任何内容。

```hcl
create_database = false
database_url    = "postgresql://litellm:...@db.internal:5432/litellm"
create_redis    = false
redis_url       = "rediss://:...@cache.internal:6379"
```

模式迁移仍会在每次 apply 时针对现有数据库运行；只有 Aurora 特有的 IAM 用户引导会跳过，因为凭据已经在 URL 中。

将 URL 留空则完全不使用该组件运行：

- 无数据库：没有虚拟密钥、团队、支出跟踪或 UI 持久化，并且不设置 `STORE_MODEL_IN_DB`，因此模型来自 `proxy_config`。请求仅通过 `AI_SECURITYGW_MASTER_KEY` 认证。
- 无 Redis：限流、预算和路由冷却按任务而非集群范围生效，这只有在每个服务仅一个任务时才合理。

## Aurora + IAM 认证

集群以 `iam_database_authentication_enabled = true` 运行。仅在集群上启用此设置并不会让任何 Postgres 用户用 IAM 令牌登录 — 你还需要执行一次 `CREATE USER ... GRANT rds_iam`。`bootstrap.tf` 会在 `terraform apply` 期间通过一次性 Fargate 任务自动完成此操作（`postgres:16-alpine` 使用来自 Secrets Manager 的主密码运行引导 SQL）。该 SQL 是幂等的，因此重复 apply 是安全的。

同一次 apply 还会通过现有的 `litellm-migrations` 任务定义运行 prisma 模式迁移，并且网关/后端服务 `depends_on` 该迁移，因此在模式就绪之前不会启动。

运行时，代理会从 `DATABASE_HOST/PORT/USER/NAME` 加上一个短期 IAM 令牌组装 `DATABASE_URL` — 参见 `litellm/proxy/auth/rds_iam_token.py`。任务角色在集群上被授予限定到该 IAM 认证用户的 `rds-db:connect` 权限。

**应急通道。** 如果你需要手动运行引导或迁移（例如针对外部提供的集群再次 apply），`db_bootstrap_sql` 和 `migration_run_command` 仍作为输出提供。

**先决条件。** `terraform apply` 会在 `local-exec` provisioner 中调用 `aws ecs run-task` / `aws ecs wait`，因此运行 terraform 的机器需要安装 `aws` CLI 并完成认证。

## 配置代理

### `proxy_config`（首选）

与 helm chart 的 `gateway.config.proxy_config` 保持一致。该 map 会被编码为 YAML 并上传到 S3（堆栈存储桶中的 `config/litellm-config.yaml`）；网关和后端容器入口点在任务启动时通过 boto3 将其下载到 `/tmp/litellm-config.yaml`，并设置 `CONFIG_FILE_PATH` 与之匹配。S3 对象的 etag 已接入任务定义，因此修改 `proxy_config` 会生成新的任务定义修订版，并滚动重新部署两个服务。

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

AI-SecurityGw 会将 YAML 中的 `os.environ/<NAME>` 引用解析为容器环境变量。这意味着提供商 API 密钥应放在 `*_extra_secrets`（下一节）中，而你的 YAML 只需按名称引用它们。

### 额外环境变量

非敏感明文（功能开关、可观测性主机等）：

```hcl
gateway_extra_env = {
  LANGFUSE_HOST = "https://us.cloud.langfuse.com"
}
backend_extra_env = {
  STORE_MODEL_IN_DB = "True"
}
```

### 额外密钥（API 密钥）

敏感值 — 提供商 API 密钥、第三方令牌 — 放在**现有的 Secrets Manager 密钥**中。通过 ARN 引用它们：

```hcl
gateway_extra_secrets = {
  OPENAI_API_KEY    = "arn:aws:secretsmanager:us-west-2:111122223333:secret:openai-api-key-AbCdEf"
  ANTHROPIC_API_KEY = "arn:aws:secretsmanager:us-west-2:111122223333:secret:anthropic-api-key-GhIjKl"
}
```

底层发生的事情如下：

- 执行角色会自动获得此处列出的每个 ARN 的 `secretsmanager:GetSecretValue` 权限。
- ECS 在任务启动时解析每个密钥，并以左侧命名的环境变量将其值注入容器。
- `proxy_config` YAML 通过 `os.environ/OPENAI_API_KEY` 引用由此产生的环境变量。

要从 JSON 密钥中提取单个字段，请使用 ECS 的 `:fieldName::` 后缀：

```hcl
gateway_extra_secrets = {
  OPENAI_API_KEY = "arn:…:secret:provider-keys-AbCdEf:openai_api_key::"
}
```

预先创建密钥：

```bash
aws secretsmanager create-secret \
  --name openai-api-key \
  --secret-string "sk-proj-..."
```

### 可观测性（OpenTelemetry v2）

OTel v2（https://docs.litellm.ai/docs/observability/opentelemetry_v2）是可选启用的，并且完全由 `otel_endpoint` 控制。为空（默认）时不会向容器环境添加任何 OTel 相关内容。设置后，网关和后端都会获得 `LITELLM_OTEL_V2=true` 以及 `OTEL_*` 配置块，并按组件打上 `OTEL_SERVICE_NAME`（`${tenant}-litellm-${env}-gateway` 和 `-backend`），使 span 带有正确链路段的标签。在 `gateway_extra_env` / `backend_extra_env` 中设置的任何 `OTEL_*` 键都会覆盖该服务的默认值。

```hcl
otel_endpoint         = "http://otel-collector.internal:4318"
otel_exporter         = "otlp_http"   # otlp_grpc, console
otel_environment_name = "prod"        # defaults to var.env
```

对于要求认证头的 collector，请将逗号分隔的 `key=value` 字符串存储在 Secrets Manager 中，并通过 `otel_headers_secret_arn` 引用它。执行角色会自动获得该 ARN 的 `secretsmanager:GetSecretValue` 权限。

```hcl
otel_headers_secret_arn = "arn:aws:secretsmanager:us-west-2:111122223333:secret:honeycomb-otel-headers-AbCdEf"
```

`OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT` 默认为 `no_content`；只有在审计落入后端的内容之后，才将 `otel_capture_message_content = "prompt_and_completion"` 打开，因为提示词和补全内容通常很敏感。

厂商预设（Arize、Phoenix、Langfuse OTel、Weave、Langtrace、Levo、AgentOps）位于 `proxy_config.litellm_settings.callbacks` 下，与上述 OTLP 变量无关；它们的凭据仍应放在 `*_extra_secrets` 中。

### 企业计费指标

需要许可证的请求计量使用 Cognito bearer 认证。将端点、客户端 ID 和令牌 URL 设置为普通值，并通过敏感 Terraform 变量提供客户端密钥。客户端密钥存储在 Secrets Manager 中，并注入网关和后端任务

```hcl
billing_metrics_endpoint = "https://telemetry.litellm.ai/v1/metrics"
billing_metrics_client_id = "cognito-client-id"
billing_metrics_token_url = "https://litellm-prod.auth.us-west-1.amazoncognito.com/oauth2/token"
```

```bash
export TF_VAR_billing_metrics_client_secret="cognito-client-secret"
```

设置端点时需要客户端 ID 和客户端密钥。计量还需要企业许可证。要调整导出节奏，请通过 `gateway_extra_env` / `backend_extra_env` 设置 `LITELLM_BILLING_METRICS_EXPORT_INTERVAL_MS`

### Prometheus 指标 sidecar

`gateway_metrics_port` 会向网关任务添加一个 `metrics` sidecar（`python -m litellm.proxy.prometheus_metrics_server`），它通过共享的任务卷聚合各 worker 的样本，因此抓取永远不会落在推理 worker 上。ALB 永远不会路由到该端口，任务安全组也仅对 `gateway_metrics_scrape_cidrs` 开放它。需要 v1.101.0 或更高版本的 `gateway_image`。有关指标本身，参见 [Prometheus metrics](https://docs.litellm.ai/docs/proxy/prometheus)。

```hcl
gateway_metrics_port         = 4001
gateway_metrics_scrape_cidrs = ["10.0.0.0/16"]
```

### 容器内连接池

每个 `gateway_num_workers` uvicorn worker 都会直接向 Postgres 打开自己的 Prisma 连接池，因此一个任务会持有 `workers x connection_limit` 个连接，并且随着任务增加，整个集群对数据库连接上限的占用也会增长。`gateway_connection_pool_enabled` 会在网关容器内运行一个 PgBouncer（事务模式，loopback），供所有 worker 共享，从而无论运行多少 worker，都将任务的上游连接数限制在 `gateway_pool_max_db_connections`。`gateway_pool_max_client_conn` 限制连接池接受的 worker 侧连接数。模块仅在网关容器上设置 `LITELLM_PGBOUNCER_ENABLED`、`LITELLM_PGBOUNCER_MAX_DB_CONNECTIONS` 和 `LITELLM_PGBOUNCER_MAX_CLIENT_CONN`；后端和迁移任务仍保持直连。

```hcl
gateway_num_workers             = 4
gateway_connection_pool_enabled = true
gateway_pool_max_db_connections = 20
gateway_pool_max_client_conn    = 1000
```

该连接池既适用于模块创建的 Aurora，也适用于通过 `database_url` 使用的现有数据库。针对 Aurora，它使用与 worker 之前相同的轮换 IAM 令牌进行认证（参见 [Aurora + IAM auth](#aurora--iam-auth)）：池化器从任务角色获取令牌，在过期前续期，并向 worker 提供一个带静态密码的 loopback URL。

组件化的 `gateway_image` 通过 `python -m gateway.launch` 启动，它会读取这些变量，为每个任务启动一次池化器，并将 loopback URL 交给 worker；经典 `litellm` 镜像同样遵循这些变量。

### 基于请求和词元扩缩容网关

默认情况下，网关服务根据 CPU（`gateway_cpu_target`）和内存（`gateway_memory_target`）进行目标跟踪。还有两个目标在这些指标之外加入工作负载信号。Application Auto Scaling 会评估所有附加策略，并遵循要求最多任务的那个，因此资源策略继续作为下限，而请求或词元驱动横向扩容

两个目标都是每任务每秒的值，这是通常引用负载的方式（1k rps、75M tok/s）。CloudWatch 限制了它们的反应速度：目标跟踪会评估每个指标（预定义或自定义），按 60 秒周期聚合，且没有 period 设置，因此无论变量以什么单位书写，ECS 都按大约一分钟的节奏作出反应。Kubernetes charts 的反应更快，因为 Prometheus `rate()` 窗口和抓取间隔可由它们自行缩短

`gateway_target_requests_per_second` 会在网关目标组上添加 `ALBRequestCountPerTarget` 策略。ALB 将该指标发布为每个已注册任务每分钟的请求数，因此策略的目标值是变量的 60 倍：90 rps 对应每分钟 5,400 的目标。无需代理或 sidecar

`gateway_target_tokens_per_second` 会基于网关的 `litellm_total_tokens_metric_total` 计数器指标和服务的 `RunningTaskCount`（来自 Container Insights）添加一条指标数学策略。ECS 本身没有任何指标承载词元吞吐量，因此你需要自行发布该指标，让 CloudWatch agent 的 Prometheus 抓取器指向上述指标 sidecar。agent 会发出两次抓取之间计数器的增量，因此 60 秒周期内的 `Sum` 就是该分钟服务的词元数；表达式先除以 60（`tokens_per_second`），再除以任务数（`tokens_per_second_per_task`）。词元在响应完成时计数，因此长流会较晚出现在此信号中。`gateway_tokens_metric` 告诉策略 agent 发布的位置：命名空间、指标名称（默认为计数器名称）以及来自 `metric_declaration` 的维度

```hcl
gateway_metrics_port               = 4001
gateway_target_requests_per_second = 90
gateway_target_tokens_per_second   = 6000000
gateway_tokens_metric = {
  namespace  = "AI-SecurityGw/Prometheus"
  dimensions = { ClusterName = "acme-litellm-prod", TaskDefinitionFamily = "acme-litellm-prod-gateway" }
}
```

请求策略的具体示例：1,000 rps 分布在 10 个任务上，即每任务 100 rps（ALB 报告为每目标每分钟 6,000），目标是 90（5,400），因此目标跟踪将服务规模调整为 `ceil(10 * 100 / 90) = 12` 个任务。词元策略采用同样的算术：10 个任务在一分钟内处理 4,200,000,000 个词元，`tokens / 60` 为每秒 70,000,000 个词元，`tokens_per_second / running_tasks` 为 7,000,000，目标是 6,000,000，因此服务增长到 `ceil(10 * 7000000 / 6000000) = 12`。必须在集群上启用 Container Insights，`RunningTaskCount` 才存在

### collector sidecar

`collector_enabled = true` 会向网关任务添加第二个容器，从网关镜像运行 `python -m litellm.proxy.collector`，并在网关上设置 `LITELLM_COLLECTOR_ENABLED=true`，使其 uvicorn worker 将支出事件（SpendLogs 写入、密钥/团队/用户支出更新、预算告警）发送到 sidecar，而不是在请求路径中运行该流水线。这是 helm 的 `gateway.collector` 对应的 Terraform 实现。默认值（`false`）使任务定义保持完全不变。

Fargate 任务共享一个网络命名空间，因此 sidecar 监听 loopback TCP（`tcp://127.0.0.1:${collector_port}`，默认 4010），而不是 helm 使用的 Unix socket；代理会拒绝任何非 loopback 地址。sidecar 获得与网关容器相同的数据库、Redis、主密钥、许可证、代理配置以及 `gateway_extra_env` / `gateway_extra_secrets` 值，以 `LITELLM_JOB_ROLE=collector` 运行，并且是非 essential 容器，带有 ECS 重启策略，因此 sidecar 崩溃会原地重启，而网关回退到进程内支出跟踪。启用 `gateway_connection_pool_enabled` 后，它还会获得 `LITELLM_PGBOUNCER_*` 环境变量，因此对于密码认证的数据库中（`create_database = false`），其 Prisma 客户端会走任务本地的 PgBouncer，而不是再向数据库打开第二个连接池。在 IAM 令牌认证下（模块管理的 Aurora 集群），collector 有意保留自己的直连：池化器的认证文件只包含网关容器生成的令牌，sidecar 无法提供该令牌，因此它自行生成。

```hcl
collector_enabled = true
# collector_cpu               = 512    # carved out of gateway_cpu
# collector_memory            = 2048   # MiB, carved out of gateway_memory
# collector_buffer_size       = 1000
# collector_on_unavailable    = "fallback"  # or "drop"
# collector_drain_timeout_seconds = 10
```

两项 sidecar 预留资源都必须在 `gateway_cpu` / `gateway_memory` 内为网关容器留出空间（否则计划失败）。服务自动扩缩容仍跟踪整个任务的 CPU 和内存，包括 sidecar

## 租户部署

堆栈创建的每个资源都命名为 `${tenant}-litellm-${env}`（或在此基础上加每个资源的后缀），因此只要 `(tenant, env)` 对不同，多个租户和多个环境就可以在同一账户中共存：

| `tenant` | `env`   | 示例资源名称                        |
| -------- | ------- | ----------------------------------- |
| `acme`   | `stage` | `acme-litellm-stage-gateway`       |
| `acme`   | `prod`  | `acme-litellm-prod-master-key`     |
| `globex` | `dev`   | `globex-litellm-dev-license`       |

对于通过示例 root 部署的每租户实例，唯一变化的输入是租户 slug、env 和两个预先签发的密钥：

```bash
cd terraform/litellm/aws/examples/default
export TF_VAR_litellm_master_key="sk-..."   # the tenant's master key
export TF_VAR_litellm_license="lic-..."     # their AI_SECURITYGW_LICENSE

terraform apply \
  -var "region=us-west-2" \
  -var 'azs=["us-west-2a","us-west-2b"]' \
  -var "tenant=acme" \
  -var "env=stage"
```

要通过单一配置运行*多个*租户，请使用 `for_each` 调用模块，而不是每个租户一个 root（参见“用作模块”）：

```hcl
module "litellm" {
  for_each = toset(["acme", "globex"])
  source    = "github.com/BerriAI/litellm//terraform/litellm/aws?ref=<tag>"
  image_tag = "<litellm release tag>"
  tenant    = each.key
  env      = "prod"
  region   = "us-west-2"
  azs      = ["us-west-2a", "us-west-2b"]
}
```

（这种 `for_each` 形式之所以可行，是因为模块没有声明 provider 块 — 原来的带 provider 的 root 布局不允许这样做。）

`litellm_master_key` 和 `litellm_license` 都是可选的：

- 省略 `litellm_master_key` → 堆栈自动生成一个随机的 `sk-…` 值（试用/开发路径）。
- 省略 `litellm_license` → 不创建许可证密钥，网关/后端在没有 `AI_SECURITYGW_LICENSE` 的情况下运行（仅 OSS）。

这些值请使用 `TF_VAR_*` 环境变量，而不是 tfvars 文件 — 写入 tfvars 文件的值会进入 `terraform.tfstate` 以及任何已提交的示例文件。

## 快速开始

```bash
cd terraform/litellm/aws/examples/default
cp terraform.tfvars.example terraform.tfvars
# Edit: region, tenant, env, azs, proxy_config, gateway_extra_secrets.

terraform init
terraform apply
```

`examples/default/` 是一个精简 root，用于配置 `aws` provider 并调用模块（`../../`）。它提供了一组经过挑选的变量；对于高级旋钮（每个组件的 CPU/内存/worker 数、自动扩缩容、RDS/Redis 大小、每个组件的镜像固定版本），请在 `examples/default/main.tf` 的 `module "litellm"` 块中设置，或从你自己的配置中调用模块 — 参见下文的“用作模块”。

一次 apply 会完成所有配置、运行数据库用户引导、运行模式迁移，然后才启动网关/后端服务。命令返回时，堆栈已经开始处理流量。

```bash
terraform output alb_url
# UI login: admin / <master key>
aws secretsmanager get-secret-value \
  --secret-id "$(terraform output -raw master_key_secret_arn)" \
  --query SecretString --output text
```

## 用作模块

该目录本身就是一个**没有 `provider` 块**的模块 — provider 配置由调用方负责。这意味着你可以直接用 `for_each`（一个配置管理多个租户）、`count`（条件堆栈）、`depends_on`、assume-role / 别名 provider 等方式调用它：

```hcl
provider "aws" {
  region = "us-west-2"
  assume_role { role_arn = "arn:aws:iam::111122223333:role/deployer" }
}

module "litellm" {
  source = "github.com/BerriAI/litellm//terraform/litellm/aws?ref=<tag>"

  image_tag = "<litellm release tag>" # a git ref ships no image default, a registry version does

  region = "us-west-2"
  tenant = "acme"
  env    = "prod"
  azs    = ["us-west-2a", "us-west-2b"]
  # ...any of the inputs in variables.tf...
}
```

标签：模块会将自身的 `litellm:stack` / `managed-by` / `var.tags` 贯穿到每个可打标签的资源上。provider 上的任何 `default_tags` 会在其上合并 — 组织级标签在那里设置，每次部署的标签通过 `tags` 输入设置。

## 镜像拉取

默认拉取 `ghcr.io/berriai/litellm-<component>:${image_tag}`，该镜像可匿名读取。共有四个镜像：`litellm-gateway`、`litellm-backend`、`litellm-ui` 和 `litellm-migrations`（仅由一次性迁移任务使用的精简镜像 — 对写入数据库运行 `prisma migrate deploy` 后退出）。已发布的模块版本（Terraform Registry `BerriAI/litellm/aws`）会将 `image_tag` 固定为其自身的发布标签，因此升级模块版本会同时升级所有四个镜像。这个 monorepo 的 git ref 没有自己发布的镜像，因此此时 `image_tag` 是必填的。设置 `image_tag` 可固定到其他 AI-SecurityGw 发布版本，或设置 `image_registry` 从镜像仓库拉取同样的四个镜像。仅在需要按组件覆盖时设置 `gateway_image` / `backend_image` / `ui_image` / `migrations_image`（自定义构建、不同标签）。要从私有仓库拉取：

- **ECR（同账户）**：执行角色已有 `AmazonECSTaskExecutionRolePolicy`，它授予同账户仓库的 ECR 拉取权限。无需额外配置。
- **ECR（跨账户）**：为执行角色附加策略，允许对外部仓库 ARN 执行 `ecr:GetAuthorizationToken` + `ecr:BatchGetImage`。
- **其他私有仓库**（带 PAT 的 GHCR、Docker Hub 等）：在 Secrets Manager 中创建一个包含 `{"auths":{"<registry>":{"auth":"<base64-user:token>"}}}` 的密钥，并在任务定义的容器上设置 `repositoryCredentials.credentialsParameter` — 相应地扩展 `ecs.tf`。

## TLS

`terraform plan` 默认拒绝配置仅 HTTP 的 ALB — TLS 是受支持的部署姿态。两种路径：

**生产 / 预发 — 提供 ACM 证书：**

1. 在 `var.region` 中创建或导入一张 ACM 证书，覆盖你计划指向 ALB 的 DNS 名称。
2. 在 tfvars 中设置 `acm_certificate_arn = "arn:aws:acm:..."` 并 apply。

结果：443 监听器承载路径路由规则；80 监听器提供永久 301 重定向到 HTTPS，因此 HTTP 客户端会自动升级。

**试用 / 开发 — 显式选择仅 HTTP：**

在 tfvars 中设置 `allow_plaintext_alb = true`。没有此标志时，plan 会失败并给出指向前置条件的清晰错误。仅适用于短生命周期的试用 / 开发堆栈。

## 存储与数据库保留

`terraform destroy` 时有两道可选触发线，防止意外数据丢失：

- **`skip_final_snapshot`**（Aurora；默认 `false`）— 销毁集群前先创建一个 `<cluster>-final-<short-sha>` 快照。
- **`s3_force_destroy`**（存放请求日志归档、`/v1/files` 内容和 S3 缓存后端的 S3 存储桶；默认 `false`）— 对非空存储桶执行 `terraform destroy` 会失败。

这两项都不适用于你自己带来的数据库：其生命周期仍由提供它的任何一方管理，`terraform destroy` 不会碰它。

只有在可以接受丢失内容的临时 / CI 堆栈中才将其中任一项翻转为 `true`。

## 文件

| 文件                | 内容                                                                      |
| ------------------- | ------------------------------------------------------------------------- |
| `versions.tf`       | Terraform + `required_providers` 约束（模块未声明 provider 配置）         |
| `examples/default/` | 精简 root：`aws` provider（带可选的 `default_tags` 槽位，用于组织级标签）+ 对模块的调用。一条命令完成部署的路径。 |
| `variables.tf`      | 所有输入变量                                                              |
| `locals.tf`         | 用于 ALB 路由的路径前缀列表（对应 `helm/.../ingress.yaml`）                |
| `network.tf`        | VPC、子网、IGW、NAT、路由表（均为可选）、安全组                            |
| `secrets.tf`        | Secrets Manager 条目 + 随机密码                                            |
| `rds.tf`            | Aurora Postgres 集群 + 写入 / 读取实例                                     |
| `redis.tf`          | ElastiCache Redis                                                         |
| `s3.tf`             | S3 存储桶 + 限定到该存储桶的任务角色策略                                   |
| `iam.tf`            | 任务执行角色 + 任务角色，包括 `rds-db:connect`                             |
| `ecs.tf`            | ECS 集群、任务定义、三个组件的服务                                         |
| `alb.tf`            | ALB、监听器、目标组、路径路由规则                                          |
| `migrations.tf`     | 一次性迁移任务定义                                                        |
| `outputs.tf`        | DNS 名称、密钥 ARN、引导 SQL、迁移 `run-task` 命令                         |
