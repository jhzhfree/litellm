# 贡献者指南

本目录存放真实的端到端测试套件，针对运行中的真实代理和真实提供商 API 验证产品正确性。本指南的目标很简单：当你发布一个功能时，添加 e2e 覆盖，按照生产环境的方式走通该功能，覆盖它触及的每条路由和每个边界情况，以便日后破坏它的变更首先在这里失败

在添加测试之前请阅读本文，我建议同时通读 AGENTS.md

向本目录贡献时，请先通过 issue 或 pull request 讨论你希望做出的更改。我们要求提供截图以及测试在真实代理上运行的证明。

## 设置

这些套件针对运行中的代理运行，因此先启动一个：在本地运行 litellm 代理。将其指向一个配置，该配置预先接好套件使用的示例模型（`gpt-5.5`、`claude-haiku-4-5`、`gemini-2.5-flash`、`openai-text-embedding-3-small`），使用你 `.env` 中的密钥，并启用提示词存储、redis 缓存、配额套件依赖的快速预算重新调度器，以及 `router_settings.optional_pre_call_checks: ["prompt_caching"]`，路由器套件的提示词缓存亲和性测试会从 `GET /router/settings` 读回它，缺少时会失败。如果你的测试需要另一个模型、价格覆盖或预先声明的护栏，请将其添加到该配置并在测试中读回，而不是硬编码值

## 在本地运行测试

1. 用 `export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"` 生成主密钥。在此目录创建一个 `.env` 文件，包含示例模型使用的提供商密钥以及你的配置读回的 Postgres/Redis 连接信息：

   ```bash
   LITELLM_MASTER_KEY="sk-<your-master-key>"
   DATABASE_URL="postgresql://llmproxy:dbpassword9090@localhost:5432/litellm"
   REDIS_HOST="localhost"
   REDIS_PORT="6379"
   OPENAI_API_KEY="sk-..."
   ANTHROPIC_API_KEY="sk-..."
   GEMINI_API_KEY="..."
   ```

2. 启动一个 Postgres 和一个 Redis 供代理使用。仓库根目录的 `docker-compose.yml` 已在 `5432` 定义了 Postgres；`docker run -p 6379:6379 redis:7` 可覆盖 Redis。将 `DATABASE_URL` / `REDIS_HOST` / `REDIS_PORT` 指向你运行的实例。只要设置了 `REDIS_HOST`，直接读取 Redis 的测试就默认采用部署形态（TLS + 集群模式），因此对于本地独立 Redis，还要设置 `REDIS_CLUSTER=false` 和 `REDIS_SSL=false`（当 Redis 需要认证时还要设置 `REDIS_PASSWORD`）

3. 先启动 JWT API 测试所认证的身份提供商，再针对你的配置启动 litellm 代理，并确认两者都已就绪。它是真实的 Keycloak，运行 `tests/e2e/idp_realm.json` 中的 realm，代理信任它是因为 `JWT_PUBLIC_KEY_URL` 指向该 realm 的 JWKS。代理会缓存 JWKS `public_key_ttl`（600s），并且不会在遇到未知 `kid` 时重新获取，因此重启时要保留其数据卷；如果你有意替换该卷，请重启代理：

   ```bash
   docker run -d --name litellm-e2e-idp -p 8480:8080 \
     -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD=admin \
     -v "$PWD/tests/e2e/idp_realm.json:/opt/keycloak/data/import/realm.json:ro" \
     -v litellm-e2e-idp-data:/opt/keycloak/data \
     quay.io/keycloak/keycloak:26.7.3 start-dev --import-realm
   curl -fs --retry 30 --retry-delay 2 --retry-all-errors http://127.0.0.1:8480/realms/litellm-e2e/.well-known/openid-configuration
   export JWT_ISSUER=http://127.0.0.1:8480/realms/litellm-e2e
   export JWT_AUDIENCE=litellm-e2e
   export JWT_PUBLIC_KEY_URL="$JWT_ISSUER/protocol/openid-connect/certs"
   litellm --config <your-e2e-config>.yml --port 4000
   curl -fs http://localhost:4000/health/liveliness
   ```

   测试通过 `E2E_KEYCLOAK_URL`（默认 `http://127.0.0.1:8480`）访问 Keycloak，并通过其 admin API 配置身份，因此还需要 `E2E_KEYCLOAK_ADMIN_USER` 和 `E2E_KEYCLOAK_ADMIN_PASSWORD`（上面的临时容器为 `admin` / `admin`；部署栈从 secret 中获取）。JWT 认证是企业功能，因此代理环境需要 `LITELLM_LICENSE`，配置需要下面的 JWT 配置块。`enable_jwt_auth` 只将带有三个点分隔片段的 bearer 令牌路由到 JWT 路径，因此 `sk-` 虚拟密钥和主密钥在其他所有套件中仍可工作。`proxy_batch_write_at` 被降低，以便 JWT 支出归属测试在轮询截止时间之前就能看到其行：

   ```yaml
   general_settings:
     proxy_batch_write_at: 5
     enable_jwt_auth: true
     litellm_jwtauth:
       user_id_jwt_field: sub
       user_email_jwt_field: email
       team_ids_jwt_field: groups
       user_id_upsert: true
   ```

   将 `JWT_ISSUER` 设置为测试运行方使用的确切 realm URL，并设 `JWT_AUDIENCE=litellm-e2e`。realm 显式映射此 audience、`sub`、`email` 和 `groups`；代理从其 JWKS 端点获取真实签名密钥。拒绝测试使用不同 audience 或 issuer 的签名令牌，并验证相应的拒绝原因。issuer 测试在向隔离的、动态命名的测试 IdP 请求令牌时使用不同的 HTTP Host

   Keycloak 的 password grant 只是测试专用的配置快捷方式，不是生产登录建议。`litellm-e2e-admin` 客户端添加了代理的 admin scope；普通客户端没有。绝不要在隔离的测试栈之外复用这个宽松的 realm

   管理测试可以用 `client.with_caller(Caller(...))` 绑定一次凭据；直接调用、委托的辅助函数和副本读回都会保留该调用方。显式的 `caller_key` 参数会覆盖绑定。保留原始的主密钥客户端用于引导和清理。`actor_factory` 惰性配置数据库角色和租户成员关系，其中 `database_role` 令牌不带 groups，`group_scoped` actor 保留现有的团队路由门控。令牌铸造通过 `actor.mint_caller(idp)` 显式完成。工厂运行时不带后端重试，并报告清理失败。`coverage_registry/management_cases.py` 记录精确的 canary 节点和非秘密的 actor 标签；CI 执行断言会拒绝缺失或跳过的 actor 行

   对于选择加入的浏览器 profile，先启动现有 IdP，然后运行 `.github/e2e-stack/oidc-profile.sh "$PROXY_BASE_URL" <server-command>`。包装器创建一个机密客户端，带有精确的 `/sso/callback` 重定向和 S256 PKCE，仅通过子进程环境传递客户端密钥，并在退出时移除客户端。它使用现有的通用 OIDC 处理器和 `GENERIC_USER_ID_ATTRIBUTE=sub`。跨重启保留 IdP 的 PostgreSQL 数据

   `tests/e2e/ui/playwright.oidc.config.ts` 使用已经运行的 OIDC 栈和独立的存储/输出文件。为某个已播种的 actor 提供 `E2E_OIDC_UI_URL`、`JWT_ISSUER`、`E2E_OIDC_USERNAME` 和 `E2E_OIDC_PASSWORD`。其 setup 遵循真实登录和回调路径。当前的 Python canary 限定浏览器客户端配置以及令牌/userinfo 身份映射。`ui/oidc/` 下的 spec 驱动真实的仪表板 SSO 登录和真实的 `lite login`，因此用 `EXPERIMENTAL_UI_LOGIN=true` 和至少一个它确实能服务的模型启动代理。CLI spec 从 `PATH` 运行 `lite`，除非 `E2E_LITE_CLI` 指定了另一个可执行文件，并且它给 CLI 一个临时的 `HOME` 且禁用 keyring，因此绝不会触碰你自己的登录。主 `playwright.config.ts` 忽略 `oidc/`

   每次成功的 IdP 创建都会立即注册清理，包括部分设置失败的情况。清理失败会发出警告。令牌按需铸造，过期测试相对于令牌实际的 `exp` 等待，并做有界时钟偏移检查。要在本地检查首次尝试的行为，用 `--reruns 0` 运行两个文件：

   ```bash
   E2E_KEYCLOAK_ADMIN_USER=admin E2E_KEYCLOAK_ADMIN_PASSWORD=admin \
     uv run pytest tests/e2e/other/test_jwt_auth_e2e.py tests/e2e/management/test_jwt_management_e2e.py --reruns 0 -v
   ```

   Buildkite 针对由 project-releaser 部署在临时栈旁边的 Keycloak 运行此套件。即使复用另一个 commit 的网关镜像，它也会从测试运行方修订版本获取 realm。运行方配置 issuer/audience 校验，并将 realm、密钥和用户存储在栈的 PostgreSQL 中的独立 schema 里，因此替换 Keycloak 会保留令牌有效性。它在运行测试前等待 realm 发现。丢失整个临时数据库会使栈失效。Keycloak 会跳过对已存在 realm 的导入，因此 realm 导出的更改需要新的栈（或有意替换本地数据卷）。没有它的栈会让 JWT 测试失败而不是跳过

4. 针对它运行一个套件；harness 读取 `LITELLM_PROXY_URL`（默认 `http://localhost:4000`）。套件的客户端依赖（提供商 SDK、websockets）位于 `e2e-dev` 依赖组；`make bootstrap` 会安装它，运行时指定该组可让命令在任何环境状态下工作：

   ```bash
   uv run --group e2e-dev pytest tests/e2e/llm_translation/ -v
   ```

   `management/` 套件中的浏览器测试通过 playwright 驱动代理在 `/ui` 提供的仪表板，playwright 是 `importorskip` 背后的可选依赖（该套件的 API 测试无需它即可运行）。它位于 `e2e-dev` 依赖组；连同其浏览器一起安装：

   ```bash
   uv sync --inexact --group e2e-dev
   uv run playwright install chromium
   ```

   它们还需要一个捆绑 UI 包含被测更改的代理，因此从你的分支运行代理（可编辑安装会提供你的 checkout 构建的 UI）

某些套件需要裸代理不会启动的额外服务。`logging/` 的 OTEL trace 完整性测试从 `http://localhost:16686` 的 jaeger 查询 API 读回 span（用 `E2E_OTEL_QUERY_URL` 覆盖）；运行 `jaegertracing/all-in-one`，并用 `LITELLM_OTEL_V2=true`、`otel` 回调以及指向其 OTLP 摄取端的 `OTEL_EXPORTER_OTLP_ENDPOINT` 启动代理。`mcp/` 套件需要代理可访问的 `mcp_tests/mcp_e2e_upstream_server.py` 中确定性上游 MCP 服务器

### 密钥管理器通道

`key_management_system` 是代理全局的，因此 `secret_manager/` 测试每个后端运行一次，每次针对各自的代理。后端是 `hashicorp_vault` 和 `cyberark`（CyberArk Conjur）。`E2E_SECRET_MANAGER` 选择加入并命名后端（`secret_backends.BACKENDS` 的一个键）。代理从 `gateway/secret_manager_<system>_ci_config.yml` 启动，测试通过该后端的 `SecretStore` 访问同一管理器。这些管理器是企业功能，因此代理需要许可证。`secret_manager/backend.sh` 在 Docker 中运行任意后端并写入其 env，因此每个通道在本地都以相同方式运行：

```bash
bash tests/e2e/secret_manager/backend.sh up cyberark
(set -a; . ~/.cache/litellm-e2e-secret-manager/cyberark/proxy.env; set +a; env -u OPENAI_API_KEY LITELLM_LICENSE=... \
  LITELLM_MASTER_KEY="$LITELLM_MASTER_KEY" DATABASE_URL=... uv run litellm --config tests/e2e/gateway/secret_manager_cyberark_ci_config.yml --port 4000)
(set -a; . ~/.cache/litellm-e2e-secret-manager/cyberark/tests.env; set +a; OPENAI_API_KEY=... \
  uv run --group e2e-dev pytest tests/e2e/secret_manager/ -v)
bash tests/e2e/secret_manager/backend.sh down cyberark
```

`E2E_SECRET_MANAGER_PORT` 将管理器移出常用端口（Vault 为 8200，Conjur 为 8080），`E2E_SECRET_MANAGER_DIR` 移动 env 文件。保持该目录私有，因为两个文件都包含可用的管理员凭据。让 `OPENAI_API_KEY` 不出现在代理环境中。测试以每个测试的新名称将运行方的密钥复制到管理器中，因此调用成功证明密钥来自管理器，而不是管理器出错时 `get_secret` 采用的 `os.environ` 回退

后端在其 `SecretBackend.capabilities` 中声明支持的内容，需要并非所有后端都具备的能力的测试带有 `@pytest.mark.requires_capability(...)`，因此在缺少该能力的通道上会被取消选择，而不是失败或跳过。CyberArk 没有 `deletes_stored_keys`，因为代理的删除回答 `not_supported` 且 Conjur 保留密钥，因此删除测试只在 Vault 通道运行

要添加后端，不改测试和标记，添加：

1. `secret_manager/secret_store_<system>.py`：一个 `SecretStore`（`write`、缺失时返回 None 的 `read`、幂等的 `destroy`），通过 `e2e_http` 的外部辅助函数封装管理器自身的 API，从 `E2E_<SYSTEM>_*` 环境变量读取，以及一个 `SecretBackend`，其 `system` 是 litellm 的 `KeyManagementSystem` 值，`capabilities` 列出其支持的内容
2. 它在 `secret_backends.BACKENDS` 中的条目
3. `gateway/secret_manager_<system>_ci_config.yml`，复制现有通道的配置，只更改 `key_management_system`
4. `secret_manager/backend.sh` 中的 `up_<system>` 函数，启动管理器并写入 `proxy.env` 和 `tests.env`
5. 一个 CI 步骤，运行 `backend.sh up <system>`（或相同的容器作为 sidecar），用 `proxy.env` 和许可证启动代理，并用 `tests.env` 运行 pytest

### 录制与回放

录制/回放的范围仅限于代理与提供商之间的流量。在 `E2E_FIXTURE_MODE=record` 下，harness 启动本地提供商边缘服务器，接入边缘的测试将其部署的 `api_base` 指向它，代理发起的每个提供商调用都被逐字转发并写入 fixture 包（默认 `tests/e2e/.fixtures`，用 `E2E_FIXTURE_DIR` 覆盖）。`E2E_FIXTURE_MODE=replay` 针对相同的真实代理和数据库运行相同测试，但边缘从包中回答代理的提供商调用，而不是由提供商回答，因此运行不发起任何提供商调用、不产生任何花费，而密钥认证、路由、成本计算和支出日志写入仍然真实执行。未设置（或 `live`）的行为与旋钮出现之前完全一致。录制和回放都需要代理启动；只是把提供商移出回路

```bash
E2E_FIXTURE_MODE=record E2E_FIXTURE_DIR=/tmp/e2e-fixtures uv run pytest tests/e2e/quota_management/spend_tracking/test_provider_edge_spend_e2e.py -v
E2E_FIXTURE_MODE=replay E2E_FIXTURE_DIR=/tmp/e2e-fixtures uv run pytest tests/e2e/quota_management/spend_tracking/test_provider_edge_spend_e2e.py -v
```

包保留在本地。`tests/e2e/.fixtures` 被 gitignore，因为包包含逐字的提供商响应体，并且自录制起七天后过期，所以回放前先录制想要的套件，绝不要提交结果。CI 出于同样的原因也将其包排除在 git 之外，作为私有的 GitHub Actions artifact 而不是提交的文件

在 CI 中，`.github/workflows/e2e_record_replay.yml` 通道按计划运行录制和回放。周六的 cron 针对真实提供商录制 `replayable` 标记的测试，并将包发布为私有的 `e2e-fixtures-bundle` artifact，附带 SHA-256 边车文件；工作日的 cron 按其固定摘要拉取该 artifact，解压前校验校验和，并用故意设为虚假值的提供商凭据回放，因此任何曾触达真实提供商的运行都会失败而不是通过。出站哨兵（`.github/scripts/e2e_egress_sentinel.py`）在整个回放任务中将会提供商主机名固定到本地 sink，并计数每一个到达它们的连接，任务断言该计数为零，因此密封性通过测量而非账单缺失来证明。周六失败不会发布包，因此下一个工作日找不到新鲜包并大声失败，而不是回放一周前的录制，七天新鲜度门会对任何与真实提供商偏离太远的包硬失败。从 Actions 标签页用 `mode` 输入按需运行该通道：`record` 重新录制并重新发布，`replay` 回放当前包。测试通过在边缘接线之上带有 `@pytest.mark.replayable` 加入该通道，因此只给那些提供商流量确实能以零出站回放的测试添加该标记

一个坑：回放的响应复用录制的提供商响应 id，而该 id 是 `LiteLLM_SpendLogs` 的主键，因此针对仍保留录制运行时行的数据库回放会静默去重支出写入，支出断言因零行而失败。用 `E2E_RESET_SPEND_LOGS=1`（并在 pytest 环境中设置 `DATABASE_URL`）运行上面两个命令，使每个会话在结束后截断支出日志表，或将回放指向一个全新的数据库

另一个坑，根源相同：录制和回放确定性地派生每个测试的令牌（包括模型名称，因此回放会重新生成录制运行发送的精确请求），这意味着被中断的早期运行留在数据库中的边缘接线部署，其模型名称与当前运行新注册的部署相同。代理于是会在一个模型组下持有两个部署并在两者间负载均衡，由于残留部署的 `api_base` 指向早期运行的边缘进程（已消失），落在它上面的调用会以连接错误失败，这看起来像传输 bug，实际是陈旧的行。为每次录制或回放运行使用全新数据库，或让运行完成以便其 teardown 删除注册内容，绝不在背靠背的录制/回放会话之间复用一个长期运行的代理。CI 为每个任务提供各自的空数据库和各自的代理，因此不会遇到这个问题

任何偏离录制的提供商调用，回放都会以 HTTP 599 回答，响应体指出计算出的键和最接近的录制键，因此测试大声失败而不是静默转真实；超过七天的包会在收集时失败并指出其年龄；无论哪种情况，修复方法都是重新录制。只有注册了边缘接线部署的测试参与：其他所有测试在每种模式下都真实访问其提供商，所以只录制你要回放的套件。如果代理在容器中运行，设置 `E2E_PROVIDER_EDGE_ADVERTISE_HOST`（例如 `host.docker.internal`），使代理存储的 api_base 能到达 pytest 主机上的边缘，并设置 `E2E_PROVIDER_EDGE_BIND_HOST=0.0.0.0` 使边缘接受它。目前接入边缘的套件是 `quota_management/spend_tracking/test_provider_edge_spend_e2e.py`、`llm_translation/test_chat_completions_contract_e2e.py`、`llm_translation/test_embeddings_endpoint_e2e.py` 中的 OpenAI 注册、`llm_translation/test_messages_e2e.py` 中的 Anthropic 测试（流式和非流式），以及 `batches/` 背后的 OpenAI batch 部署。流式响应按提供商发送的分块序列回放，而不是一个缓冲的响应体。有关包格式、边缘设计和当前限制（Bedrock），参见本目录的 `AGENTS.md`。计划的 CI 录制/回放通道如上所述

标记了 `@pytest.mark.e2e` 的测试在没有代理回答 `/health/liveliness` 时会硬失败，因此如果运行因 setup 阶段的 `No live proxy` 变红，意味着代理没有启动；它们绝不会因为缺少代理而跳过，因此代理缺失不会被误认为通过

## 一个完整测试的样子

功能测试只有按以下顺序端到端走通该功能才算完整

1. CREATE 资源（密钥 / 团队 / 预算 / ...）并立即将删除排队
2. CONFIGURE 在该资源上设置功能的配置（分配预算、开启压缩、设置限制）
3. ACT；像生产一样通过网关驱动真实流量（正确的模型、真实的认证头、足够多的调用以真正触发行为）
4. SETTLE；轮询 DB / 支出日志直到写入落地。写入最终一致（支出在 proxy_batch_write_at 刷新，约 60s），因此轮询到截止时间。绝不要 sleep 一次
5. ASSERT 功能承诺的记录状态（spend > budget、成本降低、标签归属等）
6. ASSERT 网关返回的强制行为（429 budget_exceeded、阻止、拒绝等）
7. TEARDOWN；删除你创建的每个资源

### 使其成为完整的唯一规则

它必须断言两侧：记录状态（第 5 步）和强制行为（第 6 步）

只检查"调用通过了"，或只检查支出而不检查 429 的测试都不完整；它在检查管道，而不是产品承诺

### 示例：预算强制

```
create a key                     -> (1)
assign a budget                  -> (2)
send a bunch of calls            -> (3)
poll for db spend                -> (4)
assert spend > budget            -> (5)
assert status_code == 429        -> (6)  ("budget_exceeded")
key auto-deleted on teardown     -> (7)
```

### 每个测试填写的骨架

```
setup     ->  create the resource + queue cleanup
configure ->  apply the feature's knob
act       ->  send real calls like production
settle    ->  poll the DB until the write lands
assert    ->  recorded state is correct   (the feature happened)
assert    ->  gateway enforced it         (the product promise held)
teardown  ->  delete everything you created
```

如果缺少某一步，测试就没有完成。这就是整个模式

## 风格：将模式写进一个类

将某个功能的用例保存在一个类中，使文件读起来像是该功能在生产中如何表现的规格。类名说明被测对象。每个方法是一个行为。把它当作记录契约，大致意图是

```python
# pseudo-code to convey intent
class TestPromptCompression:
    def test_prompt_compression_add_to_virtual_key(self):
        new_key = self.resources.create_key(user_id, compression=True)  # turn the feature on
        resources._defer(new_key)  # queue key deletion

    def test_prompt_compression_accumulate_spend(self, key_id, user_id):
        for _ in range(10):
            response = self.resources.proxy.post("gemini-2.5-flash", key_id, user_id)
        compressed_value = ...
        assert response.cost == compressed_value  # the cost was actually reduced
```

那段代码片段只传达意图。你实际编写的内容使用真实 harness：套件的 `client` fixture、用于自动删除密钥的 `scoped_key` fixture、`models.py` 中带类型的 pydantic 请求体，以及对带标签联合结果调用 `unwrap(...)`。`tests/e2e/llm_translation/test_custom_pricing_e2e.py` 是可供复制的参考。它创建一个 scoped key，驱动真实的 gemini 调用，轮询 `/spend/logs` 到截止时间以获取成本明细行，然后断言输入和输出成本与配置的自定义费率匹配，且兄弟部署保持自己的价格。在编写自己的测试前先阅读它

## 使用共享传输，绝不直接碰 requests

每个 HTTP 调用都走共享传输，绝不在测试中通过 `requests.*`。`e2e_http.py` 是唯一允许调用 `requests.*` 的模块，CI 通过 `tests/code_coverage_tests/check_e2e_no_raw_requests.py` 强制这一点。导入 requests 的测试会通不过检查

一个刻意的例外：`llm_translation/` 中的 LLM 端点调用通过套件的 `sdk` fixture（`llm_translation/sdk_clients.py`）使用真实提供商 SDK（OpenAI、Anthropic），因为这正是客户实际针对代理运行的（LIT-4577）。管理路由和没有官方 SDK 覆盖的端点继续使用共享传输，两种情况下都禁止原始 HTTP 客户端导入

结构分层以使测试保持声明式

`transport.py` 暴露一个 `Transport` Protocol，包含 `post`、`get`、`delete`、`send`、`stream`、`probe`，以及 `bearer(key)` 和 `master` 请求头。`HttpTransport` 实现它，`SplitTransport` 按路径将每个调用路由到数据平面或控制平面，因此控制平面/数据平面分离的部署无需测试做任何更改

`proxy_client.py` 包含 `ProxyClient`，这是一个冻结的 dataclass，包装 `Transport` 并添加测试复用的操作：`generate_key` / `delete_key` / `key_info`、`model_info`、LLM 调用 `chat` / `chat_stream` / `embed` / `ocr`、支出读回 `spend_logs`，以及循环到 `poll_timeout` 而非 sleep 一次的轮询辅助函数 `poll_logs_for_key` / `poll_logs_for_request_id`。它作为会话级 `proxy` fixture 暴露（见 tests/e2e/conftest.py），每个套件的 `client` fixture 依赖并注入它。在此处将新路由添加为方法，以便其他套件免费获得

每个套件提供自己的 `client` fixture（见 `llm_translation/passthrough_client.py`），这是一个冻结的 dataclass，持有共享的 `ProxyClient`（作为 `.proxy`）并添加套件专属路由。清理通过同一个 `ProxyClient` 运行，因此测试创建的任何密钥或客户都会被 `resources` fixture 拆除

请求体和响应体是 `models.py` 中带类型的 pydantic 模型。只建模测试读取的字段，任何东西都不传递原始字典。结果作为 `Result[R]` 带标签联合返回（`Success`、`NetworkError`、`UnauthorizedError`、`RateLimitedError`、`ValidationError`、`UnknownApiError`）。用 `match` 处理它们，或在非成功应使测试失败时调用 `unwrap(...)`。harness 硬失败且绝不跳过：标记 `e2e` 的测试在没有代理回答其存活探针时失败，一旦请求到达代理，任何错误行为同样硬失败，因此代理缺失会让运行变红，而不是被误认为通过

用 `@pytest.mark.e2e` 标记真实测试（在类或模块上）。对 harness 本身的纯覆盖位于 `tests/e2e_harness/`，无需代理即可运行（`LITELLM_MASTER_KEY=sk-harness uv run pytest tests/e2e_harness`）。需要默认栈不携带的代理配置的测试放在选择加入的标记之后（`managed_files`、`prompt_caching_stack`、`weekly`），除非设置了相应的环境变量，否则都取消选择；`conftest.py` 中的 `OPT_IN_MARKERS` 将标记映射到环境变量，覆盖率收集器只在环境变量设置时才计入这样的单元格。用 `scoped_key` 获取自动删除的全新全模型密钥，当需要创建和拆除不止一个密钥时用 `resources`，并用 `e2e_config` 中的 `unique_marker()` 防止提示词、标签和客户 id 在并发运行和共享响应缓存中冲突

## 提交前步骤

在推送之前

1. 运行 `make lint-e2e-basedpyright`（或在更改已暂存时运行 `make check`）；harness 是完全类型化的，该门槛允许零 basedpyright 错误，在 CI 中对任何触及 `tests/e2e/**/*.py` 或 `tests/e2e_harness/**/*.py` 的 PR 强制检查

2. 将测试需要的模型添加到本地代理加载的配置中

3. 在本地启动 litellm 代理并针对它运行你的套件：

   ```bash
   litellm --config <your-e2e-config>.yml --port 4000
   uv run --group e2e-dev pytest tests/e2e/<your_suite>/ -v
   ```

4. 截取测试运行的截图并作为证明附到 PR

5. 如果测试因为暴露了产品中的真实问题而失败，请在 PR 中明确标记，而不是反复修改测试直到它通过

### 严格无状态回放匹配

在录制和回放时都设置 `E2E_REPLAY_MATCH_PROFILE=stateless_v1`，将 OpenAI `/v1/chat/completions` 和 Anthropic `/v1/messages` 请求绑定到其上游目标、有序的查询对、语义头和字面 JSON 内容。默认仍是 `legacy`。严格包使用格式 5，不能作为 legacy 包加载；选择匹配的 profile 或用 `E2E_FIXTURE_MODE=record` 重新录制。缺少 profile 元数据绝不会让 legacy 包加入严格匹配

严格匹配保留日期、UUID、哈希、模型名称、工具参数、数组顺序以及 omitted/null/empty/false/zero 值。JSON 对象键顺序和请求头名称大小写可以变化。严格请求体使用带标签的 JSON 值，使数字精度和 JSON 类型在持久化后得以保留，包括精确的数字拼写和大于浮点值的数字。无效的 UTF-8 查询值无法通过资格检查。重复的 JSON 键、不支持的端点、非 JSON 请求体和未知的语义头会在联系提供商之前就通不过资格检查

语义头集合是 `content-type`、`accept`、`anthropic-version`、`anthropic-beta` 和 `openai-beta`，包括值缺失与存在的区别。Authorization 记录存在性和不区分大小写的 scheme；`x-api-key` 只记录存在性。凭据值和 cookie 被排除。凭据查询值会被脱敏，但其位置和字段名保留在身份中。绝不要在 fixture 资格判定中使用真实客户输入

排除的传输和遥测头是 `host`、`content-length`、`connection`、`accept-encoding`、`user-agent`、`traceparent`、`tracestate`、`x-request-id`、`x-client-request-id` 和 `x-stainless-*`。入站 transfer-encoding 不受支持；用带 content-length 分帧的方式发送 JSON。目标代表主机身份，中继携带原始请求体字节。回放不校验凭据、SDK 超时/重试行为、传输性能、模型可用性或有状态的远程 id。真实中继使用原始请求字节和请求头值，绝不使用存储的身份

严格回放 harness 回归测试位于 `tests/code_coverage_tests/test_provider_replay_harness.py`。`.github/workflows/test-linting.yml` 中的 `python` 任务与 `tests/e2e_harness/` 根目录的 provider-edge 和 fixture 测试一起运行它们，使用 `--noconftest -o addopts= -o "pythonpath=tests/e2e tests/e2e_harness" -p no:rerunfailures`；它们只需要合成 HTTP 提供商和临时 fixture 存储
