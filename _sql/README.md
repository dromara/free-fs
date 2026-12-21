# 数据库脚本说明

所有脚本均与当前 20 个 Java 实体表结构 100% 对齐，已清理历史废弃表与零散修复脚本。

## 目录结构

```text
_sql/
├── mysql/
│   ├── free-fs.sql            # 全量初始化脚本（新部署直接执行）
│   └── upgrade_to_2.4.sql     # 幂等增量升级脚本（已有旧库升级，可安全重复执行）
└── postgresql/
    ├── free-fs_pg.sql         # 全量初始化脚本（新部署直接执行）
    └── upgrade_to_2.4_pg.sql  # 幂等增量升级脚本（已有旧库升级，可安全重复执行）
```

## 使用方式

### 全新初始化
```bash
# MySQL 8.0+
mysql -u root -p free-fs < _sql/mysql/free-fs.sql

# PostgreSQL 14+
psql -U postgres -d free-fs -f _sql/postgresql/free-fs_pg.sql
```

### 已有旧库升级（保留业务数据）
```bash
# MySQL 8.0+
mysql -u root -p free-fs < _sql/mysql/upgrade_to_2.4.sql

# PostgreSQL 14+
psql -U postgres -d free-fs -f _sql/postgresql/upgrade_to_2.4_pg.sql
```
