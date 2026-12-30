package com.xddcodec.fs.system.domain;

import com.mybatisflex.annotation.Id;
import com.mybatisflex.annotation.Table;
import lombok.Data;

import java.io.Serial;
import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 系统全局配置项（KV 存储：是否开放注册、默认空间配额、默认成员配额等）
 */
@Data
@Table("sys_config")
public class SysConfig implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    @Id
    private String configKey;

    private String configValue;

    private String description;

    private LocalDateTime updatedAt;
}
