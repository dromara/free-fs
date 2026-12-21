package com.xddcodec.fs.framework.preview.converter.impl;

import com.xddcodec.fs.framework.preview.converter.IConverter;
import com.xddcodec.fs.framework.preview.office.OfficeToPdfConfig;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.UUID;

/**
 * 基于 Gotenberg 容器的 Office 转 PDF 转换器（零宿主 LibreOffice 依赖）。
 * <p>
 * 调用 Gotenberg 标准接口 {@code POST /forms/libreoffice/convert}。
 */
@Slf4j
@RequiredArgsConstructor
public class GotenbergOfficeToPdfConverter implements IConverter {

    private final OfficeToPdfConfig config;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    @Override
    public String getTargetExtension() {
        return "pdf";
    }

    @Override
    public InputStream convert(InputStream sourceStream, String sourceExtension) {
        String baseUrl = config.getGotenbergUrl() != null
                ? config.getGotenbergUrl().replaceAll("/+$", "")
                : "http://localhost:3000";
        String endpoint = baseUrl + "/forms/libreoffice/convert";
        String safeExt = (sourceExtension == null || sourceExtension.isBlank())
                ? "docx"
                : sourceExtension.replaceAll("[^a-zA-Z0-9]", "");
        String filename = "document." + safeExt;
        String boundary = "----FreeFSGotenberg" + UUID.randomUUID().toString().replace("-", "");

        try {
            byte[] fileBytes = sourceStream.readAllBytes();
            byte[] body = buildMultipartBody(boundary, filename, fileBytes);
            long timeoutMs = config.getGotenbergTimeout() != null
                    ? config.getGotenbergTimeout()
                    : 120_000L;

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(Duration.ofMillis(timeoutMs))
                    .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                    .POST(HttpRequest.BodyPublishers.ofByteArray(body))
                    .build();

            HttpResponse<byte[]> response = httpClient.send(
                    request, HttpResponse.BodyHandlers.ofByteArray());

            if (response.statusCode() != 200) {
                String errBody = new String(response.body(), StandardCharsets.UTF_8);
                log.error("Gotenberg Office 转 PDF 失败: status={}, endpoint={}, body={}",
                        response.statusCode(), endpoint, errBody);
                throw new RuntimeException("Gotenberg 转换失败，HTTP 状态码: " + response.statusCode());
            }

            byte[] pdfBytes = response.body();
            log.info("Gotenberg Office 转 PDF 成功: {} -> PDF, size={}KB",
                    safeExt, pdfBytes.length / 1024);
            return new ByteArrayInputStream(pdfBytes);
        } catch (IOException e) {
            log.error("连接 Gotenberg 服务失败: {}", endpoint, e);
            throw new RuntimeException("无法连接 Gotenberg 服务 (" + endpoint + ")，请确认容器已启动", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new RuntimeException("Gotenberg 转换请求被中断", e);
        }
    }

    private byte[] buildMultipartBody(String boundary, String filename, byte[] fileBytes) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream(fileBytes.length + 256);
        String header = "--" + boundary + "\r\n"
                + "Content-Disposition: form-data; name=\"files\"; filename=\"" + filename + "\"\r\n"
                + "Content-Type: application/octet-stream\r\n\r\n";
        out.write(header.getBytes(StandardCharsets.UTF_8));
        out.write(fileBytes);
        out.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        return out.toByteArray();
    }
}
