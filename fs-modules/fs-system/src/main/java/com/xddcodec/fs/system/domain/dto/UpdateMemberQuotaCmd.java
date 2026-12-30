package com.xddcodec.fs.system.domain.dto;

import lombok.Data;

import java.io.Serial;
import java.io.Serializable;

/**
 * 更新成员存储配额命令
 */
@Data
public class UpdateMemberQuotaCmd implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    /**
     * 存储配额（字节）；null 或 <= 0 表示不限制
     */
    private Long storageQuota;
}
