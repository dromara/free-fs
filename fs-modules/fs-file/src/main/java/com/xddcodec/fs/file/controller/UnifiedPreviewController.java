package com.xddcodec.fs.file.controller;

import com.xddcodec.fs.file.domain.FileInfo;
import com.xddcodec.fs.file.domain.vo.PreviewMetaVO;
import com.xddcodec.fs.file.preview.ArchiveFilePreviewService;
import com.xddcodec.fs.file.service.FileInfoService;
import com.xddcodec.fs.framework.common.domain.Result;
import com.xddcodec.fs.framework.common.enums.FileTypeEnum;
import com.xddcodec.fs.framework.common.utils.I18nUtils;
import com.xddcodec.fs.framework.preview.config.FilePreviewConfig;
import com.xddcodec.fs.framework.preview.core.PreviewStrategy;
import com.xddcodec.fs.framework.preview.factory.PreviewStrategyManager;
import com.xddcodec.fs.framework.preview.strategy.impl.archive.ArchiveFileInfo;
import com.xddcodec.fs.framework.preview.strategy.impl.archive.ArchiveTreeNode;
import com.xddcodec.fs.framework.preview.strategy.impl.archive.ArchiveUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.io.BufferedInputStream;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 统一文件预览 REST API（供前端统一预览器消费，纯 JSON / 文件流，不返回 HTML）
 */
@Slf4j
@RestController
@RequestMapping("/apis/preview")
@RequiredArgsConstructor
@Tag(name = "统一文件预览", description = "提供预览元数据、文件流、压缩包目录树及内层文件提取接口")
public class UnifiedPreviewController {

    private final FileInfoService fileInfoService;
    private final PreviewStrategyManager strategyManager;
    private final FilePreviewConfig previewConfig;
    private final FileStreamController fileStreamController;
    private final ArchiveFilePreviewService archiveFilePreviewService;

    @GetMapping("/{fileId}/meta")
    @Operation(summary = "获取文件预览元数据")
    public Result<PreviewMetaVO> getPreviewMeta(@PathVariable String fileId) {
        FileInfo fileInfo = fileInfoService.getAuthorizedFile(fileId);

        Long maxFileSize = previewConfig.getMaxFileSize();
        if (maxFileSize != null && maxFileSize > 0 && fileInfo.getSize() != null && fileInfo.getSize() > maxFileSize) {
            return Result.ok(PreviewMetaVO.builder()
                    .fileId(fileId)
                    .fileName(fileInfo.getDisplayName())
                    .extension(fileInfo.getSuffix())
                    .fileSize(fileInfo.getSize())
                    .fileType(FileTypeEnum.fromFileName(fileInfo.getDisplayName()).getCode())
                    .needConvert(false)
                    .supported(false)
                    .message(I18nUtils.getMessage("file.size.limit.exceeded",
                            new Object[]{maxFileSize / 1024 / 1024}))
                    .build());
        }

        FileTypeEnum fileType = FileTypeEnum.fromFileName(fileInfo.getDisplayName());
        PreviewStrategy strategy = strategyManager.getStrategy(fileType);

        // 记录最近访问时间
        fileInfo.setLastAccessTime(LocalDateTime.now());
        fileInfoService.updateById(fileInfo);

        boolean supported = fileType != FileTypeEnum.OTHER && strategy != null;
        boolean needConvert = strategy != null && strategy.needConvert();

        return Result.ok(PreviewMetaVO.builder()
                .fileId(fileId)
                .fileName(fileInfo.getDisplayName())
                .extension(fileInfo.getSuffix())
                .fileSize(fileInfo.getSize())
                .fileType(fileType.getCode())
                .streamUrl("/apis/preview/" + fileId + "/stream")
                .needConvert(needConvert)
                .supported(supported)
                .build());
    }

    @GetMapping("/{fileId}/stream")
    @Operation(summary = "获取文件预览流（支持 Range 及 Office 转 PDF 流）")
    public ResponseEntity<StreamingResponseBody> streamFile(
            @PathVariable String fileId,
            @RequestHeader(value = HttpHeaders.RANGE, required = false) String rangeHeader) {
        fileInfoService.getAuthorizedFile(fileId);
        return fileStreamController.preview(fileId, rangeHeader, null);
    }

    @GetMapping("/{fileId}/archive/tree")
    @Operation(summary = "获取压缩包目录树 JSON（支持嵌套压缩包 tempId）")
    public Result<List<ArchiveTreeNode>> getArchiveTree(@PathVariable String fileId) {
        byte[] cachedBytes = archiveFilePreviewService.getCachedInnerFile(fileId);
        try (InputStream source = cachedBytes != null
                ? new ByteArrayInputStream(cachedBytes)
                : fileInfoService.downloadFile(fileInfoService.getAuthorizedFile(fileId).getId());
             InputStream buffered = new BufferedInputStream(source)) {

            List<ArchiveFileInfo> files = ArchiveUtil.parseArchive(buffered);
            List<ArchiveTreeNode> treeNodes = ArchiveUtil.convertToTree(files);
            return Result.ok(treeNodes);
        } catch (Exception e) {
            log.error("解析压缩包目录树失败: fileId={}", fileId, e);
            return Result.error(I18nUtils.getMessage("archive.preview.failed") + ": " + e.getMessage());
        }
    }

    @PostMapping("/{fileId}/archive/extract")
    @Operation(summary = "提取压缩包内指定文件并返回其预览元数据")
    public Result<PreviewMetaVO> extractArchiveEntry(
            @PathVariable String fileId,
            @RequestParam String innerPath) {
        try {
            ArchiveFilePreviewService.ExtractedInnerFile extracted =
                    archiveFilePreviewService.extractInnerFileForApi(fileId, innerPath);

            FileTypeEnum fileType = FileTypeEnum.fromFileName(extracted.fileName());
            PreviewStrategy strategy = strategyManager.getStrategy(fileType);
            boolean supported = fileType != FileTypeEnum.OTHER && strategy != null;
            boolean needConvert = strategy != null && strategy.needConvert();

            return Result.ok(PreviewMetaVO.builder()
                    .fileId(extracted.tempId())
                    .fileName(extracted.fileName())
                    .extension(extracted.extension())
                    .fileSize(extracted.fileSize())
                    .fileType(fileType.getCode())
                    .streamUrl("/apis/preview/archive/inner/" + extracted.tempId() + "/stream")
                    .needConvert(needConvert)
                    .supported(supported)
                    .build());
        } catch (Exception e) {
            log.error("提取压缩包内文件失败: fileId={}, innerPath={}", fileId, innerPath, e);
            return Result.error(e.getMessage());
        }
    }

    @GetMapping("/archive/inner/{tempId}/stream")
    @Operation(summary = "获取压缩包内提取出的临时文件流")
    public ResponseEntity<StreamingResponseBody> streamArchiveInner(@PathVariable String tempId) {
        return fileStreamController.previewArchiveInner(tempId);
    }
}
