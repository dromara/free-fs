package com.xddcodec.fs.file.preview;

import com.xddcodec.fs.file.domain.FileInfo;
import com.xddcodec.fs.file.service.FileInfoService;
import com.xddcodec.fs.framework.common.context.WorkspaceContext;
import com.xddcodec.fs.framework.common.enums.FileTypeEnum;
import com.xddcodec.fs.framework.preview.config.FilePreviewConfig;
import com.xddcodec.fs.framework.preview.factory.PreviewStrategyManager;
import com.xddcodec.fs.framework.preview.strategy.impl.archive.ArchivePreviewStrategy;
import com.xddcodec.fs.framework.preview.strategy.impl.archive.ArchiveTreeNode;
import com.xddcodec.fs.framework.redis.repository.RedisRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.ui.ExtendedModelMap;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ArchivePreviewTests {

    @Mock
    private FileInfoService fileInfoService;

    @Mock
    private PreviewStrategyManager strategyManager;

    @Mock
    private FilePreviewConfig previewConfig;

    @Mock
    private RedisRepository redisRepository;

    @BeforeEach
    void setUp() {
        WorkspaceContext.setWorkspaceId("workspace-1");
        when(strategyManager.getStrategy(FileTypeEnum.ARCHIVE))
                .thenReturn(new ArchivePreviewStrategy());
    }

    @AfterEach
    void tearDown() {
        WorkspaceContext.clear();
    }

    @Test
    void shouldReadArchiveFromStorageWithRelativeBrowserStreamUrl() throws Exception {
        byte[] archiveBytes = zip("说明.txt", "预览内容".getBytes(StandardCharsets.UTF_8));
        ByteArrayInputStream inputStream = mockArchive(archiveBytes);
        PreviewService previewService = new PreviewService(fileInfoService, strategyManager, previewConfig);
        ExtendedModelMap model = new ExtendedModelMap();

        String template = previewService.preview("archive-1", model);

        assertEquals("preview/archive", template);
        assertEquals("/api/file/stream/preview/archive-1", model.get("streamUrl"));
        assertEquals("archive-1", model.get("archiveFileId"));
        assertArchiveTree(model);
        verify(inputStream).close();
    }

    @Test
    void shouldReadInnerArchiveWithoutAnUnauthenticatedHttpRequest() throws Exception {
        byte[] innerArchive = zip("说明.txt", "预览内容".getBytes(StandardCharsets.UTF_8));
        ByteArrayInputStream inputStream = mockArchive(zip("nested.zip", innerArchive));
        ArchiveFilePreviewService previewService = new ArchiveFilePreviewService(
                fileInfoService, strategyManager, previewConfig, redisRepository);
        ExtendedModelMap model = new ExtendedModelMap();

        String template = previewService.previewInnerFile("archive-1", "nested.zip", model);

        assertEquals("preview/archive", template);
        assertArchiveTree(model);
        verify(inputStream).close();
    }

    private ByteArrayInputStream mockArchive(byte[] archiveBytes) {
        FileInfo fileInfo = new FileInfo();
        fileInfo.setId("archive-1");
        fileInfo.setDisplayName("资料.zip");
        fileInfo.setSuffix("zip");
        fileInfo.setSize((long) archiveBytes.length);
        when(fileInfoService.getById("archive-1")).thenReturn(fileInfo);
        ByteArrayInputStream inputStream = spy(new ByteArrayInputStream(archiveBytes));
        when(fileInfoService.downloadFile("archive-1")).thenReturn(inputStream);
        return inputStream;
    }

    private void assertArchiveTree(ExtendedModelMap model) {
        assertEquals("workspace-1", model.get("workspaceId"));
        List<?> tree = (List<?>) model.get("archiveTree");
        assertEquals(1, tree.size());
        ArchiveTreeNode node = (ArchiveTreeNode) tree.getFirst();
        assertEquals("说明.txt", node.getFullPath());
    }

    private byte[] zip(String entryName, byte[] content) throws IOException {
        ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
        try (ZipOutputStream zipOutputStream = new ZipOutputStream(outputStream, StandardCharsets.UTF_8)) {
            zipOutputStream.putNextEntry(new ZipEntry(entryName));
            zipOutputStream.write(content);
            zipOutputStream.closeEntry();
        }
        return outputStream.toByteArray();
    }
}
