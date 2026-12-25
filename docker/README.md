# Free FS 3.0 Docker 一键构建与部署指南

本项目提供完整的 Docker Compose 编排，一条命令即可拉起 **MySQL 8.0 + Redis 7.2 + Gotenberg（Office 转 PDF 预览引擎）+ Free FS 后端 + Free FS 前端** 全套服务。

## 1. 一键构建并启动

```bash
cd docker

# （可选，生产环境强烈建议）复制并修改密码、JWT 密钥与域名
cp .env.example .env

# 一键构建前后端镜像并后台启动全部服务
docker compose up -d --build
```

启动完成后访问：`http://localhost`（如修改了 `WEB_PORT`，请访问对应端口）。

## 2. 中文字体支持（推荐）

Office（Word / PPT / WPS）高保真预览由内置的 `free-fs-gotenberg` 容器完成。  
如需确保中文公文（宋体、仿宋、黑体、微软雅黑等）完美不乱码，只需将 `.ttf` / `.ttc` 字体文件放入 `docker/fonts/` 目录，再重启 Gotenberg 容器即可：

```bash
docker compose restart free-fs-gotenberg
```

## 3. 常用运维命令

```bash
# 查看所有容器运行状态
docker compose ps

# 查看后端实时日志
docker compose logs -f free-fs-server

# 仅重新构建并更新前后端代码（保留数据库与上传文件）
docker compose up -d --build free-fs-server free-fs-web

# 停止并移除容器（数据卷会保留）
docker compose down
```

## 4. 非 Docker 本地部署提示

如在宿主机直接运行 `java -jar`，可在 `application.yml` 中将 `fs.preview.office.converter-type` 设为 `local`（需本机安装 LibreOffice），或设为 `enabled: false` 关闭 Office 转 PDF（图片、PDF、Excel、代码、Markdown、音视频、压缩包均不受影响）。
