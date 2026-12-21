# Changelog

All notable changes to **Free FS** will be documented in this file.

## [3.0.0] - 2026-12-21

### Added
- **Monorepo 一体化**：正式将前端工程 `free-fs-frontend` 合并至 `fs-web/` 目录（保留完整 Git 历史），支持单仓库协作与一键启动。
- **WebDAV 协议支持（`fs-webdav`）**：对外暴露 `/dav/{workspaceSlug}/` 标准 WebDAV 端点，支持 HTTP Basic Auth、工作空间成员权限校验、锁管理与主流客户端（macOS 访达、Windows、RaiDrive、Cyberduck）挂载，并在工作空间设置中提供一键复制接入指引。
- **统一文件预览架构 + Gotenberg 容器化转换**：
  - 新增后端纯 REST/流式预览接口 `/apis/preview/**`（元数据、Range 流、Office 高保真转 PDF 流、压缩包目录树 JSON 及内层提取）。
  - 新增 Office 转 PDF 双引擎策略（`fs.preview.office.converter-type=local | gotenberg`），支持 `gotenberg/gotenberg:8` 容器化转换，Docker 部署无需在宿主机安装 LibreOffice。
  - 新增前端全局统一预览弹窗 `<FilePreviewModal />` 与独立标签页 `/w/:slug/preview/:fileId`，按需懒加载 7 套渲染器（图片、音视频、PDF/Office-PDF、SheetJS 多表 Excel、Shiki 代码高亮、GFM Markdown、shadcn 风格压缩包目录树）。
- **Free FS 3.0.0 视觉与交互重构**：
  - 引入 MUI Minimal 空气感视觉体系（纯白侧栏 + 浅蓝激活胶囊 + 冷炭黑主按钮 + 柔和环境阴影卡片 + 毛玻璃右键菜单与弹窗）。
  - 建立分层图标体系：侧边栏与功能锚点采用 Kubai Two-tone 双色图标（深度适配亮/暗双色 `--kd-b`），按钮、工具栏与菜单统一采用利落 Line 图标。
  - 自托管 `Inter Variable` 字体并优化 Windows ClearType 中文清晰度与标准 `14px` 桌面排版比例。
- **开源工程基建与 SQL 整理**：
  - 新增 Windows (`scripts/dev.ps1`) 与 macOS/Linux (`scripts/dev.sh`) 一键开发脚本（含端口占用自动清理）。
  - 升级多阶段构建 `docker/Dockerfile`、前后端 + Gotenberg 一键编排 `docker/docker-compose.yml` 与 `docker/.env.example`。
  - 整理 `_sql/` 目录，精简 10 个历史零散迁移脚本，提供最新全量表结构与幂等升级脚本。

### Fixed
- **分片上传卡顿与进度失真修复**：
  - 后端 `uploadChunk` 在 JDK 21 虚拟线程下改为同步执行以提供真实背压与失败重试，补充 `chunkMd5` 校验与已上传字节上限钳制。
  - 前端接入 Axios `onUploadProgress` 实时追踪在途分片字节，修复暂停后未立即中断请求、节流丢弃 100% 终态、以及 `setTaskError` 闭包覆盖失败状态等问题。

### Changed
- 移出 Git 追踪中的 761MB `LibreOffice/` 二进制目录，大幅精简仓库体积。
- 全面环境变量化 JWT 秘钥、邮件、数据库、Redis 与存储路径配置，消除生产配置硬编码。
- 前端移除 6 个零引用依赖，全部 9 个页面开启路由级 `React.lazy` 懒加载，修复登录页暗黑模式样式。

## [2.3.1] - 2026-07-27

### Added
- 文件收集（含文件夹上传与目录权限校验）。
- 压缩包内文件预览与 Apple Silicon 兼容（`sevenzipjbinding 23.01-2.2`）。
- PostgreSQL 兼容性完善与存储对象去重引用安全删除。
- 工作空间操作日志与跨工作空间文件搜索。
