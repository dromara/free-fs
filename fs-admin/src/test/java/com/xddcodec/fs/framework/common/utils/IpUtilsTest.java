package com.xddcodec.fs.framework.common.utils;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.junit.jupiter.api.Assertions.assertEquals;

class IpUtilsTest {
    @Test
    void trimsFirstForwardedAddress() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("X-Forwarded-For", " 203.0.113.10 , 192.0.2.1");
        assertEquals("203.0.113.10", IpUtils.getIpAddr(request));
    }

    @Test
    void fallsBackWhenFirstForwardedAddressIsUnknownOrEmpty() {
        for (String forwarded : new String[]{" unknown , 192.0.2.1", "  , 192.0.2.1", " unknown "}) {
            MockHttpServletRequest request = new MockHttpServletRequest();
            request.addHeader("X-Forwarded-For", forwarded);
            request.addHeader("X-Real-IP", "203.0.113.20");
            assertEquals("203.0.113.20", IpUtils.getIpAddr(request));
        }
    }
}
