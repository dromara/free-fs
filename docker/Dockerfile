# ---- Stage 1: Maven Build ----
FROM maven:3.9-eclipse-temurin-21 AS builder

WORKDIR /build

# 先拷贝 POM 以充分利用构建缓存
COPY pom.xml ./
COPY fs-dependencies/pom.xml fs-dependencies/pom.xml
COPY fs-admin/pom.xml fs-admin/pom.xml
COPY fs-framework/ fs-framework/
COPY fs-modules/ fs-modules/
COPY fs-admin/ fs-admin/

RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -DskipTests clean package -pl fs-admin -am

# ---- Stage 2: Lightweight JRE Runtime ----
# Office 转 PDF 交由独立的 free-fs-gotenberg 容器处理，主服务镜像保持轻量（~220MB）
FROM eclipse-temurin:21-jre-alpine

RUN apk add --no-cache tzdata curl && \
    cp /usr/share/zoneinfo/Asia/Shanghai /etc/localtime && \
    echo "Asia/Shanghai" > /etc/timezone

ENV TZ=Asia/Shanghai \
    LANG=C.UTF-8 \
    JAVA_OPTS="-Xms512m -Xmx1024m -XX:+UseG1GC"

WORKDIR /app
RUN mkdir -p /data/upload /logs /tmp/office-convert

COPY --from=builder /build/fs-admin/target/fs-admin.jar /app/app.jar

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
  CMD curl -fsS http://localhost:8080/actuator/health || curl -fsS http://localhost:8080/apis/workspace/current -o /dev/null || exit 1

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar --spring.profiles.active=${SPRING_PROFILES_ACTIVE:-docker}"]
