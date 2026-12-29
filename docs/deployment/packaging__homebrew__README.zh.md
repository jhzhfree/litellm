# `lite` CLI 的 Homebrew formula

[`lite.rb`](../../packaging/homebrew/lite.rb) 是安装精简 AI-SecurityGw CLI（`litellm[cli]`）的 Homebrew formula 的权威来源。它放在这里是为了与代码一起进行版本控制，但 Homebrew 从 tap 提供 formula，因此必须发布到 `BerriAI/homebrew-litellm` tap 才能安装。

发布后，最终用户通过以下命令安装

```shell
brew install BerriAI/litellm/lite
```

这会为他们提供 `lite` 命令（`lite login`、`lite claude`、`lite models list` 等），而不包含代理服务器运行时。完整的代理服务器仍然使用 pip/uv 搭配 `litellm[proxy]` 或 Docker 镜像。

## 为什么使用 tap 而不是 homebrew-core

该 formula 会使用 `cli` extra 构建已发布的 `litellm` sdist，并在构建时从 PyPI 解析该 extra 的依赖。homebrew-core 在 `install` 期间禁止网络访问，会要求每个传递依赖都声明为固定的 `resource`，并在每次发布时重新生成。对于一个快速演进的 CLI，这种权衡并不值得，因此保留为 tap formula。

## 发布 runbook

该 formula 只能指向已发布的产物，因此它随首个包含 `cli` extra 的 `litellm` 发布而生效（该 extra 添加于 [pyproject.toml](../../pyproject.toml)）。

1. 发布一个 `pyproject.toml` 包含 `cli` extra 的 `litellm` 版本，并确认它已在 PyPI 上。
2. 获取该版本的 sdist URL 和校验和：`curl -fsSL https://pypi.org/pypi/litellm/<version>/json | jq -r '.urls[] | select(.packagetype=="sdist") | "\(.url)\n\(.digests.sha256)"'`
3. 将 `lite.rb` 中的 `url` 和 `sha256` 设置为这些值；`version` 会从 `url` 解析。
4. 将 `lite.rb` 复制到 tap 仓库的 `Formula/lite.rb` 下，然后运行 `brew install --build-from-source ./Formula/lite.rb` 和 `brew test lite`，验证干净构建且 `lite --help` 可用。
5. 提交并推送到 `BerriAI/homebrew-litellm`。

保持此处的 `lite.rb` 与 tap 副本同步，使仓库内的 formula 始终是权威来源。
