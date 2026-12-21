# Changelog

All notable changes to **Free FS** will be documented in this file.

## [Unreleased]

### Added
- **Monorepo 一体化**：正式将前端工程 `free-fs-frontend` 合并至 `fs-web/` 目录（保留完整 Git 历史），支持单仓库协作与一键启动。
- **统一文件预览架构**：
  - 新增后端纯 REST/流式预览接口 `/apis/preview/**`（元数据、Range 流、Office 高保真转 PDF 流、压缩包目录树 JSON 及内层提取）。
  - 新增前端全局统一预览弹窗 `<FilePreviewModal />`，按需懒加载 7 套渲染器（图片、音视频、PDF/Office-PDF、SheetJS 多表 Excel、Shiki 代码高亮、GFM Markdown、shadcn 风格压缩包目录树），支持暗/亮色同步与键盘快捷键。
- **开源工程基建**：
  - 新增 Windows (`scripts/dev.ps1`) 与 macOS/Linux (`scripts/dev.sh`) 本地一键开发启动脚本。
  - 新增多阶段构建 `docker/Dockerfile`、前后端一键编排 `docker/docker-compose.yml` 与 `docker/.env.example`。
  - 新增 GitHub Actions CI、Issue/PR 模板、`CONTRIBUTING.md`、`SECURITY.md` 与 `.editorconfig`。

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
