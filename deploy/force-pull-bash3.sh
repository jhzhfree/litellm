#!/usr/bin/env bash
# 强制拉取私有仓库镜像（绕过本地 "Image is up to date" 缓存判断：先删 tag 再下载）
#
# 镜像来源：从两份 compose 动态解析（docker compose config --images），
# 以后 compose 中改了镜像 tag，脚本自动跟随，无需改动本脚本。
#   网关编排：/opt/deploy/docker-compose.yml        (python / ui / postgres / prometheus)
#   身份编排：/opt/deploy/identity-platform/compose.yaml     (identity / identity-db)
#
# 用法：
#   bash force-pull-bash3.sh <image>...          # 强制拉取指定镜像（可多个，完整 image:tag）
#   bash force-pull-bash3.sh --gw                # 拉取网关编排全部镜像
#   bash force-pull-bash3.sh --identity          # 拉取身份平台全部镜像
#   bash force-pull-bash3.sh --all               # 拉取全部 6 个镜像
#   bash force-pull-bash3.sh --gw-deploy         # 拉取网关镜像并用 compose 重建网关服务
#   bash force-pull-bash3.sh --identity-deploy   # 拉取身份镜像并用 compose 重建身份服务
#   bash force-pull-bash3.sh --all-deploy        # 拉取全部并用 compose 重建两个编排
#
# 说明：本脚本是 force-pull.sh 的 macOS Bash 3.2 兼容版，原脚本未修改。
#
# 示例：
#   bash force-pull-bash3.sh 192.168.22.6:5000/ai-gw/python:1
#   bash force-pull-bash3.sh --gw
#   bash force-pull-bash3.sh --all-deploy
set -euo pipefail

export DOCKER_DEFAULT_PLATFORM=linux/amd64

DEPLOY_DIR=/opt/deploy
GW_COMPOSE="$DEPLOY_DIR/docker-compose.yml"
IDENTITY_COMPOSE="$DEPLOY_DIR/identity-platform/compose.yaml"

# 从 compose 文件解析解析后的镜像列表（含变量替换）
compose_images() {
  local file="$1"
  (cd "$(dirname "$file")" && docker compose -f "$(basename "$file")" config --images 2>/dev/null) \
    | grep -E '^192\.168\.22\.6:5000/' || true
}

GW_IMAGES=()
IDENTITY_IMAGES=()
while IFS= read -r _image; do
  GW_IMAGES+=("$_image")
done < <(compose_images "$GW_COMPOSE")
while IFS= read -r _image; do
  IDENTITY_IMAGES+=("$_image")
done < <(compose_images "$IDENTITY_COMPOSE")

# 解析失败时回退到已知默认列表（保证脚本可用）
if [[ ${#GW_IMAGES[@]} -eq 0 ]]; then
  GW_IMAGES=(
    "192.168.22.6:5000/ai-gw/python:1"
    "192.168.22.6:5000/ai-gw/ui:1"
    "192.168.22.6:5000/ai-gw/postgres:16"
    "192.168.22.6:5000/ai-gw/prometheus:1"
  )
  echo "警告：无法解析 ${GW_COMPOSE}，使用默认镜像列表" >&2
fi
if [[ ${#IDENTITY_IMAGES[@]} -eq 0 ]]; then
  IDENTITY_IMAGES=(
    "192.168.22.6:5000/ai-gw/identity:1"
    "192.168.22.6:5000/ai-gw/identity-db:16"
  )
  echo "警告：无法解析 ${IDENTITY_COMPOSE}，使用默认镜像列表" >&2
fi

DEPLOY=""
case "${1:-}" in
  --gw)              IMAGES=("${GW_IMAGES[@]}") ;;
  --identity)        IMAGES=("${IDENTITY_IMAGES[@]}") ;;
  --all)             IMAGES=("${GW_IMAGES[@]}" "${IDENTITY_IMAGES[@]}") ;;
  --gw-deploy)       IMAGES=("${GW_IMAGES[@]}"); DEPLOY=gw ;;
  --identity-deploy) IMAGES=("${IDENTITY_IMAGES[@]}"); DEPLOY=identity ;;
  --all-deploy)      IMAGES=("${GW_IMAGES[@]}" "${IDENTITY_IMAGES[@]}"); DEPLOY=all ;;
  "")                echo "用法: bash force-pull.sh <image>... | --gw | --identity | --all | --gw-deploy | --identity-deploy | --all-deploy"; exit 1 ;;
  *)                 IMAGES=("$@") ;;
esac

echo "==> 将处理 ${#IMAGES[@]} 个镜像："
printf '    %s\n' "${IMAGES[@]}"

echo "==> 记录拉取前的镜像 ID（用于对比是否真的更新）"
old_ids=()
for img in "${IMAGES[@]}"; do
  old_id=$(docker images --format '{{.ID}}' "$img" 2>/dev/null || true)
  echo "  $img  旧ID: ${old_id:-无}"
  old_ids+=("${old_id:-无}")
done

echo "==> 删除本地同名 tag（容器/数据卷不受影响）"
for img in "${IMAGES[@]}"; do
  docker rmi -f "$img" >/dev/null 2>&1 || true
done

echo "==> 重新拉取"
for img in "${IMAGES[@]}"; do
  echo "  ---- $img"
  docker pull "$img"
done

echo "==> 对比结果"
i=0
for img in "${IMAGES[@]}"; do
  new_id=$(docker images --format '{{.ID}}' "$img" 2>/dev/null || true)
  old_id="${old_ids[$i]:-无}"
  if [[ "$old_id" == "$new_id" ]]; then
    echo "  [$img] ID 未变化: ${new_id:-无} （registry 无更新）"
  else
    echo "  [$img] 已更新: ${old_id:-无} -> ${new_id:-无}"
  fi
  i=$((i+1))
done

deploy_stack() {
  local stack="$1"
  case "$stack" in
    gw)
      echo "==> 用 compose 重建并启动网关服务"
      (cd "$DEPLOY_DIR" && docker compose -f docker-compose.yml up -d && docker compose -f docker-compose.yml ps)
      ;;
    identity)
      echo "==> 用 compose 重建并启动身份平台"
      (cd "$DEPLOY_DIR/identity-platform" && docker compose -f compose.yaml up -d && docker compose -f compose.yaml ps)
      ;;
  esac
}

if [[ -n "$DEPLOY" ]]; then
  if [[ "$DEPLOY" == "all" ]]; then
    deploy_stack gw
    deploy_stack identity
  else
    deploy_stack "$DEPLOY"
  fi
fi
