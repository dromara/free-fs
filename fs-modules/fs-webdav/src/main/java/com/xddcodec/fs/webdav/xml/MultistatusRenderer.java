package com.xddcodec.fs.webdav.xml;

import com.xddcodec.fs.file.domain.FileInfo;
import com.xddcodec.fs.system.domain.SysWorkspace;
import com.xddcodec.fs.webdav.lock.WebDavLock;
import com.xddcodec.fs.webdav.util.WebDavUtils;
import org.w3c.dom.Document;
import org.w3c.dom.Element;

import java.util.List;

/**
 * 构造 PROPFIND 的 207 Multi-Status 响应。
 */
public final class MultistatusRenderer {

    public static final String DAV = "DAV:";

    private final Document doc;
    private final Element multistatus;
    private final String contextPath;

    public MultistatusRenderer(String contextPath) {
        this.doc = XmlUtils.newDocument();
        this.multistatus = doc.createElementNS(DAV, "D:multistatus");
        this.multistatus.setAttribute("xmlns:D", DAV);
        doc.appendChild(multistatus);
        this.contextPath = contextPath == null ? "" : contextPath;
    }

    public Document document() {
        return doc;
    }

    /** 添加一个 /dav/ 虚拟根目录的响应行 */
    public void appendDavRoot(List<String> propNames, List<SysWorkspace> childWorkspaces) {
        Element response = append(contextPath + WebDavUtils.DAV_PREFIX + "/", true);
        appendPropstatForRoot(response, propNames);
    }

    /** 添加一个 workspace 根的响应行 */
    public void appendWorkspaceRoot(SysWorkspace ws, List<String> propNames, WebDavLock lock) {
        String href = contextPath + WebDavUtils.DAV_PREFIX + "/" + WebDavUtils.urlEncodeSegment(ws.getSlug()) + "/";
        Element response = appendRaw(href);
        appendPropstatForWorkspace(response, ws, propNames, lock);
    }

    /** 添加一个 FileInfo 的响应行 */
    public void appendFileInfo(String relativePath, FileInfo fi, List<String> propNames, WebDavLock lock) {
        String href = WebDavUtils.buildHref(contextPath, relativePath, Boolean.TRUE.equals(fi.getIsDir()));
        Element response = appendRaw(href);
        appendPropstatForFileInfo(response, fi, propNames, lock);
    }

    private Element append(String href, boolean trailing) {
        String h = href;
        if (trailing && !h.endsWith("/")) h = h + "/";
        return appendRaw(h);
    }

    private Element appendRaw(String href) {
        Element response = doc.createElementNS(DAV, "D:response");
        Element hrefEl = doc.createElementNS(DAV, "D:href");
        hrefEl.setTextContent(href);
        response.appendChild(hrefEl);
        multistatus.appendChild(response);
        return response;
    }

    private void appendPropstatForRoot(Element response, List<String> propNames) {
        Element prop = doc.createElementNS(DAV, "D:prop");
        addProp(prop, "resourcetype", el -> el.appendChild(doc.createElementNS(DAV, "D:collection")));
        addSimple(prop, "displayname", "/");
        addSimple(prop, "getlastmodified", WebDavUtils.httpDate(null));
        addSimple(prop, "creationdate", WebDavUtils.isoDate(null));
        wrapPropstat(response, prop, "HTTP/1.1 200 OK");
    }

    private void appendPropstatForWorkspace(Element response, SysWorkspace ws,
                                            List<String> propNames, WebDavLock lock) {
        Element prop = doc.createElementNS(DAV, "D:prop");
        addProp(prop, "resourcetype", el -> el.appendChild(doc.createElementNS(DAV, "D:collection")));
        addSimple(prop, "displayname", ws.getSlug());
        addSimple(prop, "getlastmodified", WebDavUtils.httpDate(null));
        addSimple(prop, "creationdate", WebDavUtils.isoDate(null));
        addSupportedLock(prop);
        addLockDiscovery(prop, lock);
        wrapPropstat(response, prop, "HTTP/1.1 200 OK");
    }

    private void appendPropstatForFileInfo(Element response, FileInfo fi,
                                           List<String> propNames, WebDavLock lock) {
        boolean isDir = Boolean.TRUE.equals(fi.getIsDir());
        Element prop = doc.createElementNS(DAV, "D:prop");
        addProp(prop, "resourcetype", el -> {
            if (isDir) el.appendChild(doc.createElementNS(DAV, "D:collection"));
        });
        addSimple(prop, "displayname", fi.getDisplayName() == null ? "" : fi.getDisplayName());
        if (!isDir) {
            long size = fi.getSize() == null ? 0L : fi.getSize();
            addSimple(prop, "getcontentlength", String.valueOf(size));
            String mime = fi.getMimeType() != null ? fi.getMimeType() : "application/octet-stream";
            addSimple(prop, "getcontenttype", mime);
            String etag = "\"" + fi.getId() + "-" + (fi.getUpdateTime() == null ? "0" : fi.getUpdateTime().hashCode()) + "\"";
            addSimple(prop, "getetag", etag);
        }
        addSimple(prop, "getlastmodified", WebDavUtils.httpDate(fi.getUpdateTime()));
        addSimple(prop, "creationdate", WebDavUtils.isoDate(fi.getUploadTime()));
        addSupportedLock(prop);
        addLockDiscovery(prop, lock);
        wrapPropstat(response, prop, "HTTP/1.1 200 OK");
    }

    private void wrapPropstat(Element response, Element prop, String status) {
        Element propstat = doc.createElementNS(DAV, "D:propstat");
        propstat.appendChild(prop);
        Element st = doc.createElementNS(DAV, "D:status");
        st.setTextContent(status);
        propstat.appendChild(st);
        response.appendChild(propstat);
    }

    private void addSimple(Element parent, String local, String text) {
        Element el = doc.createElementNS(DAV, "D:" + local);
        if (text != null) el.setTextContent(text);
        parent.appendChild(el);
    }

    private void addProp(Element parent, String local, java.util.function.Consumer<Element> filler) {
        Element el = doc.createElementNS(DAV, "D:" + local);
        filler.accept(el);
        parent.appendChild(el);
    }

    private void addSupportedLock(Element parent) {
        Element supported = doc.createElementNS(DAV, "D:supportedlock");
        Element entry = doc.createElementNS(DAV, "D:lockentry");
        Element scope = doc.createElementNS(DAV, "D:lockscope");
        scope.appendChild(doc.createElementNS(DAV, "D:exclusive"));
        Element type = doc.createElementNS(DAV, "D:locktype");
        type.appendChild(doc.createElementNS(DAV, "D:write"));
        entry.appendChild(scope);
        entry.appendChild(type);
        supported.appendChild(entry);
        parent.appendChild(supported);
    }

    private void addLockDiscovery(Element parent, WebDavLock lock) {
        Element ld = doc.createElementNS(DAV, "D:lockdiscovery");
        if (lock != null) {
            appendActiveLock(ld, lock);
        }
        parent.appendChild(ld);
    }

    private void appendActiveLock(Element parent, WebDavLock lock) {
        Element active = doc.createElementNS(DAV, "D:activelock");
        Element scope = doc.createElementNS(DAV, "D:lockscope");
        scope.appendChild(doc.createElementNS(DAV, "D:exclusive"));
        active.appendChild(scope);
        Element type = doc.createElementNS(DAV, "D:locktype");
        type.appendChild(doc.createElementNS(DAV, "D:write"));
        active.appendChild(type);
        Element depth = doc.createElementNS(DAV, "D:depth");
        depth.setTextContent(lock.isInfinite() ? "infinity" : "0");
        active.appendChild(depth);
        if (lock.owner() != null && !lock.owner().isEmpty()) {
            Element owner = doc.createElementNS(DAV, "D:owner");
            owner.setTextContent(lock.owner());
            active.appendChild(owner);
        }
        Element timeout = doc.createElementNS(DAV, "D:timeout");
        timeout.setTextContent("Second-" + lock.timeoutSec());
        active.appendChild(timeout);
        Element tokenWrap = doc.createElementNS(DAV, "D:locktoken");
        Element href = doc.createElementNS(DAV, "D:href");
        href.setTextContent(lock.token());
        tokenWrap.appendChild(href);
        active.appendChild(tokenWrap);
        parent.appendChild(active);
    }

    public static Document lockResponse(WebDavLock lock) {
        Document d = XmlUtils.newDocument();
        Element prop = d.createElementNS(DAV, "D:prop");
        prop.setAttribute("xmlns:D", DAV);
        Element ld = d.createElementNS(DAV, "D:lockdiscovery");
        Element active = d.createElementNS(DAV, "D:activelock");

        Element scope = d.createElementNS(DAV, "D:lockscope");
        scope.appendChild(d.createElementNS(DAV, "D:exclusive"));
        active.appendChild(scope);

        Element type = d.createElementNS(DAV, "D:locktype");
        type.appendChild(d.createElementNS(DAV, "D:write"));
        active.appendChild(type);

        Element depth = d.createElementNS(DAV, "D:depth");
        depth.setTextContent(lock.isInfinite() ? "infinity" : "0");
        active.appendChild(depth);

        if (lock.owner() != null && !lock.owner().isEmpty()) {
            Element owner = d.createElementNS(DAV, "D:owner");
            owner.setTextContent(lock.owner());
            active.appendChild(owner);
        }

        Element timeout = d.createElementNS(DAV, "D:timeout");
        timeout.setTextContent("Second-" + lock.timeoutSec());
        active.appendChild(timeout);

        Element tokenWrap = d.createElementNS(DAV, "D:locktoken");
        Element href = d.createElementNS(DAV, "D:href");
        href.setTextContent(lock.token());
        tokenWrap.appendChild(href);
        active.appendChild(tokenWrap);

        ld.appendChild(active);
        prop.appendChild(ld);
        d.appendChild(prop);
        return d;
    }
}
