package com.xddcodec.fs.file.domain.vo;

import lombok.Data;
import org.springframework.core.io.Resource;

@Data
public class FileDownloadVO {
    private String fileName;
    private Long fileSize;
    private Long contentLength;
    private Long rangeStart;
    private Long rangeEnd;
    private boolean rangeSupported;
    private Resource resource;
}
