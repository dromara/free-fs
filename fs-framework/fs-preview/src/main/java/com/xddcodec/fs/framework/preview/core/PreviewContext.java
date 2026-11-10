package com.xddcodec.fs.framework.preview.core;

import com.xddcodec.fs.framework.common.enums.FileTypeEnum;
import lombok.Builder;
import lombok.Data;
import org.springframework.core.io.InputStreamSource;

@Data
@Builder
public class PreviewContext {

    /**
     * 文件ID
     */
    private String fileId;

    /**
     * 文件名
     */
    private String fileName;

    /**
     * 文件流路径
     */
    private String streamUrl;

    /**
     * 服务端读取原始文件的流来源，与浏览器访问地址分离
     */
    private InputStreamSource streamSource;

    /**
     * 文件大小
     */
    private Long fileSize;

    /**
     * 文件扩展名
     */
    private String extension;

    /**
     * 预览类型
     */
    private FileTypeEnum fileType;
}

