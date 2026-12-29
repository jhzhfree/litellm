# 在 GCP 上部署 AI-SecurityGw

<walkthrough-tutorial-duration duration="25"></walkthrough-tutorial-duration>

本演练通过 Cloud Run、Cloud SQL、Memorystore Redis 和外部 HTTPS 负载均衡器在 GCP 上配置完整的 AI-SecurityGw 技术栈。你只需回答几个提示问题；DeployStack 会写入一份 `terraform.tfvars`，并对你选择的项目执行 `terraform apply`。

## 前置条件

<walkthrough-project-billing-setup></walkthrough-project-billing-setup>

选择要部署到的 GCP 项目，并确认该项目已启用结算。该技术栈会配置付费资源（Cloud SQL、Memorystore、一个 LB Anycast IP）。

## 启用所需 API

该技术栈需要在目标项目中启用以下 API。点击启用，或运行下面的 gcloud 命令。

<walkthrough-enable-apis apis="run.googleapis.com,sqladmin.googleapis.com,redis.googleapis.com,secretmanager.googleapis.com,vpcaccess.googleapis.com,compute.googleapis.com,servicenetworking.googleapis.com,storage.googleapis.com,artifactregistry.googleapis.com"></walkthrough-enable-apis>

```bash
gcloud services enable \
  run.googleapis.com \
  sqladmin.googleapis.com \
  redis.googleapis.com \
  secretmanager.googleapis.com \
  vpcaccess.googleapis.com \
  compute.googleapis.com \
  servicenetworking.googleapis.com \
  storage.googleapis.com \
  artifactregistry.googleapis.com
```

## 创建指向 GHCR 的 Artifact Registry 直通仓库

Cloud Run 只从 Artifact Registry、`gcr.io` 或 `docker.io` 拉取镜像；在 apply 时会拒绝 `ghcr.io` URI。四个 AI-SecurityGw 镜像托管在 GHCR 上，因此该技术栈需要一个指向 GHCR 的远程 Artifact Registry 仓库。这是每个项目只需做一次的设置。

```bash
gcloud artifacts repositories create litellm \
  --repository-format=docker \
  --location=<walkthrough-watcher-constant key="region" default="us-central1"/> \
  --mode=remote-repository \
  --remote-repo-config-desc="GitHub Container Registry passthrough" \
  --remote-docker-repo=https://ghcr.io
```

如果仓库已存在，该命令会以清晰的错误退出，你可以继续下一步。当 `deploystack install` 提示输入 `image_registry` 时，输入 `<region>-docker.pkg.dev/<your-project>/litellm/berriai`（替换为你自己的区域和项目）。随附的默认值包含一个 `PROJECT_ID` 占位符，如果不修改，apply 时会失败。

## （可选）设置租户机密

如果你不提供 `AI_SECURITYGW_MASTER_KEY`，该技术栈会自动生成一个。如果你有企业许可证，或希望预先指定主密钥，请在运行安装程序之前将它们导出为 `TF_VAR_*` 环境变量，这样它们会进入 Secret Manager 而不会写入 `terraform.tfvars`。

```bash
export TF_VAR_litellm_master_key="sk-..."   # optional; auto-generated if omitted
export TF_VAR_litellm_license="lic-..."     # optional; OSS-only without it
export TF_VAR_ui_password="..."             # optional; falls back to master_key for UI login
```

试部署可以完全跳过这一步。

## 运行安装程序

DeployStack 会提示输入项目、区域、租户、环境、镜像标签、`image_registry` 和 TLS 配置，然后运行 `terraform apply`。如果想先查看提示项的定义，打开 `<walkthrough-editor-open-file filePath="examples/default/deploystack.json">deploystack.json</walkthrough-editor-open-file>`。

```bash
deploystack install
```

首次 apply 需要 20-25 分钟，其中大部分时间用于配置 Cloud SQL。数据库就绪后，迁移 Cloud Run Job 会自动运行，只有在那之后网关、后端和 UI 才会启动。

## 获取 LB URL

```bash
terraform output lb_url
```

对于试部署（`allow_plaintext_lb=true`），URL 为 `http://<lb-ip>`。UI 位于 `/ui`；使用用户名 `admin` 和主密钥登录：

```bash
gcloud secrets versions access latest \
  --secret="$(terraform output -raw master_key_secret_id)"
```

## 启用 TLS

如果你选择了 `allow_plaintext_lb=true` 来引导部署，但实际需要 HTTPS，请将一条 DNS A 记录指向 LB IP，然后设置 `lb_domains` 并移除 `allow_plaintext_lb`，重新运行 terraform：

```bash
terraform apply \
  -var 'lb_domains=["proxy.example.com"]'
```

DNS 生效后，Google 托管证书会在 `PROVISIONING` 状态停留 15-60 分钟。可以用 `gcloud compute ssl-certificates describe <tenant>-litellm-<env>-cert` 查看状态。

## 添加提供商 API 密钥

提供商密钥（OpenAI、Anthropic 等）应放在 Secret Manager 中，而不是 `terraform.tfvars` 里。先创建机密，然后从 `gateway_extra_secrets` 引用其资源 ID 并重新 apply：

```bash
echo -n "sk-proj-..." | gcloud secrets create openai-api-key --data-file=-
```

编辑 `terraform.tfvars`：

```hcl
gateway_extra_secrets = {
  OPENAI_API_KEY = "projects/<your-project>/secrets/openai-api-key"
}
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
}
```

然后执行 `terraform apply`。

## 彻底拆除

```bash
deploystack uninstall
```

`cloudsql_deletion_protection` 默认为 `true`；如果你确实希望删除数据库，请在卸载前将 `terraform.tfvars` 中的它改为 `false` 并 apply。存储桶上的 `gcs_force_destroy` 同理。

## 完成

<walkthrough-conclusion-trophy></walkthrough-conclusion-trophy>

完整配置参考见 `<walkthrough-editor-open-file filePath="README.md">README.md</walkthrough-editor-open-file>`，底层模块的所有输入变量见 `<walkthrough-editor-open-file filePath="variables.tf">variables.tf</walkthrough-editor-open-file>`。
