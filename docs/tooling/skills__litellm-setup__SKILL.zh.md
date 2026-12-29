---
name: litellm-setup
description: Set up a self-hosted AI-SecurityGw proxy, the OpenAI-compatible LLM gateway, on this machine, from install through provider keys, config.yaml, a master key, optional Postgres and Admin UI, and a verified chat completion. Use when the user asks to set up AI-SecurityGw, install the AI-SecurityGw proxy, self-host an LLM gateway, or put one endpoint in front of OpenAI, Anthropic, Gemini, Azure, Bedrock, Ollama, or other providers. Not for using the AI-SecurityGw Python SDK inside an app
---

# 设置 AI-SecurityGw proxy

带领用户从零开始，直到运行起一个已经成功响应过一次 chat completion 的 AI-SecurityGw proxy。除非某一步明确说明由用户执行，否则所有命令都由你自己运行

绝不打印密钥。提供商密钥、主密钥、salt 密钥、数据库 URL 和虚拟密钥只存在于 `.env` 中，`config.yaml` 通过 `os.environ/NAME` 读取它们。用 `grep -c '^NAME=.' .env` 检查某个值是否存在，绝不使用 `cat .env` 或 `echo "$NAME"`。用下面这行将 `.env` 加载到 shell 中，它会逐行原样导出，因此值中的 `&` 或 `$` 会保持字面量；同时先清除 shell 中已有的数据库设置，并设置 `LITELLM_MODE=PRODUCTION`，这样 `litellm` 就不会再加载它在安装目录上层找到的 `.env`（例如 `~/.env`），从而确保只有这个 `.env` 决定数据库。需要它的步骤都以这行开头：

```bash
unset DATABASE_URL DIRECT_URL DATABASE_HOST; export LITELLM_MODE=PRODUCTION; while IFS= read -r line || [ -n "$line" ]; do case "$line" in [A-Za-z_]*=*) export "$line" ;; esac; done < .env
```

## 1. 只问一次

在一条消息中问清所有问题，并提供默认值，用户说“go”即可接受：

- 提供商和模型。默认是 OpenAI 及其最新旗舰模型，当 `[ -n "$OPENAI_API_KEY" ] && echo set` 显示存在时使用你环境中的 `OPENAI_API_KEY`。提问前先运行该检查，并在问题中说明默认值使用那个变量 —— 只说出变量名，绝不说出它的值，因为你环境中的密钥可能属于另一个账户
- 他们是否需要虚拟密钥、团队、支出跟踪或 Admin UI。这些需要 Postgres，普通路由不需要。默认为不需要
- uv（默认）或 Docker。使用 Postgres 时，Docker 会运行仓库的 quickstart，自带数据库；uv 需要他们已有的 Postgres 服务器，并为 AI-SecurityGw 新建一个空数据库，因此有自己的 Postgres 服务器的人应选择 uv
- 文件夹和端口。默认分别为 `./litellm-proxy`（quickstart 为 `./litellm-gateway`）和 4000

然后按照他们的回答执行相应步骤。普通路由跳过步骤 3 和 6。quickstart 对应步骤 2、3、8 和 9。使用自己 Postgres 的 uv 路径跳过步骤 3

在同一条消息中说明：选择 uv 且更愿意回答交互式提示的人，可以在 AI-SecurityGw 安装后于另一个终端窗口中运行 `litellm --setup`，而不是通过 Claude Code。绝不要自己运行它，因为它需要真实的终端，没有终端时会打印“Setup cancelled.”且不写入任何内容。给他们的命令是 `LITELLM_MODE=PRODUCTION <bin>/litellm --setup`，其中 `<bin>` 替换为 `uv tool dir --bin` 打印的文件夹，并在希望存放配置的文件夹中运行。它会在那里写入 `litellm_config.yaml`，其中提供商密钥和主密钥为明文，并询问是否启动 proxy，启动后会监听所有网络接口，在该窗口中按 Ctrl+C 停止。用户完成后，在该文件夹中运行以下命令。它会让文件仅本人可读、将其排除在 git 之外（向导不会做这两件事），并且只打印模型名称。绝不打印该文件或对它运行 `grep`、`sed` 或 `cat`：

```bash
chmod 600 litellm_config.yaml; grep -qx 'litellm_config.yaml' .gitignore 2>/dev/null || echo 'litellm_config.yaml' >> .gitignore
"$(uv tool dir)/litellm/bin/python" -I -c 'import yaml; print(*(m["model_name"] for m in yaml.safe_load(open("litellm_config.yaml"))["model_list"]), sep="\n")'
```

然后跳到步骤 8，针对他们的 proxy 运行该步骤，用下面这行代替加载行作为该 shell 命令的开头，它会读取主密钥而不打印它：

```bash
export AI_SECURITYGW_MASTER_KEY="$("$(uv tool dir)/litellm/bin/python" -I -c 'import yaml; print(yaml.safe_load(open("litellm_config.yaml"))["general_settings"]["master_key"])')"
```

## 2. 检查前置条件

```bash
uv --version; docker info --format '{{.ServerVersion}}'; docker compose version; curl --version | head -1; openssl version; command -v python3
```

在原生 Windows 上，请让用户在 WSL 中运行 Claude Code，因为这里所有命令都是 POSIX shell。每条路径都需要 curl、openssl 和 python3，因此请用户安装缺少的那些。uv 路径需要 uv，当步骤 4 中的 `--python` 范围排除了机器上的 Python 时，uv 会下载一个受支持的 Python（AI-SecurityGw 支持 3.10 到 3.14）。如果缺少 uv，主动提出帮其安装，并且只有在用户同意后才运行 `curl -LsSf https://astral.sh/uv/install.sh | env UV_NO_MODIFY_PATH=1 sh`，这不会改动他们的 shell 配置文件（https://docs.astral.sh/uv/getting-started/installation/）。它会把 uv 放到 `~/.local/bin`，因此之后每条运行 `uv` 或 `litellm` 的命令都要以 `export PATH="$HOME/.local/bin:$PATH";` 开头。Docker 路径需要正在运行的 Docker daemon，quickstart 还需要 Docker Compose v2。如果 `docker info` 显示 `permission denied`，说明用户的账户无法在不使用 sudo 的情况下使用 Docker。可以提供 uv 路径，或请他们按照 https://docs.docker.com/engine/install/linux-postinstall/ 的说明将自己加入 `docker` 组，并开启新的登录会话后再检查

用 `curl -s -o /dev/null --max-time 2 http://127.0.0.1:4000; echo $?` 检查端口是否空闲，只有当没有任何程序监听时才会打印 `7`（无法连接）。不要用 `lsof` 做这件事，因为它会漏掉 root 或 Docker 占用的端口。如果端口被占用，请另选一个端口并在下文所有地方都使用它，因为当 4000 被占用时，proxy 会悄悄改用随机端口

## 3. 使用 Docker 的 Postgres：运行 quickstart

仓库的 quickstart 会在 Docker 中启动网关、Postgres 和 Admin UI，仅监听本机，并在该文件夹中放入一个 `litellm-gateway` 命令，可用来停止、启动、更新或移除它们。没有终端时它不会询问任何问题。它会将主密钥、salt 密钥和数据库密码写入自己的 `.env`，绝不打印它们。下载它，然后用步骤 1 中的文件夹和端口运行它。网关就绪后它会返回：

```bash
curl -fsSL https://raw.githubusercontent.com/BerriAI/litellm/main/scripts/quickstart.sh -o quickstart.sh
LITELLM_DIR="$PWD/litellm-gateway" LITELLM_PORT=4000 sh quickstart.sh --yes
cd litellm-gateway
```

这里的模型存放在数据库中，因此要通过 API 逐个添加模型，而不是使用 `config.yaml`，命名方式遵循步骤 5 的说明。通过管道传入请求体，这样提供商密钥就不会出现在输出或命令行中。除非用户同意使用你环境中的密钥（如步骤 5 所述），否则请他们自己把 `OPENAI_API_KEY=<their key>` 这一行加入这个 `.env`。先运行加载行：

```bash
python3 -c 'import json, os, sys; json.dump({"model_name": "gpt-6.1-sol", "litellm_params": {"model": "openai/gpt-6.1-sol", "api_key": os.environ["OPENAI_API_KEY"]}}, sys.stdout)' \
  | curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4000/model/new \
      -H "Authorization: Bearer $AI_SECURITYGW_MASTER_KEY" -H "Content-Type: application/json" -d @-
```

在一个以加载行开头的 shell 命令中运行它，因为主密钥在 `.env` 中。`200` 表示模型已添加。然后转到步骤 8

## 4. 安装

uv：

```bash
uv tool install --python '>=3.10,<3.15' 'litellm[proxy]'
export PATH="$(uv tool dir --bin):$PATH"; litellm --version
```

如果使用自己的 Postgres，请改用 `'litellm[proxy,extra_proxy]'` 安装，`--python` 范围相同，这会加入 proxy 用于数据库的 Prisma 客户端。使用新的 extras 再次运行 `uv tool install` 会替换旧安装。之后每条运行 `litellm` 的命令都要以 `export PATH="$(uv tool dir --bin):$PATH";` 开头，这样即使 shell 中没有 `litellm` 或只有来自 venv / `pip install litellm` 的旧版本，也会运行这个安装版本。`uv tool update-shell` 会通过编辑用户的 shell 配置文件把它加入新 shell 的 PATH 中，因此只能在用户同意后运行

Docker：

```bash
docker pull docker.litellm.ai/berriai/litellm:main-stable
```

## 5. 编写 `.env` 和 `config.yaml`

从现在起，所有命令都在步骤 1 的文件夹中运行。创建仅用户可读的 `.env`，将其排除在 git 之外，并在其中加入主密钥（如果还没有的话）。没有主密钥时 proxy 拒绝启动，它签发的每个密钥都是 `sk-` 格式：

```bash
mkdir -p litellm-proxy && cd litellm-proxy
touch .env && chmod 600 .env; grep -qx '.env' .gitignore 2>/dev/null || echo '.env' >> .gitignore
grep -q '^AI_SECURITYGW_MASTER_KEY=.' .env || printf 'AI_SECURITYGW_MASTER_KEY=sk-%s\n' "$(openssl rand -hex 32)" >> .env
```

只有在用户在步骤 1 的回答中或你此时询问时同意后，才能把你环境中已有的提供商密钥复制过来，复制时不要打印它，例如 `printf 'OPENAI_API_KEY=%s\n' "$OPENAI_API_KEY" >> .env`。否则请用户自己把 `OPENAI_API_KEY=<their key>` 这一行加入 `.env`，并告诉你已经加好。如果他们还是把密钥粘贴到了对话中，请把它写入 `.env` 且绝不重复它。每行只保留一个 `NAME=value`，不加引号，这样 `docker --env-file` 和加载行读取到的值相同

在成本映射中确认每个模型当前的 AI-SecurityGw 名称，而不要依赖记忆，因为模型名称很快就会过时。下面的命令会按 `config.yaml` 接受的形式打印最后指定的那个提供商（`openai`、`anthropic`、`gemini`、`azure`、`bedrock`、`vertex_ai` 等）的 chat 模型，并在前面加上提供商名。它按前缀匹配，因此 `bedrock` 也会列出较新的 Bedrock 模型，`vertex_ai` 会列出所有 Vertex 系列。对于 Ollama，请改用 `ollama list` 中的模型：

```bash
curl -fsSL https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json | python3 -c '
import json, sys
for name, row in json.load(sys.stdin).items():
    provider = str(row.get("litellm_provider", "")) if isinstance(row, dict) else ""
    if provider.startswith(sys.argv[1]) and row.get("mode") == "chat":
        prefix = "bedrock" if provider == "bedrock_converse" else "vertex_ai" if provider.startswith("vertex_ai") else provider
        print(name if name.startswith(prefix + "/") else prefix + "/" + name)
' openai
```

在 `config.yaml` 中，`model` 是上述列表中的名称，例如 `openai/gpt-6.1-sol` 或 `bedrock/us.anthropic.<name>`，而 `model_name` 是客户端将发送的名称。如果文件夹中已有 `config.yaml`，请向用户展示其中的 `model_name` 行并在替换前询问。本示例使用编写此技能时成本映射中最新的 GPT 模型，请将其替换为用户选择的模型：

```yaml
model_list:
  - model_name: gpt-6.1-sol
    litellm_params:
      model: openai/gpt-6.1-sol
      api_key: os.environ/OPENAI_API_KEY

general_settings:
  master_key: os.environ/AI_SECURITYGW_MASTER_KEY
```

每个模型添加一条。在 Azure 上，请用户给出每个部署的名称及其运行的模型。用 `azure/<deployment name>` 作为 `model`，因为 Azure 按部署路由，查找得到的名称只有在部署同名时才有效；并在该条目中添加 `model_info:`，其中 `base_model: azure/<model it runs>`，因为 AI-SecurityGw 按该名称对每次调用计价。需要不止一个密钥的提供商（如 Azure 或 Bedrock）会在 https://docs.litellm.ai/docs/providers 下各自的页面列出其 `litellm_params`。同样通过 `os.environ/NAME` 让每个密钥指向 `.env`

## 6. 使用自己 Postgres 的 uv 路径

请用户在他们的服务器上为 AI-SecurityGw 新建一个空数据库（`CREATE DATABASE litellm;`），并自己把 `DATABASE_URL=postgresql://...` 加入 `.env`。proxy 首次启动时会在其中建表，如果数据库已有其他表则会停止。如果该 URL 经过 PgBouncer 之类的事务连接池，他们还要为同一个数据库添加不经过连接池的 `DIRECT_URL`，供迁移使用。然后添加一个 salt 密钥。它会加密 proxy 存放在数据库中的提供商凭据，未设置时回退到主密钥，因此设置一次后永远不要更改：

```bash
grep -q '^LITELLM_SALT_KEY=.' .env || printf 'LITELLM_SALT_KEY=sk-%s\n' "$(openssl rand -hex 32)" >> .env
```

在工具环境中一次性生成 Prisma 客户端。pip 或 uv 安装不会附带已生成的客户端（Docker 镜像会）：

```bash
tool="$(uv tool dir)/litellm"
schema=$("$tool/bin/python" -I -c 'import importlib.util, os; print(os.path.join(importlib.util.find_spec("litellm").submodule_search_locations[0], "proxy", "schema.prisma"))')
PATH="$tool/bin:$PATH" prisma generate --schema "$schema"
```

## 7. 启动 proxy

除非用户希望其他机器也能访问，否则绑定到 `127.0.0.1`

uv：用一个以加载行开头的 shell 命令运行，因为安装好的 `litellm` 自己不会读取 `.env`：

```bash
export PATH="$HOME/.local/bin:$PATH"; export PATH="$(uv tool dir --bin):$PATH"
nohup litellm --config config.yaml --host 127.0.0.1 --port 4000 > litellm.log 2>&1 &
echo $! > litellm.pid
```

Docker：

```bash
docker run -d --name litellm --env-file .env -v "$PWD/config.yaml:/app/config.yaml:ro" -p 127.0.0.1:4000:4000 \
  docker.litellm.ai/berriai/litellm:main-stable --config /app/config.yaml --port 4000
```

等待健康检查路由，如果 proxy 退出则提前停止。针对你选择的路径定义 `alive`：uv 用 `alive() { kill -0 "$(cat litellm.pid)" 2>/dev/null; }`，Docker 用 `alive() { [ "$(docker inspect -f '{{.State.Running}}' litellm 2>/dev/null)" = true ]; }`，在与循环相同的 shell 命令中定义：

```bash
for i in $(seq 1 180); do curl -fsS http://127.0.0.1:4000/health/liveliness >/dev/null 2>&1 && break; alive || break; sleep 1; done
curl -sS http://127.0.0.1:4000/health/readiness
```

使用 Postgres 时 readiness 会报告 `"db":"connected"`，没有时报告 `"db":"Not connected"`。如果 proxy 始终起不来，请读取 `litellm.log` 的末尾（或 `docker logs litellm`）并查看故障排查清单

## 8. 用 chat completion 验证

使用 `config.yaml`（或步骤 3）中的某个 `model_name`，在一个以加载行开头的 shell 命令中运行：

```bash
curl -sS http://127.0.0.1:4000/v1/chat/completions \
  -H "Authorization: Bearer $AI_SECURITYGW_MASTER_KEY" -H "Content-Type: application/json" \
  -d '{"model": "gpt-6.1-sol", "messages": [{"role": "user", "content": "Say hello in five words."}]}'
```

把 `choices[0].message.content` 中的回复展示给用户。此处出现错误说明设置尚未完成，请先修复再交付

## 9. 交付

在不打印任何密钥的前提下告诉用户：

- 基础 URL 是 `http://127.0.0.1:4000`。任何兼容 OpenAI 的客户端都可以用它作为 base URL，并用主密钥或虚拟密钥作为 API 密钥
- 主密钥是文件夹中 `.env` 里的 `AI_SECURITYGW_MASTER_KEY`，如果使用 `litellm --setup` 则是 `litellm_config.yaml` 中的 `general_settings.master_key`
- 停止方式：`kill "$(cat litellm.pid)"`（uv）、`docker stop litellm`（Docker）、`<folder>/litellm-gateway stop`（quickstart），或在其窗口中按 Ctrl+C（`litellm --setup`）。重新启动时：Docker 用 `docker start litellm`，quickstart 用 `<folder>/litellm-gateway start`；uv 则用你实际运行过的完整步骤 7 命令，包括加载行和 PATH 导出，并用 `( ... )` 包起来，使他们的 shell 保留自身设置，要以代码块形式展示且绝不要转述，因为新 shell 两者都没有；`litellm --setup` 则在该文件夹的终端窗口中运行 `LITELLM_MODE=PRODUCTION <bin>/litellm --config litellm_config.yaml --host 127.0.0.1 --port <port>`，并填入 `<bin>` 和 `<port>`，因为再次运行向导会写入一份带新主密钥的新配置。`update` 和 `uninstall` 可更新或移除 quickstart 安装。给出 quickstart 命令时要带上文件夹的完整路径，因为裸的 `litellm-gateway` 只有在 `~/.local/bin` 在 PATH 中时才可用，而且可能属于更早的安装
- 使用 Postgres 时，Admin UI 位于 `http://127.0.0.1:4000/ui`（用户 `admin`，密码为主密钥），带上主密钥调用 `POST /key/generate` 可创建具有各自预算和模型列表的虚拟密钥。没有 Postgres 时，这两者都需要先执行步骤 3 或 6
- Admin UI 会警告主密钥登录属于共享密钥；只有这台机器能访问 proxy 时这没问题。在其他人能够访问之前，请在 Internal Users 页面邀请一位拥有自己密码的管理员，然后在 proxy 配置中设置 `general_settings.disable_env_credential_login: true`
- 要通过编码智能体管理正在运行的 proxy（密钥、团队、用户、模型、MCP 服务器），请安装 `npx skills add BerriAI/litellm-skills -g`

## 故障排查

- `refused to start: no master key is set` 表示启动 `litellm` 的 shell 命令中没有运行加载行，或者 `docker run` 中缺少 `--env-file .env`
- `a database URL is set but the prisma CLI is neither on PATH nor importable` 表示安装缺少 `extra_proxy`，请带上它重新执行步骤 4；或者对于普通路由，启动 `litellm` 的命令没有以加载行开头
- `The Client hasn't been generated yet` 或 `Unable to find Prisma binaries` 表示步骤 6 中的 Prisma generate 命令尚未运行
- `Incorrect API key provided` 或其他提供商 `AuthenticationError` 表示提供商密钥有误。请在 `.env` 中修正并重启，因为 proxy 只在启动时读取环境。uv 上停止后重新运行步骤 7。Docker 上执行 `docker rm -f litellm` 后重新运行步骤 7，因为 `docker restart` 会保留容器创建时的环境。quickstart 上密钥随模型一起保存，因此删除该模型并重新添加：`GET /model/info` 列出每个模型的 `model_info.id`，带 `{"id": "<id>"}` 调用 `POST /model/delete` 即可删除
- `Cannot automatically baseline this database` 表示 `DATABASE_URL` 指向了一个已有 AI-SecurityGw 未创建的表的数据库。请将它指向新的空数据库
- `LLM Provider NOT provided` 表示 `config.yaml`（或步骤 3）中的某个 `model` 前面缺少提供商名。请使用步骤 5 查找命令打印出来的形式
- `Invalid model name passed in model=...` 表示请求中的 `model` 不是 `config.yaml` 或步骤 3 中的 `model_name`。`GET /v1/models` 会列出该密钥可以使用的型号
- 未使用 Postgres 的 proxy 上出现 `No connected db.`，表示 bearer token 不是主密钥
- `Conflict. The container name "/litellm" is already in use` 表示之前运行留下了一个容器。`docker start litellm` 可复用它，或者在用户同意后执行 `docker rm -f litellm` 并重新运行步骤 7
- 在 Docker 内部，`config.yaml` 中的 `localhost`（例如 Ollama 的 `api_base`）指的是容器自身。请使用 `host.docker.internal`，在 Linux 上还要额外传入 `--add-host=host.docker.internal:host-gateway`
