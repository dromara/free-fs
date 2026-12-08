# 手工 Nginx 部署指南（纯前后端分离）

不使用 Docker、自行用 Nginx 托管 `pnpm build` 产物并反向代理后端时的部署指南。所有规则与 `docker/nginx.conf` 保持一致。

## 为什么需要这些反向代理规则

前端构建产物（`dist/`）只包含 SPA 静态资源（`index.html`、`assets/`、图标等）。

文件预览相关路径由**后端**提供，且不在 `/apis` 前缀下：

| 路径 | 提供方 | 用途 |
|------|--------|------|
| `/preview/` | 后端 | 预览令牌校验与预览模板页（PDF/Office/图片/视频等） |
| `/archive/preview/` | 后端 | 压缩包预览页面 |
| `/lib/` | 后端 | 预览模板依赖的静态资源（PDF.js、zTree、marked 等） |
| `/api/file/stream/preview` | 后端 | 预览文件流（同源相对路径场景） |

如果这些路径没有反向代理到后端，会被 SPA fallback（`try_files ... /index.html`）兜底成前端首页。典型症状：预览 PDF 时请求 `/lib/pdfjs/web/viewer.html` 找不到文件，预览框里直接显示系统首页。

## 完整 Nginx 配置

```nginx
server {
    listen       80;
    server_name  example.com;  # 按实际域名修改

    root   /usr/share/nginx/html;  # 按实际 dist 目录修改
    index  index.html;

    # API 反向代理
    location /apis/ {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # SSE 支持
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 86400s;

        # WebSocket 支持
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";

        # 上传大小限制
        client_max_body_size 0;
    }

    # 预览令牌与预览页面由后端在 /apis 之外提供
    location ^~ /preview/ {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
        proxy_read_timeout 86400s;
    }

    # 压缩包预览使用独立的后端路由
    location ^~ /archive/preview/ {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
        proxy_read_timeout 86400s;
    }

    # 预览模板依赖 PDF.js、zTree、marked 等后端静态资源
    location ^~ /lib/ {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # 使用相对路径的预览文件流保持同源
    location ^~ /api/file/stream/preview {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 86400s;
    }

    # SPA fallback
    location / {
        try_files $uri $uri/ /index.html;
    }

    # CSP 仅作用于 SPA 文档，后端预览模板自行管理所需脚本/样式
    location = /index.html {
        add_header X-Content-Type-Options "nosniff" always;
        add_header Referrer-Policy "strict-origin-when-cross-origin" always;
        add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
        add_header Content-Security-Policy "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; frame-src 'self' blob:" always;
    }

    # 静态资源缓存
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 30d;
        add_header Cache-Control "public, immutable";
        add_header X-Content-Type-Options "nosniff" always;
        add_header Referrer-Policy "strict-origin-when-cross-origin" always;
        add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
    }
}
```

> 说明：`proxy_pass http://127.0.0.1:8080;` 中的后端地址请按实际部署环境修改。若前后端不在同一台机器，不要使用 `localhost`，应使用宿主机 IP 或 Docker 网络名称。

## 部署步骤

```bash
# 1. 构建前端
pnpm install
pnpm build

# 2. 将 dist/ 目录内容拷贝到 Nginx 站点根目录（与上方 root 保持一致）
rsync -av --delete dist/ /usr/share/nginx/html/

# 3. 将配置写入 /etc/nginx/conf.d/free-fs.conf 后检查并重载
nginx -t && nginx -s reload
```

## 常见问题

### 预览 PDF/DOCX 时显示的是系统首页

预览相关路径（`/preview/`、`/lib/` 等）没有反向代理到后端，被 SPA fallback 兜底成了 `index.html`。请确认上方配置中的 `/preview/`、`/archive/preview/`、`/lib/`、`/api/file/stream/preview` 四条 `location` 规则都已配置。

### 刷新页面 404

正常情况不会出现，Nginx 已配置 SPA fallback。如果出现，请检查 `location /` 的 `try_files` 配置是否正确加载。

### 接口请求 404

检查 `/apis/` 反向代理是否配置，以及代理目标地址是否正确指向后端服务。
