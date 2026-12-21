# ---- Stage 1: Maven Build ----
FROM maven:3.9-eclipse-temurin-21 AS builder

WORKDIR /build

COPY pom.xml ./
COPY fs-dependencies/pom.xml fs-dependencies/pom.xml
COPY fs-admin/pom.xml fs-admin/pom.xml
COPY fs-framework/ fs-framework/
COPY fs-modules/ fs-modules/
COPY fs-admin/ fs-admin/

RUN mvn -B -DskipTests clean package -pl fs-admin -am

# ---- Stage 2: Runtime ----
FROM ubuntu:24.04

ARG APT_MIRROR=mirrors.aliyun.com
RUN sed -i "s@//.*archive.ubuntu.com@//${APT_MIRROR}@g" /etc/apt/sources.list.d/ubuntu.sources && \
    sed -i "s@//security.ubuntu.com@//${APT_MIRROR}@g" /etc/apt/sources.list.d/ubuntu.sources && \
    apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        openjdk-21-jre-headless \
        tzdata \
        locales \
        xfonts-utils \
        fontconfig \
        libreoffice-nogui \
        fonts-wqy-microhei \
        fonts-wqy-zenhei \
        xfonts-wqy \
        curl && \
    ln -sf /usr/share/zoneinfo/Asia/Shanghai /etc/localtime && \
    echo "Asia/Shanghai" > /etc/timezone && \
    locale-gen zh_CN.UTF-8 && \
    apt-get autoremove -y && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

ENV LANG=zh_CN.UTF-8 \
    LC_ALL=zh_CN.UTF-8 \
    JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 \
    JAVA_OPTS="-Xms512m -Xmx1024m"

WORKDIR /app
VOLUME /tmp

# 可选自定义中文字体（存在时自动刷新字体缓存）
COPY docker/fonts/ /usr/share/fonts/chinese/
RUN if [ -d "/usr/share/fonts/chinese" ] && [ "$(ls -A /usr/share/fonts/chinese 2>/dev/null)" ]; then \
        cd /usr/share/fonts/chinese && \
        mkfontscale && \
        mkfontdir && \
        fc-cache -fv; \
    fi

COPY --from=builder /build/fs-admin/target/fs-admin.jar /app/app.jar

EXPOSE 8080

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar --spring.profiles.active=${SPRING_PROFILES_ACTIVE:-docker}"]
