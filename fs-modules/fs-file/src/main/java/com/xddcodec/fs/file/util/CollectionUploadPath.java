package com.xddcodec.fs.file.util;

import com.xddcodec.fs.framework.common.exception.BusinessException;

import java.util.Arrays;
import java.util.List;

public final class CollectionUploadPath {
    public static final int MAX_DIRECTORY_DEPTH = 20;

    private CollectionUploadPath() {
    }

    public static List<String> directories(String relativePath, String fileName) {
        if (relativePath == null || relativePath.isEmpty()) {
            return List.of();
        }
        String[] segments = relativePath.split("/", -1);
        if (relativePath.length() > 1024 || segments.length > MAX_DIRECTORY_DEPTH + 1) {
            throw new BusinessException(400, "文件相对路径过长或目录层级超过20层");
        }
        for (int index = 0; index < segments.length; index++) {
            String segment = segments[index];
            if (segment.isBlank() || segment.equals(".") || segment.equals("..")
                    || (index < segments.length - 1 && segment.length() > 128)
                    || segment.indexOf('\\') >= 0 || segment.indexOf(':') >= 0
                    || segment.chars().anyMatch(Character::isISOControl)) {
                throw new BusinessException(400, "文件相对路径不合法");
            }
        }
        if (!segments[segments.length - 1].equals(fileName)) {
            throw new BusinessException(400, "文件相对路径与文件名不一致");
        }
        return Arrays.asList(segments).subList(0, segments.length - 1);
    }
}
