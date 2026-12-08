#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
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

python3 - "$root" "$host_ip" "$registry_host" "$restart" <<'PY'
import ipaddress
import string
import sys
from pathlib import Path

root = Path(sys.argv[1])
host_ip = sys.argv[2]
registry_arg = sys.argv[3]
restart = sys.argv[4] == "1"
ipaddress.IPv4Address(host_ip)


def read_env(path):
    values = {}
    if path.exists():
        for line in path.read_text().splitlines():
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                values[key] = value
    return values


def write_env(path, values, order):
    lines = [f"{key}={values[key]}" for key in order if key in values]
    lines += [f"{key}={value}" for key, value in values.items() if key not in order]
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines) + "\n")


deploy_env = root / "deploy/.env"
values = read_env(deploy_env)
registry_host = registry_arg or values.get("REGISTRY_HOST") or "192.168.22.6:5000"
image_tag = values.get("IMAGE_TAG") or "1"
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
    "LITELLM_UI_IDENTITY_ADMIN_URL": identity_url + "/admin/",
    "LITELLM_UI_PROMETHEUS_URL": prometheus_url + "/",
    "PYTHON_IMAGE": f"{registry_host}/ai-gw/python:{image_tag}",
    "UI_IMAGE": f"{registry_host}/ai-gw/ui:{image_tag}",
    "RUST_IMAGE": f"{registry_host}/ai-gw/rust:{image_tag}",
})
values.setdefault("LITELLM_BACKEND_URL", "")
deploy_order = [
    "DEPLOY_HOST_IP", "REGISTRY_HOST", "IMAGE_TAG", "BUILD_PROXY",
    "GATEWAY_PUBLIC_URL", "IDENTITY_PUBLIC_URL", "PROMETHEUS_PUBLIC_URL",
    "LITELLM_BACKEND_URL", "LITELLM_UI_IDENTITY_ADMIN_URL", "LITELLM_UI_PROMETHEUS_URL",
    "CORE_PORT", "MONITOR_PORT", "PYTHON_IMAGE", "UI_IMAGE", "RUST_IMAGE",
]
write_env(deploy_env, values, deploy_order)

write_env(root / "deploy/build.env", {
    "REGISTRY_HOST": registry_host,
    "IMAGE_TAG": image_tag,
    "BUILD_PROXY": build_proxy,
}, ["REGISTRY_HOST", "IMAGE_TAG", "BUILD_PROXY"])

identity_env = root / "identity-platform/.env"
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
sso_template = (root / "identity-platform/gateway-sso.env.example").read_text()
(root / "identity-platform/gateway-sso.env").write_text(
    string.Template(sso_template).safe_substitute(substitution)
)
realm_template = (root / "identity-platform/realm.json").read_text()
(root / "identity-platform/realm.generated.json").write_text(
    string.Template(realm_template).safe_substitute(substitution)
)

allowed = f"{host_ip},localhost,127.0.0.1,{host_ip.rsplit('.', 1)[0]}.*"
write_env(root / "ui/litellm-dashboard/.env.development.local", {
    "ALLOWED_DEV_ORIGINS": allowed,
}, ["ALLOWED_DEV_ORIGINS"])

print(f"updated configs for {host_ip}")
print(f"registry {registry_host}, image tag {image_tag}")
PY

if [[ "$restart" -eq 1 ]]; then
  docker compose -p ai-tokengw -f deploy/docker-compose.prod.yml up -d --force-recreate core ui
  docker compose -p ai-identity-platform -f identity-platform/compose.yaml up -d --force-recreate identity
fi
