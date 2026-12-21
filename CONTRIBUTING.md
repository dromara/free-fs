# 贡献指南 (Contributing Guide)

感谢你关注并愿意为 **Free FS** 贡献代码、文档或建议！本项目现已采用前后端一体化 Monorepo 结构，一个 PR 即可同时包含后端接口与前端页面。

## 环境要求

- **后端**：JDK 21+、Maven 3.8+、MySQL 8.0+（或 PostgreSQL 14+）、Redis 6+
- **前端**（`fs-web/`）：Node.js 22+、pnpm 10+

## 本地一键启动

```bash
# Windows PowerShell
.\scripts\dev.ps1

# macOS / Linux
./scripts/dev.sh
```

## 开发与提交规范

1. Fork 本仓库并从 `master` 切出特性分支（如 `feat/xxx`、`fix/xxx`）。
2. 提交信息请遵循 [Conventional Commits](https://www.conventionalcommits.org/)：
   - `feat:` 新功能
   - `fix:` Bug 修复
   - `refactor:` 重构
   - `perf:` 性能优化
   - `docs:` 文档更新
   - `test:` 测试相关
   - `chore:` 构建/依赖/工具链更新
3. 提交 PR 前请确保本地通过检查：
   - **后端**：`mvn -B test`
   - **前端**：`pnpm --dir fs-web build` 与 `pnpm --dir fs-web lint`
4. 涉及数据库表结构变更时，请同步更新 `_sql/mysql/free-fs.sql` 与 `_sql/postgresql/free-fs_pg.sql`。
