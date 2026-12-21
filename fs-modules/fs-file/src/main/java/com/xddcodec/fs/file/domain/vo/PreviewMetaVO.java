package com.xddcodec.fs.file.domain.vo;

import lombok.Builder;
import lombok.Data;

/**
 * 统一文件预览元数据 VO（供前端统一预览器消费）
 */
@Data
@Builder
public class PreviewMetaVO {

    private String fileId;

    private String fileName;

    private String extension;

    private Long fileSize;

    /**
     * 文件类型编码（对应 FileTypeEnum.code，如 image/video/audio/pdf/word/excel/ppt/code/markdown/text/archive/other）
     */
    private String fileType;

    /**
     * 文件流地址（前端同源 /apis/preview/...）
     */
    private String streamUrl;

    /**
     * 服务端是否会将其转换为 PDF 流（如 Word / PPT）
     */
    private Boolean needConvert;

    /**
     * 是否支持在线预览
     */
    private Boolean supported;

    /**
     * 不可预览或超限时提示信息
     */
    private String message;
}
