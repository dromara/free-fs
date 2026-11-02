package com.xddcodec.fs.framework.preview.strategy.impl.archive;

import com.xddcodec.fs.framework.common.enums.FileTypeEnum;
import com.xddcodec.fs.framework.preview.config.FilePreviewConfig;
import com.xddcodec.fs.framework.preview.core.PreviewContext;
import com.xddcodec.fs.framework.preview.strategy.AbstractPreviewStrategy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.ui.Model;

import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class ArchivePreviewStrategy extends AbstractPreviewStrategy {

    private final FilePreviewConfig previewConfig;

    @Override
    public boolean support(FileTypeEnum fileType) {
        return fileType == FileTypeEnum.ARCHIVE;
    }

    @Override
    public String getTemplatePath() {
        return "preview/archive";
    }

    @Override
    protected void fillSpecificModel(PreviewContext context, Model model) {
        try (InputStream inputStream = new BufferedInputStream(openStream(context.getStreamUrl()))) {

            List<ArchiveFileInfo> files = ArchiveUtil.parseArchive(inputStream);
            List<ArchiveTreeNode> treeNodes = ArchiveUtil.convertToTree(files);

            model.addAttribute("archiveTree", treeNodes);
            model.addAttribute("archiveFileId", context.getFileId());

        } catch (Exception e) {
            log.error("解析压缩包失败: {}, 错误: {}", context.getFileName(), e.getMessage(), e);
            model.addAttribute("error", "解析失败：" + e.getMessage());
        }
    }

    private InputStream openStream(String streamUrl) throws IOException {
        URI uri = URI.create(streamUrl);
        if (!uri.isAbsolute()) {
            uri = URI.create(previewConfig.getStreamApi()).resolve(streamUrl);
        }
        return uri.toURL().openStream();
    }
}
