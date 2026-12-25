<div align="center">

<img alt="Free FS Logo" src="./.images/logo.svg" width="88" />

# Free FS 3.0

**开源自托管的多云文件管理与团队网盘系统**  
基于 **Spring Boot 4** · **Java 21** · **React 19** · **Vite 8** · **Tailwind CSS 4**

<p>
  <a href="https://gitee.com/dromara/free-fs/releases"><img src="https://img.shields.io/badge/Release-v3.0.0-5B50F0?style=flat-square" alt="Release 3.0.0" /></a>
  <img src="https://img.shields.io/badge/Spring%20Boot-4.0.3-6DB33F?style=flat-square&logo=springboot&logoColor=white" alt="Spring Boot 4.0.3" />
  <img src="https://img.shields.io/badge/Java-21-ED8B00?style=flat-square&logo=openjdk&logoColor=white" alt="Java 21" />
  <img src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-blue?style=flat-square" alt="Apache 2.0" /></a>
</p>

<p>
  <a href="https://gitee.com/dromara/free-fs/stargazers"><img src="https://gitee.com/dromara/free-fs/badge/star.svg?theme=dark" alt="Gitee Stars" /></a>
  <a href="https://gitee.com/dromara/free-fs/members"><img src="https://gitee.com/dromara/free-fs/badge/fork.svg?theme=dark" alt="Gitee Forks" /></a>
  <a href="https://github.com/dromara/free-fs/stargazers"><img src="https://img.shields.io/github/stars/dromara/free-fs?style=flat-square&logo=github" alt="GitHub Stars" /></a>
  <a href="https://github.com/dromara/free-fs/network/members"><img src="https://img.shields.io/github/forks/dromara/free-fs?style=flat-square&logo=github" alt="GitHub Forks" /></a>
</p>

<p>
  <a href="./README.md">English</a> · <strong>简体中文</strong> ·
  <a href="https://free-fs.top/">官方文档</a> ·
  <a href="./docker/README.md">Docker 部署指南</a> ·
  <a href="https://gitee.com/dromara/free-fs/issues">问题反馈</a>
</p>

</div>

---

## 项目简介

**Free FS** 是 [Dromara](https://dromara.org/) 开源社区旗下的企业级自托管文件管理与多云存储平台。通过插件化 SPI 架构，将本地磁盘与主流对象存储（MinIO、阿里云 OSS、腾讯云 COS、华为云 OBS、七牛云 Kodo、RustFS 及 S3 兼容存储）统一整合到现代化协作工作台中，开箱提供大文件分片传输、高清文档在线预览、WebDAV 磁盘挂载与团队权限管理能力。

### 3.0 核心升级

- **前后端一体化仓库**：前端工程（[`fs-web/`](./fs-web)）正式合入主仓库，开箱支持前后端联调与 Docker Compose 一键构建部署。
- **全新 3.0 视觉体系**：克制纯净的画布设计，内置 **6 套主题配色**（光学星云 / 矿石青黛 / 钢墨靛青 / 暖石赤陶 / 松林墨绿 / 曜石炭黑）、明暗双模式与中英文国际化。
- **全双工分片传输引擎**：上传与下载均支持分片并发、断点续传、MD5 秒传、服务端下载限速与并发排队；支持文件夹（含空目录）混合拖拽上传、多文件批量打包单 ZIP 下载，传输列表支持文件夹父子折叠展示与 SSE 实时遥测。
- **原生 WebDAV 支持（RFC 4918）**：提供 `/dav/<工作空间slug>/` 标准挂载入口与 HTTP Basic 认证，支持 RaiDrive、Cyberduck、macOS 访达、WinSCP、rclone 等客户端像本地磁盘一样直接读写。
- **高清 Office 在线预览**：Docker 环境内置 Gotenberg 引擎无痛渲染 `.docx` / `.xlsx` / `.pptx`（非 Docker 环境支持本地 LibreOffice 自动回退），搭配悬浮居中预览模态框避免误关标签页。
- **桌面级文件交互体验**：网格与列表视图均支持**鼠标左键空白处拖拽框选**（含边缘自动滚动与 Ctrl/Shift 累加）、拖拽移动、跨目录复制粘贴与键盘快捷键。
- **多工作空间与协作**：工作空间数据隔离、邮件邀请成员、自定义 RBAC 角色权限、操作审计日志、提取码分享与匿名**文件收集**。

---

## 核心功能一览

| 模块 | 能力说明 |
| --- | --- |
| **文件工作台** | 网格/列表双视图、鼠标左键框选、拖拽移动、跨目录复制粘贴、我的收藏、最近使用、全局快捷搜索（`⌘K`）、回收站批量还原与彻底删除 |
| **传输引擎** | 分片上传与分片下载、MD5 秒传、暂停/继续/重试、自定义分片大小与并发数、服务端下载限速、混合拖拽上传（保留空文件夹）、批量下载单 ZIP 合并、父子折叠传输列表 |
| **多云存储 SPI** | 热插拔存储插件：本地存储、**MinIO**、阿里云 OSS、腾讯云 COS、华为云 OBS、七牛云 Kodo、RustFS、AWS S3 / Cloudflare R2，后台一键无缝切换 |
| **在线预览** | 悬浮预览模态框，支持图片（含 GIF）、PDF、Word/Excel/PPT、Markdown、100+ 编程语言语法高亮、音视频、压缩包目录与内部文件预览、Draw.io |
| **分享与文件收集** | 公开分享链接（提取码、有效期、访问统计）；匿名**文件收集**链接（自定义收集目录、截止时间、提交记录追踪） |
| **WebDAV 挂载** | 标准 RFC 4918 协议（`PROPFIND` / `MKCOL` / `PUT` / `GET` / `COPY` / `MOVE` / `DELETE` / `LOCK`），轻松接入桌面端与移动端网盘客户端 |
| **工作空间与安全** | 多工作空间隔离、BCrypt 密码加密、邮箱验证码登录、自定义 RBAC 角色权限、邮件邀请成员、完整操作审计日志 |

---

## 技术栈

| 层级 | 技术选型 |
| --- | --- |
| **后端** | Java 21、Spring Boot 4.0.3、MyBatis-Flex 1.11、Sa-Token 1.45（JWT + 防火墙）、Redis / Redisson、MySQL 8 / PostgreSQL 14、Gotenberg / JODConverter |
| **前端** | React 19、TypeScript 5.9、Vite 8、Tailwind CSS 4、shadcn/ui (Radix)、TanStack Query 5、Zustand 5、React Router 7、i18next、Shiki、Recharts |
| **容器部署** | Docker & Docker Compose（多阶段构建 Alpine JRE 21 + Nginx + MySQL 8 + Redis 7 + Gotenberg 8） |

---

## 快速开始

### 方式一：Docker Compose 一键部署（推荐）

三条命令拉起完整生产环境（前端 + 后端 + MySQL + Redis + Gotenberg Office 预览）：

```bash
git clone https://gitee.com/dromara/free-fs.git
cd free-fs/docker
cp .env.example .env
# 按需修改 .env 中的数据库密码、Redis 密码与 JWT 密钥
docker compose up -d --build
```

启动完成后访问：
- **Web 控制台**：`http://localhost:8088`
- **WebDAV 入口**：`http://localhost:8088/dav/<空间slug>/`
- **默认管理员账号**：`admin` / `admin` *（首次登录后请及时修改密码）*

> Office 预览中文字体挂载、生产反向代理与完整环境变量说明，请参阅 [docker/README.md](./docker/README.md)。

### 方式二：本地源码开发

**环境要求**：JDK 21+、Maven 3.8+、Node.js 20.19+（或 22.12+）、pnpm 9+、MySQL 8.0+（或 PostgreSQL 14+）、Redis。

1. **初始化数据库**：
   ```bash
   # MySQL
   mysql -u root -p < _sql/mysql/free-fs.sql

   # 或 PostgreSQL
   psql -U postgres -c "CREATE DATABASE free-fs;"
   psql -U postgres -d free-fs -f _sql/postgresql/free-fs_pg.sql
   ```

2. **修改本地配置**：在 `fs-admin/src/main/resources/application-dev.yml` 中配置数据库连接与 Redis 地址。

3. **启动前后端**：
   ```bash
   # 后端（默认端口 8080，接口文档 http://localhost:8080/swagger-ui.html）
   mvn clean install -DskipTests
   cd fs-admin && mvn spring-boot:run

   # 前端（默认端口 5173）
   cd fs-web
   pnpm install
   pnpm dev
   ```

---

## WebDAV 挂载使用

支持在 **macOS 访达**、**RaiDrive**、**Cyberduck**、**WinSCP**、**rclone** 等客户端直接挂载工作空间：

- **连接地址**：`http://<host>:<port>/dav/<空间slug>/`（例如 `http://localhost:8088/dav/default-workspace/`）
- **认证方式**：HTTP Basic，填写 Free FS 的**用户名（或邮箱）**与**登录密码**

命令行快速验证：
```bash
curl -u "admin:admin" -X PROPFIND -H "Depth: 1" http://localhost:8080/dav/default-workspace/
```

---

## 支持的在线预览格式

| 类型 | 支持后缀 |
| --- | --- |
| **图片** | `jpg`、`jpeg`、`png`、`gif`、`bmp`、`webp`、`svg`、`tif`、`tiff` |
| **办公文档** | `pdf`、`doc`、`docx`、`xls`、`xlsx`、`csv`、`ppt`、`pptx` |
| **文本与代码** | `md`、`txt`、`json`、`yaml`、`xml`、`sql`、`java`、`ts`、`tsx`、`js`、`py`、`go`、`rs`、`c`、`cpp`、`sh`、`ps1` 等 100+ 语言 |
| **音视频** | `mp4`、`webm`、`mkv`、`mov`、`avi`、`flv`、`mp3`、`wav`、`flac`、`aac`、`ogg`、`m4a` |
| **压缩包与图表** | `zip`、`rar`、`7z`、`tar`（支持浏览目录树及包内文件预览）、`drawio` |

---

## 项目结构

```text
free-fs/
├── fs-web/                         # React 19 + Vite 8 + Tailwind CSS 4 前端工程
├── fs-admin/                       # Spring Boot 启动入口与全局配置
├── fs-dependencies/                # Maven BOM 依赖版本统一管理
├── fs-framework/                   # 基础设施与通用能力层
│   ├── fs-common-core/             # 公共核心工具与基础模型
│   ├── fs-notify/                  # 邮件通知服务与模板
│   ├── fs-orm/                     # MyBatis-Flex 持久层配置
│   ├── fs-preview/                 # 在线预览引擎（Gotenberg + LibreOffice）
│   ├── fs-redis/                   # Redis 与分布式锁封装
│   ├── fs-security/                # Sa-Token 认证鉴权与 RBAC
│   ├── fs-sse/                     # SSE 实时消息推送
│   ├── fs-swagger/                 # OpenAPI / Swagger 文档
│   └── fs-storage-plugin/          # SPI 插件化多云存储适配层
│       ├── storage-plugin-core/
│       ├── storage-plugin-boot/
│       ├── storage-plugin-local/
│       ├── storage-plugin-minio/
│       ├── storage-plugin-aliyunoss/
│       ├── storage-plugin-kodo/
│       ├── storage-plugin-obs/
│       └── storage-plugin-rustfs/
├── fs-modules/                     # 业务领域模块
│   ├── fs-file/                    # 文件管理、分片传输、分享、文件收集
│   ├── fs-webdav/                  # RFC 4918 WebDAV 服务与 Basic 认证
│   ├── fs-storage/                 # 存储平台配置与切换
│   ├── fs-system/                  # 用户、工作空间、角色权限、邀请
│   ├── fs-log/                     # 操作与登录审计日志
│   └── fs-plan/                    # 定时清理与维护任务
├── docker/                         # 一键 Docker Compose 编排与 Dockerfile
└── _sql/                           # MySQL / PostgreSQL 初始化脚本
```

---

## 参与贡献

欢迎任何形式的贡献（新特性、Bug 修复、文档完善或存储插件扩展）：

1. Fork 本仓库
2. 新建特性分支：`git checkout -b feat/your-feature`
3. 遵循 [Conventional Commits](https://www.conventionalcommits.org/) 规范提交代码
4. 推送分支并提交 Pull Request

---

## 开源协议

本项目基于 [Apache License 2.0](./LICENSE) 开源。

---

## 交流与支持

- **Gitee**：[dromara/free-fs](https://gitee.com/dromara/free-fs) · **GitHub**：[dromara/free-fs](https://github.com/dromara/free-fs)
- **作者**：[@xddcode](https://gitee.com/xddcode) · **邮箱**：`xddcodec@gmail.com`
- **友情链接**：[enjoy-iot 开源物联网平台](https://gitee.com/open-enjoy/enjoy-iot)

| 作者微信（请注明来意） | 微信交流群 | 微信公众号 | 赞助支持 |
| :---: | :---: | :---: | :---: |
| <img src="./.images/wx.png" width="160" alt="作者微信" /> | <img src="./.images/wx_group.png" width="160" alt="微信交流群" /> | <img src="./.images/mp.png" width="160" alt="微信公众号" /> | <img src="./.images/pay.png" width="160" alt="赞助支持" /> |

<div align="center">

如果 Free FS 对你有帮助，欢迎点一颗 ⭐️ Star 支持！

</div>
