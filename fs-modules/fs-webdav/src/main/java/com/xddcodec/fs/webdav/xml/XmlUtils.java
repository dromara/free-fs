package com.xddcodec.fs.webdav.xml;

import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;
import org.xml.sax.InputSource;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.parsers.ParserConfigurationException;
import javax.xml.transform.OutputKeys;
import javax.xml.transform.Transformer;
import javax.xml.transform.TransformerException;
import javax.xml.transform.TransformerFactory;
import javax.xml.transform.dom.DOMSource;
import javax.xml.transform.stream.StreamResult;
import java.io.IOException;
import java.io.InputStream;
import java.io.StringReader;
import java.io.StringWriter;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * 最小化的 XML 工具，避免引入 jackson-dataformat-xml。
 */
public final class XmlUtils {

    public static final String DAV_NS = "DAV:";

    private XmlUtils() {
    }

    public static DocumentBuilder safeBuilder() {
        try {
            DocumentBuilderFactory f = DocumentBuilderFactory.newInstance();
            f.setNamespaceAware(true);
            f.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            f.setFeature("http://xml.org/sax/features/external-general-entities", false);
            f.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            f.setExpandEntityReferences(false);
            return f.newDocumentBuilder();
        } catch (ParserConfigurationException e) {
            throw new IllegalStateException(e);
        }
    }

    public static Document parse(InputStream in) throws IOException {
        try {
            return safeBuilder().parse(new InputSource(in));
        } catch (Exception e) {
            throw new IOException("invalid XML: " + e.getMessage(), e);
        }
    }

    public static Document parseOrEmpty(InputStream in) throws IOException {
        if (in == null) return null;
        byte[] bytes = in.readAllBytes();
        if (bytes.length == 0) return null;
        try {
            return safeBuilder().parse(new InputSource(new StringReader(new String(bytes, StandardCharsets.UTF_8))));
        } catch (Exception e) {
            throw new IOException("invalid XML: " + e.getMessage(), e);
        }
    }

    public static Document newDocument() {
        return safeBuilder().newDocument();
    }

    public static void write(Document doc, Writer out) throws IOException {
        try {
            TransformerFactory tf = TransformerFactory.newInstance();
            tf.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
            tf.setAttribute(XMLConstants.ACCESS_EXTERNAL_STYLESHEET, "");
            Transformer t = tf.newTransformer();
            t.setOutputProperty(OutputKeys.OMIT_XML_DECLARATION, "no");
            t.setOutputProperty(OutputKeys.ENCODING, "UTF-8");
            t.setOutputProperty(OutputKeys.INDENT, "no");
            t.transform(new DOMSource(doc), new StreamResult(out));
        } catch (TransformerException e) {
            throw new IOException(e);
        }
    }

    public static String toString(Document doc) throws IOException {
        StringWriter sw = new StringWriter();
        write(doc, sw);
        return sw.toString();
    }

    /** 找到 document 第一个属于 DAV: 命名空间且本地名等于 localName 的元素 */
    public static Element findDavChild(Node parent, String localName) {
        if (parent == null) return null;
        NodeList nl = parent.getChildNodes();
        for (int i = 0; i < nl.getLength(); i++) {
            Node n = nl.item(i);
            if (n.getNodeType() == Node.ELEMENT_NODE
                    && DAV_NS.equals(n.getNamespaceURI())
                    && localName.equals(n.getLocalName())) {
                return (Element) n;
            }
        }
        return null;
    }

    /** 在 DAV: 命名空间下列出所有子元素 */
    public static List<Element> davChildren(Node parent) {
        List<Element> list = new ArrayList<>();
        if (parent == null) return list;
        NodeList nl = parent.getChildNodes();
        for (int i = 0; i < nl.getLength(); i++) {
            Node n = nl.item(i);
            if (n.getNodeType() == Node.ELEMENT_NODE && DAV_NS.equals(n.getNamespaceURI())) {
                list.add((Element) n);
            }
        }
        return list;
    }

    /** 列出 document 中所有 element（不限命名空间），主要用于 prop 节点中的请求属性枚举 */
    public static List<Element> elementChildren(Node parent) {
        List<Element> list = new ArrayList<>();
        if (parent == null) return list;
        NodeList nl = parent.getChildNodes();
        for (int i = 0; i < nl.getLength(); i++) {
            Node n = nl.item(i);
            if (n.getNodeType() == Node.ELEMENT_NODE) {
                list.add((Element) n);
            }
        }
        return list;
    }
}
