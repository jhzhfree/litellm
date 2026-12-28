#!/usr/bin/env bash
# 强制拉取私有仓库镜像（绕过本地 "Image is up to date" 缓存判断：先删 tag 再下载）
#
# 镜像来源：从两份 compose 动态解析（docker compose config --images），
# 以后 compose 中改了镜像 tag，脚本自动跟随，无需改动本脚本。
#   网关编排：/opt/deploy/docker-compose.yml        (python / ui / postgres / prometheus)
#   身份编排：/opt/deploy/identity-platform/compose.yaml     (identity / identity-db)
#
# 用法：
#   bash force-pull-bash3.sh [--tag <版本>] <image>...          # 强制拉取指定镜像（可多个，完整 image:tag）
#   bash force-pull-bash3.sh [--tag <版本>] --gw                # 拉取网关编排全部镜像
#   bash force-pull-bash3.sh [--tag <版本>] --identity          # 拉取身份平台全部镜像
#   bash force-pull-bash3.sh [--tag <版本>] --all               # 拉取全部镜像
#   bash force-pull-bash3.sh [--tag <版本>] --gw-deploy         # 拉取网关镜像并用 compose 重建网关服务
#   bash force-pull-bash3.sh [--tag <版本>] --identity-deploy   # 拉取身份镜像并用 compose 重建身份服务
#   bash force-pull-bash3.sh [--tag <版本>] --all-deploy        # 拉取全部并用 compose 重建两个编排
#
# --tag 覆盖 compose 中的 IMAGE_TAG（用于拉取/部署与 .env 默认不同的版本），
# 不影响固定版本的 postgres / prometheus / identity 镜像。
#
# 说明：本脚本是 force-pull.sh 的 macOS Bash 3.2 兼容版，原脚本未修改。
#
# 示例：
#   bash force-pull-bash3.sh --tag 2 --gw-deploy
#   bash force-pull-bash3.sh 192.168.22.6:5000/ai-gw/python:2
set -euo pipefail

export DOCKER_DEFAULT_PLATFORM=linux/amd64

DEPLOY_DIR=/opt/deploy
GW_COMPOSE="$DEPLOY_DIR/docker-compose.yml"
IDENTITY_COMPOSE="$DEPLOY_DIR/identity-platform/compose.yaml"

TAG=""
MODE=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --tag|--version)
      shift
      [[ $# -gt 0 ]] || { echo "错误: $1 需要指定版本" >&2; exit 1; }
      TAG="$1"
      ;;
    --tag=*|--version=*)
      TAG="${1#*=}"
      [[ -n "$TAG" ]] || { echo "错误: 版本不能为空" >&2; exit 1; }
      ;;
    --gw|--identity|--all|--gw-deploy|--identity-deploy|--all-deploy)
      [[ -z "$MODE" ]] || { echo "错误: 不能同时指定多个模式" >&2; exit 1; }
      MODE="$1"
      ;;
    -h|--help)
      sed -n '2,25p' "${BASH_SOURCE[0]}"
      exit 0
      ;;
    -*)
      echo "未知参数: $1" >&2
      exit 1
      ;;
    *)
      break
      ;;
  esac
  shift
done

if [[ -n "$TAG" ]]; then
  export IMAGE_TAG="$TAG"
fi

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
    "192.168.22.6:5000/ai-gw/python:${IMAGE_TAG:-1}"
    "192.168.22.6:5000/ai-gw/ui:${IMAGE_TAG:-1}"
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
case "$MODE" in
  --gw)              IMAGES=("${GW_IMAGES[@]}") ;;
  --identity)        IMAGES=("${IDENTITY_IMAGES[@]}") ;;
  --all)             IMAGES=("${GW_IMAGES[@]}" "${IDENTITY_IMAGES[@]}") ;;
  --gw-deploy)       IMAGES=("${GW_IMAGES[@]}"); DEPLOY=gw ;;
  --identity-deploy) IMAGES=("${IDENTITY_IMAGES[@]}"); DEPLOY=identity ;;
  --all-deploy)      IMAGES=("${GW_IMAGES[@]}" "${IDENTITY_IMAGES[@]}"); DEPLOY=all ;;
  "")
    if [[ $# -eq 0 ]]; then
      echo "用法: bash force-pull-bash3.sh [--tag <版本>] <image>... | --gw | --identity | --all | --gw-deploy | --identity-deploy | --all-deploy"
      exit 1
    fi
    IMAGES=("$@")
    ;;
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
