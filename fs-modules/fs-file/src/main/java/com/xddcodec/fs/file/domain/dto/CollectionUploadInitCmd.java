package com.xddcodec.fs.file.domain.dto;

import jakarta.validation.constraints.Size;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Data
@EqualsAndHashCode(callSuper = true)
public class CollectionUploadInitCmd extends InitUploadCmd {
    /** 完整相对路径，例如“资料/合同/说明.txt”；单文件上传可不传。 */
    @Size(max = 1024, message = "文件相对路径不能超过1024个字符")
    private String relativePath;
}
