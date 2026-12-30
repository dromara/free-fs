package com.xddcodec.fs.file.service;

import cn.dev33.satoken.stp.StpUtil;
import cn.hutool.crypto.digest.DigestUtil;
import com.xddcodec.fs.file.cache.TransferTaskCacheManager;
import com.xddcodec.fs.file.domain.FileInfo;
import com.xddcodec.fs.file.domain.FileTransferTask;
import com.xddcodec.fs.file.domain.dto.CheckUploadCmd;
import com.xddcodec.fs.file.domain.dto.InitUploadCmd;
import com.xddcodec.fs.file.domain.dto.UploadChunkCmd;
import com.xddcodec.fs.file.domain.vo.CheckUploadResultVO;
import com.xddcodec.fs.file.domain.vo.FileDownloadVO;
import com.xddcodec.fs.file.enums.TransferTaskStatus;
import com.xddcodec.fs.file.enums.TransferTaskType;
import com.xddcodec.fs.file.handler.DownloadTaskExceptionHandler;
import com.xddcodec.fs.file.handler.UploadTaskExceptionHandler;
import com.xddcodec.fs.file.mapper.FileTransferTaskMapper;
import com.xddcodec.fs.file.service.impl.FileTransferTaskServiceImpl;
import com.xddcodec.fs.framework.common.context.WorkspaceContext;
import com.xddcodec.fs.framework.common.exception.BusinessException;
import com.xddcodec.fs.log.service.SysOperationLogService;
import com.xddcodec.fs.storage.facade.StorageServiceFacade;
import com.xddcodec.fs.storage.plugin.core.IStorageOperationService;
import com.xddcodec.fs.storage.plugin.core.config.StorageConfig;
import com.xddcodec.fs.storage.plugin.core.context.StoragePlatformContext;
import com.xddcodec.fs.storage.plugin.core.context.StoragePlatformContextHolder;
import com.xddcodec.fs.storage.plugin.local.LocalStorageOperationService;
import com.xddcodec.fs.system.service.SysUserService;
import com.xddcodec.fs.system.service.SysUserTransferSettingService;
import io.github.linpeilie.Converter;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.MockedStatic;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.task.TaskExecutor;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FileTransferTaskUploadDownloadTests {

    @Mock
    private Converter converter;
    @Mock
    private FileInfoService fileInfoService;
    @Mock
    private FileObjectReferenceService objectReferenceService;
    @Mock
    private TransferSseService transferSseService;
    @Mock
    private TransferTaskCacheManager cacheManager;
    @Mock
    private UploadTaskExceptionHandler exceptionHandler;
    @Mock
    private DownloadTaskExceptionHandler downloadExceptionHandler;
    @Mock
    private TaskExecutor chunkUploadExecutor;
    @Mock
    private TaskExecutor fileMergeExecutor;
    @Mock
    private StorageServiceFacade storageServiceFacade;
    @Mock
    private SysUserService sysUserService;
    @Mock
    private SysUserTransferSettingService userTransferSettingService;
    @Mock
    private SysOperationLogService operationLogService;
    @Mock
    private StorageQuotaService storageQuotaService;
    @Mock
    private FileTransferTaskMapper fileTransferTaskMapper;
    @Mock
    private IStorageOperationService storageService;

    private FileTransferTaskServiceImpl service;
    private MockedStatic<StpUtil> stpUtilMock;

    @BeforeEach
    void setUp() {
        service = new FileTransferTaskServiceImpl(
                converter,
                fileInfoService,
                objectReferenceService,
                transferSseService,
                cacheManager,
                exceptionHandler,
                downloadExceptionHandler,
                chunkUploadExecutor,
                fileMergeExecutor,
                storageServiceFacade,
                sysUserService,
                userTransferSettingService,
                operationLogService,
                storageQuotaService
        );
        ReflectionTestUtils.setField(service, "mapper", fileTransferTaskMapper);
        ReflectionTestUtils.setField(service, "applicationName", "free-fs");

        WorkspaceContext.setWorkspaceId("ws-1");
        StoragePlatformContextHolder.setContext(StoragePlatformContext.builder()
                .configId("storage-1")
                .build());
        stpUtilMock = mockStatic(StpUtil.class);
        stpUtilMock.when(StpUtil::getLoginIdAsString).thenReturn("user-1");
    }

    @AfterEach
    void tearDown() {
        if (stpUtilMock != null) {
            stpUtilMock.close();
        }
        WorkspaceContext.clear();
        StoragePlatformContextHolder.clear();
    }

    @Test
    void initUploadShouldRejectChunkSizeBelow5MB() {
        InitUploadCmd cmd = new InitUploadCmd();
        cmd.setFileName("demo.bin");
        cmd.setFileSize(10L * 1024 * 1024);
        cmd.setChunkSize(2L * 1024 * 1024);
        cmd.setTotalChunks(5);
        cmd.setMimeType("application/octet-stream");

        BusinessException ex = assertThrows(BusinessException.class, () -> service.initUpload(cmd));
        assertTrue(ex.getMessage().contains("5MB"));
    }

    @Test
    void checkUploadShouldBeIdempotentWhenAlreadyUploadingAndNotMarkFailedOnStatusMismatch() {
        FileTransferTask uploadingTask = buildUploadTask("task-1", TransferTaskStatus.uploading);
        uploadingTask.setUploadId("up-123");
        when(cacheManager.getTaskFromCache("task-1")).thenReturn(uploadingTask);

        CheckUploadCmd cmd = new CheckUploadCmd();
        cmd.setTaskId("task-1");
        cmd.setFileMd5("abc");
        cmd.setFileName("demo.bin");

        CheckUploadResultVO res = service.checkUpload(cmd);
        assertFalse(res.getIsQuickUpload());
        assertEquals("up-123", res.getUploadId());
        verify(exceptionHandler, never()).handleTaskFailed(anyString(), anyString(), any());

        FileTransferTask pausedTask = buildUploadTask("task-2", TransferTaskStatus.paused);
        when(cacheManager.getTaskFromCache("task-2")).thenReturn(pausedTask);
        cmd.setTaskId("task-2");

        assertThrows(BusinessException.class, () -> service.checkUpload(cmd));
        verify(exceptionHandler, never()).handleTaskFailed(eq("task-2"), anyString(), any());
    }

    @Test
    void uploadChunkShouldReturn409WhenPausedAndValidateSizeAndIndex() {
        FileTransferTask pausedTask = buildUploadTask("task-paused", TransferTaskStatus.paused);
        when(cacheManager.getTaskFromCache("task-paused")).thenReturn(pausedTask);

        UploadChunkCmd cmd = new UploadChunkCmd();
        cmd.setTaskId("task-paused");
        cmd.setChunkIndex(0);
        cmd.setChunkMd5(DigestUtil.md5Hex("hello".getBytes(StandardCharsets.UTF_8)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.uploadChunk("hello".getBytes(StandardCharsets.UTF_8), cmd));
        assertEquals(409, ex.getCode());
        assertEquals("TASK_PAUSED", ex.getMessage());

        FileTransferTask uploadingTask = buildUploadTask("task-size", TransferTaskStatus.uploading);
        uploadingTask.setFileSize(5L * 1024 * 1024 + 100);
        uploadingTask.setChunkSize(5L * 1024 * 1024);
        uploadingTask.setTotalChunks(2);
        when(cacheManager.getTaskFromCache("task-size")).thenReturn(uploadingTask);

        UploadChunkCmd badSizeCmd = new UploadChunkCmd();
        badSizeCmd.setTaskId("task-size");
        badSizeCmd.setChunkIndex(1);
        byte[] wrongBytes = new byte[50];
        badSizeCmd.setChunkMd5(DigestUtil.md5Hex(wrongBytes));

        BusinessException sizeEx = assertThrows(BusinessException.class,
                () -> service.uploadChunk(wrongBytes, badSizeCmd));
        assertTrue(sizeEx.getMessage().contains("大小异常"));
    }

    @Test
    void retryTransferShouldAbortOldMultipartAndResetTaskToInitialized() {
        FileTransferTask failedTask = buildUploadTask("task-retry", TransferTaskStatus.failed);
        failedTask.setId(100L);
        failedTask.setUploadId("old-upload-id");
        failedTask.setObjectKey("free-fs/user-1/old.bin");
        failedTask.setErrorMsg("network error");

        when(cacheManager.getTaskFromCache("task-retry")).thenReturn(failedTask);
        when(storageServiceFacade.getStorageService("storage-1")).thenReturn(storageService);

        service.retryTransfer("task-retry");

        verify(storageService).abortMultipartUpload("free-fs/user-1/old.bin", "old-upload-id");
        verify(cacheManager).resetTaskForRetry("task-retry");
        assertEquals(TransferTaskStatus.initialized, failedTask.getStatus());
        assertEquals(0, failedTask.getUploadedChunks());
    }

    @Test
    void downloadFileShouldRejectDeletedFilesAndSupportRange() {
        FileInfo deleted = new FileInfo();
        deleted.setId("f-del");
        deleted.setWorkspaceId("ws-1");
        deleted.setIsDeleted(true);
        when(fileInfoService.getById("f-del")).thenReturn(deleted);

        assertThrows(BusinessException.class, () -> service.downloadFile("f-del"));

        FileInfo active = new FileInfo();
        active.setId("f-ok");
        active.setWorkspaceId("ws-1");
        active.setIsDeleted(false);
        active.setIsDir(false);
        active.setDisplayName("hello world.txt");
        active.setSize(1000L);
        active.setObjectKey("obj-1");
        active.setStoragePlatformSettingId("storage-1");

        when(fileInfoService.getById("f-ok")).thenReturn(active);
        when(storageServiceFacade.getStorageService("storage-1")).thenReturn(storageService);
        when(storageService.isFileExist("obj-1")).thenReturn(true);
        when(storageService.downloadFileRange("obj-1", 100L, 199L))
                .thenReturn(new ByteArrayInputStream(new byte[100]));

        FileDownloadVO rangeVO = service.downloadFileRange("f-ok", 100L, 199L);
        assertEquals(100L, rangeVO.getRangeStart());
        assertEquals(199L, rangeVO.getRangeEnd());
        assertEquals(100L, rangeVO.getContentLength());
        assertTrue(rangeVO.isRangeSupported());
    }

    @Test
    void localStorageMultipartMergeShouldBeAtomicAndCleanTempFiles(@TempDir Path tempDir) throws Exception {
        StorageConfig config = StorageConfig.builder()
                .platformIdentifier("Local")
                .properties(Map.of(
                        "basePath", tempDir.toString(),
                        "baseUrl", "http://localhost"
                ))
                .build();
        LocalStorageOperationService local = new LocalStorageOperationService(config);

        String objectKey = "u1/test-merge.txt";
        String uploadId = local.initiateMultipartUpload(objectKey, "text/plain");
        byte[] part0 = "hello ".getBytes(StandardCharsets.UTF_8);
        byte[] part1 = "world!".getBytes(StandardCharsets.UTF_8);
        String etag0 = local.uploadPart(objectKey, uploadId, 0, part0.length, new ByteArrayInputStream(part0));
        String etag1 = local.uploadPart(objectKey, uploadId, 1, part1.length, new ByteArrayInputStream(part1));

        List<Map<String, Object>> parts = new ArrayList<>();
        Map<String, Object> m0 = new HashMap<>();
        m0.put("partNumber", 0);
        m0.put("eTag", etag0);
        Map<String, Object> m1 = new HashMap<>();
        m1.put("partNumber", 1);
        m1.put("eTag", etag1);
        parts.add(m0);
        parts.add(m1);

        local.completeMultipartUpload(objectKey, uploadId, parts);

        Path target = tempDir.resolve(objectKey);
        assertTrue(Files.exists(target));
        assertEquals("hello world!", Files.readString(target, StandardCharsets.UTF_8));
        assertFalse(Files.exists(tempDir.resolve("u1/test-merge.txt.merging." + uploadId)));
        assertFalse(Files.exists(tempDir.resolve("temp").resolve(uploadId)));
    }

    private FileTransferTask buildUploadTask(String taskId, TransferTaskStatus status) {
        FileTransferTask task = new FileTransferTask();
        task.setTaskId(taskId);
        task.setUserId("user-1");
        task.setWorkspaceId("ws-1");
        task.setStoragePlatformSettingId("storage-1");
        task.setTaskType(TransferTaskType.upload);
        task.setStatus(status);
        task.setFileName("demo.bin");
        task.setFileSize(5L * 1024 * 1024);
        task.setChunkSize(5L * 1024 * 1024);
        task.setTotalChunks(1);
        task.setUploadedChunks(0);
        return task;
    }
}
