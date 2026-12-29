# Ubuntu 24.04 全新机器安装 ai-gw 产品镜像服务

> 目标：在一台**干净的 Ubuntu 24.04 x86_64** 机器上，从内网镜像仓库 `192.168.22.6:5000` 安装并启动 AI 网关（UI、Core、PostgreSQL、Prometheus）及身份平台（Keycloak），对外提供 OpenAI 兼容 API。
>
> 本机（源机器）已有全部安装包与配置，按第 1 节打包传到目标机即可。

---

## 0. 架构与前置信息

### 产品组成（当前为拆分架构，非旧单体镜像）

| 服务 | 镜像 | 对外端口 | 说明 |
|------|------|----------|------|
| UI | `192.168.22.6:5000/ai-gw/ui:1` | **4000** | nginx 静态站点 + 反代 `/v1` 到 core |
| Core | `192.168.22.6:5000/ai-gw/python:1` | 内部 4000 | AI-SecurityGw（OpenAI 兼容 API + 管理后台） |
| DB | `192.168.22.6:5000/ai-gw/postgres:16` | 内部 5432 | 业务数据、虚拟 key、请求日志 |
| Monitor | `192.168.22.6:5000/ai-gw/prometheus:1` | **9190** | 指标抓取（9090 常被 clash 占用） |
| Identity | `192.168.22.6:5000/ai-gw/identity:1` | **18080** | Keycloak 身份认证（简体中文已启用） |
| Identity DB | `192.168.22.6:5000/ai-gw/identity-db:16` | 内部 5432 | Keycloak 数据 |

> 仓库里还有 `ai-gw/gateway:1`（旧单体版）、`rust:1`、`native:split-1` 等镜像，**当前编排不使用**，无需拉取。

### 需要的本地安装包（源机器 /opt 下已有）

| 文件 | 大小 | 用途 |
|------|------|------|
| `/opt/docker-offline-27.5.1.tar.gz` | 93 MB | Docker Engine 27.5.1 + Compose v2.34.0 离线安装包 |
| `/opt/deploy/` 整个目录 | 约 15 KB | 两份 compose + 全部挂载配置 + 运维脚本 |

---

## 1. 在源机器打包并传输

```bash
# 1.1 确认 Docker 离线安装包存在
ls -lh /opt/docker-offline-27.5.1.tar.gz

# 1.2 打包部署配置（含 .env 等隐藏文件）
tar czf /opt/ai-gw-deploy.tar.gz -C /opt/deploy .

# 1.3 传到目标机（替换为真实目标机地址/用户）
scp /opt/docker-offline-27.5.1.tar.gz user@目标机IP:/tmp/
scp /opt/ai-gw-deploy.tar.gz          user@目标机IP:/tmp/
```

---

## 2. 目标机：安装 Docker 与 Compose

以下均在目标机以 root 执行。

```bash
cd /tmp
tar xzf docker-offline-27.5.1.tar.gz
cd docker-offline-27.5.1
bash install.sh --with-mirror          # 装二进制、systemd 服务、镜像加速、开机自启
```

验证：

```bash
docker --version          # Docker version 27.5.1, build 9f9e405
docker compose version    # Docker Compose version v2.34.0
systemctl is-active docker
```

### 2.1 配置内网私有仓库为 insecure registry（必做）

`install.sh --with-mirror` 生成的 `/etc/docker/daemon.json` 只有镜像加速，需追加私有仓库：

```bash
python3 - <<'EOF'
import json
p = '/etc/docker/daemon.json'
d = json.load(open(p))
d['insecure-registries'] = ['192.168.22.6:5000']
json.dump(d, open(p, 'w'), indent=2, ensure_ascii=False)
print(json.dumps(d, ensure_ascii=False, indent=2))
EOF
systemctl restart docker
docker info | grep -A2 "Insecure Registries"
```

> 若目标机已由 apt 安装 Docker，可跳过本节直接用系统 Docker（需 Compose v2 可用）；否则先停旧服务再用 install.sh 覆盖。

---

## 3. 目标机：部署配置并改为目标机地址

```bash
mkdir -p /opt/deploy
tar xzf /tmp/ai-gw-deploy.tar.gz -C /opt/deploy
```

### 3.1 修改硬编码 IP（**关键：源机器的 192.168.24.200 必须换成目标机 IP**）

先查目标机 IP：

```bash
ip -4 addr show | grep inet
```

假设目标机 IP 为 `192.168.30.100`，一键替换：

```bash
NEW_IP=192.168.30.100
sed -i "s/192\.168\.24\.200/${NEW_IP}/g" \
  /opt/deploy/.env \
  /opt/deploy/identity-platform/.env \
  /opt/deploy/identity-platform/compose.yaml \
  /opt/deploy/identity-platform/realm.json
```

需修改的位置核对：

| 文件 | 变量/位置 | 说明 |
|------|-----------|------|
| `/opt/deploy/.env` | `AI_SECURITYGW_UI_IDENTITY_ADMIN_URL`、`AI_SECURITYGW_UI_PROMETHEUS_URL` | UI 页面上的外部跳转链接（浏览器可达） |
| `/opt/deploy/identity-platform/.env` | `IDENTITY_PUBLIC_URL` | Keycloak 对外地址 |
| `/opt/deploy/identity-platform/compose.yaml` | `KC_HOSTNAME` 默认值、`ports: '18080:8080'` | 已开放到 0.0.0.0，浏览器可访问 |
| `/opt/deploy/prometheus.yml` | `core:4000` | 容器内部 DNS，**不要改** |

### 3.2 核对挂载文件齐全（缺文件会导致 Docker 创建空目录、容器启动失败）

```bash
ls -l /opt/deploy/{docker-compose.yml,.env,proxy_config.yaml,model_prices_and_context_window.json,policy_templates.json,prometheus.yml,metrics-token,nginx.split.conf,force-pull.sh,stop-clean.sh}
ls -l /opt/deploy/identity-platform/{compose.yaml,.env,realm.json,keycloak-theme}
```

特别注意：
- `realm.json` 必须是**文件**（若变成目录，Keycloak 导入会报 `company-realm.json (Is a directory)`）
- `keycloak-theme` 是目录（空目录即可，用镜像内置主题）

### 3.3 按需调整配置

| 文件 | 内容 | 说明 |
|------|------|------|
| `/opt/deploy/.env` | `AI_SECURITYGW_MASTER_KEY=sk-smoke-1234`、`UI_PASSWORD=devpassword123` | **生产环境务必修改** |
| `/opt/deploy/.env` | `MONITOR_PORT=9190` | 若 9090 未被占用可改回 9090 |
| `/opt/deploy/identity-platform/.env` | `IDENTITY_ADMIN_PASSWORD=...` | Keycloak admin 密码，务必修改 |
| `/opt/deploy/proxy_config.yaml` | `model_list` 中的 `api_key` | DeepSeek 上游 key（首次启动写库，之后以 UI/DB 为准） |

> 护栏说明：`proxy_config.yaml` 里 `guardrails` 段当前是**注释状态**（因为 compose 未挂载 `finance_guardrail.py`，启用会导致 core 启动 ImportError）。如需启用财务数据护栏，在 `docker-compose.yml` 的 `core.volumes` 增加 `- ./finance_guardrail.py:/app/finance_guardrail.py:ro` 并取消注释。

---

## 4. 拉取镜像

方式一（推荐，使用现成脚本，会对比新旧 ID 并支持失败回退）：

```bash
cd /opt/deploy
bash force-pull.sh --all          # 强制拉取 6 个镜像（python/ui/postgres/prometheus/identity/identity-db）
```

方式二（常规拉取）：

```bash
cd /opt/deploy
docker compose -f docker-compose.yml pull
docker compose -f identity-platform/compose.yaml pull
```

验证：

```bash
docker images --format "{{.Repository}}:{{.Tag}} {{.ID}}" | grep ai-gw
```

---

## 5. 启动服务

```bash
# 5.1 网关（db → core → ui → monitor，compose 自动按 depends_on 顺序）
cd /opt/deploy
docker compose -f docker-compose.yml up -d

# 5.2 身份平台
cd /opt/deploy/identity-platform
docker compose -f compose.yaml up -d
```

首次启动 core 需执行数据库迁移 + 模型/配置同步，**约 60~120 秒**后才 healthy，期间属正常现象。查看状态：

```bash
cd /opt/deploy
docker compose -f docker-compose.yml ps
docker logs ai-securitygw-core --tail 20
```

---

## 6. 验证（把 IP 换成目标机 IP）

```bash
IP=192.168.30.100

# 6.1 各服务健康
curl -s -m 10 -o /dev/null -w "UI healthz: %{http_code}\n"   http://$IP:4000/healthz
curl -s -m 10 -o /dev/null -w "UI page:    %{http_code}\n"   http://$IP:4000/ui/
curl -s -m 10 -o /dev/null -w "Prometheus: %{http_code}\n"   http://$IP:9190/-/healthy
curl -s -m 10 -o /dev/null -w "Keycloak:   %{http_code}\n"   http://$IP:18080/admin/

# 6.2 网关 API（master key 用 /opt/deploy/.env 中的值）
curl -s -m 10 -o /dev/null -w "models: %{http_code}\n" \
  http://$IP:4000/v1/models -H "Authorization: Bearer sk-smoke-1234"

# 6.3 模型调用
curl -s -m 90 -X POST http://$IP:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-smoke-1234" \
  -d '{"model":"deepseek-flash","messages":[{"role":"user","content":"回复两个字：成功"}],"max_tokens":50}'

# 6.4 UI 下发的外部地址（应为目标机 IP）
curl -s http://$IP:4000/sso/get/ui_settings \
  -H "Authorization: Bearer sk-smoke-1234" | python3 -m json.tool | grep -i URL

# 6.5 Keycloak realm
curl -s http://$IP:18080/realms/company | head -c 200
```

预期：UI/API/Prometheus 返回 200，Keycloak `/admin/` 为 302 跳转属正常；模型调用返回 JSON 且 `choices[0].message.content` 有内容。

### 6.1 防火墙（如目标机启用了 ufw）

```bash
ufw status
ufw allow 4000/tcp    # UI + API
ufw allow 9190/tcp    # Prometheus（按实际 MONITOR_PORT）
ufw allow 18080/tcp   # Keycloak
```

---

## 7. 运维命令速查

脚本位置：`/opt/deploy/force-pull.sh`、`/opt/deploy/stop-clean.sh`

```bash
# ---- 服务管理 ----
cd /opt/deploy
docker compose -f docker-compose.yml ps|logs -f|restart|down|up -d
docker restart ai-securitygw-core          # 改 proxy_config.yaml 后生效

# ---- 镜像强制拉取 ----
bash force-pull.sh --all                # 全部 6 个
bash force-pull.sh --gw                 # 仅网关 4 个
bash force-pull.sh --identity           # 仅身份平台 2 个
bash force-pull.sh --all-deploy         # 拉取并重建全部服务
bash force-pull.sh <image:tag>          # 指定镜像

# ---- 停止 / 清理（分级，默认不动数据卷）----
bash stop-clean.sh --status             # 查看状态
bash stop-clean.sh --stop               # 仅停止容器
bash stop-clean.sh --down               # 停并删容器（保留镜像/卷）
bash stop-clean.sh --rmi                # 再删本地 ai-gw 镜像（保留卷）
bash stop-clean.sh --volumes            # 连数据卷一起删（危险，有二次确认）
```

---

## 8. 常见问题

| 现象 | 原因 / 处理 |
|------|-------------|
| `failed to bind port 0.0.0.0:9090` | 9090 被 clash 等占用 → `.env` 设 `MONITOR_PORT=9190` 后 `up -d` |
| Keycloak `company-realm.json (Is a directory)` | `realm.json` 源文件不存在被 Docker 建成目录 → 删除目录、放真实 JSON 文件、删除旧容器重建 |
| core 报 `ImportError: Could not import FinanceGuardrail` | 启用了护栏但没挂载 `finance_guardrail.py` → 见 3.3 说明 |
| 外部调 API 401 | master key 以 `.env` 为准（`sk-smoke-1234`），旧 `sk-ai-gw-default` 可能仍在库里但建议用新值 |
| UI 上 Keycloak/Prometheus 链接打不开 | 地址是浏览器跳转链接，必须用**浏览器可达**的 IP（3.1 节） |
| Keycloak 界面英文 | realm 默认关闭 i18n → 当前 `realm.json` 已内置 `internationalizationEnabled: true` + `defaultLocale: zh-Hans`；已在运行的实例可通过 Admin API 设置 |
| 请求日志看不到刚发的请求 | UI 日志按时间窗查询且时间是 CST（Asia/Shanghai）+ 后台批量落库，等 1 分钟并刷新时间范围 |

---

## 9. 数据与升级说明

- 数据卷：`ai_securitygw_postgres_data`（业务数据/虚拟 key/请求日志）、`ai_securitygw_prometheus_data`、`identity-db`（Keycloak）。**重装/升级不要删卷**，否则虚拟 key 和日志丢失。
- 升级镜像：`bash force-pull.sh --gw-deploy` / `--identity-deploy`（自动拉取 + 重建）。
- 备份：定期 `docker exec ai-securitygw-db pg_dump -U llmproxy litellm > litellm.sql` 与 `docker exec ai-identity-platform-database-1 pg_dump -U identity identity > identity.sql`。

### 9.1 从旧命名部署迁移

旧部署使用 `ai-tokengw` 项目名与 `LITELLM_*` 环境变量。升级到 V1.1 时先停服务，再迁移配置与数据卷：

1. 将 `/opt/deploy/.env` 中的 `LITELLM_MASTER_KEY`、`LITELLM_UI_IDENTITY_ADMIN_URL`、`LITELLM_UI_PROMETHEUS_URL`、`LITELLM_MODEL_COST_MAP_PATH`、`LITELLM_POLICY_TEMPLATES_PATH`、`LITELLM_GUARDRAIL_VIOLATION_MESSAGE_LOCALE`、`LITELLM_BACKEND_URL`、`LITELLM_SALT_KEY` 分别改名为对应的 `AI_SECURITYGW_*`，并把 `UI_PASSWORD` 更新为 `AI-SecurityGw@2026` 或自定义强口令。
2. 执行 `docker compose -p ai-tokengw -f /opt/deploy/docker-compose.yml down` 停止旧容器。
3. 迁移数据卷（以 postgres 为例，prometheus 与 cockpit 同理）：

```bash
docker run --rm -v ai_tokengw_postgres_data:/from -v ai_securitygw_postgres_data:/to alpine cp -a /from/. /to/
```

4. 使用新的 `/opt/deploy/docker-compose.yml` 执行 `docker compose -p ai-securitygw -f /opt/deploy/docker-compose.yml up -d`，随后 `docker logs ai-securitygw-core --tail 50` 确认启动横幅显示 `AI-SecurityGw`。
5. 若暂时无法迁移，网关代码仍兼容旧 `LITELLM_*` 环境变量，但旧变量不得与新的 `AI_SECURITYGW_*` 同时配置不同值，规范名优先。
