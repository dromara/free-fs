#!/usr/bin/env bash
set -euo pipefail

# Free FS 一键本地开发启动脚本（macOS / Linux）
# 自动检测并清理已占用的 8080/5173 端口进程
# 用法:
#   ./scripts/dev.sh                 # 编译并同时启动前后端
#   ./scripts/dev.sh --skip-build    # 跳过 Maven 编译直接重启
#   ./scripts/dev.sh --backend       # 仅启动后端
#   ./scripts/dev.sh --frontend      # 仅启动前端

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WEB_DIR="${ROOT_DIR}/fs-web"
JAR_PATH="${ROOT_DIR}/fs-admin/target/fs-admin.jar"
PROFILE="${SPRING_PROFILES_ACTIVE:-dev}"
BACKEND_PORT="${BACKEND_PORT:-8080}"
FRONTEND_PORT="${FRONTEND_PORT:-5173}"
MODE="all"
SKIP_BUILD=0

for arg in "$@"; do
  case "$arg" in
    --backend) MODE="backend" ;;
    --frontend) MODE="frontend" ;;
    --skip-build) SKIP_BUILD=1 ;;
  esac
done

stop_port() {
  local port="$1"
  local name="$2"
  local pids=""
  if command -v lsof >/dev/null 2>&1; then
    pids="$(lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"
  elif command -v fuser >/dev/null 2>&1; then
    pids="$(fuser "${port}/tcp" 2>/dev/null || true)"
  fi
  if [[ -n "$pids" ]]; then
    echo "[清理] 检测到 ${name} 端口 ${port} 被占用 (PID: ${pids})，正在停止..."
    kill -9 $pids 2>/dev/null || true
    sleep 1
  fi
}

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
  stop_port "$BACKEND_PORT" "后端"

  if [[ "$SKIP_BUILD" -eq 0 || ! -f "$JAR_PATH" ]]; then
    command -v mvn >/dev/null 2>&1 || { echo "错误: 未检测到 Maven 3.8+"; exit 1; }
    echo "[1/2] 正在编译后端 (fs-admin)..."
    (cd "$ROOT_DIR" && mvn -DskipTests package -pl fs-admin -am)
  else
    echo "[1/2] 跳过编译，直接使用已有 Jar..."
  fi

  echo "[1/2] 启动后端服务 (profile=${PROFILE}, port=${BACKEND_PORT})..."
  (cd "$ROOT_DIR" && java -jar "$JAR_PATH" --spring.profiles.active="${PROFILE}") &
  PIDS+=($!)
fi

if [[ "$MODE" == "all" || "$MODE" == "frontend" ]]; then
  command -v pnpm >/dev/null 2>&1 || { echo "错误: 未检测到 pnpm，请先安装 pnpm"; exit 1; }
  stop_port "$FRONTEND_PORT" "前端"

  if [[ ! -d "${WEB_DIR}/node_modules" ]]; then
    echo "[前端] 首次启动，正在安装 fs-web 依赖..."
    (cd "$WEB_DIR" && pnpm install)
  fi

  echo "[2/2] 启动前端服务 (Vite, port=${FRONTEND_PORT})..."
  (cd "$WEB_DIR" && pnpm dev --port "$FRONTEND_PORT") &
  PIDS+=($!)
fi

echo ""
echo "服务启动中，按 Ctrl+C 停止全部进程："
echo "  前端地址: http://localhost:${FRONTEND_PORT}"
echo "  后端地址: http://localhost:${BACKEND_PORT}"
echo "  接口文档: http://localhost:${BACKEND_PORT}/swagger-ui.html"
echo "  默认账号: admin / admin"

wait
