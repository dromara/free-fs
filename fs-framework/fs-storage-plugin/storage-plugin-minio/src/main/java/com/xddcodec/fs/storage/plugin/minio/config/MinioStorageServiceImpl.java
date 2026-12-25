package com.xddcodec.fs.storage.plugin.minio.config;

import com.xddcodec.fs.storage.plugin.minio.config.config.MinioConfig;
import com.xddcodec.fs.storage.plugin.core.annotation.StoragePlugin;
import com.xddcodec.fs.storage.plugin.core.config.StorageConfig;
import com.xddcodec.fs.storage.plugin.core.s3.AbstractS3CompatibleStorageService;

/**
 * MinIO 存储插件实现
 * 基于 S3 兼容协议的高性能对象存储服务
 *
 * @Author: xddcode
 * @Date: 2026/01/12 22:06
 */
@StoragePlugin(
        identifier = "MinIO",
        name = "MinIO对象存储",
        description = "MinIO 是一款高性能、与 Amazon S3 API 兼容的开源分布式对象存储系统，支持私有化部署，适用于企业文件存储、数据湖及云原生应用。",
        icon = "icon-minio",
        link = "https://min.io/docs/minio/linux/index.html",
        schemaResource = "classpath:schema/minio-schema.json"
)
public class MinioStorageServiceImpl extends AbstractS3CompatibleStorageService<MinioConfig> {

    public MinioStorageServiceImpl() {
        super();
    }

    public MinioStorageServiceImpl(StorageConfig config) {
        super(config);
    }

    @Override
    protected Class<MinioConfig> getS3ConfigClass() {
        return MinioConfig.class;
    }
}
