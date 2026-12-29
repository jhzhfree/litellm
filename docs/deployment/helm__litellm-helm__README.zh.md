# Helm Chart for AI-SecurityGw

> [!IMPORTANT]
> 此内容由社区维护，如遇错误请提交 issue。
> 我们建议使用 [Docker or Kubernetes for production deployments](https://docs.litellm.ai/docs/proxy/prod)

## Prerequisites

- Kubernetes 1.21+
- Helm 3.8.0+

如果使用 `db.deployStandalone`：

- 底层基础设施支持 PV 自动配置程序

如果使用 `db.useStackgresOperator`（尚未实现）：

- Kubernetes 集群中必须已安装 Stackgres Operator。如果缺少该 Operator，此 chart **不会**安装它。

## Parameters

### AI-SecurityGw Deployment Settings

| 名称                        | 说明                                                                                                                                                                                                                                       | 值                        |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `replicaCount`              | 要部署的 AI-SecurityGw Pod 数量                                                                                                                                                                                                         | `1`                       |
| `masterkeySecretName`       | 包含 AI-SecurityGw 主 API 密钥的 Kubernetes Secret 名称。如果未指定，则使用生成的 Secret 名称。                                                                                                                                              | N/A                       |
| `masterkeySecretKey`        | Kubernetes Secret 中包含 AI-SecurityGw 主 API 密钥的键。如果未指定，则使用 `masterkey` 作为键。                                                                                                                                               | N/A                       |
| `masterkey`                 | AI-SecurityGw 的主 API 密钥。如果未指定，则会在首次安装时生成 `sk-...` 格式的随机密钥，并在升级时复用。 | N/A                       |
| `environmentSecrets`        | Secret 对象名称的可选数组。这些 Secret 中的键和值将作为环境变量提供给 AI-SecurityGw Pod。示例 Secret 对象见下文。                                                                                                                   | `[]`                      |
| `environmentConfigMaps`     | ConfigMap 对象名称的可选数组。这些 ConfigMap 中的键和值将作为环境变量提供给 AI-SecurityGw Pod。示例 Secret 对象见下文。                                                                                                            | `[]`                      |
| `image.repository`          | AI-SecurityGw 镜像仓库                                                                                                                                                                                                                    | `ghcr.io/berriai/litellm` |
| `image.pullPolicy`          | AI-SecurityGw 镜像拉取策略                                                                                                                                                                                                               | `IfNotPresent`            |
| `image.tag`                 | 覆盖镜像标签，其默认值为此 chart 发布时的 AI-SecurityGw 最新版本。                                                                                                                                                                            | `""`                      |
| `imagePullSecrets`          | AI-SecurityGw 和 initContainer 镜像的仓库凭据。                                                                                                                                                                                                | `[]`                      |
| `serviceAccount.create`     | 是否为此部署创建 Kubernetes Service Account。默认值为 `false`，因为 AI-SecurityGw 不需要访问 Kubernetes API。                                                                                                                                | `false`                   |
| `service.type`              | Kubernetes Service 类型（例如 `LoadBalancer`、`ClusterIP` 等）                                                                                                                                                                          | `ClusterIP`               |
| `service.port`              | Kubernetes Service 将监听的 TCP 端口，也是 Pod 内 Proxy 将监听的 TCP 端口。                                                                                                                                                               | `4000`                    |
| `livenessProbe.*`           | AI-SecurityGw 容器的存活探针设置（`path`、`periodSeconds`、`timeoutSeconds`、阈值和初始延迟）。                                                                                                                                               | 参见 `values.yaml`        |
| `readinessProbe.*`          | AI-SecurityGw 容器的就绪探针设置（`path`、`periodSeconds`、`timeoutSeconds`、阈值和初始延迟）。                                                                                                                                               | 参见 `values.yaml`        |
| `startupProbe.*`            | AI-SecurityGw 容器的启动探针设置（`path`、`periodSeconds`、`timeoutSeconds`、阈值和初始延迟）。                                                                                                                                               | 参见 `values.yaml`        |
| `resources.*`               | AI-SecurityGw 容器的 CPU/内存请求和限制。默认未设置；生产部署应为每个 worker 设置 1 个 CPU 和 4Gi 内存。                                                                                                                                     | `{}`                      |
| `service.loadBalancerClass` | 可选的 LoadBalancer 实现类（仅在 `service.type` 为 `LoadBalancer` 时使用）                                                                                                                                                               | `""`                      |
| `ingress.labels`            | Ingress 资源的其他标签                                                                                                                                                                                                                    | `{}`                      |
| `ingress.*`                 | 示例设置请参见 [values.yaml](../../helm/litellm-helm/values.yaml)                                                                                                                                                                                             | N/A                       |
| `proxyConfigMap.create`     | 为 `true` 时，根据 `.Values.proxy_config` 渲染 ConfigMap 并将其挂载。                                                                                                                                                                   | `true`                    |
| `proxyConfigMap.name`       | 当 `create=false` 时，要挂载的现有 ConfigMap 的名称。                                                                                                                                                                                    | `""`                      |
| `proxyConfigMap.key`        | ConfigMap 中包含 Proxy 配置文件的键。                                                                                                                                                                                                     | `"config.yaml"`           |
| `proxy_config.*`            | 默认设置请参见 [values.yaml](../../helm/litellm-helm/values.yaml)。仅在 `proxyConfigMap.create=true` 时渲染到 ConfigMap 的 `config.yaml` 中。配置示例请参见 [example_config_yaml](../../../litellm/proxy/example_config_yaml/)。                          | `N/A`                     |
| `extraContainers[]`         | 与 AI-SecurityGw 一起作为 sidecar 部署的其他容器数组。                                                                                                                                                                                   |
| `pdb.enabled`               | 为 AI-SecurityGw Deployment 启用 PodDisruptionBudget                                                                                                                                                                                    | `false`                   |
| `pdb.minAvailable`          | 在**自愿**中断期间必须可用的 Pod 最小数量/百分比（在 minAvailable/maxUnavailable 中**二选一**）                                                                                                                                      | `null`                    |
| `pdb.maxUnavailable`        | 在**自愿**中断期间允许不可用的 Pod 最大数量/百分比（在 minAvailable/maxUnavailable 中**二选一**）                                                                                                                                      | `null`                    |
| `pdb.annotations`           | 要添加到 PDB 的其他元数据注解                                                                                                                                                                                                            | `{}`                      |
| `pdb.labels`                | 要添加到 PDB 的其他元数据标签                                                                                                                                                                                                             | `{}`                      |

| `billingMetrics.enabled`    | 启用企业可计费请求计量。需要企业许可证。                                                                                                                                                                                                 | `false`                   |
| `billingMetrics.endpoint`   | 可计费请求计数器推送到的收集器。                                                                                                                                                                                                          | `https://telemetry.litellm.ai` |
| `billingMetrics.tokenUrl`   | Cognito OAuth2 客户端凭据词元端点。                                                                                                                                                                                                         | `https://litellm-prod.auth.us-west-1.amazoncognito.com/oauth2/token` |
| `billingMetrics.secretName` | 包含 `client-id` 和 `client-secret` 键的现有 Secret 名称。                                                                                                                                                                                | `litellm-billing-metrics` |
| `billingMetrics.exportIntervalMs` | 计数器推送频率，单位为毫秒。未设置时 Proxy 默认使用 `60000`。                                                                                                                                                                    | `""`                      |

#### Example `proxy_config` ConfigMap from values (default):

```
proxyConfigMap:
  create: true
  key: "config.yaml"

proxy_config:
  general_settings:
    master_key: os.environ/PROXY_MASTER_KEY
  model_list: []
```

此 chart 不附带任何模型，因此请在 `proxy_config.model_list` 下添加模型，或在 Admin UI 中通过 `store_model_in_db: true` 添加。

```
proxy_config:
  model_list:
    - model_name: gpt-5.6
      litellm_params:
        model: openai/gpt-5.6
        api_key: os.environ/OPENAI_API_KEY
```

#### Example using existing `proxyConfigMap` instead of creating it:

```
proxyConfigMap:
  create: false
  name: my-litellm-config
  key: config.yaml

# proxy_config is ignored in this mode
```

#### Example `environmentSecrets` Secret

```
apiVersion: v1
kind: Secret
metadata:
  name: litellm-envsecrets
data:
  AZURE_OPENAI_API_KEY: TXlTZWN1cmVLM3k=
type: Opaque
```

#### Enterprise billable-request metering

企业许可证通过使用 Cognito bearer 身份验证将计数器推送到 AI-SecurityGw 的收集器来计量可计费请求。请创建一个包含 `client-id` 和 `client-secret` 键的 Secret，然后启用 chart 值：

```
kubectl create secret generic litellm-billing-metrics --from-literal=client-id=... --from-literal=client-secret=...
```

```
billingMetrics:
  enabled: true
```

端点和词元 URL 必须使用 HTTPS。启用计费指标时，chart 需要这两个 URL 以及
Secret 名称。

### Database Settings

| 名称                      | 说明                                                                                                                                                                                                                                                                                      | 值                                                                                         |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `db.useExisting`          | 使用现有的 Postgres 数据库。必须存在一个 Kubernetes Secret 对象，其中包含用于连接数据库的凭据。下文提供了示例 Secret 对象定义。                                                                                                       | `false`                                                                                    |
| `db.endpoint`             | 如果 `db.useExisting` 为 `true`，则此值为要连接的 Postgres 服务器的 IP、主机名或服务名称。                                                                                                                                                | `localhost`                                                                                |
| `db.database`             | 如果 `db.useExisting` 为 `true`，则为要连接的现有数据库名称。                                                                                                                                                                             | `litellm`                                                                                  |
| `db.url`                  | 如果 `db.useExisting` 为 `true`，则可用此值覆盖要连接的现有数据库的连接 URL。                                                                                                                                                              | `postgresql://$(DATABASE_USERNAME):$(DATABASE_PASSWORD)@$(DATABASE_HOST)/$(DATABASE_NAME)` |
| `db.secret.name`          | 如果 `db.useExisting` 为 `true`，则为包含凭据的 Kubernetes Secret 名称。                                                                                                                                                                   | `postgres`                                                                                 |
| `db.secret.usernameKey`   | 如果 `db.useExisting` 为 `true`，则为 Kubernetes Secret 中保存用于向 Postgres 实例进行身份验证的用户名的键名。                                                                                                                          | `username`                                                                                 |
| `db.secret.passwordKey`   | 如果 `db.useExisting` 为 `true`，则为 Kubernetes Secret 中保存上述用户所对应密码的键名。                                                                                                                                                   | `password`                                                                                 |
| `db.username`             | 如果 `db.useExisting` 为 `true`，则以明文值指定数据库用户。设置后，不会读取 `db.secret.usernameKey`。                                                                                                                                    | `""`                                                                                       |
| `db.port`                 | 如果 `db.useExisting` 为 `true` 且使用词元身份验证，则此值为用于构建连接 URL 的 Postgres 端口。密码身份验证从 `db.url` 获取端口。                                                                                                     | `5432`                                                                                     |
| `db.schema`               | 使用词元身份验证时，此值为保存 AI-SecurityGw 表的 Postgres schema；当表不在 `public` 中时，会渲染为 `DATABASE_SCHEMA`。使用密码身份验证时会忽略此值，此时 schema 保留在 `db.url` 中，形式为 `?schema=`。                                  | `""`                                                                                       |
| `db.useIAMAuth`           | 如果 `db.useExisting` 为 `true` 且 `db.deployStandalone` 为 `false`，则使用 AWS RDS IAM 词元而不是密码进行身份验证。请参见 [Token auth](#token-auth-to-an-existing-postgres-rds-iam-or-microsoft-entra-id)。                        | `false`                                                                                    |
| `db.useAzureEntraAuth`    | 如果 `db.useExisting` 为 `true` 且 `db.deployStandalone` 为 `false`，则使用 Microsoft Entra ID 词元而不是密码进行身份验证。与 `db.useIAMAuth` 互斥。                                                                                 | `false`                                                                                    |
| `db.useStackgresOperator` | 尚未实现。                                                                                                                                                                                                                                  | `false`                                                                                    |
| `db.deployStandalone`     | 使用 Bitnami postgresql chart 部署独立的单实例 Postgres。这适合入门使用，但不提供高可用或（默认情况下）数据备份。                                                                                                                     | `true`                                                                                     |
| `postgresql.*`            | 如果 `db.deployStandalone` 为 `true`，则此值为传递给 Bitnami postgresql chart 的配置。完整配置详情请参见 [Bitnami Documentation](https://github.com/bitnami/charts/tree/main/bitnami/postgresql)。默认配置请参见 [values.yaml](../../helm/litellm-helm/values.yaml)。 | 参见 [values.yaml](../../helm/litellm-helm/values.yaml)                                                          |
| `postgresql.auth.*`       | 如果 `db.deployStandalone` 为 `true`，应注意确保**不要**使用默认的 `password` 和 `postgres-password` 值。                                                                                                                                | `NoTaGrEaTpAsSwOrD`                                                                        |
| `postgresql.image.*`      | 如果 `db.deployStandalone` 为 `true`，则为内置 Postgres 的镜像。由于 Bitnami 已停用 `docker.io/bitnami` 下的带版本标签，因此固定为 `docker.io/bitnamilegacy` 构建。                                                                  | `bitnamilegacy/postgresql:16.2.0-debian-12-r6`                                             |
| `redis.image.*`           | 如果 `redis.enabled` 为 `true`，则为内置 Redis 的镜像。出于相同原因，固定为 `docker.io/bitnamilegacy` 构建。                                                                                                                             | `bitnamilegacy/redis:7.2.4-debian-12-r9`                                                   |

#### Bundled Postgres image

Bitnami 已从 `docker.io/bitnami` 移除带版本标签，并将归档构建重新发布到 `docker.io/bitnamilegacy`，因此 `postgresql` 和 `redis` 子 chart 中附带的默认镜像已无法拉取。此 chart 将两者固定为与这些子 chart 版本发布时完全相同的 `bitnamilegacy` 构建副本，从而使现有安装的磁盘数据目录布局保持不变。

请保持 `postgresql.image.tag` 固定。`docker.io/bitnami/postgresql` 仍会发布浮动的 `latest`，如果将内置 Postgres 指向不同的大版本，服务器会尝试读取无法识别的数据目录（`database files are incompatible with server`）。没有就地回退的方法，因此跨越主版本意味着使用旧镜像导出数据库，再将其恢复到新镜像中。当标签为空或 `latest` 时，chart 会拒绝渲染。

这些镜像不再接收更新。除入门场景外，请在 chart 之外运行 Postgres，并通过 `db.useExisting` 指向它。

#### Example Postgres `db.useExisting` Secret

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: postgres
data:
  # Password for the "postgres" user
  postgres-password: <some secure password, base64 encoded>
  username: litellm
  password: <some secure password, base64 encoded>
type: Opaque
```

#### Token auth to an existing Postgres (RDS IAM or Microsoft Entra ID)

当数据库接受短期词元而非密码时（启用 IAM 数据库身份验证的 AWS RDS 或 Aurora，或使用 Microsoft Entra ID 的 Azure Database for PostgreSQL），无需将密码放入 Secret。启用 `db.useIAMAuth` 或 `db.useAzureEntraAuth` 后，chart 将停止引用 `db.secret.passwordKey` 和 `db.url`。它会设置 `IAM_TOKEN_DB_AUTH`（或 `AZURE_POSTGRESQL_AUTH`），并为 Proxy、迁移任务和收集器 sidecar 输出 `DATABASE_HOST`、`DATABASE_PORT`、`DATABASE_USERNAME` 和 `DATABASE_NAME`。它们各自在启动时生成自己的词元，并根据这些部分构建 `DATABASE_URL`，容器内的 pgbouncer（`db.connectionPool`）会在词元过期前刷新它。

```yaml
db:
  useExisting: true
  deployStandalone: false
  useIAMAuth: true
  endpoint: litellm.cluster-abc123.us-west-1.rds.amazonaws.com
  database: litellm
  username: litellm_iam   # the role granted rds_iam; no db.secret needed
```

Pod 需要云凭据来获取词元：在 EKS 上，请在 chart 的 `serviceAccount` 上使用 IRSA 或 Pod Identity（当 Helm hook 在 ServiceAccount 存在之前运行时，还需设置 `migrationJob.serviceAccountName`）；在 AKS 上，请使用 workload identity。当 RDS 主机名不是标准区域端点时，请在 `envVars` 下设置 `AWS_RDS_REGION`（词元必须针对数据库所在区域签名）。原本会写入 `db.url` 的 TLS 选项改为在 `envVars` 下设置为 `DATABASE_SSLMODE` 和 `DATABASE_SSLROOTCERT`。将 `db.username` 留空时，会像以前一样从 `db.secret.usernameKey` 读取用户。

#### Examples for `environmentSecrets` and `environemntConfigMaps`

```yaml
# Use config map for not-secret configuration data
apiVersion: v1
kind: ConfigMap
metadata:
  name: litellm-env-configmap
data:
  SOME_KEY: someValue
  ANOTHER_KEY: anotherValue
```

```yaml
# Use secrets for things which are actually secret like API keys, credentials, etc
# Base64 encode the values stored in a Kubernetes Secret: $ pbpaste | base64 | pbcopy
# The --decode flag is convenient: $ pbpaste | base64 --decode

apiVersion: v1
kind: Secret
metadata:
  name: litellm-env-secret
type: Opaque
data:
  SOME_PASSWORD: cDZbUGVXeU5e0ZW # base64 encoded
  ANOTHER_PASSWORD: AAZbUGVXeU5e0ZB # base64 encoded
```

来源：[GitHub Gist from troyharvey](https://gist.github.com/troyharvey/4506472732157221e04c6b15e3b3f094)

### Migration Job Settings

迁移任务支持 ArgoCD 和 Helm hook，以确保数据库迁移在部署过程中的适当时间运行。

| 名称                                   | 说明                                                                                                                 | 值      |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------- |
| `migrationJob.enabled`                 | 启用或禁用 schema 迁移 Job                                                                                            | `true`  |
| `migrationJob.backoffLimit`            | Job 重启的退避限制                                                                                                    | `4`     |
| `migrationJob.ttlSecondsAfterFinished` | 已完成迁移任务的 TTL                                                                                                  | `120`   |
| `migrationJob.annotations`             | 迁移任务 Pod 的其他注解                                                                                               | `{}`    |
| `migrationJob.extraContainers`         | 与迁移任务一起运行的其他容器                                                                                          | `[]`    |
| `migrationJob.hooks.argocd.enabled`    | 为迁移任务启用 ArgoCD hook（使用带 BeforeHookCreation 删除策略的 PreSync hook）                                      | `true`  |
| `migrationJob.hooks.helm.enabled`      | 为迁移任务启用 Helm hook（使用带 before-hook-creation 删除策略的 pre-install、pre-upgrade hook）                       | `false` |
| `migrationJob.hooks.helm.weight`       | Helm hook 执行顺序（权重越小越先执行）。可选，未指定时默认为 "1"。                                                  | N/A     |

## Accessing the Admin UI

浏览按 `ingress.*` 设置发布的 URL 时，系统将提示您进行
**Admin Configuration**。**Proxy Endpoint** 是从 `litellm` Pod 的角度看的
内部 URL，由 `<RELEASE>-litellm` Kubernetes Service 发布。如果部署对该服务
使用默认设置，则 **Proxy Endpoint** 应设置为
`http://<RELEASE>-litellm:4000`。

**Proxy Key** 是为 `masterkey` 指定的值；如果未通过 helm 命令行提供
`masterkey`，则 `masterkey` 是存储在
`<RELEASE>-litellm-masterkey` Kubernetes Secret 中的 `sk-...` 格式随机字符串。
该密钥仅在首次安装时生成一次；后续 `helm upgrade` 会复用该 Secret 中
已有的值，因此升级不会轮换主密钥。

```bash
kubectl -n litellm get secret <RELEASE>-litellm-masterkey -o jsonpath="{.data.masterkey}"
```

## Admin UI Limitations

撰写本文时，Admin UI 无法添加模型。这是因为添加模型需要更新
`config.yaml` 文件，而该文件是已暴露的 ConfigMap，因此是只读的。
这是此 helm chart 的限制，而非 Admin UI
本身的限制。

## Connect Lens

此 chart 不会部署 Lens。请从 [its own chart](https://github.com/BerriAI/lens/tree/main/helm/lens) 部署 Lens，然后设置 `lens.enabled: true`、`lens.url`、`lens.publicUrl`、`lens.gatewaySecret.name` 和 `lens.serviceTokenSecret.name`。Secret 键默认为 `gateway-secret` 和 `service-token`。当 Lens 运行在此 release 的命名空间中，且 chart ingress 应将 `/lens-ingest` 路由到它时，请设置 `lens.service.name`。旧的 `lensWorker` 值不再被读取，启用它们会导致渲染失败。

## Shutdown accounting

`GRACEFUL_SHUTDOWN_TIMEOUT` 默认为 30 秒。待处理的成功回调共享自 SIGTERM 或首次 `/health/drain` 调用以来的剩余时间。回调刷新会保留现有的 10 秒拆除余量，用于取消、受跟踪的计费任务和持久化。耗尽此预算可能会丢弃回调，并记录日志。

请将 `terminationGracePeriodSeconds` 设置为至少 `GRACEFUL_SHUTDOWN_TIMEOUT + 10`，为 preStop hook 和数据库写入留出额外时间。这不是硬性关闭边界，也不保证持久化。数据库重试保留其自身限制，抗取消的回调可能继续存活。现有的 preStop hook 之后还可能执行 Uvicorn 单独的连接排空，如 `values.yaml` 中所述。
