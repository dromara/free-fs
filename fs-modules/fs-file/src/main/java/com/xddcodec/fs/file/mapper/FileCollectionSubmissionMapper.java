package com.xddcodec.fs.file.mapper;

import com.mybatisflex.core.BaseMapper;
import com.xddcodec.fs.file.domain.FileCollectionSubmission;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.time.LocalDateTime;

public interface FileCollectionSubmissionMapper extends BaseMapper<FileCollectionSubmission> {

    /** 同一提交的目录创建和文件数检查串行执行，锁保持到事务结束。 */
    @Select("SELECT id FROM file_collection_submissions WHERE id = #{id} AND status = 'UPLOADING' FOR UPDATE")
    String lockForUpload(@Param("id") String id);

    @Update("UPDATE file_collection_submissions SET file_count = file_count + 1, total_size = total_size + #{fileSize}, updated_at = #{updatedAt} WHERE id = #{id}")
    int incrementFileStats(@Param("id") String id,
                           @Param("fileSize") long fileSize,
                           @Param("updatedAt") LocalDateTime updatedAt);
}
