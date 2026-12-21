package com.xddcodec.fs.webdav.service;

/** 对应 HTTP 412 Precondition Failed（MOVE/COPY 目标已存在且 Overwrite:F） */
public class WebDavPreconditionFailed extends RuntimeException {
    public WebDavPreconditionFailed(String message) {
        super(message);
    }
}
