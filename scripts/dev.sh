#!/usr/bin/env bash
set -euo pipefail

# Free FS 一键本地开发启动脚本（macOS / Linux）
# 用法:
#   ./scripts/dev.sh               # 同时启动前后端
#   ./scripts/dev.sh --backend     # 仅启动后端
#   ./scripts/dev.sh --frontend    # 仅启动前端

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WEB_DIR="${ROOT_DIR}/fs-web"
PROFILE="${SPRING_PROFILES_ACTIVE:-dev}"
MODE="all"

for arg in "$@"; do
  case "$arg" in
    --backend) MODE="backend" ;;
    --frontend) MODE="frontend" ;;
  esac
done

PIDS=()
cleanup() {
  echo ""
  echo "正在停止 Free FS 本地服务..."
  for pid in "${PIDS[@]:-}"; do
    kill "$pid" 2>/dev/null || true
  done
  exit 0
}
trap cleanup INT TERM

echo "========================================"
echo "  Free FS 本地开发环境一键启动"
echo "========================================"

if [[ "$MODE" == "all" || "$MODE" == "backend" ]]; then
  command -v java >/dev/null 2>&1 || { echo "错误: 未检测到 JDK 21+"; exit 1; }
  command -v mvn  >/dev/null 2>&1 || { echo "错误: 未检测到 Maven 3.8+"; exit 1; }

  echo "[1/2] 编译并启动后端服务 (profile=${PROFILE}, port=8080)..."
  (cd "$ROOT_DIR" && mvn -DskipTests install -pl fs-admin -am && mvn -f fs-admin/pom.xml spring-boot:run -Dspring-boot.run.profiles="${PROFILE}") &
  PIDS+=($!)
fi

if [[ "$MODE" == "all" || "$MODE" == "frontend" ]]; then
  command -v pnpm >/dev/null 2>&1 || { echo "错误: 未检测到 pnpm，请先安装 pnpm"; exit 1; }

  if [[ ! -d "${WEB_DIR}/node_modules" ]]; then
    echo "[前端] 首次启动，正在安装 fs-web 依赖..."
    (cd "$WEB_DIR" && pnpm install)
  fi

  echo "[2/2] 启动前端服务 (Vite, port=5173)..."
  (cd "$WEB_DIR" && pnpm dev) &
  PIDS+=($!)
fi

echo ""
echo "服务启动中，按 Ctrl+C 停止全部进程："
echo "  前端地址: http://localhost:5173"
echo "  后端地址: http://localhost:8080"
echo "  接口文档: http://localhost:8080/swagger-ui.html"
echo "  默认账号: admin / admin"

wait
