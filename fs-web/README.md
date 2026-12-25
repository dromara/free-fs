<div align="center">

<img alt="Free FS Logo" src="../.images/logo.svg" width="76" />

# Free FS Web (`fs-web`)

**Free FS 3.0 前端工程** — React 19 · TypeScript 5.9 · Vite 8 · Tailwind CSS 4 · shadcn/ui

<p>
  <img src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.9" />
  <img src="https://img.shields.io/badge/Vite-8.x-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-4.x-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
</p>

</div>

---

## 简介

`fs-web` 是 [Free FS 3.0](../README.zh-CN.md) 仓库内置的前端工程，提供现代化的文件工作台、6 套主题配色与明暗模式、全双工分片传输队列、鼠标左键框选、悬浮在线预览与多工作空间权限管理界面。

## 快速开始

### 环境要求

- Node.js `^20.19.0` 或 `>=22.12.0`
- pnpm `>= 9.0.0`

### 本地开发

```bash
cd fs-web

# 安装依赖
pnpm install

# 复制环境变量（默认代理后端 http://localhost:8080）
cp .env.example .env.development

# 启动开发服务器（http://localhost:5173）
pnpm dev
```

### 常用命令

```bash
pnpm build          # TypeScript 类型检查 + Vite 生产构建
pnpm preview        # 本地预览生产构建产物
pnpm lint           # ESLint 检查
pnpm format:write   # Prettier 格式化
```

> 非 Docker 场景下的手工 Nginx 反向代理说明见 [docker/manual-deploy.md](./docker/manual-deploy.md)；一键容器化部署请直接参考仓库根目录 [docker/README.md](../docker/README.md)。

## 目录结构

```text
fs-web/
├── public/                 # 静态图标（favicon.svg / logo.svg）
├── docker/                 # 前端 Nginx 配置与 Dockerfile
└── src/
    ├── api/                # Axios 封装与后端接口模块
    ├── components/         # 通用组件、布局骨架、品牌 Logo、shadcn/ui
    ├── contexts/           # 认证与全局上下文
    ├── hooks/              # 权限、搜索等自定义 Hooks
    ├── locales/            # 中英文双语国际化词条（zh / en）
    ├── pages/
    │   ├── home/           # 工作台总览与存储统计图表
    │   ├── files/          # 全部文件、收藏、最近、分享、收集、回收站、框选与预览
    │   ├── transfer/       # 分片上传/下载队列、父子折叠列表、实时遥测
    │   ├── storage/        # 多云存储平台配置与切换
    │   ├── workspace/      # 成员管理、角色权限、空间设置、操作日志
    │   ├── settings/       # 独立账户设置页（账号安全 / 外观偏好 / 传输设置）
    │   ├── share/          # 公开分享访问页
    │   ├── collection/     # 匿名文件收集页
    │   └── login/          # 登录 / 注册 / 找回密码
    ├── router/             # React Router 7 路由与权限守卫
    ├── services/           # 分片上传执行器、分片下载执行器、SSE 客户端
    ├── store/              # Zustand 状态管理（传输队列、用户、工作空间）
    ├── styles/             # 3.0 视觉系统与 6 套主题变量（theme.css）
    └── utils/              # 格式化、ZIP 打包、MD5、预览工具
```
