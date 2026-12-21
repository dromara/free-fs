package com.xddcodec.fs.webdav.service;

/** 对应 HTTP 409 Conflict */
public class WebDavConflict extends RuntimeException {
    public WebDavConflict(String message) {
        super(message);
    }
}
