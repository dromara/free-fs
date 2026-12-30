-- Free FS 3.0.1 Storage Quota Migration (MySQL & PostgreSQL compatible)
-- 为工作空间与空间成员增加存储配额字段（单位：字节，NULL 表示不限制）

ALTER TABLE sys_workspace ADD COLUMN storage_quota BIGINT DEFAULT NULL;
ALTER TABLE sys_workspace_member ADD COLUMN storage_quota BIGINT DEFAULT NULL;
