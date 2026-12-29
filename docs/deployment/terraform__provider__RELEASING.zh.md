# 发布流程

本文档描述 AI-SecurityGw Terraform Provider 的发布流程。

## 概述

该提供商**与 AI-SecurityGw 同步发布**：每次 AI-SecurityGw 发布（dev、rc 和 stable）都会以 AI-SecurityGw 版本号发布该提供商，由与代理相同的提交构建。没有单独的提供商发布需要执行。

端到端流程如下：

1. `BerriAI/project-releaser` 的发布流水线解析要发布的提交（dev 为 `main` HEAD；rc/stable 为 `main` HEAD 或操作员提供的 SHA），并通过发布审批门禁
2. 其组件化 terraform 作业将 `terraform/provider/` 从该提交 rsync 到 `BerriAI/terraform-provider-litellm`，提交并推送标签 `v<litellm version>`（例如 `v1.99.0`、`v1.99.0-rc.1`、`v1.99.0-dev.1`），同时 `terraform-aws-litellm` / `terraform-google-litellm` 模块镜像获得相同标签
3. 标签推送触发镜像自身的 `Release` 工作流（goreleaser）：多平台构建、GPG 签名的校验和、GitHub 发布。它无人值守运行；project-releaser 不等待它
4. 公共 Terraform Registry 将 GitHub 发布摄取为提供商版本 `<litellm version>`

`terraform/provider/` 仅在 AI-SecurityGw ~1.95 之后存在，因此从较旧分支切出的稳定补丁会跳过提供商，只发布模块。

## 先决条件

### GPG 密钥设置（仓库维护者的一次性设置）

Terraform Registry 要求所有提供商都使用 GPG 密钥签名。这必须在首次发布前配置好。

#### 1. 生成 GPG 密钥

如果您还没有用于提供商签名的 GPG 密钥：

```bash
gpg --full-generate-key
```

配置：
- 密钥类型：RSA and RSA（默认）
- 密钥长度：4096 位
- 过期时间：永不过期（或设置较长的过期期限）
- 邮箱：使用与您的 GitHub 账号关联的邮箱
- 设置强密码短语（或留空以用于 CI/CD）

#### 2. 导出 GPG 密钥

```bash
# 列出您的密钥以获取密钥 ID
gpg --list-secret-keys --keyid-format=long

# 输出示例：
# sec   rsa4096/ABCD1234EFGH5678 2024-01-01 [SC]
#       1234567890ABCDEF1234567890ABCDEF12345678
# uid                 [ultimate] Your Name <your.email@example.com>
#
# 密钥 ID 是：ABCD1234EFGH5678
# 指纹是：1234567890ABCDEF1234567890ABCDEF12345678

# 导出私钥（ASCII-armored 格式）
gpg --armor --export-secret-keys ABCD1234EFGH5678

# 导出公钥
gpg --armor --export ABCD1234EFGH5678
```

#### 3. 配置 GitHub 仓库 Secrets

在以下位置向仓库添加这些秘密：**Settings → Secrets and variables → Actions → New repository secret**

| Secret Name | Description | Value |
|-------------|-------------|-------|
| `GPG_PRIVATE_KEY` | 用于发布签名的 GPG 私钥 | `gpg --armor --export-secret-keys` 的完整输出（包括 `-----BEGIN PGP PRIVATE KEY BLOCK-----` 和 `-----END PGP PRIVATE KEY BLOCK-----`） |
| `PASSPHRASE` | GPG 密钥的密码短语 | 您的 GPG 密钥密码短语（如果未设置密码短语则留空） |

#### 4. 在 Terraform Registry 注册公钥

在发布到 Terraform Registry 之前：

1. 前往 https://registry.terraform.io/settings/gpg-keys
2. 点击 "Add a key"
3. 粘贴您的 GPG 公钥（`gpg --armor --export` 的输出）
4. 提交

**注意**：公钥指纹必须与用于签署提供商发布的密钥匹配。

## 一项变更需要什么

1. **将其落地到 `BerriAI/litellm`。** 针对仓库当前默认分支提交包含源码变更的 PR，并在 `[Unreleased]` 下添加 `CHANGELOG.md` 条目。CI 运行 `gofmt`、`go vet`、构建、测试和端点漂移审计。破坏现有配置或状态的变更必须在变更日志中说明：版本号已无法表达这一点
2. **等待下一次 AI-SecurityGw 发布。** 每晚的 dev 发布会在一天内包含它；下一次稳定发布时它会进入稳定版本
3. **验证**（可选）：版本出现在 https://registry.terraform.io/providers/BerriAI/litellm 和 https://github.com/BerriAI/terraform-provider-litellm/releases。如果标签在镜像上但没有发布，则是 goreleaser 运行失败：https://github.com/BerriAI/terraform-provider-litellm/actions

在打开 PR 之前，在本地执行：

```bash
make test
make build
```

## 带外发布或恢复

在 `BerriAI/project-releaser` 中手动派发 `Build and Publish Componentized Images + Chart`，仅启用 `publish_terraform`，并指定要（重新）发布的版本的 `git_ref` / `tag`。该运行会等待 project-releaser 的发布审批，然后完全按流水线的方式镜像并打标签。

镜像是只推送的：不要直接向 `BerriAI/terraform-provider-litellm` 提交或打标签。发布会拒绝覆盖已有标签；goreleaser 失败的版本通过针对该标签重新运行镜像的 `Release` 工作流来恢复，而不是重新打标签。

镜像的 `.github/` 目录（`Release` 工作流）是 rsync 唯一保留的内容，因此更改 goreleaser *工作流*是在镜像上直接提 PR；对 `.goreleaser.yml` 本身的更改则像任何其他源码变更一样在此处落地。

## 故障排除

### 发布工作流因 GPG 错误失败

**错误**：`Input required and not supplied: gpg_private_key`

**解决方案**：
- 验证仓库中已配置 `GPG_PRIVATE_KEY` 和 `PASSPHRASE` 秘密
- 确保秘密未过期
- 检查秘密名称是否完全匹配（区分大小写）

### GoReleaser 签名失败

**错误**：`gpg: signing failed: No secret key`

**解决方案**：
- 验证 `GPG_PRIVATE_KEY` 秘密包含完整的私钥块
- 确保密码短语正确
- 检查密钥是否过期：`gpg --list-keys`

### 构建失败

**错误**：编译期间出现构建错误

**解决方案**：
- 先在本地运行 `make test` 和 `make build`
- 确保 `go.mod` 和 `go.sum` 是最新的
- 检查所有依赖项是否可用

### 标签已存在

**错误**：发布作业因镜像上已存在该标签而拒绝推送

**解决方案**：标签按设计是不可变的，且版本号就是 AI-SecurityGw 版本，因此这意味着该提供商已针对此版本完成镜像。如果 Registry 中缺少该版本，请针对现有标签重新运行镜像的 `Release` 工作流，而不是重新打标签

## 版本号规则

提供商版本原样就是 AI-SecurityGw 版本：稳定版为 `X.Y.Z`，候选发布版为 `X.Y.Z-rc.N`，每晚版为 `X.Y.Z-dev.N`。它表明提供商随哪个代理一起发布并针对其进行了审计；它不遵循 SemVer 的破坏性变更信号约定，因此破坏性变更改在 `CHANGELOG.md` 和 Registry 文档中公布。

版本 `0.1.0` 至 `0.4.0` 早于此规则，并作为独立线路保留在 Registry 中。`~> 0.4` 约束永远不会收到新的发布。

## 安全注意事项

1. **绝不要提交私钥**：GPG 私钥应仅作为 GitHub 秘密存储
2. **保护仓库秘密**：限制谁有权管理仓库秘密
3. **使用专用密钥**：考虑使用单独的 GPG 密钥专门用于提供商签名
4. **密钥轮换**：如果 GPG 密钥泄露，请生成新密钥、更新秘密，并向 Terraform Registry 注册新公钥
5. **密码短语**：为 GPG 密钥使用强密码短语，或使用无密码短语的密钥专门用于 CI/CD

## 参考

- [GoReleaser Documentation](https://goreleaser.com/)
- [Terraform Provider Publishing](https://www.terraform.io/docs/registry/providers/publishing.html)
- [HashiCorp GPG Signing Requirements](https://www.terraform.io/docs/registry/providers/publishing.html#signing-releases)
- [GitHub Actions Secrets](https://docs.github.com/en/actions/security-guides/encrypted-secrets)
- [Keep a Changelog](https://keepachangelog.com/)
