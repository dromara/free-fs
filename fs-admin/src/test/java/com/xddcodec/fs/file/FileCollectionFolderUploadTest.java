package com.xddcodec.fs.file;

import com.mybatisflex.core.query.QueryWrapper;
import com.xddcodec.fs.file.cache.TransferTaskCacheManager;
import com.xddcodec.fs.file.domain.FileCollection;
import com.xddcodec.fs.file.domain.FileCollectionSubmission;
import com.xddcodec.fs.file.domain.FileInfo;
import com.xddcodec.fs.file.domain.FileTransferTask;
import com.xddcodec.fs.file.domain.dto.CollectionUploadInitCmd;
import com.xddcodec.fs.file.domain.vo.FileCollectionUploadContext;
import com.xddcodec.fs.file.mapper.FileCollectionSubmissionMapper;
import com.xddcodec.fs.file.mapper.FileTransferTaskMapper;
import com.xddcodec.fs.file.service.FileCollectionService;
import com.xddcodec.fs.file.service.FileInfoService;
import com.xddcodec.fs.file.service.FileObjectReferenceService;
import com.xddcodec.fs.file.service.FileTransferTaskService;
import com.xddcodec.fs.file.service.StorageQuotaService;
import com.xddcodec.fs.file.service.impl.FileCollectionUploadServiceImpl;
import com.xddcodec.fs.framework.common.exception.BusinessException;
import com.xddcodec.fs.log.service.SysOperationLogService;
import com.xddcodec.fs.storage.facade.StorageServiceFacade;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.HashMap;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class FileCollectionFolderUploadTest {
    private final FileCollectionService collections = mock(FileCollectionService.class);
    private final FileTransferTaskService tasks = mock(FileTransferTaskService.class);
    private final FileCollectionSubmissionMapper submissions = mock(FileCollectionSubmissionMapper.class);
    private final FileInfoService files = mock(FileInfoService.class);
    private final TransferTaskCacheManager cache = mock(TransferTaskCacheManager.class);
    private final Map<String, FileInfo> directories = new HashMap<>();
    private final FileCollectionUploadServiceImpl service = new FileCollectionUploadServiceImpl(
            collections, tasks, mock(FileTransferTaskMapper.class), submissions, files,
            mock(FileObjectReferenceService.class), cache, mock(StorageServiceFacade.class),
            mock(SysOperationLogService.class), mock(StorageQuotaService.class));

    @BeforeEach
    void setUp() {
        FileCollection collection = new FileCollection();
        collection.setId("collection");
        collection.setWorkspaceId("workspace");
        collection.setUserId("owner");
        collection.setStoragePlatformSettingId("storage");
        collection.setMaxFileSize(100_000L);
        FileCollectionSubmission submission = new FileCollectionSubmission();
        submission.setId("submission");
        submission.setFolderId("submission-root");
        when(collections.authorizeUpload("collection", "submission", "token"))
                .thenReturn(new FileCollectionUploadContext(collection, submission));
        when(submissions.lockForUpload("submission")).thenReturn("submission");
        directories.put("submission-root", directory("submission-root", "target", "提交者"));
        when(files.getById(anyString())).thenAnswer(call -> directories.get(call.getArgument(0)));
        when(files.save(any(FileInfo.class))).thenAnswer(call -> {
            FileInfo directory = call.getArgument(0);
            directories.put(directory.getId(), directory);
            return true;
        });
        when(files.generateUniqueName(eq("workspace"), anyString(), anyString(), eq(true), eq(null), eq("storage")))
                .thenAnswer(call -> call.getArgument(2));
        ReflectionTestUtils.setField(service, "applicationName", "free-fs");
    }

    @Test
    void createsNestedDirectoriesUnderThePrivateSubmissionFolder() {
        service.initUpload("collection", "submission", "token", upload("资料/合同/x.txt"));
        ArgumentCaptor<FileInfo> created = ArgumentCaptor.forClass(FileInfo.class);
        verify(files, times(2)).save(created.capture());
        FileInfo root = created.getAllValues().get(0);
        FileInfo child = created.getAllValues().get(1);
        assertEquals("submission-root", root.getParentId());
        assertEquals("资料", root.getDisplayName());
        assertEquals(root.getId(), child.getParentId());
        assertEquals("合同", child.getDisplayName());
        assertEquals("workspace", child.getWorkspaceId());
        assertEquals("owner", child.getUserId());
        assertEquals("storage", child.getStoragePlatformSettingId());
        ArgumentCaptor<FileTransferTask> task = ArgumentCaptor.forClass(FileTransferTask.class);
        verify(tasks).save(task.capture());
        assertEquals(child.getId(), task.getValue().getParentId());
        assertEquals("x.txt", task.getValue().getFileName());
    }

    @Test
    void reusesDirectoriesAndIgnoresCallerSuppliedParentId() {
        FileInfo existing = directory("existing", "submission-root", "资料");
        when(files.getOne(any(QueryWrapper.class))).thenReturn(existing);
        CollectionUploadInitCmd cmd = upload("资料/x.txt");
        cmd.setParentId("another-submitters-folder");
        service.initUpload("collection", "submission", "token", cmd);
        verify(files, never()).save(any(FileInfo.class));
        ArgumentCaptor<FileTransferTask> task = ArgumentCaptor.forClass(FileTransferTask.class);
        verify(tasks).save(task.capture());
        assertEquals("existing", task.getValue().getParentId());
    }

    @Test
    void individualFilesStillUploadIntoTheSubmissionRoot() {
        service.initUpload("collection", "submission", "token", upload(null));
        ArgumentCaptor<FileTransferTask> task = ArgumentCaptor.forClass(FileTransferTask.class);
        verify(tasks).save(task.capture());
        assertEquals("submission-root", task.getValue().getParentId());
        verify(files, never()).save(any(FileInfo.class));
    }

    @Test
    void acceptsChunkQueriesForNestedFilesButRejectsOtherSubmissions() {
        FileTransferTask task = new FileTransferTask();
        task.setTaskId("task");
        task.setCollectionId("collection");
        task.setCollectionSubmissionId("submission");
        task.setWorkspaceId("workspace");
        task.setUserId("owner");
        task.setStoragePlatformSettingId("storage");
        task.setParentId("nested");
        directories.put("nested", directory("nested", "submission-root", "资料"));
        when(tasks.getOne(any(QueryWrapper.class))).thenReturn(task);
        when(cache.getTransferredChunkList("task")).thenReturn(Map.of(0, "etag"));
        assertEquals(Set.of(0), service.getUploadedChunks("collection", "submission", "token", "task"));
        directories.put("nested", directory("nested", "other-submission-root", "资料"));
        assertThrows(BusinessException.class,
                () -> service.getUploadedChunks("collection", "submission", "token", "task"));
        directories.put("nested", directory("nested", "submission-root", "资料"));
        directories.get("nested").setIsDeleted(true);
        assertThrows(BusinessException.class,
                () -> service.getUploadedChunks("collection", "submission", "token", "task"));
        verify(cache, times(1)).getTransferredChunkList("task");
    }

    @Test
    void rejectsInvalidPathsAndFileLimitsBeforeCreatingDirectories() {
        assertThrows(BusinessException.class,
                () -> service.initUpload("collection", "submission", "token", upload("../x.txt")));
        when(tasks.count(any(QueryWrapper.class))).thenReturn(1000L);
        assertThrows(BusinessException.class,
                () -> service.initUpload("collection", "submission", "token", upload("资料/x.txt")));
        verify(files, never()).save(any(FileInfo.class));
        verify(tasks, never()).save(any(FileTransferTask.class));
    }

    private CollectionUploadInitCmd upload(String path) {
        CollectionUploadInitCmd cmd = new CollectionUploadInitCmd();
        cmd.setFileName("x.txt");
        cmd.setRelativePath(path);
        cmd.setFileSize(1L);
        cmd.setChunkSize(5L * 1024 * 1024);
        cmd.setTotalChunks(1);
        cmd.setMimeType("text/plain");
        return cmd;
    }

    private FileInfo directory(String id, String parent, String name) {
        FileInfo directory = new FileInfo();
        directory.setId(id);
        directory.setParentId(parent);
        directory.setOriginalName(name);
        directory.setDisplayName(name);
        directory.setWorkspaceId("workspace");
        directory.setStoragePlatformSettingId("storage");
        directory.setIsDir(true);
        directory.setIsDeleted(false);
        return directory;
    }
}
