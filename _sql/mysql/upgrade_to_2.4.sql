-- ============================================================================
-- Free FS MySQL 增量升级脚本（升级旧版库至 2.4.x / 当前最新表结构）
-- 特点：可重复执行（幂等），不会覆盖已有业务数据
-- 用法：mysql -u root -p free-fs < _sql/mysql/upgrade_to_2.4.sql
-- ============================================================================
SET NAMES utf8mb4;

-- 1. 文件去重字段与索引（file_info）
ALTER TABLE `file_info`
  MODIFY COLUMN `content_md5` varchar(64) NULL DEFAULT NULL COMMENT '用于秒传和文件校验';

DROP PROCEDURE IF EXISTS `freefs_add_index_if_missing`;
DROP PROCEDURE IF EXISTS `freefs_add_column_if_missing`;

DELIMITER $$

CREATE PROCEDURE `freefs_add_index_if_missing`(
  IN p_table VARCHAR(64),
  IN p_index VARCHAR(64),
  IN p_ddl   TEXT
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = p_table
      AND INDEX_NAME = p_index
  ) THEN
    SET @sql = p_ddl;
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$

CREATE PROCEDURE `freefs_add_column_if_missing`(
  IN p_table  VARCHAR(64),
  IN p_column VARCHAR(64),
  IN p_ddl    TEXT
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = p_table
      AND COLUMN_NAME = p_column
  ) THEN
    SET @sql = p_ddl;
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$

DELIMITER ;

CALL `freefs_add_index_if_missing`(
  'file_info',
  'idx_file_content_dedup',
  'CREATE INDEX `idx_file_content_dedup` ON `file_info` (`storage_platform_setting_id`, `content_md5`, `size`, `is_dir`)'
);

CALL `freefs_add_index_if_missing`(
  'file_info',
  'idx_file_object_reference',
  'CREATE INDEX `idx_file_object_reference` ON `file_info` (`storage_platform_setting_id`, `object_key`)'
);

-- 2. 工作空间操作日志表（sys_operation_log）及权限（log:read）
CREATE TABLE IF NOT EXISTS `sys_operation_log` (
  `id` bigint NOT NULL AUTO_INCREMENT COMMENT '主键',
  `operator_id` varchar(128) DEFAULT NULL COMMENT '操作人ID',
  `operator_name` varchar(128) DEFAULT NULL COMMENT '操作人名称',
  `workspace_id` varchar(128) DEFAULT NULL COMMENT '工作空间ID',
  `operation_type` varchar(64) NOT NULL COMMENT '操作类型',
  `operation_name` varchar(128) NOT NULL COMMENT '操作名称',
  `target_type` varchar(32) DEFAULT NULL COMMENT '目标类型',
  `target_id` varchar(128) DEFAULT NULL COMMENT '目标ID',
  `target_name` varchar(255) DEFAULT NULL COMMENT '目标名称',
  `detail` text COMMENT '操作详情',
  `operation_ip` varchar(50) DEFAULT NULL COMMENT '客户端IP',
  `user_agent` varchar(512) DEFAULT NULL COMMENT 'User-Agent',
  `status` tinyint NOT NULL DEFAULT 0 COMMENT '0成功 1失败',
  `error_message` varchar(512) DEFAULT NULL COMMENT '失败原因',
  `operation_time` datetime NOT NULL COMMENT '操作时间',
  PRIMARY KEY (`id`),
  KEY `idx_operation_workspace_time` (`workspace_id`, `operation_time`),
  KEY `idx_operation_operator_time` (`operator_id`, `operation_time`),
  KEY `idx_operation_type_time` (`operation_type`, `operation_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='工作空间操作日志';

INSERT INTO `sys_permission`
  (`permission_code`, `permission_name`, `module`, `description`, `sort`, `created_at`, `updated_at`)
SELECT
  'log:read',
  '查看操作日志',
  '系统管理',
  '查看当前工作空间的文件、分享、成员、角色和存储操作记录',
  6,
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM `sys_permission` WHERE `permission_code` = 'log:read'
);

INSERT INTO `sys_role_permission` (`role_id`, `role_code`, `permission_code`)
SELECT r.`id`, r.`role_code`, 'log:read'
FROM `sys_role` r
WHERE r.`role_code` = 'admin'
  AND NOT EXISTS (
    SELECT 1 FROM `sys_role_permission` rp
    WHERE rp.`role_id` = r.`id` AND rp.`permission_code` = 'log:read'
  );

-- 3. 文件收集功能表（file_collections / file_collection_submissions）及传输表字段
CREATE TABLE IF NOT EXISTS `file_collections` (
  `id` varchar(128) NOT NULL COMMENT '收集ID',
  `user_id` varchar(128) NOT NULL COMMENT '创建人ID',
  `workspace_id` varchar(128) NOT NULL COMMENT '所属工作空间ID',
  `target_folder_id` varchar(128) NOT NULL COMMENT '收集目标文件夹ID',
  `storage_platform_setting_id` varchar(128) DEFAULT NULL COMMENT '存储平台配置ID，空表示本地存储',
  `collection_name` varchar(255) NOT NULL COMMENT '收集名称',
  `description` varchar(1000) DEFAULT NULL COMMENT '收集说明',
  `access_code_hash` varchar(255) DEFAULT NULL COMMENT '访问码哈希',
  `expire_time` datetime DEFAULT NULL COMMENT '截止时间，空表示永久',
  `max_file_size` bigint NOT NULL DEFAULT 1073741824 COMMENT '单文件大小限制（字节）',
  `allowed_extensions` varchar(1000) DEFAULT NULL COMMENT '允许扩展名，逗号分隔',
  `status` varchar(20) NOT NULL DEFAULT 'OPEN' COMMENT 'OPEN/CLOSED',
  `submission_count` int NOT NULL DEFAULT 0 COMMENT '提交会话数',
  `file_count` int NOT NULL DEFAULT 0 COMMENT '成功上传文件数',
  `total_size` bigint NOT NULL DEFAULT 0 COMMENT '成功上传总字节数',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_collection_workspace_status` (`workspace_id`, `status`, `created_at`),
  KEY `idx_collection_target_folder` (`target_folder_id`),
  KEY `idx_collection_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='文件收集';

CREATE TABLE IF NOT EXISTS `file_collection_submissions` (
  `id` varchar(128) NOT NULL COMMENT '提交记录ID',
  `collection_id` varchar(128) NOT NULL COMMENT '收集ID',
  `submitter_name` varchar(64) NOT NULL COMMENT '提交人姓名',
  `submitter_ip` varchar(50) DEFAULT NULL COMMENT '提交人IP',
  `user_agent` varchar(512) DEFAULT NULL COMMENT 'User-Agent',
  `folder_id` varchar(128) NOT NULL COMMENT '自动创建的提交文件夹ID',
  `upload_token_hash` varchar(64) NOT NULL COMMENT '一次性上传令牌SHA-256',
  `file_count` int NOT NULL DEFAULT 0 COMMENT '成功上传文件数',
  `total_size` bigint NOT NULL DEFAULT 0 COMMENT '成功上传总字节数',
  `status` varchar(20) NOT NULL DEFAULT 'UPLOADING' COMMENT 'UPLOADING/COMPLETED',
  `completed_at` datetime DEFAULT NULL COMMENT '完成提交时间',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_submission_collection_time` (`collection_id`, `created_at`),
  KEY `idx_submission_folder` (`folder_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='文件收集提交记录';

CALL `freefs_add_column_if_missing`(
  'file_transfer_task',
  'collection_id',
  'ALTER TABLE `file_transfer_task` ADD COLUMN `collection_id` varchar(128) DEFAULT NULL COMMENT ''文件收集ID（普通上传为空）'' AFTER `workspace_id`'
);

CALL `freefs_add_column_if_missing`(
  'file_transfer_task',
  'collection_submission_id',
  'ALTER TABLE `file_transfer_task` ADD COLUMN `collection_submission_id` varchar(128) DEFAULT NULL COMMENT ''文件收集提交记录ID（普通上传为空）'' AFTER `collection_id`'
);

CALL `freefs_add_index_if_missing`(
  'file_transfer_task',
  'idx_collection_submission',
  'CREATE INDEX `idx_collection_submission` ON `file_transfer_task` (`collection_submission_id`)'
);

CALL `freefs_add_index_if_missing`(
  'file_transfer_task',
  'idx_collection_id',
  'CREATE INDEX `idx_collection_id` ON `file_transfer_task` (`collection_id`)'
);

DROP PROCEDURE IF EXISTS `freefs_add_index_if_missing`;
DROP PROCEDURE IF EXISTS `freefs_add_column_if_missing`;
