package com.xddcodec.fs.system.domain.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class UserTransferSettingEditCmd {

    /** 仅桌面端保留兼容字段，Web 端由浏览器管理下载目录 */
    private String downloadLocation;

    @Min(value = 0)
    @Max(value = 1)
    private Integer isDefaultDownloadLocation;

    @NotNull(message = "下载速率限制不能为空")
    @Max(value = 200, message = "下载速率最大不能超过200 MB/S")
    private Integer downloadSpeedLimit;

    @NotNull(message = "上传并发数不能为空")
    @Max(value = 3, message = "上传并发数不能超过3")
    private Integer concurrentUploadQuantity;

    @NotNull(message = "下载并发数不能为空")
    @Max(value = 3, message = "下载并发数不能超过3")
    private Integer concurrentDownloadQuantity;

    @NotNull(message = "分片大小不能为空")
    @Min(value = 5242880L, message = "分片大小不能小于 5MB")
    @Max(value = 104857600L, message = "分片大小不能超过 100MB")
    private Long chunkSize;
}
