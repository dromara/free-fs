<div align="center">

<img alt="Free FS Logo" src="./.images/logo.svg" width="88" />

# Free FS 3.0

**Self-hosted multi-cloud file management & team cloud drive.**  
Built with **Spring Boot 4** · **Java 21** · **React 19** · **Vite 8** · **Tailwind CSS 4**

<p>
  <a href="https://github.com/dromara/free-fs/releases"><img src="https://img.shields.io/badge/Release-v3.0.0-5B50F0?style=flat-square" alt="Release 3.0.0" /></a>
  <img src="https://img.shields.io/badge/Spring%20Boot-4.0.3-6DB33F?style=flat-square&logo=springboot&logoColor=white" alt="Spring Boot 4.0.3" />
  <img src="https://img.shields.io/badge/Java-21-ED8B00?style=flat-square&logo=openjdk&logoColor=white" alt="Java 21" />
  <img src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-blue?style=flat-square" alt="Apache 2.0" /></a>
</p>

<p>
  <a href="https://github.com/dromara/free-fs/stargazers"><img src="https://img.shields.io/github/stars/dromara/free-fs?style=flat-square&logo=github" alt="GitHub Stars" /></a>
  <a href="https://github.com/dromara/free-fs/network/members"><img src="https://img.shields.io/github/forks/dromara/free-fs?style=flat-square&logo=github" alt="GitHub Forks" /></a>
  <a href="https://gitee.com/dromara/free-fs/stargazers"><img src="https://gitee.com/dromara/free-fs/badge/star.svg?theme=dark" alt="Gitee Stars" /></a>
  <a href="https://gitee.com/dromara/free-fs/members"><img src="https://gitee.com/dromara/free-fs/badge/fork.svg?theme=dark" alt="Gitee Forks" /></a>
</p>

<p>
  <strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a> ·
  <a href="https://free-fs.top/">Documentation</a> ·
  <a href="./docker/README.md">Docker Guide</a> ·
  <a href="https://github.com/dromara/free-fs/issues">Issues</a>
</p>

</div>

---

## Overview

**Free FS** is an open-source, self-hosted file management and multi-cloud storage platform under the [Dromara](https://dromara.org/) community. It unifies local disk and object storage providers (MinIO, Aliyun OSS, Tencent COS, Huawei OBS, Qiniu Kodo, RustFS, and S3-compatible services) behind a single modern workspace with high-speed chunked transfers, online document preview, WebDAV mounting, and team RBAC.

### What's New in 3.0

- **Unified Monorepo**: Frontend (`fs-web/`) is now integrated directly into this repository alongside the Java backend for one-command local dev and Docker Compose builds.
- **Redesigned 3.0 UI System**: Clean canvas-first interface with **6 built-in color themes** (Optical Amethyst, Mineral Teal, Nordic Ink, Warm Terracotta, Alpine Pine, Obsidian), Light/Dark modes, and bilingual (`zh-CN` / `en`) support.
- **Full-Duplex Chunked Transfer Engine**: Resumable multipart upload & download with MD5 instant deduplication, server-side download rate limiting, concurrency queues, folder/batch collapsible rows, and single-ZIP packaging for multi-file downloads.
- **Native WebDAV Support (RFC 4918)**: Mount any workspace directly as a network drive via `/dav/<workspace-slug>/` with HTTP Basic authentication (`PROPFIND`, `MKCOL`, `PUT`, `GET`, `COPY`, `MOVE`, `DELETE`, `LOCK`/`UNLOCK`).
- **Gotenberg-Powered Office Preview**: Out-of-the-box high-fidelity `.docx` / `.xlsx` / `.pptx` rendering in Docker via Gotenberg (with local LibreOffice fallback for non-Docker setups).
- **Desktop-Grade File Canvas**: Left-click marquee box selection in both Grid & List views, drag-and-drop move, mixed file+folder drag upload (preserving empty folders), and floating modal previews.
- **Multi-Workspace Collaboration**: Isolated workspaces, email invitations, custom RBAC roles, audit logs, public share links, and anonymous **File Collections**.

---

## Core Features

| Area | Capabilities |
| --- | --- |
| **File Canvas** | Grid & List views, left-click marquee box selection, drag-and-drop move, copy/paste across folders, favorites, recents, full-text search, recycle bin with batch restore |
| **Transfer Engine** | Chunked upload & download, MD5 instant upload, pause/resume/retry, configurable chunk size & concurrency, server-side speed throttling, folder upload (incl. empty folders), single-ZIP batch download, SSE live telemetry |
| **Storage SPI** | Hot-swappable storage plugins: Local, **MinIO**, Aliyun OSS, Tencent COS, Huawei OBS, Qiniu Kodo, RustFS, AWS S3 / Cloudflare R2 — switch active engine in one click |
| **Online Preview** | Floating preview modal for Images (incl. GIF), PDF, Office (Gotenberg / LibreOffice), Excel sheets, Markdown, Shiki syntax-highlighted code (100+ languages), Audio/Video, Archives (`zip`/`rar`/`7z`/`tar`), Draw.io |
| **Sharing & Collection** | Public share links with access codes & expiry, **File Collection** links for anonymous external uploads with submission tracking |
| **WebDAV** | RFC 4918 compliant endpoint `/dav/<workspace-slug>/`, compatible with RaiDrive, Cyberduck, macOS Finder, WinSCP, rclone, and mobile clients |
| **Workspaces & Security** | Multi-workspace isolation, BCrypt password hashing, email verification login, RBAC custom roles, member email invitations, operation audit logs |

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Java 21, Spring Boot 4.0.3, MyBatis-Flex 1.11, Sa-Token 1.45 (JWT + Firewall), Redisson / Redis, MySQL 8 / PostgreSQL 14, Gotenberg / JODConverter |
| **Frontend** | React 19, TypeScript 5.9, Vite 8, Tailwind CSS 4, shadcn/ui (Radix), TanStack Query 5, Zustand 5, React Router 7, i18next, Shiki, Recharts |
| **Deployment** | Docker & Docker Compose (Multi-stage Alpine JRE 21 + Nginx + MySQL 8 + Redis 7 + Gotenberg 8) |

---

## Quick Start

### Option 1: Docker Compose (Recommended)

Deploy the entire stack (Frontend + Backend + MySQL + Redis + Gotenberg Office Preview) in 3 commands:

```bash
git clone https://github.com/dromara/free-fs.git
cd free-fs/docker
cp .env.example .env
# Edit .env to set strong passwords and JWT secret
docker compose up -d --build
```

Once healthy, open:
- **Web Console**: `http://localhost:8088`
- **WebDAV Endpoint**: `http://localhost:8088/dav/<workspace-slug>/`
- **Default Account**: `admin` / `admin` *(please change immediately after first login)*

> For custom Chinese fonts in Office preview, production reverse proxy, and environment variables, see [docker/README.md](./docker/README.md).

### Option 2: Local Development

**Prerequisites**: JDK 21+, Maven 3.8+, Node.js 20.19+ (or 22.12+), pnpm 9+, MySQL 8.0+ (or PostgreSQL 14+), Redis.

1. **Initialize the database**:
   ```bash
   # MySQL
   mysql -u root -p < _sql/mysql/free-fs.sql

   # Or PostgreSQL
   psql -U postgres -c "CREATE DATABASE free-fs;"
   psql -U postgres -d free-fs -f _sql/postgresql/free-fs_pg.sql
   ```

2. **Configure backend**: Update MySQL & Redis credentials in `fs-admin/src/main/resources/application-dev.yml`.

3. **Start backend & frontend**:
   ```bash
   # Backend (http://localhost:8080, Swagger: http://localhost:8080/swagger-ui.html)
   mvn clean install -DskipTests
   cd fs-admin && mvn spring-boot:run

   # Frontend (http://localhost:5173)
   cd fs-web
   pnpm install
   pnpm dev
   ```

---

## WebDAV Usage

Mount any workspace directly in **macOS Finder**, **RaiDrive**, **Cyberduck**, **WinSCP**, or **rclone**:

- **URL**: `http://<host>:<port>/dav/<workspace-slug>/` *(e.g. `http://localhost:8088/dav/default-workspace/`)*
- **Auth**: HTTP Basic using your Free FS **username (or email)** and **password**

Quick verification via `curl`:
```bash
curl -u "admin:admin" -X PROPFIND -H "Depth: 1" http://localhost:8080/dav/default-workspace/
```

---

## Supported Preview Formats

| Category | Formats |
| --- | --- |
| **Images** | `jpg`, `jpeg`, `png`, `gif`, `bmp`, `webp`, `svg`, `tif`, `tiff` |
| **Documents** | `pdf`, `doc`, `docx`, `xls`, `xlsx`, `csv`, `ppt`, `pptx` |
| **Code & Text** | `md`, `txt`, `json`, `yaml`, `xml`, `sql`, `java`, `ts`, `tsx`, `js`, `py`, `go`, `rs`, `c`, `cpp`, `sh`, `ps1`, and 100+ languages |
| **Media** | `mp4`, `webm`, `mkv`, `mov`, `avi`, `flv`, `mp3`, `wav`, `flac`, `aac`, `ogg`, `m4a` |
| **Archives & Diagrams** | `zip`, `rar`, `7z`, `tar` (browse tree & preview files inside), `drawio` |

---

## Project Structure

```text
free-fs/
├── fs-web/                         # React 19 + Vite 8 + Tailwind CSS 4 frontend
├── fs-admin/                       # Spring Boot application entry & configs
├── fs-dependencies/                # Maven BOM dependency management
├── fs-framework/                   # Core infrastructure modules
│   ├── fs-common-core/             # Shared utilities & base models
│   ├── fs-notify/                  # Email notification templates
│   ├── fs-orm/                     # MyBatis-Flex configuration
│   ├── fs-preview/                 # Preview engine (Gotenberg + LibreOffice)
│   ├── fs-redis/                   # Redis & distributed locks
│   ├── fs-security/                # Sa-Token auth & RBAC
│   ├── fs-sse/                     # Server-Sent Events real-time push
│   ├── fs-swagger/                 # OpenAPI / Swagger UI
│   └── fs-storage-plugin/          # Pluggable SPI storage adapters
│       ├── storage-plugin-core/
│       ├── storage-plugin-boot/
│       ├── storage-plugin-local/
│       ├── storage-plugin-minio/
│       ├── storage-plugin-aliyunoss/
│       ├── storage-plugin-kodo/
│       ├── storage-plugin-obs/
│       └── storage-plugin-rustfs/
├── fs-modules/                     # Business domain modules
│   ├── fs-file/                    # Files, transfers, shares, collections
│   ├── fs-webdav/                  # RFC 4918 WebDAV servlet & Basic auth
│   ├── fs-storage/                 # Storage platform configuration
│   ├── fs-system/                  # Users, workspaces, roles, permissions
│   ├── fs-log/                     # Operation & login audit logs
│   └── fs-plan/                    # Scheduled maintenance jobs
├── docker/                         # One-click Docker Compose & Dockerfile
└── _sql/                           # MySQL & PostgreSQL schema scripts
```

---

## Contributing

Contributions, issues, and feature requests are welcome!

1. Fork the repository
2. Create your feature branch (`git checkout -b feat/your-feature`)
3. Commit your changes following [Conventional Commits](https://www.conventionalcommits.org/)
4. Push to your branch and open a Pull Request

---

## License

Licensed under the [Apache License 2.0](./LICENSE).

---

## Community & Support

- **GitHub**: [dromara/free-fs](https://github.com/dromara/free-fs) · **Gitee**: [dromara/free-fs](https://gitee.com/dromara/free-fs)
- **Author**: [@xddcode](https://github.com/xddcode) · **Email**: `xddcodec@gmail.com`

| WeChat *(note your purpose)* | WeChat Group | Official Account | Sponsor |
| :---: | :---: | :---: | :---: |
| <img src="./.images/wx.png" width="160" alt="WeChat" /> | <img src="./.images/wx_group.png" width="160" alt="WeChat Group" /> | <img src="./.images/mp.png" width="160" alt="Official Account" /> | <img src="./.images/pay.png" width="160" alt="Sponsor" /> |

<div align="center">

If Free FS helps your team, consider giving it a ⭐️!

</div>
