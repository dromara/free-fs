package com.xddcodec.fs.framework.preview.office;

import com.xddcodec.fs.framework.preview.converter.impl.GotenbergOfficeToPdfConverter;
import com.xddcodec.fs.framework.preview.strategy.impl.OfficePreviewStrategy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 容器化 Gotenberg Office 转 PDF 自动装配。
 * <p>
 * 当 {@code fs.preview.office.enabled=true} 且 {@code fs.preview.office.converter-type=gotenberg} 时激活。
 */
@Slf4j
@Configuration
@RequiredArgsConstructor
@ConditionalOnExpression("${fs.preview.office.enabled:true} and '${fs.preview.office.converter-type:local}'.equalsIgnoreCase('gotenberg')")
public class GotenbergConverterConfiguration {

    private final OfficeToPdfConfig config;

    @Bean
    public GotenbergOfficeToPdfConverter gotenbergOfficeToPdfConverter() {
        log.info("========== Gotenberg Office 预览已启用 ==========");
        log.info("  Gotenberg 地址: {}", config.getGotenbergUrl());
        log.info("  超时时间: {}ms", config.getGotenbergTimeout());
        log.info("================================================");
        return new GotenbergOfficeToPdfConverter(config);
    }

    @Bean
    public OfficePreviewStrategy officePreviewStrategy(GotenbergOfficeToPdfConverter converter) {
        return new OfficePreviewStrategy(converter);
    }
}
