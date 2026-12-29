#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo_root="$(cd "$script_dir/.." && pwd)"
# 优先识别打包部署结构 /opt/deploy/identity-platform（本次改名后的标准路径）；
# 其次兼容源码仓库中脚本位于 <repo>/deploy、身份配置在 <repo>/identity-platform 的情况。
if [[ -f "$script_dir/identity-platform/compose.yaml" || -f "$script_dir/identity-platform/realm.json" ]]; then
  config_root="$script_dir"
elif [[ -f "$repo_root/identity-platform/compose.yaml" || -f "$repo_root/identity-platform/realm.json" ]]; then
  config_root="$repo_root"
else
  config_root="$script_dir"
fi
host_ip=""
registry_host=""
restart=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --registry) shift; registry_host="$1" ;;
    --restart) restart=1 ;;
    -h|--help)
      echo "usage: bash deploy/apply-ip.sh <host-ip> [--registry registry-host:port] [--restart]"
      exit 0
      ;;
    *)
      if [[ -z "$host_ip" ]]; then
        host_ip="$1"
      else
        echo "unexpected argument: $1" >&2
        exit 1
      fi
      ;;
  esac
  shift
done

[[ -n "$host_ip" ]] || { echo "usage: bash deploy/apply-ip.sh <host-ip>" >&2; exit 1; }

python3 - "$script_dir" "$config_root" "$host_ip" "$registry_host" "$restart" <<'PY'
import ipaddress
import string
import sys
from pathlib import Path

deploy_dir = Path(sys.argv[1])
config_root = Path(sys.argv[2])
host_ip = sys.argv[3]
registry_arg = sys.argv[4]
restart = sys.argv[5] == "1"
ipaddress.IPv4Address(host_ip)


def read_env(path):
    values = {}
    if path.is_file():
        for line in path.read_text().splitlines():
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                values[key] = value
    return values


def write_env(path, values, order):
    if not path.is_file():
        print(f"skip missing {path}", file=sys.stderr)
        return
    lines = [f"{key}={values[key]}" for key in order if key in values]
    lines += [f"{key}={value}" for key, value in values.items() if key not in order]
    path.write_text("\n".join(lines) + "\n")


identity_dir = config_root / "identity-platform"
ui_dir = config_root / "litellm/ui/litellm-dashboard"

deploy_env = deploy_dir / ".env"
values = read_env(deploy_env)
registry_host = registry_arg or values.get("REGISTRY_HOST") or "192.168.22.6:5000"
image_tag = values.get("IMAGE_TAG") or "2"
build_proxy = values.get("BUILD_PROXY") or "http://192.168.24.200:7890"
gateway_url = f"http://{host_ip}:4000"
identity_url = f"http://{host_ip}:18080"
prometheus_url = f"http://{host_ip}:9190"

values.update({
    "DEPLOY_HOST_IP": host_ip,
    "REGISTRY_HOST": registry_host,
    "IMAGE_TAG": image_tag,
    "BUILD_PROXY": build_proxy,
    "GATEWAY_PUBLIC_URL": gateway_url,
    "IDENTITY_PUBLIC_URL": identity_url,
    "PROMETHEUS_PUBLIC_URL": prometheus_url,
    "AI_SECURITYGW_UI_IDENTITY_ADMIN_URL": identity_url + "/admin/",
    "AI_SECURITYGW_UI_PROMETHEUS_URL": prometheus_url + "/",
    "PYTHON_IMAGE": f"{registry_host}/ai-gw/python:{image_tag}",
    "UI_IMAGE": f"{registry_host}/ai-gw/ui:{image_tag}",
    "RUST_IMAGE": f"{registry_host}/ai-gw/rust:{image_tag}",
})
values.setdefault("AI_SECURITYGW_BACKEND_URL", "")
deploy_order = [
    "DEPLOY_HOST_IP", "REGISTRY_HOST", "IMAGE_TAG", "BUILD_PROXY",
    "GATEWAY_PUBLIC_URL", "IDENTITY_PUBLIC_URL", "PROMETHEUS_PUBLIC_URL",
    "AI_SECURITYGW_BACKEND_URL", "AI_SECURITYGW_UI_IDENTITY_ADMIN_URL", "AI_SECURITYGW_UI_PROMETHEUS_URL",
    "CORE_PORT", "MONITOR_PORT", "PYTHON_IMAGE", "UI_IMAGE", "RUST_IMAGE",
]
write_env(deploy_env, values, deploy_order)

write_env(deploy_dir / "build.env", {
    "REGISTRY_HOST": registry_host,
    "IMAGE_TAG": image_tag,
    "BUILD_PROXY": build_proxy,
}, ["REGISTRY_HOST", "IMAGE_TAG", "BUILD_PROXY"])

identity_env = identity_dir / ".env"
identity_values = read_env(identity_env)
identity_values.update({
    "REGISTRY_HOST": registry_host,
    "IMAGE_TAG": image_tag,
    "IDENTITY_PUBLIC_URL": identity_url,
    "GATEWAY_PUBLIC_URL": gateway_url,
})
write_env(identity_env, identity_values, [
    "REGISTRY_HOST", "IMAGE_TAG", "IDENTITY_PUBLIC_URL", "GATEWAY_PUBLIC_URL",
])

substitution = {
    "IDENTITY_PUBLIC_URL": identity_url,
    "GATEWAY_PUBLIC_URL": gateway_url,
}


def find_template(name):
    for candidate in (
        identity_dir / name,
        deploy_dir / "identity-platform" / name,
        deploy_dir / "templates" / name,
    ):
        if candidate.is_file():
            return candidate
    print(f"skip {name}: template not found", file=sys.stderr)
    return None


def update_rendered_file(template_path, output_path):
    if template_path is None:
        return
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(string.Template(template_path.read_text()).safe_substitute(substitution))


sso_template = find_template("gateway-sso.env.example")
update_rendered_file(sso_template, identity_dir / "gateway-sso.env")
realm_template = find_template("realm.json")
update_rendered_file(realm_template, identity_dir / "realm.generated.json")

allowed = f"{host_ip},localhost,127.0.0.1,{host_ip.rsplit('.', 1)[0]}.*"
write_env(ui_dir / ".env.development.local", {
    "ALLOWED_DEV_ORIGINS": allowed,
}, ["ALLOWED_DEV_ORIGINS"])

print(f"updated configs for {host_ip}")
print(f"config root {config_root}")
print(f"registry {registry_host}, image tag {image_tag}")
PY

if [[ "$restart" -eq 1 ]]; then
  gateway_compose=""
  for candidate in "$script_dir/docker-compose.yml" "$script_dir/docker-compose.prod.yml"; do
    if [[ -f "$candidate" ]]; then
      gateway_compose="$candidate"
      break
    fi
  done
  if [[ -n "$gateway_compose" ]]; then
    docker compose -p ai-securitygw -f "$gateway_compose" up -d --force-recreate core ui
  else
    echo "skip gateway restart: no docker-compose.yml or docker-compose.prod.yml in $script_dir" >&2
  fi
  if [[ -f "$config_root/identity-platform/compose.yaml" ]]; then
    docker compose -p ai-identity-platform \
      -f "$config_root/identity-platform/compose.yaml" \
      up -d --force-recreate identity
  else
    echo "skip identity restart: $config_root/identity-platform/compose.yaml not found" >&2
  fi
fi

migration="$config_root/identity-platform/apply-realm-settings.py"
if [[ -f "$migration" ]]; then
  python3 "$migration" --env-file "$config_root/identity-platform/.env" || true
else
  echo "skip realm settings: $migration not found" >&2
fi
