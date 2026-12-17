# Stage 1: Vite 정적 빌드 (Red Hat UBI9 Node.js 22, 기본 USER 1001)
FROM registry.access.redhat.com/ubi9/nodejs-22 AS builder

WORKDIR /opt/app-root/src

# 의존성 목록을 먼저 복사해 레이어 캐시를 살림
COPY --chown=1001:0 package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# 배포 이미지는 실제 로그·지표 백엔드(log-api)를 호출 (목업으로 빌드하려면 --build-arg로 true 지정)
ARG VITE_USE_MOCK_LOGS=false
ARG VITE_USE_MOCK_METRICS=false
ENV VITE_USE_MOCK_LOGS=${VITE_USE_MOCK_LOGS} \
    VITE_USE_MOCK_METRICS=${VITE_USE_MOCK_METRICS}

COPY --chown=1001:0 . .
RUN npm run build

# Stage 2: 정적 파일만 nginx로 서빙 (OpenShift restricted-v2 SCC 호환)
FROM registry.access.redhat.com/ubi9/nginx-124

LABEL org.opencontainers.image.title="devledger-frontend" \
      org.opencontainers.image.description="DevLedger React frontend served by nginx"

# 기본 설정을 통째로 교체: 쓰기 경로는 모두 /tmp, 로그는 stdout/stderr
COPY nginx/nginx.conf /etc/nginx/nginx.conf
COPY nginx/security-headers.conf /etc/nginx/security-headers.conf
COPY --from=builder /opt/app-root/src/dist /opt/app-root/src

EXPOSE 8080

# 임의 UID + GID 0으로 실행돼도 읽을 수 있도록 (OpenShift가 UID를 덮어씀)
USER 1001:0

# -e: 설정을 읽기 전 기본 에러 로그 파일(/var/log/nginx)을 열지 않도록 stderr로
CMD ["nginx", "-e", "/dev/stderr", "-g", "daemon off;"]
