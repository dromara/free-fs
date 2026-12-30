# Free FS 本地多服务开发（前后端单窗口 mprocs 交互分屏）
#   make dev          — mprocs 单窗口管理 server (:8080) + web (:5173)
#   make server       — 仅启动后端 (Spring Boot 4, :8080)
#   make web          — 仅启动前端 (React 19 + Vite 8, :5173)
#   make build        — 全量构建后端 Jar 与前端生产包
#   make stop         — 清理占用 8080 / 5173 端口的本地进程

PROFILE        ?= dev
BACKEND_PORT   ?= 8080
FRONTEND_PORT  ?= 5173
# Windows: mprocs 0.9.5/0.9.6 ConPTY 异常，锁定 0.9.4
MPROCS_VERSION ?= 0.9.4

ifeq ($(OS),Windows_NT)
MPROCS_CONFIG ?= scripts/dev/mprocs.windows.yaml
else
MPROCS_CONFIG ?= scripts/dev/mprocs.yaml
endif

.PHONY: help dev dev-install server web build stop

help: ## 显示可用命令
	@echo ""
	@echo "  make dev          mprocs 单窗口同时启动 server (:$(BACKEND_PORT)) + web (:$(FRONTEND_PORT))"
	@echo "  make server       仅启动后端 (profile=$(PROFILE), port=$(BACKEND_PORT))"
	@echo "  make web          仅启动前端 (port=$(FRONTEND_PORT))"
	@echo "  make build        全量编译后端 Jar 与前端生产包"
	@echo "  make stop         停止占用 $(BACKEND_PORT) / $(FRONTEND_PORT) 端口的本地进程"
	@echo "  make dev-install  安装/修复 mprocs (Windows 锁定 $(MPROCS_VERSION))"
	@echo ""

dev: ## 使用 mprocs 单窗口分屏启动前后端开发服务
ifeq ($(OS),Windows_NT)
	@command -v mprocs >/dev/null 2>&1 || { \
		echo "mprocs not found, installing $(MPROCS_VERSION) via cargo..."; \
		command -v cargo >/dev/null 2>&1 || { echo "cargo not found; install Rust first: https://rustup.rs"; exit 1; }; \
		cargo install mprocs --version $(MPROCS_VERSION) --locked --force; \
	}; \
	ver=$$(mprocs --version 2>/dev/null | awk '{print $$2}'); \
	case "$$ver" in 0.9.5|0.9.6) \
		echo "mprocs $$ver is broken on Windows (DOWN 255). Reinstalling $(MPROCS_VERSION)..."; \
		command -v cargo >/dev/null 2>&1 || { echo "cargo not found; install Rust first: https://rustup.rs"; exit 1; }; \
		cargo install mprocs --version $(MPROCS_VERSION) --locked --force; \
	;; esac
	powershell.exe -NoProfile -ExecutionPolicy Bypass -File ./scripts/dev/run-mprocs.ps1 -Config $(MPROCS_CONFIG)
else
	@command -v mprocs >/dev/null 2>&1 || { \
		echo "mprocs not found, installing via cargo..."; \
		command -v cargo >/dev/null 2>&1 || { echo "cargo not found; install Rust first: https://rustup.rs"; exit 1; }; \
		cargo install mprocs; \
	}
	mprocs --config $(MPROCS_CONFIG)
endif

dev-install: ## 安装/修复 mprocs
	@command -v cargo >/dev/null 2>&1 || { echo "cargo not found; install Rust first: https://rustup.rs"; exit 1; }
ifeq ($(OS),Windows_NT)
	cargo install mprocs --version $(MPROCS_VERSION) --locked --force
else
	cargo install mprocs
endif

server: ## 仅启动后端 (8080)
ifeq ($(OS),Windows_NT)
	powershell.exe -NoProfile -ExecutionPolicy Bypass -File ./scripts/dev/run-service.ps1 server
else
	mvn -B -DskipTests package -pl fs-admin -am && java --enable-native-access=ALL-UNNAMED -jar fs-admin/target/fs-admin.jar --spring.profiles.active=$(PROFILE)
endif

web: ## 仅启动前端 (5173)
ifeq ($(OS),Windows_NT)
	powershell.exe -NoProfile -ExecutionPolicy Bypass -File ./scripts/dev/run-service.ps1 web
else
	cd fs-web && pnpm dev --port $(FRONTEND_PORT)
endif

build: ## 全量构建后端与前端
	mvn -DskipTests package -pl fs-admin -am
	cd fs-web && pnpm build

stop: ## 停止占用 8080 / 5173 端口的进程
ifeq ($(OS),Windows_NT)
	@powershell.exe -NoProfile -ExecutionPolicy Bypass -File ./scripts/dev/run-mprocs.ps1 -StopOnly
else
	@for p in $(BACKEND_PORT) $(FRONTEND_PORT); do \
		for pid in $$(lsof -tiTCP:$$p -sTCP:LISTEN 2>/dev/null); do \
			echo "port $$p: stopping PID $$pid"; kill -TERM "$$pid"; \
		done; \
	done
endif
