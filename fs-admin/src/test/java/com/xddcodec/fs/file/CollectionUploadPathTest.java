package com.xddcodec.fs.file;

import com.xddcodec.fs.file.util.CollectionUploadPath;
import com.xddcodec.fs.framework.common.exception.BusinessException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class CollectionUploadPathTest {
    @Test
    void preservesNestedDirectoryNamesAndSupportsIndividualFiles() {
        assertEquals(List.of("项目资料", "合同"),
                CollectionUploadPath.directories("项目资料/合同/说明.txt", "说明.txt"));
        assertEquals(List.of(), CollectionUploadPath.directories(null, "说明.txt"));
        assertEquals(List.of(), CollectionUploadPath.directories("说明.txt", "说明.txt"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"../x.txt", "/x.txt", "a//x.txt", "a/./x.txt", "a/../x.txt",
            "C:/x.txt", "a\\b/x.txt", "a/\n\n/x.txt", "a/x.txt/", "a/other.txt"})
    void rejectsTraversalAbsolutePathsAndMismatchedFileNames(String path) {
        assertThrows(BusinessException.class, () -> CollectionUploadPath.directories(path, "x.txt"));
    }

    @Test
    void boundsDirectoryDepthAndNames() {
        assertEquals(20, CollectionUploadPath.directories("a/".repeat(20) + "x.txt", "x.txt").size());
        assertThrows(BusinessException.class,
                () -> CollectionUploadPath.directories("a/".repeat(21) + "x.txt", "x.txt"));
        assertThrows(BusinessException.class,
                () -> CollectionUploadPath.directories("a".repeat(129) + "/x.txt", "x.txt"));
    }
}
