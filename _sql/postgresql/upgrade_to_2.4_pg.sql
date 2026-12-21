-- ============================================================================
-- Free FS PostgreSQL 增量升级脚本（升级旧版库至 2.4.x / 当前最新表结构）
-- 特点：可重复执行（幂等），不会覆盖已有业务数据
-- 用法：psql -U postgres -d free-fs -f _sql/postgresql/upgrade_to_2.4_pg.sql
-- ============================================================================

-- 1. 文件去重字段与索引（file_info）
ALTER TABLE "file_info" ALTER COLUMN "content_md5" TYPE varchar(64);
CREATE INDEX IF NOT EXISTS "idx_file_content_dedup"
  ON "file_info" ("storage_platform_setting_id", "content_md5", "size", "is_dir");
CREATE INDEX IF NOT EXISTS "idx_file_object_reference"
  ON "file_info" ("storage_platform_setting_id", "object_key");

-- 2. 工作空间操作日志表（sys_operation_log）及权限（log:read）
CREATE TABLE IF NOT EXISTS "sys_operation_log" (
  "id" bigserial PRIMARY KEY,
  "operator_id" varchar(128),
  "operator_name" varchar(128),
  "workspace_id" varchar(128),
  "operation_type" varchar(64) NOT NULL,
  "operation_name" varchar(128) NOT NULL,
  "target_type" varchar(32),
  "target_id" varchar(128),
  "target_name" varchar(255),
  "detail" text,
  "operation_ip" varchar(50),
  "user_agent" varchar(512),
  "status" smallint NOT NULL DEFAULT 0,
  "error_message" varchar(512),
  "operation_time" timestamp NOT NULL
);

CREATE INDEX IF NOT EXISTS "idx_operation_workspace_time" ON "sys_operation_log" ("workspace_id", "operation_time");
CREATE INDEX IF NOT EXISTS "idx_operation_operator_time"  ON "sys_operation_log" ("operator_id", "operation_time");
CREATE INDEX IF NOT EXISTS "idx_operation_type_time"      ON "sys_operation_log" ("operation_type", "operation_time");

INSERT INTO "sys_permission" ("permission_code", "permission_name", "module", "description", "sort", "created_at", "updated_at")
SELECT 'log:read', '查看操作日志', '系统管理', '查看当前工作空间的文件、分享、成员、角色和存储操作记录', 6, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "sys_permission" WHERE "permission_code" = 'log:read');

INSERT INTO "sys_role_permission" ("role_id", "role_code", "permission_code")
SELECT r."id", r."role_code", 'log:read'
FROM "sys_role" r
WHERE r."role_code" = 'admin'
  AND NOT EXISTS (
    SELECT 1 FROM "sys_role_permission" rp
    WHERE rp."role_id" = r."id" AND rp."permission_code" = 'log:read'
  );

-- 3. 文件收集功能表（file_collections / file_collection_submissions）及传输表字段
CREATE TABLE IF NOT EXISTS "file_collections" (
  "id" varchar(128) PRIMARY KEY,
  "user_id" varchar(128) NOT NULL,
  "workspace_id" varchar(128) NOT NULL,
  "target_folder_id" varchar(128) NOT NULL,
  "storage_platform_setting_id" varchar(128),
  "collection_name" varchar(255) NOT NULL,
  "description" varchar(1000),
  "access_code_hash" varchar(255),
  "expire_time" timestamp,
  "max_file_size" bigint NOT NULL DEFAULT 1073741824,
  "allowed_extensions" varchar(1000),
  "status" varchar(20) NOT NULL DEFAULT 'OPEN',
  "submission_count" integer NOT NULL DEFAULT 0,
  "file_count" integer NOT NULL DEFAULT 0,
  "total_size" bigint NOT NULL DEFAULT 0,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "idx_collection_workspace_status" ON "file_collections" ("workspace_id", "status", "created_at");
CREATE INDEX IF NOT EXISTS "idx_collection_target_folder"    ON "file_collections" ("target_folder_id");
CREATE INDEX IF NOT EXISTS "idx_collection_user"             ON "file_collections" ("user_id");

CREATE TABLE IF NOT EXISTS "file_collection_submissions" (
  "id" varchar(128) PRIMARY KEY,
  "collection_id" varchar(128) NOT NULL,
  "submitter_name" varchar(64) NOT NULL,
  "submitter_ip" varchar(50),
  "user_agent" varchar(512),
  "folder_id" varchar(128) NOT NULL,
  "upload_token_hash" varchar(64) NOT NULL,
  "file_count" integer NOT NULL DEFAULT 0,
  "total_size" bigint NOT NULL DEFAULT 0,
  "status" varchar(20) NOT NULL DEFAULT 'UPLOADING',
  "completed_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "idx_submission_collection_time" ON "file_collection_submissions" ("collection_id", "created_at");
CREATE INDEX IF NOT EXISTS "idx_submission_folder"          ON "file_collection_submissions" ("folder_id");

ALTER TABLE "file_transfer_task" ADD COLUMN IF NOT EXISTS "collection_id" varchar(128);
ALTER TABLE "file_transfer_task" ADD COLUMN IF NOT EXISTS "collection_submission_id" varchar(128);
CREATE INDEX IF NOT EXISTS "idx_collection_submission" ON "file_transfer_task" ("collection_submission_id");
CREATE INDEX IF NOT EXISTS "idx_collection_id"         ON "file_transfer_task" ("collection_id");
